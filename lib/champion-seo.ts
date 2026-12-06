import type { Metadata } from 'next';
import {
  alphaCompare,
  artworkPath,
  artworkPreview,
  artworkVariant,
  championCardImage,
  factualDescription,
  factualTags,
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

function buildNameVariants(name: string): string[] {
  return [
    `${name} fanart`,
    `fanart ${name}`,
    `${name} skin`,
    `skin ${name}`,
    `${name} skin fanmade`,
    `skin fanmade ${name}`,
    `${name} trang phục`,
    `trang phục ${name}`,
    `${name} splash art`,
    `splash art ${name}`,
    `${name} sáng tạo skin`,
    `sáng tạo skin ${name}`,
    `sáng tạo ${name}`,
    `vẽ ${name}`,
    `vẽ skin ${name}`,
    `tranh vẽ ${name}`
  ];
}

export type ChampionFaqItem = {
  question: string;
  answer: string;
};

export function buildChampionFaqItems(category: string, items: Artwork[]): ChampionFaqItem[] {
  const highlighted = sortChampionItemsByHighlight(items);
  const topNames = highlighted.slice(0, 5).map((item) => `${item.name} (${item.rank})`).join(', ');
  const credits = uniqueStrings(items.map((item) => item.credit).filter(Boolean)).slice(0, 6).join(', ');
  const vnCount = items.filter((item) => item.isVietnameseSkin).length;
  const vnAnswer = vnCount > 0 ? `, trong đó có ${vnCount} skin Việt Nam tự làm` : '';

  return [
    {
      question: `Bộ sưu tập ${category} fanart tại HYU PREMIUM có những skin nào?`,
      answer: `Trang này tổng hợp ${items.length} tranh vẽ ${category} fanart, splash art và trang phục sáng tạo fanmade trong Liên Quân Mobile${vnAnswer}. Các mẫu nổi bật gồm: ${topNames}.`
    },
    {
      question: `Các trang phục ${category} ở đây là skin sáng tạo fanmade hay ảnh vẽ?`,
      answer: `Tất cả tác phẩm ${category} trên HYU PREMIUM đều là splash art và concept sáng tạo skin fanmade do các nghệ sĩ (${credits}) vẽ và tuyển chọn theo từng hạng skin.`
    },
    {
      question: `Làm sao xem chi tiết ảnh lớn và lọc splash art ${category}?`,
      answer: `Bạn có thể chọn trực tiếp từng skin ${category} trong thanh trượt bên trên để xem ảnh chất lượng cao, mở trang chi tiết của từng tác phẩm hoặc chuyển sang bộ lọc Thư viện theo hạng skin và nghệ sĩ.`
    }
  ];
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
  faqItems: ChampionFaqItem[];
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
  const vnClause = vietnameseCount > 0 ? ` (có ${vietnameseCount} skin Việt Nam tự làm)` : '';

  const title = `${category} Fanart, Skin Fanmade & Splash Art Sáng Tạo`;
  const description = `Tổng hợp ${items.length} tranh vẽ ${category} fanart, splash art và trang phục sáng tạo skin fanmade Liên Quân Mobile${vnClause}: ${topNames}.`;

  const asciiName = stripDiacritics(category);
  const asciiVariants =
    asciiName.toLowerCase() !== category.toLowerCase()
      ? [
          `${asciiName} fanart`,
          `fanart ${asciiName}`,
          `${asciiName} skin fanmade`,
          `${asciiName} splash art`,
          `ve ${asciiName}`,
          `sang tao skin ${asciiName}`,
          `trang phuc ${asciiName}`
        ]
      : [];
  const vnKeywords =
    vietnameseCount > 0
      ? [`skin Việt Nam ${category}`, `skin Việt Nam tự làm ${category}`, `vẽ skin Việt Nam ${category}`]
      : [];
  const skinKeywords = highlighted.slice(0, 8).flatMap((item) => [
    `${category} ${item.name}`,
    `skin ${category} ${item.name}`,
    `fanart ${category} ${item.name}`
  ]);
  const itemTags = items.flatMap((item) => item.tags || []);

  const keywords = uniqueStrings([
    ...buildNameVariants(category),
    `${category} Liên Quân`,
    `${category} Arena of Valor fanart`,
    ...asciiVariants,
    'fanart Liên Quân Mobile',
    'skin fanmade Liên Quân',
    'splash art Liên Quân',
    'sáng tạo skin Liên Quân',
    'vẽ skin Liên Quân',
    ...vnKeywords,
    ...skinKeywords,
    ...itemTags
  ]);

  const imageAlt = `${representative.name} - Tranh vẽ ${category} fanart, splash art skin fanmade hạng ${representative.rank}`;
  const faqItems = buildChampionFaqItems(category, items);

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
    vietnameseCount,
    faqItems
  };
}

