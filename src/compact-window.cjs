'use strict';

const path = require('node:path');
const width = 174, height = 46;
const page = path.join(__dirname, 'ui', 'compact.html');

// Keep the restore button under the original title-bar button in screen DIPs.
// Work areas can have negative origins and exclude a Dock or taskbar.
function withinArea(x, y, area) {
  const clamp = (n, start, size) => Math.max(start, Math.min(Math.round(n), start + size));
  return {x:clamp(x,area.x,area.width-width),y:clamp(y,area.y,area.height-height),width,height};
}

function createCompactWindows({app, screen, BrowserWindow, icon, dark, show}) {
  const bars = new Map();
  let quitting = false;
  function ownerOf(win) {
    for (const [owner,bar] of bars) if (bar===win) return owner;
    return win;
  }
  function keepVisible(bar) {
    if (bar.isDestroyed()) return;
    const bounds = bar.getBounds();
    const {x,y} = withinArea(bounds.x,bounds.y,screen.getDisplayMatching(bounds).workArea);
    if (x!==bounds.x || y!==bounds.y) bar.setPosition(x,y);
  }
  const align = () => { for (const bar of bars.values()) keepVisible(bar); };
  screen.on('display-removed',align);
  screen.on('display-metrics-changed',align);

  function fold(owner, point) {
    if (quitting || owner.isDestroyed() || owner.isMinimized() || !owner.isVisible() || bars.has(owner)) return false;
    const bounds = owner.getContentBounds();
    const zoom = owner.webContents.getZoomFactor();
    const cx = Number.isFinite(point?.x) ? point.x * zoom : 148;
    const cy = Number.isFinite(point?.y) ? point.y * zoom : 25;
    const anchor = {x:bounds.x+Math.round(Math.min(bounds.width,Math.max(0,cx))),
                    y:bounds.y+Math.round(Math.min(bounds.height,Math.max(0,cy)))};
    const position = withinArea(anchor.x-(width-25),anchor.y-height/2,screen.getDisplayNearestPoint(anchor).workArea);
    const night = dark();
    // A separate, local-only surface avoids resizing or reloading the live library.
    // No preload, Node access or IPC bridge is exposed to this surface.
    const bar = new BrowserWindow({
      ...position, frame:false, show:false, resizable:false, maximizable:false,
      minimizable:false, fullscreenable:false, alwaysOnTop:true, skipTaskbar:true,
      title:'仙尊管理器', icon, autoHideMenuBar:true, hasShadow:true,
      backgroundColor:night?'#26272d':'#f8f9fc',
      webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,webviewTag:false},
    });
    bars.set(owner,bar);
    bar.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    bar.webContents.on('will-navigate',e=>e.preventDefault());
    let folded = false;
    function detach() {
      if (bars.get(owner)!==bar) return;
      bars.delete(owner);
      owner.off('show',onShown);
      owner.off('closed',dismiss);
    }
    function dismiss() {
      folded=false;
      detach();
      if (!bar.isDestroyed()) bar.destroy();
    }
    // macOS may deliver the main window's original show event asynchronously,
    // after the user has already clicked fold. It does not mean "restore".
    function onShown() {
      if (folded && owner.isVisible()) dismiss();
    }
    owner.on('show',onShown);
    owner.once('closed',dismiss);
    bar.once('closed',()=>{
      detach();
      if (folded && !quitting && !owner.isDestroyed()) show(owner);
    });
    bar.webContents.once('render-process-gone',()=>{ if (!bar.isDestroyed()) bar.destroy(); });
    bar.on('moved',()=>keepVisible(bar));
    bar.once('ready-to-show',()=>{
      if (quitting || owner.isDestroyed() || !owner.isVisible() || owner.isMinimized()) return dismiss();
      keepVisible(bar);
      bar.showInactive();
      // On macOS ordering a window front without activating it can change
      // the native window level. Apply it after ordering; leave the owner alone.
      bar.setAlwaysOnTop(true,'floating');
      folded=true;
      owner.hide();
    });
    bar.loadFile(page,{hash:night?'dark':'light'}).catch(()=>{
      if (!bar.isDestroyed()) bar.destroy();
      if (!owner.isDestroyed() && !quitting && !bars.has(owner)) owner.webContents.send('notice','暂时无法收纳窗口，请重试');
    });
    return true;
  }
  app.on('before-quit',()=>{
    quitting=true;
    for (const bar of bars.values()) if (!bar.isDestroyed()) bar.destroy();
    screen.off('display-removed',align);
    screen.off('display-metrics-changed',align);
  });
  return {fold,ownerOf,isFolded:w=>bars.has(w)};
}
module.exports={createCompactWindows,withinArea};
