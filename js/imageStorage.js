// IndexedDB-backed temporary image storage for Manhattan Street Instagram App
// Stores uploaded draft photos outside localStorage's small quota, with iOS Safari reconnect & fallback safety.

const DB_NAME = 'ms_insta_image_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'draft_images';
const OPEN_TIMEOUT_MS = 4000;

let cachedDbPromise = null;

export function isImageStorageAvailable() {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

function resetDbCache() {
  cachedDbPromise = null;
}

function blobToDataUrl(blob) {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => {
        const res = typeof reader.result === 'string' ? reader.result : '';
        resolve(res.startsWith('data:image/') ? res : '');
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    } catch {
      resolve('');
    }
  });
}

function openImageDb() {
  if (!isImageStorageAvailable()) {
    return Promise.resolve(null);
  }
  if (cachedDbPromise) {
    return cachedDbPromise;
  }

  cachedDbPromise = new Promise((resolve) => {
    let settled = false;
    const finish = (db) => {
      if (settled) return;
      settled = true;
      if (!db) resetDbCache();
      resolve(db);
    };

    const timer = setTimeout(() => finish(null), OPEN_TIMEOUT_MS);

    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          }
        } catch {
          // handled by onerror / open fallback
        }
      };
      req.onsuccess = () => {
        clearTimeout(timer);
        const db = req.result;
        if (!db) {
          finish(null);
          return;
        }
        // Reset cached handle when iOS Safari suspends/closes DB or another tab upgrades
        db.onclose = () => resetDbCache();
        db.onversionchange = () => {
          try {
            db.close();
          } catch {
            // ignore
          }
          resetDbCache();
        };
        finish(db);
      };
      req.onerror = () => {
        clearTimeout(timer);
        finish(null);
      };
      req.onblocked = () => {
        clearTimeout(timer);
        finish(null);
      };
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });

  return cachedDbPromise;
}

async function runStoreTransaction(mode, executor, allowRetry = true) {
  const db = await openImageDb();
  if (!db) return { ok: false, value: null };

  try {
    const value = await new Promise((resolve, reject) => {
      let tx;
      try {
        tx = db.transaction(STORE_NAME, mode);
      } catch (err) {
        reject(err);
        return;
      }

      let resultValue = null;
      tx.oncomplete = () => resolve(resultValue);
      tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction error'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));

      try {
        const store = tx.objectStore(STORE_NAME);
        executor(store, (val) => {
          resultValue = val;
        });
      } catch (err) {
        reject(err);
      }
    });
    return { ok: true, value };
  } catch (err) {
    // iOS Safari can close IDB connections after backgrounding; reopen once and retry cleanly
    resetDbCache();
    if (allowRetry) {
      return runStoreTransaction(mode, executor, false);
    }
    return { ok: false, value: null, error: err };
  }
}

/**
 * Save an uploaded image (DataURL string or Blob/File) into IndexedDB under a slot key.
 * Storing DataURL strings avoids known iOS Safari IndexedDB Blob serialization/resume bugs.
 */
export async function saveDraftImage(key, dataOrBlob) {
  try {
    if (!key || typeof key !== 'string' || !dataOrBlob) return false;
    let dataUrl = '';
    if (typeof dataOrBlob === 'string') {
      dataUrl = dataOrBlob;
    } else if (typeof Blob !== 'undefined' && dataOrBlob instanceof Blob) {
      dataUrl = await blobToDataUrl(dataOrBlob);
    }
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      return false;
    }
    const record = {
      key,
      dataUrl,
      updatedAt: Date.now()
    };
    const res = await runStoreTransaction('readwrite', (store) => {
      store.put(record);
    });
    return Boolean(res.ok);
  } catch {
    return false;
  }
}

/**
 * Load a saved draft image DataURL by slot key. Returns '' if missing or unavailable.
 */
export async function loadDraftImage(key) {
  try {
    if (!key || typeof key !== 'string') return '';
    const res = await runStoreTransaction('readonly', (store, setResult) => {
      const req = store.get(key);
      req.onsuccess = () => setResult(req.result || null);
      req.onerror = () => setResult(null);
    });
    if (!res.ok || !res.value) return '';
    const record = res.value;
    if (typeof record.dataUrl === 'string' && record.dataUrl.startsWith('data:image/')) {
      return record.dataUrl;
    }
    if (typeof Blob !== 'undefined' && record.blob instanceof Blob) {
      return await blobToDataUrl(record.blob);
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Delete a single saved draft image key from IndexedDB.
 */
export async function deleteDraftImage(key) {
  try {
    if (!key || typeof key !== 'string') return false;
    const res = await runStoreTransaction('readwrite', (store) => {
      store.delete(key);
    });
    return Boolean(res.ok);
  } catch {
    return false;
  }
}

/**
 * Remove all temporary draft images from IndexedDB to free device storage.
 */
export async function clearAllDraftImages() {
  try {
    const res = await runStoreTransaction('readwrite', (store) => {
      store.clear();
    });
    return Boolean(res.ok);
  } catch {
    return false;
  }
}
