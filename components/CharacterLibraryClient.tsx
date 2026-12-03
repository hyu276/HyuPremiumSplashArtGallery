'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ArtworkCard from '@/components/ArtworkCard';
import {
  type ArchiveSortOption,
  type Artwork,
  type FilterFacetData
} from '@/lib/catalogue';

export type LibraryViewMode = 'gate' | 'filtered' | 'all';

export type LibraryFilterState = {
  query: string;
  category: string;
  rank: string;
  credit: string;
  universe: string;
  vietnameseOnly: boolean;
  sort: ArchiveSortOption;
};

type CharacterLibraryClientProps = {
  initialMode: LibraryViewMode;
  initialItems: Artwork[];
  initialTotal: number;
  initialFilters: LibraryFilterState;
  facets: FilterFacetData;
};

type DropdownKey = 'rank';

function isWingedRank(name: string): boolean {
  const norm = String(name || '').trim().toLowerCase();
  return norm === 'sss+' || norm === 'sss+ tối thượng' || norm === 'sss+ ultimate';
}

const DEFAULT_FILTERS: LibraryFilterState = {
  query: '',
  category: 'all',
  rank: 'all',
  credit: 'all',
  universe: 'all',
  vietnameseOnly: false,
  sort: 'newest'
};

const SORT_LABELS: Record<ArchiveSortOption, string> = {
  newest: 'Mới nhất',
  rank: 'Hạng cao → thấp',
  name: 'Tên A–Z'
};

function hasActiveFilters(filters: LibraryFilterState): boolean {
  return Boolean(
    filters.query.trim() ||
      filters.category !== 'all' ||
      filters.rank !== 'all' ||
      filters.credit !== 'all' ||
      filters.universe !== 'all' ||
      filters.vietnameseOnly
  );
}

function buildQueryParams(filters: LibraryFilterState, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set('q', filters.query.trim());
  if (filters.category !== 'all') params.set('category', filters.category);
  if (filters.rank !== 'all') params.set('rank', filters.rank);
  if (filters.credit !== 'all') params.set('credit', filters.credit);
  if (filters.universe !== 'all') params.set('universe', filters.universe);
  if (filters.vietnameseOnly) params.set('vn', '1');
  if (filters.sort !== 'newest') params.set('sort', filters.sort);
  for (const [key, val] of Object.entries(extra)) {
    params.set(key, val);
  }
  return params.toString();
}

function syncUrl(mode: LibraryViewMode, filters: LibraryFilterState) {
  if (mode === 'gate') {
    window.history.replaceState({}, '', '/character/');
    return;
  }
  if (mode === 'all') {
    const qs = filters.sort !== 'newest' ? `view=all&sort=${filters.sort}` : 'view=all';
    window.history.replaceState({}, '', `/character/?${qs}`);
    return;
  }
  const qs = buildQueryParams(filters);
  window.history.replaceState({}, '', qs ? `/character/?${qs}` : '/character/');
}

