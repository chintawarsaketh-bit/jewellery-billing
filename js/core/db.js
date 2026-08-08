/* ============================================================
   Storage layer.

   Primary  : IndexedDB (fast, large, per-record writes)
   Fallback : localStorage (used when IndexedDB is unavailable —
              e.g. some browsers block it on file:// pages)

   Everything is also mirrored in memory at startup so the views can
   read synchronously; writes go straight through to disk.
   ============================================================ */
var DB = (function () {
  'use strict';

  var NAME = 'jewel_shop_db', VERSION = 1;
  var STORES = ['meta', 'categories', 'rates', 'items', 'bills', 'purchases', 'orders', 'counters'];
  var idb = null;
  var mode = 'idb';           // 'idb' | 'ls'
  var LS_PREFIX = 'jw_';

  /* ---------------- localStorage fallback ---------------- */

  var lsCache = {};
  function lsLoad() {
    STORES.forEach(function (s) {
      var raw = null;
      try { raw = localStorage.getItem(LS_PREFIX + s); } catch (e) { raw = null; }
      try { lsCache[s] = raw ? JSON.parse(raw) : {}; } catch (e) { lsCache[s] = {}; }
    });
  }
  var lsDirty = {};
  var lsTimer = null;
  function lsFlush() {
    lsTimer = null;
    var failed = null;
    Object.keys(lsDirty).forEach(function (s) {
      try { localStorage.setItem(LS_PREFIX + s, JSON.stringify(lsCache[s])); }
      catch (e) { failed = e; }
    });
    lsDirty = {};
    if (failed) {
      // Almost always the 5 MB localStorage quota, usually blown by photos.
      if (typeof UI !== 'undefined' && UI.toast) {
        UI.toast('Storage full — back up and remove some item photos', 'bad', 6000);
      }
      console.error('localStorage write failed', failed);
    }
  }
  function lsTouch(store) {
    lsDirty[store] = 1;
    if (!lsTimer) lsTimer = setTimeout(lsFlush, 120);
  }

  /* ---------------- open ---------------- */

  function open() {
    return new Promise(function (resolve) {
      var req;
      try {
        if (!global_indexedDB()) throw new Error('no indexedDB');
        req = indexedDB.open(NAME, VERSION);
      } catch (e) {
        mode = 'ls'; lsLoad(); return resolve(mode);
      }
      var settled = false;
      var giveUp = setTimeout(function () {        // some browsers just never fire on file://
        if (settled) return;
        settled = true; mode = 'ls'; lsLoad(); resolve(mode);
      }, 3000);

      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        STORES.forEach(function (s) {
          if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
        });
      };
      req.onsuccess = function (e) {
        if (settled) return;
        settled = true; clearTimeout(giveUp);
        idb = e.target.result;
        idb.onversionchange = function () { try { idb.close(); } catch (x) {} };
        mode = 'idb'; resolve(mode);
      };
      req.onerror = req.onblocked = function () {
        if (settled) return;
        settled = true; clearTimeout(giveUp);
        mode = 'ls'; lsLoad(); resolve(mode);
      };
    });
  }
  function global_indexedDB() {
    try { return !!window.indexedDB; } catch (e) { return false; }
  }

  /* ---------------- ops ---------------- */

  function getAll(store) {
    if (mode === 'ls') {
      return Promise.resolve(Object.keys(lsCache[store] || {}).map(function (k) { return lsCache[store][k]; }));
    }
    return new Promise(function (resolve) {
      try {
        var tx = idb.transaction(store, 'readonly');
        var rq = tx.objectStore(store).getAll();
        rq.onsuccess = function () { resolve(rq.result || []); };
        rq.onerror = function () { resolve([]); };
      } catch (e) { resolve([]); }
    });
  }

  function put(store, obj) {
    if (!obj || obj.id == null) return Promise.reject(new Error('record needs an id'));
    if (mode === 'ls') {
      (lsCache[store] = lsCache[store] || {})[obj.id] = obj;
      lsTouch(store);
      return Promise.resolve(obj);
    }
    return new Promise(function (resolve, reject) {
      try {
        var tx = idb.transaction(store, 'readwrite');
        tx.objectStore(store).put(obj);
        tx.oncomplete = function () { resolve(obj); };
        tx.onerror = tx.onabort = function () { reject(tx.error || new Error('write failed')); };
      } catch (e) { reject(e); }
    });
  }

  /** write many records in one transaction */
  function putMany(store, list) {
    if (!list || !list.length) return Promise.resolve();
    if (mode === 'ls') {
      lsCache[store] = lsCache[store] || {};
      list.forEach(function (o) { lsCache[store][o.id] = o; });
      lsTouch(store);
      return Promise.resolve();
    }
    return new Promise(function (resolve, reject) {
      try {
        var tx = idb.transaction(store, 'readwrite');
        var os = tx.objectStore(store);
        list.forEach(function (o) { os.put(o); });
        tx.oncomplete = resolve;
        tx.onerror = tx.onabort = function () { reject(tx.error || new Error('write failed')); };
      } catch (e) { reject(e); }
    });
  }

  function del(store, id) {
    if (mode === 'ls') {
      if (lsCache[store]) { delete lsCache[store][id]; lsTouch(store); }
      return Promise.resolve();
    }
    return new Promise(function (resolve, reject) {
      try {
        var tx = idb.transaction(store, 'readwrite');
        tx.objectStore(store).delete(id);
        tx.oncomplete = resolve;
        tx.onerror = tx.onabort = function () { reject(tx.error); };
      } catch (e) { reject(e); }
    });
  }

  function clear(store) {
    if (mode === 'ls') { lsCache[store] = {}; lsTouch(store); return Promise.resolve(); }
    return new Promise(function (resolve, reject) {
      try {
        var tx = idb.transaction(store, 'readwrite');
        tx.objectStore(store).clear();
        tx.oncomplete = resolve;
        tx.onerror = tx.onabort = function () { reject(tx.error); };
      } catch (e) { reject(e); }
    });
  }

  function clearAll() {
    return Promise.all(STORES.map(function (s) { return clear(s); }));
  }

  /** rough size of everything we hold, for the Settings screen */
  function estimate() {
    if (navigator.storage && navigator.storage.estimate) {
      return navigator.storage.estimate().catch(function () { return null; });
    }
    return Promise.resolve(null);
  }

  return {
    STORES: STORES, open: open, getAll: getAll, put: put, putMany: putMany,
    del: del, clear: clear, clearAll: clearAll, estimate: estimate,
    get mode() { return mode; }
  };
})();
