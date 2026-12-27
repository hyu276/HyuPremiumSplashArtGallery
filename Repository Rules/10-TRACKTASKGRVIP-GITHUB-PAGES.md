# 10 — Track Task GR VIP: GitHub Pages Only

## 1. Hosting boundary — absolute

- File: `tracktaskgrvip.html` (repository root).
- Canonical live URL: `https://hyu276.github.io/HyuPremiumSplashArtGallery/tracktaskgrvip.html`.
- This site MUST live **exclusively on GitHub Pages**.

NEVER:

- create a Next.js route for it (e.g. `app/tracktaskgrvip/page.tsx` or similar);
- copy `tracktaskgrvip.html` into Next.js `public/`;
- import or bundle it into the Vercel Next.js application;
- create a separate Vercel project or Vercel deployment for this site;
- redirect `https://hyu276.github.io/HyuPremiumSplashArtGallery/tracktaskgrvip.html` to Vercel or host a duplicate on Vercel.

## 2. Vercel build isolation

- Changes exclusive to `tracktaskgrvip.html` (and its governance Markdown files) MUST NOT trigger a Vercel production deployment.
- `scripts/vercel-ignore.sh` MUST exit `0` (skip Vercel build) when a commit on `main` modifies only `tracktaskgrvip.html` or an allowlisted combination of `tracktaskgrvip.html`, `AGENTS.md`, `Repository Rules/README.md`, and `Repository Rules/10-TRACKTASKGRVIP-GITHUB-PAGES.md`.
- Any commit that also modifies Next.js runtime code, dependencies, build config, or deployment config MUST still exit `1` so Vercel builds normally.
- Preserve the existing `khungskin.html` and `assets/js/admin-github.bundle.js` skip rules intact.

## 3. Data parity with the Vercel public gallery

- `tracktaskgrvip.html` MUST keep its character skin counts synchronized with the Vercel public gallery (`https://hyupremium.vercel.app`) by reading the same authoritative GitHub source: `data/backend/catalogue.json`.
- Public counts MUST exclude hidden artworks (`!item.hidden`) by default, using the same `category` / `slug()` / `championCardImage` rules as `lib/catalogue.ts`.
- Thumbnail and cover previews MUST use Cloudflare R2 `640px` derivatives only; `1600px` derivatives may load only on explicit user preview modal open.
- NEVER fetch Google Drive originals, NEVER reintroduce retired Supabase dependencies, and NEVER add continuous background polling loops.
- Local progress ticks and target settings belong in browser `localStorage` (with explicit JSON backup/restore), never per-tick commits to GitHub `main`.
