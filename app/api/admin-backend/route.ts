import { createHash, randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { revalidatePath, revalidateTag } from 'next/cache';
import { invalidateCatalogueMemoryCache } from '@/lib/catalogue';
import { clampCrop, clampZoom, type CreditCoverConfig } from '@/lib/credit-covers-shared';

const REPO='hyu276/HyuPremiumSplashArtGallery';
const OWNER='hyu276';
const API='https://api.github.com';
const DATA_ROOT='data/backend';
const VARIANT_WIDTHS=[640,960,1600] as const;
const TEAM_VARIANT_WIDTHS=[320,640] as const;
const CHAMPION_THUMB_WIDTH=640;
const TRANSIENT_STATUS=new Set([408,425,429,500,502,503,504]);

type GitHubUser={login?:string};
type GitHubRepo={permissions?:{push?:boolean;admin?:boolean}};
type GitHubContent={content?:string;encoding?:string;sha?:string;size?:number};
type OwnerOptions={categories?:string[];ranks?:string[];credits?:string[]};
type UniverseDef={name:string;skinlines:string[]};
type TaxonomyRepresentatives={skinlines:Record<string,string>;universes:Record<string,string>};
type MediaVariant={url:string;width:number;height:number;bytes:number;mimeType:string};
type ChampionThumbnailChoice={mode:'artwork'|'custom';artworkId?:string;image?:string;thumbnail?:string;variant?:MediaVariant;media?:{original?:MediaVariant};updatedAt?:string};
type CreditCoverChoice=CreditCoverConfig;
type Catalogue={schemaVersion?:number;generatedAt?:string;items:any[];categories:string[];ranks:string[];credits:string[];skinlines?:string[];universes?:UniverseDef[];taxonomyRepresentatives?:Partial<TaxonomyRepresentatives>;ownerOptions?:OwnerOptions;championThumbnails?:Record<string,ChampionThumbnailChoice>;rankBadges?:Record<string,string>;creditCovers?:Record<string,CreditCoverChoice>};
type AdminPayload={ownerItems?:any[];categories?:string[];ranks?:string[];credits?:string[];skinlines?:string[];universes?:UniverseDef[];taxonomyRepresentatives?:Partial<TaxonomyRepresentatives>;championThumbnails?:Record<string,ChampionThumbnailChoice>;rankBadges?:Record<string,string>;creditCovers?:Record<string,CreditCoverChoice>;team?:any[];seo?:any};
type CommitResult={sha:string;noop:boolean};

const ADMIN_ORIGIN='https://hyu276.github.io';
function corsHeaders(request:Request):Record<string,string>{const origin=request.headers.get('origin')||'';return origin===ADMIN_ORIGIN?{'Access-Control-Allow-Origin':ADMIN_ORIGIN,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Expose-Headers':'X-Admin-Request-Id','Access-Control-Max-Age':'86400','Vary':'Origin'}:{}}
function responseHeaders(request:Request,requestId?:string):Record<string,string>{return {'Cache-Control':'no-store',...(requestId?{'X-Admin-Request-Id':requestId}:{}),...corsHeaders(request)}}
export async function OPTIONS(request:Request){return new Response(null,{status:204,headers:responseHeaders(request)})}

function tokenFrom(request:Request){const value=request.headers.get('authorization')||'';return value.toLowerCase().startsWith('bearer ')?value.slice(7).trim():''}
function dataBranch(){const explicit=String(process.env.GITHUB_DATA_BRANCH||'').trim();if(explicit)return explicit;const vercelRef=String(process.env.VERCEL_GIT_COMMIT_REF||'').trim();return vercelRef||'main'}
function ghHeaders(token:string){return {Accept:'application/vnd.github+json',Authorization:`Bearer ${token}`,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'HYU-PREMIUM-ADMIN'}}
function sleep(ms:number){return new Promise(resolve=>setTimeout(resolve,ms))}
function retryDelay(response:Response,attempt:number){const raw=response.headers.get('retry-after')||'';const seconds=/^\d+$/.test(raw)?Number(raw):0;return seconds>0?Math.min(seconds*1000,1500):300+attempt*450}
async function resilientSmallGet(url:string,init:RequestInit,label:string){let lastError:unknown;for(let attempt=0;attempt<2;attempt+=1){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);try{const response=await fetch(url,{...init,method:'GET',signal:controller.signal,cache:'no-store'});if(attempt===0&&TRANSIENT_STATUS.has(response.status)){await sleep(retryDelay(response,attempt));continue}return response}catch(error){lastError=error;if(attempt===0){await sleep(300);continue}}finally{clearTimeout(timer)}}const timedOut=(lastError as any)?.name==='AbortError';throw new Error(`${label} tạm thời không phản hồi${timedOut?' (timeout)':''}. Hãy thử lại.`)}
async function resilientGitHubWrite(url:string,init:RequestInit,method:string,pathname:string){let lastError:unknown;for(let attempt=0;attempt<3;attempt+=1){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);try{const response=await fetch(url,{...init,method,signal:controller.signal,cache:'no-store'});if(attempt<2&&TRANSIENT_STATUS.has(response.status)){await sleep(retryDelay(response,attempt));continue}return response}catch(error){lastError=error;if(attempt<2){await sleep(300+attempt*450);continue}}finally{clearTimeout(timer)}}const timedOut=(lastError as any)?.name==='AbortError';throw new Error(`GitHub ${method} ${pathname} tạm thời không phản hồi${timedOut?' (timeout)':''}. Hãy thử lại.`)}
async function gh<T>(token:string,pathname:string,init:RequestInit={}):Promise<T>{const url=`${API}${pathname}`;const method=String(init.method||'GET').toUpperCase();const options:RequestInit={...init,headers:{...ghHeaders(token),...(init.headers||{})},cache:'no-store'};const response=method==='GET'?await resilientSmallGet(url,options,'GitHub API'):await resilientGitHubWrite(url,options,method,pathname);if(!response.ok){const body=await response.text();const githubRequestId=response.headers.get('x-github-request-id')||'';throw new Error(`GitHub ${response.status} ${method} ${pathname}${githubRequestId?` [request ${githubRequestId}]`:''}: ${body.slice(0,500)||'<empty response>'}`)}return response.json() as Promise<T>}

async function verify(token:string){
  if(!token.startsWith('github_pat_'))throw new Error('Hãy sử dụng GitHub fine-grained personal access token bắt đầu bằng github_pat_.');
  const [user,repo]=await Promise.all([gh<GitHubUser>(token,'/user'),gh<GitHubRepo>(token,`/repos/${REPO}`)]);
  const login=String(user.login||'');
  if(login.toLowerCase()!==OWNER.toLowerCase())throw new Error(`Token phải thuộc tài khoản chủ repository @${OWNER}.`);
  if(!repo.permissions?.push&&!repo.permissions?.admin)throw new Error('Token cần quyền Contents: Read and write đối với repository này.');
  return {login};
}

function decodeBase64(content:string){return Buffer.from(content.replace(/\s/g,''),'base64').toString('utf8')}
async function readJson<T>(token:string,file:string,branch=dataBranch()):Promise<T>{
  const result=await gh<GitHubContent>(token,`/repos/${REPO}/contents/${file}?ref=${encodeURIComponent(branch)}`);
  // GitHub Contents API deliberately omits content for files over 1 MiB.
  // Its response still includes the blob SHA; the Git Blobs API handles files up to 100 MiB.
  const source=result.content?result:result.sha
    ?await gh<GitHubContent>(token,`/repos/${REPO}/git/blobs/${encodeURIComponent(result.sha)}`)
    :null;
  if(!source?.content)throw new Error(`GitHub không trả nội dung ${file} (size=${result.size||'unknown'}, sha=${result.sha||'missing'}).`);
  if(source.encoding!=='base64'&&source.encoding!=='utf-8')throw new Error(`GitHub trả về encoding không được hỗ trợ cho ${file}.`);
  const decoded=source.encoding==='base64'?decodeBase64(source.content):source.content;
  try{return JSON.parse(decoded) as T}
  catch{throw new Error(`Metadata ${file} không phải JSON hợp lệ. Không cập nhật để tránh ghi đè dữ liệu.`)}
}
function alpha(a:string,b:string){return String(a).localeCompare(String(b),undefined,{sensitivity:'base',numeric:true})}
function unique(values:string[]){return [...new Set(values.map(String).map(x=>x.trim()).filter(Boolean))].sort(alpha)}
function orderedUnique(values:string[]){const out:string[]=[];for(const raw of values){const name=String(raw).trim();if(name&&!out.some(value=>value.toLowerCase()===name.toLowerCase()))out.push(name)}return out}
function itemSkinline(item:any){if(item&&Object.prototype.hasOwnProperty.call(item,'skinline'))return String(item.skinline||'').trim();return Array.isArray(item?.skinlines)?String(item.skinlines[0]||'').trim():''}
function normalizeUniverses(value:unknown,skinlines:string[]):UniverseDef[]{if(value===undefined||value===null)return [];if(!Array.isArray(value))throw new Error('Payload universes không hợp lệ.');const out:UniverseDef[]=[];for(const raw of value){const name=String((raw as any)?.name||'').trim();if(!name)throw new Error('Payload universes không hợp lệ: Universe thiếu tên.');if(out.some(row=>row.name.toLowerCase()===name.toLowerCase()))throw new Error(`Payload universes không hợp lệ: trùng tên “${name}”.`);const members=orderedUnique(Array.isArray((raw as any)?.skinlines)?(raw as any).skinlines.map(String):[]);const invalid=members.filter(member=>!skinlines.some(line=>line.toLowerCase()===member.toLowerCase()));if(invalid.length)throw new Error(`Payload universes không hợp lệ: ${name} tham chiếu skinline không tồn tại (${invalid.join(', ')}).`);out.push({name,skinlines:members.map(member=>skinlines.find(line=>line.toLowerCase()===member.toLowerCase())||member)})}return out}
function normalizeTaxonomyRepresentatives(value:unknown,items:any[],skinlines:string[],universes:UniverseDef[]):TaxonomyRepresentatives{const raw=value&&typeof value==='object'&&!Array.isArray(value)?value as any:{};const result:TaxonomyRepresentatives={skinlines:{},universes:{}};for(const skinline of skinlines){const id=String(raw?.skinlines?.[skinline]||'').trim();if(id&&items.some(item=>String(item.id)===id&&String(itemSkinline(item)).toLowerCase()===skinline.toLowerCase()))result.skinlines[skinline]=id}for(const universe of universes){const id=String(raw?.universes?.[universe.name]||'').trim();if(id&&items.some(item=>String(item.id)===id&&universe.skinlines.some(line=>line.toLowerCase()===itemSkinline(item).toLowerCase())))result.universes[universe.name]=id}return result}
function canonicalItem(item:any){const {source:_source,sourceId:_sourceId,sourceOptions:_sourceOptions,...rest}=item||{};return {...rest,id:String(rest.id||'')};}
function sameArtworkMediaLineage(next:any,current:any){if(!current||String(next?.image||'')!==String(current?.image||''))return false;return VARIANT_WIDTHS.every(width=>{const key=String(width);const nextUrl=String(next?.variants?.[key]?.url||'');const currentUrl=String(current?.variants?.[key]?.url||'');return !nextUrl||nextUrl===currentUrl})}
function preserveArtworkMedia(item:any,currentById:Map<string,any>){const next=canonicalItem(item);const prior=currentById.get(String(next.id||''));if(!prior||!sameArtworkMediaLineage(next,prior))return next;if(!next.expanded&&prior.expanded)next.expanded=prior.expanded;if(!completeVariants(next)&&completeVariants(prior))next.variants=prior.variants;return next}
function taxonomyItem(item:any,skinlines:string[],universes:UniverseDef[]){const next=canonicalItem(item);const requested=itemSkinline(next);const skinline=requested?(skinlines.find(line=>line.toLowerCase()===requested.toLowerCase())||requested):'';delete next.skinlines;if(skinline)next.skinline=skinline;else delete next.skinline;next.universes=skinline?universes.filter(universe=>universe.skinlines.some(line=>line.toLowerCase()===skinline.toLowerCase())).map(universe=>universe.name):[];return next}
function normalizeRankBadges(value:unknown,ranks:string[],base:string):Record<string,string>{
  if(value===undefined)return {};
  if(value===null||typeof value!=='object'||Array.isArray(value))throw new Error('Payload rankBadges không hợp lệ.');
  const result:Record<string,string>={};
  const choices=value as Record<string,unknown>;
  for(const [rank,url] of Object.entries(choices)){
    if(!ranks.includes(rank))throw new Error('Payload rankBadges không hợp lệ: hạng skin không tồn tại.');
    if(typeof url!=='string'||!url.trim())throw new Error('Payload rankBadges không hợp lệ: URL badge phải là chuỗi không rỗng.');
    const parsed=new URL(url);
    const root=new URL(base);
    if(parsed.origin!==root.origin||!parsed.pathname.startsWith('/media/rank-badges/')||parsed.search||parsed.hash||!/^https:$/.test(parsed.protocol))throw new Error('Payload rankBadges không hợp lệ: badge phải là ảnh Cloudflare R2 thuộc rank-badges.');
    result[rank]=parsed.href;
  }
  return result;
}
function optionsFor(catalogue:Catalogue){return {categories:catalogue.ownerOptions?.categories||catalogue.categories||[],ranks:catalogue.ownerOptions?.ranks||catalogue.ranks||[],credits:catalogue.ownerOptions?.credits||catalogue.credits||[]}}
function mediaKey(id:string,source:string,width:number){const safe=String(id||'art').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'art';const hash=createHash('sha1').update(source).digest('hex').slice(0,12);return `artworks/variants/${safe}-${hash}-${width}.webp`}
function teamMediaKey(id:string|number,source:string,width:number){const safe=String(id||'member').toLowerCase().replace(/[^a-z0-9]+/g,'-')||'member';const hash=createHash('sha1').update(source).digest('hex').slice(0,12);return `team/variants/${safe}-${hash}-${width}.webp`}
function championMediaKey(category:string,source:string){const safe=String(category||'champion').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'champion';const hash=createHash('sha1').update(source).digest('hex').slice(0,12);return `champions/variants/${safe}-${hash}-${CHAMPION_THUMB_WIDTH}.webp`}
function publicR2Url(base:string,key:string){return `${base.replace(/\/$/,'')}/media/${key.split('/').map(encodeURIComponent).join('/')}`}
function validArtworkOriginal(base:string,value:string){try{const url=new URL(value);const root=new URL(base);return url.origin===root.origin&&decodeURIComponent(url.pathname).startsWith('/media/artworks/originals/')}catch{return false}}
function validChampionOriginal(base:string,value:string){try{const url=new URL(value);const root=new URL(base);return url.origin===root.origin&&decodeURIComponent(url.pathname).startsWith('/media/champions/originals/')}catch{return false}}
function expandedExtension(mimeType:string){if(mimeType==='image/png')return 'png';if(mimeType==='image/webp')return 'webp';if(mimeType==='image/avif')return 'avif';return 'jpg'}
function artworkExpandedKey(id:string,buffer:Buffer,mimeType:string){const safe=String(id||'art').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'art';const hash=createHash('sha256').update(buffer).digest('hex').slice(0,16);return `artworks/expanded/${safe}-${hash}.${expandedExtension(mimeType)}`}

async function fetchSourceImage(base:string,token:string,value:string){
  const source=String(value||'').trim();
  let url=source;
  const headers:Record<string,string>={Accept:'image/*'};
  try{
    const parsed=new URL(source);
    const root=new URL(base);
    if(parsed.origin===root.origin&&parsed.pathname.startsWith('/media/')){
      const key=decodeURIComponent(parsed.pathname.slice('/media/'.length));
      url=`${base.replace(/\/$/,'')}/admin/media/${key.split('/').map(encodeURIComponent).join('/')}`;
      headers.Authorization=`Bearer ${token}`;
    }
  }catch{}
  return fetch(url,{cache:'no-store',headers});
}

async function putR2(base:string,token:string,key:string,buffer:Buffer,contentType='image/webp'){
  const url=`${base.replace(/\/$/,'')}/admin/media/${key.split('/').map(encodeURIComponent).join('/')}`;
  let lastError:unknown;
  for(let attempt=0;attempt<2;attempt+=1){
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),45000);
    try{
      const response=await fetch(url,{method:'PUT',headers:{Authorization:`Bearer ${token}`,'Content-Type':contentType},body:new Uint8Array(buffer),cache:'no-store',signal:controller.signal});
      if(attempt===0&&TRANSIENT_STATUS.has(response.status)){await sleep(retryDelay(response,attempt));continue}
      if(!response.ok)throw new Error(`R2 derivative upload ${response.status}: ${(await response.text()).slice(0,300)}`);
      return publicR2Url(base,key);
    }catch(error){lastError=error;if(attempt===0){await sleep(350);continue}}
    finally{clearTimeout(timer)}
  }
  if(lastError instanceof Error)throw lastError;
  throw new Error('R2 derivative upload tạm thời không phản hồi.');
}

