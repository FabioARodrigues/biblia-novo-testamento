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

  // Se o IndexedDB não estiver disponível (navegação privada, página isolada),
  // guarda os dados em memória para o app continuar funcionando.
  var memoria = {};
  function seguro(fn, reserva) {
    try { return fn().catch(reserva); } catch (e) { return Promise.resolve(reserva(e)); }
  }

  root.KV = {
    get: function (k) { return seguro(function () { return tx('readonly', function (s) { return s.get(k); }); }, function () { return memoria[k]; }); },
    set: function (k, v) { memoria[k] = v; return seguro(function () { return tx('readwrite', function (s) { s.put(v, k); }); }, function () {}); },
    del: function (k) { delete memoria[k]; return seguro(function () { return tx('readwrite', function (s) { s.delete(k); }); }, function () {}); }
  };
})(typeof self !== 'undefined' ? self : this);
