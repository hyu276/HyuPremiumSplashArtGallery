import { publicMediaUrl, toAbsoluteSiteUrl } from '@/lib/media';
import {
  clampCrop,
  clampZoom,
  type CreditCoverConfig,
  type CreditCoversMap
} from '@/lib/credit-covers-shared';
const CATALOGUE_SOURCE='https://raw.githubusercontent.com/hyu276/HyuPremiumSplashArtGallery/main/data/backend/catalogue.json';
const CATALOGUE_CACHE_SECONDS=60;
const CATALOGUE_CACHE_TTL_MS=CATALOGUE_CACHE_SECONDS*1000;

let cachedCatalogueEntry:{value:Catalogue;expiresAt:number}|null=null;
let inFlightCataloguePromise:Promise<Catalogue>|null=null;

export function invalidateCatalogueMemoryCache(){
  cachedCatalogueEntry=null;
  inFlightCataloguePromise=null;
}

export type MediaVariant = {
  url: string;
  width: number;
  height: number;
  bytes?: number;
  mimeType?: string;
  sha256?: string;
};

export type Artwork = {
  id: string;
  name: string;
  description: string;
  image: string;
  thumbnail: string;
  variants?: Record<string, MediaVariant>;
  expanded?: MediaVariant;
  media?: { original?: MediaVariant };
  tags: string[];
  category: string;
  rank: string;
  rankBadge?: string;
  rankOrder: number;
  credit: string;
  isVietnameseSkin: boolean;
  skinlines: string[];
  universes: string[];
  updatedAt?: string;
};

export type ArtworkTaxonomyKey = 'skinlines' | 'universes';
export type TaxonomyRepresentatives = { skinlines: Record<string,string>; universes: Record<string,string> };
export type ArtworkTaxonomyGroup = { name: string; items: Artwork[]; representative: Artwork };

export type ChampionThumbnailChoice = {
  mode: 'artwork' | 'custom';
  artworkId?: string;
  thumbnail?: string;
  variant?: MediaVariant;
  updatedAt?: string;
};

export type { CreditCoverConfig, CreditCoversMap } from '@/lib/credit-covers-shared';

export type Catalogue = {
  revision: string;
  items: Artwork[];
  categories: string[];
  ranks: string[];
  credits: string[];
  championThumbnails: Record<string, ChampionThumbnailChoice>;
  taxonomyRepresentatives: TaxonomyRepresentatives;
  creditCovers: CreditCoversMap;
};

export type ArchiveSortOption = 'newest' | 'rank' | 'name';

export type ArchiveQueryParams = {
  query?: string;
  category?: string;
  rank?: string;
  credit?: string;
  universe?: string;
  vietnameseOnly?: boolean;
  sort?: ArchiveSortOption;
  page?: number;
  offset?: number;
  limit?: number;
  all?: boolean;
};

export type FacetCount = {
  name: string;
  count: number;
  badgeUrl?: string;
};

export type FilterFacetData = {
  totalArtworks: number;
  vietnameseCount: number;
  categories: FacetCount[];
  topCategories: FacetCount[];
  ranks: FacetCount[];
  credits: FacetCount[];
  universes: FacetCount[];
};

type BackendCatalogue = {
  ready?: boolean;
  generatedAt?: string;
  items?: any[];
  categories?: string[];
  ranks?: string[];
  credits?: string[];
  rankBadges?: Record<string, string>;
  championThumbnails?: Record<string, any>;
  taxonomyRepresentatives?: { skinlines?: Record<string,unknown>; universes?: Record<string,unknown> };
  creditCovers?: Record<string, unknown>;
};

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://hyupremium.vercel.app').replace(/\/$/, '');
export const siteUrl = SITE_URL;

