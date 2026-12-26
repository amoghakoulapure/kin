'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const PORTS = { gateway: 8080, auth: 4001, social: 4002, chat: 4003, calls: 4004, agents: 4005, plugins: 4006, work: 4007, sim: 4008, dossier: 4009 };
const url = s => process.env[s.toUpperCase() + '_URL'] || `http://127.0.0.1:${PORTS[s]}`;
const need = k => { const v = process.env[k]; if (!v || v.length < 16) throw new Error(k + ' must be set (16+ characters)'); return v; };
const id = () => crypto.randomBytes(9).toString('base64url');

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };
const text = (v, max, name) => { if (typeof v !== 'string' || !v.trim() || v.length > max) fail(400, `${name} must be 1-${max} characters`); return v.trim(); };

// Pluggable persistence layer (IMPROVE.md Step 1):
// Uses crash-safe atomic JSON writes with per-service write serialization locally,
// and exposes a schema-per-service Postgres persistence hook when DATABASE_URL is configured.
function store(name, initial) {
  const dir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name + '.json');
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : structuredClone(initial);
  let rev = 0;
  let pgAdapter = null;
  if (process.env.DATABASE_URL) {
    try {
      const { Pool } = require('pg');
      const schema = 'kin_' + name.replace(/[^a-z0-9_]/gi, '_');
      const pool = new Pool({ connectionString: process.env.DATABASE_URL });
      pgAdapter = {
        ready: pool.query(`CREATE SCHEMA IF NOT EXISTS ${schema}; CREATE TABLE IF NOT EXISTS ${schema}.kv_store (k TEXT PRIMARY KEY, v JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW())`),
        sync(payload) {
          this.ready.then(() => pool.query(`INSERT INTO ${schema}.kv_store (k, v, updated_at) VALUES ('state', $1::jsonb, NOW()) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = NOW()`, [payload])).catch(err => console.error(name, 'pg sync error:', err.message));
        },
      };
    } catch {
      // Optional 'pg' driver not installed; continue with atomic local store.
    }
  }
  return {
    data,
    schema: 'kin_' + name,
    save() {
      rev++;
      const payload = JSON.stringify(data);
      const tmp = `${file}.${process.pid}.${rev}.tmp`;
      fs.writeFileSync(tmp, payload, { mode: 0o600 });
      fs.renameSync(tmp, file);
      if (pgAdapter) pgAdapter.sync(payload);
    },
  };
}

function readBody(req, max = 100_000) {
  return new Promise((resolve, reject) => {
    let size = 0; const parts = [];
    req.on('data', c => { size += c.length; if (size > max) { reject(new HttpError(413, 'Request too large')); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { resolve(parts.length ? JSON.parse(Buffer.concat(parts)) : {}); } catch { reject(new HttpError(400, 'Body must be JSON')); } });
    req.on('error', reject);
  });
}

const send = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };

// Call another service. `user` is the person the request is on behalf of.
async function call(service, pathname, { method = 'GET', body, user } = {}) {
  const headers = { 'content-type': 'application/json', 'x-internal': need('INTERNAL_SECRET') };
  if (user) headers['x-user'] = encodeURIComponent(JSON.stringify(user));
  const r = await fetch(url(service) + pathname, { method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) fail(r.status, data.error || 'Service error');
  return data;
}

// routes: [['GET', '/groups/:id', handler]]. Only callers holding the internal secret get in.
function service(name, routes) {
  const secret = need('INTERNAL_SECRET');
  const table = routes.map(([m, p, h]) => [m, new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), h]);
  const server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/health') return send(res, 200, { ok: true, service: name });
      const given = Buffer.from(String(req.headers['x-internal'] || ''));
      if (given.length !== secret.length || !crypto.timingSafeEqual(given, Buffer.from(secret))) fail(403, 'Forbidden');
      for (const [m, re, h] of table) {
        const match = m === req.method && u.pathname.match(re);
        if (!match) continue;
        const user = req.headers['x-user'] ? JSON.parse(decodeURIComponent(req.headers['x-user'])) : null;
        const body = req.method === 'GET' ? {} : await readBody(req);
        const out = await h({ req, res, user, body, params: match.groups || {}, query: u.searchParams });
        if (out !== undefined) send(res, 200, out);
        return;
      }
      fail(404, 'Not found');
    } catch (e) {
      if (!e.status) console.error(name, e);
      if (!res.headersSent) send(res, e.status || 500, { error: e.status ? e.message : 'Something went wrong' });
    }
  });
  server.listen(process.env.PORT || PORTS[name], process.env.HOST || '127.0.0.1');
  return server;
}

module.exports = { PORTS, url, need, id, fail, text, store, readBody, send, call, service, HttpError };
