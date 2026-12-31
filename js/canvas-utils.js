// Shared Canvas drawing helpers (font readiness, rounded rects, text wrapping, image loading)

export async function ensureCanvasFonts() {
  if (!document.fonts || !document.fonts.ready) return;
  const fontSpecs = [
    '700 64px "Dancing Script"',
    '700 44px "Playfair Display"',
    '700 32px "Noto Sans JP"',
    '500 32px "Shippori Mincho"',
    '400 28px "Yomogi"'
  ];
  const loads = fontSpecs.map((spec) => {
    try {
      return document.fonts.load(spec);
    } catch {
      return Promise.resolve();
    }
  });
  await Promise.race([
    Promise.all([document.fonts.ready, ...loads]),
    new Promise((resolve) => setTimeout(resolve, 2500))
  ]);
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    if (!src) {
      reject(new Error('画像がありません'));
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    img.src = src;
  });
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
