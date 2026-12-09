/*
 * Armazenamento chave-valor em IndexedDB. Usado pela página e pelo service
 * worker (que não tem acesso ao localStorage), para que o lembrete saiba o
 * horário escolhido e o progresso de leitura.
 */
(function (root) {
  'use strict';
  var NOME = 'biblia-nt', LOJA = 'kv';
  var dbPromise = null;

  function abrir() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      var req = indexedDB.open(NOME, 1);
      req.onupgradeneeded = function () { req.result.createObjectStore(LOJA); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbPromise;
  }

  function tx(modo, fn) {
    return abrir().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(LOJA, modo);
        var res = fn(t.objectStore(LOJA));
        t.oncomplete = function () { resolve(res && 'result' in res ? res.result : undefined); };
        t.onerror = function () { reject(t.error); };
      });
    });
  }

  root.KV = {
    get: function (k) { return tx('readonly', function (s) { return s.get(k); }); },
    set: function (k, v) { return tx('readwrite', function (s) { s.put(v, k); }); },
    del: function (k) { return tx('readwrite', function (s) { s.delete(k); }); }
  };
})(typeof self !== 'undefined' ? self : this);
