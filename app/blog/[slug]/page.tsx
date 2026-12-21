import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { BLOG_POSTS, getBlogPostBySlug } from '@/lib/blog';
import { siteUrl } from '@/lib/catalogue';
import { metadataForPath } from '@/lib/seo';

export const revalidate = 300;

type BlogArticlePageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: BlogArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);
  if (!post) {
    return { title: 'Không tìm thấy bài viết - Hyu Premium' };
  }

  const path = `/blog/${post.slug}`;
  return metadataForPath(path, {
    title: `${post.title} - Hyu Premium`,
    description: post.summary,
    alternates: { canonical: `${siteUrl}${path}` },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
    openGraph: {
      title: `${post.title} | Hyu Premium`,
      description: post.summary,
      url: `${siteUrl}${path}`,
      type: 'article',
      locale: 'vi_VN'
    }
  });
}

export default async function BlogArticlePage({ params }: BlogArticlePageProps) {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);
  if (!post) {
    notFound();
  }

  return (
    <div className="simple-page">
      <SiteHeader />
      <main className="simple-main">
        <p className="eyebrow">
          <Link href="/blog">Hyu Premium / Bài viết</Link> / {post.category}
        </p>
        <h1>{post.title}</h1>
        <div className="editorial-meta" style={{ marginTop: '14px' }}>
          <span>Tác giả: {post.author}</span>
          <span>•</span>
          <span>Cập nhật: <time dateTime={post.updatedAt}>{post.updatedAt}</time></span>
          <span>•</span>
          <span>{post.readingTime}</span>
        </div>
        <p className="editorial-lead">{post.summary}</p>

        <nav className="editorial-section" aria-label="Mục lục bài viết">
          <h2>Mục lục nhanh</h2>
          <div className="editorial-pill-list">
            {post.sections.map((section) => (
              <a key={section.id} className="editorial-pill" href={`#${section.id}`}>
                {section.heading}
              </a>
            ))}
          </div>
        </nav>

        <article>
          {post.sections.map((section) => (
            <section key={section.id} id={section.id} className="editorial-section">
              <h2>{section.heading}</h2>
              {section.paragraphs.map((paragraph, index) => (
                <p key={index} style={{ marginTop: index === 0 ? 0 : '12px' }}>
                  {paragraph}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 ? (
                <ul
                  style={{
                    margin: '14px 0 0',
                    paddingLeft: '1.25rem',
                    maxWidth: '720px',
                    color: '#c7cbc5',
                    fontSize: '1rem',
                    lineHeight: 1.65,
                    display: 'grid',
                    gap: '10px'
                  }}
                >
                  {section.bullets.map((bullet, index) => (
                    <li key={index}>{bullet}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </article>

        <div className="empty-board-actions" style={{ justifyContent: 'flex-start', marginTop: '48px' }}>
          <Link className="empty-cta-secondary" href="/blog">
            ← Quay lại danh sách bài viết
          </Link>
          <Link className="empty-cta-primary" href="/character">
            Khám phá thư viện tác phẩm →
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
