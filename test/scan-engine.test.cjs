'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { setTimeout: wait } = require('node:timers/promises');
const { createScanEngine, decoder, readNative, isNetwork } = require('../src/scan-engine.cjs');
const { createCatalog } = require('../src/catalog.cjs');
const { createLibrary } = require('../src/library.cjs');
const helper = path.resolve(__dirname, '../build/LibraryIndex.exe');
const native = process.platform === 'win32' && fs.existsSync(helper);
const result = () => ({ folders: [], items: [], errors: [] });
const root = suffix => ({ path: path.resolve(os.tmpdir(), 'catalog-fixture-' + suffix), enabled: true, name: suffix });
const fill = (source, out) => {
  out.folders.push({ name: source.name, path: source.path, root: source.path, parent: '' });
  out.items.push({ path: path.join(source.path, 'one.png'), dir: source.path, root: source.path });
};

test('扫描协议只接受目录内的文件名，拒绝越界路径、非法类型和截断', () => {
  assert.ok(isNetwork('\\\\fileserver\\media\\audio'));
  assert.ok(!isNetwork('C:\\media\\image.png'));
  const output = result(), decode = decoder(root('A'), output, () => {});
  decode('D\t0\t-1\t');
  decode('D\t1\t0\t分组 02');
  decode('F\t1\t202\t500\t400\t音效.WAV');
  assert.equal(output.items[0].type, 'audio');
  assert.equal(output.items[0].ext, 'wav');
  assert.equal(output.items[0].preview, '');
  assert.equal(output.items[0].path, path.join(root('A').path,'分组 02','音效.WAV'));
  for (const bad of ['..\\违规.jpg','bad.js','../outside.mp4','file.txt:stream.jpg','C:\\file.mp4'])
    assert.throws(() => decode('F\t1\t20\t500\t400\t'+bad));
  assert.throws(() => decode('D\t2\t0\t..'));
  assert.throws(() => decode('D\t3\t99\tmissing'));
  assert.throws(() => decode(null), /中断/);
  decode('Z'); decode(null);
  assert.throws(() => decode('D\t4\t0\tbad'));
});

test('Windows 目录枚举与通用扫描结果一致，忽略非素材、联接、隐藏缓存，嵌套素材库无重复', {skip:!native}, async t => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'xz-scan-'));
  const a = path.join(scratch, '案例 1'), b = path.join(a, '音乐🌸'), c = path.join(b, '子目录');
  const link = path.join(a,'不跟随'), outside = path.join(scratch,'未添加');
  for (const dir of [c, outside, path.join(a,'.git'), path.join(a,'空目录')]) fs.mkdirSync(dir, {recursive:true});
  t.after(() => {
    if (fs.existsSync(link) && fs.lstatSync(link).isSymbolicLink()) fs.unlinkSync(link);
    fs.rmSync(scratch, {recursive:true, force:true});
  });
  fs.symlinkSync(outside, link, 'junction');
  for (const p of [path.join(a,'一张.PNG'),path.join(b,'声音.flac'),path.join(c,'录像.MP4'),
    path.join(a,'._cache.png'),path.join(a,'doc.pdf'),path.join(a,'.git','skip.jpg'),path.join(outside,'skip.mp4')])
    fs.writeFileSync(p, 'test');
  const roots = [{path:a,enabled:true,name:'甲'},{path:b,enabled:true,name:'乙'}];
  const fallback = await createLibrary().scan(roots);
  const engine = createScanEngine({helper});
  const actual = await engine.scan([...roots,roots[0],{path:outside,enabled:false}]);
  assert.deepEqual(actual.errors, []);
  assert.equal(actual.items.length,3);
  const comparable = data => data.items.map(({path, root, type, size, preview}) => [path, root, type, size, preview]).sort();
  assert.deepEqual(comparable(actual), comparable(fallback));
  assert.deepEqual(actual.folders.map(f=>f.path).sort(),fallback.folders.map(f=>f.path).sort());
  assert.equal(actual.folders.find(f=>f.path===b).name,'乙');
  for (const row of actual.items) assert.ok(Math.abs(row.mtime - fs.statSync(row.path).mtimeMs) < 1.1);
  const retained = engine.retain([roots[0]]);
  assert.equal(retained.items.length, 3);
  assert.ok(retained.items.every(row => row.root === a));
  const bad = await engine.scan([{path:link,enabled:true},{path:path.join(a,'missing'),enabled:true}]);
  assert.equal(bad.items.length,0);
  assert.equal(bad.errors.length,2);
  const long = path.join(a,...Array(9).fill('long-directory-0123456789'));
  fs.mkdirSync(long,{recursive:true});
  const file = path.join(long,'长路径.wav');
  fs.writeFileSync(file,'bytes');
  assert.ok((await engine.scan([roots[0]])).items.some(r=>r.path===file));
});

