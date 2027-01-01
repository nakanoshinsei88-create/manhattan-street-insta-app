// Type D: Drink Introduction Photo Canvas Renderer (1080 x 1350 JPEG)
// Prominent warm orange mat frame + maximized tall bottle photo + compact translucent overlay

import {
  FONT_STACKS,
  getSafeCanvasContext,
  ensureCanvasFonts,
  loadImage,
  drawRoundedRect,
  drawImageCover,
  drawPhotoFallbackPlaceholder
} from './canvas-utils.js?v=v13';

export const TYPE_D_WIDTH = 1080;
export const TYPE_D_HEIGHT = 1350;

const CATEGORY_TAGS = {
  'ウイスキー': 'WHISKY',
  '日本酒': 'JAPANESE SAKE',
  'ワイン': 'WINE',
  'クラフトジン': 'CRAFT GIN',
  '焼酎': 'SHOCHU',
  'カクテル・その他': 'RECOMMEND'
};

const BREWERY_SUFFIX_RE = /(酒造場|酒造店|酒造|醸造所|醸造|蒸溜所|蒸留所|ワイナリー|ブルワリー|ディスティラリー|酒造本家|本家|本店|商店|蔵元|蔵)$/;

function getCategoryTag(drinkCategory) {
  const key = (drinkCategory || '').trim();
  return CATEGORY_TAGS[key] || 'RECOMMEND';
}

/**
 * Resolve brewery/maker name and main drink name.
 * Uses explicit state.breweryName when entered; also gracefully splits slash/space brewery prefixes
 * if typed together in drinkName.
 */
export function resolveDrinkTitleParts(state = {}) {
  const explicitBrewery = String(
    state.breweryName || state.makerName || state.distilleryName || state.producerName || ''
  ).trim();
  const rawDrink = String(state.drinkName || '').trim();

  if (explicitBrewery) {
    return {
      breweryName: explicitBrewery,
      drinkName: rawDrink || 'おすすめの一杯'
    };
  }

  if (!rawDrink) {
    return { breweryName: '', drinkName: 'おすすめの一杯' };
  }

  const delimMatch = rawDrink.match(/^([^\n/／|｜]+?)\s*[\n/／|｜]\s*(.+)$/);
  if (delimMatch) {
    const first = delimMatch[1].trim();
    const second = delimMatch[2].trim();
    if (first && second) {
      return { breweryName: first, drinkName: second };
    }
  }

  const spaceMatch = rawDrink.match(/^(\S+)[\s\u3000]+(.+)$/);
  if (spaceMatch) {
    const first = spaceMatch[1].trim();
    const second = spaceMatch[2].trim();
    if (first && second && BREWERY_SUFFIX_RE.test(first)) {
      return { breweryName: first, drinkName: second };
    }
  }

  return { breweryName: '', drinkName: rawDrink };
}

function measureTrackedText(ctx, text, tracking = 0) {
  const chars = Array.from(String(text || ''));
  if (chars.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < chars.length; i++) {
    total += ctx.measureText(chars[i]).width;
    if (i < chars.length - 1) total += tracking;
  }
  return total;
}

function drawTrackedCenteredText(ctx, text, centerX, y, tracking = 0) {
  const chars = Array.from(String(text || ''));
  if (chars.length === 0) return 0;
  const totalW = measureTrackedText(ctx, text, tracking);
  let cursorX = centerX - totalW / 2;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    ctx.fillText(ch, cursorX, y);
    cursorX += ctx.measureText(ch).width + tracking;
  }
  return totalW;
}

