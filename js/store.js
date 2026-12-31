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
  fontScale: 'normal'
};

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
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      regularEvents: Array.isArray(parsed.regularEvents) && parsed.regularEvents.length > 0
        ? parsed.regularEvents
        : [...DEFAULT_SETTINGS.regularEvents]
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    const merged = { ...DEFAULT_SETTINGS, ...settings };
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
    return localStorage.getItem(ILLUSTRATION_KEY) || '';
  } catch {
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
    if (!parsed || !parsed.type) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveDraft(draft) {
  try {
    if (!draft) return false;
    // Strip large binary photo data URLs if needed to stay safely within localStorage quota
    const safeDraft = sanitizeDraftForStorage(draft);
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      ...safeDraft,
      updatedAt: Date.now()
    }));
    return true;
  } catch {
    return false;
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

function sanitizeDraftForStorage(draft) {
  const copy = JSON.parse(JSON.stringify(draft));
  // Avoid storing oversized custom background images in draft (> 350KB)
  if (copy.typeA && copy.typeA.customBgDataUrl && copy.typeA.customBgDataUrl.length > 350000) {
    copy.typeA.customBgDataUrl = '';
    copy.typeA.customBgOmitted = true;
  }
  // Avoid storing raw multi-MB photos from Type B in localStorage draft
  if (copy.typeB && Array.isArray(copy.typeB.photos)) {
    copy.typeB.photos = copy.typeB.photos
      .filter((p) => p && typeof p.dataUrl === 'string' && p.dataUrl.length <= 250000)
      .slice(0, 3);
  }
  if (copy.typeD && copy.typeD.photo && typeof copy.typeD.photo.dataUrl === 'string' && copy.typeD.photo.dataUrl.length > 250000) {
    copy.typeD.photo = null;
  }
  if (copy.typeE && copy.typeE.photo && typeof copy.typeE.photo.dataUrl === 'string' && copy.typeE.photo.dataUrl.length > 250000) {
    copy.typeE.photo = null;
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
