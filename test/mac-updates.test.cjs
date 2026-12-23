'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { macProvider, isNewer, artifact } = require('../src/mac-updates.cjs');
const { createUpdates } = require('../src/updates.cjs');
const { createLoginItem } = require('../src/window-manager.cjs');

function fixture(t){
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'xz-mac-update-'));
  t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
  const repo='example/manager',app={isPackaged:true,getPath:()=>home,getVersion:()=> '1.2.1'};
  const opened=[],requests=[],events=[];
  const bytes=Buffer.from('offline fixture, not an executable');
  const digest='sha256:'+crypto.createHash('sha256').update(bytes).digest('hex');
  const release={tag_name:'v1.3.0',body:'- 开机自启动\n- 优化目录扫描',published_at:'2026-01-02T03:04:05Z',
    assets:[{name:artifact,size:bytes.length,digest,browser_download_url:'https://other.invalid/not-trusted'}]};
  const fetch=async(url,opts)=>{
    requests.push(url);
    if(url==='https://api.github.com/repos/'+repo+'/releases/latest'){
      assert.equal(opts.redirect,'error');
      return Response.json(release);
    }
    assert.equal(url,'https://github.com/'+repo+'/releases/download/v1.3.0/'+artifact);
    return new Response(bytes);
  };
  const shell={openPath:async file=>{opened.push(file);return ''},showItemInFolder:assert.fail};
  const provider=macProvider({app,repo,shell,fetch});
  const updates=createUpdates({app,repo,autoUpdater:provider,notify:s=>events.push(s)});
  return {home,opened,requests,events,release,updates,bytes};
}
test('Mac 仅接受更高的稳定版本，正确比较多位数字',()=>{
  assert.equal(isNewer('v1.10.0','1.9.2'),true);
  assert.equal(isNewer('v1.2.1','1.2.1'),false);
  assert.equal(isNewer('v1.2.0','1.2.1'),false);
  assert.equal(isNewer('v1.3.0-rc.1','1.2.1'),false);
  assert.equal(isNewer('../v1.4.0','1.2.1'),false);
});
test('Mac 从固定项目获取通用安装包，经两次校验并等待用户打开',async t=>{
  const {updates,requests,release,opened,bytes,events}=fixture(t);
  const info=await updates.check();
  assert.equal(info.status,'available');
  assert.equal(info.size,bytes.length);
  assert.deepEqual(info.changes,['开机自启动','优化目录扫描']);
  assert.equal(requests.length,1);
  const download=await updates.download();
  assert.equal(download.status,'ready');
  assert.ok(events.some(s=>s.status==='downloading'&&s.percent===100));
  assert.equal(opened.length,0);
  await updates.install();
  assert.equal(opened.length,1);
  assert.ok(fs.readFileSync(opened[0]).equals(bytes));
  assert.ok(opened[0].endsWith('1.3.0.dmg'));
  assert.equal(updates.isInstalling(),false);
  assert.equal(requests.length,2);
  fs.writeFileSync(opened[0],Buffer.alloc(bytes.length,1));
  assert.match((await updates.install()).message,/校验失败/);
  assert.equal(opened.length,1);
  release.tag_name='v1.2.0';
  assert.equal((await updates.check()).status,'current');
});
test('Mac 缺少安装包、未发布版本或校验失败时不留下半成品',async t=>{
  const {updates,release,home,opened}=fixture(t);
  release.draft=true;
  assert.equal((await updates.check()).status,'error');
  release.draft=false;
  const [asset]=release.assets;
  release.assets=[];
  assert.equal((await updates.check()).status,'error');
  release.assets=[{...asset,digest:'sha256:'+'0'.repeat(64)}];
  assert.equal((await updates.check()).status,'available');
  assert.match((await updates.download()).message,/校验失败/);
  assert.deepEqual(fs.readdirSync(path.join(home,'updates')),[]);
  assert.equal(opened.length,0);
});
test('Mac 登录项使用系统原生的 openAtLogin，不写入 Windows 参数',()=>{
  let on=false;
  const app={isPackaged:true,getLoginItemSettings:()=>({openAtLogin:on}),
    setLoginItemSettings:settings=>{assert.deepEqual(Object.keys(settings),['openAtLogin']);on=settings.openAtLogin}};
  const login=createLoginItem(app,'/Applications/Manager.app','darwin');
  assert.equal(login.read().enabled,false);
  assert.equal(login.write(true).enabled,true);
  assert.equal(login.write(false).enabled,false);
});
