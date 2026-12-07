import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { getTeamMembers, safeSocialUrl, type TeamMember } from '@/lib/team';
import { metadataForPath } from '@/lib/seo';
import './about.css';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return metadataForPath('/about', {
    title: 'Đội ngũ Hyu Premium - Những người đứng sau thư viện',
    description:
      'Gặp gỡ đội ngũ nghệ sĩ và toàn bộ các tác giả đứng sau Hyu Premium — những người sáng tạo, tuyển chọn và đóng góp tranh vẽ splash art Liên Quân Mobile.',
    alternates: { canonical: 'https://hyupremium.vercel.app/about' }
  });
}

const SOCIALS = [
  ['facebook', 'Facebook'],
  ['tiktok', 'TikTok'],
  ['instagram', 'Instagram'],
  ['x', 'X'],
  ['linkedin', 'LinkedIn'],
  ['pinterest', 'Pinterest'],
  ['artstation', 'ArtStation'],
  ['deviantart', 'DeviantArt']
] as const;

type SocialKey = (typeof SOCIALS)[number][0];
type VisibleSocial = { key: SocialKey; label: string; url: string };

function getVisibleSocials(member: TeamMember): VisibleSocial[] {
  const result: VisibleSocial[] = [];
  for (const [key, label] of SOCIALS) {
    const hidden = Boolean(member[`${key}_hidden` as keyof TeamMember]);
    const url = safeSocialUrl(String(member[`${key}_url` as keyof TeamMember] || ''));
    if (!hidden && url) result.push({ key, label, url });
  }
  return result;
}

