import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { artworkPath, getCatalogue, siteUrl, slug } from '@/lib/catalogue';
import { metadataForPath } from '@/lib/seo';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return metadataForPath('/blog', {
    title: 'Bài viết & Tuyển tập Skin Fanmade, Fanart Liên Quân | HYU PREMIUM',
    description:
      'Khám phá các tuyển tập nổi bật về tranh vẽ fanart, skin Việt Nam tự làm, hạng SSS+ Tối thượng và sáng tạo trang phục Liên Quân Mobile tại HYU PREMIUM.',
    alternates: { canonical: `${siteUrl}/blog` },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
    openGraph: {
      title: 'Bài viết & Tuyển tập Skin Fanmade Liên Quân | HYU PREMIUM',
      description: 'Tuyển tập skin Việt Nam tự làm, splash art hạng cao và sáng tạo trang phục tại HYU PREMIUM.',
      url: `${siteUrl}/blog`,
      type: 'website',
      locale: 'vi_VN'
    }
  });
}

export default async function Blog() {
  const catalogue = await getCatalogue();
  const vnItems = catalogue.items.filter((item) => item.isVietnameseSkin).slice(0, 12);
  const topRankItems = catalogue.items.filter((item) => item.rankOrder >= 6).slice(0, 12);
  const champCounts = new Map<string, number>();
  for (const item of catalogue.items) {
    champCounts.set(item.category, (champCounts.get(item.category) || 0) + 1);
  }
  const topChampions = [...champCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'vi'))
    .slice(0, 16);

  return (
    <div className="simple-page">
      <SiteHeader />
      <main className="simple-main">
        <p className="eyebrow">HYU PREMIUM / CHUYÊN ĐỀ &amp; TUYỂN TẬP</p>
        <h1>Tuyển tập sáng tạo.</h1>
        <p className="editorial-lead">
          Tổng hợp theo chủ đề các dự án vẽ fanart, splash art và trang phục sáng tạo skin fanmade tiêu biểu trong thư viện HYU PREMIUM.
        </p>

        <section className="editorial-section" aria-labelledby="blog-champions">
          <h2 id="blog-champions">Tướng có nhiều fanart &amp; skin sáng tạo nhất</h2>
          <div className="editorial-pill-list">
            {topChampions.map(([category, count]) => (
              <Link
                key={category}
                className="editorial-pill"
                href={`/champions/${slug(category)}`}
                prefetch={false}
              >
                {category} Fanart ({count})
              </Link>
            ))}
          </div>
        </section>

        <section className="editorial-section" aria-labelledby="blog-vn">
          <h2 id="blog-vn">Tuyển tập Skin Việt Nam tự làm ({catalogue.items.filter((x) => x.isVietnameseSkin).length} tác phẩm)</h2>
          <div className="editorial-grid">
            {vnItems.map((item) => (
              <article key={item.id} className="editorial-card">
                <div className="editorial-meta">
                  <span>{item.category}</span>
                  <span>Hạng {item.rank}</span>
                </div>
                <h3>
                  <Link href={artworkPath(item)} prefetch={false}>
                    {item.category} — {item.name}
                  </Link>
                </h3>
                <p className="editorial-credit">Nghệ sĩ: {item.credit}</p>
                <div className="editorial-links">
                  <Link href={`/champions/${slug(item.category)}`} prefetch={false}>
                    Bộ sưu tập {item.category} →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="editorial-section" aria-labelledby="blog-top-rank">
          <h2 id="blog-top-rank">Tác phẩm hạng SSS+ &amp; Tối thượng tiêu biểu</h2>
          <div className="editorial-grid">
            {topRankItems.map((item) => (
              <article key={item.id} className="editorial-card">
                <div className="editorial-meta">
                  <span>{item.category}</span>
                  <span>Hạng {item.rank}</span>
                </div>
                <h3>
                  <Link href={artworkPath(item)} prefetch={false}>
                    {item.category} — {item.name}
                  </Link>
                </h3>
                <p className="editorial-credit">Nghệ sĩ: {item.credit}</p>
                <div className="editorial-links">
                  <Link href={`/champions/${slug(item.category)}`} prefetch={false}>
                    Xem {item.category} fanart →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
