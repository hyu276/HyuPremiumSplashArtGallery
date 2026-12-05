'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ArtworkCard from '@/components/ArtworkCard';
import ArtworkTitleFitter from '@/components/ArtworkTitleFitter';
import type { Artwork, ArtworkTaxonomyGroup } from '@/lib/catalogue';
import {
  alphaCompare,
  artworkExpandedUrl,
  artworkPreview,
  artworkSrcSet,
  normSearchText
} from '@/lib/catalogue';

const INITIAL_EAGER_COUNT=6;

type TaxonomyMode='skinlines'|'universes';
type SortMode='popular'|'alpha';
type ViewMode='grid'|'list';
type SkinlineStat={name:string;count:number};

function getGridColumns(mode:TaxonomyMode,width:number):number{
  if(mode==='universes')return width<=900?1:2;
  if(width<=480)return 1;
  if(width<=900)return 2;
  if(width<=1180)return 3;
  return 4;
}

function collectGroupSkinlines(group:ArtworkTaxonomyGroup):SkinlineStat[]{
  const counts=new Map<string,number>();
  for(const item of group.items){
    for(const line of item.skinlines){
      if(!line)continue;
      counts.set(line,(counts.get(line)||0)+1);
    }
  }
  return [...counts.entries()]
    .sort((a,b)=>b[1]-a[1]||alphaCompare(a[0],b[0]))
    .map(([name,count])=>({name,count}));
}

function matchesGroupQuery(group:ArtworkTaxonomyGroup,needle:string){
  if(!needle)return true;
  if(normSearchText(group.name).includes(needle))return true;
  return group.items.some(item=>{
    const text=[item.name,item.category,item.credit,...item.skinlines,...item.universes].join(' ');
    return normSearchText(text).includes(needle);
  });
}

function CollectionDrawer({
  mode,
  group,
  skinlines,
  activeSkinline,
  expandedId,
  pendingId,
  onSelectSkinline,
  onToggleArtwork,
  onOriginalReady,
  onClose
}:{
  mode:TaxonomyMode;
  group:ArtworkTaxonomyGroup;
  skinlines:SkinlineStat[];
  activeSkinline:string;
  expandedId:string|null;
  pendingId:string|null;
  onSelectSkinline:(name:string)=>void;
  onToggleArtwork:(item:Artwork)=>void;
  onOriginalReady:(id:string)=>void;
  onClose:()=>void;
}){
  const visibleItems=useMemo(()=>{
    if(mode!=='universes'||!activeSkinline)return group.items;
    return group.items.filter(item=>item.skinlines.includes(activeSkinline));
  },[mode,group.items,activeSkinline]);

  useEffect(()=>{
    if(!expandedId)return;
    const onKeyDown=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){
        const current=visibleItems.find(item=>item.id===expandedId);
        if(current)onToggleArtwork(current);
      }
    };
    window.addEventListener('keydown',onKeyDown);
    return()=>window.removeEventListener('keydown',onKeyDown);
  },[expandedId,visibleItems,onToggleArtwork]);

  return <div className="tax-drawer" role="region" aria-label={`Bộ sưu tập ${group.name}`}>
    <div className="tax-drawer-head">
      <div className="tax-drawer-title-group">
        <span className="tax-drawer-eyebrow">{mode==='universes'?'Dòng trang phục đa vũ trụ':'Trang phục theo bộ'} · {visibleItems.length} tác phẩm</span>
        <h2 className="tax-drawer-title">{group.name}</h2>
      </div>
      <button type="button" className="tax-drawer-close" onClick={onClose}>Đóng ×</button>
    </div>

    {mode==='universes'&&skinlines.length>1?<div className="tax-subfilters" role="group" aria-label={`Lọc skinline trong ${group.name}`}>
      <button type="button" className={`tax-subchip${!activeSkinline?' is-active':''}`} onClick={()=>onSelectSkinline('')}>
        <span>Tất cả skinline</span>
        <small>{group.items.length}</small>
      </button>
      {skinlines.map(line=><button
        key={line.name}
        type="button"
        className={`tax-subchip${activeSkinline===line.name?' is-active':''}`}
        onClick={()=>onSelectSkinline(line.name)}
      >
        <span>{line.name}</span>
        <small>{line.count}</small>
      </button>)}
    </div>:null}

    <div className="gallery-grid">
      {visibleItems.map((item,idx)=><ArtworkCard
        key={item.id}
        item={item}
        index={idx}
        expanded={expandedId===item.id}
        pending={pendingId===item.id}
        showSkinlineTag={mode==='universes'}
        expandedUrl={artworkExpandedUrl(item)}
        onToggle={onToggleArtwork}
        onOriginalReady={onOriginalReady}
      />)}
    </div>
  </div>;
}