function completeVariants(item:any){return VARIANT_WIDTHS.every(width=>item?.variants?.[String(width)]?.url)}
function finalizeArtworkDerivatives(item:any){
  const next=canonicalItem(item);
  const display=next?.variants?.['1600'];
  if(display?.url){next.image=String(display.url);next.thumbnail=String(display.url);}
  delete next.media;
  return next;
}
function finalizeTeamDerivatives(member:any){
  const next={...(member||{})};
  const display=next?.variants?.['640']||next?.variants?.['320'];
  if(display?.url)next.image=String(display.url);
  delete next.media;
  return next;
}
async function enrichMedia(item:any,storageBase:string,token:string){
  const next=canonicalItem(item);
  if(!next.image)return next;
  const source=String(next.image);
  const stagingOriginal=validArtworkOriginal(storageBase,source);
  if(completeVariants(next)&&(!stagingOriginal||next.expanded?.url))return finalizeArtworkDerivatives(next);
  const response=await fetchSourceImage(storageBase,token,source);
  if(!response.ok)throw new Error(`Không tải được ảnh gốc của ${next.id} để tạo media (${response.status}).`);
  const input=Buffer.from(await response.arrayBuffer());

  if(stagingOriginal&&!next.expanded?.url){
    const metadata=await sharp(input,{animated:false}).rotate().metadata();
    const mimeType=String(response.headers.get('content-type')||metadata.format||'application/octet-stream').split(';')[0].toLowerCase();
    if(!/^image\/(?:jpeg|png|webp|avif)$/.test(mimeType))throw new Error(`Định dạng ảnh gốc của ${next.id} không được hỗ trợ cho expanded display.`);
    const sha256=createHash('sha256').update(input).digest('hex');
    const key=artworkExpandedKey(next.id,input,mimeType);
    const url=await putR2(storageBase,token,key,input,mimeType);
    next.expanded={url,width:Number(metadata.width)||0,height:Number(metadata.height)||0,bytes:input.length,mimeType,sha256};
  }

  const variants:Record<string,MediaVariant>={...(next.variants||{})};
  for(const width of VARIANT_WIDTHS){
    if(variants[String(width)]?.url)continue;
    const {data,info}=await sharp(input,{animated:false}).rotate().resize({width,withoutEnlargement:true}).webp({quality:width===640?76:width===960?78:80,effort:4}).toBuffer({resolveWithObject:true});
    const key=mediaKey(next.id,source,width);
    const url=await putR2(storageBase,token,key,data);
    variants[String(width)]={url,width:info.width,height:info.height,bytes:data.length,mimeType:'image/webp'};
  }
  next.variants=variants;
  return finalizeArtworkDerivatives(next);
}

