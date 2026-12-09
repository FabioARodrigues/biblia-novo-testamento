/*
 * Servidor opcional do app "Novo Testamento".
 *
 *  - Serve os arquivos do app (pasta ../public).
 *  - Guarda as inscrições de notificação (Web Push) de cada aparelho.
 *  - A cada 30 segundos verifica quem deve receber o lembrete diário e envia
 *    a notificação no horário escolhido, no fuso horário do aparelho, mesmo
 *    com o app fechado (inclusive no iPhone, com o app na Tela de Início).
 *
 * Uso:  cd server && npm install && npm start   (porta 8080 ou $PORT)
 * As notificações push exigem HTTPS (ou http://localhost para testes).
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const webpush = require('web-push');
const P = require('../public/js/plano.js');

const PORTA = process.env.PORT || 8080;
const PUBLICO = path.join(__dirname, '..', 'public');
const DADOS = process.env.DADOS_DIR || path.join(__dirname, 'dados');
const ARQ_ASSINATURAS = path.join(DADOS, 'assinaturas.json');
const ARQ_VAPID = path.join(DADOS, 'vapid.json');
fs.mkdirSync(DADOS, { recursive: true });

/* ---------- Chaves VAPID ---------- */
let vapid;
if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  vapid = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
} else if (fs.existsSync(ARQ_VAPID)) {
  vapid = JSON.parse(fs.readFileSync(ARQ_VAPID, 'utf8'));
} else {
  vapid = webpush.generateVAPIDKeys();
  fs.writeFileSync(ARQ_VAPID, JSON.stringify(vapid, null, 2), { mode: 0o600 });
  console.log('Chaves VAPID geradas em', ARQ_VAPID);
}
webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:lembrete@example.com', vapid.publicKey, vapid.privateKey);

/* ---------- Inscrições ---------- */
let assinaturas = {};
try { assinaturas = JSON.parse(fs.readFileSync(ARQ_ASSINATURAS, 'utf8')); } catch (e) { assinaturas = {}; }
let salvarPendente = null;
function salvar() {
  clearTimeout(salvarPendente);
  salvarPendente = setTimeout(() => {
    fs.writeFile(ARQ_ASSINATURAS + '.tmp', JSON.stringify(assinaturas), (err) => {
      if (!err) fs.rename(ARQ_ASSINATURAS + '.tmp', ARQ_ASSINATURAS, () => {});
    });
  }, 200);
}

function horaValida(h) { return typeof h === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h); }
function fusoValido(tz) { try { new Intl.DateTimeFormat('pt-BR', { timeZone: tz }); return true; } catch (e) { return false; } }

/** Data (AAAA-MM-DD) e hora (HH:MM) atuais no fuso indicado. */
function agoraNoFuso(tz) {
  const partes = {};
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).forEach((p) => { partes[p.type] = p.value; });
  return { data: `${partes.year}-${partes.month}-${partes.day}`, hora: `${partes.hour}:${partes.minute}` };
}

function mensagem(a, hoje) {
  const cfg = { capsPorDia: a.capsPorDia, modo: a.modo, inicio: a.inicio };
  const plano = P.montarPlano(cfg.capsPorDia);
  let i;
  if (cfg.modo === 'calendario') i = P.indiceDoDia(cfg, {}, hoje);
  else {
    // Próximo dia ainda não lido, conforme o último progresso enviado pelo aparelho.
    // (O próprio aparelho recalcula a mensagem ao receber o push, com o progresso local.)
    i = Math.min(plano.length, a.indice || 0);
  }
  if (i >= plano.length) return { titulo: 'Novo Testamento concluído!', corpo: 'Você concluiu o plano de leitura. Graças a Deus!', url: './#/' };
  const dia = plano[i];
  const r = dia.leituras[0];
  return {
    titulo: `Leitura de hoje · Dia ${dia.dia} de ${plano.length}`,
    corpo: P.textoDoDia(dia) + '\n' + P.FASES[dia.fase].nome,
    url: `./#/ler/${r.livro}/${r.cap}`
  };
}

