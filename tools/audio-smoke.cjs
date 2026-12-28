'use strict';
// Hidden, disposable library. Optional loopback only reads fixtures we
// generated locally. No system clipboard, network configuration or OS drop.
const { app, globalShortcut } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { setTimeout: wait } = require('node:timers/promises');
const { createHash } = require('node:crypto');
const pkg = require('../package.json');
const checkExport = require('./drag-smoke.cjs');
const base = path.resolve(__dirname,'../qa-output');
fs.mkdirSync(base,{recursive:true});
const home = fs.mkdtempSync(path.join(base,'audio-'));
const profile = path.join(home,'profile');
const dir = path.join(home,'兼容音频');
fs.mkdirSync(profile); fs.mkdirSync(dir);
app.setPath('userData',profile);
app.setPath('sessionData',profile);
app.setVersion(pkg.version);
for (const flag of ['mute-audio','disable-background-timer-throttling','disable-renderer-backgrounding',
  'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(flag);
globalShortcut.register = () => false;
const smb = process.platform === 'win32' && process.env.XZ_TEST_SMB === '1';
if (smb) assert.match(dir,/^[A-Za-z]:\\/);
const root = smb ? '\\\\localhost\\' + dir[0] + '$' + dir.slice(2) : dir;
const names = ['01 试听 #1.WMA','02 重试.wma','03 直接播放.wav'];
const tracks = names.map(name=>path.join(root,name));
const fingerprint = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const originals = names.map((name,i)=>{
  const file = path.join(dir,name);
  execFileSync(require('ffmpeg-static'),['-nostdin','-v','error','-f','lavfi','-i','anullsrc=r=44100:cl=stereo',
    '-t','12','-c:a',['wmav2','wmav1','pcm_s16le'][i],file],{windowsHide:true,timeout:15000});
  assert.equal(fingerprint(file),fingerprint(tracks[i]));
  return fingerprint(file);
});
fs.writeFileSync(path.join(profile,'library.json'),JSON.stringify({
  prefs:{autoCheck:false,showTray:false,updateReminder:false,autoUpdate:false},
  roots:[{name:'兼容音频',path:root,enabled:true}],stars:[],recent:[],links:[]
}));
const media = require('../src/media.cjs');
const create = media.createMedia;
const reads = [], drags = [], errors = [];
let offline = true;
media.createMedia = opts=>{
  const instance = create(opts), handle = instance.handle;
  instance.handle = (file,mode,request)=>{
    reads.push([file,mode]);
    if (offline && file===tracks[1]) return new Response(null,{status:503});
    return handle(file,mode,request);
  };
  return instance;
};
const timeout = setTimeout(()=>{console.error('Audio preview timeout');app.exit(2)},65000);
app.once('browser-window-created',(_event,win)=>{
  win.show = ()=>{};
  const wc = win.webContents;
  wc.setBackgroundThrottling(false);wc.setAudioMuted(true);
  wc.startDrag = payload=>drags.push(payload.files || [payload.file]);
  wc.on('render-process-gone',(_e,detail)=>errors.push(detail.reason));
  wc.once('did-finish-load',async()=>{
    try {
      assert.equal(win.isVisible(),false);
      await check(wc);
      assert.deepEqual(errors,[]);
      assert.deepEqual(tracks.map(fingerprint),originals);
      console.log('PASS',pkg.version,smb?'SMB loopback':'local','WMA card, seek, speed, drag original, resume, viewer, retry, WAV and source integrity');
      clearTimeout(timeout);app.exit(0);
    } catch (err) {
      console.error(err.stack || err,reads.map(([f,mode])=>[path.basename(f),mode]));
      fs.writeFileSync(path.join(home,'failure.png'),(await wc.capturePage()).toPNG());
      app.exit(1);
    }
  });
});

async function check(wc) {
  const js = expr=>wc.executeJavaScript(expr,true);
  const until = async (expr,ms=13000)=>{
    const limit = Date.now()+ms;
    while(Date.now()<limit){if(await js('Boolean('+expr+')'))return;await wait(60)}
    throw Error('Timed out: '+expr+' '+JSON.stringify(await js(
      "Array.from(document.querySelectorAll('audio'),m=>[m.readyState,m.error?.code,m.currentTime,m.paused])")));
  };
  const card = i=>'.tile[title="'+names[i]+'"]';
  const find = css=>'document.querySelector('+JSON.stringify(css)+')';
  const audio = i=>find(card(i)+' audio');
  const first = audio(0), second = audio(1), native = audio(2), stage = find('#stage audio');
  const cache = ()=>fs.readdirSync(path.join(profile,'thumbnails'),{recursive:false}).filter(n=>n.endsWith('.mp3'));
  await until(first+' && '+second+' && '+native);
  await wait(300);
  assert.ok(reads.every(([file])=>file===tracks[2]),'no up-front conversion');
  assert.equal(await js(first+'.preload'),'none');
  assert.equal(await js('new URL('+native+'.src).searchParams.get("mode")'),'original');
  await js("document.querySelector('#speedToggle').click();document.querySelector('[data-speed=\"1.5\"]').click()");
  await until(first+'.playbackRate===1.5');
  const debug = wc.debugger;
  debug.attach('1.3');
  try {
    // A real Chromium play-button click in the hidden renderer.
    const box = await js(first+'.getBoundingClientRect().toJSON()');
    await debug.sendCommand('Input.dispatchMouseEvent',{type:'mouseMoved',x:box.left+24,y:box.top+box.height/2});
    await wait(180);
    for(const type of ['mousePressed','mouseReleased']) await debug.sendCommand('Input.dispatchMouseEvent',{
      type,button:'left',x:box.left+24,y:box.top+box.height/2,clickCount:1,buttons:type==='mousePressed'?1:0});
    await until(first+'.currentTime>0.05 && !'+first+'.paused',7000);
  } finally { debug.detach(); }
  assert.ok(Math.abs(await js(first+'.duration')-12)<0.4);
  assert.equal(await js(first+'.playbackRate'),1.5);
  assert.equal(cache().length,1);
  await js(first+'.currentTime=5');
  await until(first+'.currentTime>=5 && !'+first+'.seeking');
  await checkExport({wc,drags,media:card(0)+' audio',handle:card(0)+' .cover .fileHandle',file:tracks[0]});
  await js(find(card(0))+".focus();"+find(card(0))+".dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}))");
  await until(stage+'?.currentTime>0.05');
  assert.equal(await js(stage+'.playbackRate'),1.5);
  assert.equal(cache().length,1,'viewer reuses card preview');
  await js("document.getElementById('viewer').close()");
  await until('!'+stage);
  await js(second+'.play().catch(()=>{})');
  const retry = find(card(1)+' .audioRetry');
  await until(retry+'?.offsetWidth>0');
  const button = await js(retry+'.getBoundingClientRect().toJSON()');
  assert.equal(await js('document.elementFromPoint('+(button.x+button.width/2)+','+(button.y+button.height/2)+').className'),'audioRetry');
  fs.writeFileSync(path.join(home,'retry.png'),(await wc.capturePage()).toPNG());
  offline = false;
  await js(retry+'.click()');
  assert.ok(await js(second+'.src.includes("&retry=")'));
  await until(second+'.currentTime>0.05',7000);
  assert.equal(await js(find(card(1)+' .mediaHint')+'.hidden'),true);
  assert.equal(cache().length,2);
  await js(native+'.play()');
  await until(native+'.currentTime>0.05 && '+second+'.paused');
  for (const [file,mode] of reads) assert.equal(mode,file===tracks[2]?'original':'compatible');
  assert.equal(cache().length,2);
}
require('../src/main.cjs');
