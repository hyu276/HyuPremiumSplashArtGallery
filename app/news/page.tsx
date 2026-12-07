import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { siteUrl } from '@/lib/catalogue';
import { metadataForPath } from '@/lib/seo';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return metadataForPath('/news', {
    title: 'Tin tức - Hyu Premium',
    description: 'Chuyên mục Tin tức và thông báo mới từ thư viện Hyu Premium.',
    alternates: { canonical: `${siteUrl}/news` },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
    openGraph: {
      title: 'Tin tức | Hyu Premium',
      description: 'Chuyên mục Tin tức và thông báo mới từ thư viện Hyu Premium.',
      url: `${siteUrl}/news`,
      type: 'website',
      locale: 'vi_VN'
    }
  });
}

export default function News() {
  return (
    <div className="simple-page">
      <SiteHeader />
      <main className="simple-main">
        <p className="eyebrow">Hyu Premium / Tin tức</p>
        <h1>Tin tức.</h1>
        <section className="empty-board" aria-label="Trạng thái chuyên mục tin tức">
          <span className="empty-board-kicker">Chưa có tin tức</span>
          <h2 className="empty-board-title">Chuyên mục Tin tức hiện đang trống.</h2>
          <p className="empty-board-copy">
            Hiện chưa có bản tin nào được đăng tải. Các thông báo và cập nhật mới của Hyu Premium sẽ được xuất bản tại đây khi sẵn sàng.
          </p>
          <div className="empty-board-actions">
            <Link className="empty-cta-primary" href="/character">
              Khám phá thư viện →
            </Link>
            <Link className="empty-cta-secondary" href="/champions">
              Xem theo Tướng
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
