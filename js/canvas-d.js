// Type D: Drink Introduction Photo Canvas Renderer (1080 x 1350 JPEG)
// Elevated bar menu card / bottle label aesthetic for Manhattan Street

import {
  FONT_STACKS,
  ensureCanvasFonts,
  loadImage,
  drawRoundedRect,
  drawImageCover,
  drawPhotoFallbackPlaceholder
} from './canvas-utils.js?v=v9';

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
 * Resolve brewery/maker name and main drink name without requiring extra input fields.
 * Supports explicit state.breweryName (or makerName/distilleryName), slash/newline splits
 * (e.g. "旭酒造／獺祭"), or space-separated brewery prefixes (e.g. "西酒造 天使の誘惑").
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

  // Explicit delimiter: newline, slash, or pipe ("〇〇酒造／銘柄名" or "〇〇酒造 / 銘柄名")
  const delimMatch = rawDrink.match(/^([^\n/／|｜]+?)\s*[\n/／|｜]\s*(.+)$/);
  if (delimMatch) {
    const first = delimMatch[1].trim();
    const second = delimMatch[2].trim();
    if (first && second) {
      return { breweryName: first, drinkName: second };
    }
  }

  // Whitespace-separated brewery/distillery prefix ("〇〇酒造 銘柄名")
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

    // If spaces exist, try a balanced 2-line split at the cleanest space boundary first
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

    // Fallback: character-level wrapping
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

