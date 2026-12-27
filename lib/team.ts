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
  youtube_url: string;
  youtube_hidden: boolean;
  soundcloud_url: string;
  soundcloud_hidden: boolean;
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

type TeamSocialFields = Pick<
  TeamMember,
  | 'facebook_url'
  | 'facebook_hidden'
  | 'tiktok_url'
  | 'tiktok_hidden'
  | 'youtube_url'
  | 'youtube_hidden'
  | 'soundcloud_url'
  | 'soundcloud_hidden'
  | 'instagram_url'
  | 'instagram_hidden'
  | 'x_url'
  | 'x_hidden'
  | 'linkedin_url'
  | 'linkedin_hidden'
  | 'pinterest_url'
  | 'pinterest_hidden'
  | 'artstation_url'
  | 'artstation_hidden'
  | 'deviantart_url'
  | 'deviantart_hidden'
>;

type CreditStat = { name: string; count: number };

const CORE_MAX_SORT_ORDER = 9;
const PINNED_SIXTH_KEY = 'hika';
const PINNED_SEVENTH_KEY = 'sol';

const CREDIT_SOCIAL_DEFAULTS: Record<string, Partial<TeamSocialFields>> = {
  hika: {
    tiktok_url: 'https://www.tiktok.com/@hikalamskinlienquan',
    youtube_url: 'https://youtube.com/@hikaaovhkentertainment?si=ri5VjiKzKEhwDbFn',
    soundcloud_url: 'https://on.soundcloud.com/ZY6gLeBOHz4zs9xieZ'
  },
  nhie: {
    tiktok_url: 'https://www.tiktok.com/@uaaaihoii'
  },
  sol: {
    tiktok_url: 'https://www.tiktok.com/@soltheoneandonly'
  },
  magnus: {
    tiktok_url: 'https://www.tiktok.com/@sungam_vv'
  },
  tuni: {
    tiktok_url: 'https://www.tiktok.com/@baach40'
  },
  vin: {
    tiktok_url: 'https://www.tiktok.com/@vinaov'
  },
  laicute: {
    tiktok_url: 'https://www.tiktok.com/@laiaov'
  },
  tom: {
    tiktok_url: 'https://www.tiktok.com/@tomnemn0'
  },
  hiemaru: {
    tiktok_url: 'https://www.tiktok.com/@yueaov_ai'
  }
};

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

function resolveSocialUrl(
  row: Record<string, unknown> | undefined,
  defaults: Partial<TeamSocialFields>,
  key: keyof TeamSocialFields
): string {
  const explicit = String(row?.[key] || '').trim();
  return explicit || String(defaults[key] || '');
}

function buildSocialFields(name: string, row?: Record<string, unknown>): TeamSocialFields {
  const defaults = CREDIT_SOCIAL_DEFAULTS[normCreditKey(name)] || {};
  return {
    facebook_url: resolveSocialUrl(row, defaults, 'facebook_url'),
    facebook_hidden: Boolean(row?.facebook_hidden),
    tiktok_url: resolveSocialUrl(row, defaults, 'tiktok_url'),
    tiktok_hidden: Boolean(row?.tiktok_hidden),
    youtube_url: resolveSocialUrl(row, defaults, 'youtube_url'),
    youtube_hidden: Boolean(row?.youtube_hidden),
    soundcloud_url: resolveSocialUrl(row, defaults, 'soundcloud_url'),
    soundcloud_hidden: Boolean(row?.soundcloud_hidden),
    instagram_url: resolveSocialUrl(row, defaults, 'instagram_url'),
    instagram_hidden: Boolean(row?.instagram_hidden),
    x_url: resolveSocialUrl(row, defaults, 'x_url'),
    x_hidden: Boolean(row?.x_hidden),
    linkedin_url: resolveSocialUrl(row, defaults, 'linkedin_url'),
    linkedin_hidden: Boolean(row?.linkedin_hidden),
    pinterest_url: resolveSocialUrl(row, defaults, 'pinterest_url'),
    pinterest_hidden: Boolean(row?.pinterest_hidden),
    artstation_url: resolveSocialUrl(row, defaults, 'artstation_url'),
    artstation_hidden: Boolean(row?.artstation_hidden),
    deviantart_url: resolveSocialUrl(row, defaults, 'deviantart_url'),
    deviantart_hidden: Boolean(row?.deviantart_hidden)
  };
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
    ...buildSocialFields(name, row)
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
    ...buildSocialFields(name)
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
