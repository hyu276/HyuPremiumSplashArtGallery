window.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const T = window.HyuTaskTracker;
  if (!T) return;

  const OWNER = 'hyu276';
  const API_BASE = `https://api.github.com/repos/${T.REPO}`;
  const DRAFT_KEY = 'hyu_tasktrack_draft_v1';
  const IDB_NAME = 'hyu-premium-admin-credentials-v1';
  const IDB_STORE = 'secrets';
  const IDB_KEY = 'device-key';
  const IDB_TOKEN = 'sealed-pat';
  const PRESETS = [50, 100, 150, 200];

  const state = {
    token: '',
    user: '',
    branchExists: false,
    remoteSha: '',
    published: T.createDefaultConfig(),
    working: T.createDefaultConfig(),
    catalogue: { characters: [], publicItems: [], ranks: [], credits: [], totalSkins: 0, generatedAt: '' },
    charactersByNorm: new Map(),
    activeTab: 'targets',
    targetQuery: '',
    targetFilter: 'all',
    targetSort: 'most',
    selectedChars: new Set(),
    targetErrors: new Map(),
    mgFilter: 'all',
    editingMgId: '',
    mgDraft: null,
    champSearch: '',
    champSort: 'least',
    expandChampSearch: '',
    bbFilter: 'all',
    editingBbId: '',
    bbDraft: null
  };

  function createEmptyMinigame(sortOrder) {
    return T.normalizeMinigame(
      {
        id: '',
        title: '',
        description: '',
        scopeType: 'champions',
        customRequirement: '',
        champions: [],
        countMode: 'total',
        baselineCount: 0,
        target: 100,
        filters: { vietnameseOnly: false, rank: '', credit: '' },
        rewardType: 'expand_limit',
        expandReward: { champion: '', amount: 1, autoApply: true },
        rewardTitle: '',
        rewardDetail: '',
        rewardTag: '',
        status: 'active',
        difficulty: '',
        pinned: false,
        deadline: '',
        sortOrder: sortOrder || 1
      },
      0
    );
  }

  function createEmptyBulletin(sortOrder) {
    return T.normalizeBulletin(
      {
        id: '',
        title: '',
        body: '',
        tone: 'info',
        tag: '',
        pinned: false,
        active: true,
        expiresAt: '',
        linkLabel: '',
        linkUrl: '',
        createdAt: '',
        updatedAt: '',
        sortOrder: sortOrder || 1
      },
      0
    );
  }

  state.mgDraft = createEmptyMinigame(1);
  state.bbDraft = createEmptyBulletin(1);

  const el = {
    authView: document.getElementById('auth-view'),
    authForm: document.getElementById('auth-form'),
    patInput: document.getElementById('pat-input'),
    rememberPat: document.getElementById('remember-pat'),
    loginBtn: document.getElementById('login-btn'),
    authStatus: document.getElementById('auth-status'),
    topbarActions: document.getElementById('topbar-actions'),
    dirtyPill: document.getElementById('dirty-pill'),
    revertBtn: document.getElementById('revert-btn'),
    publishBtn: document.getElementById('publish-btn'),
    logoutBtn: document.getElementById('logout-btn'),
    workspaceView: document.getElementById('workspace-view'),
    workspaceMeta: document.getElementById('workspace-meta'),
    workspaceStatus: document.getElementById('workspace-status'),
    reloadBtn: document.getElementById('reload-btn'),
    tabTargets: document.getElementById('tab-targets'),
    tabMinigames: document.getElementById('tab-minigames'),
    tabBulletins: document.getElementById('tab-bulletins'),
    panelTargets: document.getElementById('panel-targets'),
    panelMinigames: document.getElementById('panel-minigames'),
    panelBulletins: document.getElementById('panel-bulletins'),
    badgeCustomCount: document.getElementById('badge-custom-count'),
    badgeMgCount: document.getElementById('badge-mg-count'),
    badgeBbCount: document.getElementById('badge-bb-count'),
    defaultTargetInput: document.getElementById('default-target-input'),
    applyDefaultBtn: document.getElementById('apply-default-btn'),
    targetsStats: document.getElementById('targets-stats'),
    targetSearch: document.getElementById('target-search'),
    targetFilters: document.getElementById('target-filters'),
    targetSort: document.getElementById('target-sort'),
    selectAllVisible: document.getElementById('select-all-visible'),
    selectedCountLabel: document.getElementById('selected-count-label'),
    bulkTargetInput: document.getElementById('bulk-target-input'),
    bulkApplyBtn: document.getElementById('bulk-apply-btn'),
    bulkResetBtn: document.getElementById('bulk-reset-btn'),
    bumpOverflowBtn: document.getElementById('bump-overflow-btn'),
    targetsTableContainer: document.getElementById('targets-table-container'),
    newMgBtn: document.getElementById('new-mg-btn'),
    mgStatusFilters: document.getElementById('mg-status-filters'),
    mgList: document.getElementById('mg-list'),
    mgLivePreview: document.getElementById('mg-live-preview'),
    mgForm: document.getElementById('mg-form'),
    mgFormTitle: document.getElementById('mg-form-title'),
    mgToBulletinBtn: document.getElementById('mg-to-bulletin-btn'),
    mgCancelBtn: document.getElementById('mg-cancel-btn'),
    mgResetFormBtn: document.getElementById('mg-reset-form-btn'),
    mgTitleInput: document.getElementById('mg-title-input'),
    mgDescInput: document.getElementById('mg-desc-input'),
    mgStatusSelect: document.getElementById('mg-status-select'),
    mgDeadlineInput: document.getElementById('mg-deadline-input'),
    mgDiffGroup: document.getElementById('mg-diff-group'),
    mgSuggestDiffBtn: document.getElementById('mg-suggest-diff-btn'),
    mgDiffHint: document.getElementById('mg-diff-hint'),
    mgPinnedInput: document.getElementById('mg-pinned-input'),
    mgScopeSelect: document.getElementById('mg-scope-select'),
    mgModeField: document.getElementById('mg-mode-field'),
    mgModeSelect: document.getElementById('mg-mode-select'),
    mgCustomReqField: document.getElementById('mg-custom-req-field'),
    mgCustomReqInput: document.getElementById('mg-custom-req-input'),
    mgTargetField: document.getElementById('mg-target-field'),
    mgSummaryField: document.getElementById('mg-summary-field'),
    mgFiltersDetails: document.getElementById('mg-filters-details'),
    mgChampionsField: document.getElementById('mg-champions-field'),
    mgSelectedChips: document.getElementById('mg-selected-chips'),
    mgChampSearch: document.getElementById('mg-champ-search'),
    mgChampSort: document.getElementById('mg-champ-sort'),
    mgChampMeta: document.getElementById('mg-champ-meta'),
    mgChampResults: document.getElementById('mg-champ-results'),
    mgBaselineField: document.getElementById('mg-baseline-field'),
    mgBaselineInput: document.getElementById('mg-baseline-input'),
    mgSnapBaselineBtn: document.getElementById('mg-snap-baseline-btn'),
    mgTargetInput: document.getElementById('mg-target-input'),
    mgTargetLabel: document.getElementById('mg-target-label'),
    mgLiveKpiSummary: document.getElementById('mg-live-kpi-summary'),
    mgVnOnlyInput: document.getElementById('mg-vn-only-input'),
    mgRankSelect: document.getElementById('mg-rank-select'),
    mgCreditSelect: document.getElementById('mg-credit-select'),
    mgRewardTypeGroup: document.getElementById('mg-reward-type-group'),
    mgExpandFields: document.getElementById('mg-expand-fields'),
    mgExpandChampSearch: document.getElementById('mg-expand-champ-search'),
    mgExpandChampSelect: document.getElementById('mg-expand-champ-select'),
    mgExpandAmountInput: document.getElementById('mg-expand-amount-input'),
    mgExpandPresets: document.getElementById('mg-expand-presets'),
    mgExpandAutoInput: document.getElementById('mg-expand-auto-input'),
    mgExpandPreviewNote: document.getElementById('mg-expand-preview-note'),
    mgRewardTagInput: document.getElementById('mg-reward-tag-input'),
    mgRewardTitleLabel: document.getElementById('mg-reward-title-label'),
    mgRewardTitleInput: document.getElementById('mg-reward-title-input'),
    mgRewardDetailInput: document.getElementById('mg-reward-detail-input'),
    mgFormStatus: document.getElementById('mg-form-status'),
    newBbBtn: document.getElementById('new-bb-btn'),
    bbStatusFilters: document.getElementById('bb-status-filters'),
    bbList: document.getElementById('bb-list'),
    bbLivePreview: document.getElementById('bb-live-preview'),
    bbForm: document.getElementById('bb-form'),
    bbFormTitle: document.getElementById('bb-form-title'),
    bbCancelBtn: document.getElementById('bb-cancel-btn'),
    bbResetFormBtn: document.getElementById('bb-reset-form-btn'),
    bbTitleInput: document.getElementById('bb-title-input'),
    bbToneSelect: document.getElementById('bb-tone-select'),
    bbTagInput: document.getElementById('bb-tag-input'),
    bbBodyInput: document.getElementById('bb-body-input'),
    bbExpiresInput: document.getElementById('bb-expires-input'),
    bbLinkPresetSelect: document.getElementById('bb-link-preset-select'),
    bbLinkLabelField: document.getElementById('bb-link-label-field'),
    bbLinkLabelInput: document.getElementById('bb-link-label-input'),
    bbLinkUrlField: document.getElementById('bb-link-url-field'),
    bbLinkUrlInput: document.getElementById('bb-link-url-input'),
    bbPinnedInput: document.getElementById('bb-pinned-input'),
    bbActiveInput: document.getElementById('bb-active-input'),
    bbFormStatus: document.getElementById('bb-form-status')
  };

  function workingLimitMap() {
    return T.computeEffectiveLimitMap(state.working, state.catalogue.publicItems);
  }

  /* ---- Encrypted IndexedDB Session (shared with admin.html) ---- */
  function openIdb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined' || !globalThis.crypto?.subtle || !window.isSecureContext) {
        reject(new Error('Trình duyệt không hỗ trợ lưu phiên mã hóa.'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function idbGet(db, key) {
    return new Promise((resolve, reject) => {
      const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function idbPut(db, key, val) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function idbClear(db) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function saveSessionToken(token) {
    const db = await openIdb();
    try {
      let key = await idbGet(db, IDB_KEY);
      if (!key) {
        key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
        await idbPut(db, IDB_KEY, key);
      }
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(token));
      await idbPut(db, IDB_TOKEN, { version: 1, iv: Array.from(iv), data: Array.from(new Uint8Array(data)) });
    } finally {
      db.close();
    }
  }

  async function restoreSessionToken() {
    try {
      const db = await openIdb();
      try {
        const key = await idbGet(db, IDB_KEY);
        const sealed = await idbGet(db, IDB_TOKEN);
        if (!key || !sealed || sealed.version !== 1) return '';
        const plain = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: new Uint8Array(sealed.iv) },
          key,
          new Uint8Array(sealed.data)
        );
        const token = new TextDecoder().decode(plain);
        return token.startsWith('github_pat_') ? token : '';
      } finally {
        db.close();
      }
    } catch {
      return '';
    }
  }

  async function clearSessionToken() {
    try {
      const db = await openIdb();
      try {
        await idbClear(db);
      } finally {
        db.close();
      }
    } catch {
      // ignore storage errors on logout
    }
  }

  /* ---- Draft Persistence (config only, never PAT) ---- */
  function saveLocalDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(T.pruneConfigForSave(state.working)));
    } catch {
      // ignore quota errors
    }
  }

  function loadLocalDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      return raw ? T.normalizeConfig(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }

  function clearLocalDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
  }

  /* ---- GitHub API ---- */
  function decodeBase64(value) {
    const bytes = Uint8Array.from(atob(String(value || '').replace(/\s+/g, '')), (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function encodeBase64(value) {
    const bytes = new TextEncoder().encode(value);
    return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
  }

  async function ghRequest(url, options) {
    const opts = options || {};
    const res = await fetch(url, {
      ...opts,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        Authorization: `Bearer ${state.token}`,
        ...(opts.headers || {})
      }
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(body.message || `Mã lỗi ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return body;
  }

  async function verifyGitHubOwner(token) {
    if (!token.startsWith('github_pat_')) {
      throw new Error('Vui lòng dùng mã truy cập GitHub bắt đầu bằng github_pat_.');
    }
    const prev = state.token;
    state.token = token;
    try {
      const [user, repo] = await Promise.all([
        ghRequest('https://api.github.com/user'),
        ghRequest(API_BASE)
      ]);
      if (String(user.login || '').toLowerCase() !== OWNER) {
        throw new Error(`Mã truy cập phải thuộc tài khoản chủ kho lưu trữ @${OWNER}.`);
      }
      if (!repo.permissions?.push && !repo.permissions?.admin) {
        throw new Error('Mã truy cập cần quyền Đọc và ghi nội dung cho kho lưu trữ này.');
      }
      return String(user.login);
    } catch (err) {
      state.token = prev;
      if (err.status === 401 || err.status === 403) {
        throw new Error('Mã truy cập không hợp lệ hoặc đã hết hạn.');
      }
      throw err;
    }
  }

  async function readConfigFromGitHub() {
    const refQuery = encodeURIComponent(T.CONFIG_BRANCH);
    try {
      const file = await ghRequest(`${API_BASE}/contents/${T.CONFIG_FILE_PATH}?ref=${refQuery}`);
      return {
        config: T.normalizeConfig(JSON.parse(decodeBase64(file.content))),
        sha: String(file.sha || ''),
        branchExists: true
      };
    } catch (err) {
      if (err.status !== 404) throw err;
      try {
        await ghRequest(`${API_BASE}/git/ref/heads/${encodeURIComponent(T.CONFIG_BRANCH)}`);
        return { config: T.createDefaultConfig(), sha: '', branchExists: true };
      } catch (refErr) {
        if (refErr.status !== 404) throw refErr;
        return { config: T.createDefaultConfig(), sha: '', branchExists: false };
      }
    }
  }

  async function publishOrphanBranch(jsonText) {
    const blob = await ghRequest(`${API_BASE}/git/blobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: jsonText, encoding: 'utf-8' })
    });
    const tree = await ghRequest(`${API_BASE}/git/trees`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tree: [{ path: T.CONFIG_FILE_PATH, mode: '100644', type: 'blob', sha: blob.sha }]
      })
    });
    const commit = await ghRequest(`${API_BASE}/git/commits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'content(tasktrack): khởi tạo giới hạn, thử thách và bảng tin',
        tree: tree.sha,
        parents: []
      })
    });
    await ghRequest(`${API_BASE}/git/refs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: `refs/heads/${T.CONFIG_BRANCH}`, sha: commit.sha })
    });
    return { sha: blob.sha, commitSha: commit.sha, branchExists: true };
  }

  function autoPromoteAchievedStatus(minigame) {
    if (!minigame || minigame.status !== 'active') return minigame;
    const resolved = T.resolveMinigameProgress(minigame, state.catalogue.publicItems);
    return resolved.achieved ? { ...minigame, status: 'completed' } : minigame;
  }

  async function publishConfigToGitHub() {
    const clean = T.pruneConfigForSave(state.working);
    clean.minigames = clean.minigames.map(autoPromoteAchievedStatus);
    clean.updatedAt = new Date().toISOString();
    const jsonText = `${JSON.stringify(clean, null, 2)}\n`;

    if (!state.branchExists) {
      const created = await publishOrphanBranch(jsonText);
      const reread = await readConfigFromGitHub();
      return { clean, sha: reread.sha || created.sha, commitSha: created.commitSha, branchExists: true };
    }

    const payload = {
      branch: T.CONFIG_BRANCH,
      message: 'content(tasktrack): cập nhật giới hạn, thử thách và bảng tin',
      content: encodeBase64(jsonText)
    };
    if (state.remoteSha) payload.sha = state.remoteSha;

    const updated = await ghRequest(`${API_BASE}/contents/${T.CONFIG_FILE_PATH}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return {
      clean,
      sha: String(updated.content?.sha || ''),
      commitSha: String(updated.commit?.sha || ''),
      branchExists: true
    };
  }

  /* ---- Status & Dirty Tracking ---- */
  function setStatus(target, text, type) {
    target.textContent = text;
    target.className = `tt-status${type ? ` is-${type}` : ''}`;
  }

  function setBanner(text, type) {
    if (!text) {
      el.workspaceStatus.hidden = true;
      el.workspaceStatus.textContent = '';
      return;
    }
    el.workspaceStatus.hidden = false;
    el.workspaceStatus.textContent = text;
    el.workspaceStatus.className = `tt-banner-status${type ? ` is-${type}` : ''}`;
  }

  function countChanges() {
    const pub = T.pruneConfigForSave(state.published);
    const cur = T.pruneConfigForSave(state.working);
    let diff = pub.defaultTarget !== cur.defaultTarget ? 1 : 0;
    const allKeys = new Set([...Object.keys(pub.championTargets), ...Object.keys(cur.championTargets)]);
    for (const key of allKeys) {
      if (pub.championTargets[key] !== cur.championTargets[key]) diff += 1;
    }
    if (JSON.stringify(pub.minigames) !== JSON.stringify(cur.minigames)) {
      diff += Math.max(1, Math.abs(pub.minigames.length - cur.minigames.length));
    }
    if (JSON.stringify(pub.bulletins) !== JSON.stringify(cur.bulletins)) {
      diff += Math.max(1, Math.abs(pub.bulletins.length - cur.bulletins.length));
    }
    return diff;
  }

  function refreshDirtyUi() {
    const dirty = T.comparableConfigSignature(state.working) !== T.comparableConfigSignature(state.published);
    const count = dirty ? countChanges() : 0;
    el.dirtyPill.textContent = dirty ? `${count} thay đổi chưa xuất bản` : 'Đã đồng bộ';
    el.dirtyPill.classList.toggle('is-dirty', dirty);
    el.revertBtn.disabled = !dirty;
    el.publishBtn.disabled = !dirty;

    const customCount = Object.keys(T.pruneConfigForSave(state.working).championTargets).length;
    el.badgeCustomCount.textContent = String(customCount);
    el.badgeMgCount.textContent = String(state.working.minigames.length);
    if (el.badgeBbCount) el.badgeBbCount.textContent = String(state.working.bulletins.length);
  }

  function switchTab(tab) {
    state.activeTab = tab === 'minigames' ? 'minigames' : tab === 'bulletins' ? 'bulletins' : 'targets';
    el.tabTargets.setAttribute('aria-selected', String(state.activeTab === 'targets'));
    el.tabMinigames.setAttribute('aria-selected', String(state.activeTab === 'minigames'));
    el.tabBulletins.setAttribute('aria-selected', String(state.activeTab === 'bulletins'));
    el.panelTargets.hidden = state.activeTab !== 'targets';
    el.panelMinigames.hidden = state.activeTab !== 'minigames';
    el.panelBulletins.hidden = state.activeTab !== 'bulletins';
  }

  /* ---- Tab 1: Targets (Base + Live Auto-Expanded Limits) ---- */
  function getFilteredTargetRows() {
    const q = T.norm(state.targetQuery);
    const limitMap = workingLimitMap();
    const rows = state.catalogue.characters
      .filter((c) => !q || c.normName.includes(q))
      .map((c) => ({ char: c, progress: T.computeChampionProgress(c.name, c.count, state.working, limitMap) }))
      .filter(({ progress: p }) => {
        if (state.targetFilter === 'custom') return p.isCustomTarget;
        if (state.targetFilter === 'expanded') return p.expandBonus > 0;
        if (state.targetFilter === 'achieved') return p.achieved;
        if (state.targetFilter === 'near') return !p.achieved && p.rawPercent >= 80;
        return true;
      });

    rows.sort((a, b) => {
      if (state.targetSort === 'most') return b.char.count - a.char.count || T.alphaCompare(a.char.name, b.char.name);
      if (state.targetSort === 'progress') return b.progress.rawPercent - a.progress.rawPercent || b.char.count - a.char.count;
      if (state.targetSort === 'target') return b.progress.target - a.progress.target || T.alphaCompare(a.char.name, b.char.name);
      return T.alphaCompare(a.char.name, b.char.name);
    });
    return rows;
  }

  function isCharDirty(name) {
    return T.getChampionBaseTarget(state.working, name) !== T.getChampionBaseTarget(state.published, name);
  }

  function renderTargetsStats() {
    const limitMap = workingLimitMap();
    const total = state.catalogue.characters.length;
    let achieved = 0;
    let custom = 0;
    let expanded = 0;
    let near = 0;
    for (const c of state.catalogue.characters) {
      const p = T.computeChampionProgress(c.name, c.count, state.working, limitMap);
      if (p.achieved) achieved += 1;
      if (p.isCustomTarget) custom += 1;
      if (p.expandBonus > 0) expanded += 1;
      if (!p.achieved && p.rawPercent >= 80) near += 1;
    }
    el.targetsStats.innerHTML = `
      <div class="tt-stat"><strong>${total}</strong><span>Nhân vật</span></div>
      <div class="tt-stat is-warn"><strong>${custom}</strong><span>Đã tùy chỉnh</span></div>
      <div class="tt-stat"><strong>${expanded}</strong><span>Mở rộng (+suất)</span></div>
      <div class="tt-stat is-ok"><strong>${achieved}</strong><span>Đạt / Vượt mốc</span></div>
      <div class="tt-stat"><strong>${near}</strong><span>Sắp đạt (≥80%)</span></div>`;
  }

  function updateBulkBar(visibleRows) {
    const selectedCount = state.selectedChars.size;
    el.selectedCountLabel.textContent = selectedCount ? `Đã chọn ${selectedCount} tướng` : 'Chọn tất cả đang hiện';
    el.bulkApplyBtn.disabled = !selectedCount;
    el.bulkResetBtn.disabled = !selectedCount;
    const allVisibleSelected = visibleRows.length > 0 && visibleRows.every((r) => state.selectedChars.has(r.char.name));
    el.selectAllVisible.checked = allVisibleSelected;
  }

  function renderTargetsTable() {
    el.defaultTargetInput.value = String(state.working.defaultTarget);
    renderTargetsStats();

    const rows = getFilteredTargetRows();
    updateBulkBar(rows);

    for (const btn of el.targetFilters.querySelectorAll('[data-tf]')) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-tf') === state.targetFilter));
    }

    if (!rows.length) {
      el.targetsTableContainer.innerHTML = '<div class="tt-empty">Không có nhân vật nào khớp bộ lọc hiện tại.</div>';
      return;
    }

    const bodyHtml = rows
      .map(({ char: c, progress: p }) => {
        const checked = state.selectedChars.has(c.name) ? ' checked' : '';
        const dirtyClass = isCharDirty(c.name) ? ' is-dirty' : '';
        const err = state.targetErrors.get(c.name) || '';
        const thumbHtml = c.thumb
          ? `<img class="tt-thumb" width="640" height="360" src="${T.esc(c.thumb)}" alt="" loading="lazy" decoding="async">`
          : '<div class="tt-thumb tt-thumb-empty">0</div>';
        const presetsHtml = PRESETS.map(
          (val) => `<button type="button" class="tt-preset-btn${p.baseTarget === val ? ' is-active' : ''}" data-preset="${val}" data-char-name="${T.esc(c.name)}">${val}</button>`
        ).join('');
        const isOver = p.overflow > 0;
        const barClass = isOver ? 'is-over' : p.achieved ? 'is-achieved' : '';
        const bonusTag = p.expandBonus > 0
          ? `<span class="tt-expand-bonus-tag" title="Tự cộng từ thử thách đã đạt: ${T.esc(p.expandSources.map((s) => `+${s.amount} (${s.title})`).join(', '))}">+${p.expandBonus} → ${p.target}</span>`
          : '';
        const statusPill = isOver
          ? `<span class="tt-pill is-over">Vượt mốc +${p.overflow}</span>`
          : p.achieved
            ? '<span class="tt-pill is-achieved">Đạt mốc</span>'
            : p.expandBonus > 0
              ? `<span class="tt-pill is-expand">Mở rộng +${p.expandBonus}</span>`
              : p.isCustomTarget
                ? '<span class="tt-pill is-custom">Tùy chỉnh</span>'
                : '<span class="tt-pill">Mặc định</span>';

        return `<tr class="${dirtyClass.trim()}" data-row-char="${T.esc(c.name)}">
          <td><input type="checkbox" data-sel-char="${T.esc(c.name)}" aria-label="Chọn ${T.esc(c.name)}"${checked}></td>
          <td><div class="tt-char-cell">${thumbHtml}<span class="tt-char-name">${T.esc(c.name)}</span></div></td>
          <td class="tt-num-cell${isOver ? ' is-over' : ''}">${c.count}</td>
          <td class="tt-td-target">
            <div class="tt-target-editor">
              <input type="number" min="1" max="9999" step="1" class="tt-input is-num${err ? ' is-invalid' : ''}" data-target-input="${T.esc(c.name)}" value="${p.baseTarget}" aria-label="Giới hạn gốc của ${T.esc(c.name)}">
              <div class="tt-presets">${presetsHtml}</div>
              ${p.isCustomTarget ? `<button type="button" class="tt-preset-btn" data-reset-char="${T.esc(c.name)}" title="Về mặc định (${state.working.defaultTarget})">↺</button>` : ''}
              ${bonusTag}
              ${err ? `<span class="tt-row-err">${T.esc(err)}</span>` : ''}
            </div>
          </td>
          <td class="tt-td-prog tt-prog-cell">
            <div class="tt-prog-top${isOver ? ' is-over' : ''}"><span>${c.count}/${p.target}</span><span>${p.rawPercent}%</span></div>
            <div class="tt-bar"><i class="${barClass}" style="width:${p.percent}%"></i></div>
          </td>
          <td class="tt-td-status">${statusPill}</td>
        </tr>`;
      })
      .join('');

    el.targetsTableContainer.innerHTML = `
      <table class="tt-table">
        <thead>
          <tr>
            <th style="width:40px"></th>
            <th>Nhân vật</th>
            <th>Hiện có</th>
            <th>Giới hạn gốc (+ Mở rộng)</th>
            <th>Tiến độ hiệu lực</th>
            <th>Trạng thái</th>
          </tr>
        </thead>
        <tbody>${bodyHtml}</tbody>
      </table>`;
  }

  function setCharacterTarget(name, rawValue) {
    const num = Math.floor(Number(rawValue));
    if (!Number.isFinite(num) || num < 1 || num > 9999) {
      state.targetErrors.set(name, 'Nhập số nguyên từ 1 đến 9999.');
      return false;
    }
    state.targetErrors.delete(name);
    if (num === state.working.defaultTarget) {
      delete state.working.championTargets[name];
    } else {
      state.working.championTargets[name] = num;
    }
    saveLocalDraft();
    refreshDirtyUi();
    return true;
  }

  /* ---- Tab 2: Minigame Studio (Expand Limit First) ---- */
  function populateFilterSelects() {
    const curRank = state.mgDraft.filters.rank || '';
    const curCredit = state.mgDraft.filters.credit || '';
    el.mgRankSelect.innerHTML =
      '<option value="">Tất cả các hạng</option>' +
      state.catalogue.ranks.map((r) => `<option value="${T.esc(r)}"${r === curRank ? ' selected' : ''}>${T.esc(r)}</option>`).join('');
    el.mgCreditSelect.innerHTML =
      '<option value="">Tất cả tác giả</option>' +
      state.catalogue.credits.map((c) => `<option value="${T.esc(c)}"${c === curCredit ? ' selected' : ''}>${T.esc(c)}</option>`).join('');
  }

  function renderExpandChampionSelect() {
    const q = T.norm(state.expandChampSearch);
    const limitMap = workingLimitMap();
    const currentVal = state.mgDraft.expandReward?.champion || '';
    const sorted = [...state.catalogue.characters]
      .filter((c) => !q || c.normName.includes(q) || T.norm(currentVal) === c.normName)
      .sort((a, b) => {
        const pa = T.computeChampionProgress(a.name, a.count, state.working, limitMap);
        const pb = T.computeChampionProgress(b.name, b.count, state.working, limitMap);
        if (pb.overflow !== pa.overflow) return pb.overflow - pa.overflow;
        return b.count - a.count || T.alphaCompare(a.name, b.name);
      });

    el.mgExpandChampSelect.innerHTML =
      '<option value="">— Chọn nhân vật nhận thêm suất —</option>' +
      sorted
        .map((c) => {
          const p = T.computeChampionProgress(c.name, c.count, state.working, limitMap);
          const sel = T.norm(c.name) === T.norm(currentVal) ? ' selected' : '';
          const tag = p.overflow > 0 ? ` · Vượt +${p.overflow}` : p.expandBonus > 0 ? ` · Đã +${p.expandBonus}` : '';
          return `<option value="${T.esc(c.name)}"${sel}>${T.esc(c.name)} (${c.count}/${p.target}${tag})</option>`;
        })
        .join('');
    if (currentVal && !el.mgExpandChampSelect.value) {
      el.mgExpandChampSelect.value = currentVal;
    }
  }

  function guessExpandFromLegacyText(mg) {
    const text = `${mg.rewardTitle || ''} ${mg.title || ''}`;
    const slotMatch = /\+?(\d+)\s*(?:slot|suất|suat)/i.exec(text);
    const amount = slotMatch ? T.sanitizePositiveInt(slotMatch[1], 1) : 1;
    const normText = T.norm(text);
    const matchedChar = state.catalogue.characters.find((c) => normText.includes(c.normName));
    return { champion: matchedChar ? matchedChar.name : '', amount };
  }

  function updateExpandRewardUi() {
    const isExpand = state.mgDraft.rewardType === 'expand_limit';
    for (const btn of el.mgRewardTypeGroup.querySelectorAll('[data-reward-type]')) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-reward-type') === state.mgDraft.rewardType));
    }
    el.mgExpandFields.hidden = !isExpand;
    el.mgRewardTitleLabel.innerHTML = isExpand
      ? 'Ghi chú thưởng phụ (tùy chọn)'
      : 'Tên phần thưởng <span class="tt-req">*</span>';
    el.mgRewardTitleInput.placeholder = isExpand
      ? 'Để trống sẽ tự tạo theo Mở rộng giới hạn'
      : 'VD: Phát bộ ảnh siêu nét & mở bình chọn chủ đề mới';

    const curAmt = T.sanitizePositiveInt(state.mgDraft.expandReward?.amount, 1);
    for (const btn of el.mgExpandPresets.querySelectorAll('[data-expand-amt]')) {
      btn.classList.toggle('is-active', Number(btn.getAttribute('data-expand-amt')) === curAmt);
    }

    if (!isExpand) return;
    const champ = state.mgDraft.expandReward?.champion || '';
    if (!champ) {
      el.mgExpandPreviewNote.textContent = 'Chọn nhân vật nhận thêm suất để xem trước giới hạn mở rộng.';
      return;
    }
    const limitMap = workingLimitMap();
    const charObj = state.charactersByNorm.get(T.norm(champ));
    const currentSkins = charObj ? charObj.count : 0;
    const base = T.getChampionBaseTarget(state.working, champ);
    const entry = T.getChampionExpandEntry(limitMap, champ);
    const alreadyInMap = Boolean(entry && state.editingMgId && entry.sources.some((s) => s.id === state.editingMgId));
    const currentEffective = base + (entry ? entry.bonus : 0);
    const before = alreadyInMap ? Math.max(base, currentEffective - curAmt) : currentEffective;
    const after = before + curAmt;
    const modeNote = state.mgDraft.expandReward?.autoApply !== false
      ? 'Tự động nâng giới hạn trên trang ngay khi đạt mục tiêu'
      : 'Chỉ hiển thị phần thưởng (không tự cộng giới hạn)';
    el.mgExpandPreviewNote.textContent = `${champ}: ${before} → ${after} trang phục (+${curAmt} suất) · Hiện có ${currentSkins} trang phục · ${modeNote}`;
  }

  function updateDifficultyPickerUi() {
    if (!el.mgDiffGroup) return;
    const cur = state.mgDraft.difficulty || '';
    for (const btn of el.mgDiffGroup.querySelectorAll('[data-diff]')) {
      btn.setAttribute('aria-pressed', String((btn.getAttribute('data-diff') || '') === cur));
    }
  }

  function syncDraftToForm() {
    const d = state.mgDraft;
    el.mgFormTitle.textContent = state.editingMgId ? `Sửa thử thách: ${d.title || state.editingMgId}` : 'Tạo thử thách mới';
    el.mgTitleInput.value = d.title;
    el.mgDescInput.value = d.description;
    el.mgStatusSelect.value = d.status;
    el.mgDeadlineInput.value = d.deadline;
    el.mgPinnedInput.checked = Boolean(d.pinned);
    el.mgScopeSelect.value = d.scopeType;
    if (el.mgCustomReqInput) el.mgCustomReqInput.value = d.customRequirement || '';
    el.mgModeSelect.value = d.countMode;
    el.mgBaselineInput.value = String(d.baselineCount);
    el.mgTargetInput.value = String(d.target);
    el.mgVnOnlyInput.checked = Boolean(d.filters.vietnameseOnly);
    el.mgExpandAmountInput.value = String(d.expandReward?.amount || 1);
    el.mgExpandAutoInput.checked = d.expandReward?.autoApply !== false;
    el.mgRewardTagInput.value = d.rewardTag;
    el.mgRewardTitleInput.value = d.rewardTitle;
    el.mgRewardDetailInput.value = d.rewardDetail;
    populateFilterSelects();
    renderExpandChampionSelect();
    renderChampionPicker();
    updateMinigameConditionalFields();
    updateDifficultyPickerUi();
    updateExpandRewardUi();
    renderMinigamePreview();
  }

  function readFormIntoDraft() {
    const rewardType = state.mgDraft.rewardType === 'other' ? 'other' : 'expand_limit';
    state.mgDraft = {
      ...state.mgDraft,
      title: el.mgTitleInput.value,
      description: el.mgDescInput.value,
      status: el.mgStatusSelect.value,
      deadline: el.mgDeadlineInput.value,
      pinned: el.mgPinnedInput.checked,
      scopeType: el.mgScopeSelect.value,
      customRequirement: el.mgCustomReqInput ? el.mgCustomReqInput.value : '',
      countMode: el.mgModeSelect.value,
      baselineCount: T.sanitizeNonNegativeInt(el.mgBaselineInput.value, 0),
      target: T.sanitizePositiveInt(el.mgTargetInput.value, 100),
      filters: {
        vietnameseOnly: el.mgVnOnlyInput.checked,
        rank: el.mgRankSelect.value,
        credit: el.mgCreditSelect.value
      },
      rewardType,
      expandReward: {
        champion: el.mgExpandChampSelect.value,
        amount: T.sanitizePositiveInt(el.mgExpandAmountInput.value, 1),
        autoApply: el.mgExpandAutoInput.checked
      },
      rewardTag: el.mgRewardTagInput.value,
      rewardTitle: el.mgRewardTitleInput.value,
      rewardDetail: el.mgRewardDetailInput.value
    };
  }

  function snapshotBaselinesForDraft() {
    if (state.mgDraft.scopeType === 'champions') {
      const counts = T.countByChampion(state.catalogue.publicItems, state.mgDraft.filters);
      const next = {};
      for (const name of state.mgDraft.champions || []) {
        next[name] = counts.get(T.norm(name)) || 0;
      }
      state.mgDraft.championBaselines = next;
      state.mgDraft.baselineCount = state.mgDraft.champions.length === 1 ? next[state.mgDraft.champions[0]] || 0 : 0;
    } else {
      const matched = T.countMatchingArtworks(state.catalogue.publicItems, state.mgDraft);
      state.mgDraft.baselineCount = matched;
      state.mgDraft.championBaselines = {};
    }
    el.mgBaselineInput.value = String(state.mgDraft.baselineCount);
  }

  function updateMinigameConditionalFields() {
    const isOther = state.mgDraft.scopeType === 'other';
    const isGlobal = state.mgDraft.scopeType === 'global';
    const isMultiChamp = !isGlobal && !isOther && (state.mgDraft.champions || []).length > 1;
    if (el.mgCustomReqField) el.mgCustomReqField.hidden = !isOther;
    if (el.mgModeField) el.mgModeField.hidden = isOther;
    if (el.mgTargetField) el.mgTargetField.hidden = isOther;
    if (el.mgSummaryField) el.mgSummaryField.hidden = isOther;
    if (el.mgFiltersDetails) el.mgFiltersDetails.hidden = isOther;
    if (el.mgTargetInput) el.mgTargetInput.required = !isOther;
    el.mgChampionsField.hidden = isGlobal || isOther;
    el.mgBaselineField.hidden = isOther || state.mgDraft.countMode !== 'delta' || isMultiChamp;
    if (el.mgTargetLabel && !isOther) {
      el.mgTargetLabel.innerHTML = isGlobal
        ? 'Mục tiêu toàn thư viện (tổng trang phục) <span class="tt-req">*</span>'
        : 'Mục tiêu mỗi tướng (trang phục / tướng) <span class="tt-req">*</span>';
    }
  }

  function renderChampionPicker() {
    const selected = state.mgDraft.champions || [];
    el.mgSelectedChips.innerHTML = selected.length
      ? selected
          .map(
            (name) =>
              `<span class="tt-sel-chip">${T.esc(name)} <button type="button" data-rm-champ="${T.esc(name)}" aria-label="Bỏ ${T.esc(name)}">×</button></span>`
          )
          .join('')
      : '<span class="tt-hint">Chưa chọn tướng nào.</span>';

    const q = T.norm(state.champSearch);
    const chosenSet = new Set(selected.map(T.norm));
    const matches = state.catalogue.characters
      .filter((c) => !chosenSet.has(c.normName) && (!q || c.normName.includes(q)))
      .sort((a, b) => {
        if (state.champSort === 'most') return b.count - a.count || T.alphaCompare(a.name, b.name);
        if (state.champSort === 'az') return T.alphaCompare(a.name, b.name);
        return a.count - b.count || T.alphaCompare(a.name, b.name);
      });

    if (el.mgChampSort) el.mgChampSort.value = state.champSort;
    if (el.mgChampMeta) {
      const sortLabel =
        state.champSort === 'most'
          ? 'Nhiều trang phục nhất → Ít nhất'
          : state.champSort === 'az'
            ? 'Tên A → Z'
            : 'Ít trang phục nhất → Nhiều nhất';
      el.mgChampMeta.textContent = `${matches.length} tướng · ${sortLabel}`;
    }

    el.mgChampResults.innerHTML = matches.length
      ? matches
          .map((c) => `<button type="button" class="tt-champ-opt" data-add-champ="${T.esc(c.name)}">+ ${T.esc(c.name)} (${c.count})</button>`)
          .join('')
      : '<span class="tt-hint">Không tìm thấy tướng phù hợp.</span>';
  }

  function renderMinigamePreview() {
    const normalized = T.normalizeMinigame(state.mgDraft, 0);
    const resolved = T.resolveMinigameProgress(normalized, state.catalogue.publicItems);
    el.mgLivePreview.innerHTML = T.renderMinigameCardHtml(resolved, {
      interactive: false,
      config: state.working,
      limitMap: workingLimitMap(),
      charactersByNorm: state.charactersByNorm
    });
    if (resolved.isCustomRequirement) {
      el.mgLiveKpiSummary.textContent = '';
    } else if (resolved.isMultiChampion) {
      el.mgLiveKpiSummary.textContent =
        `Mỗi tướng cần ${resolved.perTarget} trang phục · Đạt ${resolved.completedChampions}/${resolved.totalChampions} tướng · ` +
        `Cộng dồn ${resolved.current} / ${resolved.target} trang phục (${resolved.percent}%)` +
        (resolved.achieved ? ' · Đã đạt mục tiêu!' : ` · Còn thiếu ${resolved.remaining} trang phục`);
    } else {
      el.mgLiveKpiSummary.textContent =
        `Số liệu thật hiện tại: ${resolved.current} / ${resolved.target} trang phục (${resolved.rawPercent}%)` +
        (resolved.achieved ? ' · Đã đạt mục tiêu!' : ` · Còn thiếu ${resolved.remaining} trang phục`);
    }
    updateExpandRewardUi();
  }

  function renderMinigamesList() {
    for (const btn of el.mgStatusFilters.querySelectorAll('[data-mf]')) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-mf') === state.mgFilter));
    }
    const list = state.working.minigames
      .map((mg, idx) => {
        const resolved = T.resolveMinigameProgress(mg, state.catalogue.publicItems);
        return { mg, idx, resolved, effStatus: T.effectiveCardStatus(resolved) };
      })
      .filter(({ effStatus }) => state.mgFilter === 'all' || effStatus === state.mgFilter);

    if (!list.length) {
      el.mgList.innerHTML = '<div class="tt-empty">Không có thử thách nào ở trạng thái này. Nhấn "+ Tạo thử thách" hoặc đổi bộ lọc.</div>';
      return;
    }

    const pubJsonById = new Map(state.published.minigames.map((m) => [m.id, JSON.stringify(m)]));
    el.mgList.innerHTML = list
      .map(({ mg, idx, resolved, effStatus }) => {
        const dirty = pubJsonById.get(mg.id) !== JSON.stringify(mg);
        const sel = state.editingMgId === mg.id;
        const rewardText = T.formatRewardLabel(mg);
        const diffBadge = T.renderDifficultyBadgeHtml(mg.difficulty, 'is-compact');
        const expandBadge = T.isExpandRewardActive(mg)
          ? `<span class="tt-pill is-expand">+${mg.expandReward.amount} ${T.esc(mg.expandReward.champion)}</span>`
          : '';
        return `<div class="tt-mg-row${sel ? ' is-selected' : ''}${dirty ? ' is-dirty' : ''}">
          <div class="tt-mg-row-top">
            <span class="tt-mg-row-title">${mg.pinned ? '📌 ' : ''}${T.esc(mg.title || mg.id)}</span>
            <div class="tt-inline-group">${diffBadge}${expandBadge}<span class="tt-pill${effStatus === 'completed' ? ' is-achieved' : ''}">${T.esc(T.STATUS_LABELS[effStatus] || effStatus)}</span></div>
          </div>
          <div class="tt-mg-row-meta">${T.esc(T.formatCompactProgress(resolved))} · Thưởng: ${T.esc(rewardText)}</div>
          <div class="tt-mg-row-actions">
            <button type="button" class="tt-btn is-sm is-ghost" data-mg-move="-1" data-mg-idx="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="Đưa lên">↑</button>
            <button type="button" class="tt-btn is-sm is-ghost" data-mg-move="1" data-mg-idx="${idx}" ${idx >= state.working.minigames.length - 1 ? 'disabled' : ''} aria-label="Đưa xuống">↓</button>
            <button type="button" class="tt-btn is-sm" data-mg-edit="${T.esc(mg.id)}">Sửa</button>
            <button type="button" class="tt-btn is-sm is-ghost" data-mg-dup="${T.esc(mg.id)}">Nhân bản</button>
            <button type="button" class="tt-btn is-sm is-danger" data-mg-del="${T.esc(mg.id)}">Xóa</button>
          </div>
        </div>`;
      })
      .join('');
  }

  function resetMinigameForm() {
    state.editingMgId = '';
    state.mgDraft = createEmptyMinigame(state.working.minigames.length + 1);
    state.champSearch = '';
    state.expandChampSearch = '';
    el.mgChampSearch.value = '';
    el.mgExpandChampSearch.value = '';
    if (el.mgDiffHint) el.mgDiffHint.textContent = 'Dễ (xanh lá) · Vừa (vàng) · Khó (đỏ) · Địa ngục (gradient lavender – diamond blue).';
    setStatus(el.mgFormStatus, '', '');
    syncDraftToForm();
    renderMinigamesList();
  }

  function uniqueMinigameId(title, ignoreId) {
    const base = T.slug(title) || 'minigame';
    const existing = new Set(state.working.minigames.filter((m) => m.id !== ignoreId).map((m) => m.id));
    if (!existing.has(base)) return base;
    let n = 2;
    while (existing.has(`${base}-${n}`)) n += 1;
    return `${base}-${n}`;
  }

  function handleSaveMinigame(event) {
    event.preventDefault();
    readFormIntoDraft();
    const d = state.mgDraft;
    if (!d.title.trim()) return setStatus(el.mgFormStatus, 'Vui lòng nhập tên thử thách.', 'err');
    const isOther = d.scopeType === 'other';
    if (isOther && !String(d.customRequirement || '').trim()) {
      return setStatus(el.mgFormStatus, 'Vui lòng nhập nội dung yêu cầu khác.', 'err');
    }
    if (d.scopeType === 'champions' && !d.champions.length) {
      return setStatus(el.mgFormStatus, 'Vui lòng chọn ít nhất 1 tướng hoặc chuyển sang Toàn bộ thư viện / Khác.', 'err');
    }
    const targetNum = isOther ? 1 : Math.floor(Number(el.mgTargetInput.value));
    if (!isOther && (!Number.isFinite(targetNum) || targetNum < 1)) {
      return setStatus(el.mgFormStatus, 'Mục tiêu phải là số nguyên lớn hơn 0.', 'err');
    }
    if (d.rewardType === 'expand_limit') {
      if (!d.expandReward?.champion) {
        return setStatus(el.mgFormStatus, 'Vui lòng chọn nhân vật được mở rộng giới hạn.', 'err');
      }
      const amt = Math.floor(Number(el.mgExpandAmountInput.value));
      if (!Number.isFinite(amt) || amt < 1 || amt > 500) {
        return setStatus(el.mgFormStatus, 'Số suất cộng thêm phải từ 1 đến 500.', 'err');
      }
    } else if (!d.rewardTitle.trim()) {
      return setStatus(el.mgFormStatus, 'Vui lòng nhập tên phần thưởng.', 'err');
    }

    const id = state.editingMgId || uniqueMinigameId(d.title, '');
    const normalized = T.normalizeMinigame({ ...d, id, target: targetNum }, state.working.minigames.length);
    const record = autoPromoteAchievedStatus(normalized);
    const autoCompleted = normalized.status === 'active' && record.status === 'completed';

    if (state.editingMgId) {
      state.working.minigames = state.working.minigames.map((m) => (m.id === state.editingMgId ? record : m));
    } else {
      state.working.minigames.push(record);
    }

    saveLocalDraft();
    refreshDirtyUi();
    state.editingMgId = record.id;
    state.mgDraft = T.normalizeMinigame(record, 0);
    el.mgStatusSelect.value = record.status;
    renderTargetsTable();
    renderMinigamesList();
    renderMinigamePreview();

    const expandAppliedMsg =
      record.status === 'completed' && T.isExpandRewardActive(record) && record.expandReward.autoApply
        ? ` Giới hạn của ${record.expandReward.champion} đã tự động cộng +${record.expandReward.amount} suất trong bản nháp!`
        : '';
    setStatus(
      el.mgFormStatus,
      (autoCompleted
        ? 'Thử thách đã đạt mục tiêu nên tự chuyển sang trạng thái Đã đạt.'
        : 'Đã lưu thử thách vào bản nháp.') +
        expandAppliedMsg +
        ' Nhấn "Xuất bản thay đổi" để cập nhật trang công khai.',
      'ok'
    );
  }

  /* ---- Tab 3: Bulletin Board Studio ---- */
  function uniqueBulletinId(title, ignoreId) {
    const base = T.slug(title) || 'thong-bao';
    const existing = new Set(state.working.bulletins.filter((b) => b.id !== ignoreId).map((b) => b.id));
    if (!existing.has(base)) return base;
    let n = 2;
    while (existing.has(`${base}-${n}`)) n += 1;
    return `${base}-${n}`;
  }

  function inferLinkPreset(url) {
    if (!url) return '';
    if (url === '#minigames') return '#minigames';
    if (url === '#roster') return '#roster';
    return 'custom';
  }

  function updateBulletinLinkFields() {
    const preset = el.bbLinkPresetSelect.value;
    el.bbLinkLabelField.hidden = !preset;
    el.bbLinkUrlField.hidden = preset !== 'custom';
  }

  function syncBulletinDraftToForm() {
    const d = state.bbDraft;
    el.bbFormTitle.textContent = state.editingBbId ? `Sửa thông báo: ${d.title || state.editingBbId}` : 'Tạo thông báo bảng tin mới';
    el.bbTitleInput.value = d.title;
    el.bbToneSelect.value = d.tone;
    el.bbTagInput.value = d.tag;
    el.bbBodyInput.value = d.body;
    el.bbExpiresInput.value = d.expiresAt;
    const preset = inferLinkPreset(d.linkUrl);
    el.bbLinkPresetSelect.value = preset;
    el.bbLinkLabelInput.value = d.linkLabel;
    el.bbLinkUrlInput.value = preset === 'custom' ? d.linkUrl : '';
    el.bbPinnedInput.checked = Boolean(d.pinned);
    el.bbActiveInput.checked = d.active !== false;
    updateBulletinLinkFields();
    renderBulletinPreview();
  }

  function readBulletinFormIntoDraft() {
    const preset = el.bbLinkPresetSelect.value;
    const linkUrl = preset === 'custom' ? T.sanitizeSafeUrl(el.bbLinkUrlInput.value) : preset;
    state.bbDraft = {
      ...state.bbDraft,
      title: el.bbTitleInput.value,
      tone: el.bbToneSelect.value,
      tag: el.bbTagInput.value,
      body: el.bbBodyInput.value,
      expiresAt: el.bbExpiresInput.value,
      linkLabel: preset ? el.bbLinkLabelInput.value : '',
      linkUrl,
      pinned: el.bbPinnedInput.checked,
      active: el.bbActiveInput.checked
    };
  }

  function renderBulletinPreview() {
    const previewItem = T.normalizeBulletin(
      {
        ...state.bbDraft,
        title: state.bbDraft.title.trim() || 'Tiêu đề thông báo xem trước',
        updatedAt: state.bbDraft.updatedAt || new Date().toISOString()
      },
      0
    );
    el.bbLivePreview.innerHTML = T.renderBulletinBoardHtml([previewItem], { interactive: false });
  }

  function renderBulletinsList() {
    for (const btn of el.bbStatusFilters.querySelectorAll('[data-bf]')) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-bf') === state.bbFilter));
    }
    const today = T.todayIsoVn();
    const list = state.working.bulletins
      .map((b, idx) => {
        const expired = T.isBulletinExpired(b, today);
        const live = b.active && !expired && Boolean(b.title);
        return { b, idx, expired, live };
      })
      .filter(({ live }) => {
        if (state.bbFilter === 'live') return live;
        if (state.bbFilter === 'hidden') return !live;
        return true;
      });

    if (!list.length) {
      el.bbList.innerHTML = '<div class="tt-empty">Chưa có thông báo nào ở bộ lọc này. Nhấn "+ Tạo thông báo" để đăng lên bảng tin chung.</div>';
      return;
    }

    const pubJsonById = new Map(state.published.bulletins.map((item) => [item.id, JSON.stringify(item)]));
    el.bbList.innerHTML = list
      .map(({ b, idx, expired, live }) => {
        const dirty = pubJsonById.get(b.id) !== JSON.stringify(b);
        const sel = state.editingBbId === b.id;
        const statusPill = expired
          ? '<span class="tt-pill is-over">Hết hạn</span>'
          : live
            ? '<span class="tt-pill is-achieved">Đang hiển thị</span>'
            : '<span class="tt-pill">Đã ẩn</span>';
        const toneLabel = b.tag || T.BULLETIN_TONE_LABELS[b.tone] || 'Thông báo';
        const expMeta = b.expiresAt ? ` · Hết hạn ${T.formatDate(b.expiresAt)}` : '';
        return `<div class="tt-mg-row${sel ? ' is-selected' : ''}${dirty ? ' is-dirty' : ''}">
          <div class="tt-mg-row-top">
            <span class="tt-mg-row-title">${b.pinned ? '📌 ' : ''}${T.esc(b.title || b.id)}</span>
            ${statusPill}
          </div>
          <div class="tt-mg-row-meta">${T.esc(toneLabel)}${T.esc(expMeta)}</div>
          <div class="tt-mg-row-actions">
            <button type="button" class="tt-btn is-sm is-ghost" data-bb-move="-1" data-bb-idx="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="Đưa lên">↑</button>
            <button type="button" class="tt-btn is-sm is-ghost" data-bb-move="1" data-bb-idx="${idx}" ${idx >= state.working.bulletins.length - 1 ? 'disabled' : ''} aria-label="Đưa xuống">↓</button>
            <button type="button" class="tt-btn is-sm is-ghost" data-bb-toggle="${T.esc(b.id)}">${b.active ? 'Ẩn' : 'Hiện'}</button>
            <button type="button" class="tt-btn is-sm" data-bb-edit="${T.esc(b.id)}">Sửa</button>
            <button type="button" class="tt-btn is-sm is-ghost" data-bb-dup="${T.esc(b.id)}">Nhân bản</button>
            <button type="button" class="tt-btn is-sm is-danger" data-bb-del="${T.esc(b.id)}">Xóa</button>
          </div>
        </div>`;
      })
      .join('');
  }

  function resetBulletinForm() {
    state.editingBbId = '';
    state.bbDraft = createEmptyBulletin(state.working.bulletins.length + 1);
    setStatus(el.bbFormStatus, '', '');
    syncBulletinDraftToForm();
    renderBulletinsList();
  }

  function handleSaveBulletin(event) {
    event.preventDefault();
    readBulletinFormIntoDraft();
    const d = state.bbDraft;
    if (!d.title.trim()) return setStatus(el.bbFormStatus, 'Vui lòng nhập tiêu đề thông báo.', 'err');
    if (el.bbLinkPresetSelect.value === 'custom' && el.bbLinkUrlInput.value.trim() && !d.linkUrl) {
      return setStatus(el.bbFormStatus, 'Liên kết ngoài phải bắt đầu bằng https:// hoặc http://.', 'err');
    }

    const nowIso = new Date().toISOString();
    const id = state.editingBbId || uniqueBulletinId(d.title, '');
    const record = T.normalizeBulletin(
      {
        ...d,
        id,
        createdAt: d.createdAt || nowIso,
        updatedAt: nowIso
      },
      state.working.bulletins.length
    );

    if (state.editingBbId) {
      state.working.bulletins = state.working.bulletins.map((b) => (b.id === state.editingBbId ? record : b));
    } else {
      state.working.bulletins.push(record);
    }

    saveLocalDraft();
    refreshDirtyUi();
    state.editingBbId = record.id;
    state.bbDraft = T.normalizeBulletin(record, 0);
    renderBulletinsList();
    renderBulletinPreview();
    setStatus(
      el.bbFormStatus,
      'Đã lưu thông báo vào bản nháp. Nhấn "Xuất bản thay đổi" ở trên cùng để hiển thị chung ở cả hai mục trên trang công khai.',
      'ok'
    );
  }

  function prefillBulletinFromMinigame() {
    readFormIntoDraft();
    const mg = T.normalizeMinigame(state.mgDraft, 0);
    const isExpand = T.isExpandRewardActive(mg);
    const rewardText = T.formatRewardLabel(mg);
    const bodyLines = [];
    if (mg.difficulty && T.DIFFICULTY_LABELS[mg.difficulty]) bodyLines.push(`Độ khó: ${T.DIFFICULTY_LABELS[mg.difficulty]}.`);
    if (mg.description) bodyLines.push(mg.description);
    if (mg.scopeType === 'other') {
      if (mg.customRequirement) bodyLines.push(`Yêu cầu: ${mg.customRequirement}`);
    } else if (mg.scopeType === 'champions' && mg.champions.length) {
      bodyLines.push(`Nhân vật áp dụng: ${mg.champions.join(', ')} (mục tiêu ${mg.target} trang phục/tướng).`);
    } else {
      bodyLines.push(`Mục tiêu toàn thư viện: ${mg.target} trang phục.`);
    }
    bodyLines.push(`Phần thưởng: ${rewardText}${isExpand && mg.expandReward.autoApply ? ' (tự động nâng giới hạn ngay khi đạt mốc).' : '.'}`);

    state.editingBbId = '';
    state.bbDraft = T.normalizeBulletin(
      {
        title: mg.title ? `[Thử thách] ${mg.title}` : 'Thông báo thử thách mới',
        body: bodyLines.join('\n'),
        tone: isExpand ? 'reward' : 'event',
        tag: isExpand ? `+${mg.expandReward.amount} Giới hạn` : 'Thử thách',
        pinned: true,
        active: true,
        expiresAt: mg.deadline || '',
        linkLabel: 'Xem tiến độ thử thách',
        linkUrl: '#minigames',
        sortOrder: state.working.bulletins.length + 1
      },
      state.working.bulletins.length
    );
    switchTab('bulletins');
    syncBulletinDraftToForm();
    renderBulletinsList();
    setStatus(el.bbFormStatus, 'Đã điền sẵn thông báo từ thử thách. Kiểm tra lại và nhấn "Lưu thông báo vào bản nháp".', 'ok');
    el.bbTitleInput.focus();
  }

  /* ---- Data Loading & Auth Flow ---- */
  async function loadWorkspace() {
    setBanner('Đang đồng bộ danh mục và cấu hình từ GitHub...', '');
    try {
      const [catalogue, remote] = await Promise.all([T.fetchCatalogue({ forceFresh: true }), readConfigFromGitHub()]);
      state.catalogue = catalogue;
      state.charactersByNorm = new Map(catalogue.characters.map((c) => [c.normName, c]));
      state.published = T.cloneConfig(remote.config);
      state.remoteSha = remote.sha;
      state.branchExists = remote.branchExists;

      const localDraft = loadLocalDraft();
      if (localDraft && T.comparableConfigSignature(localDraft) !== T.comparableConfigSignature(remote.config)) {
        state.working = localDraft;
        setBanner('Đã khôi phục bản nháp chưa xuất bản trên trình duyệt này.', 'warn');
      } else {
        state.working = T.cloneConfig(remote.config);
        setBanner(
          remote.branchExists
            ? 'Đã tải cấu hình mới nhất từ nhánh content/task-tracker.'
            : 'Nhánh dữ liệu content/task-tracker chưa tồn tại. Lần xuất bản đầu tiên sẽ tự động tạo nhánh này (không tạo bản dựng trang chính).',
          'ok'
        );
      }

      const rev = T.formatTime(catalogue.generatedAt);
      el.workspaceMeta.textContent = `${catalogue.characters.length} nhân vật · ${catalogue.totalSkins.toLocaleString('vi-VN')} trang phục${rev ? ` · ${rev}` : ''}`;

      el.authView.hidden = true;
      el.topbarActions.hidden = false;
      el.workspaceView.hidden = false;
      refreshDirtyUi();
      renderTargetsTable();
      syncDraftToForm();
      renderMinigamesList();
      syncBulletinDraftToForm();
      renderBulletinsList();
    } catch (err) {
      setBanner(`Không thể tải dữ liệu: ${err?.message || 'Lỗi không xác định'}. Bản nháp cục bộ vẫn được giữ nguyên.`, 'err');
    }
  }

  async function completeLogin(token, remember) {
    const login = await verifyGitHubOwner(token);
    state.token = token;
    state.user = login;
    if (remember) await saveSessionToken(token).catch(() => {});
    el.logoutBtn.textContent = `@${login} · Thoát`;
    await loadWorkspace();
  }

  async function handlePublish() {
    if (state.targetErrors.size) {
      setBanner('Vui lòng sửa các ô giới hạn báo đỏ trước khi xuất bản.', 'err');
      switchTab('targets');
      return;
    }
    el.publishBtn.disabled = true;
    el.publishBtn.textContent = 'Đang xuất bản...';
    try {
      const result = await publishConfigToGitHub();
      state.published = T.cloneConfig(result.clean);
      state.working = T.cloneConfig(result.clean);
      state.remoteSha = result.sha;
      state.branchExists = result.branchExists;
      clearLocalDraft();
      if (typeof T.savePublishedCache === 'function') T.savePublishedCache(result.clean);
      setBanner(`Đã xuất bản thành công vào nhánh ${T.CONFIG_BRANCH} (bản lưu ${result.commitSha.slice(0, 7)}). Không tạo bản dựng trang chính.`, 'ok');
      renderTargetsTable();
      renderMinigamesList();
      renderBulletinsList();
      refreshDirtyUi();
    } catch (err) {
      const msg =
        err.status === 409 || err.status === 422
          ? 'Xung đột phiên bản trên GitHub (có thể cửa sổ khác vừa xuất bản). Bản nháp của bạn vẫn còn nguyên — hãy bấm "Tải lại" để đối soát.'
          : err.status === 401 || err.status === 403
            ? 'Mã truy cập hết hạn hoặc thiếu quyền Đọc và ghi nội dung. Bản nháp vẫn được giữ nguyên.'
            : `Xuất bản thất bại: ${err?.message || 'Lỗi mạng'}. Bản nháp vẫn được giữ nguyên.`;
      setBanner(msg, 'err');
      refreshDirtyUi();
    } finally {
      el.publishBtn.textContent = 'Xuất bản thay đổi';
    }
  }

  /* ---- Event Bindings ---- */
  el.authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const token = el.patInput.value.trim();
    if (!token) return setStatus(el.authStatus, 'Vui lòng nhập mã truy cập GitHub.', 'err');
    el.loginBtn.disabled = true;
    setStatus(el.authStatus, 'Đang xác thực quyền với GitHub...', '');
    try {
      await completeLogin(token, el.rememberPat.checked);
      el.patInput.value = '';
      setStatus(el.authStatus, '', '');
    } catch (err) {
      setStatus(el.authStatus, err?.message || 'Không thể đăng nhập.', 'err');
    } finally {
      el.loginBtn.disabled = false;
    }
  });

  el.logoutBtn.addEventListener('click', async () => {
    await clearSessionToken();
    state.token = '';
    state.user = '';
    el.workspaceView.hidden = true;
    el.topbarActions.hidden = true;
    el.authView.hidden = false;
    setStatus(el.authStatus, 'Đã đăng xuất khỏi thiết bị này.', '');
  });

  el.reloadBtn.addEventListener('click', () => loadWorkspace());
  el.publishBtn.addEventListener('click', () => handlePublish());
  el.revertBtn.addEventListener('click', () => {
    if (!confirm('Hủy toàn bộ thay đổi chưa xuất bản và quay về bản đang hiển thị?')) return;
    state.working = T.cloneConfig(state.published);
    state.targetErrors.clear();
    clearLocalDraft();
    refreshDirtyUi();
    renderTargetsTable();
    resetMinigameForm();
    resetBulletinForm();
    setBanner('Đã hoàn tác bản nháp về đúng phiên bản trên GitHub.', 'ok');
  });

  el.tabTargets.addEventListener('click', () => switchTab('targets'));
  el.tabMinigames.addEventListener('click', () => switchTab('minigames'));
  el.tabBulletins.addEventListener('click', () => switchTab('bulletins'));

  el.applyDefaultBtn.addEventListener('click', () => {
    const num = Math.floor(Number(el.defaultTargetInput.value));
    if (!Number.isFinite(num) || num < 1 || num > 9999) {
      return setBanner('Giới hạn mặc định phải từ 1 đến 9999.', 'err');
    }
    state.working.defaultTarget = num;
    saveLocalDraft();
    refreshDirtyUi();
    renderTargetsTable();
    renderExpandChampionSelect();
    renderMinigamePreview();
    setBanner(`Đã đặt giới hạn mặc định = ${num} trong bản nháp.`, 'warn');
  });

  el.targetSearch.addEventListener('input', (e) => { state.targetQuery = e.target.value; renderTargetsTable(); });
  el.targetSort.addEventListener('change', (e) => { state.targetSort = e.target.value; renderTargetsTable(); });
  el.targetFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tf]');
    if (!btn) return;
    state.targetFilter = btn.getAttribute('data-tf') || 'all';
    renderTargetsTable();
  });

  el.selectAllVisible.addEventListener('change', (e) => {
    const rows = getFilteredTargetRows();
    if (e.target.checked) rows.forEach((r) => state.selectedChars.add(r.char.name));
    else rows.forEach((r) => state.selectedChars.delete(r.char.name));
    renderTargetsTable();
  });

  el.bulkApplyBtn.addEventListener('click', () => {
    const num = Math.floor(Number(el.bulkTargetInput.value));
    if (!Number.isFinite(num) || num < 1 || num > 9999) {
      return setBanner('Số giới hạn hàng loạt phải từ 1 đến 9999.', 'err');
    }
    for (const name of state.selectedChars) setCharacterTarget(name, num);
    renderTargetsTable();
    setBanner(`Đã đặt giới hạn gốc ${num} cho ${state.selectedChars.size} tướng trong bản nháp.`, 'warn');
  });

  el.bulkResetBtn.addEventListener('click', () => {
    for (const name of state.selectedChars) delete state.working.championTargets[name];
    saveLocalDraft();
    refreshDirtyUi();
    renderTargetsTable();
  });

  el.bumpOverflowBtn.addEventListener('click', () => {
    const limitMap = workingLimitMap();
    let bumped = 0;
    for (const c of state.catalogue.characters) {
      const p = T.computeChampionProgress(c.name, c.count, state.working, limitMap);
      if (p.achieved && p.baseTarget < 150) {
        state.working.championTargets[c.name] = 150;
        bumped += 1;
      }
    }
    saveLocalDraft();
    refreshDirtyUi();
    renderTargetsTable();
    setBanner(
      bumped ? `Đã nâng giới hạn gốc của ${bumped} tướng vượt mốc lên 150 trong bản nháp.` : 'Hiện không có tướng nào vượt mốc dưới 150.',
      bumped ? 'warn' : ''
    );
  });

  el.targetsTableContainer.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-sel-char]');
    if (sel) {
      const name = sel.getAttribute('data-sel-char');
      if (sel.checked) state.selectedChars.add(name);
      else state.selectedChars.delete(name);
      updateBulkBar(getFilteredTargetRows());
      return;
    }
    const input = e.target.closest('[data-target-input]');
    if (input) {
      setCharacterTarget(input.getAttribute('data-target-input'), input.value);
      renderTargetsTable();
    }
  });

  el.targetsTableContainer.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const input = e.target.closest('[data-target-input]');
    if (!input) return;
    e.preventDefault();
    const allInputs = [...el.targetsTableContainer.querySelectorAll('[data-target-input]')];
    const nextIdx = allInputs.indexOf(input) + 1;
    const nextName = nextIdx < allInputs.length ? allInputs[nextIdx].getAttribute('data-target-input') : '';
    setCharacterTarget(input.getAttribute('data-target-input'), input.value);
    renderTargetsTable();
    if (nextName) {
      const nextEl = [...el.targetsTableContainer.querySelectorAll('[data-target-input]')].find(
        (node) => node.getAttribute('data-target-input') === nextName
      );
      if (nextEl) { nextEl.focus(); nextEl.select(); }
    }
  });

  el.targetsTableContainer.addEventListener('click', (e) => {
    const preset = e.target.closest('[data-preset]');
    if (preset) {
      setCharacterTarget(preset.getAttribute('data-char-name'), preset.getAttribute('data-preset'));
      renderTargetsTable();
      return;
    }
    const resetBtn = e.target.closest('[data-reset-char]');
    if (resetBtn) {
      delete state.working.championTargets[resetBtn.getAttribute('data-reset-char')];
      saveLocalDraft();
      refreshDirtyUi();
      renderTargetsTable();
    }
  });

  el.newMgBtn.addEventListener('click', resetMinigameForm);
  el.mgCancelBtn.addEventListener('click', resetMinigameForm);
  el.mgResetFormBtn.addEventListener('click', resetMinigameForm);
  el.mgToBulletinBtn.addEventListener('click', prefillBulletinFromMinigame);
  el.mgForm.addEventListener('submit', handleSaveMinigame);

  if (el.mgDiffGroup) {
    el.mgDiffGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-diff]');
      if (!btn) return;
      readFormIntoDraft();
      state.mgDraft.difficulty = btn.getAttribute('data-diff') || '';
      updateDifficultyPickerUi();
      renderMinigamePreview();
    });
  }

  if (el.mgSuggestDiffBtn) {
    el.mgSuggestDiffBtn.addEventListener('click', () => {
      readFormIntoDraft();
      const rec = T.suggestMinigameDifficulty(state.mgDraft);
      state.mgDraft.difficulty = rec.level;
      updateDifficultyPickerUi();
      renderMinigamePreview();
      if (el.mgDiffHint) {
        if (rec.isCustom) {
          el.mgDiffHint.textContent = 'Yêu cầu dạng "Khác" không tính theo số trang phục nên gợi ý tạm mức Vừa — bạn hãy tự chọn độ khó phù hợp.';
        } else {
          const scopeNote = state.mgDraft.scopeType === 'global' ? `${rec.totalReq} trang phục toàn thư viện` : `${rec.champCount} tướng · tổng ${rec.totalReq.toLocaleString('vi-VN')} trang phục`;
          el.mgDiffHint.textContent = `Đã gợi ý: ${rec.label} (${scopeNote}). Bạn vẫn có thể đổi thủ công bất cứ lúc nào.`;
        }
      }
    });
  }

  el.mgRewardTypeGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-reward-type]');
    if (!btn) return;
    const nextType = btn.getAttribute('data-reward-type') === 'other' ? 'other' : 'expand_limit';
    readFormIntoDraft();
    state.mgDraft.rewardType = nextType;
    if (nextType === 'expand_limit' && !state.mgDraft.expandReward?.champion) {
      const guessed = guessExpandFromLegacyText(state.mgDraft);
      if (guessed.champion) {
        state.mgDraft.expandReward = { champion: guessed.champion, amount: guessed.amount, autoApply: true };
        el.mgExpandAmountInput.value = String(guessed.amount);
        renderExpandChampionSelect();
      }
    }
    updateExpandRewardUi();
    renderMinigamePreview();
  });

  el.mgExpandChampSearch.addEventListener('input', (e) => {
    state.expandChampSearch = e.target.value;
    renderExpandChampionSelect();
  });

  el.mgExpandPresets.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-expand-amt]');
    if (!btn) return;
    el.mgExpandAmountInput.value = btn.getAttribute('data-expand-amt') || '1';
    readFormIntoDraft();
    renderMinigamePreview();
  });

  el.mgStatusFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mf]');
    if (!btn) return;
    state.mgFilter = btn.getAttribute('data-mf') || 'all';
    renderMinigamesList();
  });

  el.mgList.addEventListener('click', (e) => {
    const moveBtn = e.target.closest('[data-mg-move]');
    if (moveBtn) {
      const from = Number(moveBtn.getAttribute('data-mg-idx'));
      const to = from + Number(moveBtn.getAttribute('data-mg-move'));
      if (to >= 0 && to < state.working.minigames.length) {
        const [moved] = state.working.minigames.splice(from, 1);
        state.working.minigames.splice(to, 0, moved);
        saveLocalDraft();
        refreshDirtyUi();
        renderMinigamesList();
      }
      return;
    }
    const editBtn = e.target.closest('[data-mg-edit]');
    if (editBtn) {
      const found = state.working.minigames.find((m) => m.id === editBtn.getAttribute('data-mg-edit'));
      if (found) {
        const promoted = autoPromoteAchievedStatus(found);
        const wasPromoted = promoted.status !== found.status;
        state.editingMgId = found.id;
        state.mgDraft = T.normalizeMinigame(promoted, 0);
        setStatus(
          el.mgFormStatus,
          wasPromoted ? 'Thử thách này đã đạt mục tiêu và tự chuyển sang trạng thái Đã đạt.' : '',
          wasPromoted ? 'ok' : ''
        );
        syncDraftToForm();
        renderMinigamesList();
      }
      return;
    }
    const dupBtn = e.target.closest('[data-mg-dup]');
    if (dupBtn) {
      const found = state.working.minigames.find((m) => m.id === dupBtn.getAttribute('data-mg-dup'));
      if (found) {
        const copy = T.normalizeMinigame(
          { ...found, id: uniqueMinigameId(`${found.title} ban sao`, ''), title: `${found.title} (Bản sao)` },
          state.working.minigames.length
        );
        state.working.minigames.push(copy);
        saveLocalDraft();
        refreshDirtyUi();
        renderTargetsTable();
        renderMinigamesList();
      }
      return;
    }
    const delBtn = e.target.closest('[data-mg-del]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-mg-del');
      const found = state.working.minigames.find((m) => m.id === id);
      if (!found || !confirm(`Xóa thử thách "${found.title}"?`)) return;
      state.working.minigames = state.working.minigames.filter((m) => m.id !== id);
      if (state.editingMgId === id) resetMinigameForm();
      saveLocalDraft();
      refreshDirtyUi();
      renderTargetsTable();
      renderMinigamesList();
    }
  });

  el.mgForm.addEventListener('input', () => {
    readFormIntoDraft();
    renderMinigamePreview();
  });

  el.mgForm.addEventListener('change', (e) => {
    const prevMode = state.mgDraft.countMode;
    readFormIntoDraft();
    if (e.target === el.mgModeSelect && prevMode !== 'delta' && state.mgDraft.countMode === 'delta') {
      snapshotBaselinesForDraft();
    }
    updateMinigameConditionalFields();
    renderMinigamePreview();
  });

  el.mgSnapBaselineBtn.addEventListener('click', () => {
    readFormIntoDraft();
    snapshotBaselinesForDraft();
    renderMinigamePreview();
  });

  el.mgChampSearch.addEventListener('input', (e) => {
    state.champSearch = e.target.value;
    renderChampionPicker();
  });

  if (el.mgChampSort) {
    el.mgChampSort.addEventListener('change', (e) => {
      state.champSort = e.target.value || 'least';
      renderChampionPicker();
    });
  }

  el.mgChampionsField.addEventListener('click', (e) => {
    const addBtn = e.target.closest('[data-add-champ]');
    if (addBtn) {
      const name = addBtn.getAttribute('data-add-champ');
      if (name && !state.mgDraft.champions.includes(name)) {
        state.mgDraft.champions.push(name);
        updateMinigameConditionalFields();
        renderChampionPicker();
        renderMinigamePreview();
      }
      return;
    }
    const rmBtn = e.target.closest('[data-rm-champ]');
    if (rmBtn) {
      const name = rmBtn.getAttribute('data-rm-champ');
      state.mgDraft.champions = state.mgDraft.champions.filter((n) => n !== name);
      updateMinigameConditionalFields();
      renderChampionPicker();
      renderMinigamePreview();
    }
  });

  /* ---- Bulletin Events ---- */
  el.newBbBtn.addEventListener('click', resetBulletinForm);
  el.bbCancelBtn.addEventListener('click', resetBulletinForm);
  el.bbResetFormBtn.addEventListener('click', resetBulletinForm);
  el.bbForm.addEventListener('submit', handleSaveBulletin);

  el.bbStatusFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bf]');
    if (!btn) return;
    state.bbFilter = btn.getAttribute('data-bf') || 'all';
    renderBulletinsList();
  });

  el.bbLinkPresetSelect.addEventListener('change', () => {
    updateBulletinLinkFields();
    readBulletinFormIntoDraft();
    renderBulletinPreview();
  });

  el.bbForm.addEventListener('input', () => {
    readBulletinFormIntoDraft();
    renderBulletinPreview();
  });

  el.bbForm.addEventListener('change', () => {
    readBulletinFormIntoDraft();
    renderBulletinPreview();
  });

  el.bbList.addEventListener('click', (e) => {
    const moveBtn = e.target.closest('[data-bb-move]');
    if (moveBtn) {
      const from = Number(moveBtn.getAttribute('data-bb-idx'));
      const to = from + Number(moveBtn.getAttribute('data-bb-move'));
      if (to >= 0 && to < state.working.bulletins.length) {
        const [moved] = state.working.bulletins.splice(from, 1);
        state.working.bulletins.splice(to, 0, moved);
        saveLocalDraft();
        refreshDirtyUi();
        renderBulletinsList();
      }
      return;
    }
    const toggleBtn = e.target.closest('[data-bb-toggle]');
    if (toggleBtn) {
      const id = toggleBtn.getAttribute('data-bb-toggle');
      state.working.bulletins = state.working.bulletins.map((b) =>
        b.id === id ? { ...b, active: !b.active, updatedAt: new Date().toISOString() } : b
      );
      if (state.editingBbId === id) {
        const cur = state.working.bulletins.find((b) => b.id === id);
        if (cur) { state.bbDraft = T.normalizeBulletin(cur, 0); syncBulletinDraftToForm(); }
      }
      saveLocalDraft();
      refreshDirtyUi();
      renderBulletinsList();
      return;
    }
    const editBtn = e.target.closest('[data-bb-edit]');
    if (editBtn) {
      const found = state.working.bulletins.find((b) => b.id === editBtn.getAttribute('data-bb-edit'));
      if (found) {
        state.editingBbId = found.id;
        state.bbDraft = T.normalizeBulletin(found, 0);
        setStatus(el.bbFormStatus, '', '');
        syncBulletinDraftToForm();
        renderBulletinsList();
      }
      return;
    }
    const dupBtn = e.target.closest('[data-bb-dup]');
    if (dupBtn) {
      const found = state.working.bulletins.find((b) => b.id === dupBtn.getAttribute('data-bb-dup'));
      if (found) {
        const nowIso = new Date().toISOString();
        const copy = T.normalizeBulletin(
          { ...found, id: uniqueBulletinId(`${found.title} ban sao`, ''), title: `${found.title} (Bản sao)`, createdAt: nowIso, updatedAt: nowIso },
          state.working.bulletins.length
        );
        state.working.bulletins.push(copy);
        saveLocalDraft();
        refreshDirtyUi();
        renderBulletinsList();
      }
      return;
    }
    const delBtn = e.target.closest('[data-bb-del]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-bb-del');
      const found = state.working.bulletins.find((b) => b.id === id);
      if (!found || !confirm(`Xóa thông báo "${found.title}"?`)) return;
      state.working.bulletins = state.working.bulletins.filter((b) => b.id !== id);
      if (state.editingBbId === id) resetBulletinForm();
      saveLocalDraft();
      refreshDirtyUi();
      renderBulletinsList();
    }
  });

  /* ---- Auto-restore encrypted session ---- */
  (async () => {
    const saved = await restoreSessionToken();
    if (!saved) return;
    setStatus(el.authStatus, 'Đang khôi phục phiên quản trị đã mã hóa...', '');
    try {
      await completeLogin(saved, false);
      setStatus(el.authStatus, '', '');
    } catch {
      setStatus(el.authStatus, 'Phiên đã lưu không còn hợp lệ. Vui lòng đăng nhập lại bằng mã truy cập GitHub.', 'warn');
    }
  })();
});