export function buildChampionsIndexMetadata(
  categories: string[],
  catalogue: Catalogue
): Metadata {
  const path = '/champions';
  const url = `${siteUrl}${path}`;
  const title = 'Tướng Liên Quân Fanart, Skin Fanmade & Splash Art Sáng Tạo';
  const description = `Khám phá bộ sưu tập tranh vẽ fanart, splash art và trang phục sáng tạo skin fanmade của ${categories.length} tướng Liên Quân Mobile (Arena of Valor) tại HYU PREMIUM.`;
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
      'trang phục Liên Quân fanmade',
      'splash art Liên Quân',
      'sáng tạo skin Liên Quân',
      'vẽ skin Liên Quân',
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
        name: 'Tướng Liên Quân Fanart, Skin Fanmade & Splash Art - HYU PREMIUM',
        description: `Danh sách ${categories.length} tướng có tranh vẽ fanart, skin sáng tạo và splash art trong HYU PREMIUM.`,
        isPartOf: { '@type': 'WebSite', '@id': `${siteUrl}/#website`, url: `${siteUrl}/homepage`, name: siteName },
        about: GAME_ENTITY,
        inLanguage: 'vi-VN',
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: categories.length,
          itemListElement: categories.map((category, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: `${siteUrl}/champions/${slug(category)}`,
            name: `${category} Fanart & Skin Sáng Tạo`,
            image: championCardImage(catalogue, category) || undefined
          }))
        }
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'HYU PREMIUM', item: `${siteUrl}/homepage` },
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
      `${category} Skin Fanmade`,
      `${category} Splash Art`,
      `${category} Sáng Tạo Skin`,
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
        isPartOf: { '@type': 'WebSite', '@id': `${siteUrl}/#website`, url: `${siteUrl}/homepage`, name: siteName },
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
              description: factualDescription(item),
              keywords: factualTags(item).join(', '),
              image: {
                '@type': 'ImageObject',
                contentUrl: artworkPreview(item, 1600),
                thumbnailUrl: artworkPreview(item, 640),
                name: `${category} ${item.name} Fanart`,
                caption: `Tranh vẽ ${category} ${item.name} fanart, splash art skin fanmade hạng ${item.rank}`,
                description: `${item.name} - Tranh vẽ ${category} fanart, splash art skin fanmade hạng ${item.rank}`,
                ...(item.credit && item.credit !== 'Chưa có credit' ? { creditText: item.credit } : {})
              },
              artform: 'Fan art / sáng tạo skin game fanmade',
              artMedium: 'Minh họa kỹ thuật số',
              genre: item.isVietnameseSkin
                ? ['Fan art', 'Skin Việt Nam tự làm', 'Sáng tạo skin fanmade', 'Splash art']
                : ['Fan art', 'Sáng tạo skin fanmade', 'Splash art'],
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
        caption: `Tranh vẽ ${category} ${profile.representative.name} fanart splash art sáng tạo Liên Quân Mobile`,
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
          { '@type': 'ListItem', position: 1, name: 'HYU PREMIUM', item: `${siteUrl}/homepage` },
          { '@type': 'ListItem', position: 2, name: 'Tướng Fanart', item: `${siteUrl}/champions` },
          { '@type': 'ListItem', position: 3, name: `${category} Fanart`, item: profile.url }
        ]
      },
      {
        '@type': 'FAQPage',
        '@id': `${profile.url}#faq`,
        mainEntity: profile.faqItems.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer
          }
        }))
      }
    ]
  };
}
