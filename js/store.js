// Store settings, custom illustration, and draft persistence using localStorage

const SETTINGS_KEY = 'ms_insta_settings_v1';
const DRAFT_KEY = 'ms_insta_draft_v1';
const ILLUSTRATION_KEY = 'ms_insta_woman_illustration_v1';
const INSTALL_GUIDE_KEY = 'ms_insta_install_guide_dismissed_v1';

export const DEFAULT_SETTINGS = {
  storeNameEn: 'Manhattan Street',
  storeNameJp: 'マンハッタンストリート',
  instagramHandle: '@manhattan.street.kagoshima',
  hours: '20:00-0:00',
  closedDaysText: '日曜・月曜・祝日',
  address: '鹿児島市千日町9-21 第2ウエノビル2階',
  phone: '099-222-3939',
  gemUrl: '',
  regularEvents: ['ワイン会', '日本酒会', 'ほろ酔い会'],
  fontScale: 'normal',
  calendarClosedColor: 'blue'
};

function safeRemoveItem(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function safeString(val, fallback) {
  return typeof val === 'string' ? val : fallback;
}

function clampStep(val, maxStep) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 1;
  return Math.max(1, Math.min(maxStep, Math.round(num)));
}

function isValidImageKey(key) {
  return typeof key === 'string' && key.startsWith('draft:') && key.length <= 128;
}

function sanitizePhotoItem(photo) {
  if (!isPlainObject(photo)) return null;
  const hasDataUrl = typeof photo.dataUrl === 'string' && photo.dataUrl.startsWith('data:image/');
  const hasImageKey = isValidImageKey(photo.imageKey);
  if (!hasDataUrl && !hasImageKey) {
    return null;
  }
  const offsetX = Number(photo.offsetX);
  const offsetY = Number(photo.offsetY);
  const zoom = Number(photo.zoom);
  return {
    ...(typeof photo.id === 'string' ? { id: photo.id } : {}),
    ...(hasImageKey ? { imageKey: photo.imageKey } : {}),
    dataUrl: hasDataUrl ? photo.dataUrl : '',
    offsetX: Number.isFinite(offsetX) ? Math.max(-1, Math.min(1, offsetX)) : 0,
    offsetY: Number.isFinite(offsetY) ? Math.max(-1, Math.min(1, offsetY)) : 0,
    zoom: Number.isFinite(zoom) ? Math.max(1, Math.min(2.2, zoom)) : 1
  };
}

function validateLoadedDraft(parsed) {
  if (!isPlainObject(parsed)) return null;
  const validTypes = ['A', 'B', 'C', 'D', 'E'];
  if (!validTypes.includes(parsed.type)) return null;

  const clean = {
    type: parsed.type,
    updatedAt: Number.isFinite(Number(parsed.updatedAt)) ? Number(parsed.updatedAt) : Date.now()
  };

  if (parsed.type === 'A') {
    if (!isPlainObject(parsed.typeA)) return null;
    const a = { ...parsed.typeA };
    a.step = clampStep(a.step, 5);
    a.closedOverrides = isPlainObject(a.closedOverrides) ? a.closedOverrides : {};
    a.events = isPlainObject(a.events) ? a.events : {};
    a.specialDays = isPlainObject(a.specialDays) ? a.specialDays : {};
    a.customBgImageKey = isValidImageKey(a.customBgImageKey) ? a.customBgImageKey : '';
    const hasDataUrl = typeof a.customBgDataUrl === 'string' && a.customBgDataUrl.startsWith('data:image/');
    if (!hasDataUrl) {
      a.customBgDataUrl = '';
      if (a.bgMode === 'custom' && !a.customBgImageKey) {
        a.bgMode = 'preset';
      }
    }
    clean.typeA = a;
  } else if (parsed.type === 'B') {
    if (!isPlainObject(parsed.typeB)) return null;
    const b = { ...parsed.typeB };
    b.step = clampStep(b.step, 4);
    b.photos = Array.isArray(b.photos)
      ? b.photos.map(sanitizePhotoItem).filter(Boolean)
      : [];
    const maxIdx = Math.max(0, b.photos.length - 1);
    b.activePhotoIndex = Math.max(0, Math.min(maxIdx, Number(b.activePhotoIndex) || 0));
    b.resultIndex = Math.max(0, Math.min(maxIdx, Number(b.resultIndex) || 0));
    clean.typeB = b;
  } else if (parsed.type === 'C') {
    if (!isPlainObject(parsed.typeC)) return null;
    const c = { ...parsed.typeC };
    c.step = clampStep(c.step, 3);
    clean.typeC = c;
  } else if (parsed.type === 'D') {
    if (!isPlainObject(parsed.typeD)) return null;
    const d = { ...parsed.typeD };
    d.step = clampStep(d.step, 4);
    d.photo = sanitizePhotoItem(d.photo);
    clean.typeD = d;
  } else if (parsed.type === 'E') {
    if (!isPlainObject(parsed.typeE)) return null;
    const e = { ...parsed.typeE };
    e.step = clampStep(e.step, 4);
    e.photo = sanitizePhotoItem(e.photo);
    clean.typeE = e;
  }

  return clean;
}

