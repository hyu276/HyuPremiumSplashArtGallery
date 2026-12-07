import backendCatalogue from '@/data/backend/catalogue.json';
import backendTeam from '@/data/backend/team.json';

export type TeamMediaVariant = {
  url: string;
  width: number;
  height: number;
  bytes?: number;
  mimeType?: string;
};

export type TeamMember = {
  id: number;
  name: string;
  image: string;
  variants?: Record<string, TeamMediaVariant>;
  media?: { original?: TeamMediaVariant };
  sort_order: number;
  artworkCount: number;
  facebook_url: string;
  facebook_hidden: boolean;
  tiktok_url: string;
  tiktok_hidden: boolean;
  instagram_url: string;
  instagram_hidden: boolean;
  x_url: string;
  x_hidden: boolean;
  linkedin_url: string;
  linkedin_hidden: boolean;
  pinterest_url: string;
  pinterest_hidden: boolean;
  artstation_url: string;
  artstation_hidden: boolean;
  deviantart_url: string;
  deviantart_hidden: boolean;
};

type CreditStat = { name: string; count: number };

const CORE_MAX_SORT_ORDER = 9;
const PINNED_SIXTH_KEY = 'hika';
const PINNED_SEVENTH_KEY = 'sol';

function normCreditKey(value: string): string {
  return String(value || '').trim().toLocaleLowerCase('vi');
}

function variant(value: unknown): TeamMediaVariant | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const record = value as Record<string, unknown>;
  if (!record.url) return undefined;
  return {
    url: String(record.url),
    width: Number(record.width) || 0,
    height: Number(record.height) || 0,
    bytes: Number(record.bytes) || undefined,
    mimeType: record.mimeType ? String(record.mimeType) : undefined
  };
}

function buildCreditStats(): Map<string, CreditStat> {
  const stats = new Map<string, CreditStat>();
  const catalogue = backendCatalogue as {
    credits?: unknown[];
    items?: Array<{ credit?: unknown; hidden?: unknown }>;
  };

  for (const rawCredit of catalogue.credits || []) {
    const name = String(rawCredit || '').trim();
    const key = normCreditKey(name);
    if (key && !stats.has(key)) {
      stats.set(key, { name, count: 0 });
    }
  }

  for (const item of catalogue.items || []) {
    if (item?.hidden) continue;
    const name = String(item?.credit || '').trim();
    const key = normCreditKey(name);
    if (!key) continue;
    const current = stats.get(key);
    if (current) current.count += 1;
    else stats.set(key, { name, count: 1 });
  }

  return stats;
}

function mapTeamRow(row: Record<string, unknown>, stats: Map<string, CreditStat>): TeamMember {
  const variants: Record<string, TeamMediaVariant> = {};
  const rawVariants = (row.variants || {}) as Record<string, unknown>;
  for (const width of ['320', '640']) {
    const parsed = variant(rawVariants[width]);
    if (parsed) variants[width] = parsed;
  }
  const rawMedia = (row.media || {}) as Record<string, unknown>;
  const original = variant(rawMedia.original);
  const name = String(row.name || '').trim();
  const artworkCount = stats.get(normCreditKey(name))?.count || 0;

  return {
    id: Number(row.id) || 0,
    name,
    image: String(row.image || ''),
    variants,
    media: original ? { original } : undefined,
    sort_order: Number(row.sort_order) || 0,
    artworkCount,
    facebook_url: String(row.facebook_url || ''),
    facebook_hidden: Boolean(row.facebook_hidden),
    tiktok_url: String(row.tiktok_url || ''),
    tiktok_hidden: Boolean(row.tiktok_hidden),
    instagram_url: String(row.instagram_url || ''),
    instagram_hidden: Boolean(row.instagram_hidden),
    x_url: String(row.x_url || ''),
    x_hidden: Boolean(row.x_hidden),
    linkedin_url: String(row.linkedin_url || ''),
    linkedin_hidden: Boolean(row.linkedin_hidden),
    pinterest_url: String(row.pinterest_url || ''),
    pinterest_hidden: Boolean(row.pinterest_hidden),
    artstation_url: String(row.artstation_url || ''),
    artstation_hidden: Boolean(row.artstation_hidden),
    deviantart_url: String(row.deviantart_url || ''),
    deviantart_hidden: Boolean(row.deviantart_hidden)
  };
}

