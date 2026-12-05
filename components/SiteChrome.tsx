'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/homepage/', label: 'Trang chủ', matches: ['/homepage'] },
  { href: '/character/', label: 'Thư viện', matches: ['/character', '/artworks'] },
  { href: '/champions', label: 'Tướng', matches: ['/champions'] },
  { href: '/skinlines/', label: 'Trang phục theo bộ', matches: ['/skinlines'] },
  { href: '/universes/', label: 'Dòng trang phục', matches: ['/universes'] },
  { href: '/about/', label: 'Giới thiệu', matches: ['/about'] },
  { href: '/news/', label: 'Tin tức', matches: ['/news'] },
  { href: '/blog/', label: 'Bài viết', matches: ['/blog'] }
] as const;

function isActivePath(pathname: string, prefixes: readonly string[]) {
  return prefixes.some(prefix => pathname === prefix || pathname === `${prefix}/` || pathname.startsWith(`${prefix}/`));
}

export function SiteHeader() {
  const pathname = usePathname() || '/homepage/';

  return <header className="site-header" id="top">
    <Link className="wordmark" href="/homepage/" aria-label="Trang chủ HYU PREMIUM">
      <img className="brand-mark" src="/icon.svg" width="64" height="64" alt="" aria-hidden="true" decoding="async" />
      HYU <span>PREMIUM</span>
    </Link>
    <nav aria-label="Điều hướng chính">
      {NAV_ITEMS.map(item => {
        const active = isActivePath(pathname, item.matches) || (item.href === '/homepage/' && pathname === '/');
        return <Link
          key={item.href}
          className={active ? 'active' : undefined}
          href={item.href}
          aria-current={active ? 'page' : undefined}
        >{item.label}</Link>;
      })}
    </nav>
  </header>;
}

export function SiteFooter() {
  return <footer>
    <Link className="wordmark" href="/homepage/">HYU <span>PREMIUM</span></Link>
    <div className="footer-links"><Link href="/homepage/">Trang chủ</Link><Link href="/champions">Tướng</Link><Link href="/character/">Thư viện</Link><Link href="/artworks/">Danh mục tác phẩm</Link><a href="#top">Lên đầu trang ↑</a></div>
  </footer>;
}
