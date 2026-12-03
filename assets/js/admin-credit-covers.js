(() => {
  'use strict';

  const ADMIN_BACKEND =
    window.location.hostname === 'hyu276.github.io'
      ? 'https://hyupremium.vercel.app/api/admin-backend'
      : '/api/admin-backend';
  const IS_LOCAL_DEMO =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  const state = {
    catalogue: null,
    artists: [],
    creditCovers: {},
    selectedCredit: '',
    artistQuery: '',
    artworkQuery: '',
    onlyCreditWorks: true,
    draft: { artworkId: '', cropX: 50, cropY: 50, zoom: 1 },
    saving: false
  };

  function tokenInput() {
    return document.querySelector('input[type="password"][placeholder^="github_pat_"]');
  }

  function token() {
    return String(tokenInput()?.value || '').trim();
  }

  function authHeaders() {
    const value = token();
    if (!value.startsWith('github_pat_')) {
      if (IS_LOCAL_DEMO) return {};
      throw new Error('Hãy đăng nhập dashboard bằng GitHub fine-grained token trước.');
    }
    return { Authorization: `Bearer ${value}` };
  }

  function alphaCompare(a, b) {
    return String(a || '').localeCompare(String(b || ''), undefined, {
      sensitivity: 'base',
      numeric: true
    });
  }

  function normSearch(value) {
    return String(value ?? '')
      .replace(/Đ/g, 'D')
      .replace(/đ/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function localizeCredit(value) {
    const clean = String(value || '').trim();
    return !clean || clean.toLowerCase() === 'uncredited' ? 'Chưa có credit' : clean;
  }

  function clampCrop(value, fallback = 50) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.round(Math.min(100, Math.max(0, num)) * 10) / 10;
  }

  function clampZoom(value, fallback = 1) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.round(Math.min(2.5, Math.max(1, num)) * 100) / 100;
  }

  function esc(value) {
    return String(value ?? '').replace(/[&<>'"]/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[ch]));
  }

  function updatedMs(item) {
    if (!item?.updatedAt) return 0;
    const ms = Date.parse(item.updatedAt);
    return Number.isFinite(ms) ? ms : 0;
  }

  function artworkPreview(item) {
    return (
      item?.variants?.['960']?.url ||
      item?.variants?.['640']?.url ||
      item?.variants?.['1600']?.url ||
      item?.thumbnail ||
      item?.image ||
      ''
    );
  }

  function normalizeCoversMap(raw) {
    const result = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
    for (const [credit, cfg] of Object.entries(raw)) {
      const cleanCredit = String(credit || '').trim();
      const artworkId = String(cfg?.artworkId || '').trim();
      if (!cleanCredit || !artworkId) continue;
      result[cleanCredit] = {
        artworkId,
        cropX: clampCrop(cfg?.cropX, 50),
        cropY: clampCrop(cfg?.cropY, 50),
        zoom: clampZoom(cfg?.zoom, 1),
        updatedAt: cfg?.updatedAt ? String(cfg.updatedAt) : undefined
      };
    }
    return result;
  }

  function pickFeaturedIds(items) {
    const byRankThenDate = [...items].sort(
      (a, b) =>
        (Number(b.rankOrder) || 0) - (Number(a.rankOrder) || 0) ||
        updatedMs(b) - updatedMs(a) ||
        alphaCompare(a.name, b.name)
    );
    const topTier = byRankThenDate.filter((i) => (Number(i.rankOrder) || 0) >= 7);
    const fallback = byRankThenDate.filter((i) => (Number(i.rankOrder) || 0) >= 6);
    const pool = topTier.length >= 5 ? topTier : fallback.length ? fallback : byRankThenDate;
    const picked = [];
    const usedCats = new Set();
    for (const item of pool) {
      if (picked.length >= 5) break;
      if (!usedCats.has(item.category)) {
        usedCats.add(item.category);
        picked.push(item);
      }
    }
    for (const item of pool) {
      if (picked.length >= 5) break;
      if (!picked.some((p) => p.id === item.id)) picked.push(item);
    }
    return new Set(picked.map((p) => p.id));
  }

  function buildArtists(items, covers) {
    const visible = items.filter((item) => item && !item.hidden);
    const featuredIds = pickFeaturedIds(visible);
    const byId = new Map(visible.map((item) => [String(item.id), item]));
    const byArtist = new Map();

    for (const item of visible) {
      const credit = localizeCredit(item.credit);
      const group = byArtist.get(credit);
      if (group) group.push(item);
      else byArtist.set(credit, [item]);
    }

    return [...byArtist.entries()]
      .map(([credit, group]) => {
        const sorted = [...group].sort(
          (a, b) => (Number(b.rankOrder) || 0) - (Number(a.rankOrder) || 0) || updatedMs(b) - updatedMs(a)
        );
        const defaultSig = sorted.find((item) => !featuredIds.has(item.id)) || sorted[0];
        const override = covers[credit];
        const sig =
          (override?.artworkId
            ? group.find((i) => String(i.id) === String(override.artworkId)) || byId.get(String(override.artworkId))
            : null) || defaultSig;
        return {
          credit,
          count: group.length,
          topRankCount: group.filter((i) => (Number(i.rankOrder) || 0) >= 5).length,
          defaultArtworkId: String(defaultSig?.id || ''),
          coverArtworkId: String(sig?.id || ''),
          coverUrl: artworkPreview(sig),
          cropX: clampCrop(override?.cropX, 50),
          cropY: clampCrop(override?.cropY, 50),
          zoom: clampZoom(override?.zoom, 1),
          featuredWorkName: String(sig?.name || ''),
          featuredWorkCategory: String(sig?.category || '')
        };
      })
      .sort((a, b) => b.count - a.count || alphaCompare(a.credit, b.credit));
  }

  function visibleItems() {
    return (state.catalogue?.items || []).filter((item) => item && !item.hidden);
  }

  function itemById(id) {
    return visibleItems().find((item) => String(item.id) === String(id)) || null;
  }

  function syncDraftForCredit(credit) {
    const artist = state.artists.find((a) => a.credit === credit) || state.artists[0];
    if (!artist) return;
    state.selectedCredit = artist.credit;
    const saved = state.creditCovers[artist.credit];
    state.draft = {
      artworkId: saved?.artworkId || artist.coverArtworkId || artist.defaultArtworkId || '',
      cropX: clampCrop(saved?.cropX ?? artist.cropX, 50),
      cropY: clampCrop(saved?.cropY ?? artist.cropY, 50),
      zoom: clampZoom(saved?.zoom ?? artist.zoom, 1)
    };
  }

  function setStatus(text, type = '') {
    const box = document.getElementById('credit-covers-status');
    if (!box) return;
    box.className = `admin-status ${type}`;
    box.textContent = text;
  }

  async function backend(method, body) {
    const headers = { ...authHeaders() };
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(ADMIN_BACKEND, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store'
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `Backend ${response.status}`);
    return payload;
  }

  async function load() {
    try {
      setStatus('Đang tải cấu hình đội ngũ sáng tạo...');
      const data = await backend('GET');
      state.catalogue = data.catalogue || { items: [], creditCovers: {} };
      state.creditCovers = normalizeCoversMap(state.catalogue.creditCovers);
      state.artists = buildArtists(state.catalogue.items || [], state.creditCovers);
      const keep = state.artists.some((a) => a.credit === state.selectedCredit);
      syncDraftForCredit(keep ? state.selectedCredit : state.artists[0]?.credit || '');
      render();
      setStatus(
        `Đã tải ${state.artists.length} nghệ sĩ (${Object.keys(state.creditCovers).length} mục đã tùy chỉnh). Chọn nghệ sĩ, chỉnh artwork đại diện & kéo trực tiếp trên ảnh để căn crop.`,
        'ok'
      );
    } catch (error) {
      setStatus(error?.message || 'Không thể tải cấu hình đội ngũ sáng tạo.', 'err');
    }
  }

  async function persistMap(nextMap, successMessage) {
    if (state.saving) return;
    state.saving = true;
    renderActionsDisabled();
    try {
      setStatus('Đang lưu cấu hình ảnh Đội ngũ sáng tạo...');
      const result = await backend('POST', { creditCovers: nextMap });
      state.creditCovers = normalizeCoversMap(result.creditCovers || nextMap);
      state.artists = buildArtists(visibleItems(), state.creditCovers);
      syncDraftForCredit(state.selectedCredit);
      render();
      setStatus(
        `${successMessage}${result.commit ? ` (${String(result.commit).slice(0, 7)})` : ''}.`,
        'ok'
      );
    } catch (error) {
      setStatus(error?.message || 'Không thể lưu cấu hình đội ngũ.', 'err');
    } finally {
      state.saving = false;
      renderActionsDisabled();
    }
  }

  function renderActionsDisabled() {
    const saveBtn = document.getElementById('cc-save-btn');
    const resetBtn = document.getElementById('cc-reset-btn');
    if (saveBtn) saveBtn.disabled = state.saving || !state.draft.artworkId;
    if (resetBtn) resetBtn.disabled = state.saving || !state.creditCovers[state.selectedCredit];
  }

  function updateLiveCropDom() {
    const { artworkId, cropX, cropY, zoom } = state.draft;
    const pickedItem = itemById(artworkId);
    const activeArtist = state.artists.find((a) => a.credit === state.selectedCredit);
    const url = (pickedItem && artworkPreview(pickedItem)) || activeArtist?.coverUrl || '';

    const pos = `${cropX}% ${cropY}%`;
    const scaleStr = `scale(${zoom})`;

    const leadImg = document.getElementById('cc-lead-preview-img');
    if (leadImg) {
      if (url && leadImg.getAttribute('src') !== url) leadImg.setAttribute('src', url);
      leadImg.style.objectPosition = pos;
      leadImg.style.setProperty('--cc-zoom', String(zoom));
    }

    const guideImg = document.getElementById('cc-crop-guide-img');
    if (guideImg) {
      if (url && guideImg.getAttribute('src') !== url) guideImg.setAttribute('src', url);
      guideImg.style.objectPosition = pos;
      guideImg.style.transform = scaleStr;
    }

    const band = document.getElementById('cc-crop-band');
    if (band) {
      band.style.top = `${Math.min(72, Math.max(8, cropY * 0.64))}%`;
    }

    const rosterImg = document.getElementById('cc-roster-preview-bg');
    if (rosterImg) {
      if (url && rosterImg.getAttribute('src') !== url) rosterImg.setAttribute('src', url);
      rosterImg.style.objectPosition = pos;
      rosterImg.style.setProperty('--cc-zoom', String(zoom));
    }

    const xVal = document.getElementById('cc-val-x');
    const yVal = document.getElementById('cc-val-y');
    const zVal = document.getElementById('cc-val-zoom');
    const hint = document.getElementById('cc-stage-hint');
    if (xVal) xVal.textContent = `${cropX.toFixed(1)}%`;
    if (yVal) yVal.textContent = `${cropY.toFixed(1)}%`;
    if (zVal) zVal.textContent = `${zoom.toFixed(2)}×`;
    if (hint) hint.textContent = `Kéo trực tiếp trên khung ảnh để căn crop (${Math.round(cropX)}% × ${Math.round(cropY)}%)`;

    const xInput = document.getElementById('cc-slider-x');
    const yInput = document.getElementById('cc-slider-y');
    const zInput = document.getElementById('cc-slider-zoom');
    if (xInput && Number(xInput.value) !== cropX) xInput.value = String(cropX);
    if (yInput && Number(yInput.value) !== cropY) yInput.value = String(cropY);
    if (zInput && Number(zInput.value) !== zoom) zInput.value = String(zoom);
  }

  function filteredArtworks() {
    const items = visibleItems();
    const pool = state.onlyCreditWorks
      ? items.filter((item) => localizeCredit(item.credit) === state.selectedCredit)
      : items;
    const q = normSearch(state.artworkQuery);
    const matched = q
      ? pool.filter((item) =>
          normSearch(`${item.name} ${item.category} ${item.rank} ${localizeCredit(item.credit)}`).includes(q)
        )
      : pool;
    return matched.slice(0, 48);
  }

  function renderSidebarBtn(artist, idx, isRoster) {
    const cfg = artist.credit === state.selectedCredit ? state.draft : state.creditCovers[artist.credit];
    const resolvedItem = cfg?.artworkId ? itemById(cfg.artworkId) : null;
    const url = (resolvedItem && artworkPreview(resolvedItem)) || artist.coverUrl || '';
    const cx = clampCrop(cfg?.cropX ?? artist.cropX, 50);
    const cy = clampCrop(cfg?.cropY ?? artist.cropY, 50);
    const zm = clampZoom(cfg?.zoom ?? artist.zoom, 1);
    const active = artist.credit === state.selectedCredit;
    const customized = Boolean(state.creditCovers[artist.credit]);
    const pill = customized ? '<span class="admin-pill ok cc-pill-custom">Đã tùy chỉnh</span>' : '';

    if (!isRoster) {
      return `
        <button type="button" class="cc-credit-btn${active ? ' is-active' : ''}" data-credit="${esc(artist.credit)}">
          <span class="cc-credit-thumb">
            <img src="${esc(url)}" alt="" aria-hidden="true" style="object-position:${cx}% ${cy}%;transform:scale(${zm})" />
          </span>
          <span class="cc-credit-info">
            <strong>#${String(idx + 1).padStart(2, '0')} ${esc(artist.credit)}</strong>
            <span>${artist.count} tác phẩm · ${artist.topRankCount} SSS+</span>
          </span>
          ${pill}
        </button>`;
    }

    return `
      <button type="button" class="cc-credit-btn is-roster${active ? ' is-active' : ''}" data-credit="${esc(artist.credit)}">
        <img class="cc-credit-btn-bg" src="${esc(url)}" alt="" aria-hidden="true" style="object-position:${cx}% ${cy}%;transform:scale(${zm})" />
        <span class="cc-credit-btn-scrim" aria-hidden="true"></span>
        <span class="cc-credit-info is-overlay">
          <strong>#${String(idx + 1).padStart(2, '0')} ${esc(artist.credit)}</strong>
          <span>${artist.count} tác phẩm</span>
        </span>
        ${pill}
      </button>`;
  }

  function attachStageDrag(stage) {
    if (!stage) return;
    let session = null;
    stage.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      stage.setPointerCapture(event.pointerId);
      stage.classList.add('is-dragging');
      session = {
        startX: event.clientX,
        startY: event.clientY,
        originX: state.draft.cropX,
        originY: state.draft.cropY,
        width: rect.width,
        height: rect.height
      };
    });
    stage.addEventListener('pointermove', (event) => {
      if (!session) return;
      const dx = event.clientX - session.startX;
      const dy = event.clientY - session.startY;
      state.draft.cropX = clampCrop(session.originX - (dx / session.width) * 100, session.originX);
      state.draft.cropY = clampCrop(session.originY - (dy / session.height) * 100, session.originY);
      updateLiveCropDom();
    });
    const end = (event) => {
      if (!session) return;
      session = null;
      stage.classList.remove('is-dragging');
      if (stage.hasPointerCapture(event.pointerId)) {
        stage.releasePointerCapture(event.pointerId);
      }
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
  }

  function render() {
    const body = document.getElementById('credit-covers-body');
    if (!body) return;

    if (!state.artists.length) {
      body.innerHTML = '<div class="admin-note">Bấm “Tải cấu hình đội ngũ” (hoặc đăng nhập GitHub token ở trên) để hiển thị danh sách Top 3 Lead &amp; Roster.</div>';
      return;
    }

    const activeIdx = Math.max(0, state.artists.findIndex((a) => a.credit === state.selectedCredit));
    const activeArtist = state.artists[activeIdx];
    const isTop3 = activeIdx < 3;
    const pickedItem = itemById(state.draft.artworkId);
    const previewUrl = (pickedItem && artworkPreview(pickedItem)) || activeArtist.coverUrl || '';

    const aq = normSearch(state.artistQuery);
    const top3Html = state.artists
      .slice(0, 3)
      .map((a, i) => ({ a, i }))
      .filter(({ a }) => !aq || normSearch(a.credit).includes(aq))
      .map(({ a, i }) => renderSidebarBtn(a, i, false))
      .join('');

    const rosterHtml = state.artists
      .slice(3)
      .map((a, i) => ({ a, i: i + 3 }))
      .filter(({ a }) => !aq || normSearch(a.credit).includes(aq))
      .map(({ a, i }) => renderSidebarBtn(a, i, true))
      .join('');

    const artworksHtml = filteredArtworks()
      .map((art) => {
        const picked = String(art.id) === String(state.draft.artworkId);
        return `
          <button type="button" class="cc-art-option${picked ? ' is-selected' : ''}" data-artwork-id="${esc(art.id)}">
            <span class="cc-art-thumb">
              <img src="${esc(artworkPreview(art))}" alt="${esc(art.name)}" loading="lazy" decoding="async" />
            </span>
            <span class="cc-art-meta">
              <strong>${esc(art.name)}</strong>
              <span>${esc(art.category)} · ${esc(art.rank)}</span>
            </span>
          </button>`;
      })
      .join('');

    const { cropX, cropY, zoom } = state.draft;

    body.innerHTML = `
      <div class="cc-workspace">
        <aside class="cc-sidebar">
          <div class="admin-field">
            <label for="cc-artist-search">Tìm nghệ sĩ</label>
            <input id="cc-artist-search" class="admin-input" type="search" value="${esc(state.artistQuery)}" placeholder="Lọc theo tên credit..." autocomplete="off" spellcheck="false" />
          </div>
          <div class="cc-group">
            <h3>Top 3 Lead (Thẻ lớn 16:9)</h3>
            <div class="cc-credit-list">${top3Html || '<div class="admin-note">Không có kết quả</div>'}</div>
          </div>
          <div class="cc-group">
            <h3>Roster còn lại (Tối 60%)</h3>
            <div class="cc-credit-list">${rosterHtml || '<div class="admin-note">Không có kết quả</div>'}</div>
          </div>
        </aside>

        <div class="cc-editor">
          <div class="cc-editor-head">
            <div>
              <span class="cc-role-badge">${isTop3 ? `Top 3 Lead #${String(activeIdx + 1).padStart(2, '0')}` : `Roster #${String(activeIdx + 1).padStart(2, '0')}`}</span>
              <h3>${esc(activeArtist.credit)}</h3>
              <div class="admin-note">Đang chọn: <strong>${esc(pickedItem?.name || activeArtist.featuredWorkName)}</strong> (${esc(pickedItem?.category || activeArtist.featuredWorkCategory)})</div>
            </div>
            <div class="admin-actions">
              <button id="cc-reset-btn" type="button" class="admin-btn ghost">Về mặc định</button>
              <button id="cc-save-btn" type="button" class="admin-btn primary">Lưu cấu hình</button>
            </div>
          </div>

          <div class="cc-stage-grid">
            <div class="cc-preview-col">
              <div id="cc-stage-hint" class="admin-label">Kéo trực tiếp trên khung ảnh để căn crop (${Math.round(cropX)}% × ${Math.round(cropY)}%)</div>
              ${
                isTop3
                  ? `
                <div id="cc-drag-stage" class="cc-drag-stage">
                  <div class="cc-lead-preview">
                    <img id="cc-lead-preview-img" src="${esc(previewUrl)}" alt="${esc(activeArtist.credit)}" draggable="false" style="object-position:${cropX}% ${cropY}%;--cc-zoom:${zoom}" />
                    <span class="cc-lead-shade" aria-hidden="true"></span>
                    <span class="cc-lead-rank">#${String(activeIdx + 1).padStart(2, '0')}</span>
                    <span class="cc-lead-body">
                      <span class="cc-lead-name">${esc(activeArtist.credit)}</span>
                      <span class="cc-lead-stats"><strong>${activeArtist.count}</strong> tác phẩm · ${activeArtist.topRankCount} SSS+</span>
                    </span>
                  </div>
                </div>`
                  : `
                <div id="cc-drag-stage" class="cc-drag-stage cc-crop-guide">
                  <img id="cc-crop-guide-img" src="${esc(previewUrl)}" alt="${esc(activeArtist.credit)}" draggable="false" style="object-position:${cropX}% ${cropY}%;transform:scale(${zoom})" />
                  <span class="cc-crop-guide-shade" aria-hidden="true"></span>
                  <span id="cc-crop-band" class="cc-crop-band" style="top:${Math.min(72, Math.max(8, cropY * 0.64))}%"><span>Vùng khung chữ nhật Roster</span></span>
                </div>
                <div class="cc-live-roster-wrap">
                  <div class="admin-label" style="margin-top:10px">Hiển thị thực tế trên Trang chủ (full-bleed tối 60%)</div>
                  <div class="cc-roster-preview">
                    <img id="cc-roster-preview-bg" class="cc-roster-bg" src="${esc(previewUrl)}" alt="" aria-hidden="true" style="object-position:${cropX}% ${cropY}%;--cc-zoom:${zoom}" />
                    <span class="cc-roster-scrim" aria-hidden="true"></span>
                    <span class="cc-roster-content">
                      <span class="cc-roster-name">${esc(activeArtist.credit)}</span>
                      <span class="cc-roster-count">${activeArtist.count}</span>
                    </span>
                  </div>
                </div>`
              }
            </div>

            <div class="cc-controls-col">
              <div class="cc-slider-row">
                <label for="cc-slider-x"><span>Vị trí ngang (X)</span><strong id="cc-val-x">${cropX.toFixed(1)}%</strong></label>
                <input id="cc-slider-x" type="range" min="0" max="100" step="0.5" value="${cropX}" />
              </div>
              <div class="cc-slider-row">
                <label for="cc-slider-y"><span>Vị trí dọc (Y)</span><strong id="cc-val-y">${cropY.toFixed(1)}%</strong></label>
                <input id="cc-slider-y" type="range" min="0" max="100" step="0.5" value="${cropY}" />
              </div>
              <div class="cc-slider-row">
                <label for="cc-slider-zoom"><span>Thu phóng (Zoom)</span><strong id="cc-val-zoom">${zoom.toFixed(2)}×</strong></label>
                <input id="cc-slider-zoom" type="range" min="1" max="2.5" step="0.05" value="${zoom}" />
              </div>
              <div class="admin-actions" style="margin-top:4px">
                <button type="button" class="admin-btn" data-preset="top">Trên (50/20)</button>
                <button type="button" class="admin-btn" data-preset="center">Giữa (50/50)</button>
                <button type="button" class="admin-btn" data-preset="bottom">Dưới (50/80)</button>
                <button type="button" class="admin-btn" data-preset="reset">Reset 1×</button>
              </div>
            </div>
          </div>

          <div class="cc-picker">
            <div class="cc-picker-bar">
              <h4>Chọn artwork đại diện</h4>
              <div class="admin-actions">
                <input id="cc-artwork-search" class="admin-input" style="width:230px;height:36px" type="search" value="${esc(state.artworkQuery)}" placeholder="Tìm tên skin, tướng, hạng..." autocomplete="off" spellcheck="false" />
                <button id="cc-scope-toggle" type="button" class="admin-btn${state.onlyCreditWorks ? ' primary' : ''}">${state.onlyCreditWorks ? `Chỉ tác phẩm của ${esc(activeArtist.credit)}` : 'Tất cả tác phẩm'}</button>
              </div>
            </div>
            <div class="cc-artwork-grid">${artworksHtml || '<div class="admin-note">Không tìm thấy artwork phù hợp.</div>'}</div>
          </div>
        </div>
      </div>`;

    document.getElementById('cc-artist-search')?.addEventListener('input', (e) => {
      state.artistQuery = e.target.value;
      render();
      const input = document.getElementById('cc-artist-search');
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    });

    body.querySelectorAll('.cc-credit-btn[data-credit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncDraftForCredit(btn.getAttribute('data-credit') || '');
        state.artworkQuery = '';
        state.onlyCreditWorks = true;
        render();
      });
    });

    attachStageDrag(document.getElementById('cc-drag-stage'));

    document.getElementById('cc-slider-x')?.addEventListener('input', (e) => {
      state.draft.cropX = clampCrop(e.target.value, 50);
      updateLiveCropDom();
    });
    document.getElementById('cc-slider-y')?.addEventListener('input', (e) => {
      state.draft.cropY = clampCrop(e.target.value, 50);
      updateLiveCropDom();
    });
    document.getElementById('cc-slider-zoom')?.addEventListener('input', (e) => {
      state.draft.zoom = clampZoom(e.target.value, 1);
      updateLiveCropDom();
    });

    body.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-preset');
        if (mode === 'top') {
          state.draft.cropX = 50;
          state.draft.cropY = 20;
        } else if (mode === 'center') {
          state.draft.cropX = 50;
          state.draft.cropY = 50;
        } else if (mode === 'bottom') {
          state.draft.cropX = 50;
          state.draft.cropY = 80;
        } else {
          state.draft.cropX = 50;
          state.draft.cropY = 50;
          state.draft.zoom = 1;
        }
        updateLiveCropDom();
      });
    });

    document.getElementById('cc-artwork-search')?.addEventListener('input', (e) => {
      state.artworkQuery = e.target.value;
      render();
      const input = document.getElementById('cc-artwork-search');
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    });

    document.getElementById('cc-scope-toggle')?.addEventListener('click', () => {
      state.onlyCreditWorks = !state.onlyCreditWorks;
      render();
    });

    body.querySelectorAll('.cc-art-option[data-artwork-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.draft.artworkId = btn.getAttribute('data-artwork-id') || '';
        render();
      });
    });

    document.getElementById('cc-save-btn')?.addEventListener('click', () => {
      if (!state.selectedCredit || !state.draft.artworkId) return;
      const next = {
        ...state.creditCovers,
        [state.selectedCredit]: {
          artworkId: state.draft.artworkId,
          cropX: clampCrop(state.draft.cropX, 50),
          cropY: clampCrop(state.draft.cropY, 50),
          zoom: clampZoom(state.draft.zoom, 1),
          updatedAt: new Date().toISOString()
        }
      };
      persistMap(next, `Đã lưu cấu hình cho ${state.selectedCredit}`);
    });

    document.getElementById('cc-reset-btn')?.addEventListener('click', () => {
      if (!state.selectedCredit || !state.creditCovers[state.selectedCredit]) return;
      const next = { ...state.creditCovers };
      delete next[state.selectedCredit];
      persistMap(next, `Đã khôi phục mặc định cho ${state.selectedCredit}`);
    });

    renderActionsDisabled();
  }

  function mount() {
    if (document.getElementById('credit-covers-panel')) return;
    const grid = document.querySelector('.admin-grid');
    if (!grid) return setTimeout(mount, 100);

    const panel = document.createElement('section');
    panel.id = 'credit-covers-panel';
    panel.className = 'admin-panel';
    panel.innerHTML = `
      <div class="cc-top-row">
        <div>
          <h2>Ảnh đại diện &amp; Crop Đội ngũ sáng tạo</h2>
          <div class="admin-note">Điều chỉnh artwork đại diện và điểm lấy nét (X, Y, Zoom) cho Top 3 Lead (16:9) và toàn bộ Roster (khung chữ nhật full-bleed tối 60%).</div>
        </div>
        <div class="admin-actions">
          <button id="cc-load-btn" class="admin-btn primary" type="button">Tải cấu hình đội ngũ</button>
          <a class="admin-btn" href="${window.location.hostname === 'hyu276.github.io' ? 'https://hyupremium.vercel.app/homepage/#artists-section' : '/homepage/#artists-section'}" target="_blank" rel="noopener">Xem Trang chủ ↗</a>
        </div>
      </div>
      <div id="credit-covers-status" class="admin-status">Bấm “Tải cấu hình đội ngũ” để bắt đầu chỉnh ảnh Top 3 Lead &amp; Roster.</div>
      <div id="credit-covers-body"></div>`;

    grid.appendChild(panel);
    document.getElementById('cc-load-btn')?.addEventListener('click', load);
    render();

    if (IS_LOCAL_DEMO) {
      load();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
})();
