(()=>{
  'use strict';

  let championObserver=null;

  function placeExtensionPanels(){
    const champSlot=document.getElementById('admin-slot-champions')||document.querySelector('.admin-grid');
    const creditSlot=document.getElementById('admin-slot-credits')||document.querySelector('.admin-grid');
    const champPanel=document.getElementById('champion-thumb-panel');
    const creditPanel=document.getElementById('credit-covers-panel');

    if(champPanel&&champSlot){
      if(champPanel.parentElement!==champSlot)champSlot.appendChild(champPanel);
      champPanel.dataset.adminPosition='tab-slot';
    }
    if(creditPanel&&creditSlot){
      if(creditPanel.parentElement!==creditSlot)creditSlot.appendChild(creditPanel);
      creditPanel.dataset.adminPosition='tab-slot';
    }
    if(champPanel&&creditPanel&&champPanel.parentElement?.id==='admin-slot-champions'&&creditPanel.parentElement?.id==='admin-slot-credits'){
      championObserver?.disconnect();
      championObserver=null;
      return true;
    }
    return false;
  }

  function mount(){
    const wrap=document.querySelector('.admin-wrap');
    if(!wrap)return setTimeout(mount,80);

    if(!placeExtensionPanels()){
      championObserver=new MutationObserver(placeExtensionPanels);
      championObserver.observe(wrap,{childList:true,subtree:true});
    }
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