function createPlaceholderMember(name: string, artworkCount: number, index: number): TeamMember {
  return {
    id: -(index + 1),
    name,
    image: '',
    variants: undefined,
    media: undefined,
    sort_order: 100 + index,
    artworkCount,
    facebook_url: '',
    facebook_hidden: false,
    tiktok_url: '',
    tiktok_hidden: false,
    instagram_url: '',
    instagram_hidden: false,
    x_url: '',
    x_hidden: false,
    linkedin_url: '',
    linkedin_hidden: false,
    pinterest_url: '',
    pinterest_hidden: false,
    artstation_url: '',
    artstation_hidden: false,
    deviantart_url: '',
    deviantart_hidden: false
  };
}

export async function getTeamMembers(): Promise<TeamMember[]> {
  if ((backendCatalogue as { ready?: unknown }).ready !== true) {
    throw new Error('GitHub backend team metadata is not ready.');
  }

  const stats = buildCreditStats();
  const rows = backendTeam as Array<Record<string, unknown>>;
  const hiddenKeys = new Set<string>();
  const visibleByKey = new Map<string, TeamMember>();

  for (const row of rows) {
    const key = normCreditKey(String(row?.name || ''));
    if (!key) continue;
    if (row?.hidden) {
      hiddenKeys.add(key);
      continue;
    }
    visibleByKey.set(key, mapTeamRow(row, stats));
  }

  const coreMembers = [...visibleByKey.values()]
    .filter((member) => {
      const key = normCreditKey(member.name);
      return (
        key !== PINNED_SIXTH_KEY &&
        key !== PINNED_SEVENTH_KEY &&
        member.sort_order > 0 &&
        member.sort_order <= CORE_MAX_SORT_ORDER
      );
    })
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);

  const usedKeys = new Set(coreMembers.map((member) => normCreditKey(member.name)));
  let placeholderIndex = 0;

  const takeMemberByKey = (key: string): TeamMember | null => {
    if (usedKeys.has(key) || hiddenKeys.has(key)) return null;
    const existing = visibleByKey.get(key);
    if (existing) {
      usedKeys.add(key);
      return existing;
    }
    const stat = stats.get(key);
    if (!stat) return null;
    usedKeys.add(key);
    const created = createPlaceholderMember(stat.name, stat.count, placeholderIndex);
    placeholderIndex += 1;
    return created;
  };

  const sixthMember = takeMemberByKey(PINNED_SIXTH_KEY);
  const seventhMember = takeMemberByKey(PINNED_SEVENTH_KEY);

  const rankedPool: TeamMember[] = [];
  for (const member of visibleByKey.values()) {
    const key = normCreditKey(member.name);
    if (!usedKeys.has(key)) {
      usedKeys.add(key);
      rankedPool.push(member);
    }
  }
  for (const [key, stat] of stats.entries()) {
    if (!usedKeys.has(key) && !hiddenKeys.has(key)) {
      usedKeys.add(key);
      rankedPool.push(createPlaceholderMember(stat.name, stat.count, placeholderIndex));
      placeholderIndex += 1;
    }
  }

  rankedPool.sort(
    (a, b) =>
      b.artworkCount - a.artworkCount ||
      a.name.localeCompare(b.name, 'vi', { sensitivity: 'base', numeric: true })
  );

  return [
    ...coreMembers,
    ...(sixthMember ? [sixthMember] : []),
    ...(seventhMember ? [seventhMember] : []),
    ...rankedPool
  ];
}

export function safeSocialUrl(value: string) {
  try {
    const url = new URL(String(value || ''));
    return /^https?:$/.test(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}
