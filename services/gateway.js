'use strict';
// The only public door: serves the web app, verifies revocable sessions, enforces rate limits, routes to services & webhooks.
const http = require('http'), fs = require('fs'), path = require('path');
const { url, need, readBody, readRawBody, send, call, HttpError, PORTS } = require('../lib/common');
const INTERNAL = need('INTERNAL_SECRET');
const SERVICES = ['social', 'chat', 'calls', 'agents', 'plugins', 'work', 'sim', 'dossier', 'billing', 'projects'];
const TRUSTED_PROXIES = new Set((process.env.TRUSTED_PROXIES || '').split(',').map(s => s.trim()).filter(Boolean));
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

const buckets = { auth: new Map(), msg: new Map(), api: new Map() };
const MAX_BUCKET_KEYS = 20_000;
const MAX_PROXY_BYTES = 250_000;
setInterval(() => { buckets.auth.clear(); buckets.msg.clear(); buckets.api.clear(); }, 60_000).unref();

function clientIp(req) {
  const remote = req.socket.remoteAddress || 'unknown';
  if (TRUSTED_PROXIES.has(remote) && req.headers['x-forwarded-for']) {
    return String(req.headers['x-forwarded-for']).split(',')[0].trim() || remote;
  }
  return remote;
}

function limit(bucketName, key, max) {
  const map = buckets[bucketName];
  if (!map.has(key) && map.size >= MAX_BUCKET_KEYS) map.clear();
  const next = (map.get(key) || 0) + 1;
  map.set(key, next);
  if (next > max) throw new HttpError(429, 'Too many requests. Please pause a moment.');
}

function assertSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return;
  const host = req.headers.host;
  if (!host) throw new HttpError(403, 'Missing Host header');
  let parsed;
  try { parsed = new URL(origin); } catch { throw new HttpError(403, 'Invalid Origin header'); }
  if (parsed.host !== host) throw new HttpError(403, 'Cross-origin request blocked');
}

async function verifySession(token) {
  if (!token) return null;
  try {
    const out = await call('auth', '/verify', { method: 'POST', body: { token } });
    return out.user || null;
  } catch {
    return null;
  }
}

const isHttps = req =>
  TRUSTED_PROXIES.has(req.socket.remoteAddress || '') && req.headers['x-forwarded-proto'] === 'https';
const cookie = (req, token, age) => `kin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}` + (isHttps(req) ? '; Secure' : '');

function serveStatic(pathname, res) {
  const distRoot = path.join(__dirname, '..', 'web', 'dist');
  const legacyRoot = path.join(__dirname, '..', 'web');
  const root = fs.existsSync(path.join(distRoot, 'index.html')) ? distRoot : legacyRoot;
  const rootAbs = path.resolve(root);
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const resolved = path.resolve(rootAbs, rel);
  if (resolved !== rootAbs && !resolved.startsWith(rootAbs + path.sep)) return false;
  let target = resolved;
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    if (!pathname.startsWith('/api/') && !path.extname(pathname)) target = path.join(root, 'index.html');
    else return false;
  }
  if (!fs.existsSync(target)) return false;
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
  res.end(fs.readFileSync(target));
  return true;
}