export function loadInstallGuideDismissed() {
  try {
    return localStorage.getItem(INSTALL_GUIDE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveInstallGuideDismissed(dismissed) {
  try {
    if (dismissed) {
      localStorage.setItem(INSTALL_GUIDE_KEY, '1');
    } else {
      localStorage.removeItem(INSTALL_GUIDE_KEY);
    }
    return true;
  } catch {
    return false;
  }
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, regularEvents: [...DEFAULT_SETTINGS.regularEvents] };
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      safeRemoveItem(SETTINGS_KEY);
      return { ...DEFAULT_SETTINGS, regularEvents: [...DEFAULT_SETTINGS.regularEvents] };
    }
    const events = Array.isArray(parsed.regularEvents)
      ? parsed.regularEvents.filter((v) => typeof v === 'string' && v.trim().length > 0)
      : [];
    return {
      ...DEFAULT_SETTINGS,
      storeNameEn: safeString(parsed.storeNameEn, DEFAULT_SETTINGS.storeNameEn) || DEFAULT_SETTINGS.storeNameEn,
      storeNameJp: safeString(parsed.storeNameJp, DEFAULT_SETTINGS.storeNameJp) || DEFAULT_SETTINGS.storeNameJp,
      instagramHandle: safeString(parsed.instagramHandle, DEFAULT_SETTINGS.instagramHandle) || DEFAULT_SETTINGS.instagramHandle,
      hours: safeString(parsed.hours, DEFAULT_SETTINGS.hours) || DEFAULT_SETTINGS.hours,
      closedDaysText: safeString(parsed.closedDaysText, DEFAULT_SETTINGS.closedDaysText) || DEFAULT_SETTINGS.closedDaysText,
      address: safeString(parsed.address, DEFAULT_SETTINGS.address) || DEFAULT_SETTINGS.address,
      phone: safeString(parsed.phone, DEFAULT_SETTINGS.phone) || DEFAULT_SETTINGS.phone,
      gemUrl: safeString(parsed.gemUrl, DEFAULT_SETTINGS.gemUrl),
      fontScale: parsed.fontScale === 'large' ? 'large' : 'normal',
      calendarClosedColor: parsed.calendarClosedColor === 'classic' ? 'classic' : 'blue',
      regularEvents: events.length > 0 ? events : [...DEFAULT_SETTINGS.regularEvents]
    };
  } catch {
    safeRemoveItem(SETTINGS_KEY);
    return { ...DEFAULT_SETTINGS, regularEvents: [...DEFAULT_SETTINGS.regularEvents] };
  }
}

export function saveSettings(settings) {
  try {
    const merged = { ...DEFAULT_SETTINGS, ...(isPlainObject(settings) ? settings : {}) };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
    return true;
  } catch {
    return false;
  }
}

export function resetSettings() {
  try {
    localStorage.removeItem(SETTINGS_KEY);
    return true;
  } catch {
    return false;
  }
}

export function loadWomanIllustration() {
  try {
    const raw = localStorage.getItem(ILLUSTRATION_KEY) || '';
    if (!raw) return '';
    if (typeof raw !== 'string' || !raw.startsWith('data:image/')) {
      safeRemoveItem(ILLUSTRATION_KEY);
      return '';
    }
    return raw;
  } catch {
    safeRemoveItem(ILLUSTRATION_KEY);
    return '';
  }
}

