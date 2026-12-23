'use strict';
document.body.classList.toggle('dark',location.hash==='#dark');
document.querySelector('button').addEventListener('click',()=>window.close());
window.addEventListener('keydown',event=>{
  if(event.key==='Escape')window.close();
});
