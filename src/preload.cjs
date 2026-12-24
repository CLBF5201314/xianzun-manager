'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
const api={};for(const key of ['state','scan','stopScan','command','pickRoots','setRoots','import','paste','pref','link','record','file','folder','rename','trash'])api[key]=(...args)=>ipcRenderer.invoke(key,...args);
api.drag=p=>ipcRenderer.send('drag',p);
api.playback=(rate,file)=>ipcRenderer.invoke('playback',rate,file);
api.drop=(files,outgoing)=>{
 const paths=Array.from(files,f=>webUtils.getPathForFile(f)).filter(Boolean);
 if(outgoing){
  const exported=new Set(Array.isArray(outgoing)?outgoing:[outgoing]);
  if(paths.length===exported.size&&paths.every(p=>exported.has(p)))return Promise.resolve({added:[],pending:[]})
 }
 return ipcRenderer.invoke('drop',paths)
};
for(const [fn,channel] of Object.entries({onState:'state',onIndex:'indexed',onScan:'scan-progress',onUpdate:'update',onNotice:'notice',onPlayback:'playback',onExport:'export-start',onExportEnd:'export-end',onRemoval:'removal'})){
 api[fn]=cb=>{const sub=(_,value)=>cb(value);ipcRenderer.on(channel,sub);return ()=>ipcRenderer.removeListener(channel,sub)}
}
contextBridge.exposeInMainWorld('api',api);