function drawWarmOrangeBackdrop(ctx, width, height) {
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#E48430');
  grad.addColorStop(0.45, '#CF671C');
  grad.addColorStop(1, '#AE4A11');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Warm ambient glow across lower card area for refined depth
  const glow = ctx.createRadialGradient(width / 2, height * 0.84, 60, width / 2, height * 0.84, width * 0.72);
  glow.addColorStop(0, 'rgba(255, 206, 140, 0.20)');
  glow.addColorStop(1, 'rgba(92, 32, 6, 0.16)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
}

function drawCornerOrnaments(ctx, x, y, w, h, color) {
  const arm = 16;
  const dotOffset = 6;
  const dotR = 2.2;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';

  const corners = [
    { cx: x, cy: y, sx: 1, sy: 1 },
    { cx: x + w, cy: y, sx: -1, sy: 1 },
    { cx: x, cy: y + h, sx: 1, sy: -1 },
    { cx: x + w, cy: y + h, sx: -1, sy: -1 }
  ];

  for (const { cx, cy, sx, sy } of corners) {
    // Delicate inner L-bracket accent
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * arm);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * arm, cy);
    ctx.stroke();

    // Small refined corner dot
    ctx.beginPath();
    ctx.arc(cx + sx * dotOffset, cy + sy * dotOffset, dotR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawOrnamentalDivider(ctx, centerX, y, lineHalfW, color) {
  ctx.save();
  const diamondR = 5.5;
  const gap = 16;

  // Left & right tapered hairlines
  const leftGrad = ctx.createLinearGradient(centerX - lineHalfW, y, centerX - gap, y);
  leftGrad.addColorStop(0, 'rgba(196, 138, 58, 0.18)');
  leftGrad.addColorStop(1, color);
  ctx.strokeStyle = leftGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(centerX - lineHalfW, y);
  ctx.lineTo(centerX - gap, y);
  ctx.stroke();

  const rightGrad = ctx.createLinearGradient(centerX + gap, y, centerX + lineHalfW, y);
  rightGrad.addColorStop(0, color);
  rightGrad.addColorStop(1, 'rgba(196, 138, 58, 0.18)');
  ctx.strokeStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(centerX + gap, y);
  ctx.lineTo(centerX + lineHalfW, y);
  ctx.stroke();

  // Center diamond (◆)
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
  await ensureCanvasFonts();

  canvas.width = TYPE_D_WIDTH;
  canvas.height = TYPE_D_HEIGHT;
  const ctx = canvas.getContext('2d');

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

  // 1. Measure label card typography first so photo window and card balance dynamically
  const borderW = 28;
  const innerW = TYPE_D_WIDTH - borderW * 2;
  const cardMarginX = borderW + 26; // 54
  const cardW = TYPE_D_WIDTH - cardMarginX * 2; // 972
  const innerFramePad = 18;
  const maxTextW = cardW - (innerFramePad + 46) * 2; // 844

  const { breweryName, drinkName } = resolveDrinkTitleParts(state);
  const shortNote = String(state.shortNote || '').trim();
  const categoryTag = getCategoryTag(state.drinkCategory);
  const storeSignature = String((settings && settings.storeNameEn) || 'Manhattan Street').trim() || 'Manhattan Street';

  ctx.save();

  // Measure Brewery Name (optional)
  let breweryFit = null;
  if (breweryName) {
    breweryFit = fitTrackedTextToBox(
      ctx,
      breweryName,
      maxTextW - 150, // keep room for flanking decorative lines
      1,
      26,
      19,
      `600 {size}px ${FONT_STACKS.mincho}`,
      0.08
    );
  }

  // Measure Drink Name (Hero: bold Shippori Mincho, generous tracking, 1-2 lines)
  const heroStartSize = (!breweryFit && !shortNote) ? 66 : 60;
  const nameFit = fitTrackedTextToBox(
    ctx,
    drinkName,
    maxTextW,
    2,
    heroStartSize,
    30,
    `700 {size}px ${FONT_STACKS.mincho}`,
    0.07
  );

  // Measure Short Note (optional)
  let noteFit = null;
  if (shortNote) {
    noteFit = fitTrackedTextToBox(
      ctx,
      shortNote,
      maxTextW - 36,
      2,
      28,
      20,
      `500 {size}px ${FONT_STACKS.mincho}`,
      0.05
    );
  }

  ctx.restore();

  // Compute vertical rhythm inside the cream menu card
  const breweryH = breweryFit ? breweryFit.fontSize * 1.2 : 0;
  const gapBreweryToName = breweryFit ? 20 : 0;
  const nameLineH = nameFit.fontSize * 1.28;
  const nameBlockH = nameFit.lines.length * nameLineH;
  const dividerBlockH = noteFit ? 44 : 0; // top gap + ◆ rule + bottom gap
  const noteLineH = noteFit ? noteFit.fontSize * 1.42 : 0;
  const noteBlockH = noteFit ? noteFit.lines.length * noteLineH : 0;

  const contentH = breweryH + gapBreweryToName + nameBlockH + dividerBlockH + noteBlockH;

  // Reserved bands inside card: top pill clearance (56px) and bottom signature clearance (52px)
  const cardTopSafe = 58;
  const cardBottomSafe = 52;
  const extraBreathing = noteFit ? 44 : (breweryFit ? 54 : 62);
  const minCardH = noteFit ? 316 : (breweryFit ? 280 : 254);
  const maxCardH = 420;
  const cardH = Math.min(maxCardH, Math.max(minCardH, cardTopSafe + cardBottomSafe + contentH + extraBreathing));

  const cardBottomMargin = borderW + 24; // 52
  const cardY = TYPE_D_HEIGHT - cardBottomMargin - cardH;
  const cardX = cardMarginX;
  const cardRadius = 24;

  // Photo window sits cleanly above the warm orange lower mat (leaving warm orange visible around card)
  const photoTopY = borderW;
  const photoBottomY = cardY - 18;
  const photoH = Math.max(760, photoBottomY - photoTopY);

  // 2. Warm orange outer background & lower card backing
  drawWarmOrangeBackdrop(ctx, TYPE_D_WIDTH, TYPE_D_HEIGHT);

  // 3. Bottle / glass photo clipped cleanly inside upper frame (no heavy filters)
  ctx.save();
  drawRoundedRect(ctx, borderW, photoTopY, innerW, photoH, 10);
  ctx.clip();
  if (photoItem && photoItem.dataUrl) {
    try {
      const img = await loadImage(photoItem.dataUrl);
      drawImageCover(
        ctx,
        img,
        borderW,
        photoTopY,
        innerW,
        photoH,
        photoItem.offsetX || 0,
        photoItem.offsetY || 0,
        photoItem.zoom || 1
      );
    } catch {
      drawPhotoFallbackPlaceholder(ctx, borderW, photoTopY, innerW, photoH, '写真を表示できませんでした');
    }
  } else {
    drawPhotoFallbackPlaceholder(ctx, borderW, photoTopY, innerW, photoH, '写真がえらばれていません');
  }
  ctx.restore();

  // Delicate warm-cream hairline border around the photo window
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 246, 232, 0.80)';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, borderW + 1, photoTopY + 1, innerW - 2, photoH - 2, 10);
  ctx.stroke();
  ctx.restore();

  // 4. Elevated Off-White / Pale Cream Menu Card with soft shadow on warm orange backdrop
  ctx.save();
  ctx.shadowColor = 'rgba(78, 28, 4, 0.30)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 10;

  const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
  cardGrad.addColorStop(0, '#FFFDF9');
  cardGrad.addColorStop(0.55, '#FDF7EC');
  cardGrad.addColorStop(1, '#F8ECDA');
  ctx.fillStyle = cardGrad;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRadius);
  ctx.fill();

  // Subtle card edge rim
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(184, 114, 48, 0.38)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRadius);
  ctx.stroke();

  // Double inner frame (orange-gold luxury menu border)
  const frame1X = cardX + 12;
  const frame1Y = cardY + 12;
  const frame1W = cardW - 24;
  const frame1H = cardH - 24;
  ctx.strokeStyle = 'rgba(198, 128, 48, 0.72)';
  ctx.lineWidth = 1.8;
  drawRoundedRect(ctx, frame1X, frame1Y, frame1W, frame1H, cardRadius - 8);
  ctx.stroke();

  const frame2X = cardX + 19;
  const frame2Y = cardY + 19;
  const frame2W = cardW - 38;
  const frame2H = cardH - 38;
  ctx.strokeStyle = 'rgba(198, 128, 48, 0.42)';
  ctx.lineWidth = 1.1;
  drawRoundedRect(ctx, frame2X, frame2Y, frame2W, frame2H, cardRadius - 12);
  ctx.stroke();

  // Four subtle corner accents inside the double frame
  drawCornerOrnaments(ctx, frame2X + 10, frame2Y + 10, frame2W - 20, frame2H - 20, 'rgba(192, 124, 46, 0.75)');
  ctx.restore();

  // 5. Category Pill Tag overlapping top boundary of the card (Serif uppercase on rich espresso-brown)
  ctx.save();
  const pillFontSize = 21;
  const pillTracking = 4.2;
  ctx.font = `700 ${pillFontSize}px ${FONT_STACKS.serif}`;
  const pillTextW = measureTrackedText(ctx, categoryTag, pillTracking);
  const pillPadX = 34;
  const pillW = Math.max(180, pillTextW + pillPadX * 2);
  const pillH = 46;
  const pillX = TYPE_D_WIDTH / 2 - pillW / 2;
  const pillY = cardY - pillH / 2 + 2;

  ctx.shadowColor = 'rgba(42, 18, 6, 0.32)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;

  const pillGrad = ctx.createLinearGradient(pillX, pillY, pillX, pillY + pillH);
  pillGrad.addColorStop(0, '#4B2816');
  pillGrad.addColorStop(1, '#2D170C');
  ctx.fillStyle = pillGrad;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#DFAC5E';
  ctx.lineWidth = 1.8;
  drawRoundedRect(ctx, pillX + 1, pillY + 1, pillW - 2, pillH - 2, (pillH - 2) / 2);
  ctx.stroke();

  ctx.fillStyle = '#FFF8EC';
  ctx.textBaseline = 'middle';
  drawTrackedCenteredText(ctx, categoryTag, TYPE_D_WIDTH / 2, pillY + pillH / 2 + 1, pillTracking);
  ctx.restore();

  // 6. Vertically Centered Content Block (Brewery -> Drink Name -> Divider -> Short Note)
  const availTop = cardY + cardTopSafe;
  const availBottom = cardY + cardH - cardBottomSafe;
  let cursorY = availTop + Math.max(0, (availBottom - availTop - contentH) / 2);

  ctx.save();
  ctx.textBaseline = 'top';

  // 6a. Brewery Name with symmetrical decorative horizontal lines: ── 〇〇酒造 ──
  if (breweryFit) {
    const bText = breweryFit.lines[0] || breweryName;
    ctx.font = `600 ${breweryFit.fontSize}px ${FONT_STACKS.mincho}`;
    ctx.fillStyle = '#6B4934';
    const textW = drawTrackedCenteredText(ctx, bText, TYPE_D_WIDTH / 2, cursorY, breweryFit.tracking);

    const lineY = cursorY + breweryFit.fontSize * 0.56;
    const lineGap = 18;
    const lineLen = Math.min(64, Math.max(28, (maxTextW - textW) / 2 - lineGap - 8));
    if (lineLen >= 18) {
      ctx.strokeStyle = 'rgba(186, 124, 56, 0.78)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(TYPE_D_WIDTH / 2 - textW / 2 - lineGap - lineLen, lineY);
      ctx.lineTo(TYPE_D_WIDTH / 2 - textW / 2 - lineGap, lineY);
      ctx.moveTo(TYPE_D_WIDTH / 2 + textW / 2 + lineGap, lineY);
      ctx.lineTo(TYPE_D_WIDTH / 2 + textW / 2 + lineGap + lineLen, lineY);
      ctx.stroke();
    }
    cursorY += breweryH + gapBreweryToName;
  }

  // 6b. Drink Name (Hero: bold Mincho, generous tracking, deep espresso ink)
  ctx.font = `700 ${nameFit.fontSize}px ${FONT_STACKS.mincho}`;
  ctx.fillStyle = '#231710';
  for (const ln of nameFit.lines) {
    drawTrackedCenteredText(ctx, ln, TYPE_D_WIDTH / 2, cursorY, nameFit.tracking);
    cursorY += nameLineH;
  }

  // 6c. Ornamental Diamond Divider + Short Note
  if (noteFit) {
    const dividerY = cursorY + dividerBlockH / 2 - 2;
    drawOrnamentalDivider(ctx, TYPE_D_WIDTH / 2, dividerY, 175, '#C48436');
    cursorY += dividerBlockH;

    ctx.font = `500 ${noteFit.fontSize}px ${FONT_STACKS.mincho}`;
    ctx.fillStyle = '#6E3E1E';
    for (const ln of noteFit.lines) {
      drawTrackedCenteredText(ctx, ln, TYPE_D_WIDTH / 2, cursorY, noteFit.tracking);
      cursorY += noteLineH;
    }
  }
  ctx.restore();

  // 7. Subtle Store Signature nestled cleanly at bottom center of the card
  ctx.save();
  const sigFontSize = 18;
  const sigTracking = 3.2;
  ctx.font = `600 ${sigFontSize}px ${FONT_STACKS.serif}`;
  const sigW = measureTrackedText(ctx, storeSignature, sigTracking);
  const sigCenterY = frame1Y + frame1H - 1;
  const sigClearW = sigW + 34;

  // Mask a clean notch on the bottom inner double frame behind the signature
  ctx.fillStyle = '#F9EFDF';
  ctx.fillRect(TYPE_D_WIDTH / 2 - sigClearW / 2, frame2Y + frame2H - 8, sigClearW, 18);

  ctx.fillStyle = '#8F623B';
  ctx.textBaseline = 'middle';
  drawTrackedCenteredText(ctx, storeSignature, TYPE_D_WIDTH / 2, sigCenterY - 2, sigTracking);
  ctx.restore();
}

export function buildDrinkFilename(dateKey) {
  const datePart = dateKey || 'drink';
  return `${datePart}_drink.jpg`;
}
