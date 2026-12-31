// Type C: Notice / Temporary Closure Canvas Renderer (1080 x 1350 PNG)

import { formatDateRangeJP, formatSlashDateJP } from './holidays.js';
import { ensureCanvasFonts, loadImage, drawRoundedRect, wrapTextLines, fitTextToBox } from './canvas-utils.js';

export const TYPE_C_WIDTH = 1080;
export const TYPE_C_HEIGHT = 1350;

function drawBeigePaperTexture(ctx, width, height) {
  // Base warm beige
  const grad = ctx.createRadialGradient(width / 2, height / 2, 120, width / 2, height / 2, width * 0.85);
  grad.addColorStop(0, '#F5EFE4');
  grad.addColorStop(1, '#E6D8C3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle deterministic paper grain fibers
  let s = 13579;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  ctx.save();
  for (let i = 0; i < 1600; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const len = 2 + rand() * 8;
    const angle = rand() * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0
      ? 'rgba(145, 118, 86, 0.055)'
      : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlaceholderWoman(ctx, rightX, bottomY) {
  ctx.save();
  // Soft rounded badge card in bottom-right indicating illustration slot
  const boxW = 280;
  const boxH = 420;
  const bx = rightX - boxW;
  const by = bottomY - boxH;

  ctx.fillStyle = 'rgba(245, 238, 226, 0.92)';
  ctx.strokeStyle = '#C9B79C';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  drawRoundedRect(ctx, bx, by, boxW, boxH, 24);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  // Minimalist elegant silhouette (red hair + black dress hint)
  const cx = bx + boxW / 2;
  const headY = by + 95;

  // Red hair back
  ctx.fillStyle = '#B83A2D';
  ctx.beginPath();
  ctx.ellipse(cx, headY + 14, 46, 56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Face
  ctx.fillStyle = '#F7DFC9';
  ctx.beginPath();
  ctx.arc(cx, headY + 10, 28, 0, Math.PI * 2);
  ctx.fill();

  // Black dress silhouette
  ctx.fillStyle = '#24201E';
  ctx.beginPath();
  ctx.moveTo(cx - 26, headY + 46);
  ctx.lineTo(cx + 26, headY + 46);
  ctx.lineTo(cx + 56, by + 315);
  ctx.lineTo(cx - 56, by + 315);
  ctx.closePath();
  ctx.fill();

  // Label
  ctx.fillStyle = '#6E5A47';
  ctx.font = '700 20px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('イラスト未登録', cx, by + 356);
  ctx.font = '500 17px "Noto Sans JP", sans-serif';
  ctx.fillText('（設定画面から登録可）', cx, by + 386);
  ctx.restore();
}

export async function renderNoticeCanvas(canvas, state, settings, womanIllustrationDataUrl) {
  await ensureCanvasFonts();

  canvas.width = TYPE_C_WIDTH;
  canvas.height = TYPE_C_HEIGHT;
  const ctx = canvas.getContext('2d');

  // 1. Beige paper background
  drawBeigePaperTexture(ctx, TYPE_C_WIDTH, TYPE_C_HEIGHT);

  // 2. Center white rounded card
  const cardX = 86;
  const cardY = 104;
  const cardW = TYPE_C_WIDTH - cardX * 2; // 908
  const cardH = TYPE_C_HEIGHT - 208; // 1142

  ctx.save();
  ctx.shadowColor = 'rgba(72, 54, 34, 0.14)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  ctx.fill();

  // Subtle warm inner border
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(205, 186, 158, 0.55)';
  drawRoundedRect(ctx, cardX + 18, cardY + 18, cardW - 36, cardH - 36, 24);
  ctx.stroke();
  ctx.restore();

  // 3. Card top: horizontal lines on both sides of "INFORMATION"
  ctx.save();
  const infoY = cardY + 112;
  const infoText = 'INFORMATION';
  ctx.font = '600 30px "Playfair Display", Georgia, serif';
  ctx.fillStyle = '#4A3B31';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Draw spaced letters manually for refined editorial feel
  const chars = Array.from(infoText);
  const tracking = 7;
  const totalInfoW = chars.reduce((acc, ch) => acc + ctx.measureText(ch).width, 0) + tracking * (chars.length - 1);
  let cursorX = TYPE_C_WIDTH / 2 - totalInfoW / 2;
  for (const ch of chars) {
    const w = ctx.measureText(ch).width;
    ctx.fillText(ch, cursorX + w / 2, infoY);
    cursorX += w + tracking;
  }

  const lineEdgeGap = 28;
  const lineOuterMargin = 72;
  const leftLineEnd = TYPE_C_WIDTH / 2 - totalInfoW / 2 - lineEdgeGap;
  const rightLineStart = TYPE_C_WIDTH / 2 + totalInfoW / 2 + lineEdgeGap;
  ctx.strokeStyle = '#8C745D';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + lineOuterMargin, infoY);
  ctx.lineTo(leftLineEnd, infoY);
  ctx.moveTo(rightLineStart, infoY);
  ctx.lineTo(cardX + cardW - lineOuterMargin, infoY);
  ctx.stroke();
  ctx.restore();

  // 4. Center-aligned Mincho notice content (measure first for vertical balance)
  const contentMaxW = cardW - 140;
  const contentTopLimit = infoY + 84;
  const contentBottomLimit = cardY + cardH - 190;
  const maxContentH = contentBottomLimit - contentTopLimit;

  const title = (state.title || 'お知らせ').trim();
  const titleFit = fitTextToBox(
    ctx,
    title,
    contentMaxW,
    2,
    48,
    30,
    '700 {size}px "Shippori Mincho", "Noto Serif JP", serif'
  );
  const titleBlockH = titleFit.lines.length * titleFit.fontSize * 1.4 + 34;

  const dateRange = formatDateRangeJP(state.startDate, state.endDate, 'slash');
  let dateFontSize = 42;
  if (dateRange) {
    ctx.font = `700 ${dateFontSize}px "Shippori Mincho", "Noto Serif JP", serif`;
    while (ctx.measureText(dateRange).width > contentMaxW - 40 && dateFontSize > 26) {
      dateFontSize -= 2;
      ctx.font = `700 ${dateFontSize}px "Shippori Mincho", "Noto Serif JP", serif`;
    }
  }
  const dateBlockH = dateRange ? dateFontSize * 1.55 : 0;
  const resumeBlockH = state.resumeDate ? 62 : 0;

  const bodyText = (state.body || '').trim();
  let chosenBodySize = 32;
  let chosenBodyLines = [];
  if (bodyText) {
    const bodyMaxW = contentMaxW - 40;
    const availBodyH = Math.max(120, maxContentH - titleBlockH - dateBlockH - resumeBlockH - 32);
    for (let sz = 32; sz >= 22; sz -= 2) {
      ctx.font = `500 ${sz}px "Shippori Mincho", "Noto Serif JP", serif`;
      const lines = wrapTextLines(ctx, bodyText, bodyMaxW);
      if (lines.length * sz * 1.75 <= availBodyH) {
        chosenBodySize = sz;
        chosenBodyLines = lines;
        break;
      }
      chosenBodySize = sz;
      chosenBodyLines = lines;
    }
  }
  const bodyBlockH = chosenBodyLines.length > 0 ? 28 + chosenBodyLines.length * chosenBodySize * 1.75 : 0;
  const totalContentH = titleBlockH + dateBlockH + resumeBlockH + bodyBlockH;

  let currentY = contentTopLimit + Math.max(0, (maxContentH - totalContentH) * 0.42);

  // Draw Title
  ctx.save();
  ctx.font = `700 ${titleFit.fontSize}px "Shippori Mincho", "Noto Serif JP", serif`;
  ctx.fillStyle = '#2B211B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const ln of titleFit.lines) {
    ctx.fillText(ln, TYPE_C_WIDTH / 2, currentY);
    currentY += titleFit.fontSize * 1.4;
  }
  currentY += 34;
  ctx.restore();

  // Important Date Highlight (bold + beige marker)
  if (dateRange) {
    ctx.save();
    ctx.font = `700 ${dateFontSize}px "Shippori Mincho", "Noto Serif JP", serif`;
    const textW = ctx.measureText(dateRange).width;
    const markerW = textW + 44;
    const markerH = dateFontSize * 0.78;
    const markerX = TYPE_C_WIDTH / 2 - markerW / 2;
    const markerY = currentY + dateFontSize * 0.28;

    ctx.fillStyle = '#EFE1C6';
    drawRoundedRect(ctx, markerX, markerY, markerW, markerH, 10);
    ctx.fill();

    ctx.fillStyle = '#241B15';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(dateRange, TYPE_C_WIDTH / 2, currentY);
    currentY += dateFontSize * 1.55;
    ctx.restore();
  }

  // Optional resume date
  if (state.resumeDate) {
    const resumeLine = `営業再開：${formatSlashDateJP(state.resumeDate)}〜`;
    ctx.save();
    ctx.font = '700 30px "Shippori Mincho", "Noto Serif JP", serif';
    const rw = ctx.measureText(resumeLine).width;
    const rmW = rw + 32;
    const rmH = 24;
    ctx.fillStyle = '#F3E9D6';
    drawRoundedRect(ctx, TYPE_C_WIDTH / 2 - rmW / 2, currentY + 10, rmW, rmH, 8);
    ctx.fill();

    ctx.fillStyle = '#382B22';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(resumeLine, TYPE_C_WIDTH / 2, currentY);
    currentY += 62;
    ctx.restore();
  }

  if (chosenBodyLines.length > 0) {
    currentY += 28;
    ctx.save();
    ctx.font = `500 ${chosenBodySize}px "Shippori Mincho", "Noto Serif JP", serif`;
    ctx.fillStyle = '#332822';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const lineH = chosenBodySize * 1.75;
    for (const ln of chosenBodyLines) {
      if (currentY + lineH > contentBottomLimit + 20) break;
      ctx.fillText(ln, TYPE_C_WIDTH / 2, currentY);
      currentY += lineH;
    }
    ctx.restore();
  }

  // 5. Card bottom center: Serif "Manhattan Street"
  ctx.save();
  ctx.font = '600 42px "Playfair Display", Georgia, serif';
  ctx.fillStyle = '#2F2520';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(settings.storeNameEn || 'Manhattan Street', TYPE_C_WIDTH / 2, cardY + cardH - 54);

  // Subtle hours & phone caption right under store name? Keep very clean
  if (settings.hours) {
    ctx.font = '500 21px "Shippori Mincho", "Noto Serif JP", serif';
    ctx.fillStyle = '#756254';
    ctx.fillText(`営業時間 ${settings.hours}`, TYPE_C_WIDTH / 2, cardY + cardH - 24);
  }
  ctx.restore();

  // 6. Bottom-right: Full-body illustration of red-haired black-dress woman (or placeholder)
  const anchorRight = TYPE_C_WIDTH - 24;
  const anchorBottom = TYPE_C_HEIGHT - 20;

  if (womanIllustrationDataUrl) {
    try {
      const illImg = await loadImage(womanIllustrationDataUrl);
      const iw = illImg.naturalWidth || illImg.width;
      const ih = illImg.naturalHeight || illImg.height;
      if (iw && ih) {
        const targetH = 540;
        const scale = targetH / ih;
        const drawW = Math.min(390, iw * scale);
        const drawH = drawW * (ih / iw);
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.14)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 6;
        ctx.drawImage(illImg, anchorRight - drawW, anchorBottom - drawH, drawW, drawH);
        ctx.restore();
      }
    } catch {
      drawPlaceholderWoman(ctx, anchorRight, anchorBottom);
    }
  } else {
    drawPlaceholderWoman(ctx, anchorRight, anchorBottom);
  }
}
