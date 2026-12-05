import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { artworkPath, getCatalogue, siteUrl, slug } from '@/lib/catalogue';
import { metadataForPath } from '@/lib/seo';

export const revalidate = 300;

function updatedMs(updatedAt?: string): number {
  if (!updatedAt) return 0;
  const parsed = Date.parse(updatedAt);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function generateMetadata(): Promise<Metadata> {
  return metadataForPath('/news', {
    title: 'Tin tức & Cập nhật Fanart Liên Quân mới nhất | HYU PREMIUM',
    description:
      'Theo dõi các tác phẩm tranh vẽ fanart, splash art và skin sáng tạo fanmade mới nhất vừa cập nhật vào thư viện HYU PREMIUM.',
    alternates: { canonical: `${siteUrl}/news` },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
    openGraph: {
      title: 'Tin tức & Cập nhật Fanart Liên Quân mới nhất | HYU PREMIUM',
      description: 'Cập nhật mới nhất về các tác phẩm splash art và skin fanmade Liên Quân tại HYU PREMIUM.',
      url: `${siteUrl}/news`,
      type: 'website',
      locale: 'vi_VN'
    }
  });
}

export default async function News() {
  const catalogue = await getCatalogue();
  const latest = [...catalogue.items]
    .sort((a, b) => updatedMs(b.updatedAt) - updatedMs(a.updatedAt))
    .slice(0, 18);
  const vnCount = catalogue.items.filter((item) => item.isVietnameseSkin).length;

  return (
    <div className="simple-page">
      <SiteHeader />
      <main className="simple-main">
        <p className="eyebrow">HYU PREMIUM / TIN TỨC &amp; CẬP NHẬT</p>
        <h1>Cập nhật thư viện.</h1>
        <p className="editorial-lead">
          Thư viện hiện lưu trữ <strong>{catalogue.items.length}</strong> tranh vẽ fanart &amp; splash art thuộc{' '}
          <strong>{catalogue.categories.length}</strong> tướng Liên Quân Mobile (gồm{' '}
          <strong>{vnCount}</strong> skin Việt Nam tự làm). Dưới đây là các tác phẩm vừa được cập nhật gần nhất.
        </p>

        <div className="editorial-grid">
          {latest.map((item) => (
            <article key={item.id} className="editorial-card">
              <div className="editorial-meta">
                <span>{item.category}</span>
                <span>Hạng {item.rank}</span>
                {item.isVietnameseSkin ? <span>Skin Việt Nam</span> : null}
              </div>
              <h2>
                <Link href={artworkPath(item)} prefetch={false}>
                  {item.category} — {item.name}
                </Link>
              </h2>
              <p className="editorial-credit">Nghệ sĩ: {item.credit}</p>
              <div className="editorial-links">
                <Link href={`/champions/${slug(item.category)}`} prefetch={false}>
                  Xem tất cả {item.category} fanart →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