export function slug(value: string) {
  return String(value ?? '')
    .replace(/Đ/g, 'D')
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

export function absoluteImageUrl(value: string) { return toAbsoluteSiteUrl(value); }
export const alphaCompare = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
const alpha = alphaCompare;
export const uniqueSorted = (values: string[]) => [...new Set(values.filter(Boolean))].sort(alpha);
export const localizeCredit = (value: string) =>
  value.trim().toLowerCase() === 'uncredited' || !value.trim() ? 'Chưa có credit' : value.trim();

function normalizedVariant(value:any):MediaVariant|undefined{
  if(!value?.url)return undefined;
  return {url:publicMediaUrl(String(value.url)),width:Number(value.width)||0,height:Number(value.height)||0,bytes:Number(value.bytes)||undefined,mimeType:value.mimeType?String(value.mimeType):undefined,sha256:value.sha256?String(value.sha256):undefined};
}

function normalizedVariants(value:any){
  const result:Record<string,MediaVariant>={};
  if(!value||typeof value!=='object')return result;
  for(const [key,variant] of Object.entries(value)){const normalized=normalizedVariant(variant);if(normalized)result[String(key)]=normalized;}
  return result;
}

function normalizedTaxonomyValues(...values:any[]){
  const entries:string[]=[];
  for(const value of values){
    if(Array.isArray(value))entries.push(...value.map(item=>String(item).trim()));
    else if(value!==undefined&&value!==null&&String(value).trim())entries.push(String(value).trim());
  }
  return uniqueSorted(entries);
}

function normalizedTaxonomyRepresentatives(value:any):TaxonomyRepresentatives{
  const normalize=(raw:any)=>{const result:Record<string,string>={};if(!raw||typeof raw!=='object'||Array.isArray(raw))return result;for(const [name,id] of Object.entries(raw)){const cleanName=String(name||'').trim(),cleanId=String(id||'').trim();if(cleanName&&cleanId)result[cleanName]=cleanId;}return result};
  return {skinlines:normalize(value?.skinlines),universes:normalize(value?.universes)};
}

function normalizedChampionThumbnails(value:any){
  const result:Record<string,ChampionThumbnailChoice>={};
  if(!value||typeof value!=='object')return result;
  for(const [category,raw] of Object.entries(value as Record<string,any>)){
    if(raw?.mode==='artwork'&&raw.artworkId){result[category]={mode:'artwork',artworkId:String(raw.artworkId)};continue;}
    if(raw?.mode==='custom'){
      const variant=normalizedVariant(raw.variant);
      const thumbnail=variant?.url||publicMediaUrl(String(raw.thumbnail||''));
      if(thumbnail)result[category]={mode:'custom',thumbnail,variant,updatedAt:raw.updatedAt?String(raw.updatedAt):undefined};
    }
  }
  return result;
}

function normalizedRankBadges(value:BackendCatalogue['rankBadges']):Record<string,string>{
  const badges:Record<string,string>={};
  if(!value||typeof value!=='object'||Array.isArray(value))return badges;
  for(const [rank,url] of Object.entries(value)){
    if(typeof url==='string'&&url.trim())badges[rank]=publicMediaUrl(url);
  }
  return badges;
}

function normalizedCreditCovers(value: BackendCatalogue['creditCovers']): CreditCoversMap {
  const result: CreditCoversMap = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  for (const [credit, raw] of Object.entries(value)) {
    const cleanCredit = String(credit || '').trim();
    if (!cleanCredit || !raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const row = raw as Record<string, unknown>;
    const artworkId = String(row.artworkId || '').trim();
    if (!artworkId) continue;
    result[cleanCredit] = {
      artworkId,
      cropX: clampCrop(row.cropX, 50),
      cropY: clampCrop(row.cropY, 50),
      zoom: clampZoom(row.zoom, 1),
      updatedAt: row.updatedAt ? String(row.updatedAt) : undefined
    };
  }
  return result;
}

function authoritativeCatalogue(source: BackendCatalogue): Catalogue {
  if (source.ready !== true || !Array.isArray(source.items)) {
    throw new Error('GitHub backend catalogue is not ready. Revert the migration or restore data/backend/catalogue.json.');
  }
  const rankBadges=normalizedRankBadges(source.rankBadges);
  const items: Artwork[] = source.items
    .filter(row => !row?.hidden)
    .map(row => {
      const variants=normalizedVariants(row.variants);
      const displayImage=variants['1600']?.url||publicMediaUrl(String(row.thumbnail||row.image||''));
      return {
        id: String(row.id),
        name: String(row.name || 'Tác phẩm chưa đặt tên').trim(),
        description: String(row.description || '').trim(),
        image: displayImage,
        thumbnail: displayImage,
        variants,
        expanded: normalizedVariant(row.expanded),
        tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
        category: String(row.category || 'Chưa phân loại'),
        rank: String(row.rank || 'Chưa xếp hạng'),
        rankBadge: rankBadges[String(row.rank || 'Chưa xếp hạng')],
        rankOrder: Number(row.rankOrder) || 0,
        credit: localizeCredit(String(row.credit || 'Chưa có credit')),
        isVietnameseSkin: Boolean(row.isVietnameseSkin),
        skinlines: normalizedTaxonomyValues(row.skinlines,row.skinline),
        universes: normalizedTaxonomyValues(row.universes,row.universe),
        updatedAt: row.updatedAt || undefined
      };
    })
    .sort((a,b)=>alpha(a.category,b.category)||a.rankOrder-b.rankOrder||alpha(a.name,b.name));

  return {
    revision: String(source.generatedAt || ''),
    items,
    categories: uniqueSorted((source.categories || []).map(String)),
    ranks: (source.ranks || []).map(String),
    credits: uniqueSorted((source.credits || []).map(value=>localizeCredit(String(value)))),
    championThumbnails: normalizedChampionThumbnails(source.championThumbnails),
    taxonomyRepresentatives: normalizedTaxonomyRepresentatives(source.taxonomyRepresentatives),
    creditCovers: normalizedCreditCovers(source.creditCovers)
  };
}

export async function getCatalogue(): Promise<Catalogue> {
  const now=Date.now();
  if(cachedCatalogueEntry&&now<cachedCatalogueEntry.expiresAt){
    return cachedCatalogueEntry.value;
  }
  if(inFlightCataloguePromise)return inFlightCataloguePromise;

  inFlightCataloguePromise=(async ()=>{
    try{
      const response=await fetch(CATALOGUE_SOURCE,{cache:'no-store'});
      if(!response.ok)throw new Error(`Không thể tải catalogue mới từ GitHub (HTTP ${response.status}).`);
      const source=await response.json() as BackendCatalogue;
      const value=authoritativeCatalogue(source);
      cachedCatalogueEntry={value,expiresAt:Date.now()+CATALOGUE_CACHE_TTL_MS};
      return value;
    }finally{
      inFlightCataloguePromise=null;
    }
  })();

  return inFlightCataloguePromise;
}

function fallbackTaxonomyRepresentative(items:Artwork[]){return [...items].sort((a,b)=>b.rankOrder-a.rankOrder||alpha(a.id,b.id))[0];}

export function artworkTaxonomyGroups(items:Artwork[],key:ArtworkTaxonomyKey,representatives:Record<string,string>={}):ArtworkTaxonomyGroup[]{
  const groups=new Map<string,Artwork[]>();
  for(const item of items){
    for(const name of item[key]){
      const group=groups.get(name);
      if(group)group.push(item);
      else groups.set(name,[item]);
    }
  }
  return [...groups.entries()]
    .sort(([a],[b])=>alpha(a,b))
    .map(([name,groupItems])=>{const manualId=representatives[name];const representative=groupItems.find(item=>item.id===manualId)||fallbackTaxonomyRepresentative(groupItems);return {name,items:groupItems,representative};});
}

export function artworkVariant(item:Artwork,width:640|960|1600){return item.variants?.[String(width)];}
export function artworkPreview(item:Artwork,width:640|960|1600=1600){return artworkVariant(item,width)?.url||item.thumbnail||item.image;}
export function artworkExpanded(item:Artwork){return item.expanded?.url?item.expanded:artworkVariant(item,1600);}
export function artworkExpandedUrl(item:Artwork){return artworkExpanded(item)?.url||item.image;}
export function artworkSrcSet(item:Artwork){return ([640,960,1600] as const).map(width=>artworkVariant(item,width)).filter((variant):variant is MediaVariant=>Boolean(variant?.url&&variant.width)).map(variant=>`${variant.url} ${variant.width}w`).join(', ');}
export function artworkSocialImage(item:Artwork){return artworkPreview(item,1600);}
export function championCardImage(catalogue:Catalogue,category:string){
  const choice=catalogue.championThumbnails[category];
  if(choice?.mode==='artwork'&&choice.artworkId){const item=catalogue.items.find(value=>value.category===category&&value.id===choice.artworkId);if(item)return artworkPreview(item,640);}
  if(choice?.mode==='custom'&&choice.thumbnail)return choice.thumbnail;
  const fallback=catalogue.items.find(value=>value.category===category);
  return fallback?artworkPreview(fallback,640):'';
}

export function findArtwork(items: Artwork[], categorySlug?: string, artworkSlug?: string) {
  if (!categorySlug) return { category: null as string | null, artwork: null as Artwork | null };
  const category=items.find(item=>slug(item.category)===categorySlug)?.category||null;
  if(!category||!artworkSlug)return{category,artwork:null as Artwork|null};
  const artwork=items.find(item=>item.category===category&&slug(item.name||item.id)===artworkSlug)||null;
  return{category,artwork};
}

export function artworkPath(item: Artwork) { return `/character/${slug(item.category)}/${slug(item.name || item.id)}`; }
export function factualDescription(item: Artwork) {
  if (item.description) return item.description;
  const universeClause = item.universes.length ? ` Dòng trang phục: ${item.universes.join(', ')}.` : '';
  const vnClause = item.isVietnameseSkin ? ' Thuộc bộ sưu tập Skin Việt Nam tự làm.' : '';
  return `${item.name} là tranh vẽ ${item.category} fanart, splash art và skin sáng tạo fanmade Liên Quân Mobile trong thư viện Hyu Premium. Hạng skin: ${item.rank}. Credit nghệ sĩ: ${item.credit}.${universeClause}${vnClause}`;
}
export function factualTags(item: Artwork): string[] {
  const base = [
    ...item.tags,
    `${item.category} fanart`,
    `${item.category} skin`,
    `${item.category} splash art`,
    `sáng tạo skin ${item.category}`,
    `vẽ ${item.category}`,
    `${item.category} ${item.name}`,
    'skin fanmade Liên Quân',
    'splash art Liên Quân',
    ...item.skinlines,
    ...item.universes,
    ...(item.isVietnameseSkin ? ['skin Việt Nam Liên Quân', 'skin Việt Nam tự làm'] : [])
  ];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of base) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export function normSearchText(value: string): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

type SearchToken = { text: string; quoted: boolean };

function parseQuery(query: string): SearchToken[] {
  const parts: SearchToken[] = [];
  const pattern = /"([^"]+)"|'([^']+)'|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(String(query || '')))) {
    const quoted = match[1] !== undefined || match[2] !== undefined;
    const text = normSearchText(match[1] ?? match[2] ?? match[3] ?? '');
    if (text) parts.push({ text, quoted });
  }
  return parts;
}

