'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AdminTaxonomyManager, { type AdminTaxonomyRepresentatives, type AdminUniverse } from '@/components/AdminTaxonomyManager';
import AdminCompactPicker from '@/components/AdminCompactPicker';
import { rememberAdminToken, restoreAdminToken, forgetAdminToken } from '@/lib/admin-persistent-session';
import { prepareSkinRankBadge } from '@/lib/skin-rank-badge-image';

type Choice={name:string;sort_order?:number};
type MediaVariant={url:string;width:number;height:number;bytes?:number;mimeType?:string};
type Artwork={id:string;source?:string;sourceId?:string;name:string;description?:string|null;image:string;thumbnail?:string;variants?:Record<string,MediaVariant>;media?:{original?:MediaVariant};expanded?:MediaVariant&{sha256?:string};tags:string[];hidden:boolean;category:string;rank:string;rankOrder?:number;credit:string;isVietnameseSkin:boolean;skinline?:string;skinlines?:string[];universes?:string[];updatedAt?:string};
type PendingUpload={file:File;path:string;previewUrl:string};
type TeamMember={id:number;name:string;image:string;variants?:Record<string,MediaVariant>;media?:{original?:MediaVariant};sort_order:number;hidden:boolean;facebook_url:string;facebook_hidden:boolean;tiktok_url:string;tiktok_hidden:boolean;youtube_url?:string;youtube_hidden?:boolean;soundcloud_url?:string;soundcloud_hidden?:boolean;instagram_url:string;instagram_hidden:boolean;x_url:string;x_hidden:boolean;linkedin_url:string;linkedin_hidden:boolean;pinterest_url:string;pinterest_hidden:boolean;artstation_url:string;artstation_hidden:boolean;deviantart_url:string;deviantart_hidden:boolean};
type Status={text:string;type?:'ok'|'err'|'warn'|''};
type ArtworkForm={editingId:string;name:string;description:string;category:string;rank:string;credit:string;skinline:string;image:string;isVietnameseSkin:boolean};
type TeamForm={id:string;name:string;order:string;hidden:boolean;image:string;facebook:string;facebookHidden:boolean;tiktok:string;tiktokHidden:boolean;youtube:string;youtubeHidden:boolean;soundcloud:string;soundcloudHidden:boolean;instagram:string;instagramHidden:boolean;x:string;xHidden:boolean;linkedin:string;linkedinHidden:boolean;pinterest:string;pinterestHidden:boolean;artstation:string;artstationHidden:boolean;deviantart:string;deviantartHidden:boolean};
type BackendResponse={user:{login:string};branch:string;catalogue:{items:Artwork[];categories:string[];ranks:string[];credits:string[];skinlines?:string[];universes?:AdminUniverse[];taxonomyRepresentatives?:Partial<AdminTaxonomyRepresentatives>;rankBadges?:Record<string,string>};team:TeamMember[];seo:Record<string,unknown>;storage:{provider?:string;publicBaseUrl?:string;bucket?:string}};

type AdminTab='artworks'|'taxonomy'|'options'|'recentUploads'|'optimizer'|'champions'|'credits'|'team'|'auth';
type ArtworkQuickFilter='all'|'visible'|'hidden'|'vn'|'unoptimized';
type RecentUploadFilter='all'|'pending'|'published';
type RecentUploadEntry={
  id:string;
  title:string;
  subtitle:string;
  previewUrl:string;
  copyUrl:string;
  status:'pending'|'published'|'hidden';
  timestampMs:number;
  timeLabel:string;
  artwork?:Artwork;
};

const MAX_IMAGE_BYTES=10*1024*1024;
const ACCEPTED=new Set(['image/jpeg','image/png','image/webp','image/gif']);
const LAST_CHOICES_KEY='hyu_admin_last_artwork_choices';
const KEEP_NAME_KEY='hyu_admin_keep_name';
const EMPTY_FORM:ArtworkForm={editingId:'',name:'',description:'',category:'',rank:'',credit:'',skinline:'',image:'',isVietnameseSkin:false};
const EMPTY_TEAM:TeamForm={id:'',name:'',order:'0',hidden:false,image:'',facebook:'',facebookHidden:false,tiktok:'',tiktokHidden:false,youtube:'',youtubeHidden:false,soundcloud:'',soundcloudHidden:false,instagram:'',instagramHidden:false,x:'',xHidden:false,linkedin:'',linkedinHidden:false,pinterest:'',pinterestHidden:false,artstation:'',artstationHidden:false,deviantart:'',deviantartHidden:false};
const ADMIN_BACKEND=typeof window!=='undefined'&&window.location.hostname==='hyu276.github.io'?'https://hyupremium.vercel.app/api/admin-backend':'/api/admin-backend';
const SOCIAL_KEYS=['facebook','tiktok','youtube','soundcloud','instagram','x','linkedin','pinterest','artstation','deviantart'] as const;

