/*
 * Lembretes diários de leitura.
 *
 * Um navegador sozinho não consegue acordar um site fechado num horário exato,
 * por isso o app combina várias técnicas (usa todas as que o aparelho suportar):
 *  1. Timer enquanto o app está aberto (mesmo em segundo plano numa aba).
 *  2. Periodic Background Sync (Chrome/Edge com o app instalado).
 *  3. Notification Triggers (agendamento local, onde existir).
 *  4. Web Push, quando o app é servido pelo servidor incluído (server/), que
 *     envia a notificação no horário exato, inclusive com o app fechado e no iPhone.
 *  5. Exportação para a agenda do celular (.ics), com alarme diário e o texto
 *     da leitura de cada dia: funciona em qualquer aparelho, sem internet.
 */
(function (root) {
  'use strict';
  var P = root.BibliaNT;
  var timer = null;

  /** Container de service workers, ou null quando indisponível (ex.: página isolada). */
  function containerSW() { try { return navigator.serviceWorker || null; } catch (e) { return null; } }
  /** Promessa do registro ativo; rejeita se não houver service worker. */
  function swPronto() { var c = containerSW(); return c ? c.ready : Promise.reject(new Error('sem service worker')); }
  function suportaNotificacao() { return 'Notification' in root && !!containerSW(); }

  function pedirPermissao() {
    if (!suportaNotificacao()) return Promise.resolve('indisponivel');
    if (Notification.permission === 'granted') return Promise.resolve('granted');
    return Notification.requestPermission();
  }

  function proximaOcorrencia(hora, base) {
    var hm = hora.split(':').map(Number);
    var d = new Date(base || Date.now());
    var alvo = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hm[0], hm[1], 0, 0);
    if (alvo <= d) alvo.setDate(alvo.getDate() + 1);
    return alvo;
  }

  function enviarAoSW(msg) {
    return swPronto().then(function (reg) {
      if (reg.active) reg.active.postMessage(msg);
    }).catch(function () {});
  }

  /** 1. Timer local enquanto a página existir. */
  function agendarTimer(cfg) {
    clearTimeout(timer);
    if (!cfg.lembrete || !cfg.lembrete.ativo) return;
    var ms = proximaOcorrencia(cfg.lembrete.hora) - Date.now();
    // setTimeout não aceita prazos muito longos; reavalia a cada 6 h no máximo.
    timer = setTimeout(function () {
      enviarAoSW({ tipo: 'verificar' });
      agendarTimer(cfg);
    }, Math.min(ms + 1000, 6 * 3600 * 1000));
  }

  /** 2. Periodic Background Sync. */
  function registrarSyncPeriodico(ativo) {
    return swPronto().then(function (reg) {
      if (!('periodicSync' in reg)) return false;
      if (!ativo) return reg.periodicSync.unregister('lembrete-diario').then(function () { return false; });
      return navigator.permissions.query({ name: 'periodic-background-sync' }).then(function (st) {
        if (st.state !== 'granted') return false;
        return reg.periodicSync.register('lembrete-diario', { minInterval: 60 * 60 * 1000 }).then(function () { return true; });
      });
    }).catch(function () { return false; });
  }

  /** 3. Notification Triggers (experimental). Agenda os próximos 14 dias. */
  function agendarTriggers(cfg, lidos) {
    if (!suportaNotificacao() || !('showTrigger' in Notification.prototype) || typeof root.TimestampTrigger !== 'function') {
      return Promise.resolve(false);
    }
    return swPronto().then(function (reg) {
      return reg.getNotifications({ includeTriggered: false }).then(function (ns) {
        ns.forEach(function (n) { if (n.tag && n.tag.indexOf('agendada-') === 0) n.close(); });
        if (!cfg.lembrete || !cfg.lembrete.ativo) return false;
        var plano = P.montarPlano(cfg.capsPorDia);
        var base = P.indiceDoDia(cfg, lidos, P.dataLocal());
        var quando = proximaOcorrencia(cfg.lembrete.hora);
        var jobs = [];
        for (var k = 0; k < 14 && base + k < plano.length; k++) {
          var t = new Date(quando.getTime()); t.setDate(t.getDate() + k);
          var dia = plano[base + k];
          var r = dia.leituras[0];
          jobs.push(reg.showNotification('Leitura de hoje · Dia ' + dia.dia + ' de ' + plano.length, {
            tag: 'agendada-' + P.dataLocal(t), body: P.textoDoDia(dia), icon: './icones/icone-192.png',
            badge: './icones/badge-96.png', data: { url: './#ler-' + r.livro + '-' + r.cap },
            showTrigger: new root.TimestampTrigger(t.getTime())
          }));
        }
        return Promise.all(jobs).then(function () { return true; });
      });
    }).catch(function () { return false; });
  }

  /* ---------- 4. Web Push (servidor opcional) ---------- */

  function base64ParaUint8(b64) {
    var pad = '='.repeat((4 - b64.length % 4) % 4);
    var raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  var chavePush;
  function servidorPush() {
    if (chavePush !== undefined) return Promise.resolve(chavePush);
    return fetch('./api/push/chave', { cache: 'no-store' }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (j) { chavePush = j && j.chave ? j.chave : null; return chavePush; })
      .catch(function () { chavePush = null; return null; });
  }

  function sincronizarPush(cfg, lidos) {
    if (!('PushManager' in root)) return Promise.resolve(false);
    return servidorPush().then(function (chave) {
      if (!chave) return false;
      return swPronto().then(function (reg) {
        return reg.pushManager.getSubscription().then(function (sub) {
          if (!cfg.lembrete || !cfg.lembrete.ativo) {
            if (!sub) return false;
            return fetch('./api/push/cancelar', {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint })
            }).catch(function () {}).then(function () { return sub.unsubscribe(); }).then(function () { return false; });
          }
          var pronto = sub ? Promise.resolve(sub) : reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ParaUint8(chave) });
          return pronto.then(function (s) {
            return fetch('./api/push/assinar', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                assinatura: s.toJSON(), hora: cfg.lembrete.hora,
                fuso: Intl.DateTimeFormat().resolvedOptions().timeZone,
                capsPorDia: cfg.capsPorDia, modo: cfg.modo, inicio: cfg.inicio,
                indice: P.indiceDoDia(cfg, lidos, P.dataLocal())
              })
            }).then(function (r) { return r.ok; });
          });
        });
      });
    }).catch(function () { return false; });
  }

  /* ---------- 5. Agenda (.ics) ---------- */

  function icsEscape(s) { return String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1'); }
  function dobrar(linha) {
    // Linhas de no máximo 75 octetos (RFC 5545).
    var out = [], atual = '', bytes = 0;
    for (var ch of linha) {
      var b = unescape(encodeURIComponent(ch)).length;
      if (bytes + b > (out.length ? 74 : 75)) { out.push(atual); atual = ''; bytes = 0; }
      atual += ch; bytes += b;
    }
    out.push(atual);
    return out.join('\r\n ');
  }
  function fmtData(d) {
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + 'T' + p(d.getHours()) + p(d.getMinutes()) + '00';
  }

  /** Gera um calendário com um evento por dia restante do plano, a partir de hoje. */
  function gerarICS(cfg, lidos, urlApp) {
    var plano = P.montarPlano(cfg.capsPorDia);
    var ini = P.indiceDoDia(cfg, lidos, P.dataLocal());
    var hm = (cfg.lembrete && cfg.lembrete.hora ? cfg.lembrete.hora : '07:00').split(':').map(Number);
    var hoje = new Date();
    var agora = new Date();
    var primeiro = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), hm[0], hm[1]);
    if (primeiro < agora) primeiro.setDate(primeiro.getDate() + 1);
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Novo Testamento Catolico//Plano de leitura//PT', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Leitura do Novo Testamento'];
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    for (var i = ini, k = 0; i < plano.length; i++, k++) {
      var dia = plano[i];
      var d = new Date(primeiro.getTime()); d.setDate(d.getDate() + k);
      var fim = new Date(d.getTime() + 20 * 60000);
      var r = dia.leituras[0];
      var link = urlApp + '#ler-' + r.livro + '-' + r.cap;
      var desc = P.textoDoDia(dia) + '\n' + P.FASES[dia.fase].nome + '\n\nAbrir no app: ' + link;
      L.push('BEGIN:VEVENT',
        'UID:nt-' + cfg.capsPorDia + '-' + dia.dia + '-' + fmtData(d) + '@novo-testamento',
        'DTSTAMP:' + stamp,
        'DTSTART:' + fmtData(d), 'DTEND:' + fmtData(fim),
        dobrar('SUMMARY:' + icsEscape('📖 ' + P.textoDoDia(dia))),
        dobrar('DESCRIPTION:' + icsEscape(desc)),
        dobrar('URL:' + link),
        'BEGIN:VALARM', 'ACTION:DISPLAY', dobrar('DESCRIPTION:' + icsEscape('Leitura de hoje: ' + P.textoDoDia(dia))), 'TRIGGER:PT0M', 'END:VALARM',
        'END:VEVENT');
    }
    L.push('END:VCALENDAR');
    return L.join('\r\n') + '\r\n';
  }

  /** Reaplica todas as técnicas disponíveis com a configuração atual. */
  function aplicar(cfg, lidos) {
    agendarTimer(cfg);
    var ativo = !!(cfg.lembrete && cfg.lembrete.ativo);
    return Promise.all([
      registrarSyncPeriodico(ativo),
      agendarTriggers(cfg, lidos),
      sincronizarPush(cfg, lidos)
    ]).then(function (r) { return { sync: r[0], triggers: r[1], push: r[2] }; });
  }

  function testar() { return enviarAoSW({ tipo: 'testar' }); }

  root.Lembretes = {
    suportaNotificacao: suportaNotificacao, containerSW: containerSW, pedirPermissao: pedirPermissao, aplicar: aplicar,
    testar: testar, gerarICS: gerarICS, servidorPush: servidorPush, verificar: function () { return enviarAoSW({ tipo: 'verificar' }); }
  };
})(typeof self !== 'undefined' ? self : this);
