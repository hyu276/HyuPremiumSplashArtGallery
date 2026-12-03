(()=>{
  'use strict';

  let championObserver=null;

  function panelByHeading(root,needle){
    const normalized=needle.toLowerCase();
    return [...root.querySelectorAll('.admin-panel')].find(panel=>String(panel.querySelector('h2')?.textContent||'').trim().toLowerCase().includes(normalized))||null;
  }

  function placeExtensionPanels(){
    const grid=document.querySelector('.admin-grid');
    if(!grid)return false;
    const champPanel=document.getElementById('champion-thumb-panel');
    const creditPanel=document.getElementById('credit-covers-panel');
    if(champPanel){
      if(champPanel.parentElement!==grid)grid.appendChild(champPanel);
      champPanel.dataset.adminPosition='bottom';
    }
    if(creditPanel){
      if(creditPanel.parentElement!==grid)grid.appendChild(creditPanel);
      creditPanel.dataset.adminPosition='bottom';
    }
    if(champPanel&&creditPanel){
      championObserver?.disconnect();
      championObserver=null;
      return true;
    }
    return false;
  }

  function mount(){
    const wrap=document.querySelector('.admin-wrap');
    if(!wrap)return setTimeout(mount,80);
    if(document.getElementById('admin-page-nav'))return placeExtensionPanels();

    const auth=panelByHeading(wrap,'đăng nhập');
    const artwork=panelByHeading(wrap,'tác phẩm');
    const options=panelByHeading(wrap,'tùy chọn tác phẩm');
    const optimizer=panelByHeading(wrap,'tối ưu ảnh tác phẩm');
    const skinlines=wrap.querySelector('.skinline-manager');
    const universes=wrap.querySelector('.universe-manager');
    const team=wrap.querySelector('.team-manager');
    const artworkList=wrap.querySelector('.admin-list')?.closest('.admin-panel');

    if(auth)auth.id='admin-auth';
    if(artwork)artwork.id='admin-artwork-editor';
    if(options)options.id='admin-options';
    if(optimizer)optimizer.id='admin-optimizer';
    if(skinlines)skinlines.id='admin-skinlines';
    if(universes)universes.id='admin-universes';
    if(team)team.id='admin-team';
    if(artworkList)artworkList.id='admin-artwork-list';

    const nav=document.createElement('nav');
    nav.id='admin-page-nav';
    nav.className='admin-page-nav';
    nav.setAttribute('aria-label','Điều hướng trang quản trị');
    nav.innerHTML=`
      <a href="#admin-auth">Xác thực</a>
      <a href="#admin-artwork-editor">Tác phẩm</a>
      <a href="#admin-options">Tùy chọn</a>
      <a href="#admin-optimizer">Tối ưu ảnh</a>
      <a href="#admin-artwork-list">Danh sách artwork</a>
      <a href="#admin-skinlines">Skinline</a>
      <a href="#admin-universes">Skin Universe</a>
      <a href="#admin-team">Đội ngũ</a>
      <a href="#champion-thumb-panel">Thumbnail trang Tướng</a>
      <a href="#credit-covers-panel">Ảnh Đội ngũ sáng tạo</a>
      <a href="./landing-artwork-admin.html">Artwork Netlify ↗</a>`;

    const top=wrap.querySelector('.admin-top');
    if(top)top.insertAdjacentElement('afterend',nav);else wrap.prepend(nav);

    if(!placeExtensionPanels()){
      championObserver=new MutationObserver(placeExtensionPanels);
      championObserver.observe(wrap,{childList:true,subtree:true});
    }
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
