'use client';

import type { Artwork } from '@/lib/catalogue';
import { isManagedMediaUrl } from '@/lib/media';

const DEFAULT_EXPORT_WIDTH = 1600;
const DEFAULT_EXPORT_HEIGHT = 900;

export function supportsCrossOriginImage(src: string): boolean {
  const value = String(src || '').trim();
  if (!value) return false;
  if (value.startsWith('/') || value.startsWith('data:') || value.startsWith('blob:')) return true;
  if (isManagedMediaUrl(value)) return true;
  if (typeof window !== 'undefined') {
    try {
      return new URL(value, window.location.origin).origin === window.location.origin;
    } catch {
      return false;
    }
  }
  return false;
}

function buildDownloadFilename(item: Artwork): string {
  const raw = `${item.name || item.id || 'artwork'}-${item.category || 'hyupremium'}`;
  const normalized = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${normalized || 'hyupremium-artwork'}-expanded.jpg`;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth || dw;
  const ih = img.naturalHeight || dh;
  if (!iw || !ih) return;
  const targetRatio = dw / dh;
  const sourceRatio = iw / ih;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  if (sourceRatio > targetRatio) {
    sw = ih * targetRatio;
    sx = (iw - sw) / 2;
  } else if (sourceRatio < targetRatio) {
    sh = iw / targetRatio;
    sy = (ih - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function parseVisualScale(el: HTMLElement | null): number {
  if (!el) return 1;
  const transform = getComputedStyle(el).transform;
  if (!transform || transform === 'none') return 1;
  const match = transform.match(/^matrix\(([^)]+)\)$/);
  if (!match) return 1;
  const parts = match[1].split(',').map((n) => parseFloat(n.trim()));
  const scaleX = parts[0];
  return Number.isFinite(scaleX) && scaleX > 0 ? scaleX : 1;
}

function applyTextTransform(text: string, transform: string): string {
  if (transform === 'uppercase') return text.toUpperCase();
  if (transform === 'lowercase') return text.toLowerCase();
  return text;
}

function buildCanvasFont(style: CSSStyleDeclaration, fontSizePx: number): string {
  const fontStyle = style.fontStyle && style.fontStyle !== 'normal' ? `${style.fontStyle} ` : '';
  const fontWeight = style.fontWeight || '400';
  const fontFamily = style.fontFamily || 'sans-serif';
  return `${fontStyle}${fontWeight} ${fontSizePx}px ${fontFamily}`;
}

function measureTrackedText(ctx: CanvasRenderingContext2D, text: string, letterSpacingPx: number): number {
  if (!text) return 0;
  if (!letterSpacingPx) return ctx.measureText(text).width;
  const chars = Array.from(text);
  let width = 0;
  for (let i = 0; i < chars.length; i += 1) {
    width += ctx.measureText(chars[i]).width;
    if (i < chars.length - 1) width += letterSpacingPx;
  }
  return width;
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacingPx: number,
  mode: 'fill' | 'stroke'
) {
  if (!text) return;
  if (!letterSpacingPx) {
    if (mode === 'stroke') ctx.strokeText(text, x, y);
    else ctx.fillText(text, x, y);
    return;
  }
  let cursor = x;
  const chars = Array.from(text);
  for (const ch of chars) {
    if (mode === 'stroke') ctx.strokeText(ch, cursor, y);
    else ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + letterSpacingPx;
  }
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  letterSpacingPx: number,
  singleLine: boolean,
  maxLines: number
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (singleLine || maxWidth <= 0) return [clean];

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || measureTrackedText(ctx, candidate, letterSpacingPx) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (maxLines > 0 && lines.length >= maxLines) {
        current = '';
        break;
      }
    }
  }
  if (current && (maxLines <= 0 || lines.length < maxLines)) {
    lines.push(current);
  }
  return lines;
}

function drawStyledTextElement(
  ctx: CanvasRenderingContext2D,
  el: HTMLElement,
  cardRect: DOMRect,
  canvasScale: number,
  visualScale: number,
  options?: { strokeRatio?: number; singleLineOverride?: boolean; maxLinesOverride?: number }
) {
  const rawText = (el.textContent || '').trim();
  if (!rawText) return;
  const style = getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return;

  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const fontSize = (parseFloat(style.fontSize) || 16) * visualScale * canvasScale;
  const rawLetterSpacing = style.letterSpacing === 'normal' ? 0 : parseFloat(style.letterSpacing) || 0;
  const letterSpacingPx = rawLetterSpacing * visualScale * canvasScale;
  const rawLineHeight = parseFloat(style.lineHeight);
  const lineHeight = Number.isFinite(rawLineHeight)
    ? rawLineHeight * visualScale * canvasScale
    : fontSize * 1.15;

  const text = applyTextTransform(rawText, style.textTransform);
  const whiteSpace = style.whiteSpace || '';
  const singleLine = options?.singleLineOverride ?? (whiteSpace === 'nowrap' || rect.height <= (parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.35) * visualScale * 1.35);
  const lineClamp = parseInt(style.webkitLineClamp || '0', 10);
  const maxLines = options?.maxLinesOverride ?? (Number.isFinite(lineClamp) && lineClamp > 0 ? lineClamp : 0);

  ctx.save();
  ctx.font = buildCanvasFont(style, fontSize);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.globalAlpha = Number.isFinite(parseFloat(style.opacity)) ? parseFloat(style.opacity) : 1;

  const maxWidth = rect.width * canvasScale;
  const lines = wrapLines(ctx, text, maxWidth, letterSpacingPx, singleLine, maxLines);
  if (!lines.length) {
    ctx.restore();
    return;
  }

  const baseX = (rect.left - cardRect.left) * canvasScale;
  const totalBlockHeight = lines.length * lineHeight;
  const rectHeight = rect.height * canvasScale;
  const startY = (rect.top - cardRect.top) * canvasScale + Math.max(0, (rectHeight - totalBlockHeight) / 2);
  const isCentered = style.textAlign === 'center';

  const cssStrokeWidth = parseFloat(style.webkitTextStrokeWidth) || 0;
  const strokeRatio = options?.strokeRatio ?? 0;
  const strokeWidth =
    cssStrokeWidth > 0.5 && strokeRatio > 0
      ? Math.min(fontSize * strokeRatio * 2, 50 * (96 / 72) * canvasScale)
      : 0;

  for (let i = 0; i < lines.length; i += 1) {
    const lineY = startY + i * lineHeight;
    const lineWidth = isCentered ? measureTrackedText(ctx, lines[i], letterSpacingPx) : 0;
    const x = isCentered ? baseX + Math.max(0, (maxWidth - lineWidth) / 2) : baseX;
    if (strokeWidth > 0) {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = strokeWidth;
      ctx.strokeStyle = '#000000';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = 8 * canvasScale;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2 * canvasScale;
      drawTrackedText(ctx, lines[i], x, lineY, letterSpacingPx, 'stroke');
      ctx.restore();
    } else if (style.textShadow && style.textShadow !== 'none') {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 4 * canvasScale;
      ctx.shadowOffsetY = 1.5 * canvasScale;
    }

    ctx.fillStyle = style.color || '#ffffff';
    drawTrackedText(ctx, lines[i], x, lineY, letterSpacingPx, 'fill');
  }

  ctx.restore();
}

function drawVietnamBadge(
  ctx: CanvasRenderingContext2D,
  cardEl: HTMLElement,
  cardRect: DOMRect,
  canvasScale: number
) {
  const vnImg = cardEl.querySelector<HTMLImageElement>('.vn-skin-badge img');
  if (!vnImg || !vnImg.complete || vnImg.naturalWidth <= 0) return;
  const imgRect = vnImg.getBoundingClientRect();
  if (imgRect.width <= 0 || imgRect.height <= 0) return;
  ctx.save();
  ctx.drawImage(
    vnImg,
    (imgRect.left - cardRect.left) * canvasScale,
    (imgRect.top - cardRect.top) * canvasScale,
    imgRect.width * canvasScale,
    imgRect.height * canvasScale
  );
  ctx.restore();
}

function drawRankBadge(
  ctx: CanvasRenderingContext2D,
  cardEl: HTMLElement,
  cardRect: DOMRect,
  canvasScale: number
) {
  const tierEl = cardEl.querySelector<HTMLElement>('.tier');
  if (!tierEl) return;

  const badgeImg = tierEl.querySelector<HTMLImageElement>('img');
  if (badgeImg && badgeImg.complete && badgeImg.naturalWidth > 0) {
    const imgRect = badgeImg.getBoundingClientRect();
    if (imgRect.width > 0 && imgRect.height > 0) {
      ctx.save();
      ctx.drawImage(
        badgeImg,
        (imgRect.left - cardRect.left) * canvasScale,
        (imgRect.top - cardRect.top) * canvasScale,
        imgRect.width * canvasScale,
        imgRect.height * canvasScale
      );
      ctx.restore();
      return;
    }
  }

  // Fallback pill badge if no badge image is present
  const tierRect = tierEl.getBoundingClientRect();
  if (tierRect.width <= 0 || tierRect.height <= 0) return;
  const tierStyle = getComputedStyle(tierEl);
  const x = (tierRect.left - cardRect.left) * canvasScale;
  const y = (tierRect.top - cardRect.top) * canvasScale;
  const w = tierRect.width * canvasScale;
  const h = tierRect.height * canvasScale;
  const radius = Math.min(w, h) / 2;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = tierStyle.backgroundColor && tierStyle.backgroundColor !== 'rgba(0, 0, 0, 0)'
    ? tierStyle.backgroundColor
    : '#43dcff';
  ctx.fill();

  const label = (tierEl.textContent || '').trim();
  if (label) {
    const fontSize = (parseFloat(tierStyle.fontSize) || 11) * canvasScale;
    ctx.font = buildCanvasFont(tierStyle, fontSize);
    ctx.fillStyle = tierStyle.color || '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2);
  }
  ctx.restore();
}

function loadCorsImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (supportsCrossOriginImage(src)) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể tải ảnh để xuất file.'));
    img.src = src;
  });
}

async function resolveDrawableImage(cardEl: HTMLElement, fallbackSrc: string): Promise<HTMLImageElement> {
  const fullImg = cardEl.querySelector<HTMLImageElement>('.art-image-layer img.full');
  if (fullImg && fullImg.complete && fullImg.naturalWidth > 0) {
    if (!supportsCrossOriginImage(fullImg.currentSrc || fullImg.src) || fullImg.crossOrigin === 'anonymous') {
      return fullImg;
    }
    return loadCorsImage(fullImg.currentSrc || fullImg.src);
  }
  const previewImg = cardEl.querySelector<HTMLImageElement>('.art-image-layer img.preview');
  if (fallbackSrc) return loadCorsImage(fallbackSrc);
  if (previewImg && previewImg.complete && previewImg.naturalWidth > 0) {
    return loadCorsImage(previewImg.currentSrc || previewImg.src);
  }
  throw new Error('Ảnh tác phẩm chưa sẵn sàng để tải xuống.');
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadExpandedArtwork(
  cardEl: HTMLElement,
  item: Artwork,
  expandedSrc: string
): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const cardRect = cardEl.getBoundingClientRect();
  if (cardRect.width <= 0 || cardRect.height <= 0) {
    throw new Error('Không thể xác định kích thước khung hiển thị.');
  }

  const image = await resolveDrawableImage(cardEl, expandedSrc);
  const canvasWidth = Math.max(image.naturalWidth || DEFAULT_EXPORT_WIDTH, 960);
  const canvasHeight = Math.max(
    1,
    Math.round(canvasWidth * (cardRect.height / cardRect.width)) || DEFAULT_EXPORT_HEIGHT
  );
  const canvasScale = canvasWidth / cardRect.width;

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ xuất ảnh Canvas.');

  ctx.fillStyle = '#080908';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const imageLayerEl = cardEl.querySelector<HTMLElement>('.art-image-layer');
  const imageLayerRect = imageLayerEl?.getBoundingClientRect();
  const artX = imageLayerRect ? (imageLayerRect.left - cardRect.left) * canvasScale : 0;
  const artY = imageLayerRect ? (imageLayerRect.top - cardRect.top) * canvasScale : 0;
  const artW = imageLayerRect ? imageLayerRect.width * canvasScale : canvasWidth;
  const artH = imageLayerRect ? imageLayerRect.height * canvasScale : canvasHeight;
  drawCoverImage(ctx, image, artX, artY, artW, artH);

  // Draw bottom padding region surface if present
  const bottomEl = cardEl.querySelector<HTMLElement>('.art-expanded-bottom');
  if (bottomEl) {
    const bottomRect = bottomEl.getBoundingClientRect();
    if (bottomRect.width > 0 && bottomRect.height > 0) {
      const bx = (bottomRect.left - cardRect.left) * canvasScale;
      const by = (bottomRect.top - cardRect.top) * canvasScale;
      const bw = bottomRect.width * canvasScale;
      const bh = bottomRect.height * canvasScale;
      const bottomGrad = ctx.createLinearGradient(0, by, 0, by + bh);
      bottomGrad.addColorStop(0, '#0b0d0c');
      bottomGrad.addColorStop(1, '#080908');
      ctx.fillStyle = bottomGrad;
      ctx.fillRect(bx, by, bw, bh);

      ctx.fillStyle = 'rgba(241, 241, 234, 0.08)';
      ctx.fillRect(bx, by, bw, Math.max(1, canvasScale));
    }
  }

  // Only draw .shade if a visible shade overlay exists (legacy overlay mode)
  const shadeEl = cardEl.querySelector<HTMLElement>('.shade');
  if (shadeEl && getComputedStyle(shadeEl).display !== 'none') {
    const shadeGradient = ctx.createLinearGradient(0, artY, 0, artY + artH);
    shadeGradient.addColorStop(0.47, 'rgba(0, 0, 0, 0)');
    shadeGradient.addColorStop(0.76, 'rgba(0, 0, 0, 0.09)');
    shadeGradient.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
    ctx.fillStyle = shadeGradient;
    ctx.fillRect(artX, artY, artW, artH);
  }

  // Top-left card number
  const cardNumberEl = cardEl.querySelector<HTMLElement>('.card-number');
  if (cardNumberEl) {
    drawStyledTextElement(ctx, cardNumberEl, cardRect, canvasScale, 1);
  }

  // Top badges (Vietnam badge if present + skin rank badge)
  drawVietnamBadge(ctx, cardEl, cardRect, canvasScale);
  drawRankBadge(ctx, cardEl, cardRect, canvasScale);

  // Copy block (.card-copy) using live device layout & computed styles
  const copyEl = cardEl.querySelector<HTMLElement>('.card-copy');
  if (copyEl) {
    const copyScale = parseVisualScale(copyEl);

    const metaLeaves = copyEl.querySelectorAll<HTMLElement>(
      '.card-meta-line .card-meta, .card-meta-line .card-meta-divider, .card-meta-line .card-credit, .card-meta-line .card-skinline-tag'
    );
    metaLeaves.forEach((leaf) => {
      drawStyledTextElement(ctx, leaf, cardRect, canvasScale, copyScale, {
        strokeRatio: 0.09
      });
    });

    const titleEl = copyEl.querySelector<HTMLElement>('.card-title');
    if (titleEl) {
      drawStyledTextElement(ctx, titleEl, cardRect, canvasScale, copyScale, {
        strokeRatio: 0.08
      });
    }

    const descriptionEl = copyEl.querySelector<HTMLElement>('.card-description');
    if (descriptionEl) {
      drawStyledTextElement(ctx, descriptionEl, cardRect, canvasScale, copyScale, {
        strokeRatio: 0.09
      });
    }
  }

  try {
    const blob = await new Promise<Blob>((resolve, reject) => {
      try {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error('Không thể tạo tệp ảnh JPG.'));
          },
          'image/jpeg',
          1
        );
      } catch (error) {
        reject(error instanceof Error ? error : new Error('Không thể xuất ảnh JPG.'));
      }
    });

    triggerBlobDownload(blob, buildDownloadFilename(item));
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
