'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import ArtworkCard from '@/components/ArtworkCard';
import {
  type ArchiveSortOption,
  type Artwork,
  type FacetCount,
  type FilterFacetData
} from '@/lib/catalogue';

export type LibraryViewMode = 'gate' | 'filtered' | 'all';
export type BatchSizeOption = number | 'all';

const STEP_SIZE = 50;

function buildStepStops(maxCount: number, step = STEP_SIZE): number[] {
  const safeMax = Math.max(1, Math.floor(maxCount));
  if (safeMax <= step) return [safeMax];
  const stops: number[] = [];
  for (let value = step; value < safeMax; value += step) {
    stops.push(value);
  }
  stops.push(safeMax);
  return stops;
}

function findClosestStopIndex(stops: number[], target: number): number {
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < stops.length; i += 1) {
    const diff = Math.abs(stops[i] - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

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
  initialBatchSize?: BatchSizeOption;
  initialHasMore?: boolean;
  facets: FilterFacetData;
  initialFacets?: FilterFacetData;
};

function renderFacetOptions(options: FacetCount[], selectedValue: string) {
  const available = options.filter((o) => o.count > 0 || o.name === selectedValue);
  const unavailable = options.filter((o) => o.count === 0 && o.name !== selectedValue);
  if (unavailable.length === 0) {
    return available.map((o) => (
      <option key={o.name} value={o.name}>
        {o.name} ({o.count})
      </option>
    ));
  }
  return (
    <>
      {available.length > 0 ? (
        <optgroup label={`Phù hợp (${available.length})`}>
          {available.map((o) => (
            <option key={o.name} value={o.name}>
              {o.name} ({o.count})
            </option>
          ))}
        </optgroup>
      ) : null}
      <optgroup label={`Không phù hợp (${unavailable.length})`}>
        {unavailable.map((o) => (
          <option key={o.name} value={o.name} disabled>
            {o.name} (0)
          </option>
        ))}
      </optgroup>
    </>
  );
}

function formatFacetRatio(options: FacetCount[]): string {
  const availCount = options.filter((o) => o.count > 0).length;
  return availCount < options.length ? `${availCount}/${options.length}` : String(options.length);
}

function isWingedRank(name: string): boolean {
  const norm = String(name || '').trim().toLowerCase();
  return norm === 'sss+' || norm === 'sss+ tối thượng' || norm === 'sss+ ultimate';
}

function ChevronIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2.5 4.25L6 7.75L9.5 4.25"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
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

function syncUrl(mode: LibraryViewMode, filters: LibraryFilterState, batchSize: BatchSizeOption) {
  if (mode === 'gate') {
    window.history.replaceState({}, '', '/character/');
    return;
  }
  if (mode === 'all') {
    const params = new URLSearchParams();
    params.set('view', 'all');
    if (filters.sort !== 'newest') params.set('sort', filters.sort);
    if (batchSize !== 50) params.set('limit', String(batchSize));
    window.history.replaceState({}, '', `/character/?${params.toString()}`);
    return;
  }
  const extra: Record<string, string> = batchSize !== 50 ? { limit: String(batchSize) } : {};
  const qs = buildQueryParams(filters, extra);
  window.history.replaceState({}, '', qs ? `/character/?${qs}` : '/character/');
}

export default function CharacterLibraryClient({
  initialMode,
  initialItems,
  initialTotal,
  initialFilters,
  initialBatchSize = 50,
  initialHasMore = false,
  facets,
  initialFacets
}: CharacterLibraryClientProps) {
  const [mode, setMode] = useState<LibraryViewMode>(initialMode);
  const [filters, setFilters] = useState<LibraryFilterState>(initialFilters);
  const [searchDraft, setSearchDraft] = useState(initialFilters.query);
  const [batchSize, setBatchSize] = useState<BatchSizeOption>(initialBatchSize);
  const [toolbarSliderDraft, setToolbarSliderDraft] = useState<number | null>(null);
  const [loadMoreStep, setLoadMoreStep] = useState<number>(() =>
    typeof initialBatchSize === 'number' ? initialBatchSize : STEP_SIZE
  );
  const [dynamicFacets, setDynamicFacets] = useState<FilterFacetData>(initialFacets ?? facets);

  // Live preview count while in Filter Builder Gate
  const [liveCount, setLiveCount] = useState(initialTotal);
  const [counting, setCounting] = useState(false);

  // Rendered artworks + incremental pagination state
  const [items, setItems] = useState<Artwork[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Collapsible filter drawer in active library mode
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Inline expanded artwork state
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const fetchSeqRef = useRef(0);
  const countSeqRef = useRef(0);
  const toolbarDebounceRef = useRef<number | null>(null);

  const filtersActive = useMemo(() => hasActiveFilters(filters), [filters]);
  const rankBadgeLookup = useMemo(
    () => new Map(facets.ranks.map((r) => [r.name, r.badgeUrl])),
    [facets.ranks]
  );

  // Preview exact matching count + cross-filtered facets inside Filter Gate
  const fetchLiveCount = useCallback(
    async (nextFilters: LibraryFilterState) => {
      if (!hasActiveFilters(nextFilters)) {
        setLiveCount(facets.totalArtworks);
        setDynamicFacets(facets);
        setCounting(false);
        return;
      }
      const seq = ++countSeqRef.current;
      setCounting(true);
      try {
        const qs = buildQueryParams(nextFilters, { countOnly: '1' });
        const res = await fetch(`/api/artworks/?${qs}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { total: number; facets?: FilterFacetData };
        if (seq !== countSeqRef.current) return;
        setLiveCount(data.total);
        if (data.facets) setDynamicFacets(data.facets);
      } catch (err) {
        console.error('Failed to preview count:', err);
      } finally {
        if (seq === countSeqRef.current) setCounting(false);
      }
    },
    [facets]
  );

  // Fetch sliced batch via exact offset (or all) for 'filtered' or 'all' mode
  const fetchGalleryItems = useCallback(
    async (
      targetMode: 'filtered' | 'all',
      nextFilters: LibraryFilterState,
      targetLimit: BatchSizeOption,
      offset = 0,
      append = false
    ) => {
      const seq = ++fetchSeqRef.current;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setExpandedId(null);
        setPendingId(null);
      }
      try {
        const effectiveFilters =
          targetMode === 'all'
            ? { ...DEFAULT_FILTERS, sort: nextFilters.sort }
            : nextFilters;
        const pageParams: Record<string, string> =
          targetLimit === 'all'
            ? { all: '1' }
            : { offset: String(offset), limit: String(targetLimit) };
        const qs = buildQueryParams(effectiveFilters, pageParams);
        const res = await fetch(`/api/artworks/?${qs}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          total: number;
          page: number;
          limit: number;
          hasMore: boolean;
          facets?: FilterFacetData;
          items: Artwork[];
        };
        if (seq !== fetchSeqRef.current) return;

        if (append) {
          setItems((prev) => {
            const seen = new Set(prev.map((item) => item.id));
            return [...prev, ...data.items.filter((item) => !seen.has(item.id))];
          });
        } else {
          setItems(data.items);
          if (targetMode === 'all') {
            setDynamicFacets(facets);
          } else if (data.facets) {
            setDynamicFacets(data.facets);
          }
        }
        setTotal(data.total);
        setLiveCount(data.total);
        setHasMore(Boolean(data.hasMore));
      } catch (err) {
        console.error('Failed to fetch artworks:', err);
      } finally {
        if (seq === fetchSeqRef.current) {
          if (append) setLoadingMore(false);
          else setLoading(false);
        }
      }
    },
    [facets]
  );

  // Update draft filters inside Filter Gate
  const updateGateFilter = useCallback(
    (updater: (prev: LibraryFilterState) => LibraryFilterState) => {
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
      setFilters((prev) => {
        const next = updater(prev);
        const nextMode: LibraryViewMode = hasActiveFilters(next) ? 'filtered' : 'all';
        setMode(nextMode);
        syncUrl(nextMode, next, batchSize);
        void fetchGalleryItems(nextMode, next, batchSize, 0, false);
        return next;
      });
    },
    [batchSize, fetchGalleryItems]
  );

  // Debounce search input depending on active mode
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
    if (!drawerOpen) return;
    const isMobileViewport =
      typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches;
    const prevOverflow = document.body.style.overflow;
    if (isMobileViewport) {
      document.body.style.overflow = 'hidden';
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (isMobileViewport) {
        document.body.style.overflow = prevOverflow;
      }
    };
  }, [drawerOpen]);

  useEffect(() => {
    return () => {
      if (toolbarDebounceRef.current !== null) {
        window.clearTimeout(toolbarDebounceRef.current);
      }
    };
  }, []);

  const enterFilteredGallery = (event?: React.FormEvent) => {
    event?.preventDefault();
    const nextFilters = { ...filters, query: searchDraft };
    setFilters(nextFilters);
    const nextMode: 'filtered' | 'all' = hasActiveFilters(nextFilters) ? 'filtered' : 'all';
    setMode(nextMode);
    setDrawerOpen(false);
    syncUrl(nextMode, nextFilters, batchSize);
    void fetchGalleryItems(nextMode, nextFilters, batchSize, 0, false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const enterFullGallery = () => {
    const nextFilters: LibraryFilterState = { ...DEFAULT_FILTERS, sort: filters.sort };
    firstSearchEffectRef.current = true;
    setSearchDraft('');
    setToolbarSliderDraft(null);
    setFilters(nextFilters);
    setDynamicFacets(facets);
    setDrawerOpen(false);
    setMode('all');
    syncUrl('all', nextFilters, batchSize);
    void fetchGalleryItems('all', nextFilters, batchSize, 0, false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const returnToFilterGate = () => {
    firstSearchEffectRef.current = true;
    if (toolbarDebounceRef.current !== null) {
      window.clearTimeout(toolbarDebounceRef.current);
      toolbarDebounceRef.current = null;
    }
    setSearchDraft('');
    setToolbarSliderDraft(null);
    setFilters(DEFAULT_FILTERS);
    setDynamicFacets(facets);
    setItems([]);
    setTotal(facets.totalArtworks);
    setLiveCount(facets.totalArtworks);
    setHasMore(false);
    setExpandedId(null);
    setPendingId(null);
    setDrawerOpen(false);
    setMode('gate');
    syncUrl('gate', DEFAULT_FILTERS, batchSize);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetActiveFiltersOnly = () => {
    firstSearchEffectRef.current = true;
    setSearchDraft('');
    updateLiveFilter((prev) => ({ ...DEFAULT_FILTERS, sort: prev.sort }));
  };

  const commitTopBatchSize = useCallback(
    (selectedCount: number, maxCount: number) => {
      if (toolbarDebounceRef.current !== null) {
        window.clearTimeout(toolbarDebounceRef.current);
        toolbarDebounceRef.current = null;
      }
      const nextBatch: BatchSizeOption = selectedCount >= maxCount ? 'all' : selectedCount;
      setToolbarSliderDraft(null);
      setBatchSize(nextBatch);
      setLoadMoreStep(nextBatch === 'all' ? maxCount : nextBatch);
      if (mode === 'all' || mode === 'filtered') {
        syncUrl(mode, filters, nextBatch);
        void fetchGalleryItems(mode, filters, nextBatch, 0, false);
      }
    },
    [fetchGalleryItems, filters, mode]
  );

  const handleLoadMore = () => {
    const remaining = Math.max(0, total - items.length);
    if (loading || loadingMore || !hasMore || remaining === 0) return;
    const activeMode: 'filtered' | 'all' = mode === 'all' ? 'all' : 'filtered';
    const moreStops = buildStepStops(remaining, STEP_SIZE);
    const idx = findClosestStopIndex(moreStops, Math.min(loadMoreStep, remaining));
    const countToLoad = moreStops[idx] ?? remaining;
    void fetchGalleryItems(activeMode, filters, countToLoad, items.length, true);
  };

  const handleShowAllRemaining = () => {
    const remaining = Math.max(0, total - items.length);
    if (loading || loadingMore || remaining === 0) return;
    const activeMode: 'filtered' | 'all' = mode === 'all' ? 'all' : 'filtered';
    void fetchGalleryItems(activeMode, filters, remaining, items.length, true);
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

  const activeFilterCount = activeChips.length;
  const remainingCount = Math.max(0, total - items.length);
  const progressPct = total > 0 ? Math.min(100, Math.round((items.length / total) * 100)) : 0;

  const availCategoryCount = dynamicFacets.categories.filter((o) => o.count > 0).length;
  const availCreditCount = dynamicFacets.credits.filter((o) => o.count > 0).length;
  const availUniverseCount = dynamicFacets.universes.filter((o) => o.count > 0).length;
  const categoryDisabled = availCategoryCount === 0 && filters.category === 'all';
  const creditDisabled = availCreditCount === 0 && filters.credit === 'all';
  const universeDisabled = availUniverseCount === 0 && filters.universe === 'all';
  const vnUnavailable = dynamicFacets.vietnameseCount === 0 && !filters.vietnameseOnly;

  // Discrete step-50 range slider values for initial batch size (mode === 'all')
  const topMax = Math.max(1, total || facets.totalArtworks);
  const topStops = useMemo(() => buildStepStops(topMax, STEP_SIZE), [topMax]);
  const committedTopTarget = batchSize === 'all' ? topMax : Math.min(batchSize, topMax);
  const topDisplayTarget = toolbarSliderDraft ?? committedTopTarget;
  const topSliderIdx = findClosestStopIndex(topStops, topDisplayTarget);
  const topDisplayVal = topStops[topSliderIdx] ?? topMax;
  const isTopMax = topDisplayVal >= topMax;
  const topPct =
    topStops.length > 1 ? Math.round((topSliderIdx / (topStops.length - 1)) * 100) : 100;

  // Discrete step-50 range slider values for incremental "Xem thêm" step
  const moreStops = useMemo(() => buildStepStops(remainingCount, STEP_SIZE), [remainingCount]);
  const effectiveMoreIdx =
    loadMoreStep >= remainingCount
      ? Math.max(0, moreStops.length - 1)
      : findClosestStopIndex(moreStops, Math.min(loadMoreStep, remainingCount));
  const selectedMoreStep = moreStops[effectiveMoreIdx] ?? remainingCount;
  const isMoreMax = selectedMoreStep >= remainingCount;
  const morePct =
    moreStops.length > 1 ? Math.round((effectiveMoreIdx / (moreStops.length - 1)) * 100) : 100;

  // =========================================================
  // MODE 1: CALM, UNIFIED FILTER BUILDER GATE (/character/)
  // =========================================================
  if (mode === 'gate') {
    return (
      <section className="filter-gate" aria-label="Tạo bộ lọc thư viện">
        <div className="filter-gate-inner">
          <div className="filter-gate-head">
            <div className="filter-gate-intro">
              <div className="hero-kicker">
                <i></i> THƯ VIỆN SPLASH ART
              </div>
              <h1>
                Khám phá <em>thư viện.</em>
              </h1>
            </div>

            <div className="filter-gate-counter-group">
              {filtersActive ? (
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
              ) : null}
              <div className="filter-gate-counter" aria-live="polite">
                <span key={counting ? 'counting' : liveCount} className="filter-gate-counter-value">
                  {counting ? '…' : String(liveCount).padStart(2, '0')}
                </span>
                <span className="filter-gate-counter-label">
                  {filtersActive ? 'tác phẩm phù hợp' : 'tác phẩm'}
                </span>
              </div>
            </div>
          </div>

          <form className="filter-gate-panel" onSubmit={enterFilteredGallery}>
            {/* Band 1: Unified Search Bar + Primary Submit */}
            <div className="filter-gate-band">
              <label className="filter-gate-label" htmlFor="gate-search-input">
                Tìm kiếm từ khóa
              </label>
              <div className="filter-gate-search-bar">
                <span className="filter-gate-search-icon" aria-hidden="true">
                  ⌕
                </span>
                <input
                  id="gate-search-input"
                  type="search"
                  value={searchDraft}
                  onChange={(event) => setSearchDraft(event.target.value)}
                  autoComplete="off"
                  placeholder="Tìm tên skin, tướng, nghệ sĩ..."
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
                <button
                  type="submit"
                  className={`gate-search-submit${filtersActive ? ' is-primary' : ''}`}
                  disabled={counting || (filtersActive && liveCount === 0)}
                >
                  {counting
                    ? 'Đang đếm...'
                    : filtersActive
                      ? liveCount === 0
                        ? 'Không có kết quả'
                        : `Xem ${liveCount} ảnh →`
                      : 'Tìm kiếm'}
                </button>
              </div>
            </div>

            {/* Band 2: Graphical Rank Badges */}
            <div className="filter-gate-band">
              <span className="filter-gate-label">Hạng skin</span>
              <div className="filter-gate-rank-chips" role="group" aria-label="Chọn hạng skin">
                {dynamicFacets.ranks.map((r) => {
                  const unavailable = r.count === 0 && filters.rank !== r.name;
                  return (
                    <button
                      key={r.name}
                      type="button"
                      disabled={unavailable}
                      aria-disabled={unavailable}
                      className={`gate-chip gate-chip--rank${filters.rank === r.name ? ' is-selected' : ''}${unavailable ? ' is-unavailable' : ''}`}
                      aria-pressed={filters.rank === r.name}
                      aria-label={`${r.name} (${r.count} tác phẩm)`}
                      title={unavailable ? `${r.name} (0 tác phẩm phù hợp)` : r.name}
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
                  );
                })}
              </div>
            </div>

            {/* Band 3: 4 Equal Native Select Columns */}
            <div className="filter-gate-band filter-gate-selects-grid">
              <div className="gate-control-block">
                <label className="filter-gate-label" htmlFor="gate-champion-select">
                  Nhân vật / Tướng ({formatFacetRatio(dynamicFacets.categories)})
                </label>
                <div className="native-select-wrap">
                  <select
                    id="gate-champion-select"
                    className={`native-filter-select${categoryDisabled ? ' is-unavailable' : ''}`}
                    disabled={categoryDisabled}
                    value={filters.category}
                    onChange={(event) =>
                      updateGateFilter((prev) => ({ ...prev, category: event.target.value }))
                    }
                  >
                    <option value="all">
                      {categoryDisabled ? 'Không có tướng phù hợp' : 'Tất cả tướng'}
                    </option>
                    {renderFacetOptions(dynamicFacets.categories, filters.category)}
                  </select>
                  <span className="native-select-chevron" aria-hidden="true">
                    <ChevronIcon />
                  </span>
                </div>
              </div>

              <div className="gate-control-block">
                <label className="filter-gate-label" htmlFor="gate-credit-select">
                  Credit ảnh ({formatFacetRatio(dynamicFacets.credits)})
                </label>
                <div className="native-select-wrap">
                  <select
                    id="gate-credit-select"
                    className={`native-filter-select${creditDisabled ? ' is-unavailable' : ''}`}
                    disabled={creditDisabled}
                    value={filters.credit}
                    onChange={(event) =>
                      updateGateFilter((prev) => ({ ...prev, credit: event.target.value }))
                    }
                  >
                    <option value="all">
                      {creditDisabled ? 'Không có nghệ sĩ phù hợp' : 'Tất cả nghệ sĩ'}
                    </option>
                    {renderFacetOptions(dynamicFacets.credits, filters.credit)}
                  </select>
                  <span className="native-select-chevron" aria-hidden="true">
                    <ChevronIcon />
                  </span>
                </div>
              </div>

              <div className="gate-control-block">
                <label className="filter-gate-label" htmlFor="gate-universe-select">
                  Dòng trang phục ({formatFacetRatio(dynamicFacets.universes)})
                </label>
                <div className="native-select-wrap">
                  <select
                    id="gate-universe-select"
                    className={`native-filter-select${universeDisabled ? ' is-unavailable' : ''}`}
                    disabled={universeDisabled}
                    value={filters.universe}
                    onChange={(event) =>
                      updateGateFilter((prev) => ({ ...prev, universe: event.target.value }))
                    }
                  >
                    <option value="all">
                      {universeDisabled ? 'Không có dòng phù hợp' : 'Tất cả dòng'}
                    </option>
                    {renderFacetOptions(dynamicFacets.universes, filters.universe)}
                  </select>
                  <span className="native-select-chevron" aria-hidden="true">
                    <ChevronIcon />
                  </span>
                </div>
              </div>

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
                    <ChevronIcon />
                  </span>
                </div>
              </div>
            </div>

            {/* Band 4: Footer Bar (VN Switch + Batch Size + View All CTA) */}
            <div className="filter-gate-footer">
              <div className="vietnamese-skin-filter">
                <button
                  type="button"
                  role="switch"
                  disabled={vnUnavailable}
                  aria-disabled={vnUnavailable}
                  className={`vietnamese-skin-switch${vnUnavailable ? ' is-unavailable' : ''}`}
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
                  <span>Chỉ xem skin Việt Nam ({dynamicFacets.vietnameseCount})</span>
                </button>
              </div>

              <div className="gate-full-library-group">
                <button
                  type="button"
                  className={filtersActive ? 'gate-btn-secondary' : 'gate-btn-primary'}
                  onClick={enterFullGallery}
                >
                  Xem toàn bộ thư viện ({facets.totalArtworks})
                </button>
              </div>
            </div>
          </form>
        </div>

        <div className="gate-mobile-sticky-bar">
          <div className="gate-mobile-sticky-count">
            <strong>{counting ? '…' : String(liveCount).padStart(2, '0')}</strong>
            <span>{filtersActive ? 'phù hợp' : 'tác phẩm'}</span>
          </div>
          {filtersActive ? (
            <button
              type="button"
              className="gate-btn-primary"
              disabled={counting || liveCount === 0}
              onClick={() => enterFilteredGallery()}
            >
              {counting
                ? 'Đang đếm...'
                : liveCount === 0
                  ? 'Không có kết quả'
                  : `Xem ${liveCount} ảnh →`}
            </button>
          ) : (
            <button type="button" className="gate-btn-primary" onClick={enterFullGallery}>
              Xem toàn bộ ({facets.totalArtworks})
            </button>
          )}
        </div>
      </section>
    );
  }

  // =========================================================
  // MODE 2 & 3: AIRY 2-TIER COMMAND BAR + PAGINATED GALLERY
  // =========================================================
  return (
    <>
      <div className="library-results-header">
        <div className="library-results-title">
          <h1>{mode === 'all' ? 'Toàn bộ thư viện' : 'Kết quả theo bộ lọc'}</h1>
          <span className="home-inline-count" aria-live="polite">
            {loading
              ? 'Đang tải...'
              : `Đang hiển thị ${items.length} / ${total} tác phẩm`}
          </span>
        </div>
        <div className="library-results-actions">
          {mode === 'all' && topStops.length > 1 ? (
            <div className="archive-batch-slider-control">
              <label className="archive-batch-label" htmlFor="archive-batch-slider">
                Mức hiển thị:
              </label>
              <input
                id="archive-batch-slider"
                type="range"
                className="hyu-range-slider"
                min={0}
                max={topStops.length - 1}
                step={1}
                value={topSliderIdx}
                style={{ '--range-pct': `${topPct}%` } as CSSProperties}
                aria-label="Số ảnh hiển thị ban đầu"
                aria-valuetext={isTopMax ? `Tất cả ${topMax} ảnh` : `${topDisplayVal} ảnh`}
                onChange={(event) => {
                  const nextVal = topStops[Number(event.target.value)] ?? topMax;
                  setToolbarSliderDraft(nextVal);
                  if (toolbarDebounceRef.current !== null) {
                    window.clearTimeout(toolbarDebounceRef.current);
                  }
                  toolbarDebounceRef.current = window.setTimeout(() => {
                    commitTopBatchSize(nextVal, topMax);
                  }, 160);
                }}
              />
              <span className="archive-batch-value">
                {isTopMax ? `Tất cả (${topMax})` : `${topDisplayVal} ảnh`}
              </span>
            </div>
          ) : null}

          <button type="button" className="home-text-link is-button" onClick={returnToFilterGate}>
            ← Tạo bộ lọc mới
          </button>
          {mode === 'filtered' ? (
            <button type="button" className="gate-btn-secondary is-compact" onClick={enterFullGallery}>
              Xem toàn bộ ({facets.totalArtworks})
            </button>
          ) : null}
        </div>
      </div>

      <section className="catalog" id="catalog">
        <div className="filter-deck archive-filter-deck">
          {/* Primary Toolbar Row */}
          <div className="archive-toolbar-primary">
            <label className="search-wrap archive-search-wrap">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                autoComplete="off"
                placeholder="Tìm theo tên, nhân vật, hạng, credit..."
                aria-label="Tìm kiếm trong thư viện"
              />
              {searchDraft ? (
                <button
                  type="button"
                  className="filter-gate-clear-input"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => {
                    firstSearchEffectRef.current = true;
                    setSearchDraft('');
                    updateLiveFilter((prev) => ({ ...prev, query: '' }));
                  }}
                >
                  ×
                </button>
              ) : null}
            </label>

            <div className="archive-toolbar-controls">
              <button
                type="button"
                className={`archive-filter-toggle${drawerOpen ? ' is-open' : ''}${activeFilterCount > 0 ? ' has-filters' : ''}`}
                aria-expanded={drawerOpen}
                aria-controls="archive-filter-drawer"
                onClick={() => setDrawerOpen((prev) => !prev)}
              >
                <svg
                  className="archive-filter-icon"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M2 3.5h12M4.5 8h7M6.5 12.5h3"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
                <span>Bộ lọc</span>
                {activeFilterCount > 0 ? (
                  <span className="filter-count-pill">{activeFilterCount}</span>
                ) : null}
                <span className="archive-toggle-chevron" aria-hidden="true">
                  <ChevronIcon />
                </span>
              </button>

              <div className="native-select-wrap archive-toolbar-select">
                <select
                  id="archive-sort-select"
                  className="native-filter-select native-filter-select--toolbar"
                  aria-label="Sắp xếp"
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
                        Sắp xếp: {label}
                      </option>
                    )
                  )}
                </select>
                <span className="native-select-chevron" aria-hidden="true">
                  <ChevronIcon />
                </span>
              </div>
            </div>
          </div>

          {/* Collapsible Filter Drawer (Desktop inline, Mobile Bottom Sheet) */}
          {drawerOpen ? (
            <>
              <div
                className="archive-drawer-backdrop"
                aria-hidden="true"
                onClick={() => setDrawerOpen(false)}
              />
              <div
                id="archive-filter-drawer"
                className="archive-filter-drawer"
                role="region"
                aria-label="Bộ lọc chi tiết"
              >
                <div className="archive-drawer-mobile-head">
                  <strong>Bộ lọc chi tiết</strong>
                  <button
                    type="button"
                    className="archive-drawer-close"
                    aria-label="Đóng bộ lọc"
                    onClick={() => setDrawerOpen(false)}
                  >
                    ×
                  </button>
                </div>

                <div className="archive-drawer-body">
                  <div className="archive-drawer-row">
                    <span className="filter-gate-label">Hạng skin</span>
                    <div className="filter-gate-rank-chips" role="group" aria-label="Lọc theo hạng skin">
                      {dynamicFacets.ranks.map((r) => {
                        const unavailable = r.count === 0 && filters.rank !== r.name;
                        return (
                          <button
                            key={r.name}
                            type="button"
                            disabled={unavailable}
                            aria-disabled={unavailable}
                            className={`gate-chip gate-chip--rank${filters.rank === r.name ? ' is-selected' : ''}${unavailable ? ' is-unavailable' : ''}`}
                            aria-pressed={filters.rank === r.name}
                            aria-label={`${r.name} (${r.count})`}
                            title={unavailable ? `${r.name} (0 tác phẩm phù hợp)` : r.name}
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
                              r.name
                            )}
                            <span className="rank-chip-count">{r.count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="archive-drawer-grid">
                    <div className="gallery-filter-field">
                      <label htmlFor="archive-champion-select">
                        Nhân vật / Tướng ({formatFacetRatio(dynamicFacets.categories)})
                      </label>
                      <div className="native-select-wrap">
                        <select
                          id="archive-champion-select"
                          className={`native-filter-select${categoryDisabled ? ' is-unavailable' : ''}`}
                          disabled={categoryDisabled}
                          value={filters.category}
                          onChange={(event) =>
                            updateLiveFilter((prev) => ({ ...prev, category: event.target.value }))
                          }
                        >
                          <option value="all">
                            {categoryDisabled ? 'Không có tướng phù hợp' : 'Tất cả tướng'}
                          </option>
                          {renderFacetOptions(dynamicFacets.categories, filters.category)}
                        </select>
                        <span className="native-select-chevron" aria-hidden="true">
                          <ChevronIcon />
                        </span>
                      </div>
                    </div>

                    <div className="gallery-filter-field">
                      <label htmlFor="archive-credit-select">
                        Credit ảnh ({formatFacetRatio(dynamicFacets.credits)})
                      </label>
                      <div className="native-select-wrap">
                        <select
                          id="archive-credit-select"
                          className={`native-filter-select${creditDisabled ? ' is-unavailable' : ''}`}
                          disabled={creditDisabled}
                          value={filters.credit}
                          onChange={(event) =>
                            updateLiveFilter((prev) => ({ ...prev, credit: event.target.value }))
                          }
                        >
                          <option value="all">
                            {creditDisabled ? 'Không có nghệ sĩ phù hợp' : 'Tất cả nghệ sĩ'}
                          </option>
                          {renderFacetOptions(dynamicFacets.credits, filters.credit)}
                        </select>
                        <span className="native-select-chevron" aria-hidden="true">
                          <ChevronIcon />
                        </span>
                      </div>
                    </div>

                    <div className="gallery-filter-field">
                      <label htmlFor="archive-universe-select">
                        Dòng trang phục ({formatFacetRatio(dynamicFacets.universes)})
                      </label>
                      <div className="native-select-wrap">
                        <select
                          id="archive-universe-select"
                          className={`native-filter-select${universeDisabled ? ' is-unavailable' : ''}`}
                          disabled={universeDisabled}
                          value={filters.universe}
                          onChange={(event) =>
                            updateLiveFilter((prev) => ({ ...prev, universe: event.target.value }))
                          }
                        >
                          <option value="all">
                            {universeDisabled ? 'Không có dòng phù hợp' : 'Tất cả dòng'}
                          </option>
                          {renderFacetOptions(dynamicFacets.universes, filters.universe)}
                        </select>
                        <span className="native-select-chevron" aria-hidden="true">
                          <ChevronIcon />
                        </span>
                      </div>
                    </div>

                    <div className="archive-drawer-vn-actions">
                      <button
                        type="button"
                        role="switch"
                        disabled={vnUnavailable}
                        aria-disabled={vnUnavailable}
                        className={`vietnamese-skin-switch${vnUnavailable ? ' is-unavailable' : ''}`}
                        aria-checked={filters.vietnameseOnly}
                        aria-label="Chỉ xem skin Việt Nam"
                        onClick={() =>
                          updateLiveFilter((prev) => ({ ...prev, vietnameseOnly: !prev.vietnameseOnly }))
                        }
                      >
                        <span className="vietnamese-skin-track" aria-hidden="true">
                          <span className="vietnamese-skin-knob"></span>
                        </span>
                        <span>Chỉ xem skin Việt Nam ({dynamicFacets.vietnameseCount})</span>
                      </button>

                      {activeFilterCount > 0 ? (
                        <button
                          type="button"
                          className="archive-reset-btn archive-reset-btn--desktop"
                          onClick={resetActiveFiltersOnly}
                        >
                          Đặt lại bộ lọc
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="archive-drawer-mobile-foot">
                  {activeFilterCount > 0 ? (
                    <button
                      type="button"
                      className="gate-btn-secondary is-compact"
                      onClick={resetActiveFiltersOnly}
                    >
                      Đặt lại
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="gate-btn-primary archive-sheet-apply-btn"
                    onClick={() => setDrawerOpen(false)}
                  >
                    {loading ? 'Đang lọc...' : `Xem ${total} kết quả`}
                  </button>
                </div>
              </div>
            </>
          ) : null}

          {/* Active Filter Pills Strip */}
          {activeChips.length > 0 ? (
            <div className="archive-active-strip">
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
                <button type="button" className="archive-reset-btn" onClick={resetActiveFiltersOnly}>
                  Đặt lại
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {items.length ? (
          <>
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

            {/* Progressive Batch Load-More Footer */}
            <div className="library-load-more-wrap">
              <div className="library-progress-meta">
                <span>
                  Đang hiển thị <strong>{items.length}</strong> / <strong>{total}</strong> tác phẩm
                </span>
                <span>{progressPct}%</span>
              </div>
              <div className="library-progress-track" aria-hidden="true">
                <div className="library-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>

              {hasMore ? (
                <>
                  {moreStops.length > 1 ? (
                    <div className="load-more-slider-box">
                      <div className="load-more-slider-head">
                        <label htmlFor="load-more-step-slider">Chọn số ảnh xem thêm</label>
                        <span className="load-more-slider-value">
                          {isMoreMax ? `+${remainingCount} ảnh (Tất cả)` : `+${selectedMoreStep} ảnh`}
                        </span>
                      </div>
                      <input
                        id="load-more-step-slider"
                        type="range"
                        className="hyu-range-slider hyu-range-slider--wide"
                        min={0}
                        max={moreStops.length - 1}
                        step={1}
                        value={effectiveMoreIdx}
                        style={{ '--range-pct': `${morePct}%` } as CSSProperties}
                        aria-label="Chọn số ảnh xem thêm"
                        aria-valuetext={
                          isMoreMax ? `${remainingCount} ảnh (tất cả)` : `${selectedMoreStep} ảnh`
                        }
                        onChange={(event) => {
                          const nextStep = moreStops[Number(event.target.value)] ?? remainingCount;
                          setLoadMoreStep(nextStep);
                        }}
                      />
                      <div className="load-more-slider-scale" aria-hidden="true">
                        <span>{moreStops[0]}</span>
                        {moreStops.length >= 4 ? (
                          <span>{moreStops[Math.floor(moreStops.length / 2)]}</span>
                        ) : null}
                        <span>Tối đa ({remainingCount})</span>
                      </div>
                    </div>
                  ) : null}

                  <div className="library-load-more-actions">
                    <button
                      type="button"
                      className="load-more-btn"
                      disabled={loadingMore}
                      onClick={handleLoadMore}
                    >
                      {loadingMore
                        ? 'Đang tải thêm...'
                        : isMoreMax
                          ? `Xem thêm ${remainingCount} ảnh (tất cả)`
                          : `Xem thêm ${selectedMoreStep} ảnh`}
                    </button>
                    {!isMoreMax ? (
                      <button
                        type="button"
                        className="load-all-btn"
                        disabled={loadingMore}
                        onClick={handleShowAllRemaining}
                      >
                        Hiển thị tất cả còn lại ({remainingCount})
                      </button>
                    ) : null}
                  </div>
                </>
              ) : (
                <p className="library-complete-note">
                  Đã hiển thị đầy đủ {total} tác phẩm
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="empty-state">
            {loading ? 'Đang tải tác phẩm...' : 'Không tìm thấy tác phẩm phù hợp với bộ lọc hiện tại.'}
          </div>
        )}
      </section>
    </>
  );
}
