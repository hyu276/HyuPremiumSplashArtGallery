import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const CATALOGUE_PATH = 'data/backend/catalogue.json';
const DEFAULT_SITE_URL = 'https://hyupremium.vercel.app';
const DEFAULT_API_BASE = 'https://api.pinterest.com/v5';
const DEFAULT_MAX_PINS = 10;
const DEFAULT_DELAY_MS = 3000;
const MAX_TITLE_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 800;

function slug(value) {
  return (
    String(value ?? '')
      .replace(/Đ/g, 'D')
      .replace(/đ/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'item'
  );
}

function parseCliArgs(argv) {
  const args = { dryRun: process.env.DRY_RUN === 'true', ids: [], limit: null };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--dry-run') args.dryRun = true;
    else if (token === '--ids' && argv[i + 1]) {
      args.ids = argv[i + 1].split(',').map((s) => s.trim()).filter(Boolean);
      i += 1;
    } else if (token === '--limit' && argv[i + 1]) {
      const parsed = Number.parseInt(argv[i + 1], 10);
      if (Number.isFinite(parsed) && parsed > 0) args.limit = parsed;
      i += 1;
    }
  }
  return args;
}

function readJsonFile(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function readPreviousCatalogueIds() {
  try {
    const raw = execFileSync('git', ['show', `HEAD^:${CATALOGUE_PATH}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed?.items) ? parsed.items : [];
    return new Set(items.map((item) => String(item?.id || '')).filter(Boolean));
  } catch {
    return new Set();
  }
}

function selectTargetItems(items, cliArgs) {
  const visible = items.filter((item) => item && item.id && item.hidden !== true);
  if (cliArgs.ids.length > 0) {
    const wanted = new Set(cliArgs.ids);
    return visible.filter((item) => wanted.has(String(item.id)));
  }

  const prevIds = readPreviousCatalogueIds();
  if (prevIds.size === 0) return [];
  return visible.filter((item) => !prevIds.has(String(item.id)));
}

function resolvePinterestImageUrl(item) {
  const expandedMime = String(item?.expanded?.mimeType || '').toLowerCase();
  const expandedUrl = String(item?.expanded?.url || '').trim();
  if (expandedUrl && (expandedMime === 'image/jpeg' || expandedMime === 'image/png')) {
    return expandedUrl;
  }
  const fallback = String(item?.image || item?.thumbnail || '').trim();
  if (/\.(jpe?g|png)(\?.*)?$/i.test(fallback)) return fallback;
  return '';
}

function buildPinPayload(item, boardId, siteUrl) {
  const character = String(item.category || '').trim();
  const artworkName = String(item.name || item.id || '').trim();
  const rawTitle = character ? `${character} | ${artworkName}` : artworkName;
  const title = rawTitle.slice(0, MAX_TITLE_LENGTH);

  const descParts = [];
  if (item.description) descParts.push(String(item.description).trim());
  if (item.credit) descParts.push(`Credit: ${String(item.credit).trim()}`);
  descParts.push('#LienQuanMobile #ArenaOfValor #SplashArt');
  const description = descParts.join('\n\n').slice(0, MAX_DESCRIPTION_LENGTH);

  const base = siteUrl.replace(/\/$/, '');
  const link = `${base}/character/${slug(character)}/${slug(artworkName || item.id)}`;
  const imageUrl = resolvePinterestImageUrl(item);

  return {
    board_id: boardId,
    title,
    description,
    link,
    media_source: {
      source_type: 'image_url',
      url: imageUrl
    }
  };
}

async function getAccessToken(apiBase) {
  const directToken = String(process.env.PINTEREST_ACCESS_TOKEN || '').trim();
  if (directToken) return directToken;

  const appId = String(process.env.PINTEREST_APP_ID || '').trim();
  const appSecret = String(process.env.PINTEREST_APP_SECRET || '').trim();
  const refreshToken = String(process.env.PINTEREST_REFRESH_TOKEN || '').trim();

  if (!appId || !appSecret || !refreshToken) {
    return '';
  }

  const basicAuth = Buffer.from(`${appId}:${appSecret}`).toString('base64');
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken
  });

  const res = await fetch(`${apiBase}/oauth/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString()
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Pinterest OAuth refresh failed (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data = await res.json();
  if (!data?.access_token) {
    throw new Error('Pinterest OAuth response missing access_token');
  }
  return String(data.access_token);
}

async function createPin(apiBase, accessToken, payload) {
  const res = await fetch(`${apiBase}/pins`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Pinterest createPin failed (${res.status}): ${text.slice(0, 400)}`);
  }

  return JSON.parse(text);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const cliArgs = parseCliArgs(process.argv.slice(2));
  const catalogue = readJsonFile(CATALOGUE_PATH);
  const items = Array.isArray(catalogue?.items) ? catalogue.items : [];
  const maxPins = cliArgs.limit || Number.parseInt(process.env.MAX_PINS_PER_RUN || '', 10) || DEFAULT_MAX_PINS;
  const delayMs = Number.parseInt(process.env.PIN_DELAY_MS || '', 10) || DEFAULT_DELAY_MS;
  const siteUrl = String(process.env.SITE_URL || DEFAULT_SITE_URL).trim();
  const apiBase = String(process.env.PINTEREST_API_BASE || DEFAULT_API_BASE).replace(/\/$/, '');
  const boardId = String(process.env.PINTEREST_BOARD_ID || '').trim();

  const candidates = selectTargetItems(items, cliArgs).slice(0, maxPins);
  if (candidates.length === 0) {
    console.log('No new visible artworks to pin.');
    return;
  }

  if (cliArgs.dryRun) {
    console.log(`[dry-run] Found ${candidates.length} artwork(s) to pin:`);
    for (const item of candidates) {
      const payload = buildPinPayload(item, boardId || '<PINTEREST_BOARD_ID>', siteUrl);
      console.log(JSON.stringify({ id: item.id, title: payload.title, link: payload.link, imageUrl: payload.media_source.url }));
    }
    return;
  }

  if (!boardId) {
    console.log('PINTEREST_BOARD_ID is not configured; skipping auto-pin.');
    return;
  }

  const accessToken = await getAccessToken(apiBase);
  if (!accessToken) {
    console.log('Pinterest OAuth secrets are not configured; skipping auto-pin.');
    return;
  }

  let posted = 0;
  let failed = 0;
  for (let i = 0; i < candidates.length; i += 1) {
    const item = candidates[i];
    const payload = buildPinPayload(item, boardId, siteUrl);
    if (!payload.media_source.url) {
      console.warn(`Skipping ${item.id}: no JPEG/PNG R2 URL available.`);
      continue;
    }

    try {
      const result = await createPin(apiBase, accessToken, payload);
      posted += 1;
      console.log(`Pinned ${item.id} (${payload.title}) -> pinId=${result?.id || 'unknown'}`);
    } catch (error) {
      failed += 1;
      console.error(`Failed ${item.id}: ${error.message}`);
    }

    if (i < candidates.length - 1 && delayMs > 0) {
      await sleep(delayMs);
    }
  }

  console.log(`Summary: posted=${posted}, failed=${failed}, total=${candidates.length}`);
  if (failed > 0 && posted === 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
