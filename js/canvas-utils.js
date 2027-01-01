// Shared Canvas drawing helpers (font readiness, offline font/image fallbacks, rounded rects, text wrapping)

export const FONT_STACKS = {
  script: '"Dancing Script", "Great Vibes", "Brush Script MT", "Snell Roundhand", "Apple Chancery", Georgia, cursive',
  serif: '"Playfair Display", "Times New Roman", "Hiragino Mincho ProN", "Yu Mincho", Georgia, serif',
  mincho: '"Shippori Mincho", "Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", "MS PMincho", Georgia, serif',
  gothic: '"Noto Sans JP", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", sans-serif',
  hand: '"Yomogi", "Klee One", "Hiragino Maru Gothic ProN", "Yu Gothic", sans-serif'
};

/**
 * Safely allocate/reset a 2D canvas context, recovering from mobile GPU context eviction.
 */
export function getSafeCanvasContext(canvas, width, height) {
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  try {
    let ctx = canvas.getContext('2d');
    if (ctx && typeof ctx.isContextLost === 'function' && ctx.isContextLost()) {
      canvas.width = 1;
      canvas.height = 1;
    }
    canvas.width = width;
    canvas.height = height;
    ctx = canvas.getContext('2d');
    if (!ctx) return null;
    if (typeof ctx.isContextLost === 'function' && ctx.isContextLost()) {
      return null;
    }
    return ctx;
  } catch {
    return null;
  }
}

export async function ensureCanvasFonts() {
  if (typeof document === 'undefined' || !document.fonts || !document.fonts.ready) return;

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline) {
    // Offline: do not wait long for uncached external Google Fonts; use cached fonts or system fallbacks immediately
    await Promise.race([
      document.fonts.ready.catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 200))
    ]);
    return;
  }

  const fontSpecs = [
    '700 64px "Dancing Script"',
    '600 24px "Playfair Display"',
    '700 44px "Playfair Display"',
    '700 32px "Noto Sans JP"',
    '500 32px "Shippori Mincho"',
    '700 56px "Shippori Mincho"',
    '400 28px "Yomogi"'
  ];
  const loads = fontSpecs.map((spec) => {
    try {
      return document.fonts.load(spec).catch(() => {});
    } catch {
      return Promise.resolve();
    }
  });
  await Promise.race([
    Promise.allSettled([document.fonts.ready, ...loads]),
    new Promise((resolve) => setTimeout(resolve, 1800))
  ]);
}

export function drawPhotoFallbackPlaceholder(ctx, x, y, w, h, message = '写真を読み込めませんでした') {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#2C2420');
  grad.addColorStop(1, '#1A1512');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  const cx = x + w / 2;
  const cy = y + h * 0.44;
  ctx.strokeStyle = 'rgba(255, 240, 220, 0.36)';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, cx - 76, cy - 54, 152, 108, 16);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 245, 232, 0.78)';
  ctx.font = `700 26px ${FONT_STACKS.gothic}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(message, cx, cy + 78, w - 80);
  ctx.restore();
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    if (!src) {
      reject(new Error('画像がありません'));
      return;
    }
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    const finalize = () => {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      if (!iw || !ih) {
        reject(new Error('画像のサイズが不正です'));
        return;
      }
      if (typeof img.decode === 'function') {
        img.decode().then(() => resolve(img), () => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onload = finalize;
    img.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    img.src = src;
  });
}

/**
 * Detect whether a loaded image contains transparent pixels (e.g. cutout PNG)
 * Falls back to true if pixel inspection is unavailable.
 */
export function hasImageTransparency(img) {
  try {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih || typeof document === 'undefined') return true;

    const sampleW = Math.min(48, iw);
    const sampleH = Math.min(48, ih);
    const probe = document.createElement('canvas');
    probe.width = sampleW;
    probe.height = sampleH;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    if (!pctx) return true;

    pctx.clearRect(0, 0, sampleW, sampleH);
    pctx.drawImage(img, 0, 0, sampleW, sampleH);
    const data = pctx.getImageData(0, 0, sampleW, sampleH).data;

    // Check corners and edge pixels first, then scan for any semi/fully transparent pixel
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 245) {
        return true;
      }
    }
    return false;
  } catch {
    return true;
  }
}

export function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draw image with cover fit and optional normalized pan offset (-1..1) and zoom (>=1)
 */
export function drawImageCover(ctx, img, x, y, w, h, offsetX = 0, offsetY = 0, zoom = 1) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const baseScale = Math.max(w / iw, h / ih) * Math.max(1, zoom);
  const drawW = iw * baseScale;
  const drawH = ih * baseScale;

  const maxShiftX = Math.max(0, (drawW - w) / 2);
  const maxShiftY = Math.max(0, (drawH - h) / 2);

  const clampedX = Math.max(-1, Math.min(1, offsetX));
  const clampedY = Math.max(-1, Math.min(1, offsetY));

  const dx = x + (w - drawW) / 2 + clampedX * maxShiftX;
  const dy = y + (h - drawH) / 2 + clampedY * maxShiftY;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

/**
 * Wrap Japanese/mixed text into lines fitting within maxWidth
 */
export function wrapTextLines(ctx, text, maxWidth) {
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines = [];

  for (const para of paragraphs) {
    if (para === '') {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of Array.from(para)) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
      } else {
        current = test;
      }
    }
    if (current) {
      lines.push(current);
    }
  }
  return lines;
}

/**
 * Fit text into at most maxLines by shrinking font size if needed
 */
export function fitTextToBox(ctx, text, maxWidth, maxLines, startSize, minSize, fontTemplate) {
  for (let size = startSize; size >= minSize; size -= 1) {
    ctx.font = fontTemplate.replace('{size}', String(size));
    const lines = wrapTextLines(ctx, text, maxWidth);
    if (lines.length <= maxLines) {
      return { fontSize: size, lines };
    }
  }
  ctx.font = fontTemplate.replace('{size}', String(minSize));
  const lines = wrapTextLines(ctx, text, maxWidth).slice(0, maxLines);
  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (last.length > 1) {
      lines[maxLines - 1] = last.slice(0, -1) + '…';
    }
  }
  return { fontSize: minSize, lines };
}
