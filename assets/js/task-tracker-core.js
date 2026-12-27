(() => {
  'use strict';

  const REPO = 'hyu276/HyuPremiumSplashArtGallery';
  const VERCEL_URL = 'https://hyupremium.vercel.app';
  const CATALOGUE_RAW_URL = `https://raw.githubusercontent.com/${REPO}/main/data/backend/catalogue.json`;
  const CATALOGUE_LOCAL_URL = './data/backend/catalogue.json';
  const CONFIG_BRANCH = 'content/task-tracker';
  const CONFIG_FILE_PATH = 'data/task-tracker.json';
  const CONFIG_RAW_URL = `https://raw.githubusercontent.com/${REPO}/${CONFIG_BRANCH}/${CONFIG_FILE_PATH}`;
  const DEFAULT_TARGET = 100;
  const VALID_STATUSES = new Set(['active', 'completed', 'upcoming', 'archived']);
  const STATUS_PRIORITY = { active: 0, upcoming: 1, completed: 2, archived: 3 };
  const STATUS_LABELS = {
    active: 'Đang diễn ra',
    upcoming: 'Sắp mở',
    completed: 'Đã đạt',
    archived: 'Đã ẩn'
  };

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

  function norm(value) {
    return String(value ?? '')
      .replace(/Đ/g, 'D')
      .replace(/đ/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function alphaCompare(a, b) {
    return String(a).localeCompare(String(b), 'vi', { sensitivity: 'base', numeric: true });
  }

  function esc(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTime(iso) {
    if (!iso) return '';
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return '';
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(ms));
  }

  function formatDate(value) {
    const raw = String(value || '').trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (!match) return '';
    return `${match[3]}/${match[2]}/${match[1]}`;
  }

  function thumb640(item) {
    return item?.variants?.['640']?.url || item?.thumbnail || item?.image || '';
  }

  function championThumb(category, items, thumbsMap) {
    const choice = thumbsMap?.[category];
    if (choice?.mode === 'artwork' && choice.artworkId) {
      const hit = items.find((i) => i.id === choice.artworkId);
      if (hit) return hit.thumb || thumb640(hit);
    }
    if (choice?.mode === 'custom') {
      const url = choice?.variant?.url || choice?.thumbnail || '';
      if (url) return url;
    }
    return items[0] ? items[0].thumb || thumb640(items[0]) : '';
  }

  function collectPublicItem(row) {
    const category = String(row.category || 'Chưa phân loại').trim() || 'Chưa phân loại';
    const ms = row.updatedAt && Number.isFinite(Date.parse(row.updatedAt)) ? Date.parse(row.updatedAt) : 0;
    return {
      id: String(row.id || ''),
      name: String(row.name || 'Chưa đặt tên').trim(),
      category,
      normCategory: norm(category),
      rank: String(row.rank || 'Chưa xếp hạng').trim(),
      rankOrder: Number(row.rankOrder) || 0,
      credit: String(row.credit || '').trim() || 'Chưa có credit',
      isVietnameseSkin: Boolean(row.isVietnameseSkin),
      updatedMs: ms,
      thumb: thumb640(row)
    };
  }

  function buildCatalogueModel(source) {
    if (!source || source.ready !== true || !Array.isArray(source.items)) {
      throw new Error('Dữ liệu catalogue không hợp lệ.');
    }

    const byChar = new Map();
    const ranks = new Set();
    const credits = new Set();
    const publicItems = [];

    if (Array.isArray(source.categories)) {
      for (const cat of source.categories) {
        const clean = String(cat || '').trim();
        if (clean && !byChar.has(clean)) byChar.set(clean, []);
      }
    }

    for (const row of source.items) {
      if (row?.hidden) continue;
      const item = collectPublicItem(row);
      publicItems.push(item);
      if (!byChar.has(item.category)) byChar.set(item.category, []);
      byChar.get(item.category).push(item);
      if (item.rank) ranks.add(item.rank);
      if (item.credit) credits.add(item.credit);
    }

    const characters = [];
    for (const [name, items] of byChar.entries()) {
      items.sort((a, b) => b.rankOrder - a.rankOrder || b.updatedMs - a.updatedMs || alphaCompare(a.name, b.name));
      characters.push({
        name,
        normName: norm(name),
        slug: slug(name),
        count: items.length,
        thumb: championThumb(name, items, source.championThumbnails),
        items
      });
    }

    return {
      characters,
      publicItems,
      ranks: [...ranks].sort(alphaCompare),
      credits: [...credits].sort(alphaCompare),
      totalSkins: publicItems.length,
      generatedAt: String(source.generatedAt || '')
    };
  }

  function sanitizePositiveInt(value, fallback) {
    const parsed = Math.floor(Number(value));
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
  }

  function sanitizeNonNegativeInt(value, fallback) {
    const parsed = Math.floor(Number(value));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  }

  function createDefaultConfig() {
    return {
      version: 1,
      updatedAt: '',
      defaultTarget: DEFAULT_TARGET,
      championTargets: {},
      minigames: []
    };
  }

  function normalizeMinigameFilters(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      vietnameseOnly: Boolean(src.vietnameseOnly),
      rank: String(src.rank || '').trim(),
      credit: String(src.credit || '').trim()
    };
  }

  function normalizeMinigameChampions(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const out = [];
    for (const value of raw) {
      const clean = String(value || '').trim();
      const key = norm(clean);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
    }
    return out;
  }

  function normalizeMinigame(raw, index) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const status = VALID_STATUSES.has(src.status) ? src.status : 'active';
    const scopeType = src.scopeType === 'global' ? 'global' : 'champions';
    const countMode = src.countMode === 'delta' ? 'delta' : 'total';
    const fallbackId = `minigame-${index + 1}`;
    const rawId = slug(src.id || src.title || fallbackId);

    return {
      id: rawId || fallbackId,
      title: String(src.title || '').trim(),
      description: String(src.description || '').trim(),
      scopeType,
      champions: scopeType === 'global' ? [] : normalizeMinigameChampions(src.champions),
      countMode,
      baselineCount: sanitizeNonNegativeInt(src.baselineCount, 0),
      target: sanitizePositiveInt(src.target, DEFAULT_TARGET),
      filters: normalizeMinigameFilters(src.filters),
      rewardTitle: String(src.rewardTitle || '').trim(),
      rewardDetail: String(src.rewardDetail || '').trim(),
      rewardTag: String(src.rewardTag || '').trim(),
      status,
      pinned: Boolean(src.pinned),
      deadline: /^\d{4}-\d{2}-\d{2}$/.test(String(src.deadline || '').trim()) ? String(src.deadline).trim() : '',
      sortOrder: sanitizeNonNegativeInt(src.sortOrder, index + 1)
    };
  }

  function normalizeConfig(raw) {
    if (!raw || typeof raw !== 'object') return createDefaultConfig();
    const defaultTarget = sanitizePositiveInt(raw.defaultTarget, DEFAULT_TARGET);
    const championTargets = {};

    if (raw.championTargets && typeof raw.championTargets === 'object' && !Array.isArray(raw.championTargets)) {
      for (const [key, value] of Object.entries(raw.championTargets)) {
        const cleanKey = String(key || '').trim();
        const num = Math.floor(Number(value));
        if (cleanKey && Number.isFinite(num) && num >= 1) {
          championTargets[cleanKey] = num;
        }
      }
    }

    const rawGames = Array.isArray(raw.minigames) ? raw.minigames : [];
    const minigames = rawGames.map((item, idx) => normalizeMinigame(item, idx));

    return {
      version: 1,
      updatedAt: String(raw.updatedAt || '').trim(),
      defaultTarget,
      championTargets,
      minigames
    };
  }

  function cloneConfig(config) {
    return normalizeConfig(JSON.parse(JSON.stringify(config || createDefaultConfig())));
  }

  function pruneConfigForSave(config) {
    const clean = cloneConfig(config);
    const prunedTargets = {};
    const keys = Object.keys(clean.championTargets).sort(alphaCompare);
    for (const key of keys) {
      const value = clean.championTargets[key];
      if (value !== clean.defaultTarget) {
        prunedTargets[key] = value;
      }
    }
    clean.championTargets = prunedTargets;
    clean.minigames = clean.minigames.map((mg, idx) => ({ ...mg, sortOrder: idx + 1 }));
    return clean;
  }

  function comparableConfigSignature(config) {
    const clean = pruneConfigForSave(config);
    clean.updatedAt = '';
    return JSON.stringify(clean);
  }

  function getChampionTarget(config, category) {
    const custom = config?.championTargets?.[category];
    if (Number.isFinite(custom) && custom >= 1) return Math.floor(custom);
    return sanitizePositiveInt(config?.defaultTarget, DEFAULT_TARGET);
  }

  function computeChampionProgress(category, current, config) {
    const safeCurrent = sanitizeNonNegativeInt(current, 0);
    const target = getChampionTarget(config, category);
    const rawPercent = target > 0 ? Math.round((safeCurrent / target) * 100) : 100;
    const isCustomTarget =
      Object.prototype.hasOwnProperty.call(config?.championTargets || {}, category) &&
      config.championTargets[category] !== sanitizePositiveInt(config?.defaultTarget, DEFAULT_TARGET);

    return {
      category,
      current: safeCurrent,
      target,
      percent: Math.min(100, Math.max(0, rawPercent)),
      rawPercent,
      achieved: safeCurrent >= target,
      overflow: Math.max(0, safeCurrent - target),
      remaining: Math.max(0, target - safeCurrent),
      isCustomTarget
    };
  }

  function matchesMinigameItem(item, minigame, championSet) {
    if (minigame.scopeType === 'champions') {
      if (!championSet.size || !championSet.has(item.normCategory || norm(item.category))) return false;
    }
    const f = minigame.filters || {};
    if (f.vietnameseOnly && !item.isVietnameseSkin) return false;
    if (f.rank && norm(item.rank) !== norm(f.rank)) return false;
    if (f.credit && norm(item.credit) !== norm(f.credit)) return false;
    return true;
  }

  function countMatchingArtworks(items, minigame) {
    if (!Array.isArray(items) || !items.length) return 0;
    const championSet = new Set((minigame.champions || []).map(norm).filter(Boolean));
    let count = 0;
    for (const item of items) {
      if (matchesMinigameItem(item, minigame, championSet)) count += 1;
    }
    return count;
  }

  function resolveMinigameProgress(minigame, items) {
    const totalMatched = countMatchingArtworks(items, minigame);
    const isDelta = minigame.countMode === 'delta';
    const current = isDelta ? Math.max(0, totalMatched - sanitizeNonNegativeInt(minigame.baselineCount, 0)) : totalMatched;
    const target = sanitizePositiveInt(minigame.target, DEFAULT_TARGET);
    const rawPercent = target > 0 ? Math.round((current / target) * 100) : 100;
    const achieved = minigame.status === 'completed' || current >= target;

    return {
      minigame,
      totalMatched,
      current,
      target,
      percent: Math.min(100, Math.max(0, rawPercent)),
      rawPercent,
      remaining: Math.max(0, target - current),
      overflow: Math.max(0, current - target),
      achieved
    };
  }

  function getPublicMinigames(config, items) {
    const list = (config?.minigames || [])
      .filter((mg) => mg.status !== 'archived' && mg.title)
      .map((mg) => resolveMinigameProgress(mg, items));

    list.sort((a, b) => {
      if (a.minigame.pinned !== b.minigame.pinned) return a.minigame.pinned ? -1 : 1;
      const pa = STATUS_PRIORITY[effectiveCardStatus(a)] ?? 9;
      const pb = STATUS_PRIORITY[effectiveCardStatus(b)] ?? 9;
      if (pa !== pb) return pa - pb;
      return a.minigame.sortOrder - b.minigame.sortOrder || alphaCompare(a.minigame.title, b.minigame.title);
    });
    return list;
  }

  function effectiveCardStatus(resolved) {
    if (resolved.minigame.status === 'archived') return 'archived';
    if (resolved.minigame.status === 'upcoming') return 'upcoming';
    return resolved.achieved ? 'completed' : 'active';
  }

  function statusIconSvg(status) {
    if (status === 'completed') {
      return '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
    }
    if (status === 'upcoming') {
      return '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
    }
    return '<svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true"><circle cx="5" cy="5" r="4"/></svg>';
  }

  function renderScopeChips(minigame, interactive) {
    const chips = [];
    if (minigame.scopeType === 'global') {
      chips.push('<span class="mg-chip is-scope">Toàn bộ thư viện</span>');
    } else if (!minigame.champions.length) {
      chips.push('<span class="mg-chip is-warn">Chưa chọn tướng</span>');
    } else {
      for (const name of minigame.champions) {
        if (interactive) {
          chips.push(
            `<button type="button" class="mg-chip is-link" data-char="${esc(name)}">${esc(name)} <span aria-hidden="true">→</span></button>`
          );
        } else {
          chips.push(`<span class="mg-chip">${esc(name)}</span>`);
        }
      }
    }
    if (minigame.countMode === 'delta') {
      chips.push(`<span class="mg-chip is-meta">Tính từ mốc ${minigame.baselineCount}</span>`);
    }
    const f = minigame.filters || {};
    if (f.vietnameseOnly) chips.push('<span class="mg-chip is-meta">Skin Việt Nam</span>');
    if (f.rank) chips.push(`<span class="mg-chip is-meta">Hạng ${esc(f.rank)}</span>`);
    if (f.credit) chips.push(`<span class="mg-chip is-meta">Credit: ${esc(f.credit)}</span>`);
    return chips.join('');
  }

  function renderMinigameCardHtml(resolved, options) {
    const opts = options || {};
    const interactive = Boolean(opts.interactive);
    const mg = resolved.minigame;
    const status = effectiveCardStatus(resolved);
    const label = STATUS_LABELS[status] || STATUS_LABELS.active;
    const deadlineText = formatDate(mg.deadline);
    const caption = resolved.achieved
      ? `Đã hoàn thành mục tiêu${resolved.overflow > 0 ? ` (+${resolved.overflow} vượt mốc)` : ''}`
      : `Còn ${resolved.remaining} skin nữa để mở phần thưởng`;

    const giftSvg =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 4.8 0 0 1 12 8a4.8 4.8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>';

    return `
      <article class="mg-card is-${esc(status)}${mg.pinned ? ' is-pinned' : ''}" data-minigame-id="${esc(mg.id)}">
        <div class="mg-card-body">
          <div class="mg-top">
            <div class="mg-badges">
              <span class="mg-status is-${esc(status)}">${statusIconSvg(status)}<span>${esc(label)}</span></span>
              ${mg.pinned ? '<span class="mg-pin">Ghim</span>' : ''}
            </div>
            ${deadlineText ? `<span class="mg-deadline">Hạn ${esc(deadlineText)}</span>` : ''}
          </div>
          <h3 class="mg-title">${esc(mg.title || 'Thử thách mới')}</h3>
          ${mg.description ? `<p class="mg-desc">${esc(mg.description)}</p>` : ''}
          <div class="mg-chips">${renderScopeChips(mg, interactive)}</div>
          <div class="mg-meter-block">
            <div class="mg-meter-readout">
              <span class="mg-ratio"><strong>${resolved.current}</strong><span class="mg-sep">/</span><span>${resolved.target}</span> <small>skin</small></span>
              <span class="mg-pct">${resolved.rawPercent}%</span>
            </div>
            <div class="mg-track" role="progressbar" aria-label="Tiến độ ${esc(mg.title || 'minigame')}" aria-valuemin="0" aria-valuemax="${resolved.target}" aria-valuenow="${Math.min(resolved.current, resolved.target)}">
              <i class="mg-fill is-${esc(status)}" style="width:${resolved.percent}%"></i>
            </div>
            <p class="mg-caption">${esc(caption)}</p>
          </div>
        </div>
        <div class="mg-reward">
          <span class="mg-reward-icon">${giftSvg}</span>
          <div class="mg-reward-copy">
            <div class="mg-reward-head">
              <span class="mg-reward-label">Phần thưởng</span>
              ${mg.rewardTag ? `<span class="mg-reward-tag">${esc(mg.rewardTag)}</span>` : ''}
            </div>
            <strong class="mg-reward-title">${esc(mg.rewardTitle || 'Chưa cập nhật phần thưởng')}</strong>
            ${mg.rewardDetail ? `<p class="mg-reward-detail">${esc(mg.rewardDetail)}</p>` : ''}
          </div>
        </div>
      </article>`;
  }

  async function fetchJsonWithFallback(urls, cacheMode) {
    let lastError = null;
    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: cacheMode || 'no-cache' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error('Không thể tải dữ liệu.');
  }

  async function fetchCatalogue(options) {
    const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    const urls = isLocal ? [CATALOGUE_LOCAL_URL, CATALOGUE_RAW_URL] : [CATALOGUE_RAW_URL, CATALOGUE_LOCAL_URL];
    const raw = await fetchJsonWithFallback(urls, options?.forceFresh ? 'no-store' : 'no-cache');
    return buildCatalogueModel(raw);
  }

  async function fetchTaskTrackerConfig(options) {
    try {
      const res = await fetch(CONFIG_RAW_URL, { cache: options?.forceFresh ? 'no-store' : 'no-cache' });
      if (!res.ok) return { config: createDefaultConfig(), isFallback: true };
      const raw = await res.json();
      return { config: normalizeConfig(raw), isFallback: false };
    } catch {
      return { config: createDefaultConfig(), isFallback: true };
    }
  }

  window.HyuTaskTracker = {
    REPO,
    VERCEL_URL,
    CONFIG_BRANCH,
    CONFIG_FILE_PATH,
    CONFIG_RAW_URL,
    DEFAULT_TARGET,
    STATUS_LABELS,
    slug,
    norm,
    alphaCompare,
    esc,
    formatTime,
    formatDate,
    thumb640,
    championThumb,
    buildCatalogueModel,
    sanitizePositiveInt,
    sanitizeNonNegativeInt,
    createDefaultConfig,
    normalizeMinigame,
    normalizeConfig,
    cloneConfig,
    pruneConfigForSave,
    comparableConfigSignature,
    getChampionTarget,
    computeChampionProgress,
    countMatchingArtworks,
    resolveMinigameProgress,
    getPublicMinigames,
    effectiveCardStatus,
    renderMinigameCardHtml,
    fetchCatalogue,
    fetchTaskTrackerConfig
  };
})();
