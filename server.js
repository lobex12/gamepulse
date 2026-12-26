import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';

const app = express();
const PORT = Number(process.env.PORT || 8787);
const allowedOrigin = (process.env.ALLOWED_ORIGIN || '').trim();
const brawlKey = (process.env.BRAWL_STARS_API_KEY || '').trim();
const brawlBase = (process.env.BRAWL_STARS_API_BASE || 'https://bsproxy.royaleapi.dev/v1').replace(/\/+$/, '');

app.disable('x-powered-by');
app.use(cors({
  origin(origin, callback) {
    if (!origin || !allowedOrigin || origin === allowedOrigin) return callback(null, true);
    return callback(new Error('Origine non autorizzata.'), false);
  }
}));
app.use(express.json({ limit: '20kb' }));
app.use('/api/', rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false }));

const sendError = (res, status, error, code) => res.status(status).json({ ok: false, error, code });
app.get('/', (_req, res) => {
  res.send(`
    <html>
      <head>
        <title>GamePulse</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
      </head>
      <body style="font-family:Arial;text-align:center;padding:40px;background:#101522;color:white">
        <h1>🎮 GamePulse</h1>
        <p>GamePulse Backend è online!</p>
        <p>Il servizio è attivo.</p>
      </body>
    </html>
  `);
});
app.get('/health', (_req, res) => res.json({
  ok: true,
  service: 'GamePulse Backend',
  version: '1.0.0',
  integrations: {
    brawlStars: Boolean(brawlKey),
    geometryDash: true
  }
}));

function normalizeBrawlTag(raw) {
  const tag = String(raw || '').trim().toUpperCase().replace(/^#/, '').replace(/O/g, '0');
  if (!/^[0289PYLQGRJCUV]{3,12}$/.test(tag)) return null;
  return `#${tag}`;
}

app.get('/api/brawl-stars/player/:tag', async (req, res) => {
  if (!brawlKey) return sendError(res, 503, 'Backend Brawl Stars non configurato: manca BRAWL_STARS_API_KEY.', 'BRAWL_NOT_CONFIGURED');
  const tag = normalizeBrawlTag(decodeURIComponent(req.params.tag));
  if (!tag) return sendError(res, 400, 'Player Tag non valido. Controlla il tag e riprova.', 'INVALID_TAG');
  try {
    const url = `${brawlBase}/players/${encodeURIComponent(tag)}`;
    const upstream = await fetch(url, {
      headers: { Authorization: `Bearer ${brawlKey}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(12_000)
    });
    const body = await upstream.json().catch(() => ({}));
    if (upstream.status === 404) return sendError(res, 404, 'Profilo Brawl Stars non trovato. Verifica il Player Tag.', 'PLAYER_NOT_FOUND');
    if (upstream.status === 403) return sendError(res, 502, 'Brawl Stars ha rifiutato la chiave o l’IP autorizzato. Controlla la configurazione API.', 'BRAWL_FORBIDDEN');
    if (upstream.status === 429) return sendError(res, 429, 'Limite richieste Brawl Stars raggiunto. Riprova più tardi.', 'BRAWL_RATE_LIMIT');
    if (!upstream.ok) return sendError(res, 502, `Errore del servizio Brawl Stars (HTTP ${upstream.status}).`, 'BRAWL_UPSTREAM_ERROR');
    const p = body || {};
    return res.json({
      ok: true,
      source: 'Supercell Brawl Stars API',
      tag: p.tag || tag,
      name: p.name || 'Giocatore',
      trophies: Number(p.trophies || 0),
      highestTrophies: Number(p.highestTrophies || 0),
      brawlersCount: Array.isArray(p.brawlers) ? p.brawlers.length : 0,
      ranked: p.ranked || null,
      victories3v3: Number(p['3vs3Victories'] || 0),
      soloVictories: Number(p.soloVictories || 0),
      duoVictories: Number(p.duoVictories || 0),
      brawlers: Array.isArray(p.brawlers) ? p.brawlers.map(b => ({ name: b.name, trophies: Number(b.trophies || 0) })) : []
    });
  } catch (error) {
    const timeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    return sendError(res, 502, timeout ? 'Il servizio Brawl Stars non ha risposto in tempo.' : 'Impossibile raggiungere il servizio Brawl Stars.', 'BRAWL_NETWORK_ERROR');
  }
});

function parseGdUser(raw) {
  const fields = String(raw || '').split(':');
  if (fields.length < 4) return null;
  const values = {};
  for (let i = 0; i + 1 < fields.length; i += 2) values[fields[i]] = fields[i + 1];
  if (!values['1'] || !values['2']) return null;
  return {
    username: values['1'],
    userId: Number(values['2'] || 0),
    stars: Number(values['3'] || 0),
    demons: Number(values['4'] || 0),
    diamonds: Number(values['5'] || 0),
    accountId: Number(values['16'] || 0) || null,
    creatorPoints: Number(values['8'] || 0),
    userCoins: Number(values['13'] || 0),
    coins: Number(values['12'] || 0),
    ranking: Number(values['6'] || 0)
  };
}

app.get('/api/geometry-dash/user/:username', async (req, res) => {
  const username = String(req.params.username || '').trim();
  if (!username || username.length > 32 || /[\u0000-\u001f]/.test(username)) {
    return sendError(res, 400, 'Inserisci un username Geometry Dash valido.', 'INVALID_USERNAME');
  }
  try {
    const form = new URLSearchParams({
      secret: 'Wmfd2893gb7',
      str: username,
      page: '0',
      total: '0',
      gameVersion: '22',
      binaryVersion: '51'
    });
    const upstream = await fetch('https://www.boomlings.com/database/getGJUsers20.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': '' },
      body: form,
      signal: AbortSignal.timeout(12_000)
    });
    const raw = await upstream.text();
    if (!upstream.ok) return sendError(res, 502, `Il server Geometry Dash ha risposto con HTTP ${upstream.status}.`, 'GD_UPSTREAM_ERROR');
    if (!raw || raw === '-1' || raw === '-2') return sendError(res, 404, 'Profilo Geometry Dash non trovato. Controlla il nome utente.', 'GD_USER_NOT_FOUND');
    const profile = parseGdUser(raw.split('|')[0]);
    if (!profile) return sendError(res, 404, 'Geometry Dash non ha restituito un profilo valido per questo username.', 'GD_PROFILE_INVALID');
    const requestedAccount = req.query.accountId ? Number(req.query.accountId) : null;
    if (requestedAccount && profile.accountId && requestedAccount !== profile.accountId) {
      return sendError(res, 409, 'Il profilo restituito non corrisponde all’account selezionato. Cerca di nuovo il nome.', 'GD_ACCOUNT_MISMATCH');
    }
    return res.json({ ok: true, source: 'Geometry Dash game servers', profile });
  } catch (error) {
    const timeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    return sendError(res, 502, timeout ? 'Il server Geometry Dash non ha risposto in tempo.' : 'Impossibile raggiungere i server Geometry Dash.', 'GD_NETWORK_ERROR');
  }
});

app.use((err, _req, res, _next) => {
  if (err?.message === 'Origine non autorizzata.') return sendError(res, 403, err.message, 'CORS_ORIGIN_DENIED');
  return sendError(res, 500, 'Errore interno del backend.', 'INTERNAL_ERROR');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`GamePulse Backend attivo sulla porta ${PORT}`);
});