function subsequenceMatch(haystack: string, needle: string): boolean {
  if (needle.length < 4) return false;
  let cursor = 0;
  for (const char of needle.replace(/\s/g, '')) {
    cursor = haystack.indexOf(char, cursor);
    if (cursor < 0) return false;
    cursor += 1;
  }
  return true;
}

export function matchesArtworkQuery(item: Artwork, query: string): boolean {
  const tokens = parseQuery(query);
  if (!tokens.length) return true;
  const vietnameseAliases = item.isVietnameseSkin
    ? ['viet nam', 'vietnam', 'vn', 'skin viet nam', 'skin vietnam']
    : [];
  const fields = [
    item.name,
    item.description,
    item.category,
    item.rank,
    item.credit,
    ...item.tags,
    ...item.universes,
    ...vietnameseAliases
  ]
    .map(normSearchText)
    .filter(Boolean);

  return tokens.every((token) =>
    fields.some((field) => field.includes(token.text) || (!token.quoted && subsequenceMatch(field, token.text)))
  );
}

function updatedMs(item: Artwork): number {
  if (!item.updatedAt) return 0;
  const parsed = Date.parse(item.updatedAt);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function queryArchiveArtworks(catalogue: Catalogue, params: ArchiveQueryParams = {}) {
  const query = String(params.query || '').trim();
  const category = params.category || 'all';
  const rank = params.rank || 'all';
  const credit = params.credit || 'all';
  const universe = params.universe || 'all';
  const vietnameseOnly = Boolean(params.vietnameseOnly);
  const sort = params.sort || 'newest';
  const page = Math.max(1, Math.floor(Number(params.page) || 1));
  const maxLimit = Math.max(50, catalogue.items.length);
  const limit = Math.min(maxLimit, Math.max(1, Math.floor(Number(params.limit) || 50)));

  const filtered = catalogue.items.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (rank !== 'all' && item.rank !== rank) return false;
    if (credit !== 'all' && item.credit !== credit) return false;
    if (universe !== 'all' && !item.universes.includes(universe)) return false;
    if (vietnameseOnly && !item.isVietnameseSkin) return false;
    if (query && !matchesArtworkQuery(item, query)) return false;
    return true;
  });

  if (sort === 'newest') {
    filtered.sort((a, b) => updatedMs(b) - updatedMs(a) || b.rankOrder - a.rankOrder || alphaCompare(a.name, b.name));
  } else if (sort === 'rank') {
    filtered.sort((a, b) => b.rankOrder - a.rankOrder || updatedMs(b) - updatedMs(a) || alphaCompare(a.name, b.name));
  } else {
    filtered.sort((a, b) => alphaCompare(a.category, b.category) || alphaCompare(a.name, b.name));
  }

  const total = filtered.length;
  if (params.all) {
    return { total, page: 1, limit: total, hasMore: false, items: filtered };
  }

  const hasOffset =
    params.offset !== undefined &&
    params.offset !== null &&
    Number.isFinite(Number(params.offset));
  const start = hasOffset
    ? Math.max(0, Math.floor(Number(params.offset)))
    : (page - 1) * limit;
  const items = filtered.slice(start, start + limit);
  const hasMore = start + items.length < total;
  return { total, page, limit, hasMore, items };
}

