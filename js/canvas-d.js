// Type D: Drink Introduction Photo Canvas Renderer (1080 x 1350 JPEG)

import {
  FONT_STACKS,
  ensureCanvasFonts,
  loadImage,
  drawRoundedRect,
  drawImageCover,
  drawPhotoFallbackPlaceholder,
  fitTextToBox
} from './canvas-utils.js?v=v7';

export const TYPE_D_WIDTH = 1080;
export const TYPE_D_HEIGHT = 1350;

export async function renderDrinkPhotoCanvas(canvas, photoItem, state, showOverlay = true) {
  await ensureCanvasFonts();

  canvas.width = TYPE_D_WIDTH;
  canvas.height = TYPE_D_HEIGHT;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#241B14';
  ctx.fillRect(0, 0, TYPE_D_WIDTH, TYPE_D_HEIGHT);

  const borderW = showOverlay ? 26 : 0;
  const innerW = TYPE_D_WIDTH - borderW * 2;
  const innerH = TYPE_D_HEIGHT - borderW * 2;

  // 1. Warm orange outer frame (reproduces past post style)
  if (showOverlay) {
    const frameGrad = ctx.createLinearGradient(0, 0, TYPE_D_WIDTH, TYPE_D_HEIGHT);
    frameGrad.addColorStop(0, '#E8832A');
    frameGrad.addColorStop(0.5, '#D96B1B');
    frameGrad.addColorStop(1, '#C55614');
    ctx.fillStyle = frameGrad;
    ctx.fillRect(0, 0, TYPE_D_WIDTH, TYPE_D_HEIGHT);
  }

  // 2. Photo clipped inside frame (no heavy color filters so bottle labels stay readable)
  if (photoItem && photoItem.dataUrl) {
    try {
      const img = await loadImage(photoItem.dataUrl);
      drawImageCover(
        ctx,
        img,
        borderW,
        borderW,
        innerW,
        innerH,
        photoItem.offsetX || 0,
        photoItem.offsetY || 0,
        photoItem.zoom || 1
      );
    } catch {
      drawPhotoFallbackPlaceholder(ctx, borderW, borderW, innerW, innerH, '写真を表示できませんでした');
    }
  } else {
    drawPhotoFallbackPlaceholder(ctx, borderW, borderW, innerW, innerH, '写真がえらばれていません');
  }

  if (!showOverlay) {
    return;
  }

  // Subtle cream inner hairline inside orange border
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 248, 236, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(borderW + 1.5, borderW + 1.5, innerW - 3, innerH - 3);
  ctx.restore();

  // 3. Bottom cream/white rounded panel with bold black Gothic drink name & short note
  const drinkName = (state.drinkName || '').trim() || 'おすすめの一杯';
  const shortNote = (state.shortNote || '').trim();

  const panelMarginX = borderW + 30;
  const panelW = TYPE_D_WIDTH - panelMarginX * 2;
  const maxTextW = panelW - 64;

  ctx.save();
  const nameFit = fitTextToBox(
    ctx,
    drinkName,
    maxTextW,
    2,
    54,
    28,
    `700 {size}px ${FONT_STACKS.gothic}`
  );

  let noteFit = null;
  if (shortNote) {
    noteFit = fitTextToBox(
      ctx,
      shortNote,
      maxTextW,
      1,
      30,
      19,
      `700 {size}px ${FONT_STACKS.gothic}`
    );
  }

  const nameLineH = nameFit.fontSize * 1.24;
  const nameBlockH = nameFit.lines.length * nameLineH;
  const gapY = noteFit ? 14 : 0;
  const noteBlockH = noteFit ? noteFit.fontSize * 1.25 : 0;
  const padY = 26;
  const panelH = Math.max(122, padY * 2 + nameBlockH + gapY + noteBlockH);
  const panelX = panelMarginX;
  const panelY = TYPE_D_HEIGHT - borderW - 32 - panelH;

  ctx.shadowColor = 'rgba(28, 16, 8, 0.32)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 6;

  const panelGrad = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelH);
  panelGrad.addColorStop(0, 'rgba(255, 253, 249, 0.97)');
  panelGrad.addColorStop(1, 'rgba(252, 244, 232, 0.97)');
  ctx.fillStyle = panelGrad;
  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 22);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(217, 107, 27, 0.45)';
  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 22);
  ctx.stroke();

  // Draw Drink Name (bold black)
  ctx.fillStyle = '#1C1714';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${nameFit.fontSize}px ${FONT_STACKS.gothic}`;

  let cursorY = panelY + padY;
  for (const ln of nameFit.lines) {
    ctx.fillText(ln, TYPE_D_WIDTH / 2, cursorY, maxTextW);
    cursorY += nameLineH;
  }

  // Draw Short Note (bold dark warm brown/charcoal)
  if (noteFit) {
    cursorY += gapY;
    ctx.fillStyle = '#7C3210';
    ctx.font = `700 ${noteFit.fontSize}px ${FONT_STACKS.gothic}`;
    ctx.fillText(noteFit.lines[0] || shortNote, TYPE_D_WIDTH / 2, cursorY, maxTextW);
  }

  ctx.restore();
}

export function buildDrinkFilename(dateKey) {
  const datePart = dateKey || 'drink';
  return `${datePart}_drink.jpg`;
}