async function enrichChampionThumbnail(category:string,choice:ChampionThumbnailChoice,items:any[],storageBase:string,token:string):Promise<ChampionThumbnailChoice>{
  if(!choice||typeof choice!=='object')throw new Error('Payload championThumbnails không hợp lệ.');
  if(choice.mode==='artwork'){
    const artworkId=String(choice.artworkId||'').trim();
    const artwork=items.find(item=>String(item?.id||'')===artworkId&&String(item?.category||'')===category);
    if(!artworkId||!artwork)throw new Error(`Thumbnail ${category} phải tham chiếu tác phẩm thuộc đúng danh mục.`);
    return {mode:'artwork',artworkId};
  }
  if(choice.mode!=='custom')throw new Error('Payload championThumbnails không hợp lệ.');
  const image=String(choice.image||'').trim();
  if(!image||!validChampionOriginal(storageBase,image))throw new Error(`Thumbnail tải riêng của ${category} phải là ảnh trong R2 champions/originals.`);
  const existing=choice.variant;
  if(existing?.url&&Number(existing.width)>0&&Number(existing.width)<=CHAMPION_THUMB_WIDTH){
    return {mode:'custom',image:String(existing.url),thumbnail:String(existing.url),variant:existing,updatedAt:choice.updatedAt};
  }
  const response=await fetchSourceImage(storageBase,token,image);
  if(!response.ok)throw new Error(`Không tải được thumbnail gốc của ${category} (${response.status}).`);
  const input=Buffer.from(await response.arrayBuffer());
  const {data,info}=await sharp(input,{animated:false}).rotate().resize({width:CHAMPION_THUMB_WIDTH,withoutEnlargement:true}).webp({quality:78,effort:4}).toBuffer({resolveWithObject:true});
  const key=championMediaKey(category,image);
  const url=await putR2(storageBase,token,key,data);
  const variant:MediaVariant={url,width:info.width,height:info.height,bytes:data.length,mimeType:'image/webp'};
  return {mode:'custom',image:url,thumbnail:url,variant,updatedAt:new Date().toISOString()};
}