async function verificar() {
  for (const [id, a] of Object.entries(assinaturas)) {
    const agora = agoraNoFuso(a.fuso);
    if (agora.hora < a.hora || a.ultimoEnvio === agora.data) continue;
    a.ultimoEnvio = agora.data;
    salvar();
    try {
      await webpush.sendNotification(a.assinatura, JSON.stringify(mensagem(a, agora.data)), { TTL: 6 * 3600, urgency: 'normal' });
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) { delete assinaturas[id]; salvar(); }
      else console.warn('Falha ao enviar push:', err.statusCode || err.message);
    }
  }
}
setInterval(() => { verificar().catch((e) => console.error(e)); }, 30 * 1000);

/* ---------- HTTP ---------- */
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8'
};

function json(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    let dados = '';
    req.on('data', (c) => { dados += c; if (dados.length > 16384) { reject(new Error('grande demais')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(dados || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

function idDe(endpoint) { return require('crypto').createHash('sha256').update(endpoint).digest('hex').slice(0, 32); }

async function api(req, res, rota) {
  if (rota === '/api/push/chave' && req.method === 'GET') return json(res, 200, { chave: vapid.publicKey });
  if (req.method !== 'POST') return json(res, 405, { erro: 'método não permitido' });
  let corpo;
  try { corpo = await lerCorpo(req); } catch (e) { return json(res, 400, { erro: 'JSON inválido' }); }

  if (rota === '/api/push/assinar') {
    const s = corpo.assinatura;
    if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || !s.keys || !s.keys.p256dh || !s.keys.auth) return json(res, 400, { erro: 'assinatura inválida' });
    if (!horaValida(corpo.hora)) return json(res, 400, { erro: 'hora inválida' });
    const fuso = fusoValido(corpo.fuso) ? corpo.fuso : 'America/Sao_Paulo';
    const id = idDe(s.endpoint);
    const anterior = assinaturas[id] || {};
    const novo = {
      assinatura: { endpoint: s.endpoint, keys: { p256dh: String(s.keys.p256dh), auth: String(s.keys.auth) } },
      hora: corpo.hora, fuso,
      capsPorDia: Math.max(1, Math.min(10, parseInt(corpo.capsPorDia, 10) || 1)),
      modo: corpo.modo === 'calendario' ? 'calendario' : 'progresso',
      inicio: /^\d{4}-\d{2}-\d{2}$/.test(corpo.inicio || '') ? corpo.inicio : agoraNoFuso(fuso).data,
      indice: Math.max(0, parseInt(corpo.indice, 10) || 0),
      ultimoEnvio: anterior.hora === corpo.hora ? anterior.ultimoEnvio : null
    };
    // Se a hora de hoje já passou ao ativar, não dispara imediatamente.
    if (!anterior.assinatura) { const ag = agoraNoFuso(fuso); if (ag.hora >= novo.hora) novo.ultimoEnvio = ag.data; }
    assinaturas[id] = novo;
    salvar();
    return json(res, 200, { ok: true });
  }
  if (rota === '/api/push/cancelar') {
    if (typeof corpo.endpoint === 'string') { delete assinaturas[idDe(corpo.endpoint)]; salvar(); }
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { erro: 'não encontrado' });
}

function estatico(req, res, rota) {
  let arquivo = path.normalize(path.join(PUBLICO, decodeURIComponent(rota)));
  if (arquivo !== PUBLICO && !arquivo.startsWith(PUBLICO + path.sep)) { res.writeHead(403); return res.end(); }
  if (rota.endsWith('/')) arquivo = path.join(arquivo, 'index.html');
  fs.stat(arquivo, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado'); }
    const ext = path.extname(arquivo);
    res.writeHead(200, {
      'Content-Type': TIPOS[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.json' && rota.includes('/data/') ? 'public, max-age=86400' : 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    fs.createReadStream(arquivo).pipe(res);
  });
}

http.createServer((req, res) => {
  const rota = new URL(req.url, 'http://x').pathname;
  if (rota.startsWith('/api/')) return api(req, res, rota).catch(() => json(res, 500, { erro: 'erro interno' }));
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  estatico(req, res, rota);
}).listen(PORTA, () => console.log(`Novo Testamento disponível em http://localhost:${PORTA}`));
