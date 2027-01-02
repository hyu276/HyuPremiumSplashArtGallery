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
  const VALID_REWARD_TYPES = new Set(['expand_limit', 'other']);
  const VALID_BULLETIN_TONES = new Set(['info', 'event', 'reward', 'alert']);
  const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard', 'hell']);
  const DIFFICULTY_ORDER = { easy: 1, medium: 2, hard: 3, hell: 4 };
  const DIFFICULTY_LABELS = {
    easy: 'Dễ',
    medium: 'Vừa',
    hard: 'Khó',
    hell: 'Địa ngục'
  };
  const STATUS_PRIORITY = { active: 0, upcoming: 1, completed: 2, archived: 3 };
  const STATUS_LABELS = {
    active: 'Đang diễn ra',
    upcoming: 'Sắp mở',
    completed: 'Đã đạt',
    archived: 'Đã ẩn'
  };
  const BULLETIN_TONE_LABELS = {
    info: 'Thông báo',
    event: 'Sự kiện',
    reward: 'Mở rộng giới hạn',
    alert: 'Lưu ý'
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

  function todayIsoVn(nowMs) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date(Number.isFinite(nowMs) ? nowMs : Date.now()));
    const map = {};
    for (const p of parts) map[p.type] = p.value;
    return `${map.year}-${map.month}-${map.day}`;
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
      credit: String(row.credit || '').trim() || 'Chưa ghi tác giả',
      isVietnameseSkin: Boolean(row.isVietnameseSkin),
      updatedMs: ms,
      thumb: thumb640(row)
    };
  }

  function buildCatalogueModel(source) {
    if (!source || source.ready !== true || !Array.isArray(source.items)) {
      throw new Error('Dữ liệu danh mục không hợp lệ.');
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

  function sanitizeSafeUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (raw === '#minigames' || raw === '#roster') return raw;
    if (/^https?:\/\//i.test(raw)) return raw;
    return '';
  }

  function createDefaultConfig() {
    return {
      version: 1,
      updatedAt: '',
      defaultTarget: DEFAULT_TARGET,
      championTargets: {},
      minigames: [],
      bulletins: []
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

  function normalizeExpandReward(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { champion: '', amount: 1, autoApply: true };
    }
    return {
      champion: String(raw.champion || '').trim(),
      amount: sanitizePositiveInt(raw.amount, 1),
      autoApply: raw.autoApply !== false
    };
  }

  function normalizeMinigame(raw, index) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const status = VALID_STATUSES.has(src.status) ? src.status : 'active';
    const difficulty = VALID_DIFFICULTIES.has(src.difficulty) ? src.difficulty : '';
    const scopeType = src.scopeType === 'global' ? 'global' : src.scopeType === 'other' ? 'other' : 'champions';
    const countMode = src.countMode === 'delta' ? 'delta' : 'total';
    const fallbackId = `minigame-${index + 1}`;
    const rawId = slug(src.id || src.title || fallbackId);
    const expandReward = normalizeExpandReward(src.expandReward);
    const hasExplicitType = VALID_REWARD_TYPES.has(src.rewardType);
    const rewardType = hasExplicitType
      ? src.rewardType
      : expandReward.champion
        ? 'expand_limit'
        : 'other';

    return {
      id: rawId || fallbackId,
      title: String(src.title || '').trim(),
      description: String(src.description || '').trim(),
      scopeType,
      customRequirement: scopeType === 'other' ? String(src.customRequirement || '').trim() : '',
      champions: scopeType === 'champions' ? normalizeMinigameChampions(src.champions) : [],
      countMode,
      baselineCount: sanitizeNonNegativeInt(src.baselineCount, 0),
      championBaselines: scopeType === 'champions' ? normalizeChampionBaselines(src.championBaselines) : {},
      target: sanitizePositiveInt(src.target, DEFAULT_TARGET),
      filters: normalizeMinigameFilters(src.filters),
      rewardType,
      expandReward: rewardType === 'expand_limit' ? expandReward : { champion: '', amount: 1, autoApply: true },
      rewardTitle: String(src.rewardTitle || '').trim(),
      rewardDetail: String(src.rewardDetail || '').trim(),
      rewardTag: String(src.rewardTag || '').trim(),
      status,
      difficulty,
      pinned: Boolean(src.pinned),
      deadline: /^\d{4}-\d{2}-\d{2}$/.test(String(src.deadline || '').trim()) ? String(src.deadline).trim() : '',
      sortOrder: sanitizeNonNegativeInt(src.sortOrder, index + 1)
    };
  }

  function normalizeBulletin(raw, index) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const fallbackId = `bulletin-${index + 1}`;
    const rawId = slug(src.id || src.title || fallbackId);
    const tone = VALID_BULLETIN_TONES.has(src.tone) ? src.tone : 'info';
    const expiresRaw = String(src.expiresAt || '').trim();
    return {
      id: rawId || fallbackId,
      title: String(src.title || '').trim(),
      body: String(src.body || '').trim(),
      tone,
      tag: String(src.tag || '').trim(),
      pinned: Boolean(src.pinned),
      active: src.active !== false,
      expiresAt: /^\d{4}-\d{2}-\d{2}$/.test(expiresRaw) ? expiresRaw : '',
      linkLabel: String(src.linkLabel || '').trim(),
      linkUrl: sanitizeSafeUrl(src.linkUrl),
      createdAt: String(src.createdAt || '').trim(),
      updatedAt: String(src.updatedAt || '').trim(),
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
    const rawBulletins = Array.isArray(raw.bulletins) ? raw.bulletins : [];
    const bulletins = rawBulletins.map((item, idx) => normalizeBulletin(item, idx));

    return {
      version: 1,
      updatedAt: String(raw.updatedAt || '').trim(),
      defaultTarget,
      championTargets,
      minigames,
      bulletins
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
    clean.bulletins = clean.bulletins.map((b, idx) => ({ ...b, sortOrder: idx + 1 }));
    return clean;
  }

  function comparableConfigSignature(config) {
    const clean = pruneConfigForSave(config);
    clean.updatedAt = '';
    return JSON.stringify(clean);
  }

  function getChampionBaseTarget(config, category) {
    const custom = config?.championTargets?.[category];
    if (Number.isFinite(custom) && custom >= 1) return Math.floor(custom);
    return sanitizePositiveInt(config?.defaultTarget, DEFAULT_TARGET);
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
    if (minigame.scopeType === 'other') {
      const achieved = minigame.status === 'completed';
      return {
        minigame,
        isCustomRequirement: true,
        isMultiChampion: false,
        perChampion: [],
        completedChampions: 0,
        totalChampions: 0,
        perTarget: 1,
        totalMatched: 0,
        current: achieved ? 1 : 0,
        target: 1,
        percent: achieved ? 100 : 0,
        rawPercent: achieved ? 100 : 0,
        remaining: achieved ? 0 : 1,
        overflow: 0,
        achieved
      };
    }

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

  function effectiveCardStatus(resolved) {
    if (resolved.minigame.status === 'archived') return 'archived';
    if (resolved.minigame.status === 'upcoming') return 'upcoming';
    return resolved.achieved ? 'completed' : 'active';
  }

  function isExpandRewardActive(minigame) {
    return (
      minigame?.rewardType === 'expand_limit' &&
      Boolean(minigame?.expandReward?.champion) &&
      sanitizePositiveInt(minigame?.expandReward?.amount, 0) >= 1
    );
  }

  function computeEffectiveLimitMap(config, items) {
    const bonuses = new Map();
    const list = Array.isArray(config?.minigames) ? config.minigames : [];
    for (const rawMg of list) {
      if (!isExpandRewardActive(rawMg) || rawMg.expandReward.autoApply === false) continue;
      if (rawMg.status === 'archived' || rawMg.status === 'upcoming') continue;
      const resolved = resolveMinigameProgress(rawMg, items);
      if (effectiveCardStatus(resolved) !== 'completed') continue;

      const key = norm(rawMg.expandReward.champion);
      if (!key) continue;
      const amount = sanitizePositiveInt(rawMg.expandReward.amount, 1);
      const entry = bonuses.get(key) || { champion: rawMg.expandReward.champion, bonus: 0, sources: [] };
      entry.bonus += amount;
      entry.sources.push({
        id: rawMg.id,
        title: rawMg.title || rawMg.id,
        amount
      });
      bonuses.set(key, entry);
    }
    return bonuses;
  }

  function getChampionExpandEntry(limitMap, category) {
    if (!limitMap || !(limitMap instanceof Map)) return null;
    return limitMap.get(norm(category)) || null;
  }

  function getChampionTarget(config, category, limitMap) {
    const baseTarget = getChampionBaseTarget(config, category);
    const entry = getChampionExpandEntry(limitMap, category);
    return baseTarget + (entry ? entry.bonus : 0);
  }

  function computeChampionProgress(category, current, config, limitMap) {
    const safeCurrent = sanitizeNonNegativeInt(current, 0);
    const baseTarget = getChampionBaseTarget(config, category);
    const expandEntry = getChampionExpandEntry(limitMap, category);
    const expandBonus = expandEntry ? expandEntry.bonus : 0;
    const target = baseTarget + expandBonus;
    const rawPercent = target > 0 ? Math.round((safeCurrent / target) * 100) : 100;
    const isCustomTarget =
      Object.prototype.hasOwnProperty.call(config?.championTargets || {}, category) &&
      config.championTargets[category] !== sanitizePositiveInt(config?.defaultTarget, DEFAULT_TARGET);

    return {
      category,
      current: safeCurrent,
      baseTarget,
      expandBonus,
      expandSources: expandEntry ? expandEntry.sources : [],
      target,
      percent: Math.min(100, Math.max(0, rawPercent)),
      rawPercent,
      achieved: safeCurrent >= target,
      overflow: Math.max(0, safeCurrent - target),
      remaining: Math.max(0, target - safeCurrent),
      isCustomTarget
    };
  }

  function formatCompactProgress(resolved) {
    if (resolved.isCustomRequirement) {
      if (resolved.minigame.status === 'upcoming') return 'Yêu cầu khác · Sắp mở';
      return resolved.achieved ? 'Yêu cầu khác · Đã đạt' : 'Yêu cầu khác · Chờ hoàn thành';
    }
    if (resolved.isMultiChampion) {
      return `${resolved.completedChampions}/${resolved.totalChampions} tướng · ${resolved.current}/${resolved.target} trang phục (${resolved.percent}%)`;
    }
    return `${resolved.current}/${resolved.target} (${resolved.rawPercent}%)`;
  }

  function formatRewardLabel(minigame) {
    if (isExpandRewardActive(minigame)) {
      const r = minigame.expandReward;
      return minigame.rewardTitle || `+${r.amount} suất giới hạn cho ${r.champion}`;
    }
    return minigame?.rewardTitle || 'Đang cập nhật';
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

  function isBulletinExpired(bulletin, todayIso) {
    const exp = String(bulletin?.expiresAt || '').trim();
    if (!exp) return false;
    return exp < (todayIso || todayIsoVn());
  }

  function isBulletinVisible(bulletin, nowMs) {
    if (!bulletin || !bulletin.active || !bulletin.title) return false;
    return !isBulletinExpired(bulletin, todayIsoVn(nowMs));
  }

  function getPublicBulletins(config, nowMs) {
    const today = todayIsoVn(nowMs);
    const list = (config?.bulletins || []).filter((b) => b && b.active && b.title && !isBulletinExpired(b, today));
    list.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return a.sortOrder - b.sortOrder || Date.parse(b.updatedAt || b.createdAt || '') - Date.parse(a.updatedAt || a.createdAt || '');
    });
    return list;
  }

  function suggestMinigameDifficulty(minigame) {
    const mg = minigame || {};
    if (mg.scopeType === 'other') {
      return { level: 'medium', label: DIFFICULTY_LABELS.medium, totalReq: 0, champCount: 0, effort: 0, isCustom: true };
    }
    const target = sanitizePositiveInt(mg.target, DEFAULT_TARGET);
    const champCount = mg.scopeType === 'global' ? 1 : Math.max(1, (mg.champions || []).length);
    const totalReq = mg.scopeType === 'global' ? target : champCount * target;
    const effort = mg.countMode === 'delta' ? Math.round(totalReq * 1.45) : totalReq;
    let level = 'easy';
    if (effort >= 1000 || champCount >= 25) level = 'hell';
    else if (effort >= 250 || champCount >= 8) level = 'hard';
    else if (effort >= 80) level = 'medium';
    return { level, label: DIFFICULTY_LABELS[level], totalReq, champCount, effort };
  }

  function difficultyIconSvg(difficulty) {
    if (difficulty === 'hell') {
      return '<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M6 0.8 7.45 4.55 11.2 6 7.45 7.45 6 11.2 4.55 7.45 0.8 6 4.55 4.55Z"/></svg>';
    }
    const lit = difficulty === 'hard' ? 3 : difficulty === 'medium' ? 2 : 1;
    const o1 = lit >= 1 ? '1' : '0.26';
    const o2 = lit >= 2 ? '1' : '0.26';
    const o3 = lit >= 3 ? '1' : '0.26';
    return `<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><rect x="1" y="7" width="2.4" height="4" rx="0.7" opacity="${o1}"/><rect x="4.8" y="4.5" width="2.4" height="6.5" rx="0.7" opacity="${o2}"/><rect x="8.6" y="1.5" width="2.4" height="9.5" rx="0.7" opacity="${o3}"/></svg>`;
  }

  function renderDifficultyBadgeHtml(difficulty, extraClass) {
    if (!VALID_DIFFICULTIES.has(difficulty)) return '';
    const label = DIFFICULTY_LABELS[difficulty];
    const cls = extraClass ? ` ${extraClass}` : '';
    return `<span class="mg-diff is-${esc(difficulty)}${cls}" title="Độ khó: ${esc(label)}">${difficultyIconSvg(difficulty)}<span class="mg-diff-text">${esc(label)}</span></span>`;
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

  function bulletinToneIconSvg(tone) {
    if (tone === 'reward') {
      return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>';
    }
    if (tone === 'event') {
      return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>';
    }
    if (tone === 'alert') {
      return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 9 0 4"/><path d="M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>';
    }
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>';
  }

  function formatMultilineHtml(text) {
    return esc(text).replace(/\r?\n/g, '<br>');
  }

  function renderBulletinActionHtml(bulletin, interactive) {
    const url = sanitizeSafeUrl(bulletin.linkUrl);
    if (!url) return '';
    const label = bulletin.linkLabel || (url === '#minigames' ? 'Xem thử thách' : url === '#roster' ? 'Xem danh sách nhân vật' : 'Mở liên kết');
    if (url === '#minigames' || url === '#roster') {
      if (!interactive) return `<span class="bb-action">${esc(label)} →</span>`;
      const attr = url === '#minigames' ? 'data-goto-minigames="1"' : 'data-goto-roster="1"';
      return `<button type="button" class="bb-action" ${attr}>${esc(label)} <span aria-hidden="true">→</span></button>`;
    }
    return `<a class="bb-action" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  }

  function renderBulletinItemHtml(bulletin, interactive) {
    const tone = VALID_BULLETIN_TONES.has(bulletin.tone) ? bulletin.tone : 'info';
    const toneLabel = bulletin.tag || BULLETIN_TONE_LABELS[tone] || BULLETIN_TONE_LABELS.info;
    const expText = formatDate(bulletin.expiresAt);
    const updatedText = formatTime(bulletin.updatedAt || bulletin.createdAt);
    const actionHtml = renderBulletinActionHtml(bulletin, interactive);

    return `
      <article class="bb-item is-${esc(tone)}${bulletin.pinned ? ' is-pinned' : ''}" data-bulletin-id="${esc(bulletin.id)}">
        <div class="bb-item-top">
          <div class="bb-item-badges">
            <span class="bb-tone is-${esc(tone)}">${bulletinToneIconSvg(tone)}<span>${esc(toneLabel)}</span></span>
            ${bulletin.pinned ? '<span class="bb-pin">Ghim</span>' : ''}
          </div>
          <div class="bb-item-dates">
            ${expText ? `<span>Hết hạn ${esc(expText)}</span>` : ''}
            ${updatedText ? `<span>${esc(updatedText)}</span>` : ''}
          </div>
        </div>
        <h3 class="bb-item-title">${esc(bulletin.title)}</h3>
        ${bulletin.body ? `<p class="bb-item-body">${formatMultilineHtml(bulletin.body)}</p>` : ''}
        ${actionHtml ? `<div class="bb-item-foot">${actionHtml}</div>` : ''}
      </article>`;
  }

  function renderBulletinBoardHtml(bulletins, options) {
    const opts = options || {};
    const list = Array.isArray(bulletins) ? bulletins : [];
    if (!list.length) return '';
    const interactive = Boolean(opts.interactive);
    const expanded = Boolean(opts.expanded);
    const collapsedLimit = sanitizePositiveInt(opts.collapsedLimit, 2);
    const hasMore = list.length > collapsedLimit;
    const visible = !interactive || expanded ? list : list.slice(0, collapsedLimit);
    const hiddenCount = Math.max(0, list.length - collapsedLimit);

    return `
      <section class="bb-board" aria-label="Bảng tin chung">
        <div class="bb-head">
          <div class="bb-head-left">
            <span class="bb-dot" aria-hidden="true"></span>
            <h2 class="bb-heading">Bảng tin</h2>
            <span class="bb-count">${list.length}</span>
          </div>
          ${interactive && hasMore ? `<button type="button" class="bb-toggle" data-bb-toggle="1" aria-expanded="${expanded}">${expanded ? 'Thu gọn' : `Xem thêm ${hiddenCount} tin`}</button>` : ''}
        </div>
        <div class="bb-list">${visible.map((b) => renderBulletinItemHtml(b, interactive)).join('')}</div>
      </section>`;
  }

  function renderScopeChips(resolved, interactive) {
    const minigame = resolved.minigame;
    const chips = [];
    if (minigame.scopeType === 'other') {
      return '<span class="mg-chip is-other">Yêu cầu khác</span>';
    }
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
          ? '<span class="mg-chip is-meta">Tính trang phục mới từ mốc từng tướng</span>'
          : `<span class="mg-chip is-meta">Tính từ mốc ${minigame.baselineCount}</span>`
      );
    }
    const f = minigame.filters || {};
    if (f.vietnameseOnly) chips.push('<span class="mg-chip is-meta">Trang phục Việt Nam</span>');
    if (f.rank) chips.push(`<span class="mg-chip is-meta">Hạng ${esc(f.rank)}</span>`);
    if (f.credit) chips.push(`<span class="mg-chip is-meta">Tác giả: ${esc(f.credit)}</span>`);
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
    return `<div class="mg-champ-kpis" aria-label="Tiến độ từng nhân vật">${rows}</div>`;
  }

  function computeExpandPreviewNumbers(minigame, status, config, limitMap) {
    const champ = minigame.expandReward.champion;
    const amount = sanitizePositiveInt(minigame.expandReward.amount, 1);
    const baseTarget = getChampionBaseTarget(config, champ);
    const entry = getChampionExpandEntry(limitMap, champ);
    const applied = status === 'completed' && minigame.expandReward.autoApply !== false;
    const currentEffective = baseTarget + (entry ? entry.bonus : 0);
    const alreadyCounted = Boolean(entry && entry.sources.some((s) => s.id === minigame.id));

    if (applied) {
      const after = alreadyCounted ? currentEffective : currentEffective + amount;
      const before = Math.max(baseTarget, after - amount);
      return { before, after, amount, applied: true };
    }
    return { before: currentEffective, after: currentEffective + amount, amount, applied: false };
  }

  function renderExpandLimitRewardHtml(resolved, status, options) {
    const mg = resolved.minigame;
    const interactive = Boolean(options?.interactive);
    const champ = mg.expandReward.champion;
    const charInfo = options?.charactersByNorm?.get(norm(champ)) || null;
    const nums = computeExpandPreviewNumbers(mg, status, options?.config, options?.limitMap);
    const thumbHtml = charInfo?.thumb
      ? `<img class="mg-expand-thumb" width="640" height="360" src="${esc(charInfo.thumb)}" alt="${esc(champ)}" loading="lazy" decoding="async">`
      : '<span class="mg-expand-thumb is-empty" aria-hidden="true">+</span>';
    const champHtml = interactive
      ? `<button type="button" class="mg-expand-champ" data-char="${esc(champ)}">${esc(champ)} <span aria-hidden="true">→</span></button>`
      : `<span class="mg-expand-champ is-static">${esc(champ)}</span>`;
    const stateTag = nums.applied
      ? '<span class="mg-expand-state is-applied">✓ Đã nâng tự động</span>'
      : mg.expandReward.autoApply !== false
        ? '<span class="mg-expand-state is-auto">Tự động mở rộng khi đạt</span>'
        : '<span class="mg-expand-state">Mở rộng thủ công</span>';
    const extraTitle = mg.rewardTitle && norm(mg.rewardTitle) !== norm(`+${nums.amount} suất cho ${champ}`) && norm(mg.rewardTitle) !== norm(`+${nums.amount} slot cho ${champ}`) ? mg.rewardTitle : '';

    return `
      <div class="mg-reward is-expand${nums.applied ? ' is-applied' : ''}">
        ${thumbHtml}
        <div class="mg-reward-copy">
          <div class="mg-reward-head">
            <span class="mg-reward-label">Mở rộng giới hạn</span>
            <span class="mg-expand-delta">+${nums.amount} suất</span>
            ${mg.rewardTag ? `<span class="mg-reward-tag">${esc(mg.rewardTag)}</span>` : ''}
            ${stateTag}
          </div>
          <div class="mg-expand-main">
            ${champHtml}
            <span class="mg-expand-eq" aria-label="Giới hạn tăng từ ${nums.before} lên ${nums.after} trang phục">
              <span>${nums.before}</span>
              <span class="mg-expand-arrow" aria-hidden="true">→</span>
              <strong>${nums.after}</strong>
              <small>trang phục</small>
            </span>
          </div>
          ${extraTitle ? `<p class="mg-reward-extra">${esc(extraTitle)}</p>` : ''}
          ${mg.rewardDetail ? `<p class="mg-reward-detail">${esc(mg.rewardDetail)}</p>` : ''}
        </div>
      </div>`;
  }

  function renderClassicRewardHtml(minigame) {
    const giftSvg =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 4.8 0 0 1 12 8a4.8 4.8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>';
    return `
      <div class="mg-reward">
        <span class="mg-reward-icon">${giftSvg}</span>
        <div class="mg-reward-copy">
          <div class="mg-reward-head">
            <span class="mg-reward-label">Phần thưởng</span>
            ${minigame.rewardTag ? `<span class="mg-reward-tag">${esc(minigame.rewardTag)}</span>` : ''}
          </div>
          <strong class="mg-reward-title">${esc(minigame.rewardTitle || 'Chưa cập nhật phần thưởng')}</strong>
          ${minigame.rewardDetail ? `<p class="mg-reward-detail">${esc(minigame.rewardDetail)}</p>` : ''}
        </div>
      </div>`;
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

    const customReqHtml = resolved.isCustomRequirement
      ? `<div class="mg-custom-req">
          <span class="mg-custom-req-label">Yêu cầu cần hoàn thành</span>
          <p class="mg-custom-req-text">${mg.customRequirement ? formatMultilineHtml(mg.customRequirement) : '<span class="mg-custom-req-empty">Chưa nhập nội dung yêu cầu.</span>'}</p>
        </div>`
      : '';

    const customStatusText = status === 'completed'
      ? 'Đã xác nhận hoàn thành yêu cầu'
      : status === 'upcoming'
        ? 'Sắp mở · Chưa bắt đầu đánh giá'
        : 'Chờ xác nhận thủ công khi đạt yêu cầu';

    const ratioHtml = resolved.isMultiChampion
      ? `<span class="mg-ratio"><strong>${resolved.completedChampions}</strong><span class="mg-sep">/</span><span>${resolved.totalChampions}</span> <small>tướng đạt mốc ${resolved.perTarget} trang phục</small></span>`
      : `<span class="mg-ratio"><strong>${resolved.current}</strong><span class="mg-sep">/</span><span>${resolved.target}</span> <small>trang phục</small></span>`;

    const pctValue = resolved.isMultiChampion ? resolved.percent : resolved.rawPercent;
    const caption = resolved.isMultiChampion
      ? resolved.completedChampions === resolved.totalChampions && resolved.totalChampions > 0
        ? `Tất cả ${resolved.totalChampions} tướng đều đã đạt tối thiểu ${resolved.perTarget} trang phục`
        : resolved.achieved
          ? `Đã đánh dấu hoàn thành · Hiện đạt ${resolved.completedChampions}/${resolved.totalChampions} tướng (${resolved.current}/${resolved.target} trang phục)`
          : `Cộng dồn ${resolved.current}/${resolved.target} trang phục · Còn thiếu ${resolved.remaining} trang phục (mỗi tướng đủ ${resolved.perTarget} trang phục)`
      : resolved.achieved
        ? `Đã hoàn thành mục tiêu${resolved.overflow > 0 ? ` (+${resolved.overflow} vượt mốc)` : ''}`
        : `Còn ${resolved.remaining} trang phục nữa để mở phần thưởng`;

    const rewardHtml = isExpandRewardActive(mg)
      ? renderExpandLimitRewardHtml(resolved, status, opts)
      : renderClassicRewardHtml(mg);

    const diff = VALID_DIFFICULTIES.has(mg.difficulty) ? mg.difficulty : '';
    const diffClass = diff ? ` is-diff-${esc(diff)}` : '';
    const diffAttr = diff ? ` data-difficulty="${esc(diff)}"` : '';
    const diffBadgeHtml = renderDifficultyBadgeHtml(diff);

    return `
      <article class="mg-card is-${esc(status)}${mg.pinned ? ' is-pinned' : ''}${diffClass}" data-minigame-id="${esc(mg.id)}"${diffAttr}>
        <div class="mg-card-body">
          <div class="mg-top">
            <div class="mg-badges">
              <span class="mg-status is-${esc(status)}">${statusIconSvg(status)}<span>${esc(label)}</span></span>
              ${diffBadgeHtml}
              ${mg.pinned ? '<span class="mg-pin">Ghim</span>' : ''}
            </div>
            ${deadlineText ? `<span class="mg-deadline">Hạn ${esc(deadlineText)}</span>` : ''}
          </div>
          <h3 class="mg-title">${esc(mg.title || 'Thử thách mới')}</h3>
          ${mg.description ? `<p class="mg-desc">${esc(mg.description)}</p>` : ''}
          ${chipsHtml ? `<div class="mg-chips">${chipsHtml}</div>` : ''}
          ${customReqHtml}
          ${champKpisHtml}
          ${resolved.isCustomRequirement
            ? `<div class="mg-custom-status is-${esc(status)}">
                <span class="mg-custom-status-dot" aria-hidden="true"></span>
                <span>${esc(customStatusText)}</span>
              </div>`
            : `<div class="mg-meter-block">
                <div class="mg-meter-readout">
                  ${ratioHtml}
                  <span class="mg-pct">${pctValue}%</span>
                </div>
                <div class="mg-track" role="progressbar" aria-label="Tiến độ ${esc(mg.title || 'thử thách')}" aria-valuemin="0" aria-valuemax="${resolved.target}" aria-valuenow="${Math.min(resolved.current, resolved.target)}">
                  <i class="mg-fill is-${esc(status)}" style="width:${resolved.percent}%"></i>
                </div>
                <p class="mg-caption">${esc(caption)}</p>
              </div>`}
        </div>
        ${rewardHtml}
      </article>`;
  }

  async function fetchJsonWithFallback(urls, cacheMode) {
    let lastError = null;
    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: cacheMode || 'no-cache' });
        if (!res.ok) throw new Error(`Mã lỗi ${res.status}`);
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
    BULLETIN_TONE_LABELS,
    DIFFICULTY_LABELS,
    DIFFICULTY_ORDER,
    slug,
    norm,
    alphaCompare,
    esc,
    formatTime,
    formatDate,
    todayIsoVn,
    thumb640,
    championThumb,
    buildCatalogueModel,
    sanitizePositiveInt,
    sanitizeNonNegativeInt,
    sanitizeSafeUrl,
    createDefaultConfig,
    normalizeExpandReward,
    normalizeMinigame,
    normalizeBulletin,
    normalizeConfig,
    cloneConfig,
    pruneConfigForSave,
    comparableConfigSignature,
    getChampionBaseTarget,
    computeEffectiveLimitMap,
    getChampionExpandEntry,
    getChampionTarget,
    computeChampionProgress,
    isExpandRewardActive,
    formatRewardLabel,
    countMatchingArtworks,
    countByChampion,
    resolveMinigameProgress,
    formatCompactProgress,
    getPublicMinigames,
    effectiveCardStatus,
    isBulletinExpired,
    isBulletinVisible,
    getPublicBulletins,
    renderBulletinBoardHtml,
    suggestMinigameDifficulty,
    renderDifficultyBadgeHtml,
    renderMinigameCardHtml,
    savePublishedCache,
    fetchCatalogue,
    fetchTaskTrackerConfig
  };
})();