async function enrichTeamMember(member:any,storageBase:string,token:string){
  const next={...(member||{})};if(!next.image)return next;
  const complete=TEAM_VARIANT_WIDTHS.every(width=>next?.variants?.[String(width)]?.url);if(complete)return finalizeTeamDerivatives(next);
  const response=await fetchSourceImage(storageBase,token,String(next.image));if(!response.ok)throw new Error(`Không tải được ảnh đội ngũ ${next.id} (${response.status}).`);
  const input=Buffer.from(await response.arrayBuffer());const variants:Record<string,MediaVariant>={...(next.variants||{})};
  for(const width of TEAM_VARIANT_WIDTHS){if(variants[String(width)]?.url)continue;const {data,info}=await sharp(input,{animated:false}).rotate().resize({width,withoutEnlargement:true}).webp({quality:width===320?76:80,effort:4}).toBuffer({resolveWithObject:true});const key=teamMediaKey(next.id,String(next.image),width);const url=await putR2(storageBase,token,key,data);variants[String(width)]={url,width:info.width,height:info.height,bytes:data.length,mimeType:'image/webp'};}
  next.variants=variants;return finalizeTeamDerivatives(next);
}

async function createBlob(token:string,content:string){return gh<{sha:string}>(token,`/repos/${REPO}/git/blobs`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({content,encoding:'utf-8'})})}
function comparableFile(file:string,value:unknown){if(file.endsWith('/catalogue.json')&&value&&typeof value==='object'&&!Array.isArray(value)){const {generatedAt:_generatedAt,...rest}=value as Record<string,unknown>;return rest}return value}
function sameFile(file:string,a:unknown,b:unknown){return JSON.stringify(comparableFile(file,a))===JSON.stringify(comparableFile(file,b))}
function isNonFastForward(error:unknown){return error instanceof Error&&/GitHub 422\b.*Update is not a fast forward/i.test(error.message)}

