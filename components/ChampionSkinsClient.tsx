'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Artwork } from '@/lib/catalogue';
import { artworkExpandedUrl, artworkPath, artworkPreview, factualDescription } from '@/lib/catalogue';
import type { ChampionFaqItem } from '@/lib/champion-seo';

const CHAMPION_THUMBNAIL_360P_WIDTH = 640 as const;

type ChampionSkinsClientProps = {
  category: string;
  canonicalUrl: string;
  items: Artwork[];
  summaryText: string;
  faqItems: ChampionFaqItem[];
};

export default function ChampionSkinsClient({
  category,
  canonicalUrl,
  items,
  summaryText,
  faqItems
}: ChampionSkinsClientProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const active = items[activeIndex] || items[0];
  const progress = items.length > 1 ? ((activeIndex + 1) / items.length) * 100 : 100;
  const expandedSrc = active ? artworkExpandedUrl(active) : '';

  useEffect(() => {
    setActiveIndex(0);
  }, [category, items]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  function selectIndex(nextIndex: number, scrollToStage = false) {
    if (!items.length) return;
    const bounded = Math.max(0, Math.min(items.length - 1, nextIndex));
    setActiveIndex(bounded);
    requestAnimationFrame(() => {
      trackRef.current
        ?.querySelector<HTMLElement>(`[data-skin-index="${bounded}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      if (scrollToStage) {
        stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Sao chép đường dẫn trang tướng:', canonicalUrl);
    }
  }

  async function handleShare() {
    const shareTitle = `${category} Fanart & Skin Sáng Tạo | Hyu Premium`;
    const shareText = `Xem bộ sưu tập ${items.length} fanart, splash art và skin fanmade của ${category} tại Hyu Premium.`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: canonicalUrl });
        return;
      } catch {
        return;
      }
    }
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonicalUrl)}`;
    window.open(fbUrl, '_blank', 'noopener,noreferrer');
  }

  if (!active) {
    return <div className="champions-empty">Chưa có trang phục hiển thị cho {category}.</div>;
  }

  return (
    <section className="champion-skins-section" aria-labelledby="champion-skins-heading">
      <div className="champion-skins-inner">
        <nav className="champion-breadcrumb" aria-label="Đường dẫn">
          <Link href="/homepage" prefetch={false}>
            Trang chủ
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/champions" prefetch={false}>
            Tướng Fanart
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{category}</span>
        </nav>

        <div className="champion-skins-topline">
          <div className="champion-skins-heading-block">
            <p className="champion-skins-kicker">{category} · Splash Art &amp; Sáng Tạo Skin</p>
            <h1 id="champion-skins-heading">{category} Fanart &amp; Trang Phục</h1>
            <p className="champion-skins-summary">{summaryText}</p>
          </div>
          <div className="champion-topline-actions">
            <Link className="champion-back-link" href="/champions" prefetch={false}>
              ← Tất cả tướng
            </Link>
            <Link
              className="champion-library-link"
              href={`/character?category=${encodeURIComponent(category)}`}
              prefetch={false}
            >
              Lọc trong Thư viện ↗
            </Link>
            <button
              type="button"
              className="champion-share-btn"
              onClick={handleCopyLink}
              aria-label={`Sao chép liên kết trang ${category} fanart`}
            >
              {copied ? 'Đã chép link ✓' : 'Sao chép link'}
            </button>
            <button
              type="button"
              className="champion-share-btn is-primary"
              onClick={handleShare}
              aria-label={`Chia sẻ bộ sưu tập ${category} fanart`}
            >
              Chia sẻ
            </button>
          </div>
        </div>

        <div ref={stageRef} className="champion-media-viewport">
          <img
            src={expandedSrc}
            alt={`${active.name} - Tranh vẽ ${category} fanart, splash art skin fanmade hạng ${active.rank}`}
            loading="eager"
            decoding="async"
            fetchPriority="high"
          />
        </div>

        <div className="champion-active-bar" aria-live="polite">
          <div className="champion-active-copy">
            <span className="champion-active-kicker">
              {String(activeIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')} · Hạng{' '}
              {active.rank}
              {active.isVietnameseSkin ? ' · Skin Việt Nam' : ''}
            </span>
            <h2 className="champion-active-title">
              {category} - {active.name}
            </h2>
            <p className="champion-active-credit">Credit ảnh: {active.credit}</p>
          </div>
          <Link className="champion-active-detail-link" href={artworkPath(active)} prefetch={false}>
            Trang chi tiết tác phẩm →
          </Link>
        </div>

        <div className="champion-carousel-wrap">
          <div ref={trackRef} className="champion-carousel-track" role="group" aria-label={`Trang phục ${category}`}>
            {items.map((item, index) => {
              const selected = index === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="champion-skin-slide"
                  data-skin-index={index}
                  aria-current={selected ? 'true' : undefined}
                  aria-label={`Xem tranh vẽ ${category} ${item.name} - fanart hạng ${item.rank}`}
                  title={`${category} ${item.name} (${item.rank})`}
                  onClick={() => selectIndex(index)}
                >
                  <span className="champion-skin-thumb">
                    <img
                      src={artworkPreview(item, CHAMPION_THUMBNAIL_360P_WIDTH)}
                      alt={`${item.name} - Tranh vẽ ${category} fanart, splash art skin fanmade hạng ${item.rank}`}
                      loading={index < 5 ? 'eager' : 'lazy'}
                      decoding="async"
                      fetchPriority="low"
                    />
                  </span>
                  <span className="champion-skin-label">{item.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="champion-carousel-controls">
          <div className="champion-progress" aria-hidden="true">
            <i style={{ width: `${progress}%` }} />
          </div>
          <div className="champion-control-buttons">
            <button
              type="button"
              className="champion-arrow"
              aria-label="Trang phục trước"
              disabled={activeIndex === 0}
              onClick={() => selectIndex(activeIndex - 1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="champion-arrow"
              aria-label="Trang phục tiếp theo"
              disabled={activeIndex >= items.length - 1}
              onClick={() => selectIndex(activeIndex + 1)}
            >
              ›
            </button>
          </div>
        </div>

        <section className="champion-directory" aria-labelledby="champion-directory-heading">
          <div className="champion-directory-head">
            <h2 id="champion-directory-heading">
              Danh sách tranh vẽ, splash art &amp; trang phục {category} ({items.length} skin fanmade)
            </h2>
            <p className="champion-directory-note">
              Chọn một trang phục để xem ảnh cỡ lớn hoặc mở trang chi tiết riêng của từng tác phẩm sáng tạo.
            </p>
          </div>
          <ul className="champion-directory-grid">
            {items.map((item, index) => {
              const selected = index === activeIndex;
              return (
                <li
                  key={item.id}
                  className={`champion-directory-card${selected ? ' is-selected' : ''}`}
                >
                  <div className="champion-directory-top">
                    <span className="champion-directory-num">{String(index + 1).padStart(2, '0')}</span>
                    <span className="champion-directory-rank">Hạng {item.rank}</span>
                    {item.isVietnameseSkin ? (
                      <span className="champion-directory-badge">Skin Việt Nam</span>
                    ) : null}
                  </div>
                  <h3 className="champion-directory-title">{item.name}</h3>
                  <p className="champion-directory-meta">Credit nghệ sĩ: {item.credit}</p>
                  <p className="champion-directory-desc">{factualDescription(item)}</p>
                  <div className="champion-directory-actions">
                    <button
                      type="button"
                      className="champion-directory-preview-btn"
                      aria-pressed={selected}
                      onClick={() => selectIndex(index, true)}
                    >
                      {selected ? 'Đang hiển thị' : 'Xem ảnh lớn ↑'}
                    </button>
                    <Link className="champion-directory-link" href={artworkPath(item)} prefetch={false}>
                      {category} {item.name} →
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="champion-faq" aria-labelledby="champion-faq-heading">
          <h2 id="champion-faq-heading">Thông tin &amp; câu hỏi thường gặp về {category} Fanart</h2>
          <dl className="champion-faq-list">
            {faqItems.map((faq) => (
              <div key={faq.question} className="champion-faq-item">
                <dt>{faq.question}</dt>
                <dd>{faq.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </section>
  );
}
