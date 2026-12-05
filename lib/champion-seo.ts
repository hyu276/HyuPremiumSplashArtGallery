import type { Metadata } from 'next';
import {
  alphaCompare,
  artworkPath,
  artworkPreview,
  artworkVariant,
  championCardImage,
  siteUrl,
  slug,
  type Artwork,
  type Catalogue
} from '@/lib/catalogue';

const GAME_ENTITY = {
  '@type': 'VideoGame',
  name: 'Liên Quân Mobile',
  alternateName: 'Arena of Valor'
} as const;

const ROBOTS_LARGE_PREVIEW: Metadata['robots'] = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    'max-image-preview': 'large',
    'max-snippet': -1,
    'max-video-preview': -1
  }
};

function stripDiacritics(value: string): string {
  return String(value ?? '')
    .replace(/Đ/g, 'D')
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function updatedMs(item: Artwork): number {
  if (!item.updatedAt) return 0;
  const parsed = Date.parse(item.updatedAt);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function sortChampionItemsByHighlight(items: Artwork[]): Artwork[] {
  return [...items].sort(
    (a, b) => b.rankOrder - a.rankOrder || updatedMs(b) - updatedMs(a) || alphaCompare(a.name, b.name)
  );
}

export function latestChampionDate(items: Artwork[]): Date {
  let latest = 0;
  for (const item of items) {
    const ms = updatedMs(item);
    if (ms > latest) latest = ms;
  }
  return latest > 0 ? new Date(latest) : new Date();
}

export function pickChampionRepresentative(
  category: string,
  items: Artwork[],
  catalogue: Catalogue
): Artwork {
  const choice = catalogue.championThumbnails[category];
  if (choice?.mode === 'artwork' && choice.artworkId) {
    const matched = items.find((item) => item.id === choice.artworkId);
    if (matched) return matched;
  }
  return sortChampionItemsByHighlight(items)[0] || items[0];
}

function uniqueStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

function localizedAlternates(path: string) {
  const url = `${siteUrl}${path}`;
  return { canonical: url, languages: { vi: url, 'x-default': url } };
}

export type ChampionSeoProfile = {
  category: string;
  slug: string;
  path: string;
  url: string;
  title: string;
  description: string;
  keywords: string[];
  representative: Artwork;
  socialImage: string;
  imageAlt: string;
  vietnameseCount: number;
};

export function buildChampionSeoProfile(
  category: string,
  items: Artwork[],
  catalogue: Catalogue
): ChampionSeoProfile {
  const champSlug = slug(category);
  const path = `/champions/${champSlug}`;
  const url = `${siteUrl}${path}`;
  const highlighted = sortChampionItemsByHighlight(items);
  const representative = pickChampionRepresentative(category, items, catalogue);
  const socialImage = artworkPreview(representative, 1600);
  const vietnameseCount = items.filter((item) => item.isVietnameseSkin).length;
  const topNames = highlighted.slice(0, 4).map((item) => item.name).join(', ');
  const vnClause = vietnameseCount > 0 ? ` (gồm ${vietnameseCount} skin Việt Nam tự làm)` : '';
  const title = `${category} Fanart - Splash Art & Skin Fanmade Liên Quân`;
  const description = `Tổng hợp ${items.length} fanart ${category}, splash art và skin fanmade Liên Quân Mobile tại HYU PREMIUM${vnClause}: ${topNames}.`;
  const asciiName = stripDiacritics(category);
  const asciiAliases =
    asciiName.toLowerCase() !== category.toLowerCase()
      ? [`${asciiName} fanart`, `fanart ${asciiName}`, `${asciiName} splash art`]
      : [];
  const vnKeywords =
    vietnameseCount > 0
      ? [`skin Việt Nam ${category}`, `skin Việt Nam tự làm ${category}`]
      : [];
  const skinKeywords = highlighted.slice(0, 6).map((item) => `${category} ${item.name}`);
  const itemTags = items.flatMap((item) => item.tags || []);

  const keywords = uniqueStrings([
    `${category} fanart`,
    `fanart ${category}`,
    `${category} fanart Liên Quân`,
    `${category} splash art`,
    `skin ${category} fanmade`,
    `${category} Arena of Valor fanart`,
    ...asciiAliases,
    'fanart Liên Quân Mobile',
    'skin fanmade Liên Quân',
    'splash art Liên Quân',
    ...vnKeywords,
    ...skinKeywords,
    ...itemTags
  ]);

  const imageAlt = `${representative.name} - ${category} fanart, splash art hạng ${representative.rank}`;

  return {
    category,
    slug: champSlug,
    path,
    url,
    title,
    description,
    keywords,
    representative,
    socialImage,
    imageAlt,
    vietnameseCount
  };
}

export function buildChampionsIndexMetadata(
  categories: string[],
  catalogue: Catalogue
): Metadata {
  const path = '/champions';
  const url = `${siteUrl}${path}`;
  const title = 'Tướng Liên Quân Fanart & Splash Art - Danh Sách Tướng';
  const description = `Khám phá bộ sưu tập fanart, splash art và skin fanmade của ${categories.length} tướng Liên Quân Mobile (Arena of Valor) tại HYU PREMIUM.`;
  const leadCategory = categories[0];
  const leadItem = leadCategory ? catalogue.items.find((item) => item.category === leadCategory) : catalogue.items[0];
  const socialImage = leadItem ? artworkPreview(leadItem, 1600) : '';

  return {
    title,
    description,
    keywords: [
      'tướng Liên Quân fanart',
      'fanart Liên Quân Mobile',
      'skin fanmade Liên Quân',
      'splash art Liên Quân',
      'Arena of Valor fanart'
    ],
    alternates: localizedAlternates(path),
    robots: ROBOTS_LARGE_PREVIEW,
    openGraph: {
      title,
      description,
      url,
      type: 'website',
      locale: 'vi_VN',
      ...(socialImage ? { images: [{ url: socialImage, alt: title }] } : {})
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(socialImage ? { images: [socialImage] } : {})
    }
  };
}

export function buildChampionDetailMetadata(
  category: string,
  items: Artwork[],
  catalogue: Catalogue
): Metadata {
  const profile = buildChampionSeoProfile(category, items, catalogue);
  const socialVariant = artworkVariant(profile.representative, 1600);

  return {
    title: profile.title,
    description: profile.description,
    keywords: profile.keywords,
    alternates: localizedAlternates(profile.path),
    robots: ROBOTS_LARGE_PREVIEW,
    openGraph: {
      title: profile.title,
      description: profile.description,
      url: profile.url,
      type: 'website',
      locale: 'vi_VN',
      ...(profile.socialImage
        ? {
            images: [
              {
                url: profile.socialImage,
                width: socialVariant?.width || undefined,
                height: socialVariant?.height || undefined,
                alt: profile.imageAlt
              }
            ]
          }
        : {})
    },
    twitter: {
      card: 'summary_large_image',
      title: profile.title,
      description: profile.description,
      ...(profile.socialImage ? { images: [{ url: profile.socialImage, alt: profile.imageAlt }] } : {})
    }
  };
}

export function buildChampionsIndexJsonLd(
  categories: string[],
  catalogue: Catalogue,
  siteName: string
) {
  const pageUrl = `${siteUrl}/champions`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${pageUrl}#collection`,
        url: pageUrl,
        name: 'Tướng Liên Quân Fanart & Splash Art - HYU PREMIUM',
        description: `Danh sách ${categories.length} tướng có fanart và splash art trong HYU PREMIUM.`,
        isPartOf: { '@type': 'WebSite', '@id': `${siteUrl}/#website`, url: `${siteUrl}/`, name: siteName },
        about: GAME_ENTITY,
        inLanguage: 'vi-VN',
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: categories.length,
          itemListElement: categories.map((category, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: `${siteUrl}/champions/${slug(category)}`,
            name: `${category} Fanart`,
            image: championCardImage(catalogue, category) || undefined
          }))
        }
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'HYU PREMIUM', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Tướng Fanart', item: pageUrl }
        ]
      }
    ]
  };
}

