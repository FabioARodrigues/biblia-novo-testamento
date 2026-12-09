/* Novo Testamento · Bíblia Católica — interface do aplicativo. */
(function () {
  'use strict';
  var P = window.BibliaNT, KV = window.KV, L = window.Lembretes;
  var tela = document.getElementById('tela');
  var tituloEl = document.getElementById('titulo');
  var btnVoltar = document.getElementById('btn-voltar');

  var PADRAO = {
    capsPorDia: 1, modo: 'progresso', inicio: P.dataLocal(),
    lembrete: { ativo: false, hora: '07:00' },
    fonte: 1, tema: 'auto', porLinha: false
  };
  var estado = { cfg: null, lidos: {}, posicao: null };
  var cacheLivros = {}, carregando = {};
  var capDownloads = null;   // capacidade de downloads quando aberto como artefato do Claude
  var semServiceWorker = !L.containerSW();

  /* ---------- Utilidades ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  var ICON_CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var ICON_SETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  var ICON_SINO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 00-6 6v4l-2 3h16l-2-3V9a6 6 0 00-6-6zM10 19a2 2 0 004 0"/></svg>';

  var avisoTimer;
  function aviso(msg) {
    var el = document.getElementById('aviso');
    el.textContent = msg; el.hidden = false;
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(function () { el.hidden = true; }, 3200);
  }

  function carregarLivro(id) {
    if (cacheLivros[id]) return Promise.resolve(cacheLivros[id]);
    // Carrega por <script> (e não por fetch) para funcionar também em páginas isoladas.
    if (carregando[id]) return carregando[id];
    carregando[id] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'data/nt/' + id + '.js';
      s.onload = function () {
        var d = window.NT_DADOS && window.NT_DADOS[id];
        if (d) { cacheLivros[id] = d; resolve(d); } else { delete carregando[id]; reject(new Error('Falha ao carregar ' + id)); }
      };
      s.onerror = function () { delete carregando[id]; s.remove(); reject(new Error('Falha ao carregar ' + id)); };
      document.head.appendChild(s);
    });
    return carregando[id];
  }

  function salvarCfg() { return KV.set('config', estado.cfg); }
  function salvarLidos() { return KV.set('lidos', estado.lidos); }

  function lido(livro, cap) { return !!estado.lidos[P.chave(livro, cap)]; }
  function marcar(livro, cap, valor) {
    var k = P.chave(livro, cap);
    if (valor) estado.lidos[k] = Date.now(); else delete estado.lidos[k];
    return salvarLidos().then(function () { L.aplicar(estado.cfg, estado.lidos); });
  }

  function aplicarAparencia() {
    var cfg = estado.cfg;
    var escuro = cfg.tema === 'escuro' || (cfg.tema === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.tema = escuro ? 'escuro' : 'claro';
    document.querySelector('meta[name="theme-color"]').content = escuro ? '#2a1519' : '#6e1a26';
    document.documentElement.style.setProperty('--leitura', (1.18 * cfg.fonte).toFixed(3) + 'rem');
  }

  function totalLidos() { return Object.keys(estado.lidos).length; }
  function lidosNoLivro(l) { var n = 0; for (var c = 1; c <= l.caps; c++) if (lido(l.id, c)) n++; return n; }

  function definirTopo(titulo, voltar) {
    tituloEl.textContent = titulo;
    document.title = titulo === 'Novo Testamento' ? 'Novo Testamento · Bíblia Católica' : titulo + ' · Novo Testamento';
    btnVoltar.hidden = !voltar;
    btnVoltar.onclick = voltar ? function () { location.hash = voltar; } : null;
  }

  function marcarAba(nome) {
    $$('.abas a').forEach(function (a) { a.classList.toggle('ativa', a.dataset.aba === nome); });
  }

  /* ---------- Tela: Hoje ---------- */
  function telaHoje() {
    definirTopo('Novo Testamento'); marcarAba('hoje');
    var cfg = estado.cfg;
    var plano = P.montarPlano(cfg.capsPorDia);
    var i = P.indiceDoDia(cfg, estado.lidos, P.dataLocal());
    var total = P.SEQUENCIA.length;
    var pct = Math.round(100 * totalLidos() / total);
    var h = '';

    if (i >= plano.length) {
      h += '<section class="cartao cartao-hoje"><p class="sobre-titulo">Plano concluído</p><h2>Você leu todo o Novo Testamento!</h2>' +
        '<p class="mudo">"Lâmpada para os meus pés é a tua palavra." Você pode reler qualquer livro ou recomeçar o plano em Lembrete › Plano de leitura.</p></section>';
    } else {
      var dia = plano[i];
      var feitoHoje = dia.leituras.every(function (r) { return lido(r.livro, r.cap); });
      h += '<section class="cartao cartao-hoje">' +
        '<p class="sobre-titulo">Leitura sugerida para hoje</p>' +
        '<h2>Dia ' + dia.dia + ' de ' + plano.length + '</h2>' +
        '<p class="mudo pequeno">' + esc(P.FASES[dia.fase].nome) + '</p>' +
        '<ul class="leituras">' + dia.leituras.map(function (r) {
          var l = P.POR_ID[r.livro];
          return '<li><a href="#ler-' + r.livro + '-' + r.cap + '"><span class="abrev">' + l.abrev + '</span>' +
            esc(P.referencia(r)) + (lido(r.livro, r.cap) ? '<span class="check">' + ICON_CHECK + '</span>' : '') + '</a></li>';
        }).join('') + '</ul>' +
        '<div class="acoes">' +
        '<a class="btn" href="#ler-' + dia.leituras[0].livro + '-' + dia.leituras[0].cap + '">Ler agora</a>' +
        '<button class="btn ' + (feitoHoje ? 'feito' : 'secundario') + '" id="btn-concluir">' + (feitoHoje ? ICON_CHECK + ' Leitura concluída' : 'Marcar como lida') + '</button>' +
        '</div></section>';
    }

    var lemb = cfg.lembrete.ativo
      ? '<a class="chip ok" href="#ajustes">' + ICON_SINO + 'Lembrete diário às ' + esc(cfg.lembrete.hora) + '</a>'
      : '<a class="chip" href="#ajustes">' + ICON_SINO + 'Ativar lembrete diário</a>';

    h += '<section class="cartao"><p class="sobre-titulo">Seu progresso</p>' +
      '<div class="barra" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
      '<p class="pequeno mudo">' + totalLidos() + ' de ' + total + ' capítulos lidos (' + pct + '%)</p>' +
      '<div class="acoes">' + lemb + '</div></section>';

    if (estado.posicao) {
      var lp = P.POR_ID[estado.posicao.livro];
      if (lp) {
        h += '<section class="cartao"><p class="sobre-titulo">Continuar de onde parou</p>' +
          '<ul class="leituras"><li><a href="#ler-' + lp.id + '-' + estado.posicao.cap + (estado.posicao.v ? '-' + estado.posicao.v : '') + '"><span class="abrev">' + lp.abrev + '</span>' +
          esc(lp.nome + ' ' + estado.posicao.cap + (estado.posicao.v ? ', ' + estado.posicao.v : '')) + '</a></li></ul></section>';
      }
    }

    h += '<section class="cartao"><p class="sobre-titulo">Sobre o plano</p>' +
      '<p class="pequeno">Leitura <strong>cronológica</strong> do Novo Testamento: primeiro a vida de Cristo nos quatro Evangelhos; depois os Atos dos Apóstolos, com cada carta inserida no momento da história da Igreja em que foi escrita; por fim, os escritos de São João. <a href="#plano">Ver o plano completo</a>.</p></section>';

    tela.innerHTML = h;
    var b = $('#btn-concluir');
    if (b) b.onclick = function () {
      var dia = plano[i];
      var todos = dia.leituras.every(function (r) { return lido(r.livro, r.cap); });
      dia.leituras.forEach(function (r) { var k = P.chave(r.livro, r.cap); if (todos) delete estado.lidos[k]; else estado.lidos[k] = Date.now(); });
      salvarLidos().then(function () {
        L.aplicar(estado.cfg, estado.lidos);
        aviso(todos ? 'Leitura desmarcada.' : 'Leitura de hoje concluída. Deus seja louvado!');
        telaHoje();
      });
    };
  }

  /* ---------- Tela: Livros ---------- */
  function telaLivros() {
    definirTopo('Livros'); marcarAba('livros');
    var h = '<p class="mudo pequeno">27 livros do Novo Testamento, na ordem e divisão da Igreja Católica.</p>';
    P.GRUPOS.forEach(function (g) {
      var livros = P.LIVROS.filter(function (l) { return l.grupo === g.id; });
      h += '<section class="grupo"><h2>' + esc(g.nome) + '</h2><p>' + esc(g.desc) + '</p><ul class="lista-livros">';
      livros.forEach(function (l) {
        var n = lidosNoLivro(l);
        h += '<li><a href="#livro-' + l.id + '"><span class="sigla">' + l.abrev + '</span><span><span class="nome">' + esc(l.nome) + '</span><br>' +
          '<span class="info">' + l.caps + (l.caps > 1 ? ' capítulos' : ' capítulo') + (n ? ' · ' + n + ' lido' + (n > 1 ? 's' : '') : '') + '</span></span>' +
          (n ? '<span class="mini-barra" aria-hidden="true"><i style="width:' + Math.round(100 * n / l.caps) + '%"></i></span>' : '<span class="seta">' + ICON_SETA + '</span>') +
          '</a></li>';
      });
      h += '</ul></section>';
    });
    tela.innerHTML = h;
  }

  /* ---------- Tela: Livro (capítulos) ---------- */
  function telaLivro(id) {
    var l = P.POR_ID[id];
    if (!l) return telaNaoEncontrada();
    definirTopo(l.nome, '#livros'); marcarAba('livros');
    var g = P.GRUPOS.filter(function (x) { return x.id === l.grupo; })[0];
    var h = '<div class="leitor-cab"><p class="sobre-titulo">' + esc(g.nome) + '</p><h1>' + esc(l.titulo) + '</h1>' +
      '<p class="mudo pequeno">' + l.caps + (l.caps > 1 ? ' capítulos' : ' capítulo') + ' · ' + l.versos.reduce(function (a, b) { return a + b; }, 0) + ' versículos</p></div>' +
      '<section class="cartao"><h2>Capítulos</h2><div class="grade">';
    for (var c = 1; c <= l.caps; c++) {
      h += '<a href="#ler-' + l.id + '-' + c + '" class="' + (lido(l.id, c) ? 'lido' : '') + '" aria-label="Capítulo ' + c + (lido(l.id, c) ? ', lido' : '') + '">' + c + '</a>';
    }
    h += '</div></section>';
    tela.innerHTML = h;
  }

  /* ---------- Tela: Leitor ---------- */
  var selecionados = [];
  function telaLer(id, cap, verso) {
    var l = P.POR_ID[id];
    cap = parseInt(cap, 10);
    if (!l || !(cap >= 1 && cap <= l.caps)) return telaNaoEncontrada();
    definirTopo(l.nome + ' ' + cap, '#livro-' + id); marcarAba('livros');
    tela.innerHTML = '<p class="carregando">Carregando…</p>';
    selecionados = [];
    removerBarraSel();
    carregarLivro(id).then(function (d) {
      var versos = d.capitulos[cap - 1];
      var feito = lido(id, cap);
      var h = '<div class="leitor-cab"><p class="sobre-titulo">' + esc(l.titulo) + '</p>' +
        '<div class="cap" aria-label="Capítulo ' + cap + '">' + cap + '</div>' +
        '<p class="mudo pequeno">' + versos.length + ' versículos</p>' +
        '<div class="ferramentas">' +
        '<button class="btn discreto" id="btn-versos">Ir ao versículo</button>' +
        '<button class="btn discreto" id="btn-menor" aria-label="Diminuir letra">A−</button>' +
        '<button class="btn discreto" id="btn-maior" aria-label="Aumentar letra">A+</button>' +
        '<button class="btn discreto" id="btn-linha">' + (estado.cfg.porLinha ? 'Texto corrido' : 'Um por linha') + '</button>' +
        '</div></div>' +
        '<section class="cartao" id="painel-versos" hidden><h2>Versículos</h2><div class="grade versos">' +
        versos.map(function (_, i) { return '<button data-ir="' + (i + 1) + '">' + (i + 1) + '</button>'; }).join('') +
        '</div></section>' +
        '<article class="texto' + (estado.cfg.porLinha ? ' por-linha' : '') + '" lang="pt">' +
        versos.map(function (t, i) { return '<span class="v" id="v' + (i + 1) + '" data-v="' + (i + 1) + '"><sup>' + (i + 1) + '</sup>' + esc(t) + ' </span>'; }).join('') +
        '</article>' +
        '<div class="acoes" style="justify-content:center"><button class="btn ' + (feito ? 'feito' : 'secundario') + '" id="btn-lido">' +
        (feito ? ICON_CHECK + ' Capítulo lido' : 'Marcar capítulo como lido') + '</button></div>' +
        '<div class="navcap">' + navCap(l, cap) + '</div>' +
        '<p class="rodape">Tradução do Pe. Antônio Pereira de Figueiredo (domínio público).</p>';
      tela.innerHTML = h;

      $('#btn-versos').onclick = function () { var p = $('#painel-versos'); p.hidden = !p.hidden; };
      $$('#painel-versos [data-ir]').forEach(function (b) {
        b.onclick = function () { $('#painel-versos').hidden = true; irVerso(+b.dataset.ir); history.replaceState(null, '', '#ler-' + id + '-' + cap + '-' + b.dataset.ir); };
      });
      $('#btn-menor').onclick = function () { mudarFonte(-0.08); };
      $('#btn-maior').onclick = function () { mudarFonte(0.08); };
      $('#btn-linha').onclick = function () {
        estado.cfg.porLinha = !estado.cfg.porLinha; salvarCfg();
        $('.texto').classList.toggle('por-linha', estado.cfg.porLinha);
        this.textContent = estado.cfg.porLinha ? 'Texto corrido' : 'Um por linha';
      };
      $('#btn-lido').onclick = function () {
        var novo = !lido(id, cap);
        marcar(id, cap, novo).then(function () {
          var b = $('#btn-lido');
          b.className = 'btn ' + (novo ? 'feito' : 'secundario');
          b.innerHTML = novo ? ICON_CHECK + ' Capítulo lido' : 'Marcar capítulo como lido';
          if (novo) aviso(l.nome + ' ' + cap + ' marcado como lido.');
        });
      };
      $$('.texto .v').forEach(function (el) {
        el.onclick = function () { alternarSel(l, cap, +el.dataset.v, el); };
      });

      estado.posicao = { livro: id, cap: cap, v: verso ? +verso : null };
      KV.set('posicao', estado.posicao);
      if (verso) irVerso(+verso); else window.scrollTo(0, 0);
    }).catch(function (erro) {
      console.error('Erro ao abrir o capítulo', erro);
      tela.innerHTML = '<section class="cartao"><h2>Não foi possível abrir este capítulo</h2><p class="mudo">Verifique a conexão e tente novamente.</p></section>';
    });
  }

  function navCap(l, cap) {
    var idx = l.ordem, ant = '', prox = '';
    if (cap > 1) ant = '#ler-' + l.id + '-' + (cap - 1);
    else if (idx > 0) { var la = P.LIVROS[idx - 1]; ant = '#ler-' + la.id + '-' + la.caps; }
    if (cap < l.caps) prox = '#ler-' + l.id + '-' + (cap + 1);
    else if (idx < P.LIVROS.length - 1) prox = '#ler-' + P.LIVROS[idx + 1].id + '-1';
    function rot(h) { var m = h.match(/#ler-([^-]+)-(\d+)/); return P.POR_ID[m[1]].abrev + ' ' + m[2]; }
    return (ant ? '<a class="btn discreto" href="' + ant + '">‹ ' + rot(ant) + '</a>' : '<span></span>') +
      (prox ? '<a class="btn discreto" href="' + prox + '">' + rot(prox) + ' ›</a>' : '<span></span>');
  }

  function irVerso(n) {
    var el = document.getElementById('v' + n);
    if (!el) return;
    el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    el.classList.remove('alvo'); void el.offsetWidth; el.classList.add('alvo');
  }

  function mudarFonte(delta) {
    estado.cfg.fonte = Math.max(0.8, Math.min(1.8, +(estado.cfg.fonte + delta).toFixed(2)));
    salvarCfg(); aplicarAparencia();
  }

  function alternarSel(l, cap, v, el) {
    var i = selecionados.indexOf(v);
    if (i >= 0) { selecionados.splice(i, 1); el.classList.remove('sel'); }
    else { selecionados.push(v); el.classList.add('sel'); }
    selecionados.sort(function (a, b) { return a - b; });
    if (!selecionados.length) return removerBarraSel();
    var barra = $('.barra-sel');
    if (!barra) {
      barra = document.createElement('div'); barra.className = 'barra-sel';
      document.body.appendChild(barra);
    }
    var ref = l.abrev + ' ' + cap + ',' + faixa(selecionados);
    var texto = selecionados.map(function (n) { return n + ' ' + cacheLivros[l.id].capitulos[cap - 1][n - 1]; }).join(' ');
    var completo = '"' + texto + '" (' + l.nome + ' ' + cap + ',' + faixa(selecionados) + ')';
    barra.innerHTML = '<span>' + esc(ref) + '</span>' +
      '<button data-a="copiar">Copiar</button>' +
      '<button data-a="partilhar">Partilhar</button>' +
      '<a class="botao-link" href="https://wa.me/?text=' + encodeURIComponent(completo) + '" target="_blank" rel="noopener">WhatsApp</a>' +
      '<button data-a="limpar" aria-label="Limpar seleção">✕</button>';
    barra.onclick = function (e) {
      var a = e.target.dataset.a; if (!a) return;
      if (a === 'copiar') {
        copiarTexto(completo).then(function () { aviso('Versículos copiados.'); limparSel(); }, function () { aviso('Não foi possível copiar.'); });
      } else if (a === 'partilhar') {
        // A partilha do sistema pode estar indisponível ou bloqueada (ex.: dentro de um artefato).
        var tentativa;
        try { tentativa = navigator.share ? navigator.share({ title: ref, text: completo }) : Promise.reject(new Error('sem share')); }
        catch (err) { tentativa = Promise.reject(err); }
        tentativa.then(limparSel, function (err) {
          if (err && err.name === 'AbortError') return; // a pessoa cancelou
          copiarTexto(completo).then(function () {
            aviso('Texto copiado. Cole no aplicativo em que quer partilhar, ou use o botão WhatsApp.');
          }, function () { aviso('Partilha indisponível aqui. Use o botão WhatsApp.'); });
        });
      } else if (a === 'limpar') {
        limparSel();
      }
    };
  }
  function limparSel() {
    $$('.v.sel').forEach(function (x) { x.classList.remove('sel'); }); selecionados = []; removerBarraSel();
  }
  /** Copia texto para a área de transferência, com alternativa para navegadores restritos. */
  function copiarTexto(t) {
    function antigo() {
      return new Promise(function (resolve, reject) {
        var ta = document.createElement('textarea');
        ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        ta.remove();
        if (ok) resolve(); else reject(new Error('cópia recusada'));
      });
    }
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).catch(antigo); } catch (e) { /* usa o método antigo */ }
    return antigo();
  }
  function faixa(ns) {
    var partes = [], ini = ns[0], ant = ns[0];
    for (var i = 1; i <= ns.length; i++) {
      if (ns[i] === ant + 1) { ant = ns[i]; continue; }
      partes.push(ini === ant ? String(ini) : ini + '-' + ant);
      ini = ant = ns[i];
    }
    return partes.join('.');
  }
  function removerBarraSel() { var b = $('.barra-sel'); if (b) b.remove(); }

  /* ---------- Tela: Plano ---------- */
  function telaPlano() {
    definirTopo('Plano de leitura'); marcarAba('plano');
    var cfg = estado.cfg;
    var plano = P.montarPlano(cfg.capsPorDia);
    var hoje = P.indiceDoDia(cfg, estado.lidos, P.dataLocal());
    var h = '<section class="cartao"><p class="sobre-titulo">Plano cronológico</p><h2>O Novo Testamento em ' + plano.length + ' dias</h2>' +
      '<p class="pequeno">' + cfg.capsPorDia + (cfg.capsPorDia > 1 ? ' capítulos' : ' capítulo') + ' por dia. ' +
      (cfg.modo === 'calendario' ? 'O dia sugerido segue o calendário, a partir de ' + formatarData(cfg.inicio) + '.' : 'O dia sugerido é sempre o próximo que você ainda não concluiu, sem atrasos acumulados.') +
      ' <a href="#ajustes">Alterar</a></p>' +
      '<details class="nota"><summary>Por que esta ordem?</summary><p>A Igreja não prescreve um único roteiro cronológico, mas a tradição católica de leitura da Bíblia pela História da Salvação ' +
      '(como fazem os planos cronológicos de estudo bíblico católico) lê o Novo Testamento acompanhando os acontecimentos: primeiro a vida de Cristo; depois a vida da Igreja nascente nos Atos dos Apóstolos, ' +
      'parando para ler cada carta no momento em que, segundo a tradição, foi escrita; e por fim os escritos de São João, os últimos do Novo Testamento. ' +
      'Os Evangelhos seguem a ordem da Igreja (Mateus, Marcos, Lucas e João), que é também a ordem tradicional em que foram escritos.</p></details></section>';
    P.FASES.forEach(function (f, fi) {
      var dias = plano.filter(function (d) { return d.fase === fi; });
      h += '<section class="fase"><h2>' + (fi + 1) + '. ' + esc(f.nome) + ' <small>Dias ' + dias[0].dia + '–' + dias[dias.length - 1].dia + '</small></h2><p>' + esc(f.desc) + '</p><ul class="dias">';
      dias.forEach(function (d) {
        var ok = d.leituras.every(function (r) { return lido(r.livro, r.cap); });
        var r0 = d.leituras[0];
        h += '<li class="' + (d.dia - 1 === hoje ? 'hoje' : '') + '" id="dia-' + d.dia + '"><span class="num">Dia ' + d.dia + '</span>' +
          '<a href="#ler-' + r0.livro + '-' + r0.cap + '">' + esc(P.textoDoDia(d)) + '</a>' +
          '<button class="marcar' + (ok ? ' on' : '') + '" data-dia="' + (d.dia - 1) + '" aria-pressed="' + ok + '" aria-label="Marcar dia ' + d.dia + ' como lido">' + ICON_CHECK + '</button></li>';
      });
      h += '</ul></section>';
    });
    tela.innerHTML = h;
    $$('.marcar').forEach(function (b) {
      b.onclick = function () {
        var d = plano[+b.dataset.dia];
        var ok = !b.classList.contains('on');
        d.leituras.forEach(function (r) { var k = P.chave(r.livro, r.cap); if (ok) estado.lidos[k] = Date.now(); else delete estado.lidos[k]; });
        b.classList.toggle('on', ok); b.setAttribute('aria-pressed', ok);
        salvarLidos().then(function () { L.aplicar(estado.cfg, estado.lidos); });
      };
    });
    var atual = document.getElementById('dia-' + (hoje + 1));
    if (atual) setTimeout(function () { atual.scrollIntoView({ block: 'center' }); }, 30);
  }

  function formatarData(iso) { var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }

  /* ---------- Tela: Lembrete e ajustes ---------- */
  function telaAjustes() {
    definirTopo('Lembrete e ajustes'); marcarAba('ajustes');
    var cfg = estado.cfg;
    var perm = L.suportaNotificacao() ? Notification.permission : 'indisponivel';
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var instalado = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    var msg = P.mensagemDoDia(cfg, estado.lidos, P.dataLocal());

    var h = '<section class="cartao"><p class="sobre-titulo">Lembrete diário</p><h2>Lembrar de ler todos os dias</h2>' +
      '<div class="campo"><label for="lemb-ativo">Ativar lembrete<span class="ajuda">Notificação com o livro, capítulo e versículos do dia.</span></label>' +
      '<span class="interruptor"><input type="checkbox" id="lemb-ativo"' + (cfg.lembrete.ativo ? ' checked' : '') + '><span></span></span></div>' +
      '<div class="campo"><label for="lemb-hora">Horário<span class="ajuda">Escolha a hora do lembrete.</span></label>' +
      '<input type="time" id="lemb-hora" value="' + esc(cfg.lembrete.hora) + '" required></div>' +
      '<div class="nota"><strong>Prévia:</strong> ' + esc(msg.titulo) + ' — ' + esc(msg.corpo.replace('\n', ' · ')) + '</div>' +
      '<div class="acoes"><button class="btn discreto" id="btn-testar">Enviar notificação de teste</button></div>' +
      '<ul class="estado" id="estado-lembrete"><li>Verificando recursos do aparelho…</li></ul>' +
      (ios && !instalado ? '<div class="nota"><strong>iPhone/iPad:</strong> para receber notificações, toque em Compartilhar › <em>Adicionar à Tela de Início</em> e abra o app pelo ícone (iOS 16.4 ou mais recente).</div>' : '') +
      (semServiceWorker ? '<div class="nota"><strong>Pré-visualização:</strong> aqui as notificações do navegador não estão disponíveis. Elas funcionam quando o app é aberto pelo endereço onde ele está hospedado (GitHub Pages ou o servidor incluído). Enquanto isso, use "Adicionar à agenda" abaixo.</div>' : '') +
      (perm === 'denied' ? '<div class="nota"><strong>Notificações bloqueadas.</strong> Libere as notificações deste site nas configurações do navegador.</div>' : '') +
      '</section>';

    h += '<section class="cartao"><p class="sobre-titulo">Lembrete pela agenda do celular</p><h2>Adicionar à agenda</h2>' +
      '<p class="pequeno">A forma mais garantida em qualquer aparelho: baixe um calendário com um evento por dia, no horário escolhido, já com a leitura de cada dia (livro, capítulo e versículos) e um alarme. Abra o arquivo no celular para importar na Agenda do Google, do iPhone ou do Outlook.</p>' +
      '<div class="acoes"><button class="btn secundario" id="btn-ics">Baixar calendário (.ics)</button></div>' +
      '<p class="pequeno mudo">Se você mudar o horário ou o ritmo de leitura, baixe de novo e apague o calendário anterior.</p></section>';

    h += '<section class="cartao"><p class="sobre-titulo">Plano de leitura</p>' +
      '<div class="campo"><label for="caps">Capítulos por dia<span class="ajuda">Define a duração do plano.</span></label><select id="caps">' +
      [1, 2, 3, 4, 5].map(function (n) { return '<option value="' + n + '"' + (cfg.capsPorDia === n ? ' selected' : '') + '>' + n + ' · ' + P.montarPlano(n).length + ' dias</option>'; }).join('') +
      '</select></div>' +
      '<div class="campo"><label for="modo">Dia sugerido<span class="ajuda">Pelo seu progresso, ou pelo calendário a partir de uma data.</span></label><select id="modo">' +
      '<option value="progresso"' + (cfg.modo === 'progresso' ? ' selected' : '') + '>Próximo não lido</option>' +
      '<option value="calendario"' + (cfg.modo === 'calendario' ? ' selected' : '') + '>Pelo calendário</option></select></div>' +
      '<div class="campo" id="campo-inicio"' + (cfg.modo === 'calendario' ? '' : ' hidden') + '><label for="inicio">Início do plano</label><input type="date" id="inicio" value="' + esc(cfg.inicio) + '"></div>' +
      '<div class="acoes"><button class="btn discreto" id="btn-zerar">Recomeçar (apagar progresso)</button></div></section>';

    h += '<section class="cartao"><p class="sobre-titulo">Aparência</p>' +
      '<div class="campo"><label for="tema">Tema</label><select id="tema">' +
      '<option value="auto"' + (cfg.tema === 'auto' ? ' selected' : '') + '>Automático</option>' +
      '<option value="claro"' + (cfg.tema === 'claro' ? ' selected' : '') + '>Claro</option>' +
      '<option value="escuro"' + (cfg.tema === 'escuro' ? ' selected' : '') + '>Escuro</option></select></div>' +
      '<div class="campo"><span class="rot">Tamanho da letra</span><span><button class="btn discreto" id="f-menor">A−</button> <button class="btn discreto" id="f-maior">A+</button></span></div></section>';

    h += '<section class="cartao"><p class="sobre-titulo">Sobre o texto</p><p class="pequeno">Novo Testamento da Bíblia Sagrada na tradução católica do <strong>Pe. Antônio Pereira de Figueiredo</strong> (1725–1797), feita a partir da Vulgata latina, em domínio público. Texto conforme a edição brasileira de 1950, com a grafia da época. ' +
      'Os 27 livros seguem a ordem e a divisão do cânon da Igreja Católica. Funciona sem internet depois de aberto a primeira vez.</p></section>';

    tela.innerHTML = h;
    atualizarEstadoLembrete();

    function salvarEAplicar(msgOk) {
      return salvarCfg().then(function () { return L.aplicar(estado.cfg, estado.lidos); }).then(function (r) {
        if (msgOk) aviso(msgOk);
        atualizarEstadoLembrete(r);
      });
    }

    $('#lemb-ativo').onchange = function () {
      var el = this;
      if (el.checked) {
        L.pedirPermissao().then(function (p) {
          if (p !== 'granted') {
            el.checked = false;
            aviso(p === 'indisponivel' ? 'Este navegador não suporta notificações. Use a opção da agenda abaixo.' : 'Permissão de notificação negada.');
            return;
          }
          estado.cfg.lembrete.ativo = true;
          salvarEAplicar('Lembrete ativado para as ' + estado.cfg.lembrete.hora + '.').then(telaAjustes);
        });
      } else {
        estado.cfg.lembrete.ativo = false;
        salvarEAplicar('Lembrete desativado.');
      }
    };
    $('#lemb-hora').onchange = function () {
      if (!/^\d\d:\d\d$/.test(this.value)) return;
      estado.cfg.lembrete.hora = this.value;
      KV.del('ultimoLembrete');
      salvarEAplicar(estado.cfg.lembrete.ativo ? 'Lembrete ajustado para as ' + this.value + '.' : null);
    };
    $('#btn-testar').onclick = function () {
      L.pedirPermissao().then(function (p) {
        if (p === 'granted') { L.testar(); aviso('Notificação de teste enviada.'); }
        else aviso('Permita as notificações para testar.');
      });
    };
    $('#btn-ics').onclick = function () {
      var url = location.href.split('#')[0];
      var ics = L.gerarICS(estado.cfg, estado.lidos, url);
      var nome = 'leitura-novo-testamento.ics';
      if (capDownloads) {
        capDownloads.save({ filename: nome, data: ics }).then(function () { aviso('Calendário salvo.'); }, function () { aviso('O download não foi concluído.'); });
        return;
      }
      var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'leitura-novo-testamento.ics';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    };
    $('#caps').onchange = function () { estado.cfg.capsPorDia = +this.value; salvarEAplicar('Plano: ' + P.montarPlano(estado.cfg.capsPorDia).length + ' dias.').then(telaAjustes); };
    $('#modo').onchange = function () {
      estado.cfg.modo = this.value;
      $('#campo-inicio').hidden = this.value !== 'calendario';
      salvarEAplicar().then(telaAjustes);
    };
    $('#inicio').onchange = function () { if (this.value) { estado.cfg.inicio = this.value; salvarEAplicar().then(telaAjustes); } };
    $('#btn-zerar').onclick = function () {
      // Confirmação na própria página (diálogos do navegador podem estar bloqueados).
      if (!this.dataset.confirmar) {
        this.dataset.confirmar = '1';
        this.textContent = 'Toque de novo para apagar todo o progresso';
        this.classList.add('secundario');
        var b = this; setTimeout(function () { if (b.isConnected) { delete b.dataset.confirmar; b.textContent = 'Recomeçar (apagar progresso)'; } }, 5000);
        return;
      }
      estado.lidos = {}; estado.cfg.inicio = P.dataLocal();
      Promise.all([salvarLidos(), salvarCfg()]).then(function () { L.aplicar(estado.cfg, estado.lidos); aviso('Plano reiniciado.'); telaAjustes(); });
    };
    $('#tema').onchange = function () { estado.cfg.tema = this.value; salvarCfg(); aplicarAparencia(); };
    $('#f-menor').onclick = function () { mudarFonte(-0.08); };
    $('#f-maior').onclick = function () { mudarFonte(0.08); };
  }

  function atualizarEstadoLembrete(r) {
    var ul = document.getElementById('estado-lembrete');
    if (!ul) return;
    var cfg = estado.cfg;
    var fazer = r ? Promise.resolve(r) : L.aplicar(cfg, estado.lidos);
    fazer.then(function (res) {
      var itens = [];
      if (!cfg.lembrete.ativo) {
        itens.push(['nao', 'Lembrete desativado.']);
      } else {
        if (res.push) itens.push(['ok', 'Servidor de notificações conectado: o lembrete chega no horário exato, mesmo com o app fechado.']);
        if (res.triggers) itens.push(['ok', 'Notificações dos próximos 14 dias agendadas neste aparelho.']);
        if (res.sync) itens.push(['ok', 'Verificação periódica em segundo plano ativa (app instalado).']);
        itens.push(['ok', 'Com o app aberto (ou em uma aba), o lembrete aparece às ' + cfg.lembrete.hora + '.']);
        if (!res.push && !res.triggers) {
          itens.push(['nao', 'Este navegador não permite notificar no horário exato com o app totalmente fechado. Para garantir, use também "Adicionar à agenda" abaixo' +
            (res.sync ? '' : ' ou instale o app (menu do navegador › Instalar / Adicionar à tela inicial)') + '.']);
        }
      }
      ul.innerHTML = itens.map(function (i) { return '<li class="' + i[0] + '">' + esc(i[1]) + '</li>'; }).join('');
    });
  }

  /* ---------- Tela: Busca ---------- */
  var indiceBusca = null, ultimaBusca = '';
  function normalizar(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function telaBuscar(q) {
    definirTopo('Buscar', '#livros'); marcarAba('livros');
    q = q || '';
    tela.innerHTML = '<div class="busca" role="search"><input type="search" id="q" placeholder="Palavra ou referência (ex.: Jo 3,16)" value="' + esc(q) + '" autocomplete="off" enterkeyhint="search" aria-label="Buscar"><button class="btn" type="button" id="btn-buscar">Buscar</button></div><div id="res"></div>';
    function enviar() { ultimaBusca = $('#q').value.trim(); telaBuscar(ultimaBusca); }
    $('#btn-buscar').onclick = enviar;
    $('#q').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); enviar(); } };
    if (!q) { try { $('#q').focus(); } catch (e) {} $('#res').innerHTML = '<p class="mudo pequeno">Pesquise em todo o Novo Testamento, ou digite uma referência como "Mt 5", "Lc 15,11" ou "1Cor 13,4".</p>'; return; }

    var ref = interpretarReferencia(q);
    if (ref) { ultimaBusca = ''; location.hash = ('#ler-' + ref.livro + '-' + ref.cap + (ref.v ? '-' + ref.v : '')); return; }

    $('#res').innerHTML = '<p class="carregando">Buscando…</p>';
    var pronto = indiceBusca ? Promise.resolve(indiceBusca) : Promise.all(P.LIVROS.map(function (l) { return carregarLivro(l.id); })).then(function () {
      indiceBusca = [];
      P.LIVROS.forEach(function (l) {
        cacheLivros[l.id].capitulos.forEach(function (vs, ci) {
          vs.forEach(function (t, vi) { indiceBusca.push({ l: l, c: ci + 1, v: vi + 1, t: t, n: normalizar(t) }); });
        });
      });
      return indiceBusca;
    });
    pronto.then(function (idx) {
      var termos = normalizar(q).split(/\s+/).filter(Boolean);
      var achados = idx.filter(function (x) { return termos.every(function (t) { return x.n.indexOf(t) !== -1; }); });
      var mostrar = achados.slice(0, 200);
      $('#res').innerHTML = '<p class="mudo pequeno">' + achados.length + ' versículo' + (achados.length === 1 ? '' : 's') + ' encontrado' + (achados.length === 1 ? '' : 's') + (achados.length > 200 ? ' (mostrando 200)' : '') + '.</p>' +
        '<ul class="resultados">' + mostrar.map(function (x) {
          return '<li><a href="#ler-' + x.l.id + '-' + x.c + '-' + x.v + '"><span class="ref">' + esc(x.l.nome + ' ' + x.c + ',' + x.v) + '</span><span class="txt">' + destacar(x.t, termos) + '</span></a></li>';
        }).join('') + '</ul>';
    }).catch(function () { $('#res').innerHTML = '<p class="mudo">Não foi possível carregar os livros para a busca.</p>'; });
  }

  function destacar(texto, termos) {
    var norm = normalizar(texto), marcas = [];
    termos.forEach(function (t) { var i = norm.indexOf(t); while (i !== -1) { marcas.push([i, i + t.length]); i = norm.indexOf(t, i + t.length); } });
    marcas.sort(function (a, b) { return a[0] - b[0]; });
    var out = '', pos = 0;
    marcas.forEach(function (m) { if (m[0] < pos) return; out += esc(texto.slice(pos, m[0])) + '<mark>' + esc(texto.slice(m[0], m[1])) + '</mark>'; pos = m[1]; });
    return out + esc(texto.slice(pos));
  }

  function interpretarReferencia(q) {
    var m = normalizar(q).replace(/\s+/g, ' ').match(/^([1-3]?\s?[a-z]+)\.?\s*(\d+)(?:\s*[,:.]\s*(\d+))?$/);
    if (!m) return null;
    var nome = m[1].replace(/\s/g, '');
    var livro = P.LIVROS.filter(function (l) {
      return normalizar(l.abrev) === nome || normalizar(l.nome).replace(/\s/g, '') === nome || normalizar(l.id) === nome ||
        (nome.length >= 3 && normalizar(l.nome).replace(/\s/g, '').indexOf(nome) === 0);
    })[0];
    if (!livro) return null;
    var cap = +m[2], v = m[3] ? +m[3] : null;
    if (cap < 1 || cap > livro.caps) return null;
    if (v && (v < 1 || v > livro.versos[cap - 1])) v = null;
    return { livro: livro.id, cap: cap, v: v };
  }

  function telaNaoEncontrada() {
    definirTopo('Novo Testamento', '#inicio');
    tela.innerHTML = '<section class="cartao"><h2>Página não encontrada</h2><p><a href="#inicio">Voltar ao início</a></p></section>';
  }

  /* ---------- Roteador ---------- */
  function rotear() {
    removerBarraSel();
    // Rotas no formato #nome (ex.: #livros, #livro-mt, #ler-mt-5, #ler-mt-5-3).
    var partes = location.hash.replace(/^#\/?/, '').split(/[-\/]/);
    var r = partes[0] || '';
    if (r === 'inicio') r = '';
    if (r !== 'ler') window.scrollTo(0, 0);
    if (r === '') telaHoje();
    else if (r === 'livros') telaLivros();
    else if (r === 'livro') telaLivro(partes[1]);
    else if (r === 'ler') telaLer(partes[1], partes[2], partes[3]);
    else if (r === 'plano') telaPlano();
    else if (r === 'ajustes') telaAjustes();
    else if (r === 'buscar') telaBuscar(ultimaBusca);
    else telaNaoEncontrada();
    tela.focus({ preventScroll: true });
  }

  /* ---------- Início ---------- */
  function iniciar() {
    Promise.all([KV.get('config'), KV.get('lidos'), KV.get('posicao')]).catch(function () { return [null, null, null]; }).then(function (r) {
      var cfg = r[0] || {};
      estado.cfg = Object.assign({}, PADRAO, cfg, { lembrete: Object.assign({}, PADRAO.lembrete, cfg.lembrete || {}) });
      estado.lidos = r[1] || {};
      estado.posicao = r[2] || null;
      if (!r[0]) salvarCfg();
      aplicarAparencia();
      window.addEventListener('hashchange', rotear);
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarAparencia);
      rotear();
      if (estado.cfg.lembrete.ativo) L.aplicar(estado.cfg, estado.lidos);
    });

    var swc = L.containerSW();
    if (swc) {
      swc.register('sw.js').catch(function () {
        semServiceWorker = true;
        if (/^#ajustes/.test(location.hash)) telaAjustes();
      });
      swc.addEventListener('message', function (e) {
        if (e.data && e.data.tipo === 'abrir' && e.data.url) {
          var h = e.data.url.split('#')[1];
          if (h) location.hash = h;
        }
      });
    }
  }

  if (window.claude && typeof window.claude.use === 'function') {
    window.claude.use('downloads').then(function (d) { capDownloads = d || null; }).catch(function () {});
  }

  iniciar();
})();
