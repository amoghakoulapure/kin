'use strict';
const crypto = require('crypto');
const { service, store, id, fail, need } = require('../lib/common');
const db = store('auth', { users: {}, sessions: {}, resets: {}, verifications: {} });
db.data.sessions ||= {};
db.data.resets ||= {};
db.data.verifications ||= {};

const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('base64url');
const digest = v => crypto.createHash('sha256').update(String(v)).digest('base64url');

function issueSession(u) {
  const sid = id();
  const exp = Date.now() + 7 * 864e5;
  db.data.sessions[sid] = { userId: u.id, exp, at: Date.now() };
  const p = Buffer.from(JSON.stringify({ id: u.id, name: u.name, sid, exp })).toString('base64url');
  const token = p + '.' + crypto.createHmac('sha256', need('TOKEN_SECRET')).update(p).digest('base64url');
  db.save();
  return token;
}

function verifyToken(token = '') {
  const [p, sig] = String(token).split('.');
  if (!p || !sig) return null;
  const good = crypto.createHmac('sha256', need('TOKEN_SECRET')).update(p).digest('base64url');
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  let payload;
  try { payload = JSON.parse(Buffer.from(p, 'base64url')); } catch { return null; }
  if (!payload || payload.exp <= Date.now()) return null;
  // Revocable session check (IMPROVE.md Step 2)
  if (payload.sid) {
    const sess = db.data.sessions[payload.sid];
    if (!sess || sess.userId !== payload.id || sess.exp <= Date.now()) return null;
  }
  const u = db.data.users[payload.id];
  if (!u) return null;
  return { id: u.id, name: u.name, sid: payload.sid || null, email: u.email || null, emailVerified: !!u.emailVerified };
}

function revokeAllForUser(userId) {
  for (const [sid, sess] of Object.entries(db.data.sessions)) {
    if (sess.userId === userId) delete db.data.sessions[sid];
  }
}

const reserved = ['kin', 'admin', 'system', 'support'];
const creds = b => {
  const name = String(b.username || '').toLowerCase(), pw = String(b.password || '');
  if (!/^[a-z0-9_]{3,20}$/.test(name)) fail(400, 'Username: 3-20 letters, numbers or _');
  if (pw.length < 8 || pw.length > 200) fail(400, 'Password needs at least 8 characters');
  return [name, pw];
};
const validEmail = e => {
  const s = String(e || '').trim().toLowerCase();
  if (!s) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || s.length > 120) fail(400, 'Enter a valid email address');
  return s;
};
const byName = n => Object.values(db.data.users).find(u => u.name === n);
const pubUser = u => ({ id: u.id, name: u.name, email: u.email || null, emailVerified: !!u.emailVerified });

service('auth', [
  ['POST', '/register', ({ body }) => {
    const [name, pw] = creds(body);
    const email = validEmail(body.email);
    if (reserved.includes(name) || byName(name)) fail(409, 'That username is taken');
    const salt = crypto.randomBytes(16).toString('base64url');
    const u = { id: id(), name, email, emailVerified: false, salt, hash: hash(pw, salt) };
    db.data.users[u.id] = u;
    const token = issueSession(u);
    return { token, user: pubUser(u) };
  }],
  ['POST', '/login', ({ body }) => {
    const [name, pw] = creds(body);
    const u = byName(name);
    if (!u || !crypto.timingSafeEqual(Buffer.from(hash(pw, u.salt)), Buffer.from(u.hash))) fail(401, 'Wrong username or password');
    const token = issueSession(u);
    return { token, user: pubUser(u) };
  }],
  ['POST', '/verify', ({ body }) => {
    const user = verifyToken(body.token);
    if (!user) fail(401, 'Session expired or revoked');
    return { user };
  }],
  ['POST', '/logout', ({ user }) => {
    if (user?.sid) { delete db.data.sessions[user.sid]; db.save(); }
    return { ok: true };
  }],
  ['POST', '/logout-all', ({ user }) => {
    if (!user) fail(401, 'Please sign in');
    revokeAllForUser(user.id);
    db.save();
    return { ok: true };
  }],
  // Email verification (IMPROVE.md Step 4)
  ['POST', '/email/request', ({ user, body }) => {
    if (!user) fail(401, 'Please sign in');
    const u = db.data.users[user.id];
    if (!u) fail(404, 'User not found');
    const email = validEmail(body.email || u.email);
    if (!email) fail(400, 'Provide an email address');
    u.email = email;
    u.emailVerified = false;
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    db.data.verifications[u.id] = { codeHash: digest(code), email, exp: Date.now() + 15 * 60_000 };
    db.save();
    return { ok: true, email, devCode: process.env.NODE_ENV === 'production' ? undefined : code };
  }],
  ['POST', '/email/verify', ({ user, body }) => {
    if (!user) fail(401, 'Please sign in');
    const rec = db.data.verifications[user.id];
    const code = String(body.code || '').trim().toUpperCase();
    if (!rec || rec.exp <= Date.now() || rec.codeHash !== digest(code)) fail(400, 'Invalid or expired verification code');
    const u = db.data.users[user.id];
    u.email = rec.email;
    u.emailVerified = true;
    delete db.data.verifications[user.id];
    db.save();
    return { ok: true, user: pubUser(u) };
  }],
  // Password reset (IMPROVE.md Step 4)
  ['POST', '/reset/request', ({ body }) => {
    const name = String(body.username || '').toLowerCase().trim();
    const u = byName(name);
    if (!u) return { ok: true, message: 'If that account exists, a reset code was prepared.' };
    const code = crypto.randomBytes(6).toString('base64url');
    db.data.resets[u.id] = { codeHash: digest(code), exp: Date.now() + 15 * 60_000 };
    db.save();
    return { ok: true, message: 'Reset code issued.', devCode: process.env.NODE_ENV === 'production' ? undefined : code };
  }],
  ['POST', '/reset/confirm', ({ body }) => {
    const name = String(body.username || '').toLowerCase().trim();
    const pw = String(body.password || '');
    const code = String(body.code || '').trim();
    if (pw.length < 8 || pw.length > 200) fail(400, 'Password needs at least 8 characters');
    const u = byName(name);
    const rec = u && db.data.resets[u.id];
    if (!u || !rec || rec.exp <= Date.now() || rec.codeHash !== digest(code)) fail(400, 'Invalid or expired reset code');
    const salt = crypto.randomBytes(16).toString('base64url');
    u.salt = salt;
    u.hash = hash(pw, salt);
    delete db.data.resets[u.id];
    revokeAllForUser(u.id); // Revoke all old sessions on password change
    db.save();
    return { ok: true };
  }],
  ['GET', '/lookup', ({ query }) => { const u = byName(String(query.get('username') || '').toLowerCase()); if (!u) fail(404, 'No user with that username'); return { id: u.id, name: u.name }; }],
  ['GET', '/names', ({ query }) => Object.fromEntries(String(query.get('ids') || '').split(',').filter(i => Object.hasOwn(db.data.users, i)).map(i => [i, db.data.users[i].name]))],
]);