export default function CharacterLibraryClient({
  initialMode,
  initialItems,
  initialTotal,
  initialFilters,
  facets
}: CharacterLibraryClientProps) {
  const [mode, setMode] = useState<LibraryViewMode>(initialMode);
  const [filters, setFilters] = useState<LibraryFilterState>(initialFilters);
  const [searchDraft, setSearchDraft] = useState(initialFilters.query);

  // Live preview count while in Filter Builder Gate
  const [liveCount, setLiveCount] = useState(initialTotal);
  const [counting, setCounting] = useState(false);

  // Rendered artworks in 'filtered' or 'all' mode
  const [items, setItems] = useState<Artwork[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);

  // Inline expanded artwork state
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  // Dropdown state (for graphical rank badge menu)
  const [openDropdown, setOpenDropdown] = useState<DropdownKey | null>(null);

  const dropdownRootRef = useRef<HTMLDivElement>(null);
  const fetchSeqRef = useRef(0);
  const countSeqRef = useRef(0);

  const filtersActive = useMemo(() => hasActiveFilters(filters), [filters]);
  const rankBadgeLookup = useMemo(
    () => new Map(facets.ranks.map((r) => [r.name, r.badgeUrl])),
    [facets.ranks]
  );

  // Fetch exact count preview when in Gate mode
  const fetchLiveCount = useCallback(
    async (nextFilters: LibraryFilterState) => {
      if (!hasActiveFilters(nextFilters)) {
        setLiveCount(facets.totalArtworks);
        setCounting(false);
        return;
      }
      const seq = ++countSeqRef.current;
      setCounting(true);
      try {
        const qs = buildQueryParams(nextFilters, { countOnly: '1' });
        const res = await fetch(`/api/artworks/?${qs}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { total: number };
        if (seq !== countSeqRef.current) return;
        setLiveCount(data.total);
      } catch (err) {
        console.error('Failed to preview count:', err);
      } finally {
        if (seq === countSeqRef.current) setCounting(false);
      }
    },
    [facets.totalArtworks]
  );

  // Fetch ALL matching artworks (for 'filtered') or ALL 803 artworks (for 'all')
  const fetchGalleryItems = useCallback(
    async (targetMode: 'filtered' | 'all', nextFilters: LibraryFilterState) => {
      const seq = ++fetchSeqRef.current;
      setLoading(true);
      setExpandedId(null);
      setPendingId(null);
      try {
        const effectiveFilters =
          targetMode === 'all'
            ? { ...DEFAULT_FILTERS, sort: nextFilters.sort }
            : nextFilters;
        const qs = buildQueryParams(effectiveFilters, { all: '1' });
        const res = await fetch(`/api/artworks/?${qs}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { total: number; items: Artwork[] };
        if (seq !== fetchSeqRef.current) return;
        setItems(data.items);
        setTotal(data.total);
        setLiveCount(data.total);
      } catch (err) {
        console.error('Failed to fetch artworks:', err);
      } finally {
        if (seq === fetchSeqRef.current) setLoading(false);
      }
    },
    []
  );

  // Update draft filters inside Filter Builder Gate
  const updateGateFilter = useCallback(
    (updater: (prev: LibraryFilterState) => LibraryFilterState) => {
      setOpenDropdown(null);
      setFilters((prev) => {
        const next = updater(prev);
        void fetchLiveCount(next);
        return next;
      });
    },
    [fetchLiveCount]
  );

  // Update live filters inside Active Gallery view
  const updateLiveFilter = useCallback(
    (updater: (prev: LibraryFilterState) => LibraryFilterState) => {
      setOpenDropdown(null);
      setFilters((prev) => {
        const next = updater(prev);
        const nextMode: LibraryViewMode = hasActiveFilters(next) ? 'filtered' : 'all';
        setMode(nextMode);
        syncUrl(nextMode, next);
        void fetchGalleryItems(nextMode, next);
        return next;
      });
    },
    [fetchGalleryItems]
  );

  // Debounce search input depending on current mode
  const firstSearchEffectRef = useRef(true);
  useEffect(() => {
    if (firstSearchEffectRef.current) {
      firstSearchEffectRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      if (mode === 'gate') {
        updateGateFilter((prev) => ({ ...prev, query: searchDraft }));
      } else {
        updateLiveFilter((prev) => ({ ...prev, query: searchDraft }));
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchDraft, mode, updateGateFilter, updateLiveFilter]);

  useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      if (dropdownRootRef.current && !dropdownRootRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenDropdown(null);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const enterFilteredGallery = (event?: React.FormEvent) => {
    event?.preventDefault();
    const nextFilters = { ...filters, query: searchDraft };
    setFilters(nextFilters);
    const nextMode: 'filtered' | 'all' = hasActiveFilters(nextFilters) ? 'filtered' : 'all';
    setMode(nextMode);
    syncUrl(nextMode, nextFilters);
    void fetchGalleryItems(nextMode, nextFilters);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const enterFullGallery = () => {
    const nextFilters: LibraryFilterState = { ...DEFAULT_FILTERS, sort: filters.sort };
    firstSearchEffectRef.current = true;
    setSearchDraft('');
    setFilters(nextFilters);
    setOpenDropdown(null);
    setMode('all');
    syncUrl('all', nextFilters);
    void fetchGalleryItems('all', nextFilters);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const returnToFilterGate = () => {
    firstSearchEffectRef.current = true;
    setSearchDraft('');
    setFilters(DEFAULT_FILTERS);
    setItems([]);
    setTotal(facets.totalArtworks);
    setLiveCount(facets.totalArtworks);
    setExpandedId(null);
    setPendingId(null);
    setOpenDropdown(null);
    setMode('gate');
    syncUrl('gate', DEFAULT_FILTERS);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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

  const activeChips = useMemo(() => {
    const list: Array<{ key: string; label: string; badgeUrl?: string; rankName?: string; clear: () => void }> = [];
    const applyClear = (updater: (prev: LibraryFilterState) => LibraryFilterState) => {
      if (mode === 'gate') updateGateFilter(updater);
      else updateLiveFilter(updater);
    };

    if (filters.query.trim()) {
      list.push({
        key: 'q',
        label: `Từ khóa: "${filters.query.trim()}"`,
        clear: () => {
          firstSearchEffectRef.current = true;
          setSearchDraft('');
          applyClear((prev) => ({ ...prev, query: '' }));
        }
      });
    }
    if (filters.category !== 'all') {
      list.push({
        key: 'category',
        label: `Tướng: ${filters.category}`,
        clear: () => applyClear((prev) => ({ ...prev, category: 'all' }))
      });
    }
    if (filters.rank !== 'all') {
      list.push({
        key: 'rank',
        label: `Hạng: ${filters.rank}`,
        badgeUrl: rankBadgeLookup.get(filters.rank),
        rankName: filters.rank,
        clear: () => applyClear((prev) => ({ ...prev, rank: 'all' }))
      });
    }
    if (filters.credit !== 'all') {
      list.push({
        key: 'credit',
        label: `Credit: ${filters.credit}`,
        clear: () => applyClear((prev) => ({ ...prev, credit: 'all' }))
      });
    }
    if (filters.universe !== 'all') {
      list.push({
        key: 'universe',
        label: `Dòng trang phục: ${filters.universe}`,
        clear: () => applyClear((prev) => ({ ...prev, universe: 'all' }))
      });
    }
    if (filters.vietnameseOnly) {
      list.push({
        key: 'vn',
        label: 'Chỉ skin Việt Nam',
        clear: () => applyClear((prev) => ({ ...prev, vietnameseOnly: false }))
      });
    }
    return list;
  }, [filters, mode, rankBadgeLookup, updateGateFilter, updateLiveFilter]);

  // =========================================================
  // MODE 1: SCULPTURAL FILTER BUILDER GATE (/character/)
  // =========================================================
  if (mode === 'gate') {
    return (
      <section className="filter-gate" ref={dropdownRootRef} aria-label="Tạo bộ lọc thư viện">
        <div className="filter-gate-inner">
          <div className="filter-gate-head">
            <div className="filter-gate-intro">
              <div className="hero-kicker">
                <i></i> THƯ VIỆN SPLASH ART · {facets.totalArtworks} TÁC PHẨM
              </div>
              <h1>
                Chọn bộ lọc
                <br />
                để <em>khám phá.</em>
              </h1>
              <p className="filter-gate-sub">
                Thiết lập tiêu chí bên dưới để hiển thị toàn bộ tác phẩm phù hợp — hoặc mở xem toàn bộ thư viện ngay.
              </p>
            </div>

            <div className="filter-gate-counter" aria-live="polite">
              <span key={counting ? 'counting' : liveCount} className="filter-gate-counter-value">
                {counting ? '…' : String(liveCount).padStart(2, '0')}
              </span>
              <span className="filter-gate-counter-label">
                {filtersActive ? 'tác phẩm phù hợp bộ lọc' : 'tác phẩm trong thư viện'}
              </span>
            </div>
          </div>

          <form className="filter-gate-matrix" onSubmit={enterFilteredGallery}>
            {/* Row 1: Keyword Search */}
            <div className="filter-gate-row">
              <label className="filter-gate-label" htmlFor="gate-search-input">
                Tìm kiếm từ khóa
              </label>
              <div className="filter-gate-search">
                <span aria-hidden="true">⌕</span>
                <input
                  id="gate-search-input"
                  type="search"
                  value={searchDraft}
                  onChange={(event) => setSearchDraft(event.target.value)}
                  autoComplete="off"
                  placeholder="Nhập tên skin, tướng, hạng, nghệ sĩ hoặc 'Việt Nam'... (vd: Marja Việt Nam)"
                />
                {searchDraft ? (
                  <button
                    type="button"
                    className="filter-gate-clear-input"
                    aria-label="Xóa từ khóa"
                    onClick={() => {
                      firstSearchEffectRef.current = true;
                      setSearchDraft('');
                      updateGateFilter((prev) => ({ ...prev, query: '' }));
                    }}
                  >
                    ×
                  </button>
                ) : null}
              </div>
            </div>

            {/* Row 2: Skin Rank Badges */}
            <div className="filter-gate-row">
              <span className="filter-gate-label">Hạng skin</span>
              <div className="filter-gate-rank-chips" role="group" aria-label="Chọn hạng skin">
                {facets.ranks.map((r) => (
                  <button
                    key={r.name}
                    type="button"
                    className={`gate-chip gate-chip--rank${filters.rank === r.name ? ' is-selected' : ''}`}
                    aria-pressed={filters.rank === r.name}
                    aria-label={`${r.name} (${r.count} tác phẩm)`}
                    title={r.name}
                    onClick={() =>
                      updateGateFilter((prev) => ({
                        ...prev,
                        rank: prev.rank === r.name ? 'all' : r.name
                      }))
                    }
                  >
                    {r.badgeUrl ? (
                      <img
                        className="rank-filter-badge"
                        data-rank-tier={isWingedRank(r.name) ? 'winged' : 'standard'}
                        src={r.badgeUrl}
                        alt={r.name}
                        loading="eager"
                        decoding="async"
                      />
                    ) : (
                      r.name
                    )}
                    <span className="rank-chip-count">{r.count}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Row 3: Native Select Filters (Browser Native Scrollbars) + VN Toggle */}
            <div className="filter-gate-row filter-gate-controls-grid">
              {/* Native Champion Select */}
              <div className="gate-control-block gate-control-block--wide">
                <label className="filter-gate-label" htmlFor="gate-champion-select">
                  Nhân vật / Tướng ({facets.categories.length})
                </label>
                <div className="gate-champion-combo">
                  <div className="native-select-wrap">
                    <select
                      id="gate-champion-select"
                      className="native-filter-select"
                      value={filters.category}
                      onChange={(event) =>
                        updateGateFilter((prev) => ({ ...prev, category: event.target.value }))
                      }
                    >
                      <option value="all">Tất cả tướng ({facets.totalArtworks})</option>
                      {facets.categories.map((champ) => (
                        <option key={champ.name} value={champ.name}>
                          {champ.name} ({champ.count})
                        </option>
                      ))}
                    </select>
                    <span className="native-select-chevron" aria-hidden="true">
                      ⌄
                    </span>
                  </div>

                  <div className="filter-gate-quick-champs" aria-label="Tướng nhiều skin nhất">
                    {facets.topCategories.map((champ) => (
                      <button
                        key={champ.name}
                        type="button"
                        className={`gate-chip gate-chip--compact${filters.category === champ.name ? ' is-selected' : ''}`}
                        aria-pressed={filters.category === champ.name}
                        onClick={() =>
                          updateGateFilter((prev) => ({
                            ...prev,
                            category: prev.category === champ.name ? 'all' : champ.name
                          }))
                        }
                      >
                        {champ.name} <span>{champ.count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Native Credit Select */}
              <div className="gate-control-block">
                <label className="filter-gate-label" htmlFor="gate-credit-select">
                  Credit ảnh ({facets.credits.length})
                </label>
                <div className="native-select-wrap">
                  <select
                    id="gate-credit-select"
                    className="native-filter-select"
                    value={filters.credit}
                    onChange={(event) =>
                      updateGateFilter((prev) => ({ ...prev, credit: event.target.value }))
                    }
                  >
                    <option value="all">Tất cả nghệ sĩ</option>
                    {facets.credits.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({c.count})
                      </option>
                    ))}
                  </select>
                  <span className="native-select-chevron" aria-hidden="true">
                    ⌄
                  </span>
                </div>
              </div>

              {/* Native Universe Select */}
              <div className="gate-control-block">
                <label className="filter-gate-label" htmlFor="gate-universe-select">
                  Dòng trang phục ({facets.universes.length})
                </label>
                <div className="native-select-wrap">
                  <select
                    id="gate-universe-select"
                    className="native-filter-select"
                    value={filters.universe}
                    onChange={(event) =>
                      updateGateFilter((prev) => ({ ...prev, universe: event.target.value }))
                    }
                  >
                    <option value="all">Tất cả dòng</option>
                    {facets.universes.map((u) => (
                      <option key={u.name} value={u.name}>
                        {u.name} ({u.count})
                      </option>
                    ))}
                  </select>
                  <span className="native-select-chevron" aria-hidden="true">
                    ⌄
                  </span>
                </div>
              </div>

              {/* Native Sort Select */}
              <div className="gate-control-block">
                <label className="filter-gate-label" htmlFor="gate-sort-select">
                  Sắp xếp
                </label>
                <div className="native-select-wrap">
                  <select
                    id="gate-sort-select"
                    className="native-filter-select"
                    value={filters.sort}
                    onChange={(event) =>
                      updateGateFilter((prev) => ({
                        ...prev,
                        sort: event.target.value as ArchiveSortOption
                      }))
                    }
                  >
                    {(Object.entries(SORT_LABELS) as Array<[ArchiveSortOption, string]>).map(
                      ([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      )
                    )}
                  </select>
                  <span className="native-select-chevron" aria-hidden="true">
                    ⌄
                  </span>
                </div>
              </div>

              {/* Vietnamese Skin Toggle */}
              <div className="gate-control-block gate-control-block--switch">
                <span className="filter-gate-label">Đặc biệt</span>
                <div className="vietnamese-skin-filter">
                  <button
                    type="button"
                    role="switch"
                    className="vietnamese-skin-switch"
                    aria-checked={filters.vietnameseOnly}
                    aria-label="Chỉ xem skin Việt Nam"
                    onClick={() =>
                      updateGateFilter((prev) => ({
                        ...prev,
                        vietnameseOnly: !prev.vietnameseOnly
                      }))
                    }
                  >
                    <span className="vietnamese-skin-track" aria-hidden="true">
                      <span className="vietnamese-skin-knob"></span>
                    </span>
                    <span>Chỉ xem skin Việt Nam ({facets.vietnameseCount})</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Action Bar — single primary accent adapts to filter state */}
            <div className="filter-gate-actions">
              <div className="filter-gate-summary">
                {activeChips.length ? (
                  <div className="archive-active-chips">
                    {activeChips.map((chip) => (
                      <span key={chip.key} className="archive-active-chip">
                        {chip.badgeUrl ? (
                          <>
                            <img
                              className="rank-chip-badge-inline"
                              data-rank-tier={isWingedRank(chip.rankName || '') ? 'winged' : 'standard'}
                              src={chip.badgeUrl}
                              alt={chip.label}
                            />
                            <span className="sr-only">{chip.label}</span>
                          </>
                        ) : (
                          <span>{chip.label}</span>
                        )}
                        <button
                          type="button"
                          aria-label={`Xóa bộ lọc ${chip.label}`}
                          onClick={chip.clear}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <button
                      type="button"
                      className="archive-reset-btn"
                      onClick={() => {
                        firstSearchEffectRef.current = true;
                        setSearchDraft('');
                        updateGateFilter(() => DEFAULT_FILTERS);
                      }}
                    >
                      Đặt lại
                    </button>
                  </div>
                ) : (
                  <p className="filter-gate-hint">
                    Chọn ít nhất 1 tiêu chí ở trên để lọc — hoặc mở xem toàn bộ {facets.totalArtworks} tác phẩm như thư viện đầy đủ.
                  </p>
                )}
              </div>

              <div className="filter-gate-buttons">
                {filtersActive ? (
                  <>
                    <button
                      type="button"
                      className="gate-btn-secondary"
                      onClick={enterFullGallery}
                    >
                      Xem toàn bộ thư viện ({facets.totalArtworks})
                    </button>
                    <button
                      type="submit"
                      className="gate-btn-primary"
                      disabled={counting || liveCount === 0}
                    >
                      {counting
                        ? 'Đang đếm...'
                        : liveCount === 0
                          ? 'Không có tác phẩm phù hợp'
                          : `Xem ${liveCount} tác phẩm phù hợp →`}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="gate-btn-primary"
                    onClick={enterFullGallery}
                  >
                    Xem toàn bộ thư viện ({facets.totalArtworks}) →
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      </section>
    );
  }

  // =========================================================
  // MODE 2 & 3: ACTIVE RESULTS GALLERY ('filtered' | 'all')
  // =========================================================
  return (
    <>
      <div className="library-results-header">
        <div className="library-results-title">
          <h1>{mode === 'all' ? 'Toàn bộ thư viện' : 'Kết quả theo bộ lọc'}</h1>
          <span className="home-inline-count">
            {loading ? 'Đang tải...' : `${total} tác phẩm đang hiển thị`}
          </span>
        </div>
        <div className="library-results-actions">
          <button type="button" className="home-text-link is-button" onClick={returnToFilterGate}>
            ← Tạo bộ lọc mới
          </button>
          {mode === 'filtered' ? (
            <button type="button" className="gate-btn-secondary is-compact" onClick={enterFullGallery}>
              Xem toàn bộ {facets.totalArtworks} tác phẩm
            </button>
          ) : null}
        </div>
      </div>

      <section className="catalog" id="catalog" ref={dropdownRootRef}>
        <div className="filter-deck archive-filter-deck">
          <label className="search-wrap">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              autoComplete="off"
              placeholder="Tìm theo tên, nhân vật, hạng, credit..."
              aria-label="Tìm kiếm trong thư viện"
            />
          </label>

          <div className="select-row">
            {/* Native Champion Select */}
            <div className="gallery-filter-field">
              <label htmlFor="archive-champion-select">Nhân vật / Tướng</label>
              <div className="native-select-wrap">
                <select
                  id="archive-champion-select"
                  className="native-filter-select native-filter-select--compact"
                  value={filters.category}
                  onChange={(event) =>
                    updateLiveFilter((prev) => ({ ...prev, category: event.target.value }))
                  }
                >
                  <option value="all">Tất cả tướng</option>
                  {facets.categories.map((champ) => (
                    <option key={champ.name} value={champ.name}>
                      {champ.name} ({champ.count})
                    </option>
                  ))}
                </select>
                <span className="native-select-chevron" aria-hidden="true">
                  ⌄
                </span>
              </div>
            </div>

            {/* Graphical Rank Badge Dropdown */}
            <div className="gallery-filter-field">
              <span>Hạng skin</span>
              <div className={`gallery-filter-control${openDropdown === 'rank' ? ' is-open' : ''}`}>
                <button
                  type="button"
                  className="gallery-filter-trigger gallery-filter-trigger--rank"
                  aria-haspopup="listbox"
                  aria-expanded={openDropdown === 'rank'}
                  aria-label={filters.rank === 'all' ? 'Chọn hạng skin' : `Hạng skin: ${filters.rank}`}
                  onClick={() => setOpenDropdown(openDropdown === 'rank' ? null : 'rank')}
                >
                  <span className="gallery-filter-trigger-text">
                    {filters.rank === 'all' ? (
                      'Chọn hạng'
                    ) : rankBadgeLookup.get(filters.rank) ? (
                      <img
                        className="rank-filter-badge rank-filter-badge--sm"
                        data-rank-tier={isWingedRank(filters.rank) ? 'winged' : 'standard'}
                        src={rankBadgeLookup.get(filters.rank)}
                        alt={filters.rank}
                      />
                    ) : (
                      filters.rank
                    )}
                  </span>
                  <span className="gallery-filter-chevron" aria-hidden="true">
                    ⌄
                  </span>
                </button>
                <div className="gallery-filter-menu gallery-filter-menu--rank" role="listbox" aria-label="Lọc theo hạng skin">
                  {facets.ranks.map((r) => (
                    <button
                      key={r.name}
                      type="button"
                      className={`gallery-filter-option gallery-filter-option--rank${filters.rank === r.name ? ' is-active' : ''}`}
                      role="option"
                      aria-selected={filters.rank === r.name}
                      aria-label={`${r.name} (${r.count})`}
                      title={r.name}
                      onClick={() =>
                        updateLiveFilter((prev) => ({
                          ...prev,
                          rank: prev.rank === r.name ? 'all' : r.name
                        }))
                      }
                    >
                      {r.badgeUrl ? (
                        <img
                          className="rank-filter-badge rank-filter-badge--sm"
                          data-rank-tier={isWingedRank(r.name) ? 'winged' : 'standard'}
                          src={r.badgeUrl}
                          alt={r.name}
                        />
                      ) : (
                        <span>{r.name}</span>
                      )}
                      <span className="rank-option-count">({r.count})</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Native Credit Select */}
            <div className="gallery-filter-field">
              <label htmlFor="archive-credit-select">Credit ảnh</label>
              <div className="native-select-wrap">
                <select
                  id="archive-credit-select"
                  className="native-filter-select native-filter-select--compact"
                  value={filters.credit}
                  onChange={(event) =>
                    updateLiveFilter((prev) => ({ ...prev, credit: event.target.value }))
                  }
                >
                  <option value="all">Tất cả nghệ sĩ</option>
                  {facets.credits.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.count})
                    </option>
                  ))}
                </select>
                <span className="native-select-chevron" aria-hidden="true">
                  ⌄
                </span>
              </div>
            </div>

            {/* Native Sort Select */}
            <div className="gallery-filter-field">
              <label htmlFor="archive-sort-select">Sắp xếp</label>
              <div className="native-select-wrap">
                <select
                  id="archive-sort-select"
                  className="native-filter-select native-filter-select--compact"
                  value={filters.sort}
                  onChange={(event) =>
                    updateLiveFilter((prev) => ({
                      ...prev,
                      sort: event.target.value as ArchiveSortOption
                    }))
                  }
                >
                  {(Object.entries(SORT_LABELS) as Array<[ArchiveSortOption, string]>).map(
                    ([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    )
                  )}
                </select>
                <span className="native-select-chevron" aria-hidden="true">
                  ⌄
                </span>
              </div>
            </div>

            {/* Vietnamese Skin Switch */}
            <div className="vietnamese-skin-filter">
              <button
                type="button"
                role="switch"
                className="vietnamese-skin-switch"
                aria-checked={filters.vietnameseOnly}
                aria-label="Chỉ xem skin Việt Nam"
                onClick={() =>
                  updateLiveFilter((prev) => ({ ...prev, vietnameseOnly: !prev.vietnameseOnly }))
                }
              >
                <span className="vietnamese-skin-track" aria-hidden="true">
                  <span className="vietnamese-skin-knob"></span>
                </span>
                <span>Chỉ xem skin Việt Nam</span>
              </button>
            </div>
          </div>
        </div>

        <div className="results-line archive-results-bar">
          <div>
            <strong>{String(total).padStart(2, '0')}</strong>
            <span>{loading ? 'đang tải dữ liệu...' : 'tác phẩm đang hiển thị'}</span>
          </div>
          <div className="archive-active-chips">
            {activeChips.map((chip) => (
              <span key={chip.key} className="archive-active-chip">
                {chip.badgeUrl ? (
                  <>
                    <img
                      className="rank-chip-badge-inline"
                      data-rank-tier={isWingedRank(chip.rankName || '') ? 'winged' : 'standard'}
                      src={chip.badgeUrl}
                      alt={chip.label}
                    />
                    <span className="sr-only">{chip.label}</span>
                  </>
                ) : (
                  <span>{chip.label}</span>
                )}
                <button type="button" aria-label={`Xóa bộ lọc ${chip.label}`} onClick={chip.clear}>
                  ×
                </button>
              </span>
            ))}
            {activeChips.length > 0 ? (
              <button type="button" className="archive-reset-btn" onClick={returnToFilterGate}>
                Đặt lại bộ lọc
              </button>
            ) : null}
          </div>
        </div>

        {items.length ? (
          <div className="gallery-grid">
            {items.map((item, index) => (
              <ArtworkCard
                key={item.id}
                item={item}
                index={index}
                expanded={expandedId === item.id}
                pending={pendingId === item.id}
                onToggle={toggleCard}
                onOriginalReady={markOriginalReady}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            {loading ? 'Đang tải tác phẩm...' : 'Không tìm thấy tác phẩm phù hợp với bộ lọc hiện tại.'}
          </div>
        )}
      </section>
    </>
  );
}
