/*
 * Livros do Novo Testamento (cânon e ordem da Igreja Católica) e o plano
 * de leitura cronológico. Este arquivo é usado pela página, pelo service
 * worker (importScripts) e pelo servidor de notificações (require).
 */
(function (root) {
  'use strict';

  // Agrupamento católico do Novo Testamento.
  var GRUPOS = [
    { id: 'evangelhos', nome: 'Evangelhos', desc: 'A vida, as palavras, a morte e a ressurreição de Jesus Cristo.' },
    { id: 'historico', nome: 'Livro Histórico', desc: 'O nascimento e a expansão da Igreja.' },
    { id: 'paulinas', nome: 'Cartas de São Paulo', desc: 'As treze cartas do Apóstolo dos Gentios.' },
    { id: 'hebreus', nome: 'Carta aos Hebreus', desc: 'Cristo, Sumo e Eterno Sacerdote.' },
    { id: 'catolicas', nome: 'Cartas Católicas', desc: 'Cartas "universais" de Tiago, Pedro, João e Judas.' },
    { id: 'profetico', nome: 'Livro Profético', desc: 'A revelação da vitória final do Cordeiro.' }
  ];

  // versos[i] = número de versículos do capítulo i+1.
  var LIVROS = [
    { id: 'mt', abrev: 'Mt', nome: 'Mateus', titulo: 'Evangelho segundo São Mateus', grupo: 'evangelhos', versos: [25,23,17,25,48,34,29,34,38,42,30,50,58,36,39,28,26,35,30,34,46,46,39,51,46,75,66,20] },
    { id: 'mc', abrev: 'Mc', nome: 'Marcos', titulo: 'Evangelho segundo São Marcos', grupo: 'evangelhos', versos: [45,28,35,40,43,56,37,39,49,52,33,44,37,72,47,20] },
    { id: 'lc', abrev: 'Lc', nome: 'Lucas', titulo: 'Evangelho segundo São Lucas', grupo: 'evangelhos', versos: [80,52,38,44,39,49,50,56,62,42,54,59,35,35,32,31,37,43,48,47,38,71,56,53] },
    { id: 'jo', abrev: 'Jo', nome: 'João', titulo: 'Evangelho segundo São João', grupo: 'evangelhos', versos: [51,25,36,54,47,72,53,59,41,42,56,50,38,31,27,33,26,40,42,31,25] },
    { id: 'at', abrev: 'At', nome: 'Atos dos Apóstolos', titulo: 'Atos dos Apóstolos', grupo: 'historico', versos: [26,47,26,37,42,15,59,40,43,48,30,25,52,27,41,40,34,28,40,38,40,30,35,27,27,32,44,31] },
    { id: 'rm', abrev: 'Rm', nome: 'Romanos', titulo: 'Carta de São Paulo aos Romanos', grupo: 'paulinas', versos: [32,29,31,25,21,23,25,39,33,21,36,21,14,23,33,27] },
    { id: '1cor', abrev: '1Cor', nome: '1 Coríntios', titulo: 'Primeira Carta de São Paulo aos Coríntios', grupo: 'paulinas', versos: [31,16,23,21,13,20,40,13,27,33,34,31,13,40,58,24] },
    { id: '2cor', abrev: '2Cor', nome: '2 Coríntios', titulo: 'Segunda Carta de São Paulo aos Coríntios', grupo: 'paulinas', versos: [23,17,18,18,21,18,16,24,15,18,33,21,13] },
    { id: 'gl', abrev: 'Gl', nome: 'Gálatas', titulo: 'Carta de São Paulo aos Gálatas', grupo: 'paulinas', versos: [24,21,29,31,26,18] },
    { id: 'ef', abrev: 'Ef', nome: 'Efésios', titulo: 'Carta de São Paulo aos Efésios', grupo: 'paulinas', versos: [23,22,21,32,33,24] },
    { id: 'fl', abrev: 'Fl', nome: 'Filipenses', titulo: 'Carta de São Paulo aos Filipenses', grupo: 'paulinas', versos: [30,30,21,23] },
    { id: 'cl', abrev: 'Cl', nome: 'Colossenses', titulo: 'Carta de São Paulo aos Colossenses', grupo: 'paulinas', versos: [29,23,25,18] },
    { id: '1ts', abrev: '1Ts', nome: '1 Tessalonicenses', titulo: 'Primeira Carta de São Paulo aos Tessalonicenses', grupo: 'paulinas', versos: [10,20,13,18,28] },
    { id: '2ts', abrev: '2Ts', nome: '2 Tessalonicenses', titulo: 'Segunda Carta de São Paulo aos Tessalonicenses', grupo: 'paulinas', versos: [12,17,18] },
    { id: '1tm', abrev: '1Tm', nome: '1 Timóteo', titulo: 'Primeira Carta de São Paulo a Timóteo', grupo: 'paulinas', versos: [20,15,16,16,25,21] },
    { id: '2tm', abrev: '2Tm', nome: '2 Timóteo', titulo: 'Segunda Carta de São Paulo a Timóteo', grupo: 'paulinas', versos: [18,26,17,22] },
    { id: 'tt', abrev: 'Tt', nome: 'Tito', titulo: 'Carta de São Paulo a Tito', grupo: 'paulinas', versos: [16,15,15] },
    { id: 'fm', abrev: 'Fm', nome: 'Filêmon', titulo: 'Carta de São Paulo a Filêmon', grupo: 'paulinas', versos: [25] },
    { id: 'hb', abrev: 'Hb', nome: 'Hebreus', titulo: 'Carta aos Hebreus', grupo: 'hebreus', versos: [14,18,19,16,14,20,28,13,28,39,40,29,25] },
    { id: 'tg', abrev: 'Tg', nome: 'Tiago', titulo: 'Carta de São Tiago', grupo: 'catolicas', versos: [27,26,18,17,20] },
    { id: '1pd', abrev: '1Pd', nome: '1 Pedro', titulo: 'Primeira Carta de São Pedro', grupo: 'catolicas', versos: [25,25,22,19,14] },
    { id: '2pd', abrev: '2Pd', nome: '2 Pedro', titulo: 'Segunda Carta de São Pedro', grupo: 'catolicas', versos: [21,22,18] },
    { id: '1jo', abrev: '1Jo', nome: '1 João', titulo: 'Primeira Carta de São João', grupo: 'catolicas', versos: [10,29,24,21,21] },
    { id: '2jo', abrev: '2Jo', nome: '2 João', titulo: 'Segunda Carta de São João', grupo: 'catolicas', versos: [13] },
    { id: '3jo', abrev: '3Jo', nome: '3 João', titulo: 'Terceira Carta de São João', grupo: 'catolicas', versos: [14] },
    { id: 'jd', abrev: 'Jd', nome: 'Judas', titulo: 'Carta de São Judas', grupo: 'catolicas', versos: [25] },
    { id: 'ap', abrev: 'Ap', nome: 'Apocalipse', titulo: 'Apocalipse de São João', grupo: 'profetico', versos: [20,29,22,11,14,17,17,13,21,11,19,18,18,20,8,21,18,24,21,15,27,21] }
  ];

  var POR_ID = {};
  LIVROS.forEach(function (l, i) { l.ordem = i; l.caps = l.versos.length; POR_ID[l.id] = l; });

  /*
   * Plano cronológico. Segue a sequência histórica da Revelação no Novo
   * Testamento, como na tradição católica: primeiro a vida de Cristo nos
   * Evangelhos; depois os Atos dos Apóstolos, intercalando cada carta no
   * momento da história da Igreja em que, segundo a tradição, foi escrita;
   * e por fim os escritos de São João.
   */
  var FASES = [
    { nome: 'A vida de Cristo', desc: 'Os quatro Evangelhos, na ordem da Igreja: Mateus, Marcos, Lucas e João.',
      trechos: [['mt', 1, 28], ['mc', 1, 16], ['lc', 1, 24], ['jo', 1, 21]] },
    { nome: 'O nascimento da Igreja', desc: 'Pentecostes, a Igreja em Jerusalém, a conversão de Paulo, a primeira viagem missionária e o Concílio de Jerusalém (c. 30–50 d.C.). Em seguida, a carta de São Tiago, bispo de Jerusalém.',
      trechos: [['at', 1, 15], ['tg', 1, 5]] },
    { nome: 'A segunda viagem de São Paulo', desc: 'Paulo chega à Europa. De Corinto escreve aos Tessalonicenses (c. 50–52 d.C.).',
      trechos: [['at', 16, 18], ['1ts', 1, 5], ['2ts', 1, 3]] },
    { nome: 'A terceira viagem de São Paulo', desc: 'Os anos em Éfeso e na Grécia, quando Paulo escreve aos Gálatas, aos Coríntios e aos Romanos (c. 53–58 d.C.).',
      trechos: [['at', 19, 20], ['gl', 1, 6], ['1cor', 1, 16], ['2cor', 1, 13], ['rm', 1, 16]] },
    { nome: 'Paulo prisioneiro por Cristo', desc: 'Prisão em Jerusalém, viagem a Roma e as cartas do cativeiro (c. 58–62 d.C.).',
      trechos: [['at', 21, 28], ['ef', 1, 6], ['fl', 1, 4], ['cl', 1, 4], ['fm', 1, 1]] },
    { nome: 'Os últimos anos dos Apóstolos', desc: 'Cartas pastorais, as cartas de Pedro, a carta aos Hebreus e a de Judas, até o martírio de Pedro e Paulo em Roma (c. 63–67 d.C.).',
      trechos: [['1tm', 1, 6], ['tt', 1, 3], ['1pd', 1, 5], ['hb', 1, 13], ['2tm', 1, 4], ['2pd', 1, 3], ['jd', 1, 1]] },
    { nome: 'Os escritos de São João', desc: 'As cartas do Discípulo Amado e o Apocalipse, no fim do século I.',
      trechos: [['1jo', 1, 5], ['2jo', 1, 1], ['3jo', 1, 1], ['ap', 1, 22]] }
  ];

  // Sequência de todos os capítulos do plano: [{livro, cap, fase}]
  var SEQUENCIA = [];
  FASES.forEach(function (f, fi) {
    f.trechos.forEach(function (t) {
      for (var c = t[1]; c <= t[2]; c++) SEQUENCIA.push({ livro: t[0], cap: c, fase: fi });
    });
  });

  var cachePlanos = {};

  /** Divide a sequência em dias com `capsPorDia` capítulos (sem misturar fases). */
  function montarPlano(capsPorDia) {
    capsPorDia = Math.max(1, Math.min(10, parseInt(capsPorDia, 10) || 1));
    if (cachePlanos[capsPorDia]) return cachePlanos[capsPorDia];
    var dias = [];
    var atual = null;
    SEQUENCIA.forEach(function (item) {
      if (!atual || atual.leituras.length >= capsPorDia || atual.fase !== item.fase) {
        atual = { dia: dias.length + 1, fase: item.fase, leituras: [] };
        dias.push(atual);
      }
      atual.leituras.push({ livro: item.livro, cap: item.cap });
    });
    cachePlanos[capsPorDia] = dias;
    return dias;
  }

  function referencia(leitura, abreviado) {
    var l = POR_ID[leitura.livro];
    var n = l.versos[leitura.cap - 1];
    return (abreviado ? l.abrev + ' ' : l.nome + ' ') + leitura.cap + ', 1-' + n;
  }

  /** Texto legível das leituras de um dia: "Lucas 3, 1-38; Lucas 4, 1-44". */
  function textoDoDia(dia) {
    // Agrupa capítulos seguidos do mesmo livro: "Lucas 3-4" quando há mais de um.
    var partes = [];
    var grupo = null;
    dia.leituras.forEach(function (r) {
      if (grupo && grupo.livro === r.livro && grupo.fim === r.cap - 1) { grupo.fim = r.cap; }
      else { grupo = { livro: r.livro, ini: r.cap, fim: r.cap }; partes.push(grupo); }
    });
    return partes.map(function (g) {
      var l = POR_ID[g.livro];
      if (g.ini === g.fim) return l.nome + ' ' + g.ini + ', 1-' + l.versos[g.ini - 1];
      return l.nome + ' ' + g.ini + ',1 – ' + g.fim + ',' + l.versos[g.fim - 1];
    }).join('; ');
  }

  function chave(livro, cap) { return livro + '.' + cap; }

  function dataLocal(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
  }

  function diasEntre(isoA, isoB) {
    var a = isoA.split('-').map(Number), b = isoB.split('-').map(Number);
    return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
  }

  /**
   * Índice (base 0) do dia do plano sugerido para hoje.
   *  - modo "progresso": o primeiro dia que ainda tem capítulo não lido;
   *  - modo "calendario": dias corridos desde a data de início.
   */
  function indiceDoDia(cfg, lidos, hojeIso) {
    var plano = montarPlano(cfg.capsPorDia);
    if (cfg.modo === 'calendario') {
      var n = diasEntre(cfg.inicio || hojeIso, hojeIso || dataLocal());
      return Math.max(0, Math.min(plano.length - 1, n));
    }
    lidos = lidos || {};
    for (var i = 0; i < plano.length; i++) {
      var completo = plano[i].leituras.every(function (r) { return lidos[chave(r.livro, r.cap)]; });
      if (!completo) return i;
    }
    return plano.length; // plano concluído
  }

  /** Título e corpo da notificação do dia. */
  function mensagemDoDia(cfg, lidos, hojeIso) {
    var plano = montarPlano(cfg.capsPorDia);
    var i = indiceDoDia(cfg, lidos, hojeIso);
    if (i >= plano.length) {
      return { titulo: 'Novo Testamento concluído!', corpo: 'Você concluiu o plano. Graças a Deus! Abra o app para recomeçar ou reler.', url: './#inicio' };
    }
    var dia = plano[i];
    var primeira = dia.leituras[0];
    return {
      titulo: 'Leitura de hoje · Dia ' + dia.dia + ' de ' + plano.length,
      corpo: textoDoDia(dia) + '\n' + FASES[dia.fase].nome,
      url: './#ler-' + primeira.livro + '-' + primeira.cap,
      dia: dia.dia
    };
  }

  var api = {
    GRUPOS: GRUPOS, LIVROS: LIVROS, POR_ID: POR_ID, FASES: FASES, SEQUENCIA: SEQUENCIA,
    montarPlano: montarPlano, referencia: referencia, textoDoDia: textoDoDia, chave: chave,
    dataLocal: dataLocal, diasEntre: diasEntre, indiceDoDia: indiceDoDia, mensagemDoDia: mensagemDoDia
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BibliaNT = api;
})(typeof self !== 'undefined' ? self : this);
