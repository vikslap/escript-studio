/* eScript Studio — storage in the browser (IndexedDB): courses and media */
(function () {
  'use strict';

  var S = (window.EStore = {});
  var DB_NAME = 'escript-studio';
  var dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('This browser cannot store courses (IndexedDB is unavailable).'));
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('courses')) db.createObjectStore('courses', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('media')) db.createObjectStore('media', { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbPromise;
  }

  function tx(store, mode, fn) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(store, mode);
        var result;
        Promise.resolve(fn(t.objectStore(store))).then(function (r) { result = r; });
        t.oncomplete = function () { resolve(result); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error || new Error('Storage was aborted. Is the disk full?')); };
      });
    });
  }

  function req(r) {
    return new Promise(function (resolve, reject) {
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
    });
  }

  // ---- courses ------------------------------------------------------------
  S.listCourses = function () {
    return tx('courses', 'readonly', function (s) { return req(s.getAll()); }).then(function (list) {
      return (list || []).sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    });
  };
  S.getCourse = function (id) { return tx('courses', 'readonly', function (s) { return req(s.get(id)); }); };
  S.saveCourse = function (course) {
    course.updatedAt = Date.now();
    return tx('courses', 'readwrite', function (s) { return req(s.put(course)); });
  };
  S.deleteCourse = function (id) { return tx('courses', 'readwrite', function (s) { return req(s.delete(id)); }); };

  // ---- media ----------------------------------------------------------------
  // course data refers to media as "media:<id>"
  var urls = {};
  S.isMedia = function (ref) { return typeof ref === 'string' && ref.indexOf('media:') === 0; };

  S.addMedia = function (file) {
    var id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    var rec = { id: id, name: file.name || 'file', type: file.type || 'application/octet-stream', blob: file, size: file.size || 0 };
    return tx('media', 'readwrite', function (s) { return req(s.put(rec)); }).then(function () {
      urls[id] = URL.createObjectURL(file);
      return 'media:' + id;
    });
  };
  S.getMedia = function (id) { return tx('media', 'readonly', function (s) { return req(s.get(id)); }); };

  /** Loads object URLs for every media ref used in a course, so rendering can stay synchronous */
  S.preload = function (course) {
    var ids = S.mediaIds(course).filter(function (id) { return !urls[id]; });
    return Promise.all(ids.map(function (id) {
      return S.getMedia(id).then(function (rec) { if (rec && rec.blob) urls[id] = URL.createObjectURL(rec.blob); });
    }));
  };
  S.url = function (ref) {
    if (!S.isMedia(ref)) return ref || '';
    return urls[ref.slice(6)] || '';
  };
  S.mediaIds = function (course) {
    var ids = {};
    JSON.stringify(course, function (k, v) {
      if (typeof v === 'string' && v.indexOf('media:') === 0) ids[v.slice(6)] = 1;
      return v;
    });
    return Object.keys(ids);
  };

  // ---- backup files -------------------------------------------------------------
  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result).split(',')[1] || ''); };
      r.onerror = function () { reject(r.error); };
      r.readAsDataURL(blob);
    });
  }
  function base64ToBlob(b64, type) {
    var bin = atob(b64);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: type });
  }

  S.backup = function (course) {
    var media = {};
    return Promise.all(S.mediaIds(course).map(function (id) {
      return S.getMedia(id).then(function (rec) {
        if (!rec) return;
        return blobToBase64(rec.blob).then(function (b64) { media[id] = { name: rec.name, type: rec.type, data: b64 }; });
      });
    })).then(function () {
      return new Blob([JSON.stringify({ format: 'escript-course', version: 1, course: course, media: media })], { type: 'application/json' });
    });
  };

  S.restore = function (file) {
    return file.text().then(function (txt) {
      var data = JSON.parse(txt);
      if (!data || data.format !== 'escript-course' || !data.course) throw new Error('This is not an eScript course file.');
      var ids = Object.keys(data.media || {});
      return tx('media', 'readwrite', function (s) {
        ids.forEach(function (id) {
          var m = data.media[id];
          s.put({ id: id, name: m.name, type: m.type, blob: base64ToBlob(m.data, m.type) });
        });
      }).then(function () {
        var course = data.course;
        return S.getCourse(course.id).then(function (existing) {
          if (existing) { course.id = 'c' + Date.now().toString(36); course.title = course.title + ' (imported)'; }
          return S.saveCourse(course).then(function () { return course; });
        });
      });
    });
  };
})();
