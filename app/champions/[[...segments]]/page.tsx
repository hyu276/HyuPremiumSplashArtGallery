import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import CatalogueFreshnessGuard from '@/components/CatalogueFreshnessGuard';
import ChampionSkinsClient from '@/components/ChampionSkinsClient';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { championCardImage, getCatalogue, siteUrl, slug, type Artwork, type Catalogue } from '@/lib/catalogue';
import {
  buildChampionDetailJsonLd,
  buildChampionDetailMetadata,
  buildChampionFaqItems,
  buildChampionsIndexJsonLd,
  buildChampionsIndexMetadata,
  pickChampionRepresentative,
  sortChampionItemsByHighlight
} from '@/lib/champion-seo';
import { applySeoOverride, getSeoGlobalSettings, getSeoOverride } from '@/lib/seo';
import '../champions.css';
import '../champions-sort.css';

export const revalidate = 300;

type SortMode = 'az' | 'skins';
type SearchParams = { sort?: string | string[] };
type PageProps = {
  params: Promise<{ segments?: string[] }>;
  searchParams?: Promise<SearchParams>;
};

function alpha(a: string, b: string) {
  return a.localeCompare(b, 'vi', { sensitivity: 'base', numeric: true });
}

function readSortMode(value: string | string[] | undefined): SortMode {
  const resolved = Array.isArray(value) ? value[0] : value;
  return resolved === 'skins' ? 'skins' : 'az';
}

function safeSlugFromSegment(segment: string): string {
  try {
    return slug(decodeURIComponent(segment));
  } catch {
    return slug(segment);
  }
}

function activeChampionData(catalogue: Catalogue) {
  const skinCounts = new Map<string, number>();
  for (const item of catalogue.items) {
    skinCounts.set(item.category, (skinCounts.get(item.category) || 0) + 1);
  }
  const categories = catalogue.categories.filter((category) => (skinCounts.get(category) || 0) > 0);
  return { skinCounts, categories };
}

function orderChampionItems(category: string, items: Artwork[], catalogue: Catalogue): Artwork[] {
  const highlighted = sortChampionItemsByHighlight(items);
  const representative = pickChampionRepresentative(category, items, catalogue);
  return [representative, ...highlighted.filter((item) => item.id !== representative.id)];
}

function buildChampionSummaryText(category: string, items: Artwork[]): string {
  const vnCount = items.filter((item) => item.isVietnameseSkin).length;
  const credits = [...new Set(items.map((item) => item.credit).filter(Boolean))].slice(0, 5).join(', ');
  const vnText = vnCount > 0 ? `, bao gồm ${vnCount} skin Việt Nam tự làm` : '';
  return `Bộ sưu tập ${items.length} tác phẩm vẽ ${category} fanart, splash art và trang phục sáng tạo skin fanmade Liên Quân Mobile tại Hyu Premium${vnText}. Nghệ sĩ thực hiện: ${credits}.`;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { segments = [] } = await params;
  if (segments.length > 1) return {};

  const catalogue = await getCatalogue();
  const { categories } = activeChampionData(catalogue);

  if (!segments[0]) {
    const [global, override] = await Promise.all([
      getSeoGlobalSettings(),
      getSeoOverride('/champions')
    ]);
    return applySeoOverride(buildChampionsIndexMetadata(categories, catalogue), override, global);
  }

  const requestedSlug = safeSlugFromSegment(segments[0]);
  const category = categories.find((value) => slug(value) === requestedSlug);
  if (!category) return {};

  const items = orderChampionItems(
    category,
    catalogue.items.filter((item) => item.category === category),
    catalogue
  );
  const canonicalPath = `/champions/${slug(category)}`;
  const [global, override] = await Promise.all([
    getSeoGlobalSettings(),
    getSeoOverride(canonicalPath)
  ]);
  return applySeoOverride(buildChampionDetailMetadata(category, items, catalogue), override, global);
}

