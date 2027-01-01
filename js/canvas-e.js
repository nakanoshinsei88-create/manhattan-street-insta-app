// Type E: Jazz & Music Introduction Photo Canvas Renderer (1080 x 1350 JPEG)

import {
  FONT_STACKS,
  getSafeCanvasContext,
  ensureCanvasFonts,
  loadImage,
  drawImageCover,
  drawPhotoFallbackPlaceholder,
  fitTextToBox
} from './canvas-utils.js?v=v16';

export const TYPE_E_WIDTH = 1080;
export const TYPE_E_HEIGHT = 1350;

export async function renderMusicPhotoCanvas(canvas, photoItem, state, showOverlay = true) {
  if (!canvas) return;
  await ensureCanvasFonts();

  const ctx = getSafeCanvasContext(canvas, TYPE_E_WIDTH, TYPE_E_HEIGHT);
  if (!ctx) return;

  ctx.fillStyle = '#141416';
  ctx.fillRect(0, 0, TYPE_E_WIDTH, TYPE_E_HEIGHT);

  // 1. Photo cover fit with drag pan & zoom
  if (photoItem && photoItem.dataUrl) {
    try {
      const img = await loadImage(photoItem.dataUrl);
      drawImageCover(
        ctx,
        img,
        0,
        0,
        TYPE_E_WIDTH,
        TYPE_E_HEIGHT,
        photoItem.offsetX || 0,
        photoItem.offsetY || 0,
        photoItem.zoom || 1
      );
    } catch {
      drawPhotoFallbackPlaceholder(ctx, 0, 0, TYPE_E_WIDTH, TYPE_E_HEIGHT, '写真を表示できませんでした');
    }
  } else {
    drawPhotoFallbackPlaceholder(ctx, 0, 0, TYPE_E_WIDTH, TYPE_E_HEIGHT, '写真がえらばれていません');
  }

  if (!showOverlay) {
    return;
  }

  // 2. Bottom semi-transparent dark charcoal band (refined jazz bar aesthetic)
  const headingLabel = state.headingLabel === 'BGM SELECTION' ? 'BGM SELECTION' : "TONIGHT'S JAZZ";
  const trackTitle = (state.trackTitle || '').trim() || '曲名 / アルバム名';
  const artistName = (state.artistName || '').trim();

  const padX = 56;
  const maxTextW = TYPE_E_WIDTH - padX * 2;

  ctx.save();
  const titleFit = fitTextToBox(
    ctx,
    trackTitle,
    maxTextW,
    2,
    46,
    26,
    `700 {size}px ${FONT_STACKS.mincho}`
  );

  let artistFit = null;
  if (artistName) {
    artistFit = fitTextToBox(
      ctx,
      artistName,
      maxTextW,
      1,
      30,
      20,
      `600 {size}px ${FONT_STACKS.serif}`
    );
  }

  const eyebrowH = 26;
  const gap1 = 16;
  const titleLineH = titleFit.fontSize * 1.28;
  const titleBlockH = titleFit.lines.length * titleLineH;
  const gap2 = artistFit ? 14 : 0;
  const artistBlockH = artistFit ? artistFit.fontSize * 1.25 : 0;
  const padTop = 38;
  const padBottom = 42;
  const bandH = padTop + eyebrowH + gap1 + titleBlockH + gap2 + artistBlockH + padBottom;
  const bandY = TYPE_E_HEIGHT - bandH;

  // Soft transition gradient above the band
  const fadeH = 110;
  const fadeGrad = ctx.createLinearGradient(0, bandY - fadeH, 0, bandY);
  fadeGrad.addColorStop(0, 'rgba(14, 14, 17, 0)');
  fadeGrad.addColorStop(1, 'rgba(14, 14, 17, 0.72)');
  ctx.fillStyle = fadeGrad;
  ctx.fillRect(0, bandY - fadeH, TYPE_E_WIDTH, fadeH);

  // Dark charcoal band
  const bandGrad = ctx.createLinearGradient(0, bandY, 0, TYPE_E_HEIGHT);
  bandGrad.addColorStop(0, 'rgba(14, 14, 17, 0.82)');
  bandGrad.addColorStop(1, 'rgba(10, 10, 13, 0.90)');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, bandY, TYPE_E_WIDTH, bandH);

  // Subtle gold hairline at top of band
  ctx.strokeStyle = 'rgba(229, 197, 123, 0.52)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, bandY + 1);
  ctx.lineTo(TYPE_E_WIDTH - padX, bandY + 1);
  ctx.stroke();

  // Eyebrow label (serif gold, letter-spaced)
  let cursorY = bandY + padTop;
  ctx.font = `700 22px ${FONT_STACKS.serif}`;
  ctx.fillStyle = '#E5C57B';
  ctx.textBaseline = 'top';
  drawSpacedCenteredText(ctx, headingLabel, TYPE_E_WIDTH / 2, cursorY, 5);
  cursorY += eyebrowH + gap1;

  // Track / Album title (elegant crisp white)
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${titleFit.fontSize}px ${FONT_STACKS.mincho}`;
  for (const ln of titleFit.lines) {
    ctx.fillText(ln, TYPE_E_WIDTH / 2, cursorY, maxTextW);
    cursorY += titleLineH;
  }

  // Artist name (sub, warm ivory)
  if (artistFit) {
    cursorY += gap2;
    ctx.fillStyle = 'rgba(248, 242, 230, 0.92)';
    ctx.font = `600 ${artistFit.fontSize}px ${FONT_STACKS.serif}`;
    ctx.fillText(artistFit.lines[0] || artistName, TYPE_E_WIDTH / 2, cursorY, maxTextW);
  }

  ctx.restore();
}

function drawSpacedCenteredText(ctx, text, centerX, y, tracking) {
  const chars = Array.from(text);
  const totalW = chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) + tracking * Math.max(0, chars.length - 1);
  let cursorX = centerX - totalW / 2;
  ctx.textAlign = 'center';
  for (const ch of chars) {
    const w = ctx.measureText(ch).width;
    ctx.fillText(ch, cursorX + w / 2, y);
    cursorX += w + tracking;
  }
}

export function buildMusicFilename(dateKey) {
  const datePart = dateKey || 'jazz';
  return `${datePart}_jazz.jpg`;
}
