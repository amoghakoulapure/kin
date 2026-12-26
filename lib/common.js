'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { loadEnv } = require('./env');
loadEnv();

const OFFSET = Number(process.env.KIN_TEST_PORT_OFFSET || 0);
const PORTS = {
  gateway: 8080 + OFFSET,
  auth: 4001 + OFFSET,
  social: 4002 + OFFSET,
  chat: 4003 + OFFSET,
  calls: 4004 + OFFSET,
  agents: 4005 + OFFSET,
  plugins: 4006 + OFFSET,
  work: 4007 + OFFSET,
  sim: 4008 + OFFSET,
  dossier: 4009 + OFFSET,
  billing: 4010 + OFFSET,
  projects: 4011 + OFFSET,
};
const url = s => process.env[s.toUpperCase() + '_URL'] || `http://127.0.0.1:${PORTS[s]}`;
const need = k => { const v = process.env[k]; if (!v || v.length < 16) throw new Error(k + ' must be set (16+ characters)'); return v; };
const id = () => crypto.randomBytes(9).toString('base64url');

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };
const text = (v, max, name) => { if (typeof v !== 'string' || !v.trim() || v.length > max) fail(400, `${name} must be 1-${max} characters`); return v.trim(); };

// Public Supabase Auth config (URL + publishable key) — safe for JWT verification via /auth/v1/user
function getSupabaseAuthConfig() {
  if (process.env.KIN_TEST_PORT_OFFSET || process.env.DISABLE_SUPABASE_SYNC === '1') return null;
  const baseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const apiKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!baseUrl || !apiKey) return null;
  return { baseUrl, apiKey };
}

// Server-only Supabase DB sync config — strictly requires SUPABASE_SERVICE_ROLE_KEY (never uses anon/publishable key for backend service state)
function getSupabaseConfig() {
  if (process.env.KIN_TEST_PORT_OFFSET || process.env.DISABLE_SUPABASE_SYNC === '1') return null;
  const baseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const apiKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl || !apiKey) return null;
  return { baseUrl, apiKey };
}

/**
 * Crash-safe store with automatic Supabase REST persistence (kin_service_state table)
 * plus optional Postgres Pool support and atomic local JSON fallback.
 */
function store(name, initial) {
  const dir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name + '.json');
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : structuredClone(initial);
  let rev = 0;

  const supa = getSupabaseConfig();
  const status = { backend: supa ? 'supabase' : 'local_json', supabaseSynced: false, lastError: null };

  // Hydrate from Supabase on startup if local file is empty/missing or newer remote state exists
  if (supa) {
    fetch(`${supa.baseUrl}/rest/v1/kin_service_state?service_name=eq.${encodeURIComponent(name)}&select=state`, {
      headers: {
        apikey: supa.apiKey,
        authorization: `Bearer ${supa.apiKey}`,
        accept: 'application/json',
      },
      signal: AbortSignal.timeout(5000),
    })
      .then(async r => {
        if (!r.ok) {
          status.lastError = `Supabase HTTP ${r.status} (run supabase/schema.sql to create kin_service_state)`;
          return;
        }
        const rows = await r.json().catch(() => []);
        if (Array.isArray(rows) && rows[0]?.state && typeof rows[0].state === 'object' && !fs.existsSync(file)) {
          Object.assign(data, rows[0].state);
          fs.writeFileSync(file, JSON.stringify(data), { mode: 0o600 });
        }
        status.supabaseSynced = true;
        status.lastError = null;
      })
      .catch(err => {
        status.lastError = err.message;
      });
  }

  let pgAdapter = null;
  if (process.env.DATABASE_URL && !process.env.KIN_TEST_PORT_OFFSET) {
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
      // Optional 'pg' driver not installed; Supabase REST + atomic local JSON handle persistence.
    }
  }

  let supaQueue = Promise.resolve();
  return {
    data,
    status,
    schema: 'kin_' + name,
    save() {
      rev++;
      const payload = JSON.stringify(data);
      const tmp = `${file}.${process.pid}.${rev}.tmp`;
      fs.writeFileSync(tmp, payload, { mode: 0o600 });
      fs.renameSync(tmp, file);

      if (supa) {
        supaQueue = supaQueue
          .then(() =>
            fetch(`${supa.baseUrl}/rest/v1/kin_service_state`, {
              method: 'POST',
              headers: {
                'content-type': 'application/json',
                apikey: supa.apiKey,
                authorization: `Bearer ${supa.apiKey}`,
                prefer: 'resolution=merge-duplicates',
              },
              body: JSON.stringify({
                service_name: name,
                state: JSON.parse(payload),
                updated_at: new Date().toISOString(),
              }),
              signal: AbortSignal.timeout(5000),
            })
          )
          .then(r => {
            if (r.ok) {
              status.supabaseSynced = true;
              status.lastError = null;
            } else {
              status.lastError = `Supabase upsert HTTP ${r.status}`;
            }
          })
          .catch(err => {
            status.lastError = err.message;
          });
      }

      if (pgAdapter) pgAdapter.sync(payload);
    },
  };
}

function readRawBody(req, max = 200_000) {
  return new Promise((resolve, reject) => {
    let size = 0; const parts = [];
    req.on('data', c => { size += c.length; if (size > max) { reject(new HttpError(413, 'Request too large')); req.destroy(); } else parts.push(c); });
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
  });
}

async function readBody(req, max = 200_000) {
  const buf = await readRawBody(req, max);
  if (!buf.length) return {};
  try { return JSON.parse(buf.toString('utf8')); }
  catch { throw new HttpError(400, 'Body must be JSON'); }
}

const send = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };

async function call(service, pathname, { method = 'GET', body, user, headers: extraHeaders } = {}) {
  const headers = { 'content-type': 'application/json', 'x-internal': need('INTERNAL_SECRET'), ...(extraHeaders || {}) };
  if (user) headers['x-user'] = encodeURIComponent(JSON.stringify(user));
  const payload = body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body));
  const r = await fetch(url(service) + pathname, { method, headers, body: payload, signal: AbortSignal.timeout(20_000) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) fail(r.status, data.error || 'Service error');
  return data;
}

function service(name, routes) {
  const secret = need('INTERNAL_SECRET');
  const table = routes.map(([m, p, h]) => [m, new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), h]);
  const server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/health') return send(res, 200, { ok: true, service: name, supabase: !!getSupabaseConfig() });
      const given = Buffer.from(String(req.headers['x-internal'] || ''));
      if (given.length !== secret.length || !crypto.timingSafeEqual(given, Buffer.from(secret))) fail(403, 'Forbidden');
      for (const [m, re, h] of table) {
        const match = m === req.method && u.pathname.match(re);
        if (!match) continue;
        const user = req.headers['x-user'] ? JSON.parse(decodeURIComponent(req.headers['x-user'])) : null;
        const rawBody = req.method === 'GET' ? Buffer.alloc(0) : await readRawBody(req);
        let body = {};
        if (rawBody.length) {
          try { body = JSON.parse(rawBody.toString('utf8')); }
          catch { fail(400, 'Body must be JSON'); }
        }
        const out = await h({ req, res, user, body, rawBody, params: match.groups || {}, query: u.searchParams });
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

module.exports = { PORTS, url, need, id, fail, text, store, readBody, readRawBody, send, call, service, HttpError, getSupabaseConfig, getSupabaseAuthConfig };