function initialsForName(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${Array.from(parts[0])[0] || ''}${Array.from(parts[parts.length - 1])[0] || ''}`.toLocaleUpperCase('vi');
  }
  const chars = Array.from(parts[0] || '');
  return chars.slice(0, 2).join('').toLocaleUpperCase('vi') || '?';
}

function SocialIcon({ social }: { social: SocialKey }) {
  const props = {
    width: 15,
    height: 15,
    viewBox: '0 0 24 24',
    fill: 'currentColor',
    'aria-hidden': true as const
  };

  if (social === 'facebook') {
    return (
      <svg {...props}>
        <path d="M13.5 22v-8.5h2.85l.43-3.33H13.5V8.04c0-.97.27-1.62 1.66-1.62h1.77V3.45a23.4 23.4 0 0 0-2.58-.14c-2.55 0-4.3 1.56-4.3 4.42v2.44H7.17v3.33h2.88V22h3.45Z" />
      </svg>
    );
  }
  if (social === 'tiktok') {
    return (
      <svg {...props}>
        <path d="M19.59 6.69a4.8 4.8 0 0 1-3.77-4.25V2h-3.45v13.67a2.9 2.9 0 1 1-2-2.76V9.4a6.33 6.33 0 1 0 5.45 6.27V8.69a8.2 8.2 0 0 0 4.77 1.53V6.79c-.34 0-.67-.04-1-.1Z" />
      </svg>
    );
  }
  if (social === 'instagram') {
    return (
      <svg {...props} fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (social === 'x') {
    return (
      <svg {...props}>
        <path d="M18.24 2.25h3.31l-7.23 8.26 8.51 11.24h-6.66l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
      </svg>
    );
  }
  if (social === 'pinterest') {
    return (
      <svg {...props}>
        <path d="M12 1a11 11 0 0 0-3.97 21.26c-.04-.88-.01-1.99.22-2.94l1.41-5.98s-.35-.7-.35-1.73c0-1.62.94-2.83 2.11-2.83 1 0 1.48.75 1.48 1.65 0 1-.64 2.5-.97 3.89-.28 1.16.58 2.11 1.73 2.11 2.08 0 3.68-2.19 3.68-5.35 0-2.8-2.01-4.75-4.89-4.75-3.33 0-5.28 2.49-5.28 5.08 0 1 .39 2.08.87 2.67.1.12.11.22.08.34l-.32 1.33c-.05.21-.17.26-.39.16-1.47-.69-2.39-2.83-2.39-4.54 0-3.71 2.7-7.11 7.76-7.11 4.08 0 7.24 2.91 7.24 6.79 0 4.05-2.55 7.3-6.09 7.3-1.19 0-2.31-.62-2.69-1.35l-.73 2.79c-.27 1.02-.99 2.29-1.46 3.16A11 11 0 1 0 12 1Z" />
      </svg>
    );
  }
  if (social === 'artstation') {
    return (
      <svg {...props}>
        <path d="M8.2 2h5.15L22 17.2V22L10.9 2H8.2ZM5.9 6.15l4.12 7.1H2l3.9-7.1ZM2.1 15.35h9.12L15.1 22H6.05L2.1 15.35Z" />
      </svg>
    );
  }
  if (social === 'deviantart') {
    return (
      <svg {...props}>
        <path d="M15.1 2 12.7 6.2H7.1v5h2.7l-5.2 8.7V22h5.3l2.4-4.2h5.6v-5h-2.7l5.2-8.7V2h-5.3Zm-.5 9.2-1 1.6h-3l1-1.6h3Z" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <circle cx="5" cy="5" r="2" />
      <rect x="3" y="9" width="4" height="12" rx="1" />
      <path d="M10 9h3.8v1.65c.95-1.25 2.2-2 4.15-2 3.1 0 4.55 2 4.55 5.7V21h-4v-5.85c0-1.9-.55-3.15-2.25-3.15-1.85 0-2.25 1.4-2.25 3.15V21h-4V9Z" />
    </svg>
  );
}

export default async function About() {
  const team = await getTeamMembers();

  return (
    <>
      <SiteHeader />
      <main className="about-page">
        <section className="about-hero">
          <div className="about-hero-inner">
            <p className="about-kicker">
              <i aria-hidden="true" /> Hyu Premium / Đội ngũ đứng sau
            </p>
            <h1>
              Những người đứng sau
              <br />
              <em>Hyu Premium.</em>
            </h1>
            <p className="about-lead">
              Gặp gỡ đội ngũ cốt lõi cùng toàn bộ các nghệ sĩ đóng góp tranh vẽ splash art và skin sáng tạo làm nên thư viện Hyu Premium.
            </p>
            <div className="about-hero-meta">
              <span className="about-count-pill">
                <strong>{team.length}</strong> Thành viên &amp; Nghệ sĩ
              </span>
              <Link className="about-gallery-link" href="/character">
                Khám phá thư viện tác phẩm →
              </Link>
            </div>
          </div>
        </section>

        <section className="about-team-section" id="our-team" aria-labelledby="team-heading">
          <div className="about-team-head">
            <div>
              <p className="about-section-eyebrow">Thành viên &amp; Tác giả</p>
              <h2 id="team-heading">Đội ngũ Hyu Premium</h2>
            </div>
            <p className="about-team-note">
              Từ vị trí #08 trở đi được sắp xếp theo số lượng tác phẩm đóng góp trên thư viện.
            </p>
          </div>

          {team.length ? (
            <div className="team-grid">
              {team.map((member, index) => {
                const v320 = member.variants?.['320'];
                const v640 = member.variants?.['640'];
                const src = v320?.url || v640?.url || member.image;
                const srcSet = [
                  v320 && `${v320.url} ${v320.width}w`,
                  v640 && `${v640.url} ${v640.width}w`
                ]
                  .filter(Boolean)
                  .join(', ');
                const visibleSocials = getVisibleSocials(member);

                return (
                  <article className={`team-card${src ? '' : ' is-placeholder'}`} key={member.id}>
                    {src ? (
                      <img
                        src={src}
                        srcSet={srcSet || undefined}
                        sizes="(max-width: 760px) 50vw, 320px"
                        alt={member.name}
                        loading={index < 4 ? 'eager' : 'lazy'}
                        decoding="async"
                      />
                    ) : (
                      <div className="team-placeholder" aria-hidden="true">
                        <span className="team-placeholder-badge">Chưa có ảnh</span>
                        <span className="team-placeholder-monogram">{initialsForName(member.name)}</span>
                      </div>
                    )}
                    <div className="team-fade" aria-hidden="true" />
                    <div className="team-overlay">
                      <div className="team-topline">
                        <span className="team-index">{String(index + 1).padStart(2, '0')}</span>
                        {member.artworkCount > 0 ? (
                          <Link
                            className="team-work-link"
                            href={`/character?credit=${encodeURIComponent(member.name)}`}
                            prefetch={false}
                          >
                            {member.artworkCount} tác phẩm →
                          </Link>
                        ) : null}
                      </div>
                      <h3>{member.name}</h3>
                      {visibleSocials.length ? (
                        <div className="team-socials" aria-label={`Liên kết của ${member.name}`}>
                          {visibleSocials.map(({ key, label, url }) => (
                            <a
                              className="team-social"
                              key={key}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer nofollow"
                              aria-label={`${label} - ${member.name}`}
                              title={label}
                            >
                              <SocialIcon social={key} />
                            </a>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="team-state">
              <span>ĐỘI NGŨ</span>
              <strong>Thông tin đội ngũ sẽ sớm được cập nhật.</strong>
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
