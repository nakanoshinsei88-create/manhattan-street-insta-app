// Type A: Monthly Business Calendar Canvas Renderer (1080 x 1350 PNG)

import { ENGLISH_MONTHS, getJapaneseHolidaysForYear, getDefaultClosedInfo, toDateKey } from './holidays.js?v=v17';
import { SEASONAL_META, drawSeasonalBackground } from './backgrounds.js?v=v17';
import {
  FONT_STACKS,
  getSafeCanvasContext,
  ensureCanvasFonts,
  loadImage,
  hasImageTransparency,
  drawRoundedRect,
  drawImageCover,
  fitTextToBox
} from './canvas-utils.js?v=v17';
import { loadWomanIllustration } from './store.js?v=v17';

export const TYPE_A_WIDTH = 1080;
export const TYPE_A_HEIGHT = 1350;

export async function renderCalendarCanvas(canvas, state, settings, womanIllustrationDataUrl) {
  if (!canvas) return;
  const shouldShowCharacter = state.showWomanIllustration !== false;
  const resolvedCharacterSrc = womanIllustrationDataUrl !== undefined
    ? womanIllustrationDataUrl
    : (state.womanIllustration !== undefined ? state.womanIllustration : loadWomanIllustration());
  const characterSrc = shouldShowCharacter && resolvedCharacterSrc ? String(resolvedCharacterSrc) : '';

  // Wait for fonts and all async images (custom background + character) before painting
  const [, bgImg, characterImg] = await Promise.all([
    ensureCanvasFonts(),
    state.bgMode === 'custom' && state.customBgDataUrl
      ? loadImage(state.customBgDataUrl).catch(() => null)
      : Promise.resolve(null),
    characterSrc
      ? loadImage(characterSrc).catch(() => null)
      : Promise.resolve(null)
  ]);

  const ctx = getSafeCanvasContext(canvas, TYPE_A_WIDTH, TYPE_A_HEIGHT);
  if (!ctx) return;

  const year = Number(state.year) || new Date().getFullYear();
  const month = Number(state.month) || 1;
  const presetMonth = Number(state.presetMonth) || month;
  const meta = SEASONAL_META[presetMonth] || SEASONAL_META[1];

  // 1. Background (custom photo or seasonal preset)
  ctx.clearRect(0, 0, TYPE_A_WIDTH, TYPE_A_HEIGHT);
  if (bgImg) {
    drawImageCover(ctx, bgImg, 0, 0, TYPE_A_WIDTH, TYPE_A_HEIGHT, 0, 0, 1);
  } else {
    drawSeasonalBackground(ctx, TYPE_A_WIDTH, TYPE_A_HEIGHT, presetMonth);
  }

  // Fixed subtle scrim overlay for readability (stronger at top for logo contrast)
  const topScrim = ctx.createLinearGradient(0, 0, 0, 360);
  topScrim.addColorStop(0, 'rgba(12, 10, 12, 0.42)');
  topScrim.addColorStop(1, 'rgba(12, 10, 12, 0.14)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, TYPE_A_WIDTH, TYPE_A_HEIGHT);

  // 2. Top-right business hours pill
  if (state.showHoursPill !== false && settings.hours) {
    const pillText = `営業時間 ${settings.hours}`;
    ctx.save();
    ctx.font = `700 24px ${FONT_STACKS.gothic}`;
    const textW = ctx.measureText(pillText).width;
    const pillW = Math.min(400, Math.max(240, textW + 48));
    const pillH = 52;
    const pillX = TYPE_A_WIDTH - 44 - pillW;
    const pillY = 30;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 26);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#2B211E';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, pillX + pillW / 2, pillY + pillH / 2 + 1);
    ctx.restore();
  }

  // 3. Top store logo in cursive (white or yellow)
  ctx.save();
  const logoColor = state.logoColor === 'yellow' ? '#FFE47A' : '#FFFFFF';
  ctx.font = `700 72px ${FONT_STACKS.script}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = logoColor;
  ctx.fillText(settings.storeNameEn || 'Manhattan Street', TYPE_A_WIDTH / 2, 122, TYPE_A_WIDTH - 88);
  ctx.restore();

  // 4. Below logo: Huge Month Number + Serif English Month + Year
  ctx.save();
  const engMonth = ENGLISH_MONTHS[month - 1] || '';
  const monthStr = String(month);
  const yearStr = String(year);

  ctx.font = `700 132px ${FONT_STACKS.serif}`;
  const numW = ctx.measureText(monthStr).width;

  ctx.font = `700 54px ${FONT_STACKS.serif}`;
  const engW = ctx.measureText(engMonth).width;

  const gap = 24;
  const totalHeaderW = numW + gap + engW;
  const startHeaderX = (TYPE_A_WIDTH - totalHeaderW) / 2;
  const centerY = 232;

  // Huge month number: white fill with bold red/seasonal outline
  ctx.font = `700 132px ${FONT_STACKS.serif}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.lineWidth = 14;
  ctx.strokeStyle = meta.accentColor || '#C82829';
  ctx.strokeText(monthStr, startHeaderX, centerY);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(monthStr, startHeaderX, centerY);

  // English month + Year beside the big month number
  const textX = startHeaderX + numW + gap;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 52px ${FONT_STACKS.serif}`;
  ctx.fillText(engMonth, textX, centerY - 14);

  ctx.font = `600 32px ${FONT_STACKS.serif}`;
  ctx.fillStyle = 'rgba(255, 250, 240, 0.94)';
  ctx.fillText(yearStr, textX + 2, centerY + 34);
  ctx.restore();

  // 5. Calendar Table (Sunday start)
  const marginX = 44;
  const tableW = TYPE_A_WIDTH - marginX * 2; // 992
  const colGap = 10;
  const rowGap = 10;
  const cellW = (tableW - colGap * 6) / 7;

  // Weekday headers
  const headerY = 318;
  const headerH = 54;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
  ctx.shadowBlur = 10;
  drawRoundedRect(ctx, marginX, headerY, tableW, headerH, 16);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.font = `700 30px ${FONT_STACKS.gothic}`;
  ctx.fillStyle = '#C82829';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
  for (let c = 0; c < 7; c++) {
    const cx = marginX + c * (cellW + colGap) + cellW / 2;
    ctx.fillText(weekdays[c], cx, headerY + headerH / 2 + 1);
  }
  ctx.restore();

  // Calculate month grid
  const firstDow = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(year, month, 0).getDate();
  const totalSlots = firstDow + daysInMonth;
  const rows = Math.ceil(totalSlots / 7); // 4, 5, or 6

  const gridTopY = headerY + headerH + 14;
  const gridBottomY = 1094;
  const availH = gridBottomY - gridTopY;
  const cellH = (availH - rowGap * (rows - 1)) / rows;

  const holidays = getJapaneseHolidaysForYear(year);
  const closedOverrides = state.closedOverrides || {};
  const events = state.events || {};
  const specialDays = state.specialDays || {};
  const isBlueClosed = (state.closedHolidayColor || (settings && settings.calendarClosedColor) || 'blue') !== 'classic';

  const closedCellBg = isBlueClosed ? '#D8E9FA' : '#EADBC8';
  const closedCellStroke = isBlueClosed ? 'rgba(29, 78, 216, 0.24)' : null;
  const closedDayNumColor = isBlueClosed ? '#1A4B8C' : '#6E5038';
  const closedLabelColor = isBlueClosed ? '#1D56A3' : '#805E43';
  const closedHolidayLabelColor = isBlueClosed ? '#1A4B8C' : '#6E5038';
  const holidayTextColor = isBlueClosed ? '#144594' : '#9F1239';

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 7; c++) {
      const slot = r * 7 + c;
      const dayNum = slot - firstDow + 1;
      const x = marginX + c * (cellW + colGap);
      const y = gridTopY + r * (cellH + rowGap);

      if (dayNum < 1 || dayNum > daysInMonth) {
        // Out-of-month cells are blank
        continue;
      }

      const dateKey = toDateKey(year, month, dayNum);
      const holidayName = holidays.get(dateKey) || '';
      const defaultClosed = getDefaultClosedInfo(year, month, dayNum, holidays).isClosed;
      const isClosed = Object.prototype.hasOwnProperty.call(closedOverrides, dateKey)
        ? Boolean(closedOverrides[dateKey])
        : defaultClosed;

      const eventLabel = (events[dateKey] || '').trim();
      const specialObj = specialDays[dateKey];
      const specialLabel = specialObj && specialObj.label ? specialObj.label.trim() : '';

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;

      if (eventLabel) {
        // Event day: orange to yellow gradient
        const eg = ctx.createLinearGradient(x, y, x + cellW, y + cellH);
        eg.addColorStop(0, '#FF8A2B');
        eg.addColorStop(1, '#FFD452');
        ctx.fillStyle = eg;
        drawRoundedRect(ctx, x, y, cellW, cellH, 16);
        ctx.fill();
        ctx.shadowColor = 'transparent';

        // Border highlight
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.stroke();

        // Day number
        ctx.fillStyle = '#3B1B05';
        ctx.font = `700 30px ${FONT_STACKS.gothic}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(String(dayNum), x + 12, y + 10);

        if (holidayName) {
          drawHolidayBadge(ctx, x, y, cellW, isBlueClosed);
        }

        // Event label (fits longer event names cleanly on 5-row and 6-row grids)
        const startSize = rows >= 6 ? 22 : 24;
        const fitted = fitTextToBox(
          ctx,
          eventLabel,
          cellW - 14,
          2,
          startSize,
          12,
          `700 {size}px ${FONT_STACKS.gothic}`
        );
        ctx.font = `700 ${fitted.fontSize}px ${FONT_STACKS.gothic}`;
        ctx.fillStyle = '#2D1404';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lineH = fitted.fontSize * 1.18;
        const areaTop = y + 44;
        const areaCenterY = areaTop + (cellH - 50) / 2;
        const firstLineY = areaCenterY - ((fitted.lines.length - 1) * lineH) / 2;
        fitted.lines.forEach((ln, idx) => {
          ctx.fillText(ln, x + cellW / 2, firstLineY + idx * lineH);
        });
      } else if (specialLabel) {
        // Special day: pale pink cell
        ctx.fillStyle = '#FADADD';
        drawRoundedRect(ctx, x, y, cellW, cellH, 16);
        ctx.fill();
        ctx.shadowColor = 'transparent';

        ctx.fillStyle = '#7A1C32';
        ctx.font = `700 30px ${FONT_STACKS.gothic}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(String(dayNum), x + 12, y + 10);

        if (holidayName) {
          drawHolidayBadge(ctx, x, y, cellW, isBlueClosed);
        }

        const displaySpecial = specialLabel === '年末年始休業' ? '年末年始\n休業' : specialLabel;
        const startSize = rows >= 6 ? 21 : 23;
        const fitted = fitTextToBox(
          ctx,
          displaySpecial,
          cellW - 14,
          2,
          startSize,
          12,
          `700 {size}px ${FONT_STACKS.gothic}`
        );
        ctx.font = `700 ${fitted.fontSize}px ${FONT_STACKS.gothic}`;
        ctx.fillStyle = '#6D182C';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lineH = fitted.fontSize * 1.18;
        const areaTop = y + 44;
        const areaCenterY = areaTop + (cellH - 50) / 2;
        const firstLineY = areaCenterY - ((fitted.lines.length - 1) * lineH) / 2;
        fitted.lines.forEach((ln, idx) => {
          ctx.fillText(ln, x + cellW / 2, firstLineY + idx * lineH);
        });
      } else if (isClosed) {
        // Closed day: blue (default) or classic beige cell
        ctx.fillStyle = closedCellBg;
        drawRoundedRect(ctx, x, y, cellW, cellH, 16);
        ctx.fill();
        ctx.shadowColor = 'transparent';

        if (closedCellStroke) {
          ctx.lineWidth = 2;
          ctx.strokeStyle = closedCellStroke;
          ctx.stroke();
        }

        ctx.fillStyle = holidayName ? holidayTextColor : closedDayNumColor;
        ctx.font = `700 30px ${FONT_STACKS.gothic}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(String(dayNum), x + 12, y + 10);

        if (holidayName) {
          drawHolidayBadge(ctx, x, y, cellW, isBlueClosed);

          ctx.fillStyle = closedHolidayLabelColor;
          ctx.font = `700 20px ${FONT_STACKS.gothic}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('定休日', x + cellW / 2, y + cellH * 0.56);

          const hFit = fitTextToBox(
            ctx,
            holidayName,
            cellW - 14,
            1,
            16,
            12,
            `700 {size}px ${FONT_STACKS.gothic}`
          );
          ctx.fillStyle = holidayTextColor;
          ctx.font = `700 ${hFit.fontSize}px ${FONT_STACKS.gothic}`;
          ctx.fillText(hFit.lines[0] || holidayName, x + cellW / 2, y + cellH * 0.80);
        } else {
          ctx.fillStyle = closedLabelColor;
          ctx.font = `700 20px ${FONT_STACKS.gothic}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('定休日', x + cellW / 2, y + cellH * 0.67);
        }
      } else {
        // Regular open day: white rounded cell
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        drawRoundedRect(ctx, x, y, cellW, cellH, 16);
        ctx.fill();
        ctx.shadowColor = 'transparent';

        ctx.fillStyle = holidayName ? holidayTextColor : '#241E1C';
        ctx.font = `700 32px ${FONT_STACKS.gothic}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(String(dayNum), x + 12, y + 10);

        if (holidayName) {
          drawHolidayBadge(ctx, x, y, cellW, isBlueClosed);
          const hFit = fitTextToBox(
            ctx,
            holidayName,
            cellW - 14,
            1,
            16,
            12,
            `700 {size}px ${FONT_STACKS.gothic}`
          );
          ctx.fillStyle = holidayTextColor;
          ctx.font = `700 ${hFit.fontSize}px ${FONT_STACKS.gothic}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(hFit.lines[0] || holidayName, x + cellW / 2, y + cellH * 0.78);
        }
      }
      ctx.restore();
    }
  }

  // 6. Bottom-right speech bubble (pink-to-yellow gradient, handwritten font, + "ヒロコ")
  const bubbleText = (state.bubbleText || '').trim();
  if (bubbleText) {
    const bx = 304;
    const by = 1126;
    const bw = TYPE_A_WIDTH - 44 - bx; // 732px
    const bh = 186;

    ctx.save();
    // Bubble gradient
    const bg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    bg.addColorStop(0, '#FFE0E9');
    bg.addColorStop(1, '#FFF4B8');

    ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = bg;
    drawRoundedRect(ctx, bx, by, bw, bh, 34);
    ctx.fill();

    // Subtle border around rounded rect first
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    drawRoundedRect(ctx, bx, by, bw, bh, 34);
    ctx.stroke();

    // Cute speech bubble pointer tail on left edge pointing toward character (tip at x=280)
    ctx.fillStyle = '#FFE0E9';
    ctx.beginPath();
    ctx.moveTo(bx + 14, by + 64);
    ctx.lineTo(bx - 24, by + 56);
    ctx.lineTo(bx + 14, by + 100);
    ctx.closePath();
    ctx.fill();

    // Handwritten message (prioritize 2 lines, fallback to 3 lines if multi-line input)
    const maxBubbleTextW = bw - 64;
    const explicitLines = bubbleText.split(/\r?\n/).length;
    let fitted = fitTextToBox(
      ctx,
      bubbleText,
      maxBubbleTextW,
      2,
      30,
      20,
      `400 {size}px ${FONT_STACKS.hand}`
    );
    const endsWithEllipsis = fitted.lines.some((l) => l.endsWith('…'));
    if (explicitLines >= 3 || endsWithEllipsis) {
      fitted = fitTextToBox(
        ctx,
        bubbleText,
        maxBubbleTextW,
        3,
        21,
        16,
        `400 {size}px ${FONT_STACKS.hand}`
      );
    }

    ctx.font = `400 ${fitted.fontSize}px ${FONT_STACKS.hand}`;
    ctx.fillStyle = '#3B2320';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const lineRatio = fitted.lines.length >= 3 ? 1.28 : 1.38;
    const lineH = fitted.fontSize * lineRatio;
    const totalTextH = fitted.lines.length * lineH;
    const availBubbleH = bh - 44; // Reserve space at bottom-right for "ヒロコ"
    const startTextY = by + Math.max(16, (availBubbleH - totalTextH) / 2 + 6);
    fitted.lines.forEach((ln, idx) => {
      ctx.fillText(ln, bx + 32, startTextY + idx * lineH);
    });

    // Signature "ヒロコ" in bottom-right of speech bubble
    ctx.font = `400 24px ${FONT_STACKS.hand}`;
    ctx.fillStyle = '#8B2635';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('ヒロコ', bx + bw - 28, by + bh - 14);
    ctx.restore();
  }

  // 7. Bottom-left female character illustration (left of speech bubble, never overlapping calendar or bubble)
  if (characterImg) {
    drawCalendarCharacter(ctx, characterImg);
  }
}

