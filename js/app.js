// Main application controller for Manhattan Street Instagram Post Creator

import {
  loadSettings,
  saveSettings,
  resetSettings,
  loadWomanIllustration,
  saveWomanIllustration,
  compressAndSaveWomanIllustration,
  loadDraft,
  saveDraft,
  clearDraft,
  compressImageFile,
  loadInstallGuideDismissed,
  saveInstallGuideDismissed,
  DEFAULT_SETTINGS
} from './store.js?v=v17';
import {
  saveDraftImage,
  loadDraftImage,
  deleteDraftImage,
  clearAllDraftImages
} from './imageStorage.js?v=v17';
import {
  ENGLISH_MONTHS,
  getJapaneseHolidaysForYear,
  getDefaultClosedInfo,
  toDateKey,
  formatDotDateJP,
  formatMonthDayJP,
  getNextMonthYearMonth,
  getTodayDateKey
} from './holidays.js?v=v17';
import { SEASONAL_META } from './backgrounds.js?v=v17';
import { generateGeminiPrompt } from './captions.js?v=v17';
import { renderCalendarCanvas } from './canvas-a.js?v=v17';
import { renderEventPhotoCanvas, buildEventFilename } from './canvas-b.js?v=v17';
import { renderNoticeCanvas } from './canvas-c.js?v=v17';
import { renderDrinkPhotoCanvas, buildDrinkFilename } from './canvas-d.js?v=v17';
import { renderMusicPhotoCanvas, buildMusicFilename } from './canvas-e.js?v=v17';

// ==================== App State ====================

let settings = { ...DEFAULT_SETTINGS, regularEvents: [...DEFAULT_SETTINGS.regularEvents] };
let womanIllustration = '';

try {
  settings = loadSettings();
} catch {
  settings = { ...DEFAULT_SETTINGS, regularEvents: [...DEFAULT_SETTINGS.regularEvents] };
}

try {
  womanIllustration = loadWomanIllustration();
} catch {
  womanIllustration = '';
}

function getCurrentWomanIllustration() {
  try {
    womanIllustration = loadWomanIllustration();
  } catch {
    womanIllustration = '';
  }
  return womanIllustration;
}

const nextMonth = getNextMonthYearMonth();
const todayKey = getTodayDateKey();

function createInitialTypeA(ym = nextMonth) {
  const meta = SEASONAL_META[ym.month] || SEASONAL_META[1];
  return {
    step: 1,
    year: ym.year,
    month: ym.month,
    presetMonth: ym.month,
    bgMode: 'preset',
    customBgDataUrl: '',
    customBgImageKey: '',
    logoColor: meta.suggestedLogoColor || 'white',
    showHoursPill: true,
    closedHolidayColor: settings.calendarClosedColor === 'classic' ? 'classic' : 'blue',
    showWomanIllustration: true,
    closedOverrides: {},
    events: {},
    specialDays: {},
    selectedDayKey: '',
    bubbleText: meta.bubbles[0],
    bubbleEdited: false,
    captionDraft: ''
  };
}

function createInitialTypeB() {
  return {
    step: 1,
    photos: [], // [{ id, dataUrl, offsetX, offsetY, zoom }]
    activePhotoIndex: 0,
    resultIndex: 0,
    eventDate: todayKey,
    eventChoice: 'ワイン会',
    eventName: 'ワイン会',
    labelPosition: 'top-right',
    applyScope: 'all',
    nextDate: '',
    memo: '',
    captionDraft: ''
  };
}

function createInitialTypeC() {
  return {
    step: 1,
    noticeKind: '臨時休業',
    title: '臨時休業のお知らせ',
    startDate: todayKey,
    endDate: '',
    resumeDate: '',
    body: '誠に勝手ながら、上記の日程でお休みをいただきます。',
    captionDraft: ''
  };
}

function createInitialTypeD() {
  return {
    step: 1,
    photo: null, // { dataUrl, offsetX, offsetY, zoom }
    drinkCategory: 'ウイスキー',
    drinkName: '',
    breweryName: '',
    shortNote: '',
    memo: '',
    captionDraft: ''
  };
}

function createInitialTypeE() {
  return {
    step: 1,
    photo: null, // { dataUrl, offsetX, offsetY, zoom }
    artistName: '',
    trackTitle: '',
    headingLabel: "TONIGHT'S JAZZ",
    moodChoice: 'しっとり夜向け',
    mood: 'しっとり夜向け',
    memo: '',
    captionDraft: ''
  };
}

let currentView = 'home'; // 'home' | 'A' | 'B' | 'C' | 'D' | 'E' | 'settings'
let stateA = createInitialTypeA();
let stateB = createInitialTypeB();
let stateC = createInitialTypeC();
let stateD = createInitialTypeD();
let stateE = createInitialTypeE();

// ==================== DOM Helpers ====================

const $ = (id) => document.getElementById(id);

function showConfirmDialog({ title = '確認', message, okText = 'はい', cancelText = 'やめる', hideCancel = false }) {
  return new Promise((resolve) => {
    const dialog = $('confirm-dialog');
    $('confirm-title').textContent = title;
    $('confirm-message').textContent = message;
    const okBtn = $('confirm-ok');
    const cancelBtn = $('confirm-cancel');
    okBtn.textContent = okText;
    cancelBtn.textContent = cancelText;
    cancelBtn.classList.toggle('is-hidden', hideCancel);

    const cleanup = (result) => {
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
      dialog.removeEventListener('cancel', onDialogCancel);
      if (dialog.open) dialog.close();
      resolve(result);
    };

    const onOk = () => cleanup(true);
    const onCancel = () => cleanup(false);
    const onDialogCancel = (e) => {
      e.preventDefault();
      cleanup(false);
    };

    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
    dialog.addEventListener('cancel', onDialogCancel);
    dialog.showModal();
  });
}

function showMessage(el, text) {
  if (!el) return;
  el.textContent = text;
  el.classList.remove('is-hidden');
}

function hideMessage(el) {
  if (!el) return;
  el.textContent = '';
  el.classList.add('is-hidden');
}

let appToastTimer = null;
let lastToastTriggerEl = null;

function supportsNativePopover(el) {
  return Boolean(
    el &&
    typeof HTMLElement !== 'undefined' &&
    Object.prototype.hasOwnProperty.call(HTMLElement.prototype, 'popover') &&
    typeof el.showPopover === 'function' &&
    typeof el.hidePopover === 'function'
  );
}

function announceForScreenReader(text) {
  try {
    if (typeof document.ariaNotify === 'function') {
      document.ariaNotify(text);
      return;
    }
  } catch {
    // fall back to live region
  }
  const live = $('app-aria-live');
  if (live) {
    live.textContent = '';
    requestAnimationFrame(() => {
      live.textContent = text;
    });
  }
}

function hideAppToast({ restoreFocus = false } = {}) {
  if (appToastTimer) {
    clearTimeout(appToastTimer);
    appToastTimer = null;
  }
  const toast = $('app-toast');
  if (!toast) return;
  const wasFocusedInside = toast.contains(document.activeElement);
  try {
    if (supportsNativePopover(toast)) {
      if (toast.matches(':popover-open')) {
        toast.hidePopover();
      }
    }
  } catch {
    // ignore popover hide errors
  }
  toast.classList.remove('is-open');
  toast.classList.add('is-hidden');

  if (restoreFocus && wasFocusedInside && lastToastTriggerEl && typeof lastToastTriggerEl.focus === 'function') {
    try {
      lastToastTriggerEl.focus();
    } catch {
      // ignore focus errors
    }
  }
}

function scheduleToastAutoDismiss(durationMs) {
  if (appToastTimer) {
    clearTimeout(appToastTimer);
    appToastTimer = null;
  }
  if (!durationMs || durationMs <= 0) return;
  appToastTimer = setTimeout(() => {
    const toast = $('app-toast');
    if (toast && toast.contains(document.activeElement)) {
      // Pause dismissal while user focus is inside the toast
      const onFocusOut = () => {
        if (!toast.contains(document.activeElement)) {
          toast.removeEventListener('focusout', onFocusOut);
          scheduleToastAutoDismiss(3000);
        }
      };
      toast.addEventListener('focusout', onFocusOut);
      return;
    }
    hideAppToast();
  }, durationMs);
}

function showAppToast(message, { durationMs = 10000 } = {}) {
  const toast = $('app-toast');
  const msgEl = $('app-toast-message');
  if (!toast || !msgEl) return;
  // Do not surface toast behind an active modal dialog
  if (document.querySelector('dialog[open]')) return;

  lastToastTriggerEl = document.activeElement;
  msgEl.textContent = message;
  toast.classList.remove('is-hidden');

  try {
    if (supportsNativePopover(toast)) {
      if (!toast.matches(':popover-open')) {
        toast.showPopover();
      }
    } else {
      toast.classList.add('is-open');
    }
  } catch {
    toast.classList.add('is-open');
  }

  announceForScreenReader(message);
  scheduleToastAutoDismiss(durationMs);
}

function execCommandCopySafe(text) {
  const prevX = window.scrollX || 0;
  const prevY = window.scrollY || 0;
  let ta = null;
  try {
    ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.setAttribute('aria-hidden', 'true');
    // Keep inside viewport at 16px so iOS Safari never auto-zooms or jumps horizontally to -9999px
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.width = '2px';
    ta.style.height = '2px';
    ta.style.padding = '0';
    ta.style.border = '0';
    ta.style.opacity = '0';
    ta.style.fontSize = '16px';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    if (typeof ta.focus === 'function') {
      try {
        ta.focus({ preventScroll: true });
      } catch {
        ta.focus();
      }
    }
    ta.select();
    if (typeof ta.setSelectionRange === 'function') {
      ta.setSelectionRange(0, text.length);
    }
    const ok = document.execCommand('copy');
    ta.blur();
    return Boolean(ok);
  } catch {
    return false;
  } finally {
    if (ta && ta.parentNode) {
      ta.parentNode.removeChild(ta);
    }
    if ((window.scrollX || 0) !== prevX || (window.scrollY || 0) !== prevY) {
      window.scrollTo(prevX, prevY);
    }
  }
}

function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(text).catch(() => {
      execCommandCopySafe(text);
    });
    return true;
  }
  return execCommandCopySafe(text);
}

function isIOSDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIPhoneIPad = /iPhone|iPad|iPod/i.test(ua);
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isIPhoneIPad || isIPadOS;
}

function canUseWebShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

function canShareImageFiles() {
  if (!canUseWebShare()) return false;
  if (typeof navigator.canShare !== 'function') return true;
  try {
    const testFile = new File([''], 'sample.jpg', { type: 'image/jpeg' });
    return navigator.canShare({ files: [testFile] });
  } catch {
    return false;
  }
}

function prefersShareSheetSave() {
  return isIOSDevice() && canShareImageFiles();
}

const preparedPhotoCache = {
  A: null,
  B: null,
  BAll: null,
  C: null,
  D: null,
  E: null
};

const previewSyncSeq = { A: 0, B: 0, BAll: 0, C: 0, D: 0, E: 0 };

function downloadCanvasImage(canvas, filename, mimeType = 'image/png', quality = 0.92) {
  return new Promise((resolve) => {
    const triggerDownload = (href) => {
      const a = document.createElement('a');
      a.href = href;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };

    if (canvas.toBlob) {
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          triggerDownload(url);
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          resolve(true);
        } else {
          triggerDownload(canvas.toDataURL(mimeType, quality));
          resolve(true);
        }
      }, mimeType, quality);
    } else {
      triggerDownload(canvas.toDataURL(mimeType, quality));
      resolve(true);
    }
  });
}

function canvasToFile(canvas, filename, mimeType = 'image/png', quality = 0.92) {
  return new Promise((resolve) => {
    if (canvas.toBlob) {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(new File([blob], filename, { type: mimeType }));
        } else {
          resolve(null);
        }
      }, mimeType, quality);
    } else {
      resolve(null);
    }
  });
}

async function syncPreviewImageAndCache(typeKey, canvas, imgId, filename, mimeType = 'image/png', quality = 0.92) {
  const seq = ++previewSyncSeq[typeKey];
  preparedPhotoCache[typeKey] = null;

  const imgEl = $(imgId);
  if (imgEl && canvas && canvas.width > 0 && canvas.height > 0) {
    try {
      imgEl.src = canvas.toDataURL(mimeType, quality);
      imgEl.classList.remove('is-hidden');
    } catch {
      imgEl.classList.add('is-hidden');
    }
  }

  const file = await canvasToFile(canvas, filename, mimeType, quality);
  if (seq === previewSyncSeq[typeKey] && file) {
    preparedPhotoCache[typeKey] = { file, filename, mimeType, quality };
  }
  return file;
}

function resetStep1DoneState(prefix) {
  const card = $(`${prefix}-step1-card`);
  const badge = $(`${prefix}-step1-done`);
  if (card) card.classList.remove('is-step-done');
  if (badge) badge.classList.add('is-hidden');
}

function markStep1DoneState(prefix) {
  const card = $(`${prefix}-step1-card`);
  const badge = $(`${prefix}-step1-done`);
  if (card) card.classList.add('is-step-done');
  if (badge) badge.classList.remove('is-hidden');
}

function configurePrimarySaveUI(btnId, hintId, { allBtnId = null, totalCount = 1 } = {}) {
  const prefix = btnId.split('-')[0];
  resetStep1DoneState(prefix);

  const btn = $(btnId);
  const hint = $(hintId);
  const allBtn = allBtnId ? $(allBtnId) : null;
  const iosShare = prefersShareSheetSave();

  if (btn) {
    btn.textContent = iosShare ? '画像を写真アプリに保存する' : '画像をスマホに保存する';
  }
  if (allBtn) {
    allBtn.textContent = iosShare
      ? 'すべての画像をまとめて保存する'
      : 'すべての画像を順番に保存する';
  }
  if (hint) {
    if (iosShare) {
      hint.textContent = totalCount > 1
        ? '押して出た画面の「画像を保存」（複数枚のときは「〇枚の画像を保存」）をえらぶと、iPhoneの写真アプリに入ります。'
        : '押して出た画面の「画像を保存」をえらぶと、iPhoneの写真アプリに入ります。';
      hint.classList.remove('is-hidden');
    } else {
      hint.textContent = '';
      hint.classList.add('is-hidden');
    }
  }
}