export function computeDynamicFacets(catalogue: Catalogue, params: ArchiveQueryParams = {}): FilterFacetData {
  const allCategoryCounts = new Map<string, number>();
  const allRankCounts = new Map<string, number>();
  const rankOrderMap = new Map<string, number>();
  const rankBadgeMap = new Map<string, string>();
  const allCreditCounts = new Map<string, number>();
  const allUniverseCounts = new Map<string, number>();

  const availCategoryCounts = new Map<string, number>();
  const availRankCounts = new Map<string, number>();
  const availCreditCounts = new Map<string, number>();
  const availUniverseCounts = new Map<string, number>();
  let availVietnameseCount = 0;

  const query = String(params.query || '').trim();
  const category = params.category || 'all';
  const rank = params.rank || 'all';
  const credit = params.credit || 'all';
  const universe = params.universe || 'all';
  const vietnameseOnly = Boolean(params.vietnameseOnly);

  for (const item of catalogue.items) {
    allCategoryCounts.set(item.category, (allCategoryCounts.get(item.category) || 0) + 1);
    allRankCounts.set(item.rank, (allRankCounts.get(item.rank) || 0) + 1);
    if (!rankOrderMap.has(item.rank) || item.rankOrder > (rankOrderMap.get(item.rank) || 0)) {
      rankOrderMap.set(item.rank, item.rankOrder);
    }
    if (item.rankBadge && !rankBadgeMap.has(item.rank)) {
      rankBadgeMap.set(item.rank, item.rankBadge);
    }
    allCreditCounts.set(item.credit, (allCreditCounts.get(item.credit) || 0) + 1);
    for (const uni of item.universes) {
      allUniverseCounts.set(uni, (allUniverseCounts.get(uni) || 0) + 1);
    }

    const mQuery = !query || matchesArtworkQuery(item, query);
    const mCat = category === 'all' || item.category === category;
    const mRank = rank === 'all' || item.rank === rank;
    const mCredit = credit === 'all' || item.credit === credit;
    const mUni = universe === 'all' || item.universes.includes(universe);
    const mVn = !vietnameseOnly || item.isVietnameseSkin;

    if (mQuery && mRank && mCredit && mUni && mVn) {
      availCategoryCounts.set(item.category, (availCategoryCounts.get(item.category) || 0) + 1);
    }
    if (mQuery && mCat && mCredit && mUni && mVn) {
      availRankCounts.set(item.rank, (availRankCounts.get(item.rank) || 0) + 1);
    }
    if (mQuery && mCat && mRank && mUni && mVn) {
      availCreditCounts.set(item.credit, (availCreditCounts.get(item.credit) || 0) + 1);
    }
    if (mQuery && mCat && mRank && mCredit && mVn) {
      for (const uni of item.universes) {
        availUniverseCounts.set(uni, (availUniverseCounts.get(uni) || 0) + 1);
      }
    }
    if (mQuery && mCat && mRank && mCredit && mUni && item.isVietnameseSkin) {
      availVietnameseCount += 1;
    }
  }

  const categories = [...allCategoryCounts.keys()]
    .sort(alphaCompare)
    .map((name) => ({ name, count: availCategoryCounts.get(name) || 0 }));

  const topCategories = [...allCategoryCounts.entries()]
    .sort((a, b) => b[1] - a[1] || alphaCompare(a[0], b[0]))
    .slice(0, 6)
    .map(([name]) => ({ name, count: availCategoryCounts.get(name) || 0 }));

  const ranks = [...allRankCounts.keys()]
    .sort((a, b) => (rankOrderMap.get(b) || 0) - (rankOrderMap.get(a) || 0))
    .map((name) => ({
      name,
      count: availRankCounts.get(name) || 0,
      badgeUrl: rankBadgeMap.get(name)
    }));

  const credits = [...allCreditCounts.entries()]
    .sort((a, b) => b[1] - a[1] || alphaCompare(a[0], b[0]))
    .map(([name]) => ({ name, count: availCreditCounts.get(name) || 0 }));

  const universes = [...allUniverseCounts.entries()]
    .sort((a, b) => b[1] - a[1] || alphaCompare(a[0], b[0]))
    .map(([name]) => ({ name, count: availUniverseCounts.get(name) || 0 }));

  return {
    totalArtworks: catalogue.items.length,
    vietnameseCount: availVietnameseCount,
    categories,
    topCategories,
    ranks,
    credits,
    universes
  };
}

export function buildFilterFacets(catalogue: Catalogue): FilterFacetData {
  return computeDynamicFacets(catalogue, {});
}
