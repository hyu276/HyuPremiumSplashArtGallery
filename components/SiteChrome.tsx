'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent
} from 'react';

type NavLinkItem = {
  href: string;
  label: string;
  mobileLabel?: string;
  description: string;
  matches: readonly string[];
};

type NavGroupItem = {
  id: 'collections' | 'community';
  label: string;
  matches: readonly string[];
  items: readonly NavLinkItem[];
};

const PRIMARY_LINKS: readonly NavLinkItem[] = [
  {
    href: '/homepage',
    label: 'Trang chủ',
    description: 'Tác phẩm tiêu biểu và lối vào nhanh',
    matches: ['/homepage']
  },
  {
    href: '/character',
    label: 'Thư viện',
    description: 'Tìm kiếm và lọc toàn bộ splash art',
    matches: ['/character', '/artworks']
  },
  {
    href: '/champions',
    label: 'Tướng',
    description: 'Duyệt trang phục theo từng nhân vật',
    matches: ['/champions']
  }
];

const NAV_GROUPS: readonly NavGroupItem[] = [
  {
    id: 'collections',
    label: 'Bộ sưu tập',
    matches: ['/skinlines', '/universes'],
    items: [
      {
        href: '/skinlines',
        label: 'Trang phục theo bộ',
        mobileLabel: 'Theo bộ',
        description: 'Xem các tướng cùng chung chủ đề skin',
        matches: ['/skinlines']
      },
      {
        href: '/universes',
        label: 'Dòng trang phục',
        mobileLabel: 'Vũ trụ',
        description: 'Khám phá các tuyến bối cảnh đa vũ trụ',
        matches: ['/universes']
      }
    ]
  },
  {
    id: 'community',
    label: 'Cộng đồng',
    matches: ['/news', '/blog', '/about'],
    items: [
      {
        href: '/news',
        label: 'Tin tức',
        description: 'Tác phẩm mới cập nhật gần đây',
        matches: ['/news']
      },
      {
        href: '/blog',
        label: 'Bài viết',
        description: 'Tuyển tập chuyên đề và hạng cao',
        matches: ['/blog']
      },
      {
        href: '/about',
        label: 'Giới thiệu',
        description: 'Câu chuyện Hyu Premium và đội ngũ',
        matches: ['/about']
      }
    ]
  }
];

const MOBILE_RAIL_LINKS: readonly NavLinkItem[] = [
  ...PRIMARY_LINKS,
  ...NAV_GROUPS[0].items,
  NAV_GROUPS[1].items[2]
];

const MOBILE_MORE_LINKS: readonly NavLinkItem[] = [
  NAV_GROUPS[1].items[0],
  NAV_GROUPS[1].items[1]
];

const QUICK_SHORTCUTS = [
  { href: '/character?vn=1', label: 'Skin Việt Nam' },
  { href: '/character?view=all', label: 'Toàn bộ thư viện' },
  { href: '/champions', label: 'Danh sách tướng' }
] as const;

const HEADER_HIDE_THRESHOLD = 72;
const SCROLL_DOWN_DELTA = 10;
const SCROLL_UP_DELTA = -8;
const HOVER_CLOSE_DELAY_MS = 130;
const DMCA_STATUS_URL =
  'https://www.dmca.com/Protection/Status.aspx?ID=07830616-d953-4cbb-952f-7754192a0ac0';
const DMCA_BADGE_IMAGE_URL =
  'https://images.dmca.com/Badges/dmca-badge-w250-2x1-04.png?ID=07830616-d953-4cbb-952f-7754192a0ac0';
const DMCA_HELPER_SCRIPT_URL =
  'https://images.dmca.com/Badges/DMCABadgeHelper.min.js';