async function saveSinglePhotoSmart({
  typeKey,
  canvas,
  filename,
  mimeType = 'image/png',
  quality = 0.92,
  feedbackEl,
  nextStepsId,
  ensureRenderedFn = null
}) {
  if (prefersShareSheetSave()) {
    const cached = preparedPhotoCache[typeKey];
    let file = cached && cached.file && cached.filename === filename ? cached.file : null;
    if (!file) {
      if (ensureRenderedFn) await ensureRenderedFn();
      file = await canvasToFile(canvas, filename, mimeType, quality);
    }
    if (file) {
      try {
        await navigator.share({ files: [file] });
        showMessage(feedbackEl, '✓ 保存しました！メニューの「画像を保存」を押したら、下の「② Geminiに文章を作ってもらう」へ進んでください。');
        markAfterSaveGuideSaved(nextStepsId);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    // Fallback if share sheet was unavailable or blocked
    if (ensureRenderedFn) await ensureRenderedFn();
    await downloadCanvasImage(canvas, filename, mimeType, quality);
    showMessage(feedbackEl, '✓ 保存しました！写真アプリに入れたいときは、上の画像を長押しして「写真に保存」も使えます。');
    markAfterSaveGuideSaved(nextStepsId);
    return;
  }

  if (ensureRenderedFn) await ensureRenderedFn();
  await downloadCanvasImage(canvas, filename, mimeType, quality);
  showMessage(feedbackEl, '✓ 保存しました！次は下の「② Geminiに文章を作ってもらう」へ進んでください。');
  markAfterSaveGuideSaved(nextStepsId);
}

function renderAfterSaveGuide(containerId, { downloadFallbackFn = null } = {}) {
  const box = $(containerId);
  if (!box) return;

  const iosShare = prefersShareSheetSave();
  box.innerHTML = `
    ${iosShare && downloadFallbackFn ? `
      <button type="button" class="btn btn-text js-download-fallback">「ファイル」アプリにダウンロード保存する</button>
    ` : ''}
    <details class="guide-details js-where-details">
      <summary>保存した写真はどこに入る？（iPhone・Android）</summary>
      <div class="guide-details-body">
        <p><strong>iPhoneの方：</strong>上の緑のボタンを押して、出てきた画面の<strong>「画像を保存」</strong>をえらぶと写真アプリに入ります。また、<strong>上の画像を長押し→「写真に保存」</strong>でもそのまま入れられます。</p>
        <p><strong>Androidの方：</strong>上の緑のボタンを押すと「ダウンロード」に保存され、そのまま写真アプリ（フォト／ギャラリー）に表示されます。</p>
      </div>
    </details>
  `;

  const dlFallbackBtn = box.querySelector('.js-download-fallback');
  if (dlFallbackBtn && downloadFallbackFn) {
    dlFallbackBtn.addEventListener('click', () => {
      downloadFallbackFn();
    });
  }
}

function markAfterSaveGuideSaved(containerId) {
  const prefix = String(containerId || '').split('-')[0];
  if (prefix) markStep1DoneState(prefix);
}

function persistCurrentDraft() {
  try {
    if (currentView === 'A') {
      saveDraft({ type: 'A', typeA: stateA });
    } else if (currentView === 'B') {
      saveDraft({ type: 'B', typeB: stateB });
    } else if (currentView === 'C') {
      saveDraft({ type: 'C', typeC: stateC });
    } else if (currentView === 'D') {
      saveDraft({ type: 'D', typeD: stateD });
    } else if (currentView === 'E') {
      saveDraft({ type: 'E', typeE: stateE });
    }
  } catch {
    // ignore storage failures so UI never breaks
  }
}

function clearDraftAndImages() {
  try {
    clearDraft();
  } catch {
    // ignore
  }
  clearAllDraftImages().catch(() => {});
}

async function hydrateDraftImages(type, targetState) {
  if (!targetState || typeof targetState !== 'object') return false;
  let restoredAny = false;

  try {
    if (type === 'A') {
      if (!targetState.customBgDataUrl && targetState.customBgImageKey) {
        const dataUrl = await loadDraftImage(targetState.customBgImageKey);
        if (dataUrl) {
          targetState.customBgDataUrl = dataUrl;
          targetState.customBgOmitted = false;
          restoredAny = true;
        } else {
          targetState.customBgImageKey = '';
          if (targetState.bgMode === 'custom') {
            targetState.bgMode = 'preset';
            targetState.customBgOmitted = true;
          }
        }
      }
    } else if (type === 'B' && Array.isArray(targetState.photos)) {
      const hydrated = [];
      for (const photo of targetState.photos) {
        if (!photo) continue;
        if (photo.dataUrl) {
          hydrated.push(photo);
          continue;
        }
        if (photo.imageKey) {
          const dataUrl = await loadDraftImage(photo.imageKey);
          if (dataUrl) {
            hydrated.push({ ...photo, dataUrl });
            restoredAny = true;
          }
        }
      }
      targetState.photos = hydrated;
      const maxIdx = Math.max(0, hydrated.length - 1);
      targetState.activePhotoIndex = Math.max(0, Math.min(maxIdx, Number(targetState.activePhotoIndex) || 0));
      targetState.resultIndex = Math.max(0, Math.min(maxIdx, Number(targetState.resultIndex) || 0));
    } else if ((type === 'D' || type === 'E') && targetState.photo) {
      if (!targetState.photo.dataUrl && targetState.photo.imageKey) {
        const dataUrl = await loadDraftImage(targetState.photo.imageKey);
        if (dataUrl) {
          targetState.photo = { ...targetState.photo, dataUrl };
          restoredAny = true;
        } else {
          targetState.photo = null;
        }
      }
    }
  } catch {
    // Safe fallback if IndexedDB read fails
  }

  return restoredAny;
}

// ==================== View Navigation & Resume Safety ====================

const VIEW_ID_MAP = {
  home: 'view-home',
  A: 'view-type-a',
  B: 'view-type-b',
  C: 'view-type-c',
  D: 'view-type-d',
  E: 'view-type-e',
  settings: 'view-settings'
};

function clampStepValue(step, maxStep) {
  const num = Number(step);
  if (!Number.isFinite(num)) return 1;
  return Math.max(1, Math.min(maxStep, Math.round(num)));
}

function applyActiveViewElement(viewName) {
  const safeView = Object.prototype.hasOwnProperty.call(VIEW_ID_MAP, viewName) ? viewName : 'home';
  const targetId = VIEW_ID_MAP[safeView];
  const targetEl = $(targetId);
  if (!targetEl) return 'home';

  currentView = safeView;
  Object.values(VIEW_ID_MAP).forEach((id) => {
    const el = $(id);
    if (!el) return;
    const isTarget = id === targetId;
    el.classList.toggle('is-active', isTarget);
    if (isTarget && el.style.display === 'none') {
      el.style.display = '';
    }
  });
  return safeView;
}

function switchView(viewName) {
  const safeView = applyActiveViewElement(viewName);
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  } catch {
    window.scrollTo(0, 0);
  }

  try {
    if (safeView === 'home') {
      refreshHomeView();
    } else if (safeView === 'A') {
      renderTypeAView();
    } else if (safeView === 'B') {
      renderTypeBView();
    } else if (safeView === 'C') {
      renderTypeCView();
    } else if (safeView === 'D') {
      renderTypeDView();
    } else if (safeView === 'E') {
      renderTypeEView();
    } else if (safeView === 'settings') {
      renderSettingsView();
    }
  } catch {
    // Never leave the user on a blank/white screen if a view fails to render
    applyActiveViewElement('home');
    try {
      refreshHomeView();
    } catch {
      // ignore secondary errors
    }
    showAppToast('画面の表示をやり直しました。もう一度お選びください。');
  }
}

function isRunningStandalone() {
  return (
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true
  );
}

let deferredInstallPrompt = null;

function applyFontScale(scale) {
  const isLarge = scale === 'large';
  document.documentElement.classList.toggle('is-font-large', isLarge);

  const headerBtn = $('btn-toggle-font-size');
  if (headerBtn) {
    headerBtn.classList.toggle('is-large', isLarge);
    headerBtn.setAttribute('aria-pressed', isLarge ? 'true' : 'false');
    headerBtn.textContent = isLarge ? '文字 大✓' : '文字 大';
  }

  const normalBtn = $('set-font-normal');
  const largeBtn = $('set-font-large');
  if (normalBtn && largeBtn) {
    normalBtn.classList.toggle('is-selected', !isLarge);
    largeBtn.classList.toggle('is-selected', isLarge);
  }
}

function updateOnlineStatus() {
  const banner = $('offline-banner');
  if (!banner) return;
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  banner.classList.toggle('is-hidden', !isOffline);
}

function setInstallGuideTab(tab) {
  const isAndroid = tab === 'android';
  $('install-tab-ios').classList.toggle('is-selected', !isAndroid);
  $('install-tab-android').classList.toggle('is-selected', isAndroid);
  $('install-panel-ios').classList.toggle('is-hidden', isAndroid);
  $('install-panel-android').classList.toggle('is-hidden', !isAndroid);
  const nativeBtn = $('btn-pwa-native-install');
  if (nativeBtn) {
    nativeBtn.classList.toggle('is-hidden', !(isAndroid && deferredInstallPrompt));
  }
}

function openInstallGuide() {
  const defaultTab = /Android/i.test(navigator.userAgent || '') ? 'android' : 'ios';
  setInstallGuideTab(defaultTab);
  const dialog = $('install-guide-dialog');
  if (dialog && typeof dialog.showModal === 'function') {
    dialog.showModal();
  }
}

function refreshHeaderAndStoreSummary() {
  $('header-store-en').textContent = settings.storeNameEn;
  $('header-store-jp').textContent = `${settings.storeNameJp} 投稿づくり`;
  $('home-store-summary').textContent =
    `${settings.storeNameJp}（${settings.storeNameEn}）\n` +
    `Instagram：${settings.instagramHandle || '@manhattan.street.kagoshima'}\n` +
    `営業時間：${settings.hours} ／ 定休日：${settings.closedDaysText}\n` +
    `住所：${settings.address} ／ 電話：${settings.phone}`;
  $('home-store-summary').style.whiteSpace = 'pre-line';
}

function refreshHomeView() {
  refreshHeaderAndStoreSummary();
  const installBanner = $('install-guide-banner');
  if (installBanner) {
    const showInstall = !isRunningStandalone() && !loadInstallGuideDismissed();
    installBanner.classList.toggle('is-hidden', !showInstall);
  }

  let draft = null;
  try {
    draft = loadDraft();
  } catch {
    draft = null;
  }
  const banner = $('draft-banner');
  if (!draft) {
    banner.classList.add('is-hidden');
    return;
  }
  const typeNames = {
    A: '毎月の営業カレンダー',
    B: 'イベントの写真投稿',
    C: 'お休み・お知らせ',
    D: 'お酒の銘柄紹介',
    E: 'ジャズ・音楽紹介'
  };
  const dt = draft.updatedAt ? new Date(draft.updatedAt) : null;
  const timeStr = dt && !Number.isNaN(dt.getTime())
    ? `${dt.getMonth() + 1}月${dt.getDate()}日 ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
    : '';
  $('draft-summary').textContent = `種類：${typeNames[draft.type] || '投稿'}${timeStr ? `（${timeStr} 保存）` : ''}`;
  banner.classList.remove('is-hidden');
}

// ==================== Shared 4-Step Posting Workflow (Steps 2, 3, 4) ====================

const GEMINI_COPY_TOAST_MESSAGE =
  '指示文をコピーしました！開いたGeminiの文字入力欄をポンと押して「ペースト」してください';

function renderCaptionWidget(containerId, type, getStateFn) {
  const container = $(containerId);
  if (!container) return;
  const state = getStateFn();
  const geminiPrompt = generateGeminiPrompt(type, state, settings);
  const geminiUrl = (settings.gemUrl && settings.gemUrl.trim()) || 'https://gemini.google.com/app';

  container.innerHTML = '';

  // Step 2: Gemini
  const geminiCard = document.createElement('div');
  geminiCard.className = 'card workflow-step-card workflow-step-gemini';
  geminiCard.innerHTML = `
    <div class="workflow-step-head">
      <span class="workflow-step-num" aria-hidden="true">2</span>
      <div class="workflow-step-title-wrap">
        <h3 class="workflow-step-title">Geminiに文章を作ってもらう</h3>
        <span class="step-done-badge is-hidden js-step2-done">✓ コピー済み</span>
      </div>
    </div>
    <p class="field-help">ボタンを押すと指示文がコピーされてGeminiが開きます。文字入力欄をポンと押して「ペースト（貼り付け）」し、①で保存した写真を添付して送信してください。</p>
    <a href="${escapeAttr(geminiUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-gemini js-open-gemini">指示文をコピーしてGeminiを開く</a>
    <p class="next-steps-note">※戻ったときに画面が白かったら、左上の「×」を押してください。</p>
    <div class="gemini-guide-box is-hidden js-gemini-guide" role="status">
      ✓ ${GEMINI_COPY_TOAST_MESSAGE}（続けて、①で保存した写真を添付して送信します）
      <div class="mt-sm">
        <a href="${escapeAttr(geminiUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">もう一度Geminiを開く</a>
      </div>
    </div>
    <details class="prompt-details">
      <summary>コピーされる指示文を確認する</summary>
      <pre class="prompt-preview js-prompt-preview"></pre>
    </details>
  `;
  geminiCard.querySelector('.js-prompt-preview').textContent = geminiPrompt;

  geminiCard.querySelector('.js-open-gemini').addEventListener('click', () => {
    const latestPrompt = generateGeminiPrompt(type, getStateFn(), settings);
    geminiCard.querySelector('.js-prompt-preview').textContent = latestPrompt;
    copyTextToClipboard(latestPrompt);
    geminiCard.querySelector('.js-gemini-guide').classList.remove('is-hidden');
    geminiCard.querySelector('.js-step2-done').classList.remove('is-hidden');
    geminiCard.classList.add('is-step-done');
    persistCurrentDraft();
    showAppToast(GEMINI_COPY_TOAST_MESSAGE, { durationMs: 12000 });
  });

  // Step 3: MMP Group LINE Double-Check
  const lineCard = document.createElement('div');
  lineCard.className = 'card workflow-step-card workflow-step-line';
  lineCard.innerHTML = `
    <div class="workflow-step-head">
      <span class="workflow-step-num" aria-hidden="true">3</span>
      <div class="workflow-step-title-wrap">
        <h3 class="workflow-step-title">MMPグループLINEに文章と画像を共有する（ダブルチェック）</h3>
      </div>
    </div>
    <p class="field-help">Geminiが枠の中に文章を作ってくれます。枠の右上にある「コピー」ボタンを押して、MMPグループLINEに「文章」と「①で保存した写真」を送り、仲間に確認してもらいましょう。</p>
    <a href="https://line.me/R/" target="_blank" rel="noopener noreferrer" class="btn btn-line js-open-line">LINEを開く</a>
    <p class="next-steps-note">※LINEが開いたら、MMPグループをえらんで文章と写真を送ってください。</p>
  `;
  lineCard.querySelector('.js-open-line').addEventListener('click', () => {
    persistCurrentDraft();
  });

  // Step 4: Instagram Post
  const instaCard = document.createElement('div');
  instaCard.className = 'card workflow-step-card workflow-step-instagram';
  instaCard.innerHTML = `
    <div class="workflow-step-head">
      <span class="workflow-step-num" aria-hidden="true">4</span>
      <div class="workflow-step-title-wrap">
        <h3 class="workflow-step-title">点検後、Instagramに投稿する</h3>
      </div>
    </div>
    <p class="field-help">MMPグループLINEで仲間からOKが出たら、Instagramを開いて写真と文章を投稿しましょう！</p>
    <a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer" class="btn btn-instagram js-open-instagram">Instagramを開く</a>
    <p class="next-steps-note">※Instagramアプリが入っているスマホでは、そのままアプリが開きます。</p>
  `;
  instaCard.querySelector('.js-open-instagram').addEventListener('click', () => {
    persistCurrentDraft();
  });

  // Return to Home
  const finishWrap = document.createElement('div');
  finishWrap.className = 'mt-sm';
  finishWrap.innerHTML = '<button type="button" class="btn btn-secondary js-finish-home">最初の画面にもどる</button>';
  finishWrap.querySelector('.js-finish-home').addEventListener('click', () => {
    clearDraftAndImages();
    switchView('home');
  });

  container.appendChild(geminiCard);
  container.appendChild(lineCard);
  container.appendChild(instaCard);
  container.appendChild(finishWrap);
}

function escapeAttr(str) {
  return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ==================== TYPE A: MONTHLY CALENDAR ====================

const A_STEP_TITLES = {
  1: 'いつのカレンダーにしますか？',
  2: '背景と上の文字をえらびます',
  3: 'お休みとイベントを入れます',
  4: '吹き出しと女性キャラクター',
  5: '保存から投稿まで（4つの手順）'
};

function renderTypeAView() {
  const totalSteps = 5;
  stateA.step = clampStepValue(stateA.step, totalSteps);
  const step = stateA.step;
  $('a-step-count').textContent = `ステップ ${step} / ${totalSteps}`;
  $('a-step-bar').style.width = `${(step / totalSteps) * 100}%`;
  $('a-step-heading').textContent = A_STEP_TITLES[step] || A_STEP_TITLES[1];

  document.querySelectorAll('[data-a-step]').forEach((el) => {
    const isActive = Number(el.dataset.aStep) === step;
    el.classList.toggle('is-active', isActive);
    if (isActive && el.style.display === 'none') el.style.display = '';
  });

  $('a-btn-back').textContent = step === 1 ? '最初の画面へ' : 'もどる';
  $('a-btn-next').classList.toggle('is-hidden', step === totalSteps);

  if (step === 1) renderStepA1();
  if (step === 2) renderStepA2();
  if (step === 3) renderStepA3();
  if (step === 4) renderStepA4();
  if (step === 5) renderStepA5();

  persistCurrentDraft();
}

function renderStepA1() {
  $('a-month-display').textContent = `${stateA.year}年 ${stateA.month}月`;
  const holidays = getJapaneseHolidaysForYear(stateA.year);
  const daysInMonth = new Date(stateA.year, stateA.month, 0).getDate();
  const holidayList = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const key = toDateKey(stateA.year, stateA.month, d);
    if (holidays.has(key)) {
      holidayList.push(`${stateA.month}月${d}日（${holidays.get(key)}）`);
    }
  }
  const baseText = '毎週日曜日・月曜日は自動でお休み（定休日）になります。';
  $('a-auto-holiday-summary').textContent = holidayList.length
    ? `${baseText}\nこの月の祝日：${holidayList.join('、')}`
    : `${baseText}\nこの月に祝日はありません。`;
  $('a-auto-holiday-summary').style.whiteSpace = 'pre-line';
}

function renderStepA2() {
  const grid = $('a-preset-grid');
  grid.innerHTML = '';

  const swatchColors = {
    1: 'linear-gradient(135deg, #1F1118, #B76E79)',
    2: 'linear-gradient(135deg, #2B1829, #C4749D)',
    3: 'linear-gradient(135deg, #7C3E66, #FDE2EC)',
    4: 'linear-gradient(135deg, #54487A, #F8D8E6)',
    5: 'linear-gradient(135deg, #1E5631, #9FD6A8)',
    6: 'linear-gradient(135deg, #2C3E7A, #CBD5F5)',
    7: 'linear-gradient(135deg, #144B7A, #9AD5F5)',
    8: 'linear-gradient(135deg, #1B2D5C, #F2C17D)',
    9: 'linear-gradient(135deg, #3E2D59, #F4D08A)',
    10: 'linear-gradient(135deg, #6E2614, #F2BA78)',
    11: 'linear-gradient(135deg, #5E2818, #E59D60)',
    12: 'linear-gradient(135deg, #263547, #E8C57B)'
  };

  for (let m = 1; m <= 12; m++) {
    const meta = SEASONAL_META[m];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn';
    if (stateA.bgMode === 'preset' && stateA.presetMonth === m) {
      btn.classList.add('is-selected');
    }
    btn.innerHTML = `<span class="preset-swatch" style="background:${swatchColors[m]}"></span><span>${meta.name}</span>`;
    btn.addEventListener('click', () => {
      stateA.bgMode = 'preset';
      stateA.presetMonth = m;
      stateA.customBgOmitted = false;
      stateA.logoColor = meta.suggestedLogoColor || 'white';
      renderStepA2();
      persistCurrentDraft();
    });
    grid.appendChild(btn);
  }

  $('a-clear-custom-bg').classList.toggle('is-hidden', !(stateA.bgMode === 'custom' && stateA.customBgDataUrl));
  $('a-custom-bg-omitted-note').classList.toggle(
    'is-hidden',
    !(stateA.customBgOmitted && !stateA.customBgDataUrl)
  );

  $('a-logo-white').classList.toggle('is-selected', stateA.logoColor !== 'yellow');
  $('a-logo-yellow').classList.toggle('is-selected', stateA.logoColor === 'yellow');
  $('a-hours-on').classList.toggle('is-selected', stateA.showHoursPill !== false);
  $('a-hours-off').classList.toggle('is-selected', stateA.showHoursPill === false);

  const isBlueClosed = (stateA.closedHolidayColor || settings.calendarClosedColor || 'blue') !== 'classic';
  const blueBtn = $('a-closed-blue');
  const classicBtn = $('a-closed-classic');
  if (blueBtn && classicBtn) {
    blueBtn.classList.toggle('is-selected', isBlueClosed);
    blueBtn.setAttribute('aria-pressed', isBlueClosed ? 'true' : 'false');
    classicBtn.classList.toggle('is-selected', !isBlueClosed);
    classicBtn.setAttribute('aria-pressed', !isBlueClosed ? 'true' : 'false');
  }
}

function getEffectiveClosed(year, month, day, holidays) {
  const key = toDateKey(year, month, day);
  if (Object.prototype.hasOwnProperty.call(stateA.closedOverrides, key)) {
    return Boolean(stateA.closedOverrides[key]);
  }
  return getDefaultClosedInfo(year, month, day, holidays).isClosed;
}

const SHORT_HOLIDAY_HINTS = {
  '建国記念の日': '建国記念',
  '天皇誕生日': '天皇誕生',
  '憲法記念日': '憲法記念',
  'みどりの日': 'みどり',
  'こどもの日': 'こども',
  'スポーツの日': 'スポーツ',
  '勤労感謝の日': '勤労感謝',
  '国民の休日': '国民休日'
};

function formatShortHolidayHint(name) {
  if (!name) return '';
  return SHORT_HOLIDAY_HINTS[name] || name;
}

function renderStepA3() {
  const isBlueClosed = (stateA.closedHolidayColor || settings.calendarClosedColor || 'blue') !== 'classic';
  const viewA = $('view-type-a');
  if (viewA) {
    viewA.classList.toggle('is-closed-blue', isBlueClosed);
  }

  const calEl = $('a-editor-calendar');
  calEl.innerHTML = '';

  ['日', '月', '火', '水', '木', '金', '土'].forEach((d) => {
    const h = document.createElement('div');
    h.className = 'ed-dow';
    h.textContent = d;
    calEl.appendChild(h);
  });

  const year = stateA.year;
  const month = stateA.month;
  const firstDow = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const holidays = getJapaneseHolidaysForYear(year);

  for (let i = 0; i < firstDow; i++) {
    const empty = document.createElement('div');
    empty.className = 'ed-cell is-empty';
    calEl.appendChild(empty);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const key = toDateKey(year, month, d);
    const holidayName = holidays.get(key) || '';
    const isClosed = getEffectiveClosed(year, month, d, holidays);
    const eventLabel = (stateA.events[key] || '').trim();
    const specialLabel = stateA.specialDays[key]?.label?.trim() || '';

    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'ed-cell';
    if (eventLabel) cell.classList.add('is-event');
    else if (specialLabel) cell.classList.add('is-special');
    else if (isClosed) cell.classList.add('is-closed');
    if (holidayName) cell.classList.add('is-holiday');

    if (stateA.selectedDayKey === key) cell.classList.add('is-active');

    const statusDesc = eventLabel || specialLabel || (isClosed ? '定休日' : '営業日');
    cell.setAttribute('aria-label', `${month}月${d}日${holidayName ? `（${holidayName}）` : ''} ${statusDesc}`);

    const numSpan = document.createElement('span');
    numSpan.className = 'ed-day-num';
    numSpan.textContent = String(d);
    cell.appendChild(numSpan);

    if (holidayName) {
      const holSpan = document.createElement('span');
      holSpan.className = 'ed-holiday-hint';
      holSpan.textContent = formatShortHolidayHint(holidayName);
      cell.appendChild(holSpan);
    }

    const tagSpan = document.createElement('span');
    tagSpan.className = 'ed-day-tag';
    if (eventLabel) tagSpan.textContent = eventLabel;
    else if (specialLabel) tagSpan.textContent = specialLabel;
    else if (isClosed) tagSpan.textContent = '定休';
    cell.appendChild(tagSpan);

    cell.addEventListener('click', () => {
      stateA.selectedDayKey = key;
      renderStepA3();
    });
    calEl.appendChild(cell);
  }

  renderDayEditorCard(holidays);
  renderRegisteredListA();
}

function renderDayEditorCard(holidays) {
  const card = $('a-day-editor-card');
  const key = stateA.selectedDayKey;
  if (!key) {
    card.classList.add('is-hidden');
    return;
  }
  const dayNum = Number(key.split('-')[2]);
  const isClosed = getEffectiveClosed(stateA.year, stateA.month, dayNum, holidays);
  const holidayName = holidays.get(key);

  card.classList.remove('is-hidden');
  $('a-selected-day-title').textContent = `${formatMonthDayJP(key)}の設定`;
  $('a-selected-day-status').textContent =
    `現在の状態：${isClosed ? '定休日' : '営業日'}${holidayName ? `（${holidayName}）` : ''}`;

  const quickWrap = $('a-quick-event-btns');
  quickWrap.innerHTML = '';
  settings.regularEvents.forEach((evName) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    btn.textContent = evName;
    btn.addEventListener('click', () => assignEventToDayA(key, evName));
    quickWrap.appendChild(btn);
  });

  const yearEndBtn = $('a-special-yearend');
  if (yearEndBtn) {
    yearEndBtn.classList.toggle('is-hidden', Number(stateA.month) !== 12);
  }
}

async function assignEventToDayA(dateKey, eventName) {
  const clean = (eventName || '').trim();
  if (!clean) return;
  const holidays = getJapaneseHolidaysForYear(stateA.year);
  const dayNum = Number(dateKey.split('-')[2]);
  const isClosed = getEffectiveClosed(stateA.year, stateA.month, dayNum, holidays);

  if (isClosed) {
    const ok = await showConfirmDialog({
      title: '定休日の確認',
      message: `${formatMonthDayJP(dateKey)}は「定休日」と重なっています。よろしいですか？`,
      okText: 'はい、イベントを入れる',
      cancelText: 'やめる'
    });
    if (!ok) return;
  }

  stateA.events[dateKey] = clean;
  delete stateA.specialDays[dateKey];
  stateA.captionDraft = '';
  renderStepA3();
  persistCurrentDraft();
}

function assignSpecialToDayA(dateKey, label) {
  const clean = (label || '').trim();
  if (!clean) return;
  stateA.specialDays[dateKey] = { label: clean };
  delete stateA.events[dateKey];
  stateA.captionDraft = '';
  renderStepA3();
  persistCurrentDraft();
}

function renderRegisteredListA() {
  const wrap = $('a-registered-list');
  wrap.innerHTML = '';

  const items = [];
  Object.entries(stateA.events).forEach(([k, v]) => {
    if (v && v.trim()) items.push({ key: k, kind: 'events', text: `${formatMonthDayJP(k)}：${v.trim()}（イベント）` });
  });
  Object.entries(stateA.specialDays).forEach(([k, v]) => {
    if (v && v.label && v.label.trim()) items.push({ key: k, kind: 'specialDays', text: `${formatMonthDayJP(k)}：${v.label.trim()}（特別な日）` });
  });
  items.sort((a, b) => a.key.localeCompare(b.key));

  if (items.length === 0) {
    wrap.innerHTML = '<p class="field-help">まだイベントや特別な日は入っていません。上のカレンダーから日付を押して入れられます。</p>';
    return;
  }

  items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'reg-item';
    const span = document.createElement('span');
    span.className = 'reg-item-text';
    span.textContent = item.text;
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-mini-del';
    delBtn.textContent = '消す';
    delBtn.addEventListener('click', () => {
      delete stateA[item.kind][item.key];
      stateA.captionDraft = '';
      renderStepA3();
      persistCurrentDraft();
    });
    row.appendChild(span);
    row.appendChild(delBtn);
    wrap.appendChild(row);
  });
}

function renderStepA4() {
  const meta = SEASONAL_META[stateA.month] || SEASONAL_META[1];
  const presetList = $('a-bubble-presets');
  presetList.innerHTML = '';

  meta.bubbles.forEach((msg) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bubble-preset-btn';
    if (stateA.bubbleText === msg) btn.classList.add('is-selected');
    btn.textContent = msg;
    btn.addEventListener('click', () => {
      stateA.bubbleText = msg;
      stateA.bubbleEdited = true;
      $('a-bubble-input').value = msg;
      renderStepA4();
      persistCurrentDraft();
    });
    presetList.appendChild(btn);
  });

  $('a-bubble-input').value = stateA.bubbleText || '';

  // Female character UI (defaults to ON & selected when an image is registered)
  const currentChar = getCurrentWomanIllustration();
  const hasChar = Boolean(currentChar);
  const isShown = stateA.showWomanIllustration !== false;

  const toggleWrap = $('a-char-toggle-wrap');
  const previewCard = $('a-char-preview-card');
  const helpEl = $('a-char-help');
  const fileLabel = $('a-char-file-label');

  if (hasChar) {
    helpEl.textContent = '登録済みの女性イラストを、吹き出しの左となりに自動で表示します。';
    toggleWrap.classList.remove('is-hidden');
    previewCard.classList.remove('is-hidden');

    $('a-char-on').classList.toggle('is-selected', isShown);
    $('a-char-on').setAttribute('aria-pressed', isShown ? 'true' : 'false');
    $('a-char-off').classList.toggle('is-selected', !isShown);
    $('a-char-off').setAttribute('aria-pressed', !isShown ? 'true' : 'false');

    $('a-char-preview-img').src = currentChar;
    previewCard.classList.toggle('is-selected', isShown);
    previewCard.classList.toggle('is-dimmed', !isShown);
    $('a-char-selected-badge').textContent = isShown ? '選択中' : '非表示中';
    $('a-char-preview-note').textContent = isShown
      ? 'このイラストを吹き出しの左となりに表示します'
      : 'いまは「表示しない」がえらばれています';
    fileLabel.textContent = '別の女性イラストに変える';
  } else {
    helpEl.textContent = 'まだ女性イラストが登録されていません。スマホから画像をえらぶと、吹き出しの左となりに表示できます（透明な背景のPNG画像がおすすめです）。';
    toggleWrap.classList.add('is-hidden');
    previewCard.classList.add('is-hidden');
    fileLabel.textContent = 'スマホから女性イラストをえらぶ';
  }
}

let typeARenderSeq = 0;
let typeARenderPromise = Promise.resolve();

function getTypeAFilename() {
  const mm = String(stateA.month).padStart(2, '0');
  return `${stateA.year}-${mm}_calendar.png`;
}

function renderTypeACanvasNow() {
  const seq = ++typeARenderSeq;
  const canvas = $('canvas-a');
  const currentChar = getCurrentWomanIllustration();
  const task = renderCalendarCanvas(canvas, stateA, settings, currentChar)
    .then(async () => {
      if (seq !== typeARenderSeq) {
        return typeARenderPromise;
      }
      await syncPreviewImageAndCache('A', canvas, 'preview-img-a', getTypeAFilename(), 'image/png', 0.92);
    })
    .catch(() => {});
  typeARenderPromise = task;
  return task;
}

async function renderStepA5() {
  const canvas = $('canvas-a');
  hideMessage($('a-save-feedback'));
  configurePrimarySaveUI('a-save-image', 'a-save-hint');
  renderAfterSaveGuide('a-next-steps', {
    downloadFallbackFn: async () => {
      await renderTypeACanvasNow();
      const filename = getTypeAFilename();
      await downloadCanvasImage(canvas, filename, 'image/png');
      showMessage($('a-save-feedback'), `✓ 「${filename}」を「ファイル」アプリのダウンロードに保存しました。`);
      markAfterSaveGuideSaved('a-next-steps');
    }
  });
  const decNote = $('a-december-caption-note');
  if (decNote) {
    decNote.classList.toggle('is-hidden', Number(stateA.month) !== 12);
  }
  renderCaptionWidget('a-caption-area', 'A', () => stateA);
  await renderTypeACanvasNow();
}

// ==================== TYPE B: EVENT PHOTO ====================

const B_STEP_TITLES = {
  1: '写真をえらんで位置を合わせます',
  2: '日にちとイベント名をきめます',
  3: '文章用のメモ（書かなくてもOK）',
  4: '保存から投稿まで（4つの手順）'
};

function renderTypeBView() {
  const totalSteps = 4;
  stateB.step = clampStepValue(stateB.step, totalSteps);
  const step = stateB.step;
  $('b-step-count').textContent = `ステップ ${step} / ${totalSteps}`;
  $('b-step-bar').style.width = `${(step / totalSteps) * 100}%`;
  $('b-step-heading').textContent = B_STEP_TITLES[step] || B_STEP_TITLES[1];

  document.querySelectorAll('[data-b-step]').forEach((el) => {
    const isActive = Number(el.dataset.bStep) === step;
    el.classList.toggle('is-active', isActive);
    if (isActive && el.style.display === 'none') el.style.display = '';
  });

  $('b-btn-back').textContent = step === 1 ? '最初の画面へ' : 'もどる';
  $('b-btn-next').classList.toggle('is-hidden', step === totalSteps);

  if (step === 1) renderStepB1();
  if (step === 2) renderStepB2();
  if (step === 3) renderStepB3();
  if (step === 4) renderStepB4();

  persistCurrentDraft();
}

function renderStepB1() {
  const count = stateB.photos.length;
  $('b-photo-count-text').textContent = count > 0
    ? `${count}枚の写真がえらばれています（下の写真を押すと位置を調整できます）`
    : 'まだ写真がえらばれていません。';

  const strip = $('b-thumb-strip');
  strip.innerHTML = '';

  stateB.photos.forEach((p, idx) => {
    const item = document.createElement('div');
    item.className = 'thumb-item';
    if (idx === stateB.activePhotoIndex) item.classList.add('is-selected');

    const selBtn = document.createElement('button');
    selBtn.type = 'button';
    selBtn.className = 'thumb-select-btn';
    selBtn.setAttribute('aria-label', `${idx + 1}枚目の写真を調整する`);
    const img = document.createElement('img');
    img.src = p.dataUrl;
    img.alt = `写真 ${idx + 1}`;
    selBtn.appendChild(img);
    selBtn.addEventListener('click', () => {
      stateB.activePhotoIndex = idx;
      renderStepB1();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'thumb-del-btn';
    delBtn.setAttribute('aria-label', `${idx + 1}枚目を消す`);
    delBtn.textContent = '×';
    delBtn.addEventListener('click', () => {
      const [removed] = stateB.photos.splice(idx, 1);
      if (removed && removed.imageKey) {
        deleteDraftImage(removed.imageKey).catch(() => {});
      }
      if (stateB.activePhotoIndex >= stateB.photos.length) {
        stateB.activePhotoIndex = Math.max(0, stateB.photos.length - 1);
      }
      renderStepB1();
      persistCurrentDraft();
    });

    item.appendChild(selBtn);
    item.appendChild(delBtn);
    strip.appendChild(item);
  });

  const cropCard = $('b-crop-card');
  if (count === 0) {
    cropCard.classList.add('is-hidden');
    return;
  }

  cropCard.classList.remove('is-hidden');
  drawCropStageB();
}

async function drawCropStageB() {
  const photo = stateB.photos[stateB.activePhotoIndex];
  if (!photo) return;
  try {
    const canvas = $('b-crop-canvas');
    await renderEventPhotoCanvas(canvas, photo, stateB, false);
  } catch {
    // ignore transient canvas errors
  }
}

function renderStepB2() {
  $('b-event-date').value = stateB.eventDate || todayKey;
  $('b-date-preview').textContent = formatDotDateJP(stateB.eventDate);

  const choicesWrap = $('b-event-choices');
  choicesWrap.innerHTML = '';
  const allChoices = [...settings.regularEvents, 'その他'];

  allChoices.forEach((choice) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pill-btn';
    if (stateB.eventChoice === choice) btn.classList.add('is-selected');
    btn.textContent = choice === 'その他' ? 'その他（自分で入力）' : choice;
    btn.addEventListener('click', () => {
      stateB.eventChoice = choice;
      if (choice !== 'その他') {
        stateB.eventName = choice;
      } else if (settings.regularEvents.includes(stateB.eventName)) {
        stateB.eventName = '';
      }
      stateB.captionDraft = '';
      renderStepB2();
      persistCurrentDraft();
    });
    choicesWrap.appendChild(btn);
  });

  const customWrap = $('b-custom-event-wrap');
  customWrap.classList.toggle('is-hidden', stateB.eventChoice !== 'その他');
  $('b-custom-event-name').value = stateB.eventChoice === 'その他' ? (stateB.eventName || '') : '';

  $('b-pos-right').classList.toggle('is-selected', stateB.labelPosition !== 'top-left');
  $('b-pos-left').classList.toggle('is-selected', stateB.labelPosition === 'top-left');

  $('b-apply-scope-wrap').classList.toggle('is-hidden', stateB.photos.length <= 1);
  $('b-scope-all').classList.toggle('is-selected', stateB.applyScope !== 'first');
  $('b-scope-first').classList.toggle('is-selected', stateB.applyScope === 'first');
}

function renderStepB3() {
  $('b-next-date').value = stateB.nextDate || '';
  $('b-memo').value = stateB.memo || '';
}

async function buildAllTypeBFiles() {
  const total = stateB.photos.length;
  const offCanvas = document.createElement('canvas');
  const files = [];
  for (let i = 0; i < total; i++) {
    const lbl = stateB.applyScope === 'first' ? i === 0 : true;
    await renderEventPhotoCanvas(offCanvas, stateB.photos[i], stateB, lbl);
    const filename = buildEventFilename(stateB.eventDate, stateB.eventName, i, total);
    const file = await canvasToFile(offCanvas, filename, 'image/jpeg', 0.92);
    if (file) files.push(file);
  }
  return files;
}

async function redrawTypeBFinalCanvas() {
  try {
    const total = stateB.photos.length;
    if (stateB.resultIndex >= total) stateB.resultIndex = 0;
    const photo = stateB.photos[stateB.resultIndex] || null;
    const showLabel = stateB.applyScope === 'first' ? stateB.resultIndex === 0 : true;
    const canvas = $('canvas-b');
    await renderEventPhotoCanvas(canvas, photo, stateB, showLabel);

    const currentFilename = buildEventFilename(stateB.eventDate, stateB.eventName, stateB.resultIndex, total);
    await syncPreviewImageAndCache('B', canvas, 'preview-img-b', currentFilename, 'image/jpeg', 0.92);

    // Pre-build all photo files in background for instant synchronous iOS multi-photo share
    const allSeq = ++previewSyncSeq.BAll;
    preparedPhotoCache.BAll = null;
    if (total > 1) {
      buildAllTypeBFiles().then((files) => {
        if (allSeq === previewSyncSeq.BAll && files.length === total) {
          preparedPhotoCache.BAll = { files };
        }
      }).catch(() => {});
    }
  } catch {
    // keep screen usable even if canvas redraw fails transiently
  }
}

async function renderStepB4() {
  hideMessage($('b-save-feedback'));
  const total = stateB.photos.length;
  if (stateB.resultIndex >= total) stateB.resultIndex = 0;

  $('b-result-pager').classList.toggle('is-hidden', total <= 1);
  $('b-save-all').classList.toggle('is-hidden', total <= 1);
  $('b-res-counter').textContent = `${stateB.resultIndex + 1} / ${Math.max(1, total)}枚目`;
  configurePrimarySaveUI('b-save-current', 'b-save-hint', { allBtnId: 'b-save-all', totalCount: Math.max(1, total) });

  const canvas = $('canvas-b');
  renderAfterSaveGuide('b-next-steps', {
    downloadFallbackFn: async () => {
      if (stateB.photos.length === 0) return;
      const filename = buildEventFilename(stateB.eventDate, stateB.eventName, stateB.resultIndex, stateB.photos.length);
      await downloadCanvasImage(canvas, filename, 'image/jpeg', 0.92);
      showMessage($('b-save-feedback'), `✓ 「${filename}」を「ファイル」アプリのダウンロードに保存しました。`);
      markAfterSaveGuideSaved('b-next-steps');
    }
  });
  renderCaptionWidget('b-caption-area', 'B', () => stateB);

  await redrawTypeBFinalCanvas();
}

// ==================== TYPE C: NOTICE ====================

const C_STEP_TITLES = {
  1: 'お知らせの種類とタイトル',
  2: '対象の日付と文章を入力します',
  3: '保存から投稿まで（4つの手順）'
};

function renderTypeCView() {
  const totalSteps = 3;
  stateC.step = clampStepValue(stateC.step, totalSteps);
  const step = stateC.step;
  $('c-step-count').textContent = `ステップ ${step} / ${totalSteps}`;
  $('c-step-bar').style.width = `${(step / totalSteps) * 100}%`;
  $('c-step-heading').textContent = C_STEP_TITLES[step] || C_STEP_TITLES[1];

  document.querySelectorAll('[data-c-step]').forEach((el) => {
    const isActive = Number(el.dataset.cStep) === step;
    el.classList.toggle('is-active', isActive);
    if (isActive && el.style.display === 'none') el.style.display = '';
  });

  $('c-btn-back').textContent = step === 1 ? '最初の画面へ' : 'もどる';
  $('c-btn-next').classList.toggle('is-hidden', step === totalSteps);

  if (step === 1) renderStepC1();
  if (step === 2) renderStepC2();
  if (step === 3) renderStepC3();

  persistCurrentDraft();
}

function renderStepC1() {
  document.querySelectorAll('[data-c-kind]').forEach((btn) => {
    btn.classList.toggle('is-selected', btn.dataset.cKind === stateC.noticeKind);
  });
  $('c-title').value = stateC.title || '';
  $('c-illustration-notice').classList.toggle('is-hidden', Boolean(getCurrentWomanIllustration()));
}

function renderStepC2() {
  $('c-start-date').value = stateC.startDate || '';
  $('c-end-date').value = stateC.endDate || '';
  $('c-resume-date').value = stateC.resumeDate || '';
  $('c-body').value = stateC.body || '';
}

async function redrawTypeCFinalCanvas() {
  try {
    const canvas = $('canvas-c');
    const datePart = stateC.startDate || todayKey;
    const filename = `${datePart}_notice.png`;
    await renderNoticeCanvas(canvas, stateC, settings, getCurrentWomanIllustration());
    await syncPreviewImageAndCache('C', canvas, 'preview-img-c', filename, 'image/png', 0.92);
  } catch {
    // keep screen usable even if canvas redraw fails transiently
  }
}

async function renderStepC3() {
  hideMessage($('c-save-feedback'));
  configurePrimarySaveUI('c-save-image', 'c-save-hint');
  const canvas = $('canvas-c');
  const datePart = stateC.startDate || todayKey;
  const filename = `${datePart}_notice.png`;
  renderAfterSaveGuide('c-next-steps', {
    downloadFallbackFn: async () => {
      await renderNoticeCanvas(canvas, stateC, settings, getCurrentWomanIllustration());
      await downloadCanvasImage(canvas, filename, 'image/png');
      showMessage($('c-save-feedback'), `✓ 「${filename}」を「ファイル」アプリのダウンロードに保存しました。`);
      markAfterSaveGuideSaved('c-next-steps');
    }
  });
  renderCaptionWidget('c-caption-area', 'C', () => stateC);
  await redrawTypeCFinalCanvas();
}

// ==================== TYPE D: DRINK INTRODUCTION ====================

const DRINK_CATEGORIES = ['ウイスキー', 'ワイン', '日本酒', 'クラフトジン', '焼酎', 'カクテル・その他'];

const D_STEP_TITLES = {
  1: '写真をえらんで位置を合わせます',
  2: 'お酒の種類と銘柄名を入れます',
  3: '味わいのメモ（書かなくてもOK）',
  4: '保存から投稿まで（4つの手順）'
};

function renderTypeDView() {
  const totalSteps = 4;
  stateD.step = clampStepValue(stateD.step, totalSteps);
  const step = stateD.step;
  $('d-step-count').textContent = `ステップ ${step} / ${totalSteps}`;
  $('d-step-bar').style.width = `${(step / totalSteps) * 100}%`;
  $('d-step-heading').textContent = D_STEP_TITLES[step] || D_STEP_TITLES[1];

  document.querySelectorAll('[data-d-step]').forEach((el) => {
    const isActive = Number(el.dataset.dStep) === step;
    el.classList.toggle('is-active', isActive);
    if (isActive && el.style.display === 'none') el.style.display = '';
  });

  $('d-btn-back').textContent = step === 1 ? '最初の画面へ' : 'もどる';
  $('d-btn-next').classList.toggle('is-hidden', step === totalSteps);

  if (step === 1) renderStepD1();
  if (step === 2) renderStepD2();
  if (step === 3) renderStepD3();
  if (step === 4) renderStepD4();

  persistCurrentDraft();
}

function renderStepD1() {
  const hasPhoto = Boolean(stateD.photo && stateD.photo.dataUrl);
  $('d-photo-status').textContent = hasPhoto
    ? '写真がえらばれています（下のわく内で指で位置を合わせられます）'
    : 'まだ写真がえらばれていません。';
  $('d-crop-card').classList.toggle('is-hidden', !hasPhoto);
  if (hasPhoto) {
    drawCropStageD();
  }
}

async function drawCropStageD() {
  if (!stateD.photo) return;
  try {
    await renderDrinkPhotoCanvas($('d-crop-canvas'), stateD.photo, stateD, false);
  } catch {
    // ignore transient canvas errors
  }
}

function renderStepD2() {
  const catWrap = $('d-category-choices');
  catWrap.innerHTML = '';
  DRINK_CATEGORIES.forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    if (stateD.drinkCategory === cat) btn.classList.add('is-selected');
    btn.textContent = cat;
    btn.addEventListener('click', () => {
      stateD.drinkCategory = cat;
      stateD.captionDraft = '';
      renderStepD2();
      persistCurrentDraft();
    });
    catWrap.appendChild(btn);
  });

  $('d-drink-name').value = stateD.drinkName || '';
  $('d-brewery-name').value = stateD.breweryName || '';
  $('d-short-note').value = stateD.shortNote || '';

  document.querySelectorAll('[data-d-note-preset]').forEach((btn) => {
    btn.classList.toggle('is-selected', (btn.dataset.dNotePreset || '') === (stateD.shortNote || ''));
  });
}

function renderStepD3() {
  $('d-memo').value = stateD.memo || '';
}

async function redrawTypeDFinalCanvas() {
  try {
    const canvas = $('canvas-d');
    const filename = buildDrinkFilename(todayKey);
    await renderDrinkPhotoCanvas(canvas, stateD.photo, stateD, true, settings);
    await syncPreviewImageAndCache('D', canvas, 'preview-img-d', filename, 'image/jpeg', 0.92);
  } catch {
    // keep screen usable even if canvas redraw fails transiently
  }
}

async function renderStepD4() {
  hideMessage($('d-save-feedback'));
  configurePrimarySaveUI('d-save-image', 'd-save-hint');
  const canvas = $('canvas-d');
  const filename = buildDrinkFilename(todayKey);
  renderAfterSaveGuide('d-next-steps', {
    downloadFallbackFn: async () => {
      await downloadCanvasImage(canvas, filename, 'image/jpeg', 0.92);
      showMessage($('d-save-feedback'), `✓ 「${filename}」を「ファイル」アプリのダウンロードに保存しました。`);
      markAfterSaveGuideSaved('d-next-steps');
    }
  });
  renderCaptionWidget('d-caption-area', 'D', () => stateD);
  await redrawTypeDFinalCanvas();
}

// ==================== TYPE E: JAZZ / MUSIC ====================

const MUSIC_MOODS = ['しっとり夜向け', '軽やかで心地よい', '定番の名盤', '雨の日にぴったり', 'その他'];

const E_STEP_TITLES = {
  1: '写真をえらんで位置を合わせます',
  2: 'アーティスト名と曲名を入れます',
  3: 'ひとことメモ（書かなくてもOK）',
  4: '保存から投稿まで（4つの手順）'
};

function renderTypeEView() {
  const totalSteps = 4;
  stateE.step = clampStepValue(stateE.step, totalSteps);
  const step = stateE.step;
  $('e-step-count').textContent = `ステップ ${step} / ${totalSteps}`;
  $('e-step-bar').style.width = `${(step / totalSteps) * 100}%`;
  $('e-step-heading').textContent = E_STEP_TITLES[step] || E_STEP_TITLES[1];

  document.querySelectorAll('[data-e-step]').forEach((el) => {
    const isActive = Number(el.dataset.eStep) === step;
    el.classList.toggle('is-active', isActive);
    if (isActive && el.style.display === 'none') el.style.display = '';
  });

  $('e-btn-back').textContent = step === 1 ? '最初の画面へ' : 'もどる';
  $('e-btn-next').classList.toggle('is-hidden', step === totalSteps);

  if (step === 1) renderStepE1();
  if (step === 2) renderStepE2();
  if (step === 3) renderStepE3();
  if (step === 4) renderStepE4();

  persistCurrentDraft();
}

function renderStepE1() {
  const hasPhoto = Boolean(stateE.photo && stateE.photo.dataUrl);
  $('e-photo-status').textContent = hasPhoto
    ? '写真がえらばれています（下のわく内で指で位置を合わせられます）'
    : 'まだ写真がえらばれていません。';
  $('e-crop-card').classList.toggle('is-hidden', !hasPhoto);
  if (hasPhoto) {
    drawCropStageE();
  }
}

async function drawCropStageE() {
  if (!stateE.photo) return;
  try {
    await renderMusicPhotoCanvas($('e-crop-canvas'), stateE.photo, stateE, false);
  } catch {
    // ignore transient canvas errors
  }
}

function renderStepE2() {
  $('e-artist-name').value = stateE.artistName || '';
  $('e-track-title').value = stateE.trackTitle || '';

  $('e-heading-jazz').classList.toggle('is-selected', stateE.headingLabel !== 'BGM SELECTION');
  $('e-heading-bgm').classList.toggle('is-selected', stateE.headingLabel === 'BGM SELECTION');

  const moodWrap = $('e-mood-choices');
  moodWrap.innerHTML = '';
  MUSIC_MOODS.forEach((choice) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    if (stateE.moodChoice === choice) btn.classList.add('is-selected');
    btn.textContent = choice === 'その他' ? 'その他（自分で入力）' : choice;
    btn.addEventListener('click', () => {
      stateE.moodChoice = choice;
      if (choice !== 'その他') {
        stateE.mood = choice;
      } else if (MUSIC_MOODS.includes(stateE.mood)) {
        stateE.mood = '';
      }
      stateE.captionDraft = '';
      renderStepE2();
      persistCurrentDraft();
    });
    moodWrap.appendChild(btn);
  });

  const customWrap = $('e-custom-mood-wrap');
  customWrap.classList.toggle('is-hidden', stateE.moodChoice !== 'その他');
  $('e-custom-mood').value = stateE.moodChoice === 'その他' ? (stateE.mood || '') : '';
}

function renderStepE3() {
  $('e-memo').value = stateE.memo || '';
}

async function redrawTypeEFinalCanvas() {
  try {
    const canvas = $('canvas-e');
    const filename = buildMusicFilename(todayKey);
    await renderMusicPhotoCanvas(canvas, stateE.photo, stateE, true);
    await syncPreviewImageAndCache('E', canvas, 'preview-img-e', filename, 'image/jpeg', 0.92);
  } catch {
    // keep screen usable even if canvas redraw fails transiently
  }
}

async function renderStepE4() {
  hideMessage($('e-save-feedback'));
  configurePrimarySaveUI('e-save-image', 'e-save-hint');
  const canvas = $('canvas-e');
  const filename = buildMusicFilename(todayKey);
  renderAfterSaveGuide('e-next-steps', {
    downloadFallbackFn: async () => {
      await downloadCanvasImage(canvas, filename, 'image/jpeg', 0.92);
      showMessage($('e-save-feedback'), `✓ 「${filename}」を「ファイル」アプリのダウンロードに保存しました。`);
      markAfterSaveGuideSaved('e-next-steps');
    }
  });
  renderCaptionWidget('e-caption-area', 'E', () => stateE);
  await redrawTypeEFinalCanvas();
}

// ==================== SETTINGS ====================

function renderSettingsView() {
  applyFontScale(settings.fontScale);
  $('set-store-en').value = settings.storeNameEn;
  $('set-store-jp').value = settings.storeNameJp;
  $('set-instagram').value = settings.instagramHandle || '@manhattan.street.kagoshima';
  $('set-hours').value = settings.hours;
  $('set-closed').value = settings.closedDaysText;
  $('set-address').value = settings.address;
  $('set-phone').value = settings.phone;
  $('set-gem-url').value = settings.gemUrl || '';

  const wrap = $('set-ill-preview-wrap');
  const clearBtn = $('set-ill-clear');
  const currentChar = getCurrentWomanIllustration();
  if (currentChar) {
    $('set-ill-preview').src = currentChar;
    wrap.classList.remove('is-hidden');
    clearBtn.classList.remove('is-hidden');
  } else {
    wrap.classList.add('is-hidden');
    clearBtn.classList.add('is-hidden');
  }
  hideMessage($('settings-feedback'));
}

function bindCropStageInteractions(stageId, getPhotoFn, redrawFn) {
  const stage = $(stageId);
  let dragging = false;
  let dragLastX = 0;
  let dragLastY = 0;

  stage.addEventListener('pointerdown', (e) => {
    const photo = getPhotoFn();
    if (!photo) return;
    dragging = true;
    dragLastX = e.clientX;
    dragLastY = e.clientY;
    stage.setPointerCapture(e.pointerId);
  });

  stage.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const photo = getPhotoFn();
    if (!photo) return;
    const dx = e.clientX - dragLastX;
    const dy = e.clientY - dragLastY;
    dragLastX = e.clientX;
    dragLastY = e.clientY;
    const rect = stage.getBoundingClientRect();
    const scaleX = Math.max(1, rect.width / 2);
    const scaleY = Math.max(1, rect.height / 2);
    photo.offsetX = Math.max(-1, Math.min(1, (photo.offsetX || 0) + dx / scaleX));
    photo.offsetY = Math.max(-1, Math.min(1, (photo.offsetY || 0) + dy / scaleY));
    redrawFn();
  });

  const endDrag = () => {
    if (dragging) {
      dragging = false;
      persistCurrentDraft();
    }
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
}

// ==================== Event Bindings ====================

function bindEvents() {
  // Online / Offline indicator
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);

  // Capture browser install prompt when supported
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    saveInstallGuideDismissed(true);
    refreshHomeView();
  });

  // Header
  $('btn-home-logo').addEventListener('click', () => switchView('home'));
  $('btn-toggle-font-size').addEventListener('click', () => {
    settings.fontScale = settings.fontScale === 'large' ? 'normal' : 'large';
    saveSettings(settings);
    applyFontScale(settings.fontScale);
  });
  $('btn-open-settings').addEventListener('click', () => switchView('settings'));

  // Home Install Guide Banner & Modal
  $('btn-home-open-install').addEventListener('click', () => openInstallGuide());
  $('btn-home-dismiss-install').addEventListener('click', () => {
    saveInstallGuideDismissed(true);
    refreshHomeView();
  });
  $('install-tab-ios').addEventListener('click', () => setInstallGuideTab('ios'));
  $('install-tab-android').addEventListener('click', () => setInstallGuideTab('android'));
  $('install-guide-close').addEventListener('click', () => $('install-guide-dialog').close());
  $('btn-pwa-native-install').addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try {
      await deferredInstallPrompt.userChoice;
    } catch {
      // ignore
    }
    deferredInstallPrompt = null;
    $('btn-pwa-native-install').classList.add('is-hidden');
  });

  // Toast close button
  const toastCloseBtn = $('app-toast-close');
  if (toastCloseBtn) {
    toastCloseBtn.addEventListener('click', () => hideAppToast({ restoreFocus: true }));
  }

  // Home draft banner
  $('btn-resume-draft').addEventListener('click', async () => {
    const resumeBtn = $('btn-resume-draft');
    if (resumeBtn) resumeBtn.disabled = true;
    try {
      const draft = loadDraft();
      if (!draft) {
        refreshHomeView();
        return;
      }
      if (draft.type === 'A' && draft.typeA) {
        stateA = { ...createInitialTypeA(), ...draft.typeA };
        await hydrateDraftImages('A', stateA);
        switchView('A');
      } else if (draft.type === 'B' && draft.typeB) {
        stateB = { ...createInitialTypeB(), ...draft.typeB };
        await hydrateDraftImages('B', stateB);
        switchView('B');
      } else if (draft.type === 'C' && draft.typeC) {
        stateC = { ...createInitialTypeC(), ...draft.typeC };
        switchView('C');
      } else if (draft.type === 'D' && draft.typeD) {
        stateD = { ...createInitialTypeD(), ...draft.typeD };
        await hydrateDraftImages('D', stateD);
        switchView('D');
      } else if (draft.type === 'E' && draft.typeE) {
        stateE = { ...createInitialTypeE(), ...draft.typeE };
        await hydrateDraftImages('E', stateE);
        switchView('E');
      } else {
        clearDraftAndImages();
        refreshHomeView();
      }
    } catch {
      clearDraftAndImages();
      switchView('home');
      showAppToast('下書きデータを開けなかったため、最初の画面にもどしました。');
    } finally {
      if (resumeBtn) resumeBtn.disabled = false;
    }
  });

  $('btn-discard-draft').addEventListener('click', () => {
    clearDraftAndImages();
    refreshHomeView();
  });

  // Home start buttons
  document.querySelectorAll('[data-start-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearDraftAndImages();
      const t = btn.dataset.startType;
      if (t === 'A') {
        stateA = createInitialTypeA();
        switchView('A');
      } else if (t === 'B') {
        stateB = createInitialTypeB();
        switchView('B');
      } else if (t === 'C') {
        stateC = createInitialTypeC();
        switchView('C');
      } else if (t === 'D') {
        stateD = createInitialTypeD();
        switchView('D');
      } else if (t === 'E') {
        stateE = createInitialTypeE();
        switchView('E');
      }
    });
  });

  // ---- Type A Bindings ----
  $('a-prev-month').addEventListener('click', () => {
    let y = stateA.year;
    let m = stateA.month - 1;
    if (m < 1) { m = 12; y -= 1; }
    changeTargetMonthA(y, m);
  });

  $('a-next-month').addEventListener('click', () => {
    let y = stateA.year;
    let m = stateA.month + 1;
    if (m > 12) { m = 1; y += 1; }
    changeTargetMonthA(y, m);
  });

  $('a-bg-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const res = await compressImageFile(file, 1400, 'image/jpeg', 0.88);
      const imageKey = 'draft:A:customBg';
      const savedInIdb = await saveDraftImage(imageKey, res.dataUrl);
      stateA.bgMode = 'custom';
      stateA.customBgDataUrl = res.dataUrl;
      stateA.customBgImageKey = savedInIdb ? imageKey : '';
      stateA.customBgOmitted = false;
      renderStepA2();
      persistCurrentDraft();
    } catch {
      await showConfirmDialog({
        title: '写真を開けませんでした',
        message: '別の写真をお試しください。',
        okText: 'わかりました',
        hideCancel: true
      });
    }
    e.target.value = '';
  });

  $('a-clear-custom-bg').addEventListener('click', () => {
    if (stateA.customBgImageKey) {
      deleteDraftImage(stateA.customBgImageKey).catch(() => {});
    }
    stateA.bgMode = 'preset';
    stateA.customBgDataUrl = '';
    stateA.customBgImageKey = '';
    stateA.customBgOmitted = false;
    renderStepA2();
    persistCurrentDraft();
  });

  $('a-logo-white').addEventListener('click', () => {
    stateA.logoColor = 'white';
    renderStepA2();
    persistCurrentDraft();
  });

  $('a-logo-yellow').addEventListener('click', () => {
    stateA.logoColor = 'yellow';
    renderStepA2();
    persistCurrentDraft();
  });

  $('a-hours-on').addEventListener('click', () => {
    stateA.showHoursPill = true;
    renderStepA2();
    persistCurrentDraft();
  });

  $('a-hours-off').addEventListener('click', () => {
    stateA.showHoursPill = false;
    renderStepA2();
    persistCurrentDraft();
  });

  $('a-closed-blue').addEventListener('click', () => {
    stateA.closedHolidayColor = 'blue';
    settings.calendarClosedColor = 'blue';
    saveSettings(settings);
    renderStepA2();
    persistCurrentDraft();
  });

  $('a-closed-classic').addEventListener('click', () => {
    stateA.closedHolidayColor = 'classic';
    settings.calendarClosedColor = 'classic';
    saveSettings(settings);
    renderStepA2();
    persistCurrentDraft();
  });

  $('a-toggle-closed-btn').addEventListener('click', () => {
    const key = stateA.selectedDayKey;
    if (!key) return;
    const holidays = getJapaneseHolidaysForYear(stateA.year);
    const dayNum = Number(key.split('-')[2]);
    const current = getEffectiveClosed(stateA.year, stateA.month, dayNum, holidays);
    stateA.closedOverrides[key] = !current;
    renderStepA3();
    persistCurrentDraft();
  });

  $('a-save-custom-event').addEventListener('click', () => {
    const key = stateA.selectedDayKey;
    const val = $('a-custom-event-input').value.trim();
    if (!key || !val) return;
    $('a-custom-event-input').value = '';
    assignEventToDayA(key, val);
  });

  document.querySelectorAll('[data-special-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!stateA.selectedDayKey) return;
      assignSpecialToDayA(stateA.selectedDayKey, btn.dataset.specialPreset);
    });
  });

  $('a-save-custom-special').addEventListener('click', () => {
    const key = stateA.selectedDayKey;
    const val = $('a-custom-special-input').value.trim();
    if (!key || !val) return;
    $('a-custom-special-input').value = '';
    assignSpecialToDayA(key, val);
  });

  $('a-clear-day-items').addEventListener('click', () => {
    const key = stateA.selectedDayKey;
    if (!key) return;
    delete stateA.events[key];
    delete stateA.specialDays[key];
    stateA.captionDraft = '';
    renderStepA3();
    persistCurrentDraft();
  });

  $('a-bubble-input').addEventListener('input', (e) => {
    stateA.bubbleText = e.target.value;
    stateA.bubbleEdited = true;
    persistCurrentDraft();
  });

  $('a-char-on').addEventListener('click', () => {
    stateA.showWomanIllustration = true;
    renderStepA4();
    persistCurrentDraft();
  });

  $('a-char-off').addEventListener('click', () => {
    stateA.showWomanIllustration = false;
    renderStepA4();
    persistCurrentDraft();
  });

  $('a-char-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    hideMessage($('a-char-feedback'));
    try {
      const res = await compressAndSaveWomanIllustration(file);
      if (res.ok) {
        womanIllustration = res.dataUrl;
        stateA.showWomanIllustration = true;
        renderStepA4();
        persistCurrentDraft();
        showMessage($('a-char-feedback'), '女性イラストを登録しました！吹き出しの左となりに表示されます。');
      } else {
        await showConfirmDialog({
          title: '画像が大きすぎます',
          message: 'もう少し小さいサイズの画像でお試しください。',
          okText: 'わかりました',
          hideCancel: true
        });
      }
    } catch {
      await showConfirmDialog({
        title: '画像を開けませんでした',
        message: '別のイラスト画像をお試しください。',
        okText: 'わかりました',
        hideCancel: true
      });
    }
    e.target.value = '';
  });

  $('a-save-image').addEventListener('click', async () => {
    const btn = $('a-save-image');
    btn.disabled = true;
    try {
      await saveSinglePhotoSmart({
        typeKey: 'A',
        canvas: $('canvas-a'),
        filename: getTypeAFilename(),
        mimeType: 'image/png',
        quality: 0.92,
        feedbackEl: $('a-save-feedback'),
        nextStepsId: 'a-next-steps',
        ensureRenderedFn: renderTypeACanvasNow
      });
    } finally {
      btn.disabled = false;
    }
  });

  $('a-btn-back').addEventListener('click', () => {
    if (stateA.step <= 1) {
      switchView('home');
    } else {
      stateA.step -= 1;
      renderTypeAView();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  });

  $('a-btn-next').addEventListener('click', () => {
    if (stateA.step < 5) {
      stateA.step += 1;
      renderTypeAView();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  });

  // ---- Type B Bindings ----
  $('b-photo-files').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    for (const file of files) {
      try {
        const res = await compressImageFile(file, 1600, 'image/jpeg', 0.9);
        const photoId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const imageKey = `draft:B:photo:${photoId}`;
        const savedInIdb = await saveDraftImage(imageKey, res.dataUrl);
        stateB.photos.push({
          id: photoId,
          imageKey: savedInIdb ? imageKey : '',
          dataUrl: res.dataUrl,
          offsetX: 0,
          offsetY: 0,
          zoom: 1
        });
      } catch {
        // skip unreadable file
      }
    }
    stateB.activePhotoIndex = Math.max(0, stateB.photos.length - 1);
    e.target.value = '';
    renderStepB1();
    persistCurrentDraft();
  });

  // Interactive Drag-to-pan on Crop Stage (4:5 portrait)
  bindCropStageInteractions('b-crop-stage', () => stateB.photos[stateB.activePhotoIndex], drawCropStageB);

  $('b-zoom-in').addEventListener('click', () => {
    const photo = stateB.photos[stateB.activePhotoIndex];
    if (!photo) return;
    photo.zoom = Math.min(2.2, (photo.zoom || 1) + 0.15);
    drawCropStageB();
    persistCurrentDraft();
  });

  $('b-zoom-out').addEventListener('click', () => {
    const photo = stateB.photos[stateB.activePhotoIndex];
    if (!photo) return;
    photo.zoom = Math.max(1, (photo.zoom || 1) - 0.15);
    drawCropStageB();
    persistCurrentDraft();
  });

  $('b-crop-reset').addEventListener('click', () => {
    const photo = stateB.photos[stateB.activePhotoIndex];
    if (!photo) return;
    photo.offsetX = 0;
    photo.offsetY = 0;
    photo.zoom = 1;
    drawCropStageB();
    persistCurrentDraft();
  });

  $('b-event-date').addEventListener('change', (e) => {
    stateB.eventDate = e.target.value || todayKey;
    stateB.captionDraft = '';
    $('b-date-preview').textContent = formatDotDateJP(stateB.eventDate);
    persistCurrentDraft();
  });

  $('b-custom-event-name').addEventListener('input', (e) => {
    stateB.eventName = e.target.value;
    stateB.captionDraft = '';
    persistCurrentDraft();
  });

  $('b-pos-right').addEventListener('click', () => {
    stateB.labelPosition = 'top-right';
    renderStepB2();
    persistCurrentDraft();
  });

  $('b-pos-left').addEventListener('click', () => {
    stateB.labelPosition = 'top-left';
    renderStepB2();
    persistCurrentDraft();
  });

  $('b-scope-all').addEventListener('click', () => {
    stateB.applyScope = 'all';
    renderStepB2();
    persistCurrentDraft();
  });

  $('b-scope-first').addEventListener('click', () => {
    stateB.applyScope = 'first';
    renderStepB2();
    persistCurrentDraft();
  });

  $('b-next-date').addEventListener('change', (e) => {
    stateB.nextDate = e.target.value;
    stateB.captionDraft = '';
    persistCurrentDraft();
  });

  $('b-clear-next-date').addEventListener('click', () => {
    stateB.nextDate = '';
    $('b-next-date').value = '';
    stateB.captionDraft = '';
    persistCurrentDraft();
  });

  $('b-memo').addEventListener('input', (e) => {
    stateB.memo = e.target.value;
    stateB.captionDraft = '';
    persistCurrentDraft();
  });

  $('b-res-prev').addEventListener('click', () => {
    if (stateB.photos.length <= 1) return;
    stateB.resultIndex = (stateB.resultIndex - 1 + stateB.photos.length) % stateB.photos.length;
    renderStepB4();
  });

  $('b-res-next').addEventListener('click', () => {
    if (stateB.photos.length <= 1) return;
    stateB.resultIndex = (stateB.resultIndex + 1) % stateB.photos.length;
    renderStepB4();
  });

  $('b-save-current').addEventListener('click', async () => {
    if (stateB.photos.length === 0) return;
    const btn = $('b-save-current');
    btn.disabled = true;
    try {
      const filename = buildEventFilename(stateB.eventDate, stateB.eventName, stateB.resultIndex, stateB.photos.length);
      await saveSinglePhotoSmart({
        typeKey: 'B',
        canvas: $('canvas-b'),
        filename,
        mimeType: 'image/jpeg',
        quality: 0.92,
        feedbackEl: $('b-save-feedback'),
        nextStepsId: 'b-next-steps'
      });
    } finally {
      btn.disabled = false;
    }
  });

  $('b-save-all').addEventListener('click', async () => {
    const total = stateB.photos.length;
    if (total === 0) return;
    const btn = $('b-save-all');
    btn.disabled = true;
    try {
      if (prefersShareSheetSave()) {
        const cachedAll = preparedPhotoCache.BAll;
        let files = cachedAll && Array.isArray(cachedAll.files) && cachedAll.files.length === total
          ? cachedAll.files
          : null;
        if (!files) {
          files = await buildAllTypeBFiles();
        }
        if (files && files.length > 0 && (!navigator.canShare || navigator.canShare({ files }))) {
          try {
            await navigator.share({ files });
            showMessage($('b-save-feedback'), `✓ 保存しました！「${files.length}枚の画像を保存」を押したら、下の「② Geminiに文章を作ってもらう」へ進んでください。`);
            markAfterSaveGuideSaved('b-next-steps');
            return;
          } catch (err) {
            if (err && err.name === 'AbortError') return;
          }
        }
      }

      const offCanvas = document.createElement('canvas');
      for (let i = 0; i < total; i++) {
        const showLabel = stateB.applyScope === 'first' ? i === 0 : true;
        await renderEventPhotoCanvas(offCanvas, stateB.photos[i], stateB, showLabel);
        const filename = buildEventFilename(stateB.eventDate, stateB.eventName, i, total);
        await downloadCanvasImage(offCanvas, filename, 'image/jpeg', 0.92);
        await new Promise((r) => setTimeout(r, 350));
      }
      showMessage($('b-save-feedback'), `✓ ${total}枚の画像を保存しました！次は下の「② Geminiに文章を作ってもらう」へ進んでください。`);
      markAfterSaveGuideSaved('b-next-steps');
    } finally {
      btn.disabled = false;
    }
  });

  $('b-btn-back').addEventListener('click', () => {
    if (stateB.step <= 1) {
      switchView('home');
    } else {
      stateB.step -= 1;
      renderTypeBView();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  });

  $('b-btn-next').addEventListener('click', async () => {
    if (stateB.step === 1 && stateB.photos.length === 0) {
      await showConfirmDialog({
        title: '写真をえらんでください',
        message: '「スマホから写真をえらぶ」ボタンを押して、写真を1枚以上えらんでください。',
        okText: 'わかりました',
        hideCancel: true
      });
      return;
    }
    if (stateB.step === 2 && stateB.eventChoice === 'その他' && !stateB.eventName.trim()) {
      await showConfirmDialog({
        title: 'イベント名を入力してください',
        message: '写真に入れるイベントの名前を入力してください。',
        okText: 'わかりました',
        hideCancel: true
      });
      return;
    }
    if (stateB.step < 4) {
      stateB.step += 1;
      renderTypeBView();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  });

  // ---- Type C Bindings ----
  document.querySelectorAll('[data-c-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.cKind;
      stateC.noticeKind = kind;
      if (kind === '臨時休業') {
        stateC.title = '臨時休業のお知らせ';
      } else if (kind === '大切なお知らせ') {
        stateC.title = '大切なお知らせ';
      } else {
        stateC.title = '営業時間変更のお知らせ';
      }
      stateC.captionDraft = '';
      renderStepC1();
      persistCurrentDraft();
    });
  });

  $('c-title').addEventListener('input', (e) => {
    stateC.title = e.target.value;
    stateC.captionDraft = '';
    persistCurrentDraft();
  });

  $('c-goto-settings').addEventListener('click', () => switchView('settings'));

  $('c-start-date').addEventListener('change', (e) => {
    stateC.startDate = e.target.value;
    stateC.captionDraft = '';
    persistCurrentDraft();
  });

  $('c-end-date').addEventListener('change', (e) => {
    stateC.endDate = e.target.value;
    stateC.captionDraft = '';
    persistCurrentDraft();
  });

  $('c-clear-end-date').addEventListener('click', () => {
    stateC.endDate = '';
    $('c-end-date').value = '';
    stateC.captionDraft = '';
    persistCurrentDraft();
  });

  $('c-resume-date').addEventListener('change', (e) => {
    stateC.resumeDate = e.target.value;
    stateC.captionDraft = '';
    persistCurrentDraft();
  });

  $('c-clear-resume-date').addEventListener('click', () => {
    stateC.resumeDate = '';
    $('c-resume-date').value = '';
    stateC.captionDraft = '';
    persistCurrentDraft();
  });

  $('c-preset-below').addEventListener('click', () => {
    stateC.body = '詳細は、下の文章をご覧ください';
    $('c-body').value = stateC.body;
    stateC.captionDraft = '';
    persistCurrentDraft();
  });

  $('c-preset-apology').addEventListener('click', () => {
    stateC.body = '誠に勝手ながら、上記の日程でお休みをいただきます。\nご不便をおかけいたしますが、よろしくお願いいたします。';
    $('c-body').value = stateC.body;
    stateC.captionDraft = '';
    persistCurrentDraft();
  });

  $('c-body').addEventListener('input', (e) => {
    stateC.body = e.target.value;
    stateC.captionDraft = '';
    persistCurrentDraft();
  });

  $('c-save-image').addEventListener('click', async () => {
    const btn = $('c-save-image');
    btn.disabled = true;
    try {
      const canvas = $('canvas-c');
      const datePart = stateC.startDate || todayKey;
      const filename = `${datePart}_notice.png`;
      await saveSinglePhotoSmart({
        typeKey: 'C',
        canvas,
        filename,
        mimeType: 'image/png',
        quality: 0.92,
        feedbackEl: $('c-save-feedback'),
        nextStepsId: 'c-next-steps',
        ensureRenderedFn: () => renderNoticeCanvas(canvas, stateC, settings, getCurrentWomanIllustration())
      });
    } finally {
      btn.disabled = false;
    }
  });

  $('c-btn-back').addEventListener('click', () => {
    if (stateC.step <= 1) {
      switchView('home');
    } else {
      stateC.step -= 1;
      renderTypeCView();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  });

  $('c-btn-next').addEventListener('click', () => {
    if (stateC.step < 3) {
      stateC.step += 1;
      renderTypeCView();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  });

  // ---- Type D Bindings ----
  $('d-photo-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const res = await compressImageFile(file, 1600, 'image/jpeg', 0.9);
      const imageKey = 'draft:D:photo';
      const savedInIdb = await saveDraftImage(imageKey, res.dataUrl);
      stateD.photo = {
        imageKey: savedInIdb ? imageKey : '',
        dataUrl: res.dataUrl,
        offsetX: 0,
        offsetY: 0,
        zoom: 1
      };
      renderStepD1();
      persistCurrentDraft();
    } catch {
      await showConfirmDialog({
        title: '写真を開けませんでした',
        message: '別の写真をお試しください。',
        okText: 'わかりました',
        hideCancel: true
      });
    }
    e.target.value = '';
  });

  bindCropStageInteractions('d-crop-stage', () => stateD.photo, drawCropStageD);

  $('d-zoom-in').addEventListener('click', () => {
    if (!stateD.photo) return;
    stateD.photo.zoom = Math.min(2.2, (stateD.photo.zoom || 1) + 0.15);
    drawCropStageD();
    persistCurrentDraft();
  });

  $('d-zoom-out').addEventListener('click', () => {
    if (!stateD.photo) return;
    stateD.photo.zoom = Math.max(1, (stateD.photo.zoom || 1) - 0.15);
    drawCropStageD();
    persistCurrentDraft();
  });

  $('d-crop-reset').addEventListener('click', () => {
    if (!stateD.photo) return;
    stateD.photo.offsetX = 0;
    stateD.photo.offsetY = 0;
    stateD.photo.zoom = 1;
    drawCropStageD();
    persistCurrentDraft();
  });

  $('d-drink-name').addEventListener('input', (e) => {
    stateD.drinkName = e.target.value;
    stateD.captionDraft = '';
    persistCurrentDraft();
  });

  $('d-brewery-name').addEventListener('input', (e) => {
    stateD.breweryName = e.target.value;
    stateD.captionDraft = '';
    persistCurrentDraft();
  });

  $('d-short-note').addEventListener('input', (e) => {
    stateD.shortNote = e.target.value;
    stateD.captionDraft = '';
    document.querySelectorAll('[data-d-note-preset]').forEach((btn) => {
      btn.classList.toggle('is-selected', (btn.dataset.dNotePreset || '') === (stateD.shortNote || ''));
    });
    persistCurrentDraft();
  });

  document.querySelectorAll('[data-d-note-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stateD.shortNote = btn.dataset.dNotePreset || '';
      $('d-short-note').value = stateD.shortNote;
      stateD.captionDraft = '';
      renderStepD2();
      persistCurrentDraft();
    });
  });

  $('d-memo').addEventListener('input', (e) => {
    stateD.memo = e.target.value;
    stateD.captionDraft = '';
    persistCurrentDraft();
  });

  $('d-save-image').addEventListener('click', async () => {
    const btn = $('d-save-image');
    btn.disabled = true;
    try {
      const filename = buildDrinkFilename(todayKey);
      await saveSinglePhotoSmart({
        typeKey: 'D',
        canvas: $('canvas-d'),
        filename,
        mimeType: 'image/jpeg',
        quality: 0.92,
        feedbackEl: $('d-save-feedback'),
        nextStepsId: 'd-next-steps'
      });
    } finally {
      btn.disabled = false;
    }
  });

  $('d-btn-back').addEventListener('click', () => {
    if (stateD.step <= 1) {
      switchView('home');
    } else {
      stateD.step -= 1;
      renderTypeDView();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  });

  $('d-btn-next').addEventListener('click', async () => {
    if (stateD.step === 1 && !stateD.photo) {
      await showConfirmDialog({
        title: '写真をえらんでください',
        message: '「ボトルやグラスの写真をえらぶ」ボタンを押して、写真を1枚えらんでください。',
        okText: 'わかりました',
        hideCancel: true
      });
      return;
    }
    if (stateD.step === 2 && !stateD.drinkName.trim()) {
      await showConfirmDialog({
        title: 'お酒の銘柄名を入力してください',
        message: '写真に入れるお酒の銘柄名を入力してください。',
        okText: 'わかりました',
        hideCancel: true
      });
      return;
    }
    if (stateD.step < 4) {
      stateD.step += 1;
      renderTypeDView();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  });

  // ---- Type E Bindings ----
  $('e-photo-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const res = await compressImageFile(file, 1600, 'image/jpeg', 0.9);
      const imageKey = 'draft:E:photo';
      const savedInIdb = await saveDraftImage(imageKey, res.dataUrl);
      stateE.photo = {
        imageKey: savedInIdb ? imageKey : '',
        dataUrl: res.dataUrl,
        offsetX: 0,
        offsetY: 0,
        zoom: 1
      };
      renderStepE1();
      persistCurrentDraft();
    } catch {
      await showConfirmDialog({
        title: '写真を開けませんでした',
        message: '別の写真をお試しください。',
        okText: 'わかりました',
        hideCancel: true
      });
    }
    e.target.value = '';
  });

  bindCropStageInteractions('e-crop-stage', () => stateE.photo, drawCropStageE);

  $('e-zoom-in').addEventListener('click', () => {
    if (!stateE.photo) return;
    stateE.photo.zoom = Math.min(2.2, (stateE.photo.zoom || 1) + 0.15);
    drawCropStageE();
    persistCurrentDraft();
  });

  $('e-zoom-out').addEventListener('click', () => {
    if (!stateE.photo) return;
    stateE.photo.zoom = Math.max(1, (stateE.photo.zoom || 1) - 0.15);
    drawCropStageE();
    persistCurrentDraft();
  });

  $('e-crop-reset').addEventListener('click', () => {
    if (!stateE.photo) return;
    stateE.photo.offsetX = 0;
    stateE.photo.offsetY = 0;
    stateE.photo.zoom = 1;
    drawCropStageE();
    persistCurrentDraft();
  });

  $('e-artist-name').addEventListener('input', (e) => {
    stateE.artistName = e.target.value;
    stateE.captionDraft = '';
    persistCurrentDraft();
  });

  $('e-track-title').addEventListener('input', (e) => {
    stateE.trackTitle = e.target.value;
    stateE.captionDraft = '';
    persistCurrentDraft();
  });

  $('e-heading-jazz').addEventListener('click', () => {
    stateE.headingLabel = "TONIGHT'S JAZZ";
    renderStepE2();
    persistCurrentDraft();
  });

  $('e-heading-bgm').addEventListener('click', () => {
    stateE.headingLabel = 'BGM SELECTION';
    renderStepE2();
    persistCurrentDraft();
  });

  $('e-custom-mood').addEventListener('input', (e) => {
    stateE.mood = e.target.value;
    stateE.captionDraft = '';
    persistCurrentDraft();
  });

  $('e-memo').addEventListener('input', (e) => {
    stateE.memo = e.target.value;
    stateE.captionDraft = '';
    persistCurrentDraft();
  });

  $('e-save-image').addEventListener('click', async () => {
    const btn = $('e-save-image');
    btn.disabled = true;
    try {
      const filename = buildMusicFilename(todayKey);
      await saveSinglePhotoSmart({
        typeKey: 'E',
        canvas: $('canvas-e'),
        filename,
        mimeType: 'image/jpeg',
        quality: 0.92,
        feedbackEl: $('e-save-feedback'),
        nextStepsId: 'e-next-steps'
      });
    } finally {
      btn.disabled = false;
    }
  });

  $('e-btn-back').addEventListener('click', () => {
    if (stateE.step <= 1) {
      switchView('home');
    } else {
      stateE.step -= 1;
      renderTypeEView();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  });

  $('e-btn-next').addEventListener('click', async () => {
    if (stateE.step === 1 && !stateE.photo) {
      await showConfirmDialog({
        title: '写真をえらんでください',
        message: '「レコードや店内の写真をえらぶ」ボタンを押して、写真を1枚えらんでください。',
        okText: 'わかりました',
        hideCancel: true
      });
      return;
    }
    if (stateE.step === 2 && !stateE.trackTitle.trim() && !stateE.artistName.trim()) {
      await showConfirmDialog({
        title: '曲名またはアーティスト名を入力してください',
        message: '写真に入れる曲名（またはアルバム名）かアーティスト名を入力してください。',
        okText: 'わかりました',
        hideCancel: true
      });
      return;
    }
    if (stateE.step < 4) {
      stateE.step += 1;
      renderTypeEView();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  });

  // ---- Settings Bindings ----
  $('set-ill-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const res = await compressAndSaveWomanIllustration(file);
      if (res.ok) {
        womanIllustration = res.dataUrl;
        stateA.showWomanIllustration = true;
        renderSettingsView();
        showMessage($('settings-feedback'), '女性イラストを登録しました！（カレンダーとお知らせの両方に表示されます）');
      } else {
        await showConfirmDialog({
          title: '画像が大きすぎます',
          message: 'もう少し小さいサイズの画像でお試しください。',
          okText: 'わかりました',
          hideCancel: true
        });
      }
    } catch {
      await showConfirmDialog({
        title: '画像を開けませんでした',
        message: '別のイラスト画像をお試しください。',
        okText: 'わかりました',
        hideCancel: true
      });
    }
    e.target.value = '';
  });

  $('set-ill-clear').addEventListener('click', async () => {
    const ok = await showConfirmDialog({
      title: 'イラストの削除',
      message: '登録した女性イラストを消してもよろしいですか？',
      okText: 'はい、消す',
      cancelText: 'やめる'
    });
    if (!ok) return;
    saveWomanIllustration('');
    womanIllustration = '';
    renderSettingsView();
    showMessage($('settings-feedback'), 'イラストを消しました。');
  });

  $('set-font-normal').addEventListener('click', () => {
    settings.fontScale = 'normal';
    saveSettings(settings);
    applyFontScale('normal');
  });

  $('set-font-large').addEventListener('click', () => {
    settings.fontScale = 'large';
    saveSettings(settings);
    applyFontScale('large');
  });

  $('btn-open-install-guide').addEventListener('click', () => openInstallGuide());

  $('settings-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const nextSettings = {
      ...settings,
      storeNameEn: $('set-store-en').value.trim() || DEFAULT_SETTINGS.storeNameEn,
      storeNameJp: $('set-store-jp').value.trim() || DEFAULT_SETTINGS.storeNameJp,
      instagramHandle: $('set-instagram').value.trim() || DEFAULT_SETTINGS.instagramHandle,
      hours: $('set-hours').value.trim() || DEFAULT_SETTINGS.hours,
      closedDaysText: $('set-closed').value.trim() || DEFAULT_SETTINGS.closedDaysText,
      address: $('set-address').value.trim() || DEFAULT_SETTINGS.address,
      phone: $('set-phone').value.trim() || DEFAULT_SETTINGS.phone,
      gemUrl: $('set-gem-url').value.trim()
    };
    saveSettings(nextSettings);
    settings = nextSettings;
    refreshHeaderAndStoreSummary();
    showMessage($('settings-feedback'), '設定を保存しました！');
  });

  $('btn-reset-settings').addEventListener('click', async () => {
    const ok = await showConfirmDialog({
      title: '設定のリセット',
      message: 'お店の名前や営業時間を最初の設定にもどしますか？（イラストは消えません）',
      okText: 'はい、もどす',
      cancelText: 'やめる'
    });
    if (!ok) return;
    resetSettings();
    settings = loadSettings();
    applyFontScale(settings.fontScale);
    refreshHeaderAndStoreSummary();
    renderSettingsView();
    showMessage($('settings-feedback'), '最初の設定にもどしました。');
  });

  $('btn-close-settings').addEventListener('click', () => switchView('home'));
}

function changeTargetMonthA(year, month) {
  stateA.year = year;
  stateA.month = month;
  stateA.selectedDayKey = '';
  stateA.captionDraft = '';
  const meta = SEASONAL_META[month] || SEASONAL_META[1];
  if (stateA.bgMode === 'preset') {
    stateA.presetMonth = month;
    stateA.logoColor = meta.suggestedLogoColor || 'white';
  }
  if (!stateA.bubbleEdited) {
    stateA.bubbleText = meta.bubbles[0];
  }
  renderStepA1();
  persistCurrentDraft();
}

// ==================== Resume Recovery (pageshow / visibilitychange) ====================

const SAVE_BUTTON_IDS = [
  'a-save-image',
  'b-save-current',
  'b-save-all',
  'c-save-image',
  'd-save-image',
  'e-save-image'
];

const APP_CANVAS_IDS = [
  'canvas-a',
  'canvas-b',
  'b-crop-canvas',
  'canvas-c',
  'canvas-d',
  'd-crop-canvas',
  'canvas-e',
  'e-crop-canvas'
];

let resumeRedrawTimer = null;

function cleanupLingeringOverlays() {
  try {
    ['confirm-dialog', 'install-guide-dialog'].forEach((id) => {
      const dialog = $(id);
      if (dialog && dialog.open && typeof dialog.close === 'function') {
        dialog.close();
      }
    });

    document.querySelectorAll('.app-loading-overlay, [data-loading-overlay]').forEach((el) => {
      el.classList.add('is-hidden');
    });

    SAVE_BUTTON_IDS.forEach((id) => {
      const btn = $(id);
      if (btn && btn.disabled) btn.disabled = false;
    });

    const shell = document.querySelector('.app-shell');
    const main = $('app-main');
    [document.body, shell, main].forEach((el) => {
      if (!el) return;
      if (el.style.display === 'none') el.style.display = '';
      if (el.style.visibility === 'hidden') el.style.visibility = '';
      if (el.style.opacity === '0') el.style.opacity = '';
    });

    if ((window.scrollX || 0) !== 0) {
      window.scrollTo(0, window.scrollY || 0);
    }
  } catch {
    // ignore cleanup errors
  }
}

function syncActiveScreenVisibility() {
  const safeView = applyActiveViewElement(currentView);

  const stepConfigs = {
    A: { attr: 'aStep', selector: '[data-a-step]', state: stateA, max: 5, finalStep: 5, captionId: 'a-caption-area', getState: () => stateA },
    B: { attr: 'bStep', selector: '[data-b-step]', state: stateB, max: 4, finalStep: 4, captionId: 'b-caption-area', getState: () => stateB },
    C: { attr: 'cStep', selector: '[data-c-step]', state: stateC, max: 3, finalStep: 3, captionId: 'c-caption-area', getState: () => stateC },
    D: { attr: 'dStep', selector: '[data-d-step]', state: stateD, max: 4, finalStep: 4, captionId: 'd-caption-area', getState: () => stateD },
    E: { attr: 'eStep', selector: '[data-e-step]', state: stateE, max: 4, finalStep: 4, captionId: 'e-caption-area', getState: () => stateE }
  };

  const cfg = stepConfigs[safeView];
  if (cfg) {
    cfg.state.step = clampStepValue(cfg.state.step, cfg.max);
    let activePanelCount = 0;
    document.querySelectorAll(cfg.selector).forEach((el) => {
      const isActive = Number(el.dataset[cfg.attr]) === cfg.state.step;
      el.classList.toggle('is-active', isActive);
      if (isActive) {
        activePanelCount += 1;
        if (el.style.display === 'none') el.style.display = '';
      }
    });
    if (activePanelCount === 0) {
      switchView(safeView);
      return;
    }
    if (cfg.state.step === cfg.finalStep) {
      const capEl = $(cfg.captionId);
      if (capEl && capEl.children.length === 0) {
        renderCaptionWidget(cfg.captionId, safeView, cfg.getState);
      }
    }
  }
}

async function redrawActiveCanvasOnResume() {
  try {
    if (currentView === 'A') {
      await hydrateDraftImages('A', stateA);
      if (stateA.step === 5) {
        await renderTypeACanvasNow();
      }
    } else if (currentView === 'B') {
      await hydrateDraftImages('B', stateB);
      if (stateB.step === 1 && stateB.photos.length > 0) {
        await drawCropStageB();
      } else if (stateB.step === 4) {
        await redrawTypeBFinalCanvas();
      }
    } else if (currentView === 'C' && stateC.step === 3) {
      await redrawTypeCFinalCanvas();
    } else if (currentView === 'D') {
      await hydrateDraftImages('D', stateD);
      if (stateD.step === 1 && stateD.photo) {
        await drawCropStageD();
      } else if (stateD.step === 4) {
        await redrawTypeDFinalCanvas();
      }
    } else if (currentView === 'E') {
      await hydrateDraftImages('E', stateE);
      if (stateE.step === 1 && stateE.photo) {
        await drawCropStageE();
      } else if (stateE.step === 4) {
        await redrawTypeEFinalCanvas();
      }
    } else if (currentView === 'home') {
      refreshHomeView();
    }
  } catch {
    // keep screen usable even if canvas redraw fails
  }
}

function handleAppResume(reason = 'resume') {
  try {
    updateOnlineStatus();
    cleanupLingeringOverlays();
    syncActiveScreenVisibility();

    // Debounce canvas redraw when pageshow + visibilitychange fire back-to-back
    if (resumeRedrawTimer) {
      clearTimeout(resumeRedrawTimer);
    }
    resumeRedrawTimer = setTimeout(() => {
      resumeRedrawTimer = null;
      redrawActiveCanvasOnResume();
      requestAnimationFrame(() => {
        try {
          // Force WebKit/Blink compositor layer repaint after returning from another app
          void document.documentElement.offsetHeight;
          const activeView = document.querySelector('.view.is-active');
          if (!activeView) {
            switchView('home');
          }
        } catch {
          // ignore repaint check errors
        }
      });
    }, reason === 'pageshow-bfcache' ? 40 : 100);
  } catch {
    try {
      switchView('home');
    } catch {
      if (typeof window.__msShowErrorFallback === 'function') {
        window.__msShowErrorFallback('resume-failed');
      }
    }
  }
}

function bindResumeRecoveryListeners() {
  window.addEventListener('pageshow', (event) => {
    handleAppResume(event && event.persisted ? 'pageshow-bfcache' : 'pageshow');
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      handleAppResume('visibilitychange');
    } else {
      persistCurrentDraft();
    }
  });

  window.addEventListener('pagehide', () => {
    persistCurrentDraft();
  });

  APP_CANVAS_IDS.forEach((id) => {
    const canvas = $(id);
    if (!canvas) return;
    canvas.addEventListener('contextlost', (e) => {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
    });
    canvas.addEventListener('contextrestored', () => {
      handleAppResume('contextrestored');
    });
  });

  window.__msRecoverToHome = () => {
    cleanupLingeringOverlays();
    hideAppToast();
    switchView('home');
  };
}

// ==================== Init ====================

function init() {
  try {
    applyFontScale(settings.fontScale);
    updateOnlineStatus();
    refreshHeaderAndStoreSummary();
    bindEvents();
    bindResumeRecoveryListeners();
    applyActiveViewElement('home');
    refreshHomeView();
    window.__MS_APP_READY__ = true;
  } catch {
    try {
      clearDraft();
      applyActiveViewElement('home');
      refreshHomeView();
      window.__MS_APP_READY__ = true;
    } catch {
      if (typeof window.__msShowErrorFallback === 'function') {
        window.__msShowErrorFallback('init-failed');
      }
    }
  }
}

init();
