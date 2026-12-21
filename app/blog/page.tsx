import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { BLOG_POSTS } from '@/lib/blog';
import { siteUrl } from '@/lib/catalogue';
import { metadataForPath } from '@/lib/seo';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return metadataForPath('/blog', {
    title: 'Bài viết - Hyu Premium',
    description: 'Chuyên mục Bài viết, chính sách hoạt động và chia sẻ sáng tạo từ Hyu Premium.',
    alternates: { canonical: `${siteUrl}/blog` },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
    openGraph: {
      title: 'Bài viết | Hyu Premium',
      description: 'Chuyên mục Bài viết, chính sách hoạt động và chia sẻ sáng tạo từ Hyu Premium.',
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
        <p className="editorial-lead">
          Tổng hợp các bài viết chuyên đề, thông tin vận hành, chính sách và quyền riêng tư của thư viện Hyu Premium.
        </p>

        {BLOG_POSTS.length > 0 ? (
          <section className="editorial-section" aria-label="Danh sách bài viết">
            <div className="editorial-grid">
              {BLOG_POSTS.map((post) => (
                <article key={post.slug} className="editorial-card">
                  <div className="editorial-meta">
                    <span>{post.category}</span>
                    <span>•</span>
                    <time dateTime={post.updatedAt}>{post.updatedAt}</time>
                    <span>•</span>
                    <span>{post.readingTime}</span>
                  </div>
                  <h2>
                    <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                  </h2>
                  <p className="editorial-credit">{post.summary}</p>
                  <div className="editorial-links">
                    <Link href={`/blog/${post.slug}`}>Đọc bài viết →</Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : (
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
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