test('停止 Windows 扫描会终止助手，提前取消不会打开目录', {skip:!native}, async () => {
  for (const immediate of [true,false]) {
    const controller = new AbortController();
    if (immediate) controller.abort();
    const task = readNative(helper,root('not-used'),result(),()=>{},controller.signal);
    if (!immediate) controller.abort();
    await assert.rejects(task, { name: 'AbortError' });
  }
});

test('最多同时扫描两个根目录，更新按目录复用，单个离线目录不影响其他库', async () => {
  const calls = [];
  let active = 0, peak = 0;
  const engine = createScanEngine({helper:'fake',read:async (_file, source, out) => {
    calls.push(source.name);
    peak = Math.max(++active, peak);
    await wait(4);
    active--;
    if (source.name === 'offline') throw Error('offline');
    fill(source, out);
  }});
  const roots = ['A','B','C','D','offline'].map(root);
  const data = await engine.scan(roots);
  assert.equal(peak,2);
  assert.equal(data.folders.length,4);
  assert.equal(data.errors.length,1);
  assert.deepEqual(data.folders.map(f=>f.name),['A','B','C','D']);
  calls.length = 0;
  const next = roots.slice(0,4);
  assert.equal(engine.retain(next).items.length,4);
  await engine.scan(next,{refresh:new Set([next[2].path])});
  assert.deepEqual(calls,['C']);
  assert.equal(engine.retain([next[0]]).items.length,1);
});

test('删除后切换嵌套素材库且取消重扫，父目录缓存不会带回旧条目', async () => {
  const parent = root('parent'), child = { ...root('child'), path: path.join(parent.path,'nested') };
  const removed = path.join(child.path,'one.png');
  let reads = 0;
  const engine = createScanEngine({helper:'fake',read:async (_, source, out) => {
    reads++;
    fill(source,out);
    if (source.path === parent.path) {
      out.folders.push({name:'nested',path:child.path,root:parent.path,parent:parent.path});
      out.items.push({path:removed,dir:child.path,root:parent.path});
    }
  }});
  const snapshots = [];
  const catalog = createCatalog({engine,watch:()=>{},failure:assert.fail,progress:()=>{},
    publish:data=>snapshots.push(data.items.map(row=>row.path))});
  await catalog.scan([parent,child]);
  assert.equal(snapshots[0].length,2);
  const pending = catalog.scan([parent,child]);
  catalog.forget(removed);
  await pending;
  assert.equal(catalog.data.items.length,1);
  const before = reads;
  await catalog.configure([parent],false);
  assert.equal(reads,before,'复用已完成的父目录索引');
  assert.ok(snapshots.slice(1).every(items=>items.length===1&&!items.includes(removed)));
  catalog.close();
});

test('保存先返回，晚到的旧扫描不会覆盖新目录，停止后保留已完成的索引', async () => {
  const pending = new Map(), events = [], snapshots = [];
  const engine = createScanEngine({helper:'fake',read:async (_file, source, out) => {
    await new Promise(resolve=>pending.set(source.name,resolve));
    fill(source,out);
  }});
  const catalog = createCatalog({engine,watch:()=>{},failure:assert.fail,progress:s=>events.push(s),
    publish:data=>snapshots.push(data.folders.map(f=>f.name))});
  const ack = catalog.configure([root('A')], true);
  assert.equal(ack.background,true);
  assert.equal(events[0].running,true);
  const first = catalog.current.promise;
  const second = catalog.configure([root('B')],false);
  pending.get('B')();
  await second;
  pending.get('A')();
  await first;
  assert.deepEqual(snapshots,[['B']]);
  const again = catalog.scan([root('B')]);
  assert.equal(catalog.cancel(),true);
  assert.equal(events.at(-1).cancelled,true);
  pending.get('B')();
  await again;
  assert.equal(catalog.data.items[0].root,root('B').path);
  assert.equal(snapshots.length,1);
  assert.equal(catalog.cancel(),false);
  await catalog.configure([],false);
  assert.equal(catalog.data.items.length,0);
  catalog.close();
});