function wrapTrackedLines(ctx, text, maxWidth, tracking = 0) {
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    if (measureTrackedText(ctx, trimmed, tracking) <= maxWidth) {
      lines.push(trimmed);
      continue;
    }

    // Prefer a balanced 2-line split at whitespace when available
    const spaceIndices = [];
    for (let i = 0; i < trimmed.length; i++) {
      if (trimmed[i] === ' ' || trimmed[i] === '\u3000') spaceIndices.push(i);
    }
    if (spaceIndices.length > 0) {
      let bestPair = null;
      let bestDiff = Infinity;
      for (const idx of spaceIndices) {
        const left = trimmed.slice(0, idx).trim();
        const right = trimmed.slice(idx + 1).trim();
        if (!left || !right) continue;
        const lw = measureTrackedText(ctx, left, tracking);
        const rw = measureTrackedText(ctx, right, tracking);
        if (lw <= maxWidth && rw <= maxWidth) {
          const diff = Math.abs(lw - rw);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestPair = [left, right];
          }
        }
      }
      if (bestPair) {
        lines.push(bestPair[0], bestPair[1]);
        continue;
      }
    }

    let current = '';
    for (const ch of Array.from(trimmed)) {
      const test = current + ch;
      if (measureTrackedText(ctx, test, tracking) > maxWidth && current.length > 0) {
        lines.push(current.trim());
        current = ch.trim() ? ch : '';
      } else {
        current = test;
      }
    }
    if (current.trim()) lines.push(current.trim());
  }
  return lines;
}

function fitTrackedTextToBox(ctx, text, maxWidth, maxLines, startSize, minSize, fontTemplate, trackingRatio = 0.05) {
  for (let size = startSize; size >= minSize; size -= 1) {
    const tracking = Math.round(size * trackingRatio * 10) / 10;
    ctx.font = fontTemplate.replace('{size}', String(size));
    const lines = wrapTrackedLines(ctx, text, maxWidth, tracking);
    if (lines.length <= maxLines) {
      return { fontSize: size, lines, tracking };
    }
  }
  const tracking = Math.round(minSize * trackingRatio * 10) / 10;
  ctx.font = fontTemplate.replace('{size}', String(minSize));
  const lines = wrapTrackedLines(ctx, text, maxWidth, tracking).slice(0, maxLines);
  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (last.length > 1) {
      lines[maxLines - 1] = last.slice(0, -1) + '…';
    }
  }
  return { fontSize: minSize, lines, tracking };
}

function drawWarmOrangeFrame(ctx, width, height) {
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#EE8F38');
  grad.addColorStop(0.45, '#DC6F1E');
  grad.addColorStop(1, '#BC5012');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle warm top-left sheen and soft edge depth so the wide orange mat feels rich
  const sheen = ctx.createRadialGradient(width * 0.25, height * 0.14, 40, width * 0.35, height * 0.2, width * 0.8);
  sheen.addColorStop(0, 'rgba(255, 224, 174, 0.18)');
  sheen.addColorStop(1, 'rgba(255, 224, 174, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);

  // Delicate outer hairline inset inside the wide orange frame
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 244, 226, 0.28)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 16, 16, width - 32, height - 32, 34);
  ctx.stroke();
  ctx.restore();
}

