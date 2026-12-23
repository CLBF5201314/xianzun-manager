'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pkg = require('../package.json');
const { artifact } = require('../src/mac-updates.cjs');
const { releaseDetails } = require('../src/updates.cjs');
const repo = require('../src/release.json').repo;
const read = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const page = read('docs/index.html');
const readme = read('README.md');
const notes = read('发行说明.md');
const host = 'https://github.com/' + repo;
const app = pkg.build.nsis.artifactName;

test('下载页和仓库的两个按钮始终使用最新安装包，脚本关闭时也可直接下载', () => {
  assert.equal(pkg.repository.replace(/\.git$/,''),host);
  assert.equal(pkg.homepage,host);
  assert.equal(pkg.build.publish[0].owner+'/'+pkg.build.publish[0].repo,repo);
  assert.match(app,/^[a-zA-Z0-9-]+\.exe$/);
  assert.match(artifact,/^[a-zA-Z0-9-]+\.dmg$/);
  const buttons = [...page.matchAll(/<a class="download" href="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(buttons,[app,artifact].map(name=>host+'/releases/latest/download/'+name));
  for(const url of buttons) assert.ok(readme.includes('href="'+url+'"'),url);
  for(const name of [app,artifact]) assert.ok(read('docs/site.js').includes(name));
  const [owner,name] = repo.split('/');
  const address = 'https://'+owner.toLowerCase()+'.github.io/'+name+'/';
  assert.ok(page.includes('rel="canonical" href="'+address+'"'));
  assert.ok(readme.includes(address));
  for(const name of ['icon.png','audio-dark.png','get-windows.svg','get-mac.svg','site.js','site.css']){
    assert.ok(fs.statSync(path.join(__dirname,'../docs',name)).size > 0);
  }
});

test('历史发行说明锁定当次两个安装包，应用内公告只列出本次变化', () => {
  for(const name of [app,artifact]) assert.ok(notes.includes(host+'/releases/download/v'+pkg.version+'/'+name));
  const { changes } = releaseDetails({releaseNotes:notes},pkg.version);
  assert.ok(changes.length>0 && changes.length<=8);
  assert.ok(changes.every(line=>!/(?:https?:\/\/|\.dmg|\.exe|\.blockmap|SHA-256|<[^>]+>)/i.test(line)));
});