export default function TaxonomyGalleryClient({mode,groups}:{mode:TaxonomyMode;groups:ArtworkTaxonomyGroup[]}){
  const [query,setQuery]=useState('');
  const [sortBy,setSortBy]=useState<SortMode>('popular');
  const [viewMode,setViewMode]=useState<ViewMode>('grid');
  const [columns,setColumns]=useState<number>(mode==='universes'?2:4);
  const [openName,setOpenName]=useState<string|null>(null);
  const [activeSubSkinline,setActiveSubSkinline]=useState('');
  const [expandedId,setExpandedId]=useState<string|null>(null);
  const [pendingId,setPendingId]=useState<string|null>(null);
  const showcaseRef=useRef<HTMLDivElement|null>(null);

  useEffect(()=>{
    const syncColumns=()=>setColumns(getGridColumns(mode,window.innerWidth));
    syncColumns();
    const queries=['(max-width: 1180px)','(max-width: 900px)','(max-width: 480px)'].map(q=>window.matchMedia(q));
    queries.forEach(mql=>mql.addEventListener('change',syncColumns));
    return()=>queries.forEach(mql=>mql.removeEventListener('change',syncColumns));
  },[mode]);

  const skinlinesByGroup=useMemo(
    ()=>new Map(groups.map(group=>[group.name,collectGroupSkinlines(group)])),
    [groups]
  );

  const filteredGroups=useMemo(()=>{
    const needle=normSearchText(query);
    const matched=needle?groups.filter(group=>matchesGroupQuery(group,needle)):groups;
    return [...matched].sort((a,b)=>{
      if(sortBy==='popular')return b.items.length-a.items.length||alphaCompare(a.name,b.name);
      return alphaCompare(a.name,b.name);
    });
  },[groups,query,sortBy]);

  const openGroup=useMemo(
    ()=>filteredGroups.find(group=>group.name===openName)||null,
    [filteredGroups,openName]
  );

  const openIndex=openGroup?filteredGroups.findIndex(group=>group.name===openGroup.name):-1;
  const drawerAfterIndex=openIndex>=0
    ?Math.min(filteredGroups.length-1,Math.floor(openIndex/columns)*columns+columns-1)
    :-1;

  function toggleGroup(name:string){
    const opening=openName!==name;
    setOpenName(opening?name:null);
    setActiveSubSkinline('');
    setExpandedId(null);
    setPendingId(null);
    if(opening&&viewMode==='grid'){
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        showcaseRef.current?.scrollIntoView({behavior:window.matchMedia?.('(max-width:760px)').matches?'auto':'smooth',block:'nearest'});
      }));
    }
  }

  const handleToggleArtwork=useCallback((item:Artwork)=>{
    setExpandedId(current=>{
      const next=current===item.id?null:item.id;
      setPendingId(next);
      return next;
    });
  },[]);

  const handleOriginalReady=useCallback((itemId:string)=>{
    setPendingId(current=>current===itemId?null:current);
  },[]);

  if(!groups.length){
    const label=mode==='skinlines'?'trang phục theo bộ':'dòng trang phục';
    return <section className="tax-empty" id="catalog">
      <strong>Chưa có {label}.</strong>
      <span>Bộ sưu tập sẽ xuất hiện khi artwork được phân loại.</span>
    </section>;
  }

  return <section className="tax-catalog" id="catalog">
    <ArtworkTitleFitter/>

    <div className="tax-toolbar">
      <div className="tax-search-box">
        <span className="tax-search-icon" aria-hidden="true">⌕</span>
        <input
          className="tax-search-input"
          type="search"
          value={query}
          onChange={e=>setQuery(e.target.value)}
          placeholder={mode==='universes'?'Tìm dòng trang phục, skinline hoặc tướng...':'Tìm bộ trang phục, tướng hoặc tên skin...'}
          aria-label={mode==='universes'?'Tìm dòng trang phục':'Tìm bộ trang phục'}
        />
        {query?<button type="button" className="tax-search-clear" aria-label="Xóa từ khóa" onClick={()=>setQuery('')}>×</button>:null}
      </div>

      <div className="tax-toolbar-controls">
        <div className="tax-segmented" role="group" aria-label="Sắp xếp bộ sưu tập">
          <button type="button" className={`tax-seg-btn${sortBy==='popular'?' is-active':''}`} aria-pressed={sortBy==='popular'} onClick={()=>setSortBy('popular')}>Nhiều skin nhất</button>
          <button type="button" className={`tax-seg-btn${sortBy==='alpha'?' is-active':''}`} aria-pressed={sortBy==='alpha'} onClick={()=>setSortBy('alpha')}>A → Z</button>
        </div>
        <div className="tax-segmented" role="group" aria-label="Kiểu hiển thị">
          <button type="button" className={`tax-seg-btn${viewMode==='grid'?' is-active':''}`} aria-pressed={viewMode==='grid'} onClick={()=>setViewMode('grid')}>Lưới</button>
          <button type="button" className={`tax-seg-btn${viewMode==='list'?' is-active':''}`} aria-pressed={viewMode==='list'} onClick={()=>setViewMode('list')}>Danh mục</button>
        </div>
        <span className="tax-count-badge">
          <strong>{filteredGroups.length}</strong> / {groups.length} {mode==='universes'?'vũ trụ':'bộ'}
        </span>
      </div>
    </div>

    {!filteredGroups.length?<div className="tax-empty">
      <strong>Không tìm thấy bộ sưu tập phù hợp.</strong>
      <span>Thử từ khóa khác hoặc xóa bộ lọc tìm kiếm hiện tại.</span>
    </div>:viewMode==='grid'?<div className={`tax-grid is-${mode}`}>
      {filteredGroups.map((group,index)=>{
        const isOpen=openName===group.name;
        const subLines=skinlinesByGroup.get(group.name)||[];
        return <Fragment key={group.name}>
          <button
            type="button"
            className={`tax-card${isOpen?' is-open':''}`}
            aria-expanded={isOpen}
            onClick={()=>toggleGroup(group.name)}
          >
            <img
              className="tax-card-img"
              src={artworkPreview(group.representative,640)}
              srcSet={artworkSrcSet(group.representative)||undefined}
              sizes={mode==='universes'?'(max-width:900px) 100vw,50vw':'(max-width:480px) 100vw,(max-width:900px) 50vw,(max-width:1180px) 33vw,25vw'}
              alt=""
              loading={index<INITIAL_EAGER_COUNT?'eager':'lazy'}
              decoding="async"
              fetchPriority={index<INITIAL_EAGER_COUNT?'high':'low'}
            />
            <span className="tax-card-scrim" aria-hidden="true"/>
            <span className="tax-card-top">
              <span className="tax-card-index">{String(index+1).padStart(2,'0')}</span>
              <span className="tax-card-count">{group.items.length} artwork</span>
            </span>
            <span className="tax-card-body">
              <strong className="tax-card-title">{group.name}</strong>
              {mode==='universes'&&subLines.length?<span className="tax-card-chips">
                {subLines.slice(0,3).map(line=><span className="tax-card-chip" key={line.name}>{line.name}</span>)}
                {subLines.length>3?<span className="tax-card-chip">+{subLines.length-3} bộ khác</span>:null}
              </span>:null}
            </span>
          </button>
          {openGroup&&index===drawerAfterIndex?<div ref={showcaseRef} className="tax-grid-drawer-slot">
            <CollectionDrawer
              mode={mode}
              group={openGroup}
              skinlines={skinlinesByGroup.get(openGroup.name)||[]}
              activeSkinline={activeSubSkinline}
              expandedId={expandedId}
              pendingId={pendingId}
              onSelectSkinline={line=>{setActiveSubSkinline(line);setExpandedId(null);setPendingId(null);}}
              onToggleArtwork={handleToggleArtwork}
              onOriginalReady={handleOriginalReady}
              onClose={()=>{setOpenName(null);setExpandedId(null);setPendingId(null);}}
            />
          </div>:null}
        </Fragment>;
      })}
    </div>:<div className="tax-index-list">
      {filteredGroups.map((group,index)=>{
        const isOpen=openName===group.name;
        const subLines=skinlinesByGroup.get(group.name)||[];
        return <section key={group.name} className={`tax-index-group${isOpen?' is-open':''}`}>
          <button type="button" className="tax-index-trigger" aria-expanded={isOpen} onClick={()=>toggleGroup(group.name)}>
            <span className="tax-index-num">{String(index+1).padStart(2,'0')}</span>
            <span className="tax-index-info">
              <strong className="tax-index-name">{group.name}</strong>
              {mode==='universes'&&subLines.length?<span className="tax-index-sub">{subLines.slice(0,5).map(line=>line.name).join(' · ')}{subLines.length>5?` · +${subLines.length-5} bộ`:''}</span>:null}
            </span>
            <span className="tax-index-thumb" aria-hidden="true">
              <img
                src={artworkPreview(group.representative,640)}
                srcSet={artworkSrcSet(group.representative)||undefined}
                sizes="(max-width:760px) 96px,144px"
                alt=""
                loading={index<INITIAL_EAGER_COUNT?'eager':'lazy'}
                decoding="async"
                fetchPriority={index<INITIAL_EAGER_COUNT?'high':'low'}
              />
            </span>
            <span className="tax-index-meta">
              <span className="tax-index-count">{String(group.items.length).padStart(2,'0')} artwork</span>
              <span className="tax-index-toggle" aria-hidden="true">+</span>
            </span>
          </button>
          {isOpen?<CollectionDrawer
            mode={mode}
            group={group}
            skinlines={subLines}
            activeSkinline={activeSubSkinline}
            expandedId={expandedId}
            pendingId={pendingId}
            onSelectSkinline={line=>{setActiveSubSkinline(line);setExpandedId(null);setPendingId(null);}}
            onToggleArtwork={handleToggleArtwork}
            onOriginalReady={handleOriginalReady}
            onClose={()=>{setOpenName(null);setExpandedId(null);setPendingId(null);}}
          />:null}
        </section>;
      })}
    </div>}
  </section>;
}