function drawCalendarCharacter(ctx, img) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  // Bounded strictly below calendar gridBottomY (1094) and strictly left of speech bubble tail tip (280)
  const areaX = 36;
  const areaY = 1104;
  const areaW = 236; // x: 36..272
  const areaH = 232; // y: 1104..1336

  const scale = Math.min(areaW / iw, areaH / ih);
  const drawW = iw * scale;
  const drawH = ih * scale;

  // Gently bias toward the speech bubble while maintaining clear separation
  const dx = areaX + (areaW - drawW) * 0.6;
  // Ground portrait/full-body characters near the bottom; center shorter images cleanly beside the bubble
  const dy = drawH >= areaH * 0.86
    ? areaY + (areaH - drawH)
    : areaY + (areaH - drawH) * 0.55;

  const isTransparent = hasImageTransparency(img);

  ctx.save();
  if (isTransparent) {
    // Transparent PNG: composite directly with subtle drop shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  } else {
    // Opaque / backgrounded image: preserve original aspect ratio inside a soft rounded frame
    const radius = Math.min(22, drawW * 0.14, drawH * 0.14);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.24)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, dx, dy, drawW, drawH, radius);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.save();
    drawRoundedRect(ctx, dx, dy, drawW, drawH, radius);
    ctx.clip();
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();

    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    drawRoundedRect(ctx, dx, dy, drawW, drawH, radius);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHolidayBadge(ctx, cellX, cellY, cellW, isBlue = true) {
  const badgeW = 32;
  const badgeH = 26;
  const bx = cellX + cellW - badgeW - 10;
  const by = cellY + 10;

  ctx.save();
  ctx.fillStyle = isBlue ? '#1D5FD1' : '#C82829';
  drawRoundedRect(ctx, bx, by, badgeW, badgeH, 8);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 16px ${FONT_STACKS.gothic}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('祝', bx + badgeW / 2, by + badgeH / 2 + 1);
  ctx.restore();
}
