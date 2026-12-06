import type { Metadata } from 'next';
import { publicMediaUrl } from '@/lib/media';
import backendCatalogue from '@/data/backend/catalogue.json';
import backendSeo from '@/data/backend/seo.json';

export type SeoGlobalSettings={site_name:string;site_url:string;default_title:string;title_template:string;default_description:string;default_og_image:string;default_locale:string;google_site_verification:string;llms_summary:string;llms_key_pages:string[];ai_crawlers:Record<string,boolean>};
export type SeoPageOverride={id?:string;path:string;page_type:string;entity_id?:string|null;target_keyword:string;keywords:string[];title:string;meta_description:string;canonical_url:string;h1_suggestion:string;image_alt:string;og_title:string;og_description:string;og_image:string;robots_index:boolean;robots_follow:boolean;include_in_sitemap:boolean;schema_json:Record<string,unknown>;ai_summary:string;ai_key_facts:unknown[];ai_faq:unknown[];enabled:boolean};

const DEFAULT_GLOBAL:SeoGlobalSettings={site_name:'Hyu Premium',site_url:'https://hyupremium.vercel.app',default_title:'Hyu Premium - Thư viện Splash Art Game',title_template:'%s | Hyu Premium',default_description:'Thư viện splash art game được tuyển chọn, có thể tìm kiếm và lọc theo nhân vật, danh mục, hạng skin và credit ảnh.',default_og_image:'',default_locale:'vi_VN',google_site_verification:'KMBRePIo30hKHau-mQc3tM_H0bELdtJRxXfo8I1PDGE',llms_summary:'Hyu Premium là thư viện splash art game được tuyển chọn và quản lý thủ công, với các trang tác phẩm cố định được tổ chức theo nhân vật, hạng skin và credit ảnh.',llms_key_pages:['/homepage','/champions','/character','/artworks','/skinlines','/universes','/about','/news','/blog'],ai_crawlers:{GPTBot:true,'ChatGPT-User':true,PerplexityBot:true,ClaudeBot:true,'anthropic-ai':true,'Google-Extended':true,bingbot:true}};

function normalizeSeoCopy(value:string):string{return String(value||'').replace(/[\u2013\u2014]/g,'-')}
function normalizedOverride(row:SeoPageOverride):SeoPageOverride{
  return {...row,title:normalizeSeoCopy(row.title),meta_description:normalizeSeoCopy(row.meta_description),h1_suggestion:normalizeSeoCopy(row.h1_suggestion),image_alt:normalizeSeoCopy(row.image_alt),og_title:normalizeSeoCopy(row.og_title),og_description:normalizeSeoCopy(row.og_description),ai_summary:normalizeSeoCopy(row.ai_summary),keywords:Array.isArray(row.keywords)?row.keywords.map(normalizeSeoCopy):[]};
}

function assertReady(){if((backendCatalogue as any).ready!==true)throw new Error('GitHub backend SEO metadata is not ready.')}
function localSeo(){assertReady();return backendSeo as any}
function socialMediaUrl(value:string){
  const absolute=publicMediaUrl(value);if(!absolute)return '';
  const items=Array.isArray((backendCatalogue as any).items)?(backendCatalogue as any).items:[];
  const item=items.find((row:any)=>String(row?.image||'')===absolute||String(row?.thumbnail||'')===absolute||Object.values(row?.variants||{}).some((variant:any)=>String(variant?.url||'')===absolute));
  return publicMediaUrl(String(item?.variants?.['1600']?.url||item?.thumbnail||absolute));
}

export async function getSeoGlobalSettings():Promise<SeoGlobalSettings>{
  const row=localSeo()?.global;
  if(!row)return DEFAULT_GLOBAL;
  const merged={...DEFAULT_GLOBAL,...row,llms_key_pages:Array.isArray(row.llms_key_pages)?row.llms_key_pages:DEFAULT_GLOBAL.llms_key_pages,ai_crawlers:row.ai_crawlers&&typeof row.ai_crawlers==='object'?row.ai_crawlers:DEFAULT_GLOBAL.ai_crawlers};
  return {...merged,site_name:normalizeSeoCopy(merged.site_name),default_title:normalizeSeoCopy(merged.default_title),title_template:normalizeSeoCopy(merged.title_template),default_description:normalizeSeoCopy(merged.default_description),llms_summary:normalizeSeoCopy(merged.llms_summary),default_og_image:merged.default_og_image?socialMediaUrl(String(merged.default_og_image)):''};
}

export async function getSeoOverride(path:string):Promise<SeoPageOverride|null>{
  const rows=Array.isArray(localSeo()?.overrides)?localSeo().overrides:[];
  const altPath=path.length>1?(path.endsWith('/')?path.slice(0,-1):`${path}/`):path;
  const row=rows.find((row:any)=>(row?.path===path||row?.path===altPath)&&row?.enabled!==false);
  return row?normalizedOverride(row as SeoPageOverride):null;
}

export async function getSeoOverrides():Promise<SeoPageOverride[]>{
  return (Array.isArray(localSeo()?.overrides)?localSeo().overrides:[]).filter((row:any)=>row?.enabled!==false).map((row:any)=>normalizedOverride(row as SeoPageOverride));
}

export function applySeoOverride(base:Metadata,override:SeoPageOverride|null,global?:SeoGlobalSettings):Metadata{
  const siteName=global?.site_name;
  if(!override){
    if(siteName&&base.openGraph){
      return {...base,openGraph:{siteName,...base.openGraph}};
    }
    return base;
  }
  const canonical=override.canonical_url||override.path;
  const title=override.title||undefined;
  const description=override.meta_description||undefined;
  const ogTitle=override.og_title||override.title||undefined;
  const ogDescription=override.og_description||override.meta_description||undefined;
  const ogImage=override.og_image?socialMediaUrl(override.og_image):undefined;
  return {...base,...(title?{title:{absolute:title}}:{}),...(description?{description}:{}),...(override.keywords?.length?{keywords:override.keywords}:{}),alternates:{...(base.alternates||{}),canonical},robots:{index:override.robots_index,follow:override.robots_follow,googleBot:{index:override.robots_index,follow:override.robots_follow,'max-image-preview':'large','max-snippet':-1,'max-video-preview':-1}},openGraph:{...(siteName?{siteName}:{}),...(base.openGraph||{}),...(ogTitle?{title:ogTitle}:{}),...(ogDescription?{description:ogDescription}:{}),...(ogImage?{images:[{url:ogImage,alt:override.image_alt||ogTitle||''}]}:{}),...(global?.default_locale?{locale:global.default_locale}:{})},twitter:{...(base.twitter||{}),card:'summary_large_image',...(ogTitle?{title:ogTitle}:{}),...(ogDescription?{description:ogDescription}:{}),...(ogImage?{images:[{url:ogImage,alt:override.image_alt||ogTitle||''}]}:{})}};
}

export async function metadataForPath(path:string,base:Metadata):Promise<Metadata>{const [global,override]=await Promise.all([getSeoGlobalSettings(),getSeoOverride(path)]);return applySeoOverride(base,override,global)}
export function absoluteSeoUrl(pathOrUrl:string,siteUrl:string){if(/^https?:\/\//i.test(pathOrUrl))return pathOrUrl;return new URL(pathOrUrl,`${siteUrl.replace(/\/$/,'')}/`).href}