function drawOverlayCornerDots(ctx, x, y, w, h, color) {
  ctx.save();
  ctx.fillStyle = color;
  const r = 2.4;
  const pts = [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h]
  ];
  for (const [px, py] of pts) {
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCompactDiamondDivider(ctx, centerX, y, lineHalfW, color) {
  ctx.save();
  const diamondR = 4.2;
  const gap = 13;

  const leftGrad = ctx.createLinearGradient(centerX - lineHalfW, y, centerX - gap, y);
  leftGrad.addColorStop(0, 'rgba(232, 188, 114, 0.08)');
  leftGrad.addColorStop(1, color);
  ctx.strokeStyle = leftGrad;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(centerX - lineHalfW, y);
  ctx.lineTo(centerX - gap, y);
  ctx.stroke();

  const rightGrad = ctx.createLinearGradient(centerX + gap, y, centerX + lineHalfW, y);
  rightGrad.addColorStop(0, color);
  rightGrad.addColorStop(1, 'rgba(232, 188, 114, 0.08)');
  ctx.strokeStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(centerX + gap, y);
  ctx.lineTo(centerX + lineHalfW, y);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(centerX, y - diamondR);
  ctx.lineTo(centerX + diamondR, y);
  ctx.lineTo(centerX, y + diamondR);
  ctx.lineTo(centerX - diamondR, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export async function renderDrinkPhotoCanvas(canvas, photoItem, state = {}, showOverlay = true, settings = null) {
  if (!canvas) return;
  await ensureCanvasFonts();

  const ctx = getSafeCanvasContext(canvas, TYPE_D_WIDTH, TYPE_D_HEIGHT);
  if (!ctx) return;

  ctx.fillStyle = '#241B14';
  ctx.fillRect(0, 0, TYPE_D_WIDTH, TYPE_D_HEIGHT);

  // Crop-stage preview (no overlay)
  if (!showOverlay) {
    if (photoItem && photoItem.dataUrl) {
      try {
        const img = await loadImage(photoItem.dataUrl);
        drawImageCover(
          ctx,
          img,
          0,
          0,
          TYPE_D_WIDTH,
          TYPE_D_HEIGHT,
          photoItem.offsetX || 0,
          photoItem.offsetY || 0,
          photoItem.zoom || 1
        );
      } catch {
        drawPhotoFallbackPlaceholder(ctx, 0, 0, TYPE_D_WIDTH, TYPE_D_HEIGHT, '写真を表示できませんでした');
      }
    } else {
      drawPhotoFallbackPlaceholder(ctx, 0, 0, TYPE_D_WIDTH, TYPE_D_HEIGHT, '写真がえらばれていません');
    }
    return;
  }

  // 1. Prominent warm orange mat frame surrounding a maximized rounded tall photo area
  const frameSide = 50;
  const frameTop = 52;
  const frameBottom = 70;
  const photoX = frameSide;
  const photoY = frameTop;
  const photoW = TYPE_D_WIDTH - frameSide * 2; // 980
  const photoH = TYPE_D_HEIGHT - frameTop - frameBottom; // 1228 (full tall bottle ratio!)
  const photoRadius = 26;

  drawWarmOrangeFrame(ctx, TYPE_D_WIDTH, TYPE_D_HEIGHT);

  // Soft elevation shadow behind the rounded photo window
  ctx.save();
  ctx.shadowColor = 'rgba(72, 24, 4, 0.30)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#1E1510';
  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, photoRadius);
  ctx.fill();
  ctx.restore();

  // 2. Draw full tall photo clipped inside rounded photo area (no color filters on bottle)
  ctx.save();
  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, photoRadius);
  ctx.clip();

  if (photoItem && photoItem.dataUrl) {
    try {
      const img = await loadImage(photoItem.dataUrl);
      drawImageCover(
        ctx,
        img,
        photoX,
        photoY,
        photoW,
        photoH,
        photoItem.offsetX || 0,
        photoItem.offsetY || 0,
        photoItem.zoom || 1
      );
    } catch {
      drawPhotoFallbackPlaceholder(ctx, photoX, photoY, photoW, photoH, '写真を表示できませんでした');
    }
  } else {
    drawPhotoFallbackPlaceholder(ctx, photoX, photoY, photoW, photoH, '写真がえらばれていません');
  }

  // 3. Measure compact overlay typography
  const { breweryName, drinkName } = resolveDrinkTitleParts(state);
  const shortNote = String(state.shortNote || '').trim();
  const categoryTag = getCategoryTag(state.drinkCategory);
  const storeSignature = String((settings && settings.storeNameEn) || 'Manhattan Street').trim() || 'Manhattan Street';

  const cardInsetX = 24;
  const cardInsetBottom = 24;
  const cardW = photoW - cardInsetX * 2; // 932
  const maxTextW = cardW - 96; // 836

  let breweryFit = null;
  if (breweryName) {
    breweryFit = fitTrackedTextToBox(
      ctx,
      breweryName,
      maxTextW - 140,
      1,
      23,
      17,
      `600 {size}px ${FONT_STACKS.mincho}`,
      0.08
    );
  }

  const heroStartSize = (!breweryFit && !shortNote) ? 58 : 52;
  const nameFit = fitTrackedTextToBox(
    ctx,
    drinkName,
    maxTextW,
    2,
    heroStartSize,
    28,
    `700 {size}px ${FONT_STACKS.mincho}`,
    0.065
  );

  // Short note stays compact on 1 crisp line so bottle middle/top stays unobstructed
  let noteFit = null;
  if (shortNote) {
    noteFit = fitTrackedTextToBox(
      ctx,
      shortNote,
      maxTextW - 24,
      1,
      24,
      17,
      `500 {size}px ${FONT_STACKS.mincho}`,
      0.05
    );
  }

  const breweryH = breweryFit ? breweryFit.fontSize * 1.18 : 0;
  const gapBreweryToName = breweryFit ? 13 : 0;
  const nameLineH = nameFit.fontSize * 1.24;
  const nameBlockH = nameFit.lines.length * nameLineH;
  const dividerBlockH = noteFit ? 28 : 0;
  const noteBlockH = noteFit ? noteFit.fontSize * 1.3 : 0;

  const contentH = breweryH + gapBreweryToName + nameBlockH + dividerBlockH + noteBlockH;

  const padTop = 34; // clears top overlapping category pill cleanly
  const padBottom = 24;
  const cardH = Math.min(274, Math.max(126, padTop + contentH + padBottom));
  const cardX = photoX + cardInsetX;
  const cardY = photoY + photoH - cardInsetBottom - cardH;
  const cardRadius = 18;

  // 4. Natural soft dark-brown bottom gradient scrim inside photo to ensure text legibility
  const scrimH = cardH + 170;
  const scrimTopY = photoY + photoH - scrimH;
  const scrimGrad = ctx.createLinearGradient(0, scrimTopY, 0, photoY + photoH);
  scrimGrad.addColorStop(0, 'rgba(20, 10, 5, 0)');
  scrimGrad.addColorStop(0.42, 'rgba(20, 10, 5, 0.26)');
  scrimGrad.addColorStop(0.75, 'rgba(18, 9, 4, 0.56)');
  scrimGrad.addColorStop(1, 'rgba(15, 7, 3, 0.78)');
  ctx.fillStyle = scrimGrad;
  ctx.fillRect(photoX, scrimTopY, photoW, scrimH);

  // 5. Compact translucent warm-espresso frosted label band overlaid on bottom of photo
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;

  const bandGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
  bandGrad.addColorStop(0, 'rgba(32, 18, 10, 0.70)');
  bandGrad.addColorStop(1, 'rgba(20, 11, 6, 0.82)');
  ctx.fillStyle = bandGrad;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRadius);
  ctx.fill();

  // Subtle warm frosted highlight rim on top edge
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(236, 192, 118, 0.68)';
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRadius);
  ctx.stroke();

  // Inner fine gold hairline + subtle corner dots
  ctx.strokeStyle = 'rgba(236, 192, 118, 0.26)';
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, cardX + 7, cardY + 7, cardW - 14, cardH - 14, cardRadius - 5);
  ctx.stroke();
  drawOverlayCornerDots(ctx, cardX + 16, cardY + 16, cardW - 32, cardH - 32, 'rgba(236, 192, 118, 0.62)');
  ctx.restore();

  // 6. Small refined category tag pill straddling the top edge of the overlay band
  ctx.save();
  const pillFontSize = 17;
  const pillTracking = 3.6;
  ctx.font = `700 ${pillFontSize}px ${FONT_STACKS.serif}`;
  const pillTextW = measureTrackedText(ctx, categoryTag, pillTracking);
  const pillW = Math.max(146, pillTextW + 52);
  const pillH = 36;
  const pillX = TYPE_D_WIDTH / 2 - pillW / 2;
  const pillY = cardY - pillH / 2 + 1;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  const pillGrad = ctx.createLinearGradient(pillX, pillY, pillX, pillY + pillH);
  pillGrad.addColorStop(0, '#D96D1E');
  pillGrad.addColorStop(1, '#AE4910');
  ctx.fillStyle = pillGrad;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255, 232, 186, 0.82)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, pillX + 0.75, pillY + 0.75, pillW - 1.5, pillH - 1.5, (pillH - 1.5) / 2);
  ctx.stroke();

  ctx.fillStyle = '#FFFBF2';
  ctx.textBaseline = 'middle';
  drawTrackedCenteredText(ctx, categoryTag, TYPE_D_WIDTH / 2, pillY + pillH / 2 + 0.5, pillTracking);
  ctx.restore();

  // 7. Vertically centered typography inside the compact translucent band
  const availTop = cardY + padTop;
  const availBottom = cardY + cardH - padBottom;
  let cursorY = availTop + Math.max(0, (availBottom - availTop - contentH) / 2);

  ctx.save();
  ctx.textBaseline = 'top';

  // 7a. Brewery name with delicate flanking lines: ── 〇〇酒造 ──
  if (breweryFit) {
    const bText = breweryFit.lines[0] || breweryName;
    ctx.font = `600 ${breweryFit.fontSize}px ${FONT_STACKS.mincho}`;
    ctx.fillStyle = '#F2D3A4';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 6;
    const textW = drawTrackedCenteredText(ctx, bText, TYPE_D_WIDTH / 2, cursorY, breweryFit.tracking);

    ctx.shadowColor = 'transparent';
    const lineY = cursorY + breweryFit.fontSize * 0.56;
    const lineGap = 16;
    const lineLen = Math.min(58, Math.max(24, (maxTextW - textW) / 2 - lineGap - 8));
    if (lineLen >= 16) {
      ctx.strokeStyle = 'rgba(236, 192, 118, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(TYPE_D_WIDTH / 2 - textW / 2 - lineGap - lineLen, lineY);
      ctx.lineTo(TYPE_D_WIDTH / 2 - textW / 2 - lineGap, lineY);
      ctx.moveTo(TYPE_D_WIDTH / 2 + textW / 2 + lineGap, lineY);
      ctx.lineTo(TYPE_D_WIDTH / 2 + textW / 2 + lineGap + lineLen, lineY);
      ctx.stroke();
    }
    cursorY += breweryH + gapBreweryToName;
  }

  // 7b. Hero drink name (Bold Mincho, crisp white with soft legibility shadow)
  ctx.font = `700 ${nameFit.fontSize}px ${FONT_STACKS.mincho}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 2;
  for (const ln of nameFit.lines) {
    drawTrackedCenteredText(ctx, ln, TYPE_D_WIDTH / 2, cursorY, nameFit.tracking);
    cursorY += nameLineH;
  }

  // 7c. Compact diamond divider + 1-line short note
  if (noteFit) {
    ctx.shadowColor = 'transparent';
    const dividerY = cursorY + dividerBlockH / 2 - 2;
    drawCompactDiamondDivider(ctx, TYPE_D_WIDTH / 2, dividerY, 140, 'rgba(236, 192, 118, 0.80)');
    cursorY += dividerBlockH;

    ctx.font = `500 ${noteFit.fontSize}px ${FONT_STACKS.mincho}`;
    ctx.fillStyle = '#F8E4C6';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 6;
    drawTrackedCenteredText(ctx, noteFit.lines[0] || shortNote, TYPE_D_WIDTH / 2, cursorY, noteFit.tracking);
  }
  ctx.restore();

  // Exit photo rounded clip
  ctx.restore();

  // 8. Crisp warm-cream inner border around the rounded photo window
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 246, 232, 0.88)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, photoX + 1.5, photoY + 1.5, photoW - 3, photoH - 3, photoRadius - 1);
  ctx.stroke();
  ctx.restore();

  // 9. Refined subtle store signature centered cleanly in the bottom warm orange frame
  ctx.save();
  const sigY = photoY + photoH + frameBottom / 2;
  const sigFontSize = 21;
  const sigTracking = 4.2;
  ctx.font = `600 ${sigFontSize}px ${FONT_STACKS.serif}`;
  ctx.fillStyle = 'rgba(255, 247, 234, 0.92)';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(84, 30, 4, 0.35)';
  ctx.shadowBlur = 6;
  const sigW = drawTrackedCenteredText(ctx, storeSignature, TYPE_D_WIDTH / 2, sigY, sigTracking);

  // Subtle flanking lines on the orange bottom frame
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255, 242, 218, 0.45)';
  ctx.lineWidth = 1.2;
  const sigLineGap = 18;
  const sigLineLen = 44;
  ctx.beginPath();
  ctx.moveTo(TYPE_D_WIDTH / 2 - sigW / 2 - sigLineGap - sigLineLen, sigY);
  ctx.lineTo(TYPE_D_WIDTH / 2 - sigW / 2 - sigLineGap, sigY);
  ctx.moveTo(TYPE_D_WIDTH / 2 + sigW / 2 + sigLineGap, sigY);
  ctx.lineTo(TYPE_D_WIDTH / 2 + sigW / 2 + sigLineGap + sigLineLen, sigY);
  ctx.stroke();
  ctx.restore();
}

export function buildDrinkFilename(dateKey) {
  const datePart = dateKey || 'drink';
  return `${datePart}_drink.jpg`;
}
