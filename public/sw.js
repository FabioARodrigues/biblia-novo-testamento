/* Service worker: funcionamento offline e lembretes diários de leitura. */
importScripts('./js/plano.js', './js/armazenamento.js');

var VERSAO = 'nt-v1';
var CASCA = [
  './', './index.html', './css/estilo.css', './js/app.js', './js/plano.js',
  './js/armazenamento.js', './js/lembretes.js', './manifest.webmanifest',
  './icones/icone.svg', './icones/icone-192.png', './icones/icone-maskable-512.png', './icones/icone-512.png', './icones/badge-96.png'
];
var DADOS = BibliaNT.LIVROS.map(function (l) { return './data/nt/' + l.id + '.json'; });

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(CASCA.concat(DADOS)); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSAO; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (new URL(req.url).pathname.indexOf('/api/') !== -1) return;
  // Cache primeiro; atualiza em segundo plano.
  e.respondWith(caches.open(VERSAO).then(function (cache) {
    return cache.match(req, { ignoreSearch: true }).then(function (hit) {
      var rede = fetch(req).then(function (res) {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(function () { return hit; });
      return hit || rede;
    });
  }));
});

/* ---------- Lembretes ---------- */

function horaAtual() {
  var d = new Date();
  return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
}

function montarMensagem(fallback) {
  return Promise.all([KV.get('config'), KV.get('lidos')]).then(function (r) {
    var cfg = r[0], lidos = r[1] || {};
    if (!cfg) return fallback;
    return BibliaNT.mensagemDoDia(cfg, lidos, BibliaNT.dataLocal());
  });
}

function mostrar(msg, hoje) {
  return self.registration.showNotification(msg.titulo, {
    body: msg.corpo,
    tag: 'leitura-' + hoje,
    renotify: true,
    icon: './icones/icone-192.png',
    badge: './icones/badge-96.png',
    data: { url: msg.url },
    actions: [{ action: 'ler', title: 'Ler agora' }]
  }).then(function () { return KV.set('ultimoLembrete', hoje); });
}

/** Mostra o lembrete se já passou do horário e ainda não foi mostrado hoje. */
function verificarLembrete() {
  return KV.get('config').then(function (cfg) {
    if (!cfg || !cfg.lembrete || !cfg.lembrete.ativo) return;
    var hoje = BibliaNT.dataLocal();
    if (horaAtual() < cfg.lembrete.hora) return;
    return KV.get('ultimoLembrete').then(function (ult) {
      if (ult === hoje) return;
      return montarMensagem(null).then(function (msg) { if (msg) return mostrar(msg, hoje); });
    });
  });
}

// Chrome/Edge (app instalado): sincronização periódica em segundo plano.
self.addEventListener('periodicsync', function (e) {
  if (e.tag === 'lembrete-diario') e.waitUntil(verificarLembrete());
});

// Servidor de notificações (Web Push), se configurado.
self.addEventListener('push', function (e) {
  var payload = {};
  try { payload = e.data ? e.data.json() : {}; } catch (err) { payload = { titulo: 'Leitura de hoje', corpo: e.data && e.data.text() }; }
  var fallback = { titulo: payload.titulo || 'Leitura de hoje', corpo: payload.corpo || 'Abra o app para a leitura do dia.', url: payload.url || './#inicio' };
  var hoje = BibliaNT.dataLocal();
  e.waitUntil(montarMensagem(fallback).then(function (msg) { return mostrar(msg || fallback, hoje); }));
});

// Mensagens da página: verificar agora ou mostrar um teste.
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.tipo === 'verificar') e.waitUntil(verificarLembrete());
  if (d.tipo === 'testar') {
    e.waitUntil(montarMensagem({ titulo: 'Leitura de hoje', corpo: 'Teste de lembrete', url: './#inicio' }).then(function (msg) {
      return self.registration.showNotification(msg.titulo, {
        body: msg.corpo, tag: 'teste', icon: './icones/icone-192.png', badge: './icones/badge-96.png', data: { url: msg.url }
      });
    }));
  }
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var destino = new URL((e.notification.data && e.notification.data.url) || './#inicio', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (lista) {
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].url.indexOf(self.registration.scope) === 0 && 'focus' in lista[i]) {
        lista[i].postMessage({ tipo: 'abrir', url: destino });
        return lista[i].focus();
      }
    }
    return self.clients.openWindow(destino);
  }));
});
