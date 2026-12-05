'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type TouchEvent
} from 'react';
import ArtworkCard from '@/components/ArtworkCard';
import SkinRankBadge from '@/components/SkinRankBadge';
import {
  artworkExpandedUrl,
  artworkPreview,
  artworkSrcSet,
  normSearchText,
  slug,
  type Artwork
} from '@/lib/catalogue';
import { formatArtworkMetadata } from '@/lib/gallery-labels';
import type { HomePageData } from '@/lib/home-data';

type DropsFilterTab = 'newest' | 'topRank';

function titleFitBucket(value: string) {
  const length = Array.from(String(value || '').trim()).length;
  if (length >= 52) return 'xxlong';
  if (length >= 38) return 'xlong';
  if (length >= 28) return 'long';
  if (length >= 19) return 'medium';
  return 'short';
}

export default function HomepageClient({ data }: { data: HomePageData }) {
  const router = useRouter();
  const [searchDraft, setSearchDraft] = useState('');
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [spotlightDir, setSpotlightDir] = useState<1 | -1>(1);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [motionArmed, setMotionArmed] = useState(false);
  const [readySpotlightIds, setReadySpotlightIds] = useState<Record<string, boolean>>({});
  const [dropsTab, setDropsTab] = useState<DropsFilterTab>('newest');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const [championsModalOpen, setChampionsModalOpen] = useState(false);
  const [championsModalQuery, setChampionsModalQuery] = useState('');
  const modalSearchRef = useRef<HTMLInputElement>(null);
  const championRailRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeAxisRef = useRef<'x' | 'y' | null>(null);
  const swipeOffsetRef = useRef(0);
  const suppressClickUntilRef = useRef(0);

  const spotlightList = data.featuredArtworks;
  const activeSpotlight = spotlightList[spotlightIndex] || spotlightList[0];

  const dropsItems = useMemo(
    () => (dropsTab === 'topRank' ? data.weeklyTopRank : data.weeklyLatest),
    [data.weeklyLatest, data.weeklyTopRank, dropsTab]
  );

  const toggleCard = useCallback((item: Artwork) => {
    setExpandedId((current) => {
      if (current === item.id) {
        setPendingId(null);
        return null;
      }
      setPendingId(item.id);
      return item.id;
    });
  }, []);

  const markOriginalReady = useCallback((itemId: string) => {
    setPendingId((current) => (current === itemId ? null : current));
  }, []);

  const filteredModalChampions = useMemo(() => {
    const q = normSearchText(championsModalQuery);
    if (!q) return data.allChampions;
    return data.allChampions.filter((champ) => normSearchText(champ.name).includes(q));
  }, [data.allChampions, championsModalQuery]);

  useEffect(() => {
    if (!championsModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setChampionsModalOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    requestAnimationFrame(() => modalSearchRef.current?.focus());
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [championsModalOpen]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (!nodes.length) return;

    setMotionArmed(true);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -36px 0px', threshold: 0.05 }
    );
    for (const node of nodes) {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        node.classList.add('is-revealed');
      } else {
        observer.observe(node);
      }
    }
    return () => observer.disconnect();
  }, []);

  const handleHeroSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const q = searchDraft.trim();
    router.push(q ? `/character/?q=${encodeURIComponent(q)}` : '/character/');
  };

  const stepSpotlight = (delta: number) => {
    if (!spotlightList.length) return;
    setSpotlightDir(delta >= 0 ? 1 : -1);
    setSpotlightIndex((current) => (current + delta + spotlightList.length) % spotlightList.length);
  };

  const selectSpotlight = (index: number) => {
    setSpotlightDir(index >= spotlightIndex ? 1 : -1);
    setSpotlightIndex(index);
  };

  const handleSpotlightTouchStart = (event: TouchEvent<HTMLAnchorElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    swipeAxisRef.current = null;
    swipeOffsetRef.current = 0;
    setSwipeOffset(0);
    setIsSwiping(false);
  };

  const handleSpotlightTouchMove = (event: TouchEvent<HTMLAnchorElement>) => {
    const start = touchStartRef.current;
    const touch = event.touches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (swipeAxisRef.current === null) {
      if (Math.hypot(dx, dy) < 8) return;
      swipeAxisRef.current = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
      if (swipeAxisRef.current === 'x') setIsSwiping(true);
    }
    if (swipeAxisRef.current === 'x') {
      const clamped = Math.max(-120, Math.min(120, Math.round(dx * 0.65)));
      swipeOffsetRef.current = clamped;
      setSwipeOffset(clamped);
    }
  };

  const handleSpotlightTouchEnd = () => {
    const axis = swipeAxisRef.current;
    const offset = swipeOffsetRef.current;
    touchStartRef.current = null;
    swipeAxisRef.current = null;
    swipeOffsetRef.current = 0;
    setSwipeOffset(0);
    setIsSwiping(false);
    if (axis === 'x' && Math.abs(offset) >= 44) {
      suppressClickUntilRef.current = Date.now() + 350;
      stepSpotlight(offset < 0 ? 1 : -1);
    }
  };

  const scrollChampionRail = (direction: -1 | 1) => {
    const rail = championRailRef.current;
    if (!rail) return;
    const distance = Math.max(260, Math.round(rail.clientWidth * 0.65));
    rail.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  const leadArtists = data.artists.slice(0, 3);
  const rosterArtists = data.artists.slice(3);

  return (
    <div ref={rootRef} className={motionArmed ? 'home-motion-root is-motion-armed' : 'home-motion-root'}>
      {/* =========================================================
          1. HERO + EXHIBITION SPOTLIGHT STAGE
          ========================================================= */}
      <section className="home-hero" id="featured-hero">
        <div className="home-hero-grid">
          <div className="home-hero-left">
            <h1>
              Nghệ thuật
              <br />
              của <em>trò chơi.</em>
            </h1>
            <p className="hero-inline-stats" aria-label="Thống kê thư viện">
              <span>
                <strong>{data.stats.totalArtworks}</strong> tác phẩm
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong>{data.stats.totalChampions}</strong> tướng
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong>{data.stats.totalCredits}</strong> nghệ sĩ
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong>{data.stats.totalVietnamese}</strong> skin Việt Nam
              </span>
            </p>

            <form className="prism-search-bar" onSubmit={handleHeroSearch} role="search">
              <span className="prism-search-icon" aria-hidden="true">
                ⌕
              </span>
              <input
                type="search"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                autoComplete="off"
                placeholder="Tìm tên skin, tướng, hạng skin hoặc nghệ sĩ..."
                aria-label="Tìm nhanh trong toàn bộ thư viện"
              />
              <button type="submit" className="prism-search-submit">
                Tìm kiếm
              </button>
            </form>

            <div className="prism-quick-links" aria-label="Lối tắt khám phá">
              <Link className="prism-chip" href="/character/">
                Tạo bộ lọc thư viện
              </Link>
              <Link className="prism-chip" href="/character/?vn=1">
                Skin Việt Nam <span>{data.stats.totalVietnamese}</span>
              </Link>
              <Link
                className="prism-chip"
                href={`/character/?rank=${encodeURIComponent(data.stats.topRankLabel)}&sort=newest`}
              >
                {data.stats.topRankLabel} <span>{data.stats.totalTopRank}</span>
              </Link>
              <Link className="prism-chip" href="/character/?view=all">
                Xem toàn bộ <span>{data.stats.totalArtworks}</span>
              </Link>
            </div>
          </div>

          {/* Right: Expanded Artwork Spotlight Stage */}
          {activeSpotlight ? (
            <div className="spotlight-stage" aria-label="Tác phẩm tiêu biểu">
              <span className="stage-reticle stage-reticle--tl" aria-hidden="true"></span>
              <span className="stage-reticle stage-reticle--tr" aria-hidden="true"></span>
              <span className="stage-reticle stage-reticle--bl" aria-hidden="true"></span>
              <span className="stage-reticle stage-reticle--br" aria-hidden="true"></span>

              <Link
                key={activeSpotlight.id}
                className={`art-card expanded hero-spotlight-card ${
                  spotlightDir >= 0 ? 'hero-spotlight-enter-next' : 'hero-spotlight-enter-prev'
                }${isSwiping ? ' is-swiping' : ''}`}
                href={`/character/?category=${encodeURIComponent(activeSpotlight.category)}`}
                aria-label={`Xem bộ sưu tập ${activeSpotlight.category}: ${activeSpotlight.name}`}
                style={
                  swipeOffset ? ({ transform: `translate3d(${swipeOffset}px, 0, 0)` } as CSSProperties) : undefined
                }
                onTouchStart={handleSpotlightTouchStart}
                onTouchMove={handleSpotlightTouchMove}
                onTouchEnd={handleSpotlightTouchEnd}
                onTouchCancel={handleSpotlightTouchEnd}
                onClick={(event) => {
                  if (Date.now() < suppressClickUntilRef.current) event.preventDefault();
                }}
              >
                <span className="art-image-layer">
                  <img
                    className="preview"
                    src={artworkPreview(activeSpotlight, 960)}
                    srcSet={artworkSrcSet(activeSpotlight) || undefined}
                    sizes="(max-width: 1020px) 100vw, 54vw"
                    alt={`${activeSpotlight.name} - ${activeSpotlight.category}, splash art game, hạng skin ${activeSpotlight.rank}`}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                  />
                  <img
                    className={`full${readySpotlightIds[activeSpotlight.id] ? ' ready' : ''}`}
                    src={artworkExpandedUrl(activeSpotlight)}
                    alt=""
                    aria-hidden="true"
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    onLoad={() =>
                      setReadySpotlightIds((prev) =>
                        prev[activeSpotlight.id] ? prev : { ...prev, [activeSpotlight.id]: true }
                      )
                    }
                  />
                </span>
                <span className="shade" aria-hidden="true"></span>
                <span className="card-number">{String(spotlightIndex + 1).padStart(2, '0')}</span>
                <SkinRankBadge rank={activeSpotlight.rank} imageUrl={activeSpotlight.rankBadge} />
                <span className="card-copy">
                  <span className="card-meta-line">
                    <span className="card-meta">{formatArtworkMetadata(activeSpotlight.category)}</span>
                    <span className="card-meta-divider" aria-hidden="true">
                      |
                    </span>
                    <span className="card-credit" title={`Credit: ${activeSpotlight.credit}`}>
                      CREDIT: {formatArtworkMetadata(activeSpotlight.credit)}
                    </span>
                  </span>
                  <strong className="card-title" data-title-fit={titleFitBucket(activeSpotlight.name)}>
                    {activeSpotlight.name}
                  </strong>
                  {activeSpotlight.description ? (
                    <span className="card-description">{activeSpotlight.description}</span>
                  ) : null}
                </span>
              </Link>

              <div className="spotlight-bar">
                <div className="spotlight-segments" role="tablist" aria-label="Chọn tác phẩm tiêu biểu">
                  {spotlightList.map((item, index) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={index === spotlightIndex}
                      aria-label={`Tiêu điểm ${index + 1}: ${item.name}`}
                      className={`spotlight-seg${index === spotlightIndex ? ' is-active' : ''}`}
                      onClick={() => selectSpotlight(index)}
                    />
                  ))}
                </div>
                <div className="spotlight-bar-controls">
                  <span className="spotlight-swipe-hint">Vuốt để chuyển</span>
                  <span className="spotlight-counter">
                    {String(spotlightIndex + 1).padStart(2, '0')} /{' '}
                    {String(spotlightList.length).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    className="chamfer-btn spotlight-nav-btn"
                    aria-label="Tác phẩm nổi bật trước"
                    onClick={() => stepSpotlight(-1)}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    className="chamfer-btn spotlight-nav-btn"
                    aria-label="Tác phẩm nổi bật tiếp theo"
                    onClick={() => stepSpotlight(1)}
                  >
                    ›
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* =========================================================
          2. MỚI CẬP NHẬT GẦN ĐÂY (3 Filters + Exact ArtworkCard)
          ========================================================= */}
      <section className="home-section" id="weekly-drops-section" data-reveal="">
        <div className="chapter-head">
          <div className="chapter-title-wrap">
            <span className="chapter-pulse" aria-hidden="true"></span>
            <h2>Mới cập nhật gần đây</h2>
            <span className="chapter-count">{String(dropsItems.length).padStart(2, '0')}</span>
          </div>
          <span className="chapter-line" aria-hidden="true"></span>
          <div className="chapter-controls">
            <div className="segmented-pill" role="tablist" aria-label="Lọc tác phẩm mới">
              <button
                type="button"
                className={`segmented-btn${dropsTab === 'newest' ? ' is-active' : ''}`}
                role="tab"
                aria-selected={dropsTab === 'newest'}
                onClick={() => {
                  setDropsTab('newest');
                  setExpandedId(null);
                  setPendingId(null);
                }}
              >
                Mới nhất
              </button>
              <button
                type="button"
                className={`segmented-btn${dropsTab === 'topRank' ? ' is-active' : ''}`}
                role="tab"
                aria-selected={dropsTab === 'topRank'}
                onClick={() => {
                  setDropsTab('topRank');
                  setExpandedId(null);
                  setPendingId(null);
                }}
              >
                Hạng cao nhất
              </button>
            </div>
            <Link
              className="chapter-link"
              href={dropsTab === 'topRank' ? '/character/?view=all&sort=rank' : '/character/?view=all&sort=newest'}
            >
              Xem tất cả →
            </Link>
          </div>
        </div>

        <div key={dropsTab} className="gallery-grid drops-grid-animate">
          {dropsItems.map((item, index) => (
            <ArtworkCard
              key={`${dropsTab}-${item.id}`}
              item={item}
              index={index}
              expanded={expandedId === item.id}
              pending={pendingId === item.id}
              onToggle={toggleCard}
              onOriginalReady={markOriginalReady}
            />
          ))}
        </div>
      </section>

      {/* =========================================================
          3. DÒNG TRANG PHỤC (Dark 3+4 Holographic Portal Grid)
          ========================================================= */}
      <section className="home-section" id="universes-section" data-reveal="">
        <div className="chapter-head">
          <div className="chapter-title-wrap">
            <span className="chapter-pulse" aria-hidden="true"></span>
            <h2>Dòng trang phục</h2>
            <span className="chapter-count">{String(data.universes.length).padStart(2, '0')}</span>
          </div>
          <span className="chapter-line" aria-hidden="true"></span>
          <Link className="chapter-link" href="/universes/">
            Trang Dòng trang phục ↗
          </Link>
        </div>

        <div className="portal-bento-grid">
          {data.universes.map((uni, index) => (
            <Link
              key={uni.name}
              className={`portal-card${index < 3 ? ' is-lead' : ''}`}
              href={`/character/?universe=${encodeURIComponent(uni.name)}`}
            >
              <img src={uni.coverUrl} alt={uni.name} loading="lazy" decoding="async" />
              <span className="portal-card-scrim" aria-hidden="true"></span>
              <span className="portal-reticle portal-reticle--tl" aria-hidden="true"></span>
              <span className="portal-reticle portal-reticle--br" aria-hidden="true"></span>

              <span className="portal-card-top">
                <span className="portal-card-index">{String(index + 1).padStart(2, '0')}</span>
                <span className="portal-card-count">{uni.count} tác phẩm</span>
              </span>

              <span className="portal-card-bottom">
                <strong className="portal-card-name">{uni.name}</strong>
              </span>
              <span className="portal-sweep" aria-hidden="true"></span>
            </Link>
          ))}
        </div>
      </section>

      {/* =========================================================
          4. TƯỚNG NỔI BẬT (Dark Cinematic Character Rail)
          ========================================================= */}
      <section className="home-section" id="champions-section" data-reveal="">
        <div className="chapter-head">
          <div className="chapter-title-wrap">
            <span className="chapter-pulse" aria-hidden="true"></span>
            <h2>Tướng nổi bật</h2>
            <span className="chapter-count">
              {data.topChampions.length} / {data.allChampions.length}
            </span>
          </div>
          <span className="chapter-line" aria-hidden="true"></span>
          <div className="chapter-controls">
            <div className="rail-arrow-group" aria-label="Cuộn danh sách tướng">
              <button
                type="button"
                className="chamfer-btn"
                aria-label="Cuộn danh sách tướng sang trái"
                onClick={() => scrollChampionRail(-1)}
              >
                ‹
              </button>
              <button
                type="button"
                className="chamfer-btn"
                aria-label="Cuộn danh sách tướng sang phải"
                onClick={() => scrollChampionRail(1)}
              >
                ›
              </button>
            </div>
            <button
              type="button"
              className="chapter-link is-button"
              onClick={() => setChampionsModalOpen(true)}
            >
              Tất cả {data.allChampions.length} tướng →
            </button>
            <Link className="chapter-link" href="/champions">
              Trang Tướng ↗
            </Link>
          </div>
        </div>

        <div className="champion-rail-wrap">
          <div className="character-rail" ref={championRailRef}>
            {data.topChampions.map((champ) => (
              <Link
                key={champ.name}
                className="character-card"
                href={`/champions/${slug(champ.name)}`}
              >
                <img src={champ.image} alt={`${champ.name} fanart`} loading="lazy" decoding="async" />
                <span className="character-card-shade" aria-hidden="true"></span>
                <span className="character-card-count">{champ.count} skin</span>
                <span className="character-card-plate">
                  <strong className="character-card-name">{champ.name}</strong>
                  <span className="character-card-cue">Xem skin →</span>
                </span>
              </Link>
            ))}
            <button
              type="button"
              className="character-card character-card--all"
              onClick={() => setChampionsModalOpen(true)}
            >
              <strong>Xem tất cả {data.allChampions.length} tướng →</strong>
              <span>Tìm nhanh theo tên tướng</span>
            </button>
          </div>
          <span className="champion-rail-fade" aria-hidden="true"></span>
        </div>
      </section>

      {/* =========================================================
          5. ĐỘI NGŨ SÁNG TẠO
          ========================================================= */}
      <section className="home-section" id="artists-section" data-reveal="">
        <div className="chapter-head">
          <div className="chapter-title-wrap">
            <span className="chapter-pulse" aria-hidden="true"></span>
            <h2>Đội ngũ sáng tạo</h2>
            <span className="chapter-count">{String(data.stats.totalCredits).padStart(2, '0')}</span>
          </div>
          <span className="chapter-line" aria-hidden="true"></span>
          <Link className="chapter-link" href="/character/">
            Lọc theo nghệ sĩ →
          </Link>
        </div>

        <div className="artist-lead-grid">
          {leadArtists.map((artist, idx) => (
            <Link
              key={artist.credit}
              className="artist-lead-card"
              href={`/character/?credit=${encodeURIComponent(artist.credit)}`}
            >
              <img
                src={artist.coverUrl}
                alt={artist.credit}
                loading="lazy"
                decoding="async"
                style={{
                  objectPosition: `${artist.cropX}% ${artist.cropY}%`,
                  '--artist-zoom': String(artist.zoom)
                } as CSSProperties}
              />
              <span className="artist-lead-shade" aria-hidden="true"></span>
              <span className="artist-lead-rank">#{String(idx + 1).padStart(2, '0')}</span>
              <span className="artist-lead-body">
                <span className="artist-lead-name">{artist.credit}</span>
                <span className="artist-lead-stats">
                  <strong>{artist.count}</strong> tác phẩm · {artist.topRankCount} SSS+
                </span>
              </span>
            </Link>
          ))}
        </div>

        {rosterArtists.length ? (
          <div className="artist-roster-grid" aria-label="Các thành viên khác trong đội ngũ">
            {rosterArtists.map((artist) => (
              <Link
                key={artist.credit}
                className="artist-roster-item"
                href={`/character/?credit=${encodeURIComponent(artist.credit)}`}
              >
                <img
                  className="artist-roster-bg"
                  src={artist.coverUrl}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  style={{
                    objectPosition: `${artist.cropX}% ${artist.cropY}%`,
                    '--artist-zoom': String(artist.zoom)
                  } as CSSProperties}
                />
                <span className="artist-roster-scrim" aria-hidden="true"></span>
                <span className="artist-roster-content">
                  <span className="artist-roster-name">{artist.credit}</span>
                  <span className="artist-roster-count">{artist.count}</span>
                </span>
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      {/* =========================================================
          CLOSING ARCHITECTURAL PORTAL BAND
          ========================================================= */}
      <section className="portal-closing-band" aria-label="Khám phá toàn bộ thư viện" data-reveal="">
        <div className="portal-closing-copy">
          <h2>Tra cứu toàn bộ {data.stats.totalArtworks} tác phẩm trong thư viện</h2>
          <p>
            Lọc chi tiết theo {data.stats.totalChampions} tướng, hạng skin, nghệ sĩ hoặc mở toàn bộ kho ảnh.
          </p>
        </div>
        <div className="portal-closing-actions">
          <Link className="portal-cta-primary" href="/character/">
            Tạo bộ lọc trong Thư viện →
          </Link>
          <Link className="portal-cta-secondary" href="/character/?view=all">
            Xem toàn bộ {data.stats.totalArtworks} tác phẩm
          </Link>
        </div>
      </section>

      {/* All Champions Modal */}
      {championsModalOpen ? (
        <div
          className="champions-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="champions-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setChampionsModalOpen(false);
          }}
        >
          <div className="champions-modal">
            <div className="champions-modal-head">
              <h3 id="champions-modal-title">
                Tất cả {data.allChampions.length} tướng trong thư viện
              </h3>
              <div className="champions-modal-tools">
                <input
                  ref={modalSearchRef}
                  type="search"
                  value={championsModalQuery}
                  onChange={(event) => setChampionsModalQuery(event.target.value)}
                  placeholder="Tìm nhanh tên tướng..."
                  aria-label="Tìm nhanh tên tướng"
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="champions-modal-close"
                  aria-label="Đóng danh sách tướng"
                  onClick={() => setChampionsModalOpen(false)}
                >
                  ×
                </button>
              </div>
            </div>
            <div className="champions-modal-grid">
              {filteredModalChampions.map((champ) => (
                <Link
                  key={champ.name}
                  className="champion-pill-card"
                  href={`/champions/${slug(champ.name)}`}
                  onClick={() => setChampionsModalOpen(false)}
                >
                  <img src={champ.image} alt={`${champ.name} fanart`} loading="lazy" decoding="async" />
                  <span className="champion-pill-shade" aria-hidden="true"></span>
                  <span className="champion-pill-info">
                    <span className="champion-pill-name">{champ.name}</span>
                    <span className="champion-pill-count">{champ.count} skin</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
