'use strict';

// An ad-hoc signature is not a Developer ID. Download the public universal
// DMG and verify its GitHub digest. Only a user action can open it in Finder.
const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { createHash, randomUUID } = require('node:crypto');
const { Transform, Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const artifact = 'XianzunManager-Mac.dmg';
const stable = /^v?(\d+)\.(\d+)\.(\d+)$/;
function isNewer(tag, current) {
  const a = stable.exec(tag), b = stable.exec(current);
  if (!a || !b) return false;
  for (let i=1;i<=3;i++) if (+a[i] !== +b[i]) return +a[i] > +b[i];
  return false;
}
function macProvider({ app, repo, shell, fetch: request = globalThis.fetch, idleMs = 90_000 }) {
  const api = new EventEmitter();
  let target = null, ready = null;
  const opts = { headers: { 'User-Agent':'XianzunManager/' + app.getVersion(), Accept:'application/vnd.github+json' } };
  async function verify(file, asset) {
    const stat = await fs.promises.lstat(file);
    if (!stat.isFile() || stat.size !== asset.size) throw Error('SHA256 size mismatch');
    const hash = createHash('sha256');
    for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
    if (hash.digest('hex') !== asset.digest) throw Error('SHA256 checksum mismatch');
  }
  api.checkForUpdates = async () => {
    target = null;
    const res = await request('https://api.github.com/repos/'+repo+'/releases/latest', {
      ...opts, signal:AbortSignal.timeout(25000), redirect:'error'
    });
    if (!res.ok) throw Error('GitHub '+res.status);
    const info = await res.json();
    const tag = info.tag_name;
    if (info.draft || info.prerelease || !stable.test(tag)) throw Error('ERR_UPDATER_INVALID_RELEASE_FEED');
    if (!isNewer(tag,app.getVersion())) return {isUpdateAvailable:false};
    const asset = info.assets?.find(a => a.name === artifact);
    if (!asset || !Number.isSafeInteger(asset.size) || asset.size < 1 || asset.size > 1024**3 ||
        !/^sha256:[0-9a-f]{64}$/.test(asset.digest)) throw Error('ERR_UPDATER_NO_FILES_PROVIDED');
    const version = tag.replace(/^v/,'');
    target = { version, size:asset.size, digest:asset.digest.slice(7),
      url:'https://github.com/'+repo+'/releases/download/'+tag+'/'+artifact };
    return { isUpdateAvailable:true, updateInfo:{version,releaseNotes:info.body,releaseDate:info.published_at,files:[{size:asset.size}]} };
  };
  api.downloadUpdate = async () => {
    if (!target) throw Error('ERR_UPDATER_NO_FILES_PROVIDED');
    const asset = target;
    const base = path.join(app.getPath('userData'),'updates');
    await fs.promises.mkdir(base,{recursive:true});
    const output = path.join(base,'XianzunManager-'+asset.version+'.dmg');
    const part = output+'.'+randomUUID()+'.part';
    const finish = () => {
      ready = { file:output, asset };
      api.emit('update-downloaded',{version:asset.version});
      return [output];
    };
    try { await verify(output,asset); return finish(); } catch { /* missing or incomplete cache */ }
    // A big DMG may take much longer than 15 minutes on an active connection.
    // Apply the deadline to the wait for headers or the next nonempty chunk.
    const controller = new AbortController();
    const stalled = Object.assign(Error('No progress while downloading the Mac update'),{code:'ETIMEDOUT'});
    const timer = setTimeout(()=>controller.abort(stalled),idleMs);
    timer.unref();
    let size = 0, last = -1;
    const hash = createHash('sha256');
    const checker = new Transform({transform(chunk,_enc,cb){
      if (chunk.length) timer.refresh();
      size += chunk.length;
      if (size > asset.size) return cb(Error('SHA256 size mismatch'));
      hash.update(chunk);
      const percent = Math.floor(size*100/asset.size);
      if (last !== percent) { last=percent; api.emit('download-progress',{percent}); }
      cb(null,chunk);
    }});
    try {
      const response = await request(asset.url,{signal:controller.signal});
      if (!response.ok || !response.body) {
        controller.abort();
        throw Error('GitHub '+response.status);
      }
      timer.refresh();
      await pipeline(Readable.fromWeb(response.body), checker, fs.createWriteStream(part,{flags:'wx',mode:0o600}),
        {signal:controller.signal});
      clearTimeout(timer);
      if (size !== asset.size || hash.digest('hex') !== asset.digest) throw Error('SHA256 checksum mismatch');
      await fs.promises.rename(part,output);
      return finish();
    } catch (error) {
      if (controller.signal.reason === stalled) throw stalled;
      throw error;
    } finally {
      clearTimeout(timer);
      await fs.promises.unlink(part).catch(()=>{});
    }
  };
  api.openDiskImage = async version => {
    if (!ready || version !== ready.asset.version) throw Error('请先下载新版安装包');
    await verify(ready.file,ready.asset);
    const err = await shell.openPath(ready.file);
    if (err) { shell.showItemInFolder(ready.file); throw Error('无法打开磁盘映像，请在访达中查看'); }
  };
  return api;
}

module.exports = { macProvider, isNewer, artifact };