http.createServer(async (req, res) => {
  try {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('x-frame-options', 'DENY');
    res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
    res.setHeader('permissions-policy', 'camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=()');
    if (isHttps(req)) res.setHeader('strict-transport-security', 'max-age=31536000; includeSubDomains');
    res.setHeader(
      'content-security-policy',
      "default-src 'self'; script-src 'self' https://checkout.razorpay.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' blob: data:; media-src 'self' blob: mediastream:; connect-src 'self' blob: data: https://*.supabase.co https://api.razorpay.com https://lumberjack.razorpay.com; frame-src https://api.razorpay.com https://checkout.razorpay.com; worker-src 'self' blob:; frame-ancestors 'none'"
    );
    const u = new URL(req.url, 'http://x');
    if (!u.pathname.startsWith('/api/')) {
      if (serveStatic(u.pathname, res)) return;
      throw new HttpError(404, 'Not found');
    }

    const ip = clientIp(req);
    const bearer = req.headers.authorization?.replace(/^Bearer /, '');
    const rawToken = bearer || req.headers.cookie?.match(/(?:^|;\s*)kin=([^;]+)/)?.[1];

    // Razorpay Webhook (public, verified strictly by x-razorpay-signature over exact raw body)
    if (req.method === 'POST' && u.pathname === '/api/billing/webhook/razorpay') {
      const rawBuf = await readRawBody(req);
      const out = await call('billing', '/webhook/razorpay', {
        method: 'POST',
        body: rawBuf.toString('utf8'),
        headers: {
          'x-razorpay-signature': String(req.headers['x-razorpay-signature'] || ''),
          'x-razorpay-event-id': String(req.headers['x-razorpay-event-id'] || ''),
        },
      });
      return send(res, 200, out);
    }

    // Cookie requests that change data must be same-origin JSON (CSRF defense-in-depth alongside SameSite=Strict).
    if (req.method !== 'GET' && !bearer) {
      assertSameOrigin(req);
      if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'Send JSON');
    }
    if (u.pathname === '/api/chat/events') assertSameOrigin(req);

    // Public branding/catalog config
    if (req.method === 'GET' && u.pathname === '/api/billing/public/config') {
      const out = await call('billing', '/public/config');
      return send(res, 200, out);
    }

    // Public live username availability check for onboarding
    if (req.method === 'GET' && u.pathname === '/api/auth/available') {
      limit('api', 'ip:' + ip, Number(process.env.API_PER_MINUTE || 300));
      const out = await call('auth', '/available' + u.search);
      return send(res, 200, out);
    }

    // Public recruiter dossier view (read-only, shows only student-shared entries)
    const pubDossier = u.pathname.match(/^\/api\/dossier\/public\/([A-Za-z0-9_-]+)$/);
    if (req.method === 'GET' && pubDossier) {
      limit('api', 'ip:' + ip, Number(process.env.API_PER_MINUTE || 300));
      const out = await call('dossier', '/public/' + encodeURIComponent(pubDossier[1]));
      return send(res, 200, out);
    }

    // Public Client Guest Portal (access via Client Project ID + optional x-client-passcode header — brute-force throttled)
    const clientPortalGet = u.pathname.match(/^\/api\/projects\/client\/([A-Za-z0-9_-]+)$/);
    if (req.method === 'GET' && clientPortalGet) {
      limit('auth', 'portal:' + ip, Number(process.env.AUTH_PER_MINUTE || 20));
      const out = await call('projects', '/client/' + encodeURIComponent(clientPortalGet[1]) + u.search, {
        headers: req.headers['x-client-passcode'] ? { 'x-client-passcode': String(req.headers['x-client-passcode']) } : undefined,
      });
      return send(res, 200, out);
    }
    const clientPortalReq = u.pathname.match(/^\/api\/projects\/client\/([A-Za-z0-9_-]+)\/requests$/);
    if (req.method === 'POST' && clientPortalReq) {
      limit('auth', 'portal-req:' + ip, Number(process.env.AUTH_PER_MINUTE || 20));
      const out = await call('projects', '/client/' + encodeURIComponent(clientPortalReq[1]) + '/requests', {
        method: 'POST',
        body: await readBody(req),
        headers: req.headers['x-client-passcode'] ? { 'x-client-passcode': String(req.headers['x-client-passcode']) } : undefined,
      });
      return send(res, 200, out);
    }

    // Public auth endpoints (strictly POST only)
    if (req.method === 'POST' && ['/api/auth/register', '/api/auth/login', '/api/auth/reset/request', '/api/auth/reset/confirm', '/api/auth/recover-key', '/api/auth/supabase/exchange'].includes(u.pathname)) {
      limit('auth', 'ip:' + ip, Number(process.env.AUTH_PER_MINUTE || 20));
      const body = await readBody(req);
      if (u.pathname === '/api/auth/supabase/exchange' && !body.accessToken && bearer) {
        body.accessToken = bearer;
      }
      const out = await call('auth', u.pathname.slice('/api/auth'.length), { method: 'POST', body });
      if (out.token) res.setHeader('set-cookie', cookie(req, out.token, 7 * 86400));
      return send(res, 200, out);
    }

    const user = await verifySession(rawToken);

    // Google OAuth can work both signed-out (sign-in/sign-up) and signed-in (link account)
    if (req.method === 'POST' && u.pathname === '/api/auth/google') {
      limit('auth', 'ip:' + ip, Number(process.env.AUTH_PER_MINUTE || 20));
      const out = await call('auth', '/google', { method: 'POST', body: await readBody(req), user });
      if (out.token) res.setHeader('set-cookie', cookie(req, out.token, 7 * 86400));
      return send(res, 200, out);
    }

    if (req.method === 'POST' && u.pathname === '/api/auth/logout') {
      if (user) await call('auth', '/logout', { method: 'POST', user }).catch(() => {});
      res.setHeader('set-cookie', cookie(req, '', 0));
      return send(res, 200, { ok: true });
    }
    if (!user) throw new HttpError(401, 'Please sign in');

    // Authenticated per-user rate limits
    limit('api', 'u:' + user.id, Number(process.env.API_PER_MINUTE || 300));
    if (req.method === 'POST' && /^\/api\/chat\/channels\/[^/]+\/messages$/.test(u.pathname)) {
      limit('msg', 'u:' + user.id, Number(process.env.MSG_PER_MINUTE || 60));
    }

    if (req.method === 'GET' && u.pathname === '/api/auth/me') return send(res, 200, user);
    if (req.method === 'GET' && u.pathname === '/api/auth/search') return send(res, 200, await call('auth', '/search' + u.search));
    if (req.method === 'POST' && u.pathname === '/api/auth/logout-all') {
      await call('auth', '/logout-all', { method: 'POST', user });
      res.setHeader('set-cookie', cookie(req, '', 0));
      return send(res, 200, { ok: true });
    }
    if (req.method === 'POST' && ['/api/auth/email/request', '/api/auth/email/verify', '/api/auth/key/rotate', '/api/auth/backup-password'].includes(u.pathname)) {
      const out = await call('auth', u.pathname.slice('/api/auth'.length), { method: 'POST', body: await readBody(req), user });
      return send(res, 200, out);
    }

    const [, svc, rest = ''] = u.pathname.match(/^\/api\/(\w+)(\/.*)?$/) || [];
    if (!SERVICES.includes(svc) || /^\/(internal|on-message|check|offline)(\/|$)/i.test(rest)) throw new HttpError(404, 'Not found');
    const cl = Number(req.headers['content-length'] || 0);
    if (cl > MAX_PROXY_BYTES) throw new HttpError(413, 'Request too large');
    const target = new URL(url(svc) + (rest || '/') + u.search);
    const proxyHeaders = {
      'content-type': 'application/json',
      'x-internal': INTERNAL,
      'x-user': encodeURIComponent(JSON.stringify(user)),
      ...(req.headers['content-length'] ? { 'content-length': req.headers['content-length'] } : {}),
      ...(req.headers['transfer-encoding'] ? { 'transfer-encoding': req.headers['transfer-encoding'] } : {}),
    };
    const proxy = http.request(target, { method: req.method, headers: proxyHeaders }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    proxy.on('error', () => { if (!res.headersSent) send(res, 502, { error: svc + ' service is not running' }); });
    res.on('close', () => proxy.destroy());
    req.pipe(proxy);
  } catch (e) {
    if (!e.status) console.error('gateway', e);
    if (!res.headersSent) send(res, e.status || 500, { error: e.status ? e.message : 'Something went wrong' });
  }
}).listen(process.env.PORT || PORTS.gateway, process.env.HOST || '127.0.0.1');