async function atomicCommit(token:string,branch:string,files:Record<string,unknown>,baselines:Record<string,unknown>):Promise<CommitResult>{
  const allPaths=Object.keys(files);if(!allPaths.length)throw new Error('Không có metadata nào cần cập nhật.');
  const refPart=branch.split('/').map(encodeURIComponent).join('/');
  const blobs:Record<string,string>={};
  for(const [file,value] of Object.entries(files)){const blob=await createBlob(token,JSON.stringify(value,null,2)+'\n');blobs[file]=blob.sha}
  let pendingPaths=[...allPaths];
  let ref=await gh<{object:{sha:string}}>(token,`/repos/${REPO}/git/ref/heads/${refPart}`);
  let parent=ref.object.sha;
  for(let attempt=0;attempt<3;attempt+=1){
    const commit=await gh<{tree:{sha:string}}>(token,`/repos/${REPO}/git/commits/${parent}`);
    const tree=pendingPaths.map(path=>({path,mode:'100644' as const,type:'blob' as const,sha:blobs[path]}));
    const newTree=await gh<{sha:string}>(token,`/repos/${REPO}/git/trees`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({base_tree:commit.tree.sha,tree})});
    const next=await gh<{sha:string}>(token,`/repos/${REPO}/git/commits`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'content(admin): cập nhật backend GitHub từ dashboard',tree:newTree.sha,parents:[parent]})});
    try{
      await gh(token,`/repos/${REPO}/git/refs/heads/${refPart}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({sha:next.sha,force:false})});
      return {sha:next.sha,noop:false};
    }catch(error){
      if(!isNonFastForward(error)||attempt===2)throw error;
      ref=await gh<{object:{sha:string}}>(token,`/repos/${REPO}/git/ref/heads/${refPart}`);parent=ref.object.sha;
      const safe:string[]=[];
      for(const path of allPaths){
        const fresh=await readJson<unknown>(token,path,branch);
        if(sameFile(path,fresh,files[path]))continue;
        if(sameFile(path,fresh,baselines[path])){safe.push(path);continue}
        throw new Error(`GitHub 409: ${path} đã thay đổi bởi một thao tác quản trị khác. Hãy tải lại dashboard trước khi ghi đè.`);
      }
      if(!safe.length)return {sha:parent,noop:true};
      pendingPaths=safe;
    }
  }
  throw new Error('GitHub 409: Không thể hoàn tất cập nhật metadata do có nhiều thao tác đồng thời.');
}

function statusFor(message:string){if(/github_pat_|Token|GitHub 401|GitHub 403|quyền|chủ repository/.test(message))return 401;if(/Payload .* không hợp lệ/.test(message))return 400;if(/404|409|422/.test(message))return 409;if(/tạm thời không phản hồi|GitHub (408|425|429|500|502|503|504)|R2 derivative upload (408|425|429|500|502|503|504)/.test(message))return 503;return 500}
function logAdminFailure(requestId:string,method:string,message:string){console.error(`[admin-backend:${requestId}] ${method} failed: ${message.slice(0,1000)}`)}

function normalizeCreditCovers(raw:unknown,items:any[],strict:boolean):Record<string,CreditCoverChoice>{
  const validIds=new Set(items.map(item=>String(item?.id||'').trim()).filter(Boolean));
  const result:Record<string,CreditCoverChoice>={};
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return result;
  for(const [credit,entry] of Object.entries(raw as Record<string,unknown>)){
    const cleanCredit=String(credit||'').trim();
    if(!cleanCredit||!entry||typeof entry!=='object'||Array.isArray(entry))continue;
    const row=entry as Record<string,unknown>;
    const artworkId=String(row.artworkId||'').trim();
    if(!artworkId||!validIds.has(artworkId)){
      if(strict)throw new Error(`Payload creditCovers không hợp lệ. Tác phẩm đại diện cho ${cleanCredit} không tồn tại (${artworkId||'trống'}).`);
      continue;
    }
    result[cleanCredit]={
      artworkId,
      cropX:clampCrop(row.cropX,50),
      cropY:clampCrop(row.cropY,50),
      zoom:clampZoom(row.zoom,1),
      updatedAt:row.updatedAt?String(row.updatedAt):new Date().toISOString()
    };
  }
  return result;
}

export async function GET(request:Request){
  const requestId=randomUUID().slice(0,12);
  try{
    const token=tokenFrom(request);const admin=await verify(token);const branch=dataBranch();
    const [catalogue,team,seo,storage]=await Promise.all([readJson<Catalogue>(token,`${DATA_ROOT}/catalogue.json`,branch),readJson<any[]>(token,`${DATA_ROOT}/team.json`,branch),readJson<any>(token,`${DATA_ROOT}/seo.json`,branch),readJson<any>(token,`${DATA_ROOT}/storage.json`,branch)]);
    const skinlines=orderedUnique([...(catalogue.skinlines||[]),...(catalogue.items||[]).map(itemSkinline)]);const universes=normalizeUniverses(catalogue.universes||[],skinlines);const items=(catalogue.items||[]).map(item=>taxonomyItem(item,skinlines,universes));const taxonomyRepresentatives=normalizeTaxonomyRepresentatives(catalogue.taxonomyRepresentatives,items,skinlines,universes);const options=optionsFor(catalogue);
    return Response.json({ok:true,requestId,user:admin,branch,catalogue:{...catalogue,items,categories:options.categories||[],ranks:options.ranks||[],credits:options.credits||[],skinlines,universes,taxonomyRepresentatives},team,seo,storage},{headers:responseHeaders(request,requestId)});
  }catch(error:any){const message=error?.message||'Không thể xác thực GitHub hoặc đọc backend metadata.';logAdminFailure(requestId,'GET',message);return Response.json({error:message,requestId},{status:statusFor(message),headers:responseHeaders(request,requestId)})}
}

export async function POST(request:Request){
  const requestId=randomUUID().slice(0,12);
  try{
    const token=tokenFrom(request);const admin=await verify(token);const payload=await request.json() as AdminPayload;const branch=dataBranch();
    const catalogueRequested=payload.ownerItems!==undefined||payload.categories!==undefined||payload.ranks!==undefined||payload.credits!==undefined||payload.skinlines!==undefined||payload.universes!==undefined||payload.taxonomyRepresentatives!==undefined||payload.championThumbnails!==undefined||payload.rankBadges!==undefined||payload.creditCovers!==undefined;
    const teamRequested=payload.team!==undefined;
    const seoRequested=payload.seo!==undefined;
    if(teamRequested&&!Array.isArray(payload.team))throw new Error('Payload team không hợp lệ.');
    if(payload.championThumbnails!==undefined&&(payload.championThumbnails===null||Array.isArray(payload.championThumbnails)||typeof payload.championThumbnails!=='object'))throw new Error('Payload championThumbnails không hợp lệ.');
    if(payload.creditCovers!==undefined&&(payload.creditCovers===null||Array.isArray(payload.creditCovers)||typeof payload.creditCovers!=='object'))throw new Error('Payload creditCovers không hợp lệ.');
    if(!catalogueRequested&&!teamRequested&&!seoRequested)throw new Error('Payload admin không hợp lệ.');

    const [current,currentTeam,currentSeo,storage]=await Promise.all([readJson<Catalogue>(token,`${DATA_ROOT}/catalogue.json`,branch),readJson<any[]>(token,`${DATA_ROOT}/team.json`,branch),readJson<any>(token,`${DATA_ROOT}/seo.json`,branch),readJson<any>(token,`${DATA_ROOT}/storage.json`,branch)]);
    const storageBase=String(storage?.publicBaseUrl||'').replace(/\/$/,'');
    if((catalogueRequested||teamRequested)&&!storageBase)throw new Error('Cloudflare R2 publicBaseUrl chưa được cấu hình.');

    const files:Record<string,unknown>={};
    const baselines:Record<string,unknown>={};

    if(catalogueRequested){
      const previous=optionsFor(current);
      const preferredCategories=unique((Array.isArray(payload.categories)?payload.categories:previous.categories).map(String));
      const preferredCredits=unique((Array.isArray(payload.credits)?payload.credits:previous.credits).map(String));
      const preferredRanks=orderedUnique((Array.isArray(payload.ranks)?payload.ranks:previous.ranks).map(String));
      const preferredSkinlines=orderedUnique((Array.isArray(payload.skinlines)?payload.skinlines:(current.skinlines||[])).map(String));
      const preferredUniverses=normalizeUniverses(payload.universes!==undefined?payload.universes:(current.universes||[]),preferredSkinlines);
      const currentById=new Map((current.items||[]).map(item=>[String(item?.id||''),item]));const requested=(Array.isArray(payload.ownerItems)?payload.ownerItems:current.items||[]).map(canonicalItem);const requestedTaxonomy=requested.map(item=>taxonomyItem(item,preferredSkinlines,preferredUniverses)).map(item=>preserveArtworkMedia(item,currentById));const preferredRepresentatives=normalizeTaxonomyRepresentatives(payload.taxonomyRepresentatives!==undefined?payload.taxonomyRepresentatives:current.taxonomyRepresentatives,requestedTaxonomy,preferredSkinlines,preferredUniverses);
      const invalidCategories=unique(requested.map(x=>String(x?.category||'').trim()).filter(value=>Boolean(value)&&!preferredCategories.includes(value)));
      const invalidCredits=unique(requested.map(x=>String(x?.credit||'').trim()).filter(value=>Boolean(value)&&!preferredCredits.includes(value)));
      const invalidRanks=unique(requested.map(x=>String(x?.rank||'').trim()).filter(value=>Boolean(value)&&!preferredRanks.includes(value)));
      const invalidSkinlines=unique(requested.map(itemSkinline).filter(value=>Boolean(value)&&!preferredSkinlines.some(line=>line.toLowerCase()===value.toLowerCase())));
      if(invalidCategories.length||invalidCredits.length||invalidRanks.length||invalidSkinlines.length){
        return Response.json({error:'Taxonomy không hợp lệ: tác phẩm đang tham chiếu tùy chọn không còn tồn tại. Hãy cập nhật tác phẩm trước khi publish.',requestId,invalid:{categories:invalidCategories,credits:invalidCredits,ranks:invalidRanks,skinlines:invalidSkinlines}},{status:409,headers:responseHeaders(request,requestId)});
      }
      const enriched=[];for(const item of requestedTaxonomy)enriched.push(await enrichMedia(item,storageBase,token));
      const missingExpanded=enriched.filter(item=>!String(item?.expanded?.url||'').trim()||!Number(item?.expanded?.width)||!Number(item?.expanded?.height)||!Number(item?.expanded?.bytes));if(missingExpanded.length)throw new Error(`Không thể publish catalogue: thiếu expanded display asset hợp lệ cho ${missingExpanded.map(item=>String(item?.id||'<unknown>')).join(', ')}.`);
      const items=enriched.map(canonicalItem).sort((a,b)=>alpha(String(a.category||''),String(b.category||''))||Number(a.rankOrder||0)-Number(b.rankOrder||0)||alpha(String(a.name||''),String(b.name||'')));
      const categories=preferredCategories;const credits=preferredCredits;const ranks=preferredRanks;const ownerOptions={categories,ranks,credits};
      const requestedChampionThumbnails=payload.championThumbnails!==undefined?payload.championThumbnails:(current.championThumbnails||{});
      if(payload.championThumbnails!==undefined){
        const invalidThumbnailCategories=Object.keys(requestedChampionThumbnails).filter(category=>!categories.includes(category));
        if(invalidThumbnailCategories.length)throw new Error(`Payload championThumbnails không hợp lệ. Danh mục không tồn tại: ${invalidThumbnailCategories.join(', ')}`);
      }
      const championThumbnails:Record<string,ChampionThumbnailChoice>={};
      for(const category of categories){const choice=requestedChampionThumbnails[category];if(choice)championThumbnails[category]=await enrichChampionThumbnail(category,choice,items,storageBase,token)}
      const rankBadges=normalizeRankBadges(payload.rankBadges!==undefined?payload.rankBadges:current.rankBadges,ranks,storageBase);
      const creditCovers=normalizeCreditCovers(payload.creditCovers!==undefined?payload.creditCovers:current.creditCovers,items,payload.creditCovers!==undefined);
      const catalogue:Catalogue={...current,schemaVersion:4,generatedAt:new Date().toISOString(),items,categories,ranks,credits,skinlines:preferredSkinlines,universes:preferredUniverses,taxonomyRepresentatives:preferredRepresentatives,ownerOptions,championThumbnails,rankBadges,creditCovers};
      const path=`${DATA_ROOT}/catalogue.json`;files[path]=catalogue;baselines[path]=current;
    }

    if(teamRequested){
      const requestedTeam=payload.team as any[];const enrichedTeam=[];for(const member of requestedTeam)enrichedTeam.push(await enrichTeamMember(member,storageBase,token));
      const path=`${DATA_ROOT}/team.json`;
      if(!sameFile(path,enrichedTeam,currentTeam)){files[path]=enrichedTeam;baselines[path]=currentTeam}
    }

    if(seoRequested){
      const path=`${DATA_ROOT}/seo.json`;
      if(!sameFile(path,payload.seo,currentSeo)){files[path]=payload.seo;baselines[path]=currentSeo}
    }

    let result:CommitResult;
    if(Object.keys(files).length){result=await atomicCommit(token,branch,files,baselines)}
    else{
      const refPart=branch.split('/').map(encodeURIComponent).join('/');const ref=await gh<{object:{sha:string}}>(token,`/repos/${REPO}/git/ref/heads/${refPart}`);result={sha:ref.object.sha,noop:true};
    }

    if(!result.noop){
      const paths=new Set<string>();
      if(catalogueRequested){invalidateCatalogueMemoryCache();revalidateTag('catalogue');for(const path of ['/','/homepage','/character','/artworks','/champions','/skinlines','/universes','/news','/blog','/sitemap.xml','/image-sitemap.xml','/llms.txt'])paths.add(path)}
      if(teamRequested)paths.add('/about');
      if(seoRequested)for(const path of ['/','/homepage','/champions','/character','/artworks','/about','/news','/blog','/sitemap.xml','/image-sitemap.xml','/llms.txt'])paths.add(path);
      for(const path of paths)revalidatePath(path);
    }
    return Response.json({ok:true,requestId,commit:result.sha,branch,by:admin.login,deployedByGit:!result.noop,noop:result.noop},{headers:responseHeaders(request,requestId)});
  }catch(error:any){const message=error?.message||'Không thể publish metadata lên GitHub.';logAdminFailure(requestId,'POST',message);return Response.json({error:message,requestId},{status:statusFor(message),headers:responseHeaders(request,requestId)})}
}