export function buildChampionDetailJsonLd(
  category: string,
  items: Artwork[],
  catalogue: Catalogue,
  siteName: string
) {
  const profile = buildChampionSeoProfile(category, items, catalogue);
  const crawlerImage = artworkVariant(profile.representative, 1600);
  const asciiName = stripDiacritics(category);
  const characterAbout = {
    '@type': 'Thing',
    name: category,
    alternateName: uniqueStrings([
      `${category} Fanart`,
      `${category} Liên Quân`,
      `${category} Arena of Valor`,
      asciiName !== category ? `${asciiName} Fanart` : ''
    ])
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['WebPage', 'CollectionPage'],
        '@id': `${profile.url}#webpage`,
        url: profile.url,
        name: profile.title,
        description: profile.description,
        isPartOf: { '@type': 'WebSite', '@id': `${siteUrl}/#website`, url: `${siteUrl}/`, name: siteName },
        primaryImageOfPage: { '@id': `${profile.url}#primary-image` },
        breadcrumb: { '@id': `${profile.url}#breadcrumb` },
        inLanguage: 'vi-VN',
        about: [characterAbout, GAME_ENTITY],
        keywords: profile.keywords.join(', '),
        dateModified: latestChampionDate(items).toISOString(),
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: items.length,
          itemListElement: items.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: `${siteUrl}${artworkPath(item)}`,
            name: `${category} ${item.name} Fanart`,
            item: {
              '@type': ['VisualArtwork', 'CreativeWork'],
              url: `${siteUrl}${artworkPath(item)}`,
              name: `${category} ${item.name}`,
              image: artworkPreview(item, 1600),
              artform: 'Fan art / concept skin game fanmade',
              genre: item.isVietnameseSkin
                ? ['Fan art', 'Fanmade game skin', 'Skin Việt Nam tự làm', 'Splash art']
                : ['Fan art', 'Fanmade game skin', 'Splash art'],
              ...(item.credit && item.credit !== 'Chưa có credit'
                ? { creator: { '@type': 'Person', name: item.credit } }
                : {})
            }
          }))
        }
      },
      {
        '@type': 'ImageObject',
        '@id': `${profile.url}#primary-image`,
        contentUrl: crawlerImage?.url || profile.socialImage,
        thumbnailUrl: artworkPreview(profile.representative, 640),
        name: `${category} Fanart - ${profile.representative.name}`,
        caption: `${category} ${profile.representative.name} fanart splash art Liên Quân Mobile`,
        description: profile.imageAlt,
        representativeOfPage: true,
        inLanguage: 'vi-VN',
        about: GAME_ENTITY,
        width: crawlerImage?.width || undefined,
        height: crawlerImage?.height || undefined,
        encodingFormat: crawlerImage?.mimeType || undefined
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${profile.url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'HYU PREMIUM', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Tướng Fanart', item: `${siteUrl}/champions` },
          { '@type': 'ListItem', position: 3, name: `${category} Fanart`, item: profile.url }
        ]
      }
    ]
  };
}
