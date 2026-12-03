import {
  alphaCompare,
  artworkPreview,
  artworkTaxonomyGroups,
  championCardImage,
  type Artwork,
  type Catalogue
} from '@/lib/catalogue';
import { clampCrop, clampZoom } from '@/lib/credit-covers-shared';

export type HomeStats = {
  totalArtworks: number;
  totalChampions: number;
  totalCredits: number;
  totalVietnamese: number;
  topRankLabel: string;
  totalTopRank: number;
  totalUniverses: number;
};

export type UniverseSummary = {
  name: string;
  count: number;
  coverUrl: string;
  representativeName: string;
  representativeChampion: string;
};

export type ChampionSummary = {
  name: string;
  count: number;
  image: string;
};

export type ArtistSummary = {
  credit: string;
  count: number;
  topRankCount: number;
  coverUrl: string;
  coverArtworkId: string;
  cropX: number;
  cropY: number;
  zoom: number;
  featuredWorkName: string;
  featuredWorkCategory: string;
};

export type HomePageData = {
  revision: string;
  stats: HomeStats;
  featuredArtworks: Artwork[];
  weeklyLatest: Artwork[];
  weeklyTopRank: Artwork[];
  universes: UniverseSummary[];
  topChampions: ChampionSummary[];
  allChampions: ChampionSummary[];
  artists: ArtistSummary[];
};

function updatedMs(item: Artwork): number {
  if (!item.updatedAt) return 0;
  const parsed = Date.parse(item.updatedAt);
  return Number.isFinite(parsed) ? parsed : 0;
}

function pickFeaturedSpotlight(items: Artwork[]): Artwork[] {
  const byRankThenDate = [...items].sort(
    (a, b) => b.rankOrder - a.rankOrder || updatedMs(b) - updatedMs(a) || alphaCompare(a.name, b.name)
  );
  const topTierPool = byRankThenDate.filter((item) => item.rankOrder >= 7);
  const fallbackPool = byRankThenDate.filter((item) => item.rankOrder >= 6);
  const pool = topTierPool.length >= 5 ? topTierPool : fallbackPool.length ? fallbackPool : byRankThenDate;

  const picked: Artwork[] = [];
  const usedChampions = new Set<string>();

  for (const item of pool) {
    if (picked.length >= 5) break;
    if (!usedChampions.has(item.category)) {
      usedChampions.add(item.category);
      picked.push(item);
    }
  }
  for (const item of pool) {
    if (picked.length >= 5) break;
    if (!picked.some((existing) => existing.id === item.id)) {
      picked.push(item);
    }
  }
  return picked;
}

export function buildHomePageData(catalogue: Catalogue): HomePageData {
  const items = catalogue.items;
  const byId = new Map(items.map((item) => [item.id, item]));
  const creditCovers = catalogue.creditCovers || {};

  const byNewest = [...items].sort((a, b) => updatedMs(b) - updatedMs(a) || b.rankOrder - a.rankOrder);
  const byRankThenDate = [...items].sort(
    (a, b) => b.rankOrder - a.rankOrder || updatedMs(b) - updatedMs(a) || alphaCompare(a.name, b.name)
  );

  const highestOrder = items.reduce((max, item) => Math.max(max, item.rankOrder), 0);
  const topRankItem = items.find((item) => item.rankOrder === highestOrder);
  const topRankLabel = topRankItem?.rank || 'SSS+ Tối thượng';
  const totalTopRank = items.filter((item) => item.rank === topRankLabel).length;

  const featuredArtworks = pickFeaturedSpotlight(items);
  const featuredIds = new Set(featuredArtworks.map((item) => item.id));
  const leadArtworkId = featuredArtworks[0]?.id;

  const weeklyLatest = byNewest.slice(0, 15);
  const topRankPool = byRankThenDate.filter((item) => item.rankOrder >= 6);
  const weeklyTopRank = [
    ...topRankPool.filter((item) => item.id !== leadArtworkId),
    ...topRankPool.filter((item) => item.id === leadArtworkId)
  ].slice(0, 15);

  const universeGroupsRaw = artworkTaxonomyGroups(
    items,
    'universes',
    catalogue.taxonomyRepresentatives.universes
  ).sort((a, b) => b.items.length - a.items.length || alphaCompare(a.name, b.name));

  const universes: UniverseSummary[] = universeGroupsRaw.map((group) => {
    const rep =
      group.representative.id !== leadArtworkId
        ? group.representative
        : group.items.find((item) => item.id !== leadArtworkId) || group.representative;
    return {
      name: group.name,
      count: group.items.length,
      coverUrl: artworkPreview(rep, 960),
      representativeName: rep.name,
      representativeChampion: rep.category
    };
  });

  const champCounts = new Map<string, number>();
  for (const item of items) {
    champCounts.set(item.category, (champCounts.get(item.category) || 0) + 1);
  }
  const allChampions: ChampionSummary[] = catalogue.categories
    .map((name) => ({
      name,
      count: champCounts.get(name) || 0,
      image: championCardImage(catalogue, name)
    }))
    .filter((champ) => champ.count > 0);

  const topChampions = [...allChampions]
    .sort((a, b) => b.count - a.count || alphaCompare(a.name, b.name))
    .slice(0, 16);

  const byArtist = new Map<string, Artwork[]>();
  for (const item of items) {
    const group = byArtist.get(item.credit);
    if (group) group.push(item);
    else byArtist.set(item.credit, [item]);
  }
  const artists: ArtistSummary[] = [...byArtist.entries()]
    .map(([credit, group]) => {
      const sorted = [...group].sort((a, b) => b.rankOrder - a.rankOrder || updatedMs(b) - updatedMs(a));
      const defaultSignature = sorted.find((item) => !featuredIds.has(item.id)) || sorted[0];
      const override = creditCovers[credit];
      const signature =
        (override?.artworkId
          ? group.find((item) => item.id === override.artworkId) || byId.get(override.artworkId)
          : undefined) || defaultSignature;
      return {
        credit,
        count: group.length,
        topRankCount: group.filter((item) => item.rankOrder >= 5).length,
        coverUrl: artworkPreview(signature, 960),
        coverArtworkId: signature.id,
        cropX: clampCrop(override?.cropX, 50),
        cropY: clampCrop(override?.cropY, 50),
        zoom: clampZoom(override?.zoom, 1),
        featuredWorkName: signature.name,
        featuredWorkCategory: signature.category
      };
    })
    .sort((a, b) => b.count - a.count || alphaCompare(a.credit, b.credit));

  const stats: HomeStats = {
    totalArtworks: items.length,
    totalChampions: allChampions.length,
    totalCredits: artists.length,
    totalVietnamese: items.filter((item) => item.isVietnameseSkin).length,
    topRankLabel,
    totalTopRank,
    totalUniverses: universes.length
  };

  return {
    revision: catalogue.revision,
    stats,
    featuredArtworks,
    weeklyLatest,
    weeklyTopRank,
    universes,
    topChampions,
    allChampions,
    artists
  };
}
