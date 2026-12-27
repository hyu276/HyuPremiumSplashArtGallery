# Repository Rules — HyuPremiumSplashArtGallery

This folder is the repository governance source for future vibe-coding work.

## 1. Rule precedence

When changing this repository, follow this order:

1. The user's explicit instruction in the current task.
2. The rules in this folder.
3. Existing verified production architecture and invariants.
4. Existing implementation patterns.
5. Convenience or speculative refactors.

If a proposed change conflicts with a higher-priority rule, stop and explain the conflict instead of silently changing the architecture.

## 2. Core invariants

The following are repository-level invariants and MUST NOT be changed casually:

- The public gallery is deployed on Vercel.
- The admin frontend is hosted on GitHub Pages only.
- Never create, restore, redirect to, or silently deploy an admin frontend on Vercel.
- GitHub repository metadata is the authoritative content source.
- Cloudflare R2 stores web-serving derivatives only; temporary full-resolution staging objects may exist only during an authenticated publish flow and must be purged after verified archival.
- Google Drive is the non-serving cold archive for full-resolution originals. Browser/runtime traffic must never fetch Drive originals.
- Supabase is retired from the HyuPremium architecture. Do not add Supabase Database, Auth, Storage, Realtime, Edge Functions, SDK packages, endpoints, environment variables, or credentials unless the user explicitly reverses this architecture.
- Existing public derivative URLs and immutable cache keys should remain stable whenever possible.
- Media egress must not increase without an explicit reason, request-cost analysis, and verification.
- Final expanded artwork must use the deterministic 1600px R2 derivative; full-resolution originals are archival assets, not runtime assets.
- Performance optimization must not trade away correctness, responsive usability, cache efficiency, or image sharpness.
- No direct commits to `main`; use a branch and pull request.
- Production fixes must preserve previously solved regressions unless the user explicitly accepts a trade-off.

## 3. Required reading by task type

- Architecture or routing changes: read `01-ARCHITECTURE.md`.
- Admin/dashboard changes: read `02-ADMIN-BOUNDARIES.md`.
- Vercel, GitHub Pages, Worker, GitHub Actions, or rollout changes: read `03-DEPLOYMENT-INFRA.md`.
- Gallery image loading, derivatives, cache, R2, bandwidth, or performance changes: read `04-CACHE-EGRESS-PERFORMANCE.md`.
- Any code change, branch, commit, PR, auth, CORS, or secrets work: read `05-GIT-QUALITY-SECURITY.md`.
- Any action that can trigger Vercel, merge to production, or change deployment frequency: read `06-VERCEL-DEPLOYMENT-GOVERNANCE.md`.
- Any content/admin publishing, Git-backed content mutation, or media publication workflow: read `07-CONTENT-RELEASE-BATCHING.md`.
- Before any `main` merge or Vercel-producing action: complete `08-AI-RELEASE-CHECKLIST.md`.
- Any Deployment Storage growth, retention, cleanup, or deployment-volume incident: read `09-DEPLOYMENT-STORAGE-RUNBOOK.md`.
- Track Task GR VIP (`tracktaskgrvip.html`) GitHub Pages-only changes: read `10-TRACKTASKGRVIP-GITHUB-PAGES.md`.
- Any implementation or refactor: also read `code-quality.MD`.
- Any runtime, rendering, bundle, network, build, or deployed-performance change: also read `performance.MD`.
- Any UI/layout/component change: also read `responsive.MD`.
- Any media request, derivative, R2, Worker cache, image-loading, or expanded-artwork change: also read `cache-egress.MD`.

The specialized lowercase-named files are stricter task-specific rules. When they overlap an older umbrella rule, satisfy both; use the stricter invariant unless the user explicitly changes the architecture.

## 4. AI entry point

A root-level `AGENTS.md` routes AI coding agents into this folder.

Agents must not stop after reading `AGENTS.md`; they must load this README and the task-specific rules above before making repository changes.

For deployment-related work, the minimum mandatory set is:

- `03-DEPLOYMENT-INFRA.md`
- `05-GIT-QUALITY-SECURITY.md`
- `06-VERCEL-DEPLOYMENT-GOVERNANCE.md`
- `07-CONTENT-RELEASE-BATCHING.md`
- `08-AI-RELEASE-CHECKLIST.md`
- `09-DEPLOYMENT-STORAGE-RUNBOOK.md`

## 5. Change discipline

Before editing:

- Identify the exact failing boundary instead of patching the visible symptom only.
- Determine whether the change affects the public gallery, admin control plane, media data plane, deployment, or more than one boundary.
- Prefer the smallest change that fixes the root cause.
- Do not introduce a new service, hostname, proxy, polling loop, prefetch path, or retry policy unless its failure modes are understood.
- For performance/media work, write down the expected request/render topology before changing it.

After editing:

- Verify the relevant production path, not only compilation.
- State what was changed, what was intentionally not changed, and which invariants were checked.
- If verification is incomplete, say so explicitly; do not present assumptions as production proof.
- Do not claim performance or egress improvement without evidence appropriate to the claim.

## 6. Deployment discipline

A content edit is not automatically a software release.

A Git commit is not automatically a reason to create a Vercel deployment.

Default release targets:

- content-only change: zero production deployments when technically possible;
- media-only change: zero production deployments when technically possible;
- coherent code release: one production deployment.

Repeated production pushes for one editing/debugging session are prohibited unless the user explicitly accepts the trade-off.

## 7. Anti-regression principle

A later fix MUST NOT reintroduce an earlier fixed issue. When a sequence of fixes has accumulated multiple constraints, treat all still-valid constraints as a single contract.

Example: an image-loading fix must preserve responsiveness, sharpness, cache behavior, interaction latency, and egress constraints simultaneously rather than optimizing only one dimension.