function isActivePath(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) =>
      pathname === prefix ||
      pathname === `${prefix}/` ||
      pathname.startsWith(`${prefix}/`)
  );
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function useSmartHeaderScroll(isPaused: boolean, pathname: string) {
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const lastYRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setHidden(false);
    lastYRef.current = typeof window !== 'undefined' ? window.scrollY : 0;
  }, [pathname]);

  useEffect(() => {
    if (isPaused) setHidden(false);
  }, [isPaused]);

  useEffect(() => {
    document.documentElement.dataset.hyuHeaderHidden = hidden ? 'true' : 'false';
    return () => {
      delete document.documentElement.dataset.hyuHeaderHidden;
    };
  }, [hidden]);

  useEffect(() => {
    lastYRef.current = window.scrollY;
    setScrolled(window.scrollY > 12);

    const updateOnFrame = () => {
      rafRef.current = null;
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - lastYRef.current;
      lastYRef.current = currentY;
      setScrolled(currentY > 12);

      if (isPaused || currentY <= HEADER_HIDE_THRESHOLD) {
        setHidden(false);
        return;
      }
      if (delta > SCROLL_DOWN_DELTA) setHidden(true);
      else if (delta < SCROLL_UP_DELTA) setHidden(false);
    };

    const onScroll = () => {
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(updateOnFrame);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [isPaused]);

  return { hidden, scrolled };
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="8.75" cy="8.75" r="5.5" />
      <path d="M13 13l4.25 4.25" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg className="hyu-nav-chevron" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DesktopNavGroup({
  group,
  pathname,
  isOpen,
  onOpen,
  onClose
}: {
  group: NavGroupItem;
  pathname: string;
  isOpen: boolean;
  onOpen: (id: NavGroupItem['id']) => void;
  onClose: () => void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const active = isActivePath(pathname, group.matches);

  const clearTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const handleMouseEnter = () => {
    clearTimer();
    onOpen(group.id);
  };

  const handleMouseLeave = () => {
    clearTimer();
    closeTimerRef.current = window.setTimeout(onClose, HOVER_CLOSE_DELAY_MS);
  };

  const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      onOpen(group.id);
      window.requestAnimationFrame(() => firstLinkRef.current?.focus());
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      onClose();
    }
  };

  const handlePopoverKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      buttonRef.current?.focus();
    }
  };

  return (
    <div
      className={`hyu-nav-group${isOpen ? ' is-open' : ''}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        ref={buttonRef}
        type="button"
        className={`hyu-nav-item${active ? ' is-active' : ''}`}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-controls={`hyu-menu-${group.id}`}
        onClick={() => (isOpen ? onClose() : onOpen(group.id))}
        onKeyDown={handleTriggerKeyDown}
      >
        <span>{group.label}</span>
        <ChevronIcon />
      </button>
      <div
        id={`hyu-menu-${group.id}`}
        className="hyu-nav-popover"
        role="menu"
        aria-label={group.label}
        onKeyDown={handlePopoverKeyDown}
      >
        {group.items.map((item, index) => {
          const itemActive = isActivePath(pathname, item.matches);
          return (
            <Link
              key={item.href}
              ref={index === 0 ? firstLinkRef : undefined}
              href={item.href}
              role="menuitem"
              className={`hyu-popover-link${itemActive ? ' is-active' : ''}`}
              aria-current={itemActive ? 'page' : undefined}
              onClick={onClose}
            >
              <span className="hyu-popover-title">{item.label}</span>
              <span className="hyu-popover-desc">{item.description}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function QuickSearchForm({
  query,
  onQueryChange,
  onSubmit,
  inputRef
}: {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <form className="hyu-quick-form" role="search" onSubmit={onSubmit}>
      <SearchIcon />
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder="Tìm tướng, tên skin hoặc nghệ sĩ..."
        aria-label="Tìm kiếm tác phẩm"
      />
      {query ? (
        <button
          type="button"
          className="hyu-quick-clear"
          aria-label="Xóa từ khóa"
          onClick={() => {
            onQueryChange('');
            inputRef?.current?.focus();
          }}
        >
          ×
        </button>
      ) : null}
      <button type="submit" className="hyu-quick-submit">
        Tìm
      </button>
    </form>
  );
}

function MobileMoreMenu({
  pathname,
  isOpen,
  onToggle,
  onClose,
  triggerRef
}: {
  pathname: string;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const active = isActivePath(pathname, ['/news', '/blog']);

  return (
    <div className={`hyu-mobile-more${isOpen ? ' is-open' : ''}`}>
      <button
        ref={triggerRef}
        type="button"
        className={`hyu-mobile-more-trigger${active ? ' is-active' : ''}`}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-controls="hyu-mobile-more-menu"
        onClick={onToggle}
      >
        <span>Khác</span>
        <ChevronIcon />
      </button>
      {isOpen ? (
        <div
          id="hyu-mobile-more-menu"
          className="hyu-mobile-more-popover"
          role="menu"
          aria-label="Tin tức và bài viết"
        >
          {MOBILE_MORE_LINKS.map((item) => {
            const itemActive = isActivePath(pathname, item.matches);
            return (
              <Link
                key={item.href}
                href={item.href}
                role="menuitem"
                className={`hyu-popover-link${itemActive ? ' is-active' : ''}`}
                aria-current={itemActive ? 'page' : undefined}
                onClick={onClose}
              >
                <span className="hyu-popover-title">{item.label}</span>
                <span className="hyu-popover-desc">{item.description}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function MobileNavRail({ pathname }: { pathname: string }) {
  const railRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const activeLink = rail.querySelector<HTMLAnchorElement>('[aria-current="page"]');
    if (!activeLink) return;
    const targetLeft =
      activeLink.offsetLeft - rail.clientWidth / 2 + activeLink.offsetWidth / 2;
    rail.scrollTo({ left: Math.max(0, targetLeft), behavior: 'auto' });
  }, [pathname]);

  return (
    <nav ref={railRef} className="hyu-nav-mobile-rail" aria-label="Điều hướng nhanh">
      {MOBILE_RAIL_LINKS.map((item) => {
        const active =
          isActivePath(pathname, item.matches) ||
          (item.href === '/homepage' && pathname === '/');
        const text = item.mobileLabel || item.label;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`hyu-rail-pill${active ? ' is-active' : ''}`}
            aria-label={item.mobileLabel ? item.label : undefined}
            aria-current={active ? 'page' : undefined}
          >
            {text}
          </Link>
        );
      })}
    </nav>
  );
}

export function SiteHeader() {
  const pathname = usePathname() || '/homepage';
  const router = useRouter();
  const headerRef = useRef<HTMLElement>(null);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [openGroup, setOpenGroup] = useState<NavGroupItem['id'] | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [focusInside, setFocusInside] = useState(false);

  const isPaused = Boolean(openGroup || searchOpen || moreOpen || focusInside);
  const { hidden, scrolled } = useSmartHeaderScroll(isPaused, pathname);

  const closeAllPanels = useCallback(() => {
    setOpenGroup(null);
    setSearchOpen(false);
    setMoreOpen(false);
  }, []);

  useEffect(() => {
    closeAllPanels();
  }, [pathname, closeAllPanels]);

  useEffect(() => {
    if (!searchOpen) return;
    const frame = window.requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [searchOpen]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) {
        closeAllPanels();
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (searchOpen) {
          setSearchOpen(false);
          searchTriggerRef.current?.focus();
        } else if (moreOpen) {
          setMoreOpen(false);
          moreTriggerRef.current?.focus();
        } else if (openGroup) {
          setOpenGroup(null);
        }
        return;
      }

      const isSlash = event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey;
      const isCmdK = event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey);
      if ((isSlash && !isEditableElement(event.target)) || isCmdK) {
        event.preventDefault();
        setOpenGroup(null);
        setMoreOpen(false);
        setSearchOpen(true);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openGroup, searchOpen, moreOpen, closeAllPanels]);

  const handleQuickSearchSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const trimmed = searchQuery.trim();
      closeAllPanels();
      router.push(trimmed ? `/character?q=${encodeURIComponent(trimmed)}` : '/character');
    },
    [searchQuery, closeAllPanels, router]
  );

  const headerClass = `site-header${scrolled ? ' is-scrolled' : ''}${hidden ? ' is-hidden' : ''}`;

  return (
    <>
      <a className="hyu-skip-link" href="#hyu-content-start">
        Bỏ qua đến nội dung chính
      </a>
      <header
        ref={headerRef}
        className={headerClass}
        id="top"
        onFocusCapture={() => setFocusInside(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setFocusInside(false);
          }
        }}
      >
        <Link className="wordmark" href="/homepage" aria-label="Trang chủ Hyu Premium">
          <img
            className="brand-mark"
            src="/icon.svg"
            width="64"
            height="64"
            alt=""
            aria-hidden="true"
            decoding="async"
          />
          HYU <span>PREMIUM</span>
        </Link>

        <nav className="hyu-nav-desktop" aria-label="Điều hướng chính">
          {PRIMARY_LINKS.map((item) => {
            const active =
              isActivePath(pathname, item.matches) ||
              (item.href === '/homepage' && pathname === '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`hyu-nav-item${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
              </Link>
            );
          })}

          {NAV_GROUPS.map((group) => (
            <DesktopNavGroup
              key={group.id}
              group={group}
              pathname={pathname}
              isOpen={openGroup === group.id}
              onOpen={(id) => {
                setSearchOpen(false);
                setOpenGroup(id);
              }}
              onClose={() => setOpenGroup(null)}
            />
          ))}
        </nav>

        <div className="hyu-header-actions">
          <MobileMoreMenu
            pathname={pathname}
            isOpen={moreOpen}
            triggerRef={moreTriggerRef}
            onToggle={() => {
              setSearchOpen(false);
              setMoreOpen((prev) => !prev);
            }}
            onClose={() => setMoreOpen(false)}
          />

          <button
            ref={searchTriggerRef}
            type="button"
            className="hyu-search-trigger"
            aria-expanded={searchOpen}
            aria-controls="hyu-quick-search"
            aria-label="Tìm kiếm nhanh"
            onClick={() => {
              setOpenGroup(null);
              setMoreOpen(false);
              setSearchOpen((prev) => !prev);
            }}
          >
            <SearchIcon />
            <span className="hyu-search-label">Tìm kiếm</span>
            <kbd className="hyu-search-kbd" aria-hidden="true">/</kbd>
          </button>
        </div>

        <MobileNavRail pathname={pathname} />

        {searchOpen ? (
          <div
            id="hyu-quick-search"
            className="hyu-quick-search-panel"
            role="dialog"
            aria-label="Tìm kiếm nhanh trong thư viện"
          >
            <QuickSearchForm
              query={searchQuery}
              onQueryChange={setSearchQuery}
              onSubmit={handleQuickSearchSubmit}
              inputRef={searchInputRef}
            />
            <div className="hyu-quick-shortcuts">
              {QUICK_SHORTCUTS.map((shortcut) => (
                <Link
                  key={shortcut.href}
                  href={shortcut.href}
                  className="hyu-quick-chip"
                  onClick={closeAllPanels}
                >
                  {shortcut.label}
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </header>
      <span id="hyu-content-start" className="hyu-skip-anchor" tabIndex={-1} />
    </>
  );
}

export function SiteFooter() {
  const pathname = usePathname() || '/homepage';
  const [dmcaHref, setDmcaHref] = useState(DMCA_STATUS_URL);

  useEffect(() => {
    setDmcaHref(`${DMCA_STATUS_URL}&refurl=${encodeURIComponent(window.location.href)}`);
  }, [pathname]);

  return (
    <footer>
      <Link className="wordmark" href="/homepage">
        HYU <span>PREMIUM</span>
      </Link>
      <a
        href={dmcaHref}
        target="_blank"
        rel="noopener noreferrer"
        title="DMCA.com Protection Status"
        className="dmca-badge"
      >
        <img
          src={DMCA_BADGE_IMAGE_URL}
          width={250}
          height={125}
          alt="DMCA.com Protection Status"
          loading="lazy"
          decoding="async"
        />
      </a>
      <div className="footer-links">
        <Link href="/homepage">Trang chủ</Link>
        <Link href="/champions">Tướng</Link>
        <Link href="/character">Thư viện</Link>
        <Link href="/artworks">Danh mục tác phẩm</Link>
        <a href="#top">Lên đầu trang ↑</a>
      </div>
      <script src={DMCA_HELPER_SCRIPT_URL} async />
    </footer>
  );
}
