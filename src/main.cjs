'use strict';
const {app, BrowserWindow, nativeImage, clipboard, dialog, shell, ipcMain, globalShortcut, protocol, session, Menu, Tray, screen, net}=require('electron');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {createLibrary}=require('./library.cjs'),{createMedia}=require('./media.cjs'),{createClipboard}=require('./clipboard.cjs'),{createUpdates}=require('./updates.cjs');
const mac=process.platform==='darwin';
const helperPath=name=>path.join(app.isPackaged?process.resourcesPath:path.resolve(__dirname,'../build'),name+(mac?'':'.exe'));
const {createWindowManager,createLoginItem,setDesktopPreference,normalizePreferences}=require('./window-manager.cjs');
const {createUpdatePolicy}=require('./update-policy.cjs');
const {createPlaybackSession}=require('./playback-session.cjs');
const {attachEditMenu,hasEditMenu}=require('./edit-menu.cjs');
const {createCompactWindows}=require('./compact-window.cjs');
const {createCatalog}=require('./catalog.cjs');
const {createRemoval,onShare,readableError}=require('./removal.cjs');
const {Worker}=require('node:worker_threads');
const repo=require('./release.json').repo;
const developer=require('./developer.json');
protocol.registerSchemesAsPrivileged([{scheme:'asset',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
// Keep the install GUID and npm name stable across Windows upgrades.
if(!mac)app.setAppUserModelId('io.github.CLBF5201314.xianzunmanager');
const indexFile=path.join(__dirname,'ui','index.html'), validPage=pathToFileURL(indexFile).href;
const home=app.getPath('userData'),file=path.join(home,'library.json');
const {IMAGE_EXTENSIONS,AUDIO_EXTENSIONS,VIDEO_EXTENSIONS,ALL_EXTENSIONS}=require('./formats.cjs');
const formats={asset:[...IMAGE_EXTENSIONS],audio:[...AUDIO_EXTENSIONS],video:[...VIDEO_EXTENSIONS]};
const filters=[{name:'图片、音频和视频',extensions:[...ALL_EXTENSIONS]},...['图片','音频','视频'].map((name,i)=>({name,extensions:Object.values(formats)[i]}))];
const previewIcon=path.join(__dirname,'ui','icon.png'), lib=createLibrary(home);
const wins=new Set(),chosen=new Set(),drops=new Set();
let cfg={roots:[],stars:[],recent:[],prefs:{},links:[]}, data={items:[],folders:[],errors:[]}, fileMap=new Map(), dirs=new Set(), updates, bridge, media, watcher, globalKey=false, quitting=false;
try {cfg={...cfg,...JSON.parse(fs.readFileSync(file,'utf8'))}}catch{}
for(const n of ['roots','stars','recent','links'])if(!Array.isArray(cfg[n]))cfg[n]=[];
cfg.roots=cfg.roots.filter(r=>r&&typeof r.path==='string'&&path.isAbsolute(r.path)).map(r=>({...r,path:path.resolve(r.path),enabled:![false,0,'false','0'].includes(r.enabled)}));
cfg.prefs=normalizePreferences(cfg.prefs);
let desktop,policy,loginItem,loginStatus,compact;
const save=()=>{fs.mkdirSync(home,{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(cfg,null,2));fs.renameSync(file+'.tmp',file)};
const appState=()=>({...cfg,formats,platform:process.platform,version:app.getVersion(),repo,developer,globalKey,loginStatus,update:updates.getState()});
const send=(name,payload,except)=>{for(const w of wins)if(w!==except&&!w.isDestroyed())w.webContents.send(name,payload)};
const playback=createPlaybackSession(p=>fileMap.get(p),change=>send('playback',change));
function windowFor(e){let w=BrowserWindow.fromWebContents(e.sender);if(!wins.has(w)||e.senderFrame?.url!==validPage)throw Error('未知的窗口');return w}
function caption(){const dark=cfg.prefs.theme==='dark';return {color:dark?'#1c1d21':'#f8f9fb',symbolColor:dark?'#eff1f5':'#20242c',height:50}}
function newWindow(startup=false){
 const platformBar=mac?{trafficLightPosition:{x:16,y:18}}:{titleBarOverlay:caption()};
 const w=new BrowserWindow({width:1400,height:900,...desktop.options(startup),minWidth:900,minHeight:570,closable:true,minimizable:true,maximizable:true,frame:true,titleBarStyle:'hidden',...platformBar,backgroundColor:caption().color,show:false,title:'仙尊管理器',icon:previewIcon,autoHideMenuBar:!mac,webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,webviewTag:false}});
 wins.add(w);w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.webContents.on('will-navigate',e=>e.preventDefault());
 // A check may finish before the first window becomes visible, or while it
 // is in the tray. Re-offer the current state without polling the network.
 const offer=()=>{if(!w.isDestroyed()&&!w.webContents.isLoadingMainFrame())w.webContents.send('update',updates.getState())};
 for(const event of ['show','restore','focus'])w.on(event,offer);
 attachEditMenu(w,Menu,validPage,offer);
 desktop.attach(w,startup);w.loadFile(indexFile);return w;
}
function active(){return compact?.ownerOf(BrowserWindow.getFocusedWindow())||[...wins][0]}
function show(w){if(w.isMinimized())w.restore();w.show();w.focus()}
function requireItem(p){const it=fileMap.get(p);if(!it)throw Error('素材已变化，请刷新素材库');return it}
function fileAllowed(p){if(!fileMap.has(p))throw Error('仅能操作已索引的素材');return p}
function originals(input){
 const list=Array.isArray(input)?input:[input];
 if(!list.length||list.length>fileMap.size)throw Error('请重新选择素材或刷新素材库');
 const unique=new Set();
 for(const p of list){
  // Resolve each member against the current index. Never export an arbitrary
  // renderer path, a converted preview or a partial batch on validation error.
  const item=requireItem(p);
  if(unique.has(item.path))throw Error('选中的素材有重复，请重新选择');
  unique.add(item.path);
 }
 return [...unique]
}
function availableDir(d){if(!dirs.has(d))throw Error('请先选择可写入的本地素材库');return d}
async function checkDir(d){
 availableDir(d);
 const root=data.folders.find(folder=>folder.path===d)?.root;
 if(!root)throw Error('请刷新目录');
 // A short Windows path (e.g. ADMINI~1) may legitimately resolve to a
 // different string. Inspect every directory under the selected root instead.
 for(let part=d;;part=path.dirname(part)){
  const st=await fs.promises.lstat(part);
  if(!st.isDirectory()||st.isSymbolicLink())throw Error('目录已变为链接，请刷新');
  if(part===root)break;
  if(path.dirname(part)===part)throw Error('目录不在当前素材库中');
 }
 return d
}
function commit(){save();send('state',appState())}
function watchRoots(roots){
 if(!roots.length&&!watcher)return;
 if(!watcher){
  try{
   const worker=watcher=new Worker(path.join(__dirname,'watch-roots.cjs'));
   worker.on('message',p=>catalog.changed(p,()=>cfg.roots));
   worker.on('error',()=>{if(watcher===worker)watcher=null});
   worker.unref();
  }catch{return}
 }
 watcher.postMessage(roots)
}
function publish(next,options){
 data=next;fileMap=new Map();dirs=new Set();
 for(const r of data.items)fileMap.set(r.path,r);
 for(const f of data.folders)dirs.add(f.path);
 lib.adopt(data.items);
 send('indexed',{...data,...options})
}
const catalog=createCatalog({
 helper:helperPath('LibraryIndex'),
 watch:watchRoots,publish,progress:s=>send('scan-progress',s),failure:()=>send('notice','扫描未完成，请检查目录后刷新')
});
function rescan(dir){
 const root=data.folders.find(f=>f.path===dir)?.root;
 return catalog.scan(cfg.roots,{replace:true,refresh:root?new Set([root]):undefined})
}
const removeFile=createRemoval({
 lookup:file=>{
  const item=fileMap.get(file);
  return item&&cfg.roots.some(root=>root.enabled&&root.path===item.root)?item:null
 },
 checkDir:dir=>checkDir(dir).catch(e=>{if(e.code)throw readableError(e,'无法读取文件夹，请检查共享盘连接。');throw e}),
 confirm:(owner,options)=>dialog.showMessageBox(owner,options),
 recycle:file=>shell.trashItem(file),
 isShared:file=>onShare(file,helperPath('LibraryIndex')),
 prepare:file=>{
  send('removal',{file,stage:'prepare'});
  return media.suspend(file)
 },
 finish:(item,stage)=>{
  const file=item.path;
  media.resume(file);
  send('removal',{file,stage});
  if(stage==='cancelled')return;
  playback.forget(file);
  cfg.stars=cfg.stars.filter(x=>x!==file);
  cfg.recent=cfg.recent.filter(x=>x!==file);
  try{commit()}catch{send('notice','文件已移除，保存收藏和最近记录失败。')}
  // Reflect success immediately, then reconcile with the server in the
  // background. A late scan failure must not invite a second deletion.
  catalog.forget(file);
  rescan(item.dir).catch(()=>{})
 }
});
function chooseOpts(props,title,filters){return {title,properties:props,...(filters?{filters}:{})}}
function bind(channel,fn){ipcMain.handle(channel,async(e,...args)=>{const w=windowFor(e);return fn(w,...args)})}
function setRoots(roots,background){
 if(!Array.isArray(roots))throw Error('素材库格式有误');
 const known=new Set([...cfg.roots.map(r=>r.path),...chosen]);const seen=new Set();
 const next=roots.map(r=>{
  if(!known.has(r.path)||!path.isAbsolute(r.path))throw Error('目录未授权或已添加');
  const dir=path.resolve(r.path),id=dir.toLowerCase();
  if(seen.has(id))throw Error('目录未授权或已添加');
  seen.add(id);
  return {path:dir,name:String(r.name||path.basename(dir)||dir).trim().slice(0,100),enabled:r.enabled!==false}
 });
 const before=cfg.roots;
 cfg.roots=next;
 try{commit()}catch(err){cfg.roots=before;throw err}
 return catalog.configure(next,background);
}
function validLink(p){const u=new URL(p);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error('请填写有效的网站地址');return u.href}
function remember(p){
 if(cfg.recent[0]===p)return;
 cfg.recent=[p,...cfg.recent.filter(x=>x!==p)].slice(0,300);commit();
}
function rememberBatch(files){
 const selected=new Set(files);
 cfg.recent=[...files,...cfg.recent.filter(p=>!selected.has(p))].slice(0,300);
 commit()
}
function register(){
 bind('state',()=>({...appState(),playback:playback.snapshot()}));
 bind('playback',(_,rate,file)=>playback.set(rate,file));
 bind('scan',async(w,opts)=>{
  if(opts?.initial&&catalog.loaded&&!catalog.current)return data;
  if(opts?.events&&catalog.current)w.webContents.send('scan-progress',{running:true,id:catalog.current.id});
  const next=await catalog.scan(cfg.roots,{force:opts?.force===true});
  // Renderers subscribing to the index event should never receive the same
  // large array a second time as the IPC return value.
  return opts?.events?null:next
 });
 bind('stopScan',()=>catalog.cancel());
 bind('command',async(w,key,value,status)=>{
  
  if(key==='pin'){w.setAlwaysOnTop(!w.isAlwaysOnTop());return w.isAlwaysOnTop()}
  if(key==='fold')return compact.fold(w,value);
  if(key==='new')newWindow();
  if(key==='clear-cache')return media.clear();
  if(key==='github')return shell.openExternal('https://github.com/'+repo+'/releases');
  if(key==='check')return policy.check(true);
  if(key==='download')return updates.download();
  if(key==='install')return updates.install();
  if(key==='claim-update'){
   if(hasEditMenu(w))return false;
   const candidates=[...wins].filter(v=>!v.isDestroyed()&&v.isVisible()&&!v.isMinimized()&&!compact.isFolded(v));
   return (candidates.find(v=>v.isFocused())||candidates[0])===w&&policy.claim(value,status)
  }
  if(key==='seen-update')return policy.markSeen(value,status);
  if(key==='release-claim')return policy.release(value,status);
  if(key==='skip'||key==='later')return policy.dismiss(key,value);
  if(key==='login-status')return loginStatus=loginItem.read();
  if(key==='copy-wechat'){clipboard.writeText(developer.wechat);return true}
  if(key==='quit-app')app.quit();
 });
 bind('pickRoots',async w=>{const r=await dialog.showOpenDialog(w,chooseOpts(['openDirectory','multiSelections'],'添加素材库'));return r.filePaths.map(p=>{chosen.add(p);return {path:p,name:path.basename(p)||p,enabled:true}})});
 bind('setRoots',(_,roots,opts)=>setRoots(roots,opts?.background===true));
 bind('drop',async(_,files)=>{const added=[],pending=[];for(const p of files.slice(0,1000)){if(!path.isAbsolute(p))continue;let st=await fs.promises.lstat(p).catch(()=>null);if(!st||st.isSymbolicLink())continue;
 if(st.isDirectory()){chosen.add(p);added.push({path:p,name:path.basename(p)||p,enabled:true})}
 else if(st.isFile()){drops.add(p);pending.push(p)}}return {added,pending}});
 bind('import',async(w,dir,list)=>{await checkDir(dir);let files;if(list?.length)files=list.filter(p=>drops.has(p));
 else files=(await dialog.showOpenDialog(w,chooseOpts(['openFile','multiSelections'],'选择要复制到素材库的文件',filters))).filePaths;
 const r=await lib.importFiles(files,dir);for(const p of files)drops.delete(p);if(r.imported.length)await rescan(dir);return r});
 bind('paste',async(w,dir)=>{await checkDir(dir);let list=await bridge.readFiles();
 if(!list.length){
  const img=clipboard.readImage();
  if(!img.isEmpty()){const to=path.join(dir,'粘贴图片-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png');await fs.promises.writeFile(to,img.toPNG(),{flag:'wx'});await rescan(dir);return {imported:[to],errors:[]}}
  list=clipboard.readText().split(/\r?\n/).map(v=>v.trim().replace(/^"|"$/g,'')).filter(p=>mac?/^\/[^/]/.test(p):/^[A-Za-z]:[\\/]/.test(p));
 }
 if(!list.length)throw Error('请复制图片或本地文件路径。也可以把文件拖入窗口。');
 const ok=await dialog.showMessageBox(w,{type:'question',message:'把 '+list.length+' 个文件复制到此目录？',detail:dir+'\n\n'+list.slice(0,5).join('\n'),buttons:['取消','复制'],defaultId:1,cancelId:0});
 if(ok.response!==1)return {imported:[],errors:[]};const result=await lib.importFiles(list,dir);await rescan(dir);return result});
 bind('pref',(_,key,val)=>{
  if(key==='startAtLogin'){
   loginStatus=loginItem.write(val);send('state',appState());return loginStatus;
  }
  if(setDesktopPreference(cfg.prefs,key,val))desktop.changed(key);
  else {
   if(!['theme','size','bg','audio','gif','sort','scope','fit','leftWidth'].includes(key)||!['string','number','boolean'].includes(typeof val))throw Error('不支持的设置');
   cfg.prefs[key]=val;
  }
  if(key==='theme'&&!mac)for(const w of wins)w.setTitleBarOverlay(caption());
  commit();
  if(key==='autoUpdate'||key==='updateReminder')policy.changed(key)?.catch(()=>{});
 });
 bind('link',(_,op,arg)=>{if(op==='add'){const url=validLink(arg.url);if(!cfg.links.some(l=>l.url===url))cfg.links.push({url,name:String(arg.name||new URL(url).hostname).slice(0,60)})}
 else if(op==='open'&&cfg.links.some(l=>l.url===arg))return shell.openExternal(validLink(arg));else if(op==='remove')cfg.links=cfg.links.filter(l=>l.url!==arg);commit()});
 bind('record',(_,action,p)=>{if(action==='fav'){requireItem(p);cfg.stars=cfg.stars.includes(p)?cfg.stars.filter(x=>x!==p):[p,...cfg.stars]}else if(action==='clear-stars')cfg.stars=[];else if(action==='clear-recent')cfg.recent=[];commit();return appState()});
 bind('file',async(_,action,p)=>{
 if(action==='copy-many'){
  const files=originals(p);
  const result=await bridge.copyMany(files);
  rememberBatch(files);
  return result
 }
 fileAllowed(p);
 if(action==='copy'){const result=await bridge.copy(p);remember(p);return result}
 if(action==='path'){clipboard.writeText(p);return p}
 if(action==='played'){remember(p);return}
 if(action==='locate'){shell.showItemInFolder(p);return}
 if(action==='open'){const it=requireItem(p);const err=await shell.openPath(it.path);if(err)throw Error(err);remember(p)}});
 bind('folder',(_,dir)=>{if(!dirs.has(dir))throw Error('请刷新目录');return shell.openPath(dir)});
 ipcMain.on('drag',(e,input)=>{
  let owner,started=false;
  try{
   owner=windowFor(e);
   const files=originals(input);
   const icon=nativeImage.createFromPath(previewIcon).resize({width:48,height:48});
   if(wins.size>1)send('export-start',files,owner);
   e.sender.startDrag(files.length===1?{file:files[0],icon}:{file:files[0],files,icon});
   started=true
  }catch{if(owner&&!owner.isDestroyed())e.sender.send('notice','无法拖出选中的文件，请刷新素材库后重试')}
  finally{
   // Windows returns when its native drag loop ends. macOS begins an
   // asynchronous session, so the renderer also tracks the next gesture.
   if(owner&&!owner.isDestroyed()&&(!mac||!started))e.sender.send('export-end')
  }
 });
 bind('rename',async(_,p,name)=>{const it=requireItem(p);await checkDir(it.dir);const out=await lib.rename(it,name);
 playback.rename(p,out.path);
 for(const k of ['stars','recent'])cfg[k]=cfg[k].map(x=>x===p?out.path:x);commit();await rescan(it.dir);return out});
 bind('trash',removeFile);
}
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',()=>{const w=active();if(w)show(w)});
 app.whenReady().then(()=>{
 Menu.setApplicationMenu(mac?Menu.buildFromTemplate([
  {label:'仙尊管理器',submenu:[{role:'about',label:'关于仙尊管理器'},{type:'separator'},{role:'hide',label:'隐藏仙尊管理器'},{role:'quit',label:'退出仙尊管理器'}]},
  {label:'文件',submenu:[{label:'新建窗口',accelerator:'Cmd+N',click:()=>newWindow()},{role:'close',label:'关闭窗口'}]},
  {label:'编辑',submenu:[{role:'undo',label:'撤销'},{role:'redo',label:'重做'},{type:'separator'},
   ...[['cut','剪切'],['copy','复制'],['paste','粘贴'],['selectAll','全选']].map(([role,label])=>({role,label,registerAccelerator:false}))]},
  {label:'窗口',submenu:[{role:'minimize',label:'最小化'},{role:'zoom',label:'缩放'},{role:'front',label:'全部移到前面'}]}
 ]):null);session.defaultSession.setPermissionRequestHandler((_c,_p,cb)=>cb(false));
 const ffmpegPath=app.isPackaged?path.join(process.resourcesPath,'media',mac?'ffmpeg':'ffmpeg.exe'):require('ffmpeg-static');
 media=createMedia({cacheDir:path.join(home,'thumbnails'),nativeImage,ffmpegPath});
 bridge=createClipboard({imageProvider:p=>media.clipboardPng(p),helperPath:helperPath('ClipboardBridge')});
 const autoUpdater=mac?require('./mac-updates.cjs').macProvider({app,repo,shell,downloadFetch:(url,opts)=>net.fetch(url,opts)}):require('electron-updater').autoUpdater;
 updates=createUpdates({app,autoUpdater,repo,notify:s=>send('update',s),silent:()=>cfg.prefs.autoUpdate});
 policy=createUpdatePolicy({updates,cfg});
 loginItem=createLoginItem(app);loginStatus=loginItem.read();
 compact=createCompactWindows({app,screen,BrowserWindow,icon:previewIcon,dark:()=>cfg.prefs.theme==='dark',show});
 desktop=createWindowManager({app,screen,Tray,Menu,nativeImage,icon:previewIcon,cfg,save,windows:wins,isFolded:compact.isFolded,
   active,show,create:newWindow,notify:t=>send('notice',t),installing:updates.isInstalling});
 protocol.handle('asset',async req=>{const url=new URL(req.url),p=url.searchParams.get('path');
 if(url.hostname!=='local'||url.pathname!=='/media'||!fileMap.has(p))return new Response('',{status:403});
 return media.handle(p,url.searchParams.get('mode')||'original',req)});
 register();globalKey=globalShortcut.register('Alt+K',()=>{let w=active();if(!w)return;if(w.isFocused()&&w.isVisible())w.hide();else show(w)});
 desktop.updateTray();newWindow(true);
 if(mac)app.on('activate',()=>{const w=active();if(w)show(w);else newWindow()});
 const auto=async(retry=false)=>{
  if(!app.isPackaged||quitting)return;
  const result=await policy.check().catch(()=>null);
  // A login launch may precede network access. Only retry a failed check,
  // never a user-initiated download, skip or installation.
  if(retry&&result?.status==='error'&&result.version===app.getVersion()){
   setTimeout(()=>{if(updates.getState().status==='error')auto()},30000).unref()
  }
 };
 auto(true);setInterval(auto,6*60*60*1000).unref()
 });
 app.on('window-all-closed',()=>app.quit());app.on('will-quit',()=>{quitting=true;catalog.close();watcher?.terminate();media?.dispose();globalShortcut.unregisterAll()})
}
