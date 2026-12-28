# 10 — Track Task GR VIP: GitHub Pages Only

## 1. Hosting boundary — absolute

- Public tracker file: `tracktaskgrvip.html` (repository root).
- Canonical live URL: `https://hyu276.github.io/HyuPremiumSplashArtGallery/tracktaskgrvip.html`.
- Admin tracker file: `admintasktrack.html` (repository root).
- Canonical admin URL: `https://hyu276.github.io/HyuPremiumSplashArtGallery/admintasktrack.html`.
- Shared static assets: `assets/js/task-tracker-core.js`, `assets/js/admin-tasktrack.js`, `assets/css/admin-tasktrack.css`.
- Dedicated content branch: `content/task-tracker` (`data/task-tracker.json`) — stores base `xxx/N` targets, minigame KPIs (with structured `expandReward` auto-expand limits and custom rewards), and shared `bulletins[]` shown on both `tracktaskgrvip.html` and `tracktaskgrvip.html#minigames`.
- Both sites MUST live **exclusively on GitHub Pages**.

NEVER:

- create a Next.js route for them (e.g. `app/tracktaskgrvip/page.tsx`, `app/admintasktrack/page.tsx`, or similar);
- copy `tracktaskgrvip.html` or `admintasktrack.html` into Next.js `public/`;
- import or bundle them into the Vercel Next.js application;
- create a separate Vercel project or Vercel deployment for them;
- redirect their GitHub Pages URLs to Vercel or host duplicates on Vercel.

## 2. Vercel build isolation

- Changes exclusive to `tracktaskgrvip.html`, `admintasktrack.html`, their shared static assets (`assets/js/task-tracker-core.js`, `assets/js/admin-tasktrack.js`, `assets/css/admin-tasktrack.css`), and their governance Markdown files MUST NOT trigger a Vercel production deployment.
- `scripts/vercel-ignore.sh` MUST exit `0` (skip Vercel build) when a commit on `main` modifies only an allowlisted combination of those files plus `AGENTS.md`, `Repository Rules/README.md`, and `Repository Rules/10-TRACKTASKGRVIP-GITHUB-PAGES.md` (with at least one Track Task site file present).
- Any commit that also modifies Next.js runtime code, dependencies, build config, or deployment config MUST still exit `1` so Vercel builds normally.
- Admin publishes from `admintasktrack.html` MUST target only `content/task-tracker` (`data/task-tracker.json`), never `main`, so saving targets/minigames creates 0 Vercel deployments.
- Preserve the existing `khungskin.html` and `assets/js/admin-github.bundle.js` skip rules intact.

## 3. Data parity with the Vercel public gallery

- `tracktaskgrvip.html` MUST keep its character skin counts synchronized with the Vercel public gallery (`https://hyupremium.vercel.app`) by reading the same authoritative GitHub source: `data/backend/catalogue.json`.
- Public counts MUST exclude hidden artworks (`!item.hidden`) by default, using the same `category` / `slug()` / `championCardImage` rules as `lib/catalogue.ts`.
- Thumbnail and cover previews MUST use Cloudflare R2 `640px` derivatives only; `1600px` derivatives may load only on explicit user preview modal open.
- NEVER fetch Google Drive originals, NEVER reintroduce retired Supabase dependencies, and NEVER add continuous background polling loops.
- Local progress ticks and target settings belong in browser `localStorage` (with explicit JSON backup/restore), never per-tick commits to GitHub `main`.

## 4. Auto-Expand Limit & Shared Bulletin Board contracts

- Effective character limits MUST be derived deterministically at runtime from `baseTarget + sum(completed expand_limit minigames where autoApply !== false)` so completing a minigame immediately expands the character limit on-site without double-counting or mutating `main`.
- `bulletins[]` in `content/task-tracker:data/task-tracker.json` MUST render through the single shared Bulletin Board component on both `tracktaskgrvip.html` and `tracktaskgrvip.html#minigames`.
