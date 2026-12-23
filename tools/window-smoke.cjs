'use strict';
const {app,BrowserWindow,clipboard}=require('electron');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {setTimeout:wait}=require('node:timers/promises');

module.exports=async function checkWindow(wc,output){
  const owner=BrowserWindow.fromWebContents(wc);
  const js=s=>wc.executeJavaScript(s,true);
  async function until(test,label){
    for(let n=0;n<180;n++){if(await test())return;await wait(50)}
    throw Error('Timeout: '+label);
  }
  // Exercise the real preload and main-process command. Never touch a user's clipboard.
  let copied='';
  const original=clipboard.writeText;
  clipboard.writeText=text=>{copied=text};
  try{
    await js("document.querySelector('#titlebar [data-op=settings]').click();document.querySelector('[data-page=about]').click();document.querySelector('.contact').click()");
    await until(()=>copied==='CLBF5200','copy contact');
    await js("document.querySelector('.portrait').click()");
    assert.equal(await js("document.querySelector('#portraitZoom img').decode().then(()=>document.querySelector('#portraitZoom img').naturalWidth)"),1024);
    await js("document.querySelector('#portraitZoom button').click()");
    for(const code of ['wechat','alipay']){
      await js("document.querySelector('.supportCode."+code+"').click()");
      await js("document.querySelector('#supportZoom img').decode()");
      assert.ok(await js("document.querySelector('#supportZoom[open] img').src.endsWith('/"+code+".png')"));
      await js("document.querySelector('#supportZoom .icon').click()");
    }
    await js("document.querySelector('#dialog').close()");
  }finally{clipboard.writeText=original}

  // Keep UI suppressed locally. In GitHub's disposable macOS session also
  // exercise native show/hide with a real window, including a maximized cycle.
  const native=process.platform==='darwin'&&process.env.GITHUB_ACTIONS==='true';
  const saved={show:owner.show,hide:owner.hide,isVisible:owner.isVisible,focus:owner.focus};
  let visible=true;
  if(native){
    owner.show=()=>owner.showInactive();
    owner.showInactive();
    await until(()=>owner.isVisible(),'show on macOS');
  }else{
    owner.isVisible=()=>visible;
    owner.hide=()=>{visible=false};
    owner.show=()=>{visible=true;owner.emit('show')};
    owner.focus=()=>{};
  }
  try{
    for(const cycle of [0,1]){
      if(native&&cycle){owner.maximize();await wait(500)}
      const before=owner.getBounds(),max=owner.isMaximized(),pin=owner.isAlwaysOnTop();
      const created=[];
      const track=(_event,w)=>{
        created.push(w.id);
        if(!native)w.showInactive=()=>{};
        w.webContents.setBackgroundThrottling(false);
      };
      app.on('browser-window-created',track);
      const started=Date.now();
      try{
        await js("document.querySelector('#foldWindow').click();document.querySelector('#foldWindow').click()");
        await until(()=>created.length&&!owner.isVisible(),'fold');
      }finally{
        app.off('browser-window-created',track);
        console.log('fold events',JSON.stringify({created,owner:owner.id,windows:BrowserWindow.getAllWindows().map(w=>[w.id,w.isVisible(),w.isAlwaysOnTop(),path.basename(w.webContents.getURL())])}));
      }
      const elapsed=Date.now()-started;
      assert.equal(BrowserWindow.getAllWindows().length,2);
      const bar=BrowserWindow.getAllWindows().find(w=>w!==owner&&w.webContents.getURL().includes('/compact.html'));
      assert.ok(bar&&!bar.isDestroyed());
      assert.deepEqual(created,[bar.id]);
      console.log('compact window',JSON.stringify({native,visible:bar.isVisible(),pinned:bar.isAlwaysOnTop(),bounds:bar.getBounds(),max}));
      await until(()=>bar.isAlwaysOnTop()&&(!native||bar.isVisible()),'visible floating bar');
      assert.ok(bar.webContents.getURL().includes('/compact.html'));
      const exec=s=>bar.webContents.executeJavaScript(s,true);
      const info=await exec("({width:innerWidth,height:innerHeight,api:!!window.api,overflow:document.body.scrollWidth>innerWidth,ready:document.images[0].naturalWidth>0})");
      assert.equal(info.api,false);assert.ok(info.ready&&!info.overflow);
      assert.ok(info.width<=180&&info.height<=52);
      const image=await bar.webContents.capturePage();
      if(!image.isEmpty())fs.writeFileSync(path.join(output,'compact-bar.png'),image.toPNG());
      const [x,y]=bar.getPosition();bar.setPosition(x+15,y+20);
      if(cycle===0)await exec("document.querySelector('button').click()").catch(e=>{if(!bar.isDestroyed())throw e});
      else bar.close();
      await until(()=>bar.isDestroyed()&&owner.isVisible(),'restore');
      assert.deepEqual(owner.getBounds(),before);
      assert.equal(owner.isMaximized(),max);assert.equal(owner.isAlwaysOnTop(),pin);
      console.log('PASS compact',JSON.stringify({native,max,elapsed,info}));
    }
  }finally{
    if(native)owner.hide();
    Object.assign(owner,saved);
  }
};