export default async function ChampionsPage({ params, searchParams }: PageProps) {
  const { segments = [] } = await params;
  if (segments.length > 1) notFound();

  const catalogue = await getCatalogue();
  const { skinCounts, categories } = activeChampionData(catalogue);

  if (segments[0]) {
    const requestedSlug = safeSlugFromSegment(segments[0]);
    const requestedCategory = categories.find((category) => slug(category) === requestedSlug);
    if (!requestedCategory) notFound();

    const canonicalSlug = slug(requestedCategory);
    if (segments[0] !== canonicalSlug) {
      permanentRedirect(`/champions/${canonicalSlug}`);
    }

    const items = orderChampionItems(
      requestedCategory,
      catalogue.items.filter((item) => item.category === requestedCategory),
      catalogue
    );
    const canonicalPath = `/champions/${canonicalSlug}`;
    const canonicalUrl = `${siteUrl}${canonicalPath}`;
    const [global, override] = await Promise.all([
      getSeoGlobalSettings(),
      getSeoOverride(canonicalPath)
    ]);
    const jsonLd = buildChampionDetailJsonLd(requestedCategory, items, catalogue, global.site_name);
    const customSchema =
      override?.schema_json && Object.keys(override.schema_json).length ? override.schema_json : null;

    return (
      <>
        <SiteHeader />
        <CatalogueFreshnessGuard revision={catalogue.revision} />
        <main className="champions-page champions-detail-page">
          <ChampionSkinsClient
            category={requestedCategory}
            canonicalUrl={canonicalUrl}
            items={items}
            summaryText={buildChampionSummaryText(requestedCategory, items)}
            faqItems={buildChampionFaqItems(requestedCategory, items)}
          />
        </main>
        <SiteFooter />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
        {customSchema ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(customSchema).replace(/</g, '\\u003c') }}
          />
        ) : null}
      </>
    );
  }

  const query = await searchParams;
  const sortMode = readSortMode(query?.sort);
  const sortedCategories = [...categories].sort((a, b) => {
    if (sortMode === 'skins') {
      const countDifference = (skinCounts.get(b) || 0) - (skinCounts.get(a) || 0);
      if (countDifference !== 0) return countDifference;
    }
    return alpha(a, b);
  });

  const [global, override] = await Promise.all([
    getSeoGlobalSettings(),
    getSeoOverride('/champions')
  ]);
  const indexJsonLd = buildChampionsIndexJsonLd(sortedCategories, catalogue, global.site_name);
  const customSchema =
    override?.schema_json && Object.keys(override.schema_json).length ? override.schema_json : null;

  return (
    <>
      <SiteHeader />
      <CatalogueFreshnessGuard revision={catalogue.revision} />
      <main className="champions-page champions-index-page">
        <section className="champions-index" aria-labelledby="champions-heading">
          <p className="champions-kicker">Liên Quân Mobile · Fanart &amp; Skin Sáng Tạo</p>
          <h1 id="champions-heading">Tướng Fanart</h1>
          <p className="champions-copy">
            Chọn một nhân vật để xem toàn bộ tranh vẽ fanart, splash art và trang phục sáng tạo skin fanmade hiện có trong thư viện Hyu Premium.
          </p>
          <nav className="champions-sortbar" aria-label="Sắp xếp danh sách tướng">
            <span className="champions-sort-label">Sắp xếp</span>
            <Link
              className={`champions-sort-option${sortMode === 'az' ? ' is-active' : ''}`}
              href="/champions?sort=az"
              prefetch={false}
              aria-current={sortMode === 'az' ? 'page' : undefined}
            >
              A → Z
            </Link>
            <Link
              className={`champions-sort-option${sortMode === 'skins' ? ' is-active' : ''}`}
              href="/champions?sort=skins"
              prefetch={false}
              aria-current={sortMode === 'skins' ? 'page' : undefined}
            >
              Nhiều trang phục nhất
            </Link>
          </nav>
          <div className="champions-grid">
            {sortedCategories.map((category, index) => {
              const itemCount = skinCounts.get(category) || 0;
              const cardImage = championCardImage(catalogue, category);
              if (!cardImage) return null;
              return (
                <Link
                  key={category}
                  className="champion-card"
                  href={`/champions/${slug(category)}`}
                  prefetch={false}
                >
                  <span className="champion-card-media">
                    <img
                      src={cardImage}
                      alt={`Tranh vẽ ${category} fanart - ${itemCount} splash art & skin fanmade`}
                      loading={index < 4 ? 'eager' : 'lazy'}
                      decoding="async"
                      fetchPriority={index === 0 ? 'high' : 'low'}
                    />
                  </span>
                  <strong>{category}</strong>
                  <span>{itemCount} fanart · trang phục</span>
                </Link>
              );
            })}
          </div>
        </section>
      </main>
      <SiteFooter />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(indexJsonLd).replace(/</g, '\\u003c') }}
      />
      {customSchema ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(customSchema).replace(/</g, '\\u003c') }}
        />
      ) : null}
    </>
  );
}
