// Type B: Event Report Photo Canvas Renderer (1080 x 1350 JPEG)

import { formatDotDateJP } from './holidays.js?v=v13';
import {
  FONT_STACKS,
  getSafeCanvasContext,
  ensureCanvasFonts,
  loadImage,
  drawRoundedRect,
  drawImageCover,
  drawPhotoFallbackPlaceholder
} from './canvas-utils.js?v=v13';

export const TYPE_B_WIDTH = 1080;
export const TYPE_B_HEIGHT = 1350;

export async function renderEventPhotoCanvas(canvas, photoItem, state, showLabel = true) {
  if (!canvas) return;
  await ensureCanvasFonts();

  const ctx = getSafeCanvasContext(canvas, TYPE_B_WIDTH, TYPE_B_HEIGHT);
  if (!ctx) return;

  ctx.fillStyle = '#1C1917';
  ctx.fillRect(0, 0, TYPE_B_WIDTH, TYPE_B_HEIGHT);

  if (photoItem && photoItem.dataUrl) {
    try {
      const img = await loadImage(photoItem.dataUrl);
      drawImageCover(
        ctx,
        img,
        0,
        0,
        TYPE_B_WIDTH,
        TYPE_B_HEIGHT,
        photoItem.offsetX || 0,
        photoItem.offsetY || 0,
        photoItem.zoom || 1
      );
    } catch {
      drawPhotoFallbackPlaceholder(ctx, 0, 0, TYPE_B_WIDTH, TYPE_B_HEIGHT, '写真を表示できませんでした');
    }
  } else {
    drawPhotoFallbackPlaceholder(ctx, 0, 0, TYPE_B_WIDTH, TYPE_B_HEIGHT, '写真がえらばれていません');
  }

  if (!showLabel) {
    return;
  }

  const dateLine = formatDotDateJP(state.eventDate) || '2026.01.01（木）';
  const eventLine = (state.eventName || 'イベント').trim() || 'イベント';

  ctx.save();
  // Measure Line 1 (date)
  const dateFontSize = 32;
  ctx.font = `700 ${dateFontSize}px ${FONT_STACKS.gothic}`;
  const dateW = ctx.measureText(dateLine).width;

  // Auto-fit Line 2 (event name) up to max inner width
  const maxInnerW = 540;
  let eventFontSize = 44;
  let eventW = 0;
  while (eventFontSize >= 26) {
    ctx.font = `700 ${eventFontSize}px ${FONT_STACKS.gothic}`;
    eventW = ctx.measureText(eventLine).width;
    if (eventW <= maxInnerW) break;
    eventFontSize -= 2;
  }

  const padX = 36;
  const padY = 24;
  const lineGap = 12;
  const boxW = Math.min(TYPE_B_WIDTH - 80, Math.max(dateW, eventW) + padX * 2);
  const boxH = padY * 2 + dateFontSize + lineGap + eventFontSize;

  const margin = 40;
  const isLeft = state.labelPosition === 'top-left';
  const boxX = isLeft ? margin : TYPE_B_WIDTH - margin - boxW;
  const boxY = margin;

  // Black rounded rectangle label
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = 'rgba(18, 16, 15, 0.85)';
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 20);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const centerX = boxX + boxW / 2;
  ctx.font = `700 ${dateFontSize}px ${FONT_STACKS.gothic}`;
  ctx.fillText(dateLine, centerX, boxY + padY, boxW - padX);

  ctx.font = `700 ${eventFontSize}px ${FONT_STACKS.gothic}`;
  ctx.fillText(eventLine, centerX, boxY + padY + dateFontSize + lineGap, boxW - padX);
  ctx.restore();
}

/**
 * Generate clean ASCII-safe filename for Type B photo
 */
export function buildEventFilename(eventDate, eventName, index = 0, total = 1) {
  const datePart = eventDate || 'event';
  const name = (eventName || '').trim();
  let slug = 'event';
  if (name.includes('ワイン')) slug = 'wine-party';
  else if (name.includes('日本酒')) slug = 'sake-party';
  else if (name.includes('ほろ酔い')) slug = 'horoyoi-party';
  else if (/^[a-zA-Z0-9_-]+$/.test(name)) slug = name.toLowerCase();

  const suffix = total > 1 ? `_${index + 1}` : '';
  return `${datePart}_${slug}${suffix}.jpg`;
}
