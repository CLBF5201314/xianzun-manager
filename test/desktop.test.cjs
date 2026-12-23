'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),Module=require('node:module'),{EventEmitter}=require('node:events'),{pathToFileURL}=require('node:url');
// The process boundary is simulated. No application window or child process is created.
test('个人版首屏、窗口授权、建库、复制、收藏、历史、重命名和预览协议',async t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'xianzun-offline-')),root=path.join(temp,'测试图库');fs.mkdirSync(root);
 const app=new EventEmitter(),handlers=new Map();let instance,serve,cb,clipboardValue='',lastDrag,drag,opts,copied;
 Object.assign(app,{isPackaged:false,requestSingleInstanceLock:()=>true,whenReady:()=>Promise.resolve(),setAppUserModelId(){},getPath:()=>temp,getVersion:()=>require('../package.json').version});
 const mock={app,screen:new EventEmitter(),BrowserWindow:class extends EventEmitter{
  static fromWebContents(w){return w===instance.webContents?instance:null}constructor(o){super();opts=o;instance=this;this.webContents={startDrag:d=>lastDrag=d,send(){},on(){},setWindowOpenHandler(){}}}isDestroyed(){return false}loadFile(p){this.url=pathToFileURL(p).href}
 },ipcMain:{handle:(k,f)=>handlers.set(k,f),on:(k,h)=>{if(k==='drag')drag=h}},nativeImage:{createFromPath:()=>({resize:()=>1})},protocol:{registerSchemesAsPrivileged(){},handle:(s,h)=>serve=h},globalShortcut:{register:(k,f)=>{cb=f;return true},unregisterAll(){}},shell:{openPath:async()=>''},clipboard:{writeText:p=>clipboardValue=p},dialog:{showMessageBox:async()=>({response:1}),showOpenDialog:async()=>({filePaths:[root]})},Menu:{setApplicationMenu(){}},session:{defaultSession:{setPermissionRequestHandler(){}}}};
 const orig=Module._load;
 try{Module._load=function(s,...args){if(s==='electron')return mock;if(s==='./clipboard.cjs')return {createClipboard:()=>({copy:async p=>{copied=p;return {path:p,image:true}},copyMany:async list=>{copied=list;return {count:list.length}},readFiles:async()=>[path.join(temp,'复制.wav')]})};if(s==='electron-updater')return {autoUpdater:new EventEmitter()};return orig.call(this,s,...args)};require('../src/main.cjs');await new Promise(r=>setImmediate(r))}finally{Module._load=orig}
 t.after(()=>{app.emit('will-quit');fs.rmSync(temp,{recursive:true,force:true})});
 const ev={sender:instance.webContents,senderFrame:{url:instance.url}},call=(key,...args)=>handlers.get(key)(ev,...args);
 assert.equal(typeof cb,'function');assert.equal((await call('state')).repo,'CLBF5201314/xianzun-manager');const first=await call('scan');assert.equal(first.items.length,0);assert.equal(first.folders.length,0);
 assert.equal(opts.titleBarStyle,'hidden');assert.equal(opts.frame,true);assert.ok(opts.closable&&opts.maximizable&&opts.minimizable);assert.equal(opts.titleBarOverlay.height,50);assert.ok(opts.webPreferences.sandbox);
 assert.ok((await call('state')).formats.audio.includes('flac'));
 assert.deepEqual((await call('state')).developer,{name:'贫民窟的百万男孩👦（虾仁仙尊）',wechat:'CLBF5200'});
 assert.equal(await call('command','copy-wechat','untrusted text'),true);
 assert.equal(clipboardValue,'CLBF5200');
 clipboardValue='';
 const media=p=>serve(new Request('asset://local/media?path='+encodeURIComponent(p)+'&mode=thumb'));
 assert.equal((await media(path.join(temp,'library.json'))).status,403);
 await assert.rejects(handlers.get('state')({...ev,senderFrame:{url:'https://example.invalid'}}),/未知的窗口/);
 await assert.rejects(call('setRoots',[{path:root}]),/目录未授权/);
 const roots=await call('pickRoots');fs.writeFileSync(path.join(root,'云.fla'),'ignored');fs.writeFileSync(path.join(root,'云.svg'),'<svg xmlns="http://www.w3.org/2000/svg"/>');const result=await call('setRoots',roots);
 assert.equal(result.items.length,1);const it=result.items[0];assert.equal(it.ext,'svg');assert.equal(it.preview,it.path);
 assert.equal((await media(it.path)).status,200);
 assert.ok((await call('file','copy',it.path)).image);assert.equal(copied,it.path);assert.equal(clipboardValue,'');
 await call('file','path',it.path);assert.equal(clipboardValue,it.path);drag(ev,it.path);assert.equal(lastDrag.file,it.path);
 await assert.rejects(call('file','copy',path.join(temp,'library.json')),/已索引/);
 await call('file','open',it.path);await call('record','fav',it.path);
 const out=await call('rename',it.path,'新云');assert.equal((await call('state')).stars[0],out.path);assert.equal((await call('state')).recent[0],out.path);
 assert.equal((await media(it.preview)).status,403);assert.equal((await media(out.preview)).status,200);
 fs.writeFileSync(path.join(temp,'复制.wav'),'audio');const pasted=await call('paste',root);
 assert.deepEqual(pasted.imported,[path.join(root,'复制.wav')]);await call('file','played',pasted.imported[0]);assert.equal((await call('state')).recent[0],pasted.imported[0]);
 assert.ok(fs.existsSync(path.join(temp,'library.json')));assert.equal((await call('command','check')).status,'idle');
 const video=path.join(root,'第三项.mp4');fs.writeFileSync(video,'video');
 await call('scan');
 const group=[out.path,pasted.imported[0],video];
 drag(ev,group);
 assert.deepEqual(lastDrag.files,group);
 assert.equal(lastDrag.file,group[0]);
 const before=lastDrag;
 for(const bad of [[],[...group,'unknown.mp4'],[video,video],[video,path.join(temp,'library.json')]]){
  drag(ev,bad);
  assert.equal(lastDrag,before,'不应部分拖出或接受未索引路径');
  await assert.rejects(call('file','copy-many',bad));
 }
 drag({...ev,senderFrame:{url:'https://example.invalid'}},group);
 assert.equal(lastDrag,before);
 assert.equal((await call('file','copy-many',group)).count,3);
 assert.deepEqual(copied,group);
 assert.deepEqual((await call('state')).recent.slice(0,3),group);
 fs.unlinkSync(video);await call('scan');
 await assert.rejects(call('file','copy-many',group));
 drag(ev,group);assert.equal(lastDrag,before)
});
