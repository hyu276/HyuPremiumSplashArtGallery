(() => {
  'use strict';

  const REPO = 'hyu276/HyuPremiumSplashArtGallery';
  const VERCEL_URL = 'https://hyupremium.vercel.app';
  const CATALOGUE_RAW_URL = `https://raw.githubusercontent.com/${REPO}/main/data/backend/catalogue.json`;
  const CATALOGUE_LOCAL_URL = './data/backend/catalogue.json';
  const CONFIG_BRANCH = 'content/task-tracker';
  const CONFIG_FILE_PATH = 'data/task-tracker.json';
  const CONFIG_RAW_URL = `https://raw.githubusercontent.com/${REPO}/${CONFIG_BRANCH}/${CONFIG_FILE_PATH}`;
  const CONFIG_API_URL = `https://api.github.com/repos/${REPO}/contents/${CONFIG_FILE_PATH}?ref=${encodeURIComponent(CONFIG_BRANCH)}`;
  const PUBLISHED_CACHE_KEY = 'hyu_tasktrack_published_v1';
  const PUBLISHED_CACHE_TTL_MS = 10 * 60 * 1000;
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

  function normalizeChampionBaselines(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out = {};
    for (const [key, value] of Object.entries(raw)) {
      const clean = String(key || '').trim();
      if (clean) out[clean] = sanitizeNonNegativeInt(value, 0);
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
      championBaselines: scopeType === 'global' ? {} : normalizeChampionBaselines(src.championBaselines),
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

  function matchesMinigameFilters(item, filters) {
    const f = filters || {};
    if (f.vietnameseOnly && !item.isVietnameseSkin) return false;
    if (f.rank && norm(item.rank) !== norm(f.rank)) return false;
    if (f.credit && norm(item.credit) !== norm(f.credit)) return false;
    return true;
  }

  function matchesMinigameItem(item, minigame, championSet) {
    if (minigame.scopeType === 'champions') {
      if (!championSet.size || !championSet.has(item.normCategory || norm(item.category))) return false;
    }
    return matchesMinigameFilters(item, minigame.filters);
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

  function countByChampion(items, filters) {
    const counts = new Map();
    if (!Array.isArray(items)) return counts;
    for (const item of items) {
      if (!matchesMinigameFilters(item, filters)) continue;
      const key = item.normCategory || norm(item.category);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }

  function lookupChampionBaseline(minigame, name) {
    const map = minigame.championBaselines || {};
    if (Object.prototype.hasOwnProperty.call(map, name)) return sanitizeNonNegativeInt(map[name], 0);
    const targetKey = norm(name);
    for (const [k, v] of Object.entries(map)) {
      if (norm(k) === targetKey) return sanitizeNonNegativeInt(v, 0);
    }
    return minigame.champions.length === 1 ? sanitizeNonNegativeInt(minigame.baselineCount, 0) : 0;
  }

  function resolvePerChampionBreakdown(minigame, items) {
    const champions = minigame.champions || [];
    if (!champions.length) return [];
    const perTarget = sanitizePositiveInt(minigame.target, DEFAULT_TARGET);
    const counts = countByChampion(items, minigame.filters);
    const isDelta = minigame.countMode === 'delta';

    return champions.map((name) => {
      const totalMatched = counts.get(norm(name)) || 0;
      const baseline = isDelta ? lookupChampionBaseline(minigame, name) : 0;
      const current = isDelta ? Math.max(0, totalMatched - baseline) : totalMatched;
      const rawPercent = perTarget > 0 ? Math.round((current / perTarget) * 100) : 100;
      return {
        name,
        totalMatched,
        current,
        target: perTarget,
        capped: Math.min(current, perTarget),
        percent: Math.min(100, Math.max(0, rawPercent)),
        rawPercent,
        remaining: Math.max(0, perTarget - current),
        achieved: current >= perTarget
      };
    });
  }

  function resolveMinigameProgress(minigame, items) {
    const perTarget = sanitizePositiveInt(minigame.target, DEFAULT_TARGET);
    if (minigame.scopeType === 'champions') {
      const perChampion = resolvePerChampionBreakdown(minigame, items);
      const totalChampions = perChampion.length;
      const isMultiChampion = totalChampions > 1;
      const completedChampions = perChampion.filter((c) => c.achieved).length;
      const requiredTotal = totalChampions > 0 ? totalChampions * perTarget : perTarget;
      const cappedTotal = perChampion.reduce((sum, c) => sum + c.capped, 0);
      const totalMatched = perChampion.reduce((sum, c) => sum + c.totalMatched, 0);
      const current = totalChampions === 1 ? perChampion[0].current : cappedTotal;
      const displayTarget = totalChampions === 1 ? perTarget : requiredTotal;
      const percent = displayTarget > 0 ? Math.min(100, Math.max(0, Math.round((current / displayTarget) * 100))) : 0;
      const rawPercent =
        totalChampions === 1 && perTarget > 0 ? Math.round((perChampion[0].current / perTarget) * 100) : percent;
      const overflow = totalChampions === 1 ? Math.max(0, perChampion[0].current - perTarget) : 0;
      const achieved = minigame.status === 'completed' || (totalChampions > 0 && completedChampions === totalChampions);

      return {
        minigame,
        isMultiChampion,
        perChampion,
        completedChampions,
        totalChampions,
        perTarget,
        totalMatched,
        current,
        target: displayTarget,
        percent,
        rawPercent,
        remaining: Math.max(0, displayTarget - current),
        overflow,
        achieved
      };
    }

    const totalMatched = countMatchingArtworks(items, minigame);
    const isDelta = minigame.countMode === 'delta';
    const current = isDelta ? Math.max(0, totalMatched - sanitizeNonNegativeInt(minigame.baselineCount, 0)) : totalMatched;
    const rawPercent = perTarget > 0 ? Math.round((current / perTarget) * 100) : 100;
    const achieved = minigame.status === 'completed' || current >= perTarget;

    return {
      minigame,
      isMultiChampion: false,
      perChampion: [],
      completedChampions: 0,
      totalChampions: 0,
      perTarget,
      totalMatched,
      current,
      target: perTarget,
      percent: Math.min(100, Math.max(0, rawPercent)),
      rawPercent,
      remaining: Math.max(0, perTarget - current),
      overflow: Math.max(0, current - perTarget),
      achieved
    };
  }

  function formatCompactProgress(resolved) {
    if (resolved.isMultiChampion) {
      return `${resolved.completedChampions}/${resolved.totalChampions} tướng · ${resolved.current}/${resolved.target} skin (${resolved.percent}%)`;
    }
    return `${resolved.current}/${resolved.target} (${resolved.rawPercent}%)`;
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

  function renderScopeChips(resolved, interactive) {
    const minigame = resolved.minigame;
    const chips = [];
    if (!resolved.isMultiChampion) {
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
    }
    if (minigame.countMode === 'delta') {
      chips.push(
        resolved.isMultiChampion
          ? '<span class="mg-chip is-meta">Tính skin mới từ mốc từng tướng</span>'
          : `<span class="mg-chip is-meta">Tính từ mốc ${minigame.baselineCount}</span>`
      );
    }
    const f = minigame.filters || {};
    if (f.vietnameseOnly) chips.push('<span class="mg-chip is-meta">Skin Việt Nam</span>');
    if (f.rank) chips.push(`<span class="mg-chip is-meta">Hạng ${esc(f.rank)}</span>`);
    if (f.credit) chips.push(`<span class="mg-chip is-meta">Credit: ${esc(f.credit)}</span>`);
    return chips.join('');
  }

  function renderPerChampionKpiList(resolved, interactive) {
    if (!resolved.isMultiChampion) return '';
    const rows = resolved.perChampion
      .map((c) => {
        const doneClass = c.achieved ? ' is-done' : c.current === 0 ? ' is-zero' : '';
        const valText = c.achieved ? 'Đạt' : `${c.percent}%`;
        const inner = `
          <span class="mg-champ-kpi-head">
            <span class="mg-champ-kpi-name">${c.achieved ? '<span class="mg-champ-kpi-check" aria-hidden="true">✓</span> ' : ''}${esc(c.name)}${interactive ? ' <span class="mg-champ-kpi-arrow" aria-hidden="true">→</span>' : ''}</span>
            <span class="mg-champ-kpi-val"><strong>${c.current}</strong>/${c.target} <small>${esc(valText)}</small></span>
          </span>
          <span class="mg-champ-kpi-track" role="progressbar" aria-label="Tiến độ ${esc(c.name)}" aria-valuemin="0" aria-valuemax="${c.target}" aria-valuenow="${Math.min(c.current, c.target)}">
            <i class="mg-champ-kpi-fill${doneClass}" style="width:${c.percent}%"></i>
          </span>`;
        if (interactive) {
          return `<button type="button" class="mg-champ-kpi is-link${c.achieved ? ' is-done' : ''}" data-char="${esc(c.name)}">${inner}</button>`;
        }
        return `<div class="mg-champ-kpi${c.achieved ? ' is-done' : ''}">${inner}</div>`;
      })
      .join('');
    return `<div class="mg-champ-kpis" aria-label="Tiến độ KPI từng nhân vật">${rows}</div>`;
  }

  function renderMinigameCardHtml(resolved, options) {
    const opts = options || {};
    const interactive = Boolean(opts.interactive);
    const mg = resolved.minigame;
    const status = effectiveCardStatus(resolved);
    const label = STATUS_LABELS[status] || STATUS_LABELS.active;
    const deadlineText = formatDate(mg.deadline);
    const chipsHtml = renderScopeChips(resolved, interactive);
    const champKpisHtml = renderPerChampionKpiList(resolved, interactive);

    const ratioHtml = resolved.isMultiChampion
      ? `<span class="mg-ratio"><strong>${resolved.completedChampions}</strong><span class="mg-sep">/</span><span>${resolved.totalChampions}</span> <small>tướng đạt mốc ${resolved.perTarget} skin</small></span>`
      : `<span class="mg-ratio"><strong>${resolved.current}</strong><span class="mg-sep">/</span><span>${resolved.target}</span> <small>skin</small></span>`;

    const pctValue = resolved.isMultiChampion ? resolved.percent : resolved.rawPercent;
    const caption = resolved.isMultiChampion
      ? resolved.completedChampions === resolved.totalChampions && resolved.totalChampions > 0
        ? `Tất cả ${resolved.totalChampions} tướng đều đã đạt tối thiểu ${resolved.perTarget} skin`
        : resolved.achieved
          ? `Đã đánh dấu hoàn thành · Hiện đạt ${resolved.completedChampions}/${resolved.totalChampions} tướng (${resolved.current}/${resolved.target} skin)`
          : `Cộng dồn ${resolved.current}/${resolved.target} skin · Còn thiếu ${resolved.remaining} skin (mỗi tướng đủ ${resolved.perTarget} skin)`
      : resolved.achieved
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
          ${chipsHtml ? `<div class="mg-chips">${chipsHtml}</div>` : ''}
          ${champKpisHtml}
          <div class="mg-meter-block">
            <div class="mg-meter-readout">
              ${ratioHtml}
              <span class="mg-pct">${pctValue}%</span>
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

  function decodeBase64Utf8(value) {
    const bytes = Uint8Array.from(atob(String(value || '').replace(/\s+/g, '')), (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function savePublishedCache(config) {
    try {
      const pruned = pruneConfigForSave(config);
      localStorage.setItem(
        PUBLISHED_CACHE_KEY,
        JSON.stringify({
          savedAt: Date.now(),
          updatedAt: String(pruned.updatedAt || ''),
          config: pruned
        })
      );
    } catch {
      // ignore storage errors
    }
  }

  function readPublishedCache() {
    try {
      const raw = localStorage.getItem(PUBLISHED_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.config || !Number.isFinite(Number(parsed.savedAt))) {
        localStorage.removeItem(PUBLISHED_CACHE_KEY);
        return null;
      }
      if (Date.now() - Number(parsed.savedAt) > PUBLISHED_CACHE_TTL_MS) {
        localStorage.removeItem(PUBLISHED_CACHE_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function clearPublishedCache() {
    try {
      localStorage.removeItem(PUBLISHED_CACHE_KEY);
    } catch {
      // ignore storage errors
    }
  }

  function parseConfigPayload(raw) {
    if (raw && typeof raw.content === 'string' && raw.encoding === 'base64') {
      return normalizeConfig(JSON.parse(decodeBase64Utf8(raw.content)));
    }
    return normalizeConfig(raw);
  }

  async function fetchTaskTrackerConfig() {
    const cacheBust = Date.now();
    const candidates = [`${CONFIG_API_URL}&_t=${cacheBust}`, `${CONFIG_RAW_URL}?_t=${cacheBust}`];
    let remoteConfig = null;
    let isFallback = true;

    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) continue;
        const raw = await res.json();
        remoteConfig = parseConfigPayload(raw);
        isFallback = false;
        break;
      } catch {
        // try next source
      }
    }

    const cached = readPublishedCache();
    if (cached) {
      const remoteTs = remoteConfig ? Date.parse(remoteConfig.updatedAt || '') || 0 : 0;
      const cachedTs = Date.parse(cached.updatedAt || '') || 0;
      if (isFallback || cachedTs > remoteTs) {
        return { config: normalizeConfig(cached.config), isFallback: false };
      }
      if (!isFallback && remoteTs >= cachedTs) {
        clearPublishedCache();
      }
    }

    if (isFallback || !remoteConfig) {
      return { config: createDefaultConfig(), isFallback: true };
    }
    return { config: remoteConfig, isFallback: false };
  }

  window.HyuTaskTracker = {
    REPO,
    VERCEL_URL,
    CONFIG_BRANCH,
    CONFIG_FILE_PATH,
    CONFIG_RAW_URL,
    CONFIG_API_URL,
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
    countByChampion,
    resolveMinigameProgress,
    formatCompactProgress,
    getPublicMinigames,
    effectiveCardStatus,
    renderMinigameCardHtml,
    savePublishedCache,
    fetchCatalogue,
    fetchTaskTrackerConfig
  };
})();
