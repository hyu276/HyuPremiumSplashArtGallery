import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { siteUrl } from '@/lib/catalogue';
import { metadataForPath } from '@/lib/seo';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return metadataForPath('/blog', {
    title: 'Bài viết - Hyu Premium',
    description: 'Chuyên mục Bài viết và chia sẻ sáng tạo từ cộng đồng Hyu Premium.',
    alternates: { canonical: `${siteUrl}/blog` },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
    openGraph: {
      title: 'Bài viết | Hyu Premium',
      description: 'Chuyên mục Bài viết và chia sẻ sáng tạo từ cộng đồng Hyu Premium.',
      url: `${siteUrl}/blog`,
      type: 'website',
      locale: 'vi_VN'
    }
  });
}

export default function Blog() {
  return (
    <div className="simple-page">
      <SiteHeader />
      <main className="simple-main">
        <p className="eyebrow">Hyu Premium / Bài viết</p>
        <h1>Bài viết.</h1>
        <section className="empty-board" aria-label="Trạng thái chuyên mục bài viết">
          <span className="empty-board-kicker">Chưa có bài viết</span>
          <h2 className="empty-board-title">Chuyên mục Bài viết hiện đang trống.</h2>
          <p className="empty-board-copy">
            Hiện chưa có bài viết nào được xuất bản. Những bài chia sẻ chuyên đề và hậu trường sáng tạo sẽ được đăng tại đây trong thời gian tới.
          </p>
          <div className="empty-board-actions">
            <Link className="empty-cta-primary" href="/character">
              Mở thư viện tác phẩm →
            </Link>
            <Link className="empty-cta-secondary" href="/about">
              Gặp gỡ đội ngũ
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
