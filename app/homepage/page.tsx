import type { Metadata } from 'next';
import CatalogueFreshnessGuard from '@/components/CatalogueFreshnessGuard';
import HomepageClient from '@/components/HomepageClient';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { artworkPreview, getCatalogue, siteUrl, slug } from '@/lib/catalogue';
import { buildHomePageData } from '@/lib/home-data';
import { getSeoGlobalSettings, metadataForPath } from '@/lib/seo';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const catalogue = await getCatalogue();
  const homeData = buildHomePageData(catalogue);
  const lead = homeData.featuredArtworks[0] || catalogue.items[0];
  const socialImage = lead ? artworkPreview(lead, 1600) : '';
  const title = 'Hyu Premium - Thư viện Fanart, Skin Fanmade & Splash Art Liên Quân';
  const description = `Khám phá ${homeData.stats.totalArtworks} tranh vẽ fanart, splash art và skin sáng tạo fanmade của ${homeData.stats.totalChampions} tướng Liên Quân Mobile, gồm ${homeData.stats.totalVietnamese} skin Việt Nam tự làm tại Hyu Premium.`;

  return metadataForPath('/homepage', {
    title: { absolute: title },
    description,
    keywords: [
      'fanart Liên Quân',
      'skin fanmade Liên Quân',
      'splash art Liên Quân',
      'sáng tạo skin Liên Quân',
      'vẽ skin Liên Quân',
      'skin Việt Nam Liên Quân',
      'trang phục Liên Quân fanmade',
      'Arena of Valor fanart',
      'Hyu Premium'
    ],
    alternates: {
      canonical: `${siteUrl}/homepage`,
      languages: { vi: `${siteUrl}/homepage`, 'x-default': `${siteUrl}/homepage` }
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1
      }
    },
    openGraph: {
      title,
      description,
      url: `${siteUrl}/homepage`,
      type: 'website',
      locale: 'vi_VN',
      ...(socialImage
        ? { images: [{ url: socialImage, alt: `${lead.category} ${lead.name} - Fanart Liên Quân Hyu Premium` }] }
        : {})
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(socialImage ? { images: [socialImage] } : {})
    }
  });
}

export default async function HomepageRoute() {
  const [catalogue, globalSeo] = await Promise.all([getCatalogue(), getSeoGlobalSettings()]);
  const homeData = buildHomePageData(catalogue);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${siteUrl}/homepage#collection`,
        url: `${siteUrl}/homepage`,
        name: 'Hyu Premium - Thư viện Fanart, Skin Fanmade & Splash Art Liên Quân',
        description: `Thư viện ${homeData.stats.totalArtworks} tác phẩm fanart và splash art của ${homeData.stats.totalChampions} tướng Liên Quân Mobile.`,
        isPartOf: { '@type': 'WebSite', '@id': `${siteUrl}/#website`, url: `${siteUrl}/`, name: globalSeo.site_name },
        inLanguage: 'vi-VN',
        about: { '@type': 'VideoGame', name: 'Liên Quân Mobile', alternateName: 'Arena of Valor' },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: homeData.topChampions.length,
          itemListElement: homeData.topChampions.map((champ, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: `${siteUrl}/champions/${slug(champ.name)}`,
            name: `${champ.name} Fanart (${champ.count} skin)`,
            image: champ.image
          }))
        }
      }
    ]
  };

  return (
    <>
      <SiteHeader />
      <CatalogueFreshnessGuard revision={catalogue.revision} />
      <main>
        <HomepageClient data={homeData} />
      </main>
      <SiteFooter />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
    </>
  );
}
