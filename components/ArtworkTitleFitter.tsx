'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const SCOPED_ROOTS = '#catalog, #weekly-drops-section';
const SCOPED_TITLES = '#catalog .card-copy strong, #weekly-drops-section .card-copy strong';

function setTitleSize(title: HTMLElement, px: number) {
  const rounded = Math.max(7, Math.round(px * 10) / 10);
  title.style.fontSize = `${rounded}px`;
}

function fitArtworkTitle(title: HTMLElement) {
  const card = title.closest<HTMLElement>('.art-card');
  const copy = title.closest<HTMLElement>('.card-copy');
  if (!card || !copy) return;

  const normalized = (title.textContent || '').normalize('NFC');
  if (title.textContent !== normalized) title.textContent = normalized;

  title.style.removeProperty('font-size');
  title.style.removeProperty('letter-spacing');

  if (window.innerWidth <= 760) return;

  title.style.display = 'block';
  title.style.width = '100%';
  title.style.maxWidth = '100%';
  title.style.whiteSpace = 'nowrap';
  title.style.overflow = 'visible';
  title.style.textOverflow = 'clip';

  const available = Math.floor(copy.clientWidth);
  if (available <= 0) return;

  const maxSize = parseFloat(getComputedStyle(title).fontSize) || 24;
  const minSize = Math.min(maxSize, card.classList.contains('expanded') ? 24 : 11);

  setTitleSize(title, maxSize);
  if (title.scrollWidth <= available + 1) return;

  setTitleSize(title, minSize);
  if (title.scrollWidth > available + 1) {
    const ratio = available / title.scrollWidth;
    setTitleSize(title, minSize * ratio * 0.985);
    return;
  }

  let low = minSize;
  let high = maxSize;
  for (let i = 0; i < 9; i += 1) {
    const mid = (low + high) / 2;
    setTitleSize(title, mid);
    if (title.scrollWidth <= available + 1) low = mid;
    else high = mid;
  }
  setTitleSize(title, low - 0.15);
}

function fitArtworkTitles(root: ParentNode = document) {
  if (root instanceof HTMLElement && root.matches('.art-card')) {
    if (!root.closest(SCOPED_ROOTS)) return;
    root.querySelectorAll<HTMLElement>('.card-copy strong').forEach(fitArtworkTitle);
    return;
  }
  if (root instanceof HTMLElement && root.matches(SCOPED_ROOTS)) {
    root.querySelectorAll<HTMLElement>('.card-copy strong').forEach(fitArtworkTitle);
    return;
  }
  root.querySelectorAll<HTMLElement>(SCOPED_TITLES).forEach(fitArtworkTitle);
}

export default function ArtworkTitleFitter() {
  const pathname = usePathname();

  useEffect(() => {
    let frame = 0;
    let observer: MutationObserver | null = null;
    let containers: HTMLElement[] = [];
    let cancelled = false;

    const schedule = (root: ParentNode = document) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!cancelled) fitArtworkTitles(root);
      });
    };

    const onResize = () => schedule(document);
    const onFontsDone = () => schedule(document);
    const onTransitionEnd = (event: TransitionEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.matches('.card-copy')) return;
      if (event.propertyName !== 'left' && event.propertyName !== 'right') return;
      schedule((target.closest('.art-card') as HTMLElement | null) || document);
    };

    const attach = () => {
      if (cancelled) return;
      containers = Array.from(document.querySelectorAll<HTMLElement>(SCOPED_ROOTS));
      if (!containers.length) {
        frame = requestAnimationFrame(attach);
        return;
      }

      schedule(document);
      observer = new MutationObserver(() => schedule(document));
      containers.forEach((container) => {
        observer?.observe(container, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['class']
        });
        container.addEventListener('transitionend', onTransitionEnd);
      });
      window.addEventListener('resize', onResize, { passive: true });

      if (document.fonts?.ready) {
        document.fonts.ready.then(onFontsDone);
        document.fonts.addEventListener?.('loadingdone', onFontsDone);
      }
    };

    attach();
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      containers.forEach((container) => container.removeEventListener('transitionend', onTransitionEnd));
      document.fonts?.removeEventListener?.('loadingdone', onFontsDone);
    };
  }, [pathname]);

  return null;
}