function slug(value:string){return String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
function fileExt(file:File){return ({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'} as Record<string,string>)[file.type]||'jpg'}
function normalizeUrl(value:string,label:string){const raw=value.trim();if(!raw)return '';try{const url=new URL(raw);if(!/^https?:$/.test(url.protocol))throw new Error();return url.href}catch{throw new Error(`${label} phải là URL http(s) hợp lệ.`)}}
function uniqueCloneId(items:Artwork[],source:Artwork){const base=`${source.id}-copy`;let v=base,n=2;while(items.some(x=>x.id===v))v=`${base}-${n++}`;return v}
function uniqueCloneName(items:Artwork[],source:Artwork){const base=`${source.name} Copy`;const names=new Set(items.map(x=>x.name.toLowerCase()));let v=base,n=2;while(names.has(v.toLowerCase()))v=`${base} ${n++}`;return v}
function choiceByName(rows:Choice[],name:string){return rows.find(x=>x.name.toLowerCase()===name.trim().toLowerCase())}
function completeArtworkVariants(x:Artwork){return ['640','960','1600'].every(width=>Boolean(x.variants?.[width]?.url))}
function sameName(a:string,b:string){return a.trim().toLowerCase()===b.trim().toLowerCase()}
function uniqueNames(values:string[]){const out:string[]=[];for(const raw of values){const name=String(raw||'').trim();if(name&&!out.some(value=>sameName(value,name)))out.push(name)}return out}

function matchesQuickFilter(item:Artwork,filter:ArtworkQuickFilter){
  if(filter==='visible')return !item.hidden;
  if(filter==='hidden')return item.hidden;
  if(filter==='vn')return item.isVietnameseSkin;
  if(filter==='unoptimized')return !completeArtworkVariants(item);
  return true;
}

function matchesSearch(item:Artwork,needle:string){
  if(!needle)return true;
  const haystack=[
    item.name,
    item.description,
    item.category,
    item.credit,
    item.rank,
    item.skinline||'',
    ...(item.universes||[]),
    item.hidden?'hidden':'visible',
    item.isVietnameseSkin?'viet nam vietnam skin':''
  ].join(' ').toLowerCase();
  return haystack.includes(needle);
}

function formatUploadTime(iso?:string){
  if(!iso)return 'Chưa rõ thời gian';
  const ms=Date.parse(iso);
  if(!Number.isFinite(ms))return 'Chưa rõ thời gian';
  const diffMin=Math.floor((Date.now()-ms)/60000);
  const formatted=new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(ms);
  if(diffMin<1)return `Vừa xong · ${formatted}`;
  if(diffMin<60)return `${diffMin} phút trước · ${formatted}`;
  const diffHours=Math.floor(diffMin/60);
  if(diffHours<24)return `${diffHours} giờ trước · ${formatted}`;
  const diffDays=Math.floor(diffHours/24);
  if(diffDays<=7)return `${diffDays} ngày trước · ${formatted}`;
  return formatted;
}

function buildRecentUploads(
  items:Artwork[],
  pending:Map<string,PendingUpload>
):RecentUploadEntry[]{
  const entries:RecentUploadEntry[]=[];
  const seenPending=new Set<string>();
  for(const [id,upload] of pending.entries()){
    seenPending.add(id);
    const linked=items.find(item=>item.id===id);
    entries.push({
      id:`pending-${id}`,
      title:linked?.name||upload.file.name,
      subtitle:linked?`${linked.category} · ${linked.rank} · ${upload.file.name}`:upload.file.name,
      previewUrl:upload.previewUrl,
      copyUrl:'',
      status:'pending',
      timestampMs:Date.now(),
      timeLabel:'Chờ tải lên R2 khi xuất bản',
      artwork:linked
    });
  }
  for(const item of items){
    if(seenPending.has(item.id))continue;
    const ms=item.updatedAt?Date.parse(item.updatedAt):0;
    const previewUrl=item.variants?.['640']?.url||item.thumbnail||item.image;
    const copyUrl=item.variants?.['1600']?.url||item.image||previewUrl;
    if(!previewUrl)continue;
    entries.push({
      id:item.id,
      title:item.name,
      subtitle:`${item.category} · ${item.rank} · ${item.credit}`,
      previewUrl,
      copyUrl,
      status:item.hidden?'hidden':'published',
      timestampMs:Number.isFinite(ms)?ms:0,
      timeLabel:formatUploadTime(item.updatedAt),
      artwork:item
    });
  }
  return entries.sort((a,b)=>(a.status==='pending'?1:0)===(b.status==='pending'?1:0)?b.timestampMs-a.timestampMs:(a.status==='pending'?-1:1));
}

export default function GitHubAdminDashboard(){
  const [token,setToken]=useState('');const [restoringSession,setRestoringSession]=useState(true);const sessionEpoch=useRef(0);const [user,setUser]=useState('');const [branch,setBranch]=useState('');const [storageBase,setStorageBase]=useState('');const [seo,setSeo]=useState<Record<string,unknown>>({});
  const [status,setStatus]=useState<Status>({text:'Chưa đăng nhập. Nhập GitHub fine-grained access token.'});
  const [items,setItems]=useState<Artwork[]>([]);const [categories,setCategories]=useState<Choice[]>([]);const [credits,setCredits]=useState<Choice[]>([]);const [ranks,setRanks]=useState<Choice[]>([]);const [skinlines,setSkinlines]=useState<string[]>([]);const [universes,setUniverses]=useState<AdminUniverse[]>([]);const [taxonomyRepresentatives,setTaxonomyRepresentatives]=useState<AdminTaxonomyRepresentatives>({skinlines:{},universes:{}});const [taxonomyStatus,setTaxonomyStatus]=useState<Status>({text:'Đăng nhập để quản lý Skinline và Skin Universe.'});const [dirty,setDirty]=useState(false);const [form,setForm]=useState<ArtworkForm>(EMPTY_FORM);const [selectedFile,setSelectedFile]=useState<File|null>(null);const [selectedPreview,setSelectedPreview]=useState('');const [keepName,setKeepName]=useState(false);
  const pendingUploads=useRef(new Map<string,PendingUpload>());const storageDeletes=useRef(new Set<string>());
  const [rankBadges,setRankBadges]=useState<Record<string,string>>({});
  const [pendingRankBadges,setPendingRankBadges]=useState<Record<string,{file:File;preview:string;key:string}>>({});
  const badgeUploadEpoch=useRef(0);
  const badgeUploadVersions=useRef(new Map<string,number>());
  const [search,setSearch]=useState('');const [artworkFilter,setArtworkFilter]=useState<ArtworkQuickFilter>('all');const [selectedIds,setSelectedIds]=useState(new Set<string>());const [batchSkinline,setBatchSkinline]=useState('');const [batchCredit,setBatchCredit]=useState('');const [optimizer,setOptimizer]=useState<Status>({text:'Đăng nhập để kiểm tra tình trạng thumbnail.'});const [optimizing,setOptimizing]=useState(false);const stopOptimize=useRef(false);
  const [team,setTeam]=useState<TeamMember[]>([]);const [teamForm,setTeamForm]=useState<TeamForm>(EMPTY_TEAM);const [teamFile,setTeamFile]=useState<File|null>(null);const [teamPreview,setTeamPreview]=useState('');const [teamStatus,setTeamStatus]=useState<Status>({text:'Đăng nhập để quản lý mục Đội ngũ.'});const dragIndex=useRef<number|null>(null);

  const [activeTab,setActiveTab]=useState<AdminTab>('artworks');
  const [recentFilter,setRecentFilter]=useState<RecentUploadFilter>('all');
  const [recentLimit,setRecentLimit]=useState<number>(24);
  const [recentQuery,setRecentQuery]=useState('');
  const [copiedUploadId,setCopiedUploadId]=useState('');
  const [mobileNavOpen,setMobileNavOpen]=useState(false);
  const [securityExpanded,setSecurityExpanded]=useState(false);
  const editorPanelRef=useRef<HTMLElement|null>(null);

  const authHeaders=useCallback((pat=token)=>({Authorization:`Bearer ${pat}`}),[token]);
  const backend=useCallback(async(method:'GET'|'POST',body?:unknown,pat=token)=>{const response=await fetch(ADMIN_BACKEND,{method,headers:{...authHeaders(pat),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'});const payload=await response.json().catch(()=>({}));if(!response.ok)throw new Error(payload.error||`Backend ${response.status}`);return payload},[authHeaders,token]);

  const loadAll=useCallback(async(pat=token)=>{const epoch=sessionEpoch.current;try{if(!pat.startsWith('github_pat_'))throw new Error('Token phải bắt đầu bằng github_pat_.');setStatus({text:'Đang xác thực GitHub và tải metadata...'});const data=await backend('GET',undefined,pat) as BackendResponse;if(epoch!==sessionEpoch.current)return data;const mapped=(data.catalogue.items||[]).map(x=>({...x,source:'owner',sourceId:x.sourceId||x.id,tags:Array.isArray(x.tags)?x.tags:[],hidden:Boolean(x.hidden),isVietnameseSkin:Boolean(x.isVietnameseSkin),skinline:String(x.skinline||x.skinlines?.[0]||'').trim(),universes:Array.isArray(x.universes)?x.universes.map(String):[]}));const loadedSkinlines=uniqueNames([...(data.catalogue.skinlines||[]),...mapped.map(x=>x.skinline||'')]);const loadedUniverses=(Array.isArray(data.catalogue.universes)?data.catalogue.universes:[]).map(row=>({name:String(row?.name||'').trim(),skinlines:uniqueNames(Array.isArray(row?.skinlines)?row.skinlines.map(String):[]).filter(name=>loadedSkinlines.some(line=>sameName(line,name)))})).filter(row=>row.name);setItems(mapped);setCategories((data.catalogue.categories||[]).map(name=>({name})));setCredits((data.catalogue.credits||[]).map(name=>({name})));setRanks((data.catalogue.ranks||[]).map((name,i)=>({name,sort_order:i})));badgeUploadEpoch.current+=1;setRankBadges(data.catalogue.rankBadges||{});setPendingRankBadges(previous=>{Object.values(previous).forEach(row=>URL.revokeObjectURL(row.preview));return {}});setSkinlines(loadedSkinlines);setUniverses(loadedUniverses);setTaxonomyRepresentatives({skinlines:{...(data.catalogue.taxonomyRepresentatives?.skinlines||{})},universes:{...(data.catalogue.taxonomyRepresentatives?.universes||{})}});setBatchSkinline('');setBatchCredit('');setTaxonomyStatus({text:'Đã tải '+loadedSkinlines.length+' skinline · '+loadedUniverses.length+' Skin Universe.',type:'ok'});setTeam(data.team||[]);setSeo(data.seo||{});setStorageBase(String(data.storage?.publicBaseUrl||'').replace(/\/$/,''));setBranch(data.branch||'main');setUser(data.user?.login||'');pendingUploads.current.clear();storageDeletes.current.clear();setDirty(false);setSelectedIds(new Set());setStatus({text:'Đã tải '+mapped.length+' tác phẩm từ GitHub metadata ('+data.branch+').',type:'ok'});const optimized=mapped.filter(completeArtworkVariants).length;setOptimizer({text:optimized+'/'+mapped.length+' tác phẩm có đủ derivative 640/960/1600'+(optimized<mapped.length?' · còn '+(mapped.length-optimized):''),type:optimized===mapped.length?'ok':'warn'});setTeamStatus({text:'Đã tải '+(data.team||[]).length+' thành viên.',type:'ok'});return data}catch(error:unknown){const message=error instanceof Error?error.message:'Không thể tải backend GitHub.';setStatus({text:message+' Phiên đăng nhập đã lưu không bị xóa do lỗi metadata. Hãy thử Tải lại.',type:'err'});throw error}},[backend,token]);

  useEffect(()=>{try{setKeepName(sessionStorage.getItem(KEEP_NAME_KEY)==='1')}catch{}},[]);
  useEffect(()=>{
    let active=true;
    const epoch=sessionEpoch.current;
    restoreAdminToken().then(saved=>{
      if(!active||sessionEpoch.current!==epoch||!saved)return;
      setToken(saved);
      void loadAll(saved).catch(()=>{});
    }).catch(()=>{}).finally(()=>{if(active)setRestoringSession(false)});
    return ()=>{active=false};
  },[]);

  useEffect(()=>{
    if(!mobileNavOpen)return;
    const onKeyDown=(event:KeyboardEvent)=>{if(event.key==='Escape')setMobileNavOpen(false)};
    window.addEventListener('keydown',onKeyDown);
    return ()=>window.removeEventListener('keydown',onKeyDown);
  },[mobileNavOpen]);

  const signIn=async()=>{
    const epoch=++sessionEpoch.current;
    try{
      await loadAll(token);
      if(sessionEpoch.current===epoch){
        try{await rememberAdminToken(token)}
        catch{setStatus({text:'Đã đăng nhập nhưng trình duyệt không thể lưu phiên mã hóa. Phiên này chỉ tồn tại tới khi đóng tab.',type:'warn'})}
      }
    }catch{}
  };
  const signOut=async()=>{
    if(dirty&&!window.confirm('Bạn có thay đổi chưa xuất bản. Vẫn đăng xuất?'))return;
    ++sessionEpoch.current;
    badgeUploadEpoch.current+=1;setToken('');setUser('');setBranch('');setStorageBase('');setItems([]);setRankBadges({});setPendingRankBadges(previous=>{Object.values(previous).forEach(row=>URL.revokeObjectURL(row.preview));return {}});setSkinlines([]);setUniverses([]);setTaxonomyRepresentatives({skinlines:{},universes:{}});setBatchSkinline('');setBatchCredit('');setTeam([]);setStatus({text:'Đang xóa phiên lưu trên thiết bị.'});setTaxonomyStatus({text:'Đăng nhập để quản lý Skinline và Skin Universe.'});setTeamStatus({text:'Đăng nhập để quản lý mục Đội ngũ.'});
    try{await forgetAdminToken();setStatus({text:'Đã đăng xuất và xóa phiên mã hóa khỏi trình duyệt.',type:'ok'})}
    catch{setStatus({text:'Đã đăng xuất khỏi tab. Không thể xóa dữ liệu phiên khỏi trình duyệt; hãy xóa dữ liệu trang trong cài đặt trình duyệt.',type:'err'})}
  };
  const ensureAdmin=()=>{if(!user||!token.startsWith('github_pat_'))throw new Error('Cần đăng nhập bằng GitHub fine-grained token.');if(!storageBase)throw new Error('Cloudflare R2 chưa sẵn sàng cho backend này.');};

  const r2KeyFromUrl=(url:string)=>{if(!storageBase)return '';try{const u=new URL(url);const b=new URL(storageBase);if(u.origin!==b.origin||!u.pathname.startsWith('/media/'))return '';return decodeURIComponent(u.pathname.slice('/media/'.length))}catch{return ''}};
  const r2Url=(key:string)=>`${storageBase}/media/${key.split('/').map(encodeURIComponent).join('/')}`;
  const putR2=async(key:string,blob:Blob)=>{ensureAdmin();const response=await fetch(`${storageBase}/admin/media/${key.split('/').map(encodeURIComponent).join('/')}`,{method:'PUT',headers:{...authHeaders(),'Content-Type':blob.type||'application/octet-stream'},body:blob});const payload=await response.json().catch(()=>({}));if(!response.ok)throw new Error(payload.error||`R2 upload ${response.status}`);return String(payload.url||r2Url(key))};
  const deleteR2=async(key:string)=>{if(!key)return;const response=await fetch(`${storageBase}/admin/media/${key.split('/').map(encodeURIComponent).join('/')}`,{method:'DELETE',headers:authHeaders()});if(!response.ok)console.warn('R2 cleanup failed',await response.text())};
  const artworkMediaUrls=(x:Artwork)=>[x.image,x.thumbnail,...Object.values(x.variants||{}).map(v=>v.url)].filter((value):value is string=>Boolean(value));
  const teamMediaUrls=(x:TeamMember)=>[x.image,...Object.values(x.variants||{}).map(v=>v.url)].filter((value):value is string=>Boolean(value));
  const queueUnusedArtworkMedia=(item:Artwork,survivors:Artwork[])=>{const used=new Set(survivors.flatMap(artworkMediaUrls));for(const url of new Set(artworkMediaUrls(item))){if(used.has(url))continue;const key=r2KeyFromUrl(url);if(key)storageDeletes.current.add(key)}};
  const deleteUnusedTeamMedia=async(item:TeamMember,survivors:TeamMember[])=>{const used=new Set(survivors.flatMap(teamMediaUrls));for(const url of new Set(teamMediaUrls(item))){if(used.has(url))continue;const key=r2KeyFromUrl(url);if(key)await deleteR2(key)}};

  const resetArtworkForm=useCallback((preserveName=false)=>{if(selectedPreview.startsWith('blob:'))URL.revokeObjectURL(selectedPreview);setSelectedFile(null);setSelectedPreview('');let remembered:{category?:string;rank?:string;credit?:string;skinline?:string}={};try{remembered=JSON.parse(sessionStorage.getItem(LAST_CHOICES_KEY)||'{}')}catch{}setForm(f=>({...EMPTY_FORM,name:preserveName?f.name:'',category:remembered.category||'',rank:remembered.rank||'',credit:remembered.credit||'',skinline:remembered.skinline&&skinlines.some(line=>sameName(line,remembered.skinline||''))?remembered.skinline:''}))},[selectedPreview,skinlines]);
  const chooseUploadPath=(id:string,file:File)=>`artworks/originals/${slug(id)||'art'}-${Date.now()}.${fileExt(file)}`;
  const onArtworkFile=(file:File|null)=>{if(selectedPreview.startsWith('blob:'))URL.revokeObjectURL(selectedPreview);setSelectedFile(null);setSelectedPreview('');if(!file)return;if(file.size>MAX_IMAGE_BYTES)return setStatus({text:'Ảnh đã chọn vượt quá giới hạn 10 MB.',type:'err'});if(!ACCEPTED.has(file.type))return setStatus({text:'Vui lòng dùng JPG, PNG, WebP hoặc GIF.',type:'err'});setSelectedFile(file);setSelectedPreview(URL.createObjectURL(file))};

  const applyForm=()=>{try{const name=form.name.trim(),category=choiceByName(categories,form.category),rank=choiceByName(ranks,form.rank),credit=choiceByName(credits,form.credit),requestedSkinline=form.skinline.trim();if(!name||!category||!rank||!credit||(!form.image.trim()&&!selectedFile&&!form.editingId))throw new Error('Tên, danh mục, hạng skin, credit ảnh và ảnh là bắt buộc.');if(requestedSkinline&&!skinlines.some(line=>sameName(line,requestedSkinline)))throw new Error('Skinline đã chọn không còn tồn tại. Hãy chọn lại.');const skinline=skinlines.find(line=>sameName(line,requestedSkinline))||'';const old=form.editingId?items.find(x=>x.id===form.editingId):undefined;let id=form.editingId||slug(name)||('art-'+Date.now());if(!form.editingId){const base=id;let n=2;while(items.some(x=>x.id===id))id=base+'-'+n++};const requestedImage=form.image.trim()||old?.image||'';
    const imageChanged=Boolean(selectedFile)||(Boolean(old)&&old!.image!==requestedImage);
    const image=(selectedFile&&old?.image)||requestedImage;
    const record:Artwork={id,source:'owner',sourceId:old?.sourceId||id,name,description:form.description.trim(),category:category.name,rank:rank.name,rankOrder:ranks.findIndex(r=>r.name===rank.name),credit:credit.name,skinline,universes:skinline?universes.filter(universe=>universe.skinlines.some(line=>sameName(line,skinline))).map(universe=>universe.name):[],image,thumbnail:imageChanged?'':old?.thumbnail||'',variants:imageChanged?undefined:old?.variants,media:imageChanged?undefined:old?.media,expanded:imageChanged?undefined:old?.expanded,tags:old?.tags||[],hidden:Boolean(old?.hidden),isVietnameseSkin:form.isVietnameseSkin,updatedAt:new Date().toISOString()};
    const pendingUpload=selectedFile?{file:selectedFile,path:chooseUploadPath(id,selectedFile),previewUrl:selectedPreview}:null;
    if(imageChanged&&old)queueUnusedArtworkMedia(old,items.filter(x=>x.id!==old.id));
    if(pendingUpload)pendingUploads.current.set(id,pendingUpload);
    setItems(current=>form.editingId?current.map(x=>x.id===form.editingId?record:x):[record,...current]);setDirty(true);if(!form.editingId)try{sessionStorage.setItem(LAST_CHOICES_KEY,JSON.stringify({category:category.name,rank:rank.name,credit:credit.name,skinline}))}catch{};setStatus({text:form.editingId?'Đã cập nhật tác phẩm trong bản nháp.':'Đã thêm tác phẩm vào bản nháp.',type:'ok'});resetArtworkForm(!form.editingId&&keepName)}catch(error:unknown){setStatus({text:error instanceof Error?error.message:'Không thể lưu tác phẩm vào bản nháp.',type:'err'})}};
  const editItem=(x:Artwork)=>{setForm({editingId:x.id,name:x.name,description:typeof x.description==='string'?x.description:'',category:x.category,rank:x.rank,credit:x.credit,skinline:x.skinline||x.skinlines?.[0]||'',image:x.image,isVietnameseSkin:x.isVietnameseSkin});setSelectedPreview(x.image);setSelectedFile(null);setActiveTab('artworks');requestAnimationFrame(()=>editorPanelRef.current?.scrollIntoView({behavior:'smooth',block:'start'}))};
  const toggleHidden=(id:string)=>{setItems(v=>v.map(x=>x.id===id?{...x,hidden:!x.hidden}:x));setDirty(true)};
  const deleteItem=(id:string)=>{const x=items.find(v=>v.id===id);if(!x||!confirm(`Xóa “${x.name}”? Thay đổi chỉ được áp dụng khi bấm Xuất bản.`))return;queueUnusedArtworkMedia(x,items.filter(other=>other.id!==id));pendingUploads.current.delete(id);setItems(v=>v.filter(x=>x.id!==id));setDirty(true);if(form.editingId===id)resetArtworkForm(false)};

  const addChoice=(kind:'category'|'credit'|'rank',raw:string)=>{const name=raw.trim();if(!name)return;const rows=kind==='category'?categories:kind==='credit'?credits:ranks;if(choiceByName(rows,name))return setStatus({text:`${name} đã tồn tại.`,type:'warn'});const entry:Choice={name,...(kind==='rank'?{sort_order:rows.length}:{})};if(kind==='category')setCategories(v=>[...v,entry]);else if(kind==='credit')setCredits(v=>[...v,entry]);else setRanks(v=>[...v,entry]);setDirty(true)};
  const renameChoice=(kind:'category'|'credit'|'rank',row:Choice)=>{const next=prompt(`Đổi tên ${row.name}:`,row.name)?.trim();if(!next||next===row.name)return;if(kind==='category')setCategories(v=>v.map(x=>x===row?{...x,name:next}:x));else if(kind==='credit')setCredits(v=>v.map(x=>x===row?{...x,name:next}:x));else {setRanks(v=>v.map(x=>x===row?{...x,name:next}:x));setRankBadges(current=>{const nextBadges={...current};if(nextBadges[row.name]){nextBadges[next]=nextBadges[row.name];delete nextBadges[row.name]}return nextBadges});setPendingRankBadges(current=>{const pending={...current};if(pending[row.name]){pending[next]=pending[row.name];delete pending[row.name]}return pending})}setItems(v=>v.map(x=>({...x,[kind]:x[kind]===row.name?next:x[kind]})));setDirty(true)};
  const removeChoice=(kind:'category'|'credit'|'rank',row:Choice)=>{if(items.some(x=>x[kind]===row.name))return setStatus({text:`Không thể xóa ${row.name}: vẫn có tác phẩm đang sử dụng.`,type:'err'});if(kind==='category')setCategories(v=>v.filter(x=>x!==row));else if(kind==='credit')setCredits(v=>v.filter(x=>x!==row));else {setRanks(v=>v.filter(x=>x!==row));setRankBadges(current=>{const next={...current};delete next[row.name];return next});setPendingRankBadges(current=>{const next={...current};if(next[row.name])URL.revokeObjectURL(next[row.name].preview);delete next[row.name];return next})}setDirty(true)};

  const setRankBadgeFile=async(rank:string,file:File|null)=>{
    if(!file)return;
    if(!ACCEPTED.has(file.type)||file.size>MAX_IMAGE_BYTES||file.size===0){setStatus({text:'Badge phải là ảnh PNG, WebP, JPG hoặc GIF hợp lệ, tối đa 10 MB.',type:'err'});return}
    const version=(badgeUploadVersions.current.get(rank)||0)+1;
    badgeUploadVersions.current.set(rank,version);
    const epoch=badgeUploadEpoch.current;
    setStatus({text:`Đang phân tích vùng nội dung badge hạng ${rank}...`,type:'warn'});
    try{
      const prepared=await prepareSkinRankBadge(file);
      if(epoch!==badgeUploadEpoch.current||badgeUploadVersions.current.get(rank)!==version)return;
      if(prepared.file.size>MAX_IMAGE_BYTES)throw new Error('Badge sau chuẩn hóa vượt quá 10 MB. Hãy chọn ảnh nhỏ hơn.');
      const key=`rank-badges/${slug(rank)||'rank'}-${crypto.randomUUID()}.${fileExt(prepared.file)}`;
      const preview=URL.createObjectURL(prepared.file);
      setPendingRankBadges(current=>{if(current[rank])URL.revokeObjectURL(current[rank].preview);return {...current,[rank]:{file:prepared.file,preview,key}}});
      setDirty(true);
      setStatus({text:`Badge ${rank}: ${prepared.reason}. Bấm Xuất bản thay đổi để áp dụng toàn bộ gallery.`,type:'warn'});
    }catch(error:unknown){
      if(epoch!==badgeUploadEpoch.current||badgeUploadVersions.current.get(rank)!==version)return;
      setStatus({text:error instanceof Error?error.message:'Không thể phân tích ảnh badge.',type:'err'});
    }
  };
  const removeRankBadge=(rank:string)=>{
    badgeUploadVersions.current.set(rank,(badgeUploadVersions.current.get(rank)||0)+1);
    setPendingRankBadges(current=>{const next={...current};if(next[rank])URL.revokeObjectURL(next[rank].preview);delete next[rank];return next});
    setRankBadges(current=>{const next={...current};delete next[rank];return next});
    setDirty(true);
  };

  const commitCatalogue=async(working:Artwork[])=>backend('POST',{ownerItems:working,categories:categories.map(x=>x.name),credits:credits.map(x=>x.name),ranks:ranks.map(x=>x.name),skinlines,universes,taxonomyRepresentatives,rankBadges});
  const publish=async()=>{
    try{
      ensureAdmin();
      const working=items.map(x=>({...x}));
      const workingBadges={...rankBadges};
      for(const [rank,pending] of Object.entries(pendingRankBadges)){
        setStatus({text:'Đang tải badge hạng '+rank+' lên Cloudflare R2...'});
        workingBadges[rank]=await putR2(pending.key,pending.file);
      }
      for(const [id,p] of pendingUploads.current){
        setStatus({text:'Đang tải '+p.file.name+' lên Cloudflare R2...'});
        const imageUrl=await putR2(p.path,p.file);
        const item=working.find(x=>x.id===id);
        if(item){item.image=imageUrl;item.thumbnail='';item.variants=undefined;item.media=undefined;item.expanded=undefined}
      }
      setStatus({text:'Đang lưu metadata lên GitHub...'});
      const result=await backend('POST',{ownerItems:working,categories:categories.map(x=>x.name),credits:credits.map(x=>x.name),ranks:ranks.map(x=>x.name),skinlines,universes,taxonomyRepresentatives,rankBadges:workingBadges});
      setStatus({text:'Đã ghi GitHub. Đang kiểm tra lại credit và metadata đã lưu...',type:'warn'});
      const verified=await backend('GET') as BackendResponse;
      const persisted=new Map((verified.catalogue.items||[]).map(item=>[item.id,item]));
      const mismatches=working.filter(item=>persisted.get(item.id)?.credit!==item.credit);
      const badgesMatch=JSON.stringify(verified.catalogue.rankBadges||{})===JSON.stringify(workingBadges);
      if(mismatches.length||!badgesMatch||result.branch!=='main'){
        throw new Error(result.branch!=='main'
          ?'Metadata được lưu ở nhánh '+result.branch+', nhưng gallery công khai đọc main. Cần đồng bộ nhánh dữ liệu trước khi xác nhận.'
          :'GitHub chưa xác nhận đầy đủ credit hoặc ảnh skin rank. Giữ nguyên bản nháp và kiểm tra trước khi xuất bản lại.');
      }
      for(const key of storageDeletes.current)await deleteR2(key);
      pendingUploads.current.clear();storageDeletes.current.clear();
      Object.values(pendingRankBadges).forEach(pending=>URL.revokeObjectURL(pending.preview));
      setPendingRankBadges({});setRankBadges(workingBadges);
      setItems(working);setDirty(false);
      setStatus({text:'Đã xác minh '+working.length+' artwork trên GitHub ('+String(result.commit||'').slice(0,7)+'). Gallery sẽ cập nhật từ metadata mới qua cache.',type:'ok'});
    }catch(error:unknown){
      const message=error instanceof Error?error.message:'Không thể xác minh thay đổi.';
      setStatus({text:message+' Bản nháp vẫn được giữ nguyên.',type:'err'});
    }
  };

  const stats=useMemo(()=>{
    let hiddenCount=0,vnCount=0,optimizedCount=0;
    for(const item of items){
      if(item.hidden)hiddenCount+=1;
      if(item.isVietnameseSkin)vnCount+=1;
      if(completeArtworkVariants(item))optimizedCount+=1;
    }
    const total=items.length;
    return {total,visible:total-hiddenCount,hidden:hiddenCount,vn:vnCount,optimized:optimizedCount,unoptimized:total-optimizedCount};
  },[items]);

  const visibleItems=useMemo(()=>{
    const needle=search.trim().toLowerCase();
    return items.filter(item=>matchesQuickFilter(item,artworkFilter)&&matchesSearch(item,needle));
  },[items,search,artworkFilter]);

  const toggleSelect=(id:string)=>setSelectedIds(prev=>{const next=new Set(prev);next.has(id)?next.delete(id):next.add(id);return next});
  const selectVisible=()=>setSelectedIds(prev=>{const all=visibleItems.every(x=>prev.has(x.id));const next=new Set(prev);visibleItems.forEach(x=>all?next.delete(x.id):next.add(x.id));return next});
  const batch=(action:'hide'|'clone'|'vn'|'not-vn'|'delete')=>{const chosen=items.filter(x=>selectedIds.has(x.id));if(!chosen.length)return;if(action==='hide')setItems(v=>v.map(x=>selectedIds.has(x.id)?{...x,hidden:true}:x));if(action==='vn'||action==='not-vn')setItems(v=>v.map(x=>selectedIds.has(x.id)?{...x,isVietnameseSkin:action==='vn'}:x));if(action==='clone'){setItems(v=>{const clones=chosen.map(source=>({...source,id:uniqueCloneId([...v,...chosen],source),sourceId:undefined,name:uniqueCloneName([...v,...chosen],source),tags:[...source.tags]}));return[...clones,...v]})}if(action==='delete'){if(!confirm(`Xóa ${chosen.length} tác phẩm đã chọn khỏi bản nháp?`))return;const survivors=items.filter(y=>!selectedIds.has(y.id));chosen.forEach(x=>queueUnusedArtworkMedia(x,survivors));setItems(v=>v.filter(x=>!selectedIds.has(x.id)))}setDirty(true);setSelectedIds(new Set())};

  const deriveUniverses=(skinline:string,defs:AdminUniverse[]=universes)=>skinline?defs.filter(universe=>universe.skinlines.some(line=>sameName(line,skinline))).map(universe=>universe.name):[];
  const batchAssignCredit=()=>{
    const count=items.filter(item=>selectedIds.has(item.id)).length;
    if(!count)return setStatus({text:'Hãy chọn ít nhất một artwork trước.',type:'warn'});
    const credit=credits.find(option=>sameName(option.name,batchCredit))?.name;
    if(!credit)return setStatus({text:'Hãy chọn credit hợp lệ từ danh sách.',type:'warn'});
    setItems(rows=>rows.map(item=>selectedIds.has(item.id)?{...item,credit}:item));
    setForm(current=>current.editingId&&selectedIds.has(current.editingId)?{...current,credit}:current);
    setDirty(true);
    setSelectedIds(new Set());
    setStatus({text:`CHỈ LƯU BẢN NHÁP: ${count} artwork đã được chọn credit “${credit}”. BẮT BUỘC bấm “Xuất bản thay đổi” phía trên để lưu GitHub.`,type:'warn'});
  };
  const batchAssignSkinline=()=>{const skinline=skinlines.find(line=>sameName(line,batchSkinline));const count=selectedIds.size;if(!count)return setTaxonomyStatus({text:'Hãy tick ít nhất một artwork trước.',type:'warn'});if(!skinline)return setTaxonomyStatus({text:'Hãy chọn skinline cho batch action.',type:'warn'});const inherited=deriveUniverses(skinline);setItems(rows=>rows.map(item=>selectedIds.has(item.id)?{...item,skinline,universes:[...inherited]}:item));setDirty(true);setSelectedIds(new Set());setTaxonomyStatus({text:'Đã gán '+count+' artwork vào “'+skinline+'” trong bản nháp.',type:'ok'});setStatus({text:'Đã batch add '+count+' artwork vào skinline “'+skinline+'”. Hãy bấm Xuất bản thay đổi để lưu lên GitHub.',type:'ok'})};
  const addSkinline=(name:string)=>{const clean=name.trim();if(!clean)return;if(skinlines.some(line=>sameName(line,clean)))return setTaxonomyStatus({text:'Skinline “'+clean+'” đã tồn tại.',type:'warn'});setSkinlines(current=>[...current,clean]);setDirty(true);setTaxonomyStatus({text:'Đã tạo skinline “'+clean+'” trong bản nháp.',type:'ok'})};
  const renameSkinline=(currentName:string,nextName:string)=>{const clean=nextName.trim();if(!clean||sameName(clean,currentName))return;if(skinlines.some(line=>!sameName(line,currentName)&&sameName(line,clean)))return setTaxonomyStatus({text:'Skinline “'+clean+'” đã tồn tại.',type:'err'});const nextLines=skinlines.map(line=>sameName(line,currentName)?clean:line);const nextUniverses=universes.map(universe=>({...universe,skinlines:uniqueNames(universe.skinlines.map(line=>sameName(line,currentName)?clean:line))}));setSkinlines(nextLines);setUniverses(nextUniverses);setItems(rows=>rows.map(item=>{const line=sameName(item.skinline||item.skinlines?.[0]||'',currentName)?clean:(item.skinline||item.skinlines?.[0]||'');return {...item,skinline:line,universes:deriveUniverses(line,nextUniverses)}}));setForm(value=>sameName(value.skinline,currentName)?{...value,skinline:clean}:value);setBatchSkinline(value=>sameName(value,currentName)?clean:value);setTaxonomyRepresentatives(current=>{const skinlineId=current.skinlines[currentName];const nextSkinlines={...current.skinlines};delete nextSkinlines[currentName];if(skinlineId)nextSkinlines[clean]=skinlineId;return {...current,skinlines:nextSkinlines}});setDirty(true);setTaxonomyStatus({text:'Đã đổi “'+currentName+'” thành “'+clean+'” trong bản nháp.',type:'ok'})};
  const deleteSkinline=(name:string)=>{const nextUniverses=universes.map(universe=>({...universe,skinlines:universe.skinlines.filter(line=>!sameName(line,name))}));setSkinlines(lines=>lines.filter(line=>!sameName(line,name)));setUniverses(nextUniverses);setItems(rows=>rows.map(item=>{const line=sameName(item.skinline||item.skinlines?.[0]||'',name)?'':(item.skinline||item.skinlines?.[0]||'');return {...item,skinline:line,universes:deriveUniverses(line,nextUniverses)}}));setForm(value=>sameName(value.skinline,name)?{...value,skinline:''}:value);setBatchSkinline(value=>sameName(value,name)?'':value);setTaxonomyRepresentatives(current=>{const nextSkinlines={...current.skinlines};delete nextSkinlines[name];return {...current,skinlines:nextSkinlines}});setDirty(true);setTaxonomyStatus({text:'Đã xóa skinline “'+name+'” khỏi bản nháp.',type:'ok'})};
  const setArtworkSkinline=(id:string,skinline:string)=>{setItems(rows=>rows.map(item=>item.id===id?{...item,skinline,universes:deriveUniverses(skinline)}:item));setDirty(true);const artwork=items.find(item=>item.id===id);setTaxonomyStatus({text:skinline?'Đã gán “'+(artwork?.name||id)+'” vào “'+skinline+'”.':'Đã bỏ “'+(artwork?.name||id)+'” khỏi skinline.',type:'ok'})};
  const addUniverse=(name:string)=>{const clean=name.trim();if(!clean)return;if(universes.some(universe=>sameName(universe.name,clean)))return setTaxonomyStatus({text:'Skin Universe “'+clean+'” đã tồn tại.',type:'warn'});setUniverses(current=>[...current,{name:clean,skinlines:[]}]);setDirty(true);setTaxonomyStatus({text:'Đã tạo Skin Universe “'+clean+'” trong bản nháp.',type:'ok'})};
  const renameUniverse=(currentName:string,nextName:string)=>{const clean=nextName.trim();if(!clean||sameName(clean,currentName))return;if(universes.some(universe=>!sameName(universe.name,currentName)&&sameName(universe.name,clean)))return setTaxonomyStatus({text:'Skin Universe “'+clean+'” đã tồn tại.',type:'err'});const next=universes.map(universe=>sameName(universe.name,currentName)?{...universe,name:clean}:universe);setUniverses(next);setItems(rows=>rows.map(item=>({...item,universes:deriveUniverses(item.skinline||item.skinlines?.[0]||'',next)})));setTaxonomyRepresentatives(current=>{const id=current.universes[currentName];const nextUniverses={...current.universes};delete nextUniverses[currentName];if(id)nextUniverses[clean]=id;return {...current,universes:nextUniverses}});setDirty(true);setTaxonomyStatus({text:'Đã đổi “'+currentName+'” thành “'+clean+'” trong bản nháp.',type:'ok'})};
  const deleteUniverse=(name:string)=>{const next=universes.filter(universe=>!sameName(universe.name,name));setUniverses(next);setItems(rows=>rows.map(item=>({...item,universes:deriveUniverses(item.skinline||item.skinlines?.[0]||'',next)})));setTaxonomyRepresentatives(current=>{const nextUniverses={...current.universes};delete nextUniverses[name];return {...current,universes:nextUniverses}});setDirty(true);setTaxonomyStatus({text:'Đã xóa Skin Universe “'+name+'” khỏi bản nháp.',type:'ok'})};
  const setRepresentative=(kind:'skinlines'|'universes',name:string,artworkId:string)=>{setTaxonomyRepresentatives(current=>{const next={...current[kind]};if(artworkId)next[name]=artworkId;else delete next[name];return {...current,[kind]:next}});setDirty(true);setTaxonomyStatus({text:artworkId?'Đã chỉ định artwork đại diện cho “'+name+'”.':'Đã chuyển “'+name+'” về chế độ artwork đại diện tự động.',type:'ok'})};
  const setUniverseSkinlines=(universeName:string,nextMembers:string[])=>{const normalized=uniqueNames(nextMembers).filter(member=>skinlines.some(line=>sameName(line,member))).map(member=>skinlines.find(line=>sameName(line,member))||member);const next=universes.map(universe=>sameName(universe.name,universeName)?{...universe,skinlines:normalized}:universe);setUniverses(next);setItems(rows=>rows.map(item=>({...item,universes:deriveUniverses(item.skinline||item.skinlines?.[0]||'',next)})));setDirty(true);setTaxonomyStatus({text:'Đã cập nhật Skinline của Universe “'+universeName+'” trong bản nháp.',type:'ok'})};
  const optimizeMissing=async()=>{if(optimizing)return;try{ensureAdmin();setOptimizing(true);setOptimizer({text:'Đang kiểm tra và tái tạo derivative còn thiếu trên backend...'});await commitCatalogue(items);await loadAll();setOptimizer({text:'Backend đã kiểm tra/tái tạo derivative 640/960/1600.',type:'ok'})}catch(error:unknown){setOptimizer({text:error instanceof Error?error.message:'Tái tạo derivative thất bại.',type:'err'})}finally{setOptimizing(false)}};

  const resetTeamForm=()=>{if(teamPreview.startsWith('blob:'))URL.revokeObjectURL(teamPreview);setTeamFile(null);setTeamPreview('');setTeamForm({...EMPTY_TEAM,order:String(team.length?Math.max(...team.map(x=>x.sort_order||0))+1:1)})};
  const onTeamFile=(file:File|null)=>{if(teamPreview.startsWith('blob:'))URL.revokeObjectURL(teamPreview);setTeamFile(null);setTeamPreview('');if(!file)return;if(file.size>MAX_IMAGE_BYTES)return setTeamStatus({text:'Ảnh thành viên vượt quá giới hạn 10 MB.',type:'err'});if(!ACCEPTED.has(file.type))return setTeamStatus({text:'Vui lòng dùng JPG, PNG, WebP hoặc GIF.',type:'err'});setTeamFile(file);setTeamPreview(URL.createObjectURL(file))};
  const editTeam=(m:TeamMember)=>{setTeamForm({id:String(m.id),name:m.name,order:String(m.sort_order),hidden:m.hidden,image:m.image,facebook:m.facebook_url||'',facebookHidden:m.facebook_hidden,tiktok:m.tiktok_url||'',tiktokHidden:m.tiktok_hidden,youtube:m.youtube_url||'',youtubeHidden:Boolean(m.youtube_hidden),soundcloud:m.soundcloud_url||'',soundcloudHidden:Boolean(m.soundcloud_hidden),instagram:m.instagram_url||'',instagramHidden:m.instagram_hidden,x:m.x_url||'',xHidden:m.x_hidden,linkedin:m.linkedin_url||'',linkedinHidden:Boolean(m.linkedin_hidden),pinterest:m.pinterest_url||'',pinterestHidden:Boolean(m.pinterest_hidden),artstation:m.artstation_url||'',artstationHidden:Boolean(m.artstation_hidden),deviantart:m.deviantart_url||'',deviantartHidden:Boolean(m.deviantart_hidden)});setTeamPreview(m.image);setTeamFile(null)};
  const commitTeam=async(nextTeam:TeamMember[])=>backend('POST',{team:nextTeam});
  const saveTeam=async()=>{let newKey='';try{ensureAdmin();const old=teamForm.id?team.find(x=>String(x.id)===teamForm.id):undefined;const name=teamForm.name.trim();if(!name)throw new Error('Vui lòng nhập tên thành viên.');let image=teamForm.image.trim()||old?.image||'';if(!image&&!teamFile)throw new Error('Vui lòng nhập URL ảnh hoặc tải ảnh thành viên lên.');if(teamFile){newKey=`team/members/${slug(name)||'member'}-${Date.now()}.${fileExt(teamFile)}`;image=await putR2(newKey,teamFile)}const imageChanged=Boolean(teamFile)||(Boolean(old)&&old!.image!==image);const record:TeamMember={id:old?.id||Math.max(0,...team.map(x=>x.id||0))+1,name,image,variants:imageChanged?undefined:old?.variants,media:imageChanged?undefined:old?.media,sort_order:Math.max(0,parseInt(teamForm.order)||0),hidden:teamForm.hidden,facebook_url:normalizeUrl(teamForm.facebook,'Facebook'),facebook_hidden:teamForm.facebookHidden,tiktok_url:normalizeUrl(teamForm.tiktok,'TikTok'),tiktok_hidden:teamForm.tiktokHidden,youtube_url:normalizeUrl(teamForm.youtube,'YouTube'),youtube_hidden:teamForm.youtubeHidden,soundcloud_url:normalizeUrl(teamForm.soundcloud,'SoundCloud'),soundcloud_hidden:teamForm.soundcloudHidden,instagram_url:normalizeUrl(teamForm.instagram,'Instagram'),instagram_hidden:teamForm.instagramHidden,x_url:normalizeUrl(teamForm.x,'X'),x_hidden:teamForm.xHidden,linkedin_url:normalizeUrl(teamForm.linkedin,'LinkedIn'),linkedin_hidden:teamForm.linkedinHidden,pinterest_url:normalizeUrl(teamForm.pinterest,'Pinterest'),pinterest_hidden:teamForm.pinterestHidden,artstation_url:normalizeUrl(teamForm.artstation,'ArtStation'),artstation_hidden:teamForm.artstationHidden,deviantart_url:normalizeUrl(teamForm.deviantart,'DeviantArt'),deviantart_hidden:teamForm.deviantartHidden};const next=old?team.map(x=>x.id===old.id?record:x):[...team,record];await commitTeam(next);if(imageChanged&&old)await deleteUnusedTeamMedia(old,next.filter(x=>x.id!==old.id));setTeam(next);resetTeamForm();setTeamStatus({text:'Đã lưu thành viên vào GitHub metadata.',type:'ok'})}catch(error:unknown){if(newKey)await deleteR2(newKey);setTeamStatus({text:error instanceof Error?error.message:'Không thể lưu thành viên.',type:'err'})}};
  const toggleTeam=async(m:TeamMember)=>{try{const next=team.map(x=>x.id===m.id?{...x,hidden:!x.hidden}:x);await commitTeam(next);setTeam(next)}catch(error:unknown){setTeamStatus({text:error instanceof Error?error.message:'Không thể cập nhật trạng thái thành viên.',type:'err'})}};
  const deleteTeam=async(m:TeamMember)=>{if(!confirm(`Xóa thành viên “${m.name}”?`))return;try{const next=team.filter(x=>x.id!==m.id);await commitTeam(next);setTeam(next);await deleteUnusedTeamMedia(m,next)}catch(error:unknown){setTeamStatus({text:error instanceof Error?error.message:'Không thể xóa thành viên.',type:'err'})}};
  const reorderTeam=(from:number,to:number)=>{if(from<0||to<0||from>=team.length||to>=team.length||from===to)return;setTeam(v=>{const next=[...v];const [m]=next.splice(from,1);next.splice(to,0,m);return next.map((x,i)=>({...x,sort_order:i+1}))})};
  const saveTeamOrder=async()=>{try{ensureAdmin();await commitTeam(team);setTeamStatus({text:'Đã lưu thứ tự đội ngũ.',type:'ok'})}catch(error:unknown){setTeamStatus({text:error instanceof Error?error.message:'Không thể lưu thứ tự đội ngũ.',type:'err'})}};

  const selectTab=(tab:AdminTab)=>{setActiveTab(tab);setMobileNavOpen(false)};
  const copyUploadUrl=async(entry:RecentUploadEntry)=>{
    if(!entry.copyUrl||!navigator.clipboard)return;
    try{
      await navigator.clipboard.writeText(entry.copyUrl);
      setCopiedUploadId(entry.id);
      setTimeout(()=>setCopiedUploadId(current=>current===entry.id?'':current),1600);
    }catch{}
  };
  const recentEntries=useMemo(()=>{
    const all=buildRecentUploads(items,pendingUploads.current);
    const needle=recentQuery.trim().toLowerCase();
    return all.filter(entry=>{
      if(recentFilter==='pending'&&entry.status!=='pending')return false;
      if(recentFilter==='published'&&entry.status==='pending')return false;
      if(!needle)return true;
      return `${entry.title} ${entry.subtitle}`.toLowerCase().includes(needle);
    });
  },[items,dirty,recentFilter,recentQuery]);
  const visibleRecent=useMemo(()=>recentEntries.slice(0,recentLimit),[recentEntries,recentLimit]);
  const pendingUploadCount=pendingUploads.current.size;
  const previewSrc=selectedPreview||form.image;
  const teamPreviewSrc=teamPreview||teamForm.image;
  const pendingSummary=[pendingUploads.current.size&&`${pendingUploads.current.size} ảnh tải lên`,storageDeletes.current.size&&`${storageDeletes.current.size} object dọn dẹp`,Object.keys(pendingRankBadges).length&&`${Object.keys(pendingRankBadges).length} badge mới`].filter(Boolean).join(' · ');
  const optimizerPct=stats.total?Math.round((stats.optimized/stats.total)*100):0;

  return <main className="admin-shell" data-active-tab={activeTab}>
    <header className="admin-topbar">
      <div className="admin-topbar-left">
        <button type="button" className="admin-nav-toggle" aria-expanded={mobileNavOpen} aria-controls="admin-sidebar-nav" aria-label="Mở menu điều hướng" onClick={()=>setMobileNavOpen(v=>!v)}>
          <span aria-hidden="true">☰</span>
        </button>
        <div className="admin-brand-group">
          <div className="admin-brand">HYU <b>PREMIUM</b> <span className="admin-brand-sep">/</span> <span>STUDIO ADMIN</span></div>
          <div className="admin-brand-sub">GitHub Pages · GitHub metadata · Cloudflare R2 · Vercel API</div>
        </div>
      </div>
      <div className="admin-topbar-right">
        {dirty?<div className="admin-draft-indicator" role="status">
          <span className="admin-dot warn" aria-hidden="true"/>
          <span>Chưa xuất bản{pendingSummary?` · ${pendingSummary}`:''}</span>
        </div>:null}
        <button type="button" className={`admin-pill${user?' ok':''}`} onClick={()=>selectTab('auth')} title="Quản lý xác thực GitHub">
          <span className={`admin-dot${user?' ok':''}`} aria-hidden="true"/>
          <span>{user?`@${user}${branch?` · ${branch}`:''}`:'Chưa đăng nhập'}</span>
        </button>
        <button type="button" className="admin-btn ghost small" onClick={()=>loadAll().catch(()=>{})} disabled={!user}>Tải lại</button>
        <button type="button" className={`admin-btn primary${dirty?' is-pulsing':''}`} onClick={publish} disabled={!user||!dirty}>Xuất bản thay đổi</button>
        <a className="admin-btn ghost small" href="https://hyupremium.vercel.app/character/" target="_blank" rel="noopener noreferrer">Mở thư viện ↗</a>
      </div>
    </header>

    <div className="admin-wrap">
      {mobileNavOpen?<div className="admin-sidebar-backdrop" onClick={()=>setMobileNavOpen(false)} aria-hidden="true"/>:null}
      <nav id="admin-sidebar-nav" className={`admin-sidebar${mobileNavOpen?' is-open':''}`} aria-label="Điều hướng quản trị">
        <div className="admin-nav-group">
          <div className="admin-nav-heading">Nội dung</div>
          <button type="button" className={`admin-nav-item${activeTab==='artworks'?' is-active':''}`} aria-current={activeTab==='artworks'?'page':undefined} onClick={()=>selectTab('artworks')}>
            <span>Tác phẩm</span>
            <span className="admin-nav-count">{stats.total}</span>
          </button>
          <button type="button" className={`admin-nav-item${activeTab==='taxonomy'?' is-active':''}`} aria-current={activeTab==='taxonomy'?'page':undefined} onClick={()=>selectTab('taxonomy')}>
            <span>Skinline &amp; Universe</span>
            <span className="admin-nav-count">{skinlines.length}</span>
          </button>
          <button type="button" className={`admin-nav-item${activeTab==='options'?' is-active':''}`} aria-current={activeTab==='options'?'page':undefined} onClick={()=>selectTab('options')}>
            <span>Tùy chọn &amp; Badge</span>
            <span className="admin-nav-count">{categories.length+credits.length+ranks.length}</span>
          </button>
        </div>

        <div className="admin-nav-group">
          <div className="admin-nav-heading">Hình ảnh &amp; Hiển thị</div>
          <button type="button" className={`admin-nav-item${activeTab==='recentUploads'?' is-active':''}`} aria-current={activeTab==='recentUploads'?'page':undefined} onClick={()=>selectTab('recentUploads')}>
            <span>Ảnh upload gần đây</span>
            {pendingUploadCount>0?<span className="admin-nav-count warn">{pendingUploadCount} chờ</span>:<span className="admin-nav-count">{Math.min(items.length,recentLimit)}</span>}
          </button>
          <button type="button" className={`admin-nav-item${activeTab==='optimizer'?' is-active':''}`} aria-current={activeTab==='optimizer'?'page':undefined} onClick={()=>selectTab('optimizer')}>
            <span>Tối ưu Derivative</span>
            <span className={`admin-nav-count${stats.unoptimized>0?' warn':''}`}>{stats.unoptimized>0?`-${stats.unoptimized}`:`${optimizerPct}%`}</span>
          </button>
          <button type="button" className={`admin-nav-item${activeTab==='champions'?' is-active':''}`} aria-current={activeTab==='champions'?'page':undefined} onClick={()=>selectTab('champions')}>
            <span>Thumbnail Tướng</span>
          </button>
          <button type="button" className={`admin-nav-item${activeTab==='credits'?' is-active':''}`} aria-current={activeTab==='credits'?'page':undefined} onClick={()=>selectTab('credits')}>
            <span>Ảnh Đội ngũ sáng tạo</span>
          </button>
        </div>

        <div className="admin-nav-group">
          <div className="admin-nav-heading">Tổ chức &amp; Hệ thống</div>
          <button type="button" className={`admin-nav-item${activeTab==='team'?' is-active':''}`} aria-current={activeTab==='team'?'page':undefined} onClick={()=>selectTab('team')}>
            <span>Đội ngũ</span>
            <span className="admin-nav-count">{team.length}</span>
          </button>
          <button type="button" className={`admin-nav-item${activeTab==='auth'?' is-active':''}`} aria-current={activeTab==='auth'?'page':undefined} onClick={()=>selectTab('auth')}>
            <span>Xác thực &amp; Bảo mật</span>
            <span className={`admin-dot${user?' ok':''}`} aria-hidden="true"/>
          </button>
          <a className="admin-nav-item is-external" href="./landing-artwork-admin.html">
            <span>Artwork Netlify</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </nav>

      <div className="admin-workspace">
        {status.text?<div className={`admin-status-banner ${status.type||''}`} role="status" aria-live="polite">
          <span>{status.text}</span>
          {!user&&activeTab!=='auth'?<button type="button" className="admin-btn small primary" onClick={()=>selectTab('auth')}>Đăng nhập ngay</button>:null}
        </div>:null}

        <div className={`admin-view${activeTab==='artworks'?'':' is-hidden'}`}>
          <section className="admin-kpi-strip" aria-label="Tổng quan thư viện">
            <div className="admin-kpi"><span>Tổng tác phẩm</span><strong>{stats.total}</strong></div>
            <div className="admin-kpi"><span>Đang hiển thị</span><strong>{stats.visible}</strong></div>
            <div className="admin-kpi"><span>Đang ẩn</span><strong>{stats.hidden}</strong></div>
            <div className="admin-kpi"><span>Skin Việt Nam</span><strong>{stats.vn}</strong></div>
            <div className="admin-kpi"><span>Derivative 640/960/1600</span><strong className={stats.unoptimized===0&&stats.total>0?'ok':'warn'}>{stats.optimized}/{stats.total}</strong></div>
          </section>

          <div className="admin-grid">
            <aside className="admin-inspector">
              <section id="admin-artwork-editor" ref={editorPanelRef} className="admin-panel admin-editor-panel">
                <div className="admin-panel-head">
                  <h2>{form.editingId?'Chỉnh sửa tác phẩm':'Thêm tác phẩm mới'}</h2>
                  {form.editingId?<button type="button" className="admin-btn ghost small" onClick={()=>resetArtworkForm(false)}>Hủy sửa</button>:null}
                </div>
                <div className="admin-editor-layout">
                  <div className="admin-editor-media">
                    {previewSrc?<img className="admin-preview" src={previewSrc} alt="Xem trước tác phẩm"/>:<div className="admin-preview admin-preview-empty"><span>Chưa có ảnh xem trước (16:9)</span></div>}
                    <div className="admin-field">
                      <label htmlFor="artwork-url-input">URL ảnh <span>không bắt buộc nếu tải tệp lên</span></label>
                      <input id="artwork-url-input" className="admin-input" value={form.image} onChange={e=>{setForm(v=>({...v,image:e.target.value}));if(!selectedFile)setSelectedPreview(e.target.value)}} placeholder="https://..."/>
                    </div>
                    <div className="admin-filebox">
                      <input type="file" aria-label="Tải ảnh tác phẩm lên Cloudflare R2" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>onArtworkFile(e.target.files?.[0]||null)}/>
                      <div className="admin-note">JPG, PNG, WebP hoặc GIF · tối đa 10 MB · ảnh mới được tải lên Cloudflare R2 khi xuất bản.</div>
                    </div>
                  </div>
                  <div className="admin-editor-fields">
                    <div className="admin-field">
                      <label htmlFor="artwork-name-input">Tên tác phẩm</label>
                      <input id="artwork-name-input" className="admin-input" value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))} placeholder="Ví dụ: Nakroth Thứ Nguyên Vệ Thần"/>
                      <label className="admin-check">
                        <input type="checkbox" checked={keepName} onChange={e=>{setKeepName(e.target.checked);try{sessionStorage.setItem(KEEP_NAME_KEY,e.target.checked?'1':'0')}catch{}}}/>
                        <span>Giữ tên cho tác phẩm tiếp theo</span>
                      </label>
                    </div>
                    <div className="admin-field">
                      <label htmlFor="artwork-desc-input">Mô tả <span>hiển thị khi mở rộng</span></label>
                      <textarea id="artwork-desc-input" className="admin-textarea" value={form.description} onChange={e=>setForm(v=>({...v,description:e.target.value}))} placeholder="Mô tả bối cảnh hoặc ghi chú splash art..."/>
                    </div>
                    <div className="admin-row">
                      <div className="admin-field">
                        <label htmlFor="artwork-category-input">Danh mục (Tướng)</label>
                        <input id="artwork-category-input" className="admin-input" list="admin-categories" value={form.category} onChange={e=>setForm(v=>({...v,category:e.target.value}))}/>
                        <datalist id="admin-categories">{categories.map(x=><option key={x.name} value={x.name}/>)}</datalist>
                      </div>
                      <div className="admin-field">
                        <label htmlFor="artwork-skinline-select">Skinline</label>
                        <select id="artwork-skinline-select" className="admin-select" value={form.skinline} onChange={e=>setForm(v=>({...v,skinline:e.target.value}))}>
                          <option value="">Chưa gán skinline</option>
                          {skinlines.map(name=><option key={name} value={name}>{name}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="admin-row">
                      <div className="admin-field">
                        <label htmlFor="artwork-rank-select">Hạng skin</label>
                        <select id="artwork-rank-select" className="admin-select" value={form.rank} onChange={e=>setForm(v=>({...v,rank:e.target.value}))}>
                          <option value="">Chọn hạng</option>
                          {ranks.map(x=><option key={x.name}>{x.name}</option>)}
                        </select>
                      </div>
                      <div className="admin-field">
                        <label htmlFor="artwork-credit-input">Credit ảnh</label>
                        <input id="artwork-credit-input" className="admin-input" list="admin-credits" value={form.credit} onChange={e=>setForm(v=>({...v,credit:e.target.value}))}/>
                        <datalist id="admin-credits">{credits.map(x=><option key={x.name} value={x.name}/>)}</datalist>
                      </div>
                    </div>
                    <label className="admin-check">
                      <input type="checkbox" checked={form.isVietnameseSkin} onChange={e=>setForm(v=>({...v,isVietnameseSkin:e.target.checked}))}/>
                      <strong>Đây là skin Việt Nam</strong>
                    </label>
                    <div className="admin-actions admin-editor-actions">
                      <button type="button" className="admin-btn primary" onClick={applyForm}>{form.editingId?'Cập nhật bản nháp':'Thêm vào bản nháp'}</button>
                      <button type="button" className="admin-btn ghost" onClick={()=>resetArtworkForm(false)}>Xóa form</button>
                    </div>
                  </div>
                </div>
              </section>
            </aside>

            <section id="admin-artwork-list" className="admin-panel admin-catalogue-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>Danh sách tác phẩm</h2>
                  <div className="admin-note">Chọn dòng để sửa ở khung phía trên, hoặc tick nhiều mục để thao tác hàng loạt.</div>
                </div>
                <span className="admin-badge">{visibleItems.length} / {items.length} mục</span>
              </div>

              <div className="admin-toolbar">
                <input className="admin-input" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tìm theo tên, tướng, mô tả, credit, hạng, skinline..." aria-label="Tìm kiếm tác phẩm"/>
                <div className="admin-filter-chips" role="group" aria-label="Lọc nhanh danh sách">
                  {([
                    ['all','Tất cả',stats.total],
                    ['visible','Đang hiện',stats.visible],
                    ['hidden','Đang ẩn',stats.hidden],
                    ['vn','Skin VN',stats.vn],
                    ['unoptimized','Thiếu derivative',stats.unoptimized]
                  ] as const).map(([key,label,count])=>
                    <button key={key} type="button" className={`admin-chip${artworkFilter===key?' is-active':''}`} onClick={()=>setArtworkFilter(key)}>
                      <span>{label}</span>
                      <span className="admin-chip-count">{count}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className={`admin-batch${selectedIds.size>0?' has-selection':''}`}>
                <label className="admin-check admin-batch-selectall">
                  <input type="checkbox" checked={visibleItems.length>0&&visibleItems.every(x=>selectedIds.has(x.id))} onChange={selectVisible}/>
                  <span>Chọn tất cả ({visibleItems.length})</span>
                </label>
                <span className="admin-badge">Đã chọn {selectedIds.size}</span>
                {selectedIds.size>0?<>
                  <div className="admin-batch-skinline">
                    <AdminCompactPicker value={batchSkinline} options={skinlines} placeholder="Chọn Skinline..." ariaLabel="Skinline cho các artwork đã chọn" onChange={setBatchSkinline}/>
                    <button type="button" className="admin-btn small" disabled={!batchSkinline} onClick={batchAssignSkinline}>Gán skinline</button>
                  </div>
                  <div className="admin-batch-skinline admin-batch-credit">
                    <AdminCompactPicker value={batchCredit} options={credits.map(row=>row.name)} placeholder="Chọn credit..." ariaLabel="Credit cho các artwork đã chọn" onChange={setBatchCredit} searchable searchPlaceholder="Tìm credit..."/>
                    <button type="button" className="admin-btn small" disabled={!credits.some(row=>sameName(row.name,batchCredit))} onClick={batchAssignCredit}>Gán credit</button>
                  </div>
                  <div className="admin-actions">
                    <button type="button" className="admin-btn small" onClick={()=>batch('hide')}>Ẩn</button>
                    <button type="button" className="admin-btn small" onClick={()=>batch('clone')}>Nhân bản</button>
                    <button type="button" className="admin-btn small" onClick={()=>batch('vn')}>Đánh dấu VN</button>
                    <button type="button" className="admin-btn small" onClick={()=>batch('not-vn')}>Bỏ VN</button>
                    <button type="button" className="admin-btn small danger" onClick={()=>batch('delete')}>Xóa</button>
                  </div>
                </>:null}
              </div>

              <div className="admin-list">
                {visibleItems.length?visibleItems.map(x=>{
                  const isEditing=form.editingId===x.id;
                  const isSelected=selectedIds.has(x.id);
                  const hasVariants=completeArtworkVariants(x);
                  return <div className={`admin-item${x.hidden?' is-hidden':''}${isSelected?' selected':''}${isEditing?' is-editing':''}`} key={x.id}>
                    <input type="checkbox" checked={isSelected} onChange={()=>toggleSelect(x.id)} aria-label={`Chọn ${x.name}`}/>
                    <img className="admin-thumb" src={x.variants?.['640']?.url||x.thumbnail||x.image} alt="" loading="lazy" decoding="async"/>
                    <div className="admin-item-main">
                      <div className="admin-title">
                        <span>{x.name}</span>
                        {x.isVietnameseSkin?<span className="vn-badge">Việt Nam</span>:null}
                        {x.skinline?<span className="skinline-badge">{x.skinline}</span>:null}
                        {!hasVariants?<span className="warn-badge" title="Chưa đủ derivative 640/960/1600">Thiếu size</span>:null}
                      </div>
                      <div className="admin-meta">{x.description||'Chưa có mô tả'}{x.universes?.length?' · Universe: '+x.universes.join(', '):''}</div>
                    </div>
                    <div className="admin-meta hide-md">{x.category}</div>
                    <div className="admin-rank hide-md">{x.rank}</div>
                    <div className="admin-meta hide-lg">{x.credit}</div>
                    <div className="admin-controls">
                      <button type="button" className="admin-btn small" onClick={()=>editItem(x)}>Sửa</button>
                      <button type="button" className={`admin-btn small visibility${x.hidden?' hidden':''}`} onClick={()=>toggleHidden(x.id)}>{x.hidden?'Hiện':'Ẩn'}</button>
                      <button type="button" className="admin-btn small danger" onClick={()=>deleteItem(x.id)}>Xóa</button>
                    </div>
                  </div>;
                }):<div className="admin-empty">
                  <strong>{items.length?'Không có tác phẩm khớp bộ lọc':'Chưa có dữ liệu tác phẩm'}</strong>
                  <p>{items.length?'Thử xóa từ khóa tìm kiếm hoặc chuyển sang bộ lọc Tất cả.':'Đăng nhập bằng GitHub token ở tab Xác thực để tải catalogue.'}</p>
                </div>}
              </div>
            </section>
          </div>
        </div>

        <div id="admin-skinlines" className={`admin-view${activeTab==='taxonomy'?'':' is-hidden'}`}>
          <div id="admin-universes" className="taxonomy-workspace">
            <AdminTaxonomyManager
              items={items}
              skinlines={skinlines}
              universes={universes}
              representatives={taxonomyRepresentatives}
              status={taxonomyStatus}
              onAddSkinline={addSkinline}
              onRenameSkinline={renameSkinline}
              onDeleteSkinline={deleteSkinline}
              onSetArtworkSkinline={setArtworkSkinline}
              onAddUniverse={addUniverse}
              onRenameUniverse={renameUniverse}
              onDeleteUniverse={deleteUniverse}
              onSetUniverseSkinlines={setUniverseSkinlines}
              onSetRepresentative={setRepresentative}
            />
          </div>
        </div>

        <div id="admin-options" className={`admin-view${activeTab==='options'?'':' is-hidden'}`}>
          <div className="admin-two-col">
            <ChoicePanel categories={categories} credits={credits} ranks={ranks} onAdd={addChoice} onRename={renameChoice} onRemove={removeChoice}/>
            <section className="admin-panel">
              <h2>Ảnh badge theo hạng skin</h2>
              <p className="admin-note">Chỉ định một ảnh cho mỗi hạng. PNG/WebP tĩnh được chuẩn hóa theo vùng alpha thực tế, giữ glow và thêm 8% khoảng đệm; GIF/WebP động được giữ nguyên. Chỉ có hiệu lực sau khi bấm Xuất bản thay đổi.</p>
              <div className="rank-badge-editor">
                {ranks.length?ranks.map(({name})=><div className="rank-badge-editor-row" key={name}>
                  <strong>{name}</strong>
                  <div className="rank-badge-preview">
                    {pendingRankBadges[name]||rankBadges[name]?<img src={pendingRankBadges[name]?.preview||rankBadges[name]} alt={`Badge hạng ${name}`}/>:<span>Mặc định</span>}
                  </div>
                  <label className="admin-btn small rank-badge-upload">Chọn ảnh
                    <input type="file" accept="image/png,image/webp,image/jpeg,image/gif" onChange={event=>{void setRankBadgeFile(name,event.target.files?.[0]||null);event.target.value=''}}/>
                  </label>
                  <button type="button" className="admin-btn small danger" disabled={!rankBadges[name]&&!pendingRankBadges[name]} onClick={()=>removeRankBadge(name)}>Đặt lại</button>
                </div>):<div className="admin-empty">Chưa có danh sách hạng skin. Đăng nhập hoặc thêm hạng ở cột bên trái.</div>}
              </div>
            </section>
          </div>
        </div>

        <div id="admin-recent-uploads" className={`admin-view${activeTab==='recentUploads'?'':' is-hidden'}`}>
          <section className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <h2>Ảnh upload gần đây</h2>
                <div className="admin-note">Hiển thị ảnh đang chờ tải lên trong bản nháp và các tác phẩm mới cập nhật/tải lên gần nhất (dùng derivative 640px, không tốn băng thông ảnh gốc).</div>
              </div>
              <span className="admin-badge">{visibleRecent.length} / {recentEntries.length} ảnh</span>
            </div>

            <div className="recent-uploads-toolbar">
              <input className="admin-input" type="search" value={recentQuery} onChange={e=>setRecentQuery(e.target.value)} placeholder="Lọc theo tên tác phẩm, tướng, credit hoặc tên tệp..." aria-label="Tìm ảnh upload gần đây"/>
              <div className="admin-filter-chips" role="group" aria-label="Lọc trạng thái upload">
                {([
                  ['all','Tất cả'],
                  ['pending',`Chờ tải lên (${pendingUploadCount})`],
                  ['published','Đã xuất bản']
                ] as const).map(([key,label])=>
                  <button key={key} type="button" className={`admin-chip${recentFilter===key?' is-active':''}`} onClick={()=>setRecentFilter(key)}>{label}</button>
                )}
              </div>
              <select className="admin-select recent-limit-select" aria-label="Số lượng ảnh hiển thị" value={recentLimit} onChange={e=>setRecentLimit(Number(e.target.value))}>
                <option value={24}>24 ảnh gần nhất</option>
                <option value={48}>48 ảnh gần nhất</option>
                <option value={96}>96 ảnh gần nhất</option>
              </select>
            </div>

            {visibleRecent.length?<div className="recent-uploads-grid">
              {visibleRecent.map(entry=><article key={entry.id} className={`recent-upload-card${entry.status==='pending'?' is-pending':entry.status==='hidden'?' is-hidden':''}`}>
                <div className="recent-upload-thumb">
                  <img src={entry.previewUrl} alt={entry.title} loading="lazy" decoding="async"/>
                  <span className={`recent-upload-status ${entry.status}`}>
                    {entry.status==='pending'?'Chờ tải lên':entry.status==='hidden'?'Đang ẩn':'Đã lưu'}
                  </span>
                </div>
                <div className="recent-upload-body">
                  <strong className="recent-upload-title" title={entry.title}>{entry.title}</strong>
                  <div className="recent-upload-meta" title={entry.subtitle}>{entry.subtitle}</div>
                  <div className="recent-upload-time">{entry.timeLabel}</div>
                  <div className="recent-upload-actions">
                    {entry.artwork?<button type="button" className="admin-btn small" onClick={()=>editItem(entry.artwork!)}>Sửa</button>:null}
                    {entry.copyUrl?<button type="button" className="admin-btn small ghost" onClick={()=>copyUploadUrl(entry)}>{copiedUploadId===entry.id?'Đã chép URL':'Chép URL'}</button>:null}
                  </div>
                </div>
              </article>)}
            </div>:<div className="admin-empty">
              <strong>{items.length||pendingUploadCount?'Không có ảnh upload phù hợp':'Chưa có dữ liệu ảnh'}</strong>
              <p>{items.length||pendingUploadCount?'Thử đổi bộ lọc hoặc xóa từ khóa tìm kiếm.':'Đăng nhập ở tab Xác thực để tải danh sách ảnh đã upload.'}</p>
            </div>}
          </section>
        </div>

        <div id="admin-optimizer" className={`admin-view${activeTab==='optimizer'?'':' is-hidden'}`}>
          <section className="admin-panel admin-optimizer-panel">
            <div className="admin-panel-head">
              <div>
                <h2>Tối ưu ảnh tác phẩm (R2 Derivatives)</h2>
                <div className="admin-note">Backend tạo tự động derivative WebP 640 / 960 / 1600 trên Cloudflare R2; trình duyệt chỉ upload original một lần.</div>
              </div>
              <span className="admin-badge">{stats.optimized} / {stats.total} hoàn tất</span>
            </div>
            <div className="admin-progress-wrap" aria-label={`Tiến độ derivative: ${optimizerPct}%`}>
              <div className="admin-progress-bar" style={{width:`${optimizerPct}%`}}/>
            </div>
            <div className="admin-actions">
              <button type="button" className="admin-btn primary" onClick={optimizeMissing} disabled={!user||optimizing}>{optimizing?'Đang xử lý...':'Kiểm tra / tái tạo derivative'}</button>
              <button type="button" className="admin-btn" onClick={()=>{const n=items.filter(completeArtworkVariants).length;setOptimizer({text:`${n}/${items.length} tác phẩm có đủ derivative 640/960/1600${n<items.length?` · còn ${items.length-n}`:''}.`,type:n===items.length?'ok':'warn'})}} disabled={!user}>Làm mới trạng thái</button>
              <button type="button" className="admin-btn danger" onClick={()=>{stopOptimize.current=true}} disabled={!optimizing}>Dừng</button>
            </div>
            <div className={`admin-status ${optimizer.type||''}`}>{optimizer.text}</div>
          </section>
        </div>

        <div className={`admin-view${activeTab==='champions'?'':' is-hidden'}`}>
          <div id="admin-slot-champions" className="admin-extension-slot"/>
        </div>

        <div className={`admin-view${activeTab==='credits'?'':' is-hidden'}`}>
          <div id="admin-slot-credits" className="admin-extension-slot"/>
        </div>

        <div id="admin-team" className={`admin-view${activeTab==='team'?'':' is-hidden'}`}>
          <section className="admin-panel team-manager">
            <div className="admin-panel-head">
              <div>
                <h2>Giới thiệu / Đội ngũ</h2>
                <div className="admin-note">Dữ liệu đội ngũ được commit vào GitHub; ảnh thành viên lưu trên Cloudflare R2. Kéo thả hoặc dùng mũi tên để sắp xếp.</div>
              </div>
              <span className="admin-badge">{team.length} thành viên</span>
            </div>
            <div className="team-split">
              <div>
                {teamPreviewSrc?<img className="team-preview" src={teamPreviewSrc} alt="Xem trước ảnh thành viên"/>:<div className="team-preview admin-preview-empty"><span>Ảnh đại diện (1:1)</span></div>}
                <div className="admin-row">
                  <div className="admin-field"><label htmlFor="team-name-input">Tên thành viên</label><input id="team-name-input" className="admin-input" value={teamForm.name} onChange={e=>setTeamForm(v=>({...v,name:e.target.value}))}/></div>
                  <div className="admin-field"><label htmlFor="team-order-input">Thứ tự</label><input id="team-order-input" className="admin-input" type="number" min="0" value={teamForm.order} onChange={e=>setTeamForm(v=>({...v,order:e.target.value}))}/></div>
                </div>
                <label className="admin-check"><input type="checkbox" checked={teamForm.hidden} onChange={e=>setTeamForm(v=>({...v,hidden:e.target.checked}))}/> Ẩn thành viên này khỏi trang Giới thiệu</label>
                <div className="admin-field"><label htmlFor="team-image-input">URL ảnh <span>hoặc tải tệp bên dưới</span></label><input id="team-image-input" className="admin-input" value={teamForm.image} onChange={e=>{setTeamForm(v=>({...v,image:e.target.value}));if(!teamFile)setTeamPreview(e.target.value)}}/></div>
                <div className="admin-filebox"><input type="file" aria-label="Tải ảnh thành viên" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>onTeamFile(e.target.files?.[0]||null)}/></div>
                <div className="team-socials-editor">
                  {SOCIAL_KEYS.map(key=><div className="team-social-line" key={key}>
                    <strong>{key}</strong>
                    <input className="admin-input" type="url" aria-label={`${key} URL`} value={teamForm[key]} onChange={e=>setTeamForm(v=>({...v,[key]:e.target.value}))} placeholder={`https://${key}.com/...`}/>
                    <label className="admin-check" style={{margin:0}}><input type="checkbox" checked={teamForm[`${key}Hidden` as keyof TeamForm] as boolean} onChange={e=>setTeamForm(v=>({...v,[`${key}Hidden`]:e.target.checked}))}/> Ẩn</label>
                  </div>)}
                </div>
                <div className="admin-actions">
                  <button type="button" className="admin-btn primary" onClick={saveTeam}>{teamForm.id?'Cập nhật thành viên':'Thêm thành viên'}</button>
                  <button type="button" className="admin-btn ghost" onClick={resetTeamForm}>Xóa form</button>
                  <button type="button" className="admin-btn" onClick={()=>loadAll().catch(()=>{})} disabled={!user}>Tải lại đội ngũ</button>
                </div>
                <div className={`admin-status ${teamStatus.type||''}`}>{teamStatus.text}</div>
              </div>
              <div>
                <div className="admin-actions" style={{justifyContent:'space-between',marginBottom:10}}>
                  <strong>Danh sách ({team.length} thành viên)</strong>
                  <button type="button" className="admin-btn small primary" onClick={saveTeamOrder} disabled={!user}>Lưu thứ tự</button>
                </div>
                <div className="team-list">
                  {team.length?team.map((m,index)=><div className={`team-item${m.hidden?' hidden':''}`} key={m.id} draggable onDragStart={()=>{dragIndex.current=index}} onDragOver={e=>{e.preventDefault();if(dragIndex.current!==null&&dragIndex.current!==index){reorderTeam(dragIndex.current,index);dragIndex.current=index}}} onDragEnd={()=>{dragIndex.current=null}}>
                    <button type="button" className="drag-handle" aria-label={`Kéo ${m.name}`}>⋮⋮</button>
                    <img className="team-thumb" src={m.variants?.['320']?.url||m.image} alt="" loading="lazy" decoding="async"/>
                    <div>
                      <div className="admin-title">{m.name}</div>
                      <div className="admin-meta">Thứ tự {m.sort_order} · {m.hidden?'Đang ẩn':'Đang hiển thị'}</div>
                    </div>
                    <div className="admin-controls">
                      <button type="button" className="admin-btn small" aria-label={`Đưa ${m.name} lên`} onClick={()=>reorderTeam(index,index-1)} disabled={index===0}>↑</button>
                      <button type="button" className="admin-btn small" aria-label={`Đưa ${m.name} xuống`} onClick={()=>reorderTeam(index,index+1)} disabled={index===team.length-1}>↓</button>
                      <button type="button" className="admin-btn small" onClick={()=>editTeam(m)}>Sửa</button>
                      <button type="button" className="admin-btn small visibility" onClick={()=>toggleTeam(m)}>{m.hidden?'Hiện':'Ẩn'}</button>
                      <button type="button" className="admin-btn small danger" onClick={()=>deleteTeam(m)}>Xóa</button>
                    </div>
                  </div>):<div className="admin-empty">Chưa có thành viên nào.</div>}
                </div>
              </div>
            </div>
          </section>
        </div>

        <div id="admin-auth" className={`admin-view${activeTab==='auth'?'':' is-hidden'}`}>
          <section className="admin-panel admin-auth-panel">
            <h2>Đăng nhập bằng GitHub fine-grained token</h2>
            <div className="admin-field">
              <label htmlFor="admin-pat-input">GitHub token</label>
              <input id="admin-pat-input" className="admin-input" value={token} onChange={e=>setToken(e.target.value.trim())} type="password" autoComplete="off" placeholder="github_pat_..." spellCheck={false}/>
              <div className="admin-note">Chỉ cấp token cho repository này, quyền <code>Contents: Read and write</code>. Không cần quyền tài khoản hoặc organization khác.</div>
            </div>
            <div className="admin-actions">
              <button type="button" className="admin-btn primary" onClick={signIn} disabled={restoringSession}>{restoringSession?'Đang khôi phục phiên...':'Đăng nhập'}</button>
              <button type="button" className="admin-btn" onClick={signOut} disabled={!user&&!token}>Đăng xuất</button>
              <button type="button" className="admin-btn" onClick={()=>loadAll().catch(()=>{})} disabled={!user}>Tải lại dữ liệu</button>
            </div>
            <div className={`admin-status ${status.type||''}`}>{status.text}</div>
            <div className="admin-security-accordion">
              <button type="button" className="admin-btn ghost small" aria-expanded={securityExpanded} onClick={()=>setSecurityExpanded(v=>!v)}>
                {securityExpanded?'▾ Ẩn chi tiết kiến trúc bảo mật':'▸ Xem chi tiết kiến trúc bảo mật'}
              </button>
              {securityExpanded?<div className="admin-security">
                <strong>Bảo mật quản trị:</strong> Token được mã hóa AES-GCM trong IndexedDB bằng khóa WebCrypto không xuất được; không lưu token dạng rõ vào localStorage/sessionStorage/repository. Chỉ dùng trên thiết bị tin cậy. Bấm Đăng xuất để xóa phiên đã lưu. API xác minh token thuộc <code>@hyu276</code> và có quyền <code>Contents: Read and write</code>.
              </div>:null}
            </div>
          </section>
        </div>
      </div>
    </div>
  </main>;
}

function ChoicePanel({categories,credits,ranks,onAdd,onRename,onRemove}:{categories:Choice[];credits:Choice[];ranks:Choice[];onAdd:(kind:'category'|'credit'|'rank',name:string)=>void;onRename:(kind:'category'|'credit'|'rank',row:Choice)=>void;onRemove:(kind:'category'|'credit'|'rank',row:Choice)=>void}){
  const [draft,setDraft]=useState({category:'',credit:'',rank:''});
  const section=(kind:'category'|'credit'|'rank',label:string,rows:Choice[])=><div className="admin-field">
    <label>{label} <span>{rows.length} mục</span></label>
    <div className="choice-row">
      <input className="admin-input" aria-label={`Thêm ${label}`} value={draft[kind]} onChange={e=>setDraft(v=>({...v,[kind]:e.target.value}))} placeholder={`Nhập ${label.toLowerCase()} mới...`}/>
      <button type="button" className="admin-btn" onClick={()=>{onAdd(kind,draft[kind]);setDraft(v=>({...v,[kind]:''}))}}>Thêm</button>
    </div>
    <div className="choice-list">
      {rows.map(row=><span className="choice-pill" key={row.name}>
        <span>{row.name}</span>
        <button type="button" onClick={()=>onRename(kind,row)} title={`Đổi tên ${row.name}`} aria-label={`Đổi tên ${row.name}`}>✎</button>
        <button type="button" onClick={()=>onRemove(kind,row)} title={`Xóa ${row.name}`} aria-label={`Xóa ${row.name}`}>×</button>
      </span>)}
    </div>
  </div>;
  return <section className="admin-panel">
    <h2>Tùy chọn tác phẩm</h2>
    {section('category','Danh sách danh mục',categories)}
    {section('credit','Danh sách credit ảnh',credits)}
    {section('rank','Danh sách hạng skin',ranks)}
  </section>;
}
