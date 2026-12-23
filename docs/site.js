'use strict';

(() => {
  // Share the stable page, even if the visitor opened a help link or used a query string.
  const copy = document.getElementById('copy');
  const share = document.getElementById('share');
  const address = document.querySelector('link[rel="canonical"]').href;
  let hideShare;
  copy.hidden = false;
  copy.addEventListener('click',async () => {
    clearTimeout(hideShare);
    try {
      await navigator.clipboard.writeText(address);
      share.textContent = '已复制最新版下载页链接';
      share.hidden = false;
      hideShare = setTimeout(()=>{share.hidden=true},2400);
    } catch {
      share.textContent = '请手动复制下载页链接';
      const field = document.createElement('input');
      field.readOnly = true;
      field.value = address;
      field.setAttribute('aria-label','最新版下载页链接');
      share.append(field);
      share.hidden = false;
      field.focus();
      field.select();
      field.addEventListener('blur',()=>{share.hidden=true},{once:true});
    }
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!share.hidden){share.hidden=true;copy.focus()}});
  const os = navigator.userAgentData?.platform || navigator.platform || '';
  const mobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
    (/Mac/i.test(os) && navigator.maxTouchPoints > 1);
  const platform = mobile ? '' : /Win/i.test(os) ? 'windows' : /Mac/i.test(os) ? 'mac' : '';
  if (mobile) document.querySelector('.mobile').hidden = false;
  if (platform) {
    const card = document.getElementById(platform);
    card.classList.add('match');
    card.querySelector('.recommend').hidden = false;
    if (platform === 'mac') document.getElementById('platforms').prepend(card);
  }

  // The two permanent links in the HTML work without JavaScript. Only use the
  // API for version, size and a previous compatible build on a one-OS release.
  const repo = 'CLBF5201314/xianzun-manager';
  const sources = { windows:'XianzunManager-Windows-x64.exe', mac:'XianzunManager-Mac.dmg' };
  const stable = r => r && !r.draft && !r.prerelease &&
    /^v\d+\.\d+\.\d+$/.test(r.tag_name) && Array.isArray(r.assets);
  async function releases(suffix) {
    const response = await fetch('https://api.github.com/repos/' + repo + '/releases'+suffix,
      { signal:AbortSignal.timeout(5000), credentials:'omit', referrerPolicy:'no-referrer' });
    if (response.ok) return response.json();
  }
  async function load() {
    const latest = await releases('/latest');
    if (!stable(latest)) return;
    let history;
    for(const [id,name] of Object.entries(sources)){
      const hasAsset = r => r.assets.some(a=>a.name===name && a.state==='uploaded');
      let release = latest;
      if (!hasAsset(latest)) {
        history ??= (await releases('?per_page=25') || []).filter(stable);
        release = history.find(hasAsset);
      }
      if (!release) continue;
      const node = document.getElementById(id);
      const asset = release.assets.find(a=>a.name===name);
      node.querySelector('.version').textContent = release.tag_name;
      if (Number.isSafeInteger(asset.size) && asset.size > 0) {
        const size = node.querySelector('.size');
        size.textContent = Math.round(asset.size / 1048576)+' MB';
        size.hidden = false;
      }
      if (release !== latest) {
        node.querySelector('.download').href = 'https://github.com/'+repo+'/releases/download/'+release.tag_name+'/'+name;
      }
    }
  }
  load().catch(()=>{});
})();
