'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {withinArea,createCompactWindows}=require('../src/compact-window.cjs');

function fixture(){
  const app=new EventEmitter(),screen=new EventEmitter(),bars=[];
  let area={x:-1600,y:0,width:1600,height:860},reject;
  screen.getDisplayMatching=screen.getDisplayNearestPoint=()=>({workArea:area});
  class Window extends EventEmitter{
    constructor(options){
      super();
      this.options=options;this.visible=false;this.dead=false;
      this.webContents=Object.assign(new EventEmitter(),{
        setWindowOpenHandler:f=>this.popup=f, getZoomFactor:()=>1.25,send:()=>{}
      });
      if(options)bars.push(this);
    }
    getContentBounds(){return {x:-1200,y:40,width:1000,height:720}}
    loadFile(file,options){this.page=file;this.hash=options.hash;return new Promise((_,fail)=>{reject=fail})}
    isMinimized(){return false}
    isVisible(){return this.visible}
    isDestroyed(){return this.dead}
    showInactive(){this.visible=true;this.level='normal'}
    setAlwaysOnTop(on,level){this.level=on?level:'normal'}
    hide(){this.visible=false}
    show(){this.visible=true;this.emit('show')}
    destroy(){this.dead=true;this.emit('closed')}
    getBounds(){return this.options}
    setPosition(x,y){Object.assign(this.options,{x,y})}
  }
  const a=new Window(),b=new Window();
  a.show(); b.show();
  const manager=createCompactWindows({app,screen,BrowserWindow:Window,dark:()=>true,show:w=>w.show()});
  return {a,b,app,screen,bars,...manager,fail:()=>reject(Error('test')),
    disconnect:()=>{area={x:0,y:25,width:1200,height:750};screen.emit('display-removed')}};
}

test('收纳条在当前工作区内，处理负坐标、缩放和显示器断开',()=>{
  assert.deepEqual(withinArea(-150,9999,{x:-1600,y:0,width:1600,height:850}),{x:-174,y:804,width:174,height:46});
  const {a,bars,fold,disconnect}=fixture();
  assert.ok(fold(a,{x:160,y:24}));
  const bar=bars[0],o=bar.options;
  assert.deepEqual([o.x,o.y],[-1149,47]);
  assert.ok(o.alwaysOnTop&&o.skipTaskbar&&!o.frame&&!o.resizable);
  assert.ok(o.webPreferences.sandbox&&!o.webPreferences.preload);
  assert.equal(bar.popup().action,'deny');
  assert.equal(bar.hash,'dark');
  bar.emit('ready-to-show');
  assert.equal(bar.level,'floating');
  disconnect();assert.equal(o.x,0);assert.equal(o.y,47);
});

test('收纳不改动主窗口，快速连点只建一条，展开和托盘恢复互不干扰',()=>{
  const {a,b,bars,fold,ownerOf,isFolded}=fixture();
  a.maximized=true;a.top=false;
  assert.ok(fold(a));assert.ok(!fold(a));assert.equal(bars.length,1);
  a.emit('show');
  assert.ok(!fold(a)&&isFolded(a)&&!bars[0].isDestroyed());
  assert.equal(a.visible,true);
  bars[0].emit('ready-to-show');assert.ok(!a.isVisible());
  a.emit('show');assert.ok(isFolded(a));
  assert.ok(isFolded(a));assert.equal(ownerOf(bars[0]),a);
  assert.ok(fold(b));bars[1].emit('ready-to-show');
  bars[0].destroy();
  assert.ok(a.isVisible()&&!b.isVisible()&&!isFolded(a)&&isFolded(b));
  assert.ok(a.maximized&&!a.top);
  b.show();assert.ok(bars[1].isDestroyed()&&!isFolded(b));
  assert.equal(a.listenerCount('show'),0);assert.equal(b.listenerCount('closed'),0);
});

test('收纳条加载失败、渲染进程异常、退出或原窗口关闭时不遗留空窗口',async()=>{
  const {a,b,bars,fold,isFolded,fail,app}=fixture();
  fold(a);fail();await new Promise(r=>setImmediate(r));
  assert.ok(a.isVisible()&&!isFolded(a));
  fold(a);bars[1].emit('ready-to-show');bars[1].webContents.emit('render-process-gone');
  assert.ok(a.isVisible()&&!isFolded(a));
  fold(a);bars[2].emit('ready-to-show');a.destroy();
  assert.ok(bars[2].isDestroyed()&&!isFolded(a));
  fold(b);bars[3].emit('ready-to-show');app.emit('before-quit');
  assert.ok(!b.isVisible()&&bars[3].isDestroyed()&&!isFolded(b));
});