export function saveWomanIllustration(dataUrl) {
  try {
    if (!dataUrl) {
      localStorage.removeItem(ILLUSTRATION_KEY);
    } else {
      localStorage.setItem(ILLUSTRATION_KEY, dataUrl);
    }
    return true;
  } catch {
    return false;
  }
}

export function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const validated = validateLoadedDraft(parsed);
    if (!validated) {
      safeRemoveItem(DRAFT_KEY);
      return null;
    }
    return validated;
  } catch {
    safeRemoveItem(DRAFT_KEY);
    return null;
  }
}

export function saveDraft(draft) {
  if (!isPlainObject(draft)) return false;
  try {
    // Strip large binary photo data URLs if needed to stay safely within localStorage quota
    const safeDraft = sanitizeDraftForStorage(draft, false);
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      ...safeDraft,
      updatedAt: Date.now()
    }));
    return true;
  } catch {
    // Fallback on QuotaExceededError: strip all photo data URLs so text & step state still survive
    try {
      const textOnlyDraft = sanitizeDraftForStorage(draft, true);
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        ...textOnlyDraft,
        updatedAt: Date.now()
      }));
      return true;
    } catch {
      safeRemoveItem(DRAFT_KEY);
      return false;
    }
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
    return true;
  } catch {
    return false;
  }
}

function sanitizePhotoForStorage(photo, stripInlineData = false) {
  if (!isPlainObject(photo)) return null;
  if (isValidImageKey(photo.imageKey)) {
    return {
      ...(typeof photo.id === 'string' ? { id: photo.id } : {}),
      imageKey: photo.imageKey,
      dataUrl: '',
      offsetX: photo.offsetX || 0,
      offsetY: photo.offsetY || 0,
      zoom: photo.zoom || 1
    };
  }
  if (!stripInlineData && typeof photo.dataUrl === 'string' && photo.dataUrl.startsWith('data:image/') && photo.dataUrl.length <= 200000) {
    return photo;
  }
  return null;
}

function sanitizeDraftForStorage(draft, stripAllImages = false) {
  const copy = JSON.parse(JSON.stringify(draft));
  // Offload Type A custom background to IndexedDB when imageKey is available
  if (copy.typeA) {
    if (isValidImageKey(copy.typeA.customBgImageKey)) {
      copy.typeA.customBgDataUrl = '';
      copy.typeA.customBgOmitted = false;
    } else if (copy.typeA.customBgDataUrl) {
      if (stripAllImages || copy.typeA.customBgDataUrl.length > 250000) {
        copy.typeA.customBgDataUrl = '';
        copy.typeA.customBgOmitted = true;
      }
    }
  }
  // Keep lightweight IndexedDB references for all Type B photos (unlimited size via IndexedDB)
  if (copy.typeB && Array.isArray(copy.typeB.photos)) {
    copy.typeB.photos = copy.typeB.photos
      .map((p) => sanitizePhotoForStorage(p, stripAllImages))
      .filter(Boolean);
  }
  if (copy.typeD && copy.typeD.photo) {
    copy.typeD.photo = sanitizePhotoForStorage(copy.typeD.photo, stripAllImages);
  }
  if (copy.typeE && copy.typeE.photo) {
    copy.typeE.photo = sanitizePhotoForStorage(copy.typeE.photo, stripAllImages);
  }
  return copy;
}

/**
 * Resize an uploaded image File/DataURL to a reasonable DataURL
 */
export function compressImageFile(file, maxDimension = 1400, outputType = 'image/jpeg', quality = 0.86) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('画像ファイルを開けませんでした'));
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const scale = Math.min(1, maxDimension / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('画像の描画準備に失敗しました'));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        try {
          const dataUrl = outputType === 'image/png'
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL(outputType, quality);
          resolve({ dataUrl, width: targetW, height: targetH });
        } catch (err) {
          reject(err);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Compress and persist woman illustration PNG to localStorage, automatically stepping down size if quota is tight
 */
export async function compressAndSaveWomanIllustration(file) {
  const dimensions = [1000, 720, 520];
  let lastDataUrl = '';
  for (const dim of dimensions) {
    const res = await compressImageFile(file, dim, 'image/png');
    lastDataUrl = res.dataUrl;
    if (saveWomanIllustration(res.dataUrl)) {
      return { ok: true, dataUrl: res.dataUrl, width: res.width, height: res.height };
    }
  }
  return { ok: false, dataUrl: lastDataUrl };
}
