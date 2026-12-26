// On-device IndexedDB wrapper for My Voice — AAC Board (Phase 2)
// Stores custom cards / starter overrides, compressed photo & voice blobs, and settings.
// Gracefully falls back to in-memory / localStorage if IndexedDB is blocked (e.g., restricted iframes).

(() => {
  "use strict";

  const DB_NAME = "my_voice_aac_db";
  const DB_VERSION = 1;
  const STORES = {
    cards: "cards",
    media: "media",
    settings: "settings"
  };

  let dbInstance = null;
  let useFallback = false;
  const mem = {
    cards: new Map(),
    media: new Map(),
    settings: new Map()
  };

  function requestPersistentStorage() {
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      return navigator.storage.persist().catch(() => false);
    }
    return Promise.resolve(false);
  }

  function openDB() {
    if (dbInstance) return Promise.resolve(dbInstance);
    if (useFallback || !("indexedDB" in window)) {
      useFallback = true;
      return Promise.resolve(null);
    }

    return new Promise(resolve => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = e => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORES.cards)) {
            db.createObjectStore(STORES.cards, { keyPath: "id" });
          }
          if (!db.objectStoreNames.contains(STORES.media)) {
            db.createObjectStore(STORES.media, { keyPath: "key" });
          }
          if (!db.objectStoreNames.contains(STORES.settings)) {
            db.createObjectStore(STORES.settings, { keyPath: "key" });
          }
        };
        req.onsuccess = e => {
          dbInstance = e.target.result;
          resolve(dbInstance);
        };
        req.onerror = () => {
          useFallback = true;
          resolve(null);
        };
        req.onblocked = () => {
          useFallback = true;
          resolve(null);
        };
      } catch {
        useFallback = true;
        resolve(null);
      }
    });
  }

  function txPromise(storeName, mode, operation) {
    return openDB().then(db => {
      if (!db) return null;
      return new Promise((resolve, reject) => {
        try {
          const tx = db.transaction(storeName, mode);
          const store = tx.objectStore(storeName);
          const req = operation(store);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        } catch (err) {
          reject(err);
        }
      });
    });
  }

  async function init() {
    await openDB();
    const persisted = await requestPersistentStorage();
    return {
      backend: useFallback ? "memory" : "indexeddb",
      persisted
    };
  }

  // Cards (custom cards + overrides on starter cards)
  async function getAllCardRecords() {
    if (useFallback) return Array.from(mem.cards.values());
    try {
      const rows = await txPromise(STORES.cards, "readonly", s => s.getAll());
      return rows || [];
    } catch {
      return Array.from(mem.cards.values());
    }
  }

  async function putCardRecord(record) {
    mem.cards.set(record.id, record);
    if (useFallback) return record;
    try {
      await txPromise(STORES.cards, "readwrite", s => s.put(record));
    } catch {
      // Keep in-memory copy
    }
    return record;
  }

  async function deleteCardRecord(id) {
    mem.cards.delete(id);
    if (useFallback) return;
    try {
      await txPromise(STORES.cards, "readwrite", s => s.delete(id));
    } catch {
      // Ignore
    }
  }

  // Media (photos & voice recording Blobs / data URLs)
  async function getMedia(key) {
    if (!key) return null;
    if (mem.media.has(key)) return mem.media.get(key);
    if (useFallback) return null;
    try {
      const row = await txPromise(STORES.media, "readonly", s => s.get(key));
      if (row) mem.media.set(key, row);
      return row || null;
    } catch {
      return null;
    }
  }

  async function putMedia(record) {
    mem.media.set(record.key, record);
    if (useFallback) return record;
    try {
      await txPromise(STORES.media, "readwrite", s => s.put(record));
    } catch {
      // Keep in-memory copy
    }
    return record;
  }

  async function deleteMedia(key) {
    if (!key) return;
    mem.media.delete(key);
    if (useFallback) return;
    try {
      await txPromise(STORES.media, "readwrite", s => s.delete(key));
    } catch {
      // Ignore
    }
  }

  async function getAllMediaKeys() {
    if (useFallback) return Array.from(mem.media.keys());
    try {
      const keys = await txPromise(STORES.media, "readonly", s => s.getAllKeys());
      return keys || [];
    } catch {
      return Array.from(mem.media.keys());
    }
  }

  // Settings
  async function getSetting(key, fallbackValue = null) {
    if (useFallback) {
      if (mem.settings.has(key)) return mem.settings.get(key);
      try {
        const raw = localStorage.getItem("aac_setting_" + key);
        return raw ? JSON.parse(raw) : fallbackValue;
      } catch {
        return fallbackValue;
      }
    }
    try {
      const row = await txPromise(STORES.settings, "readonly", s => s.get(key));
      return row ? row.value : fallbackValue;
    } catch {
      return fallbackValue;
    }
  }

  async function putSetting(key, value) {
    mem.settings.set(key, value);
    try {
      localStorage.setItem("aac_setting_" + key, JSON.stringify(value));
    } catch {
      // Ignore
    }
    if (useFallback) return value;
    try {
      await txPromise(STORES.settings, "readwrite", s => s.put({ key, value }));
    } catch {
      // Ignore
    }
    return value;
  }

  window.AAC_DB = {
    init,
    getAllCardRecords,
    putCardRecord,
    deleteCardRecord,
    getMedia,
    putMedia,
    deleteMedia,
    getAllMediaKeys,
    getSetting,
    putSetting
  };
})();
