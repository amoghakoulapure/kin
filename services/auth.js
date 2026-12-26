'use strict';
// Multi-layer Auth service:
// - Unique Username + Scoped Auth Key (kin_key_...) + optional Backup Password (scrypt/Argon2-ready)
// - Legacy Username + Password login preserved for full backward compatibility
// - Google OAuth account sign-in & linking
// - Emergency Auth Key Recovery (Email + Backup Password or time-limited Reset Code)
// - Revocable Sessions (logout & logout-all) + Admin role support
const crypto = require('crypto');
const { service, store, id, fail, need, getSupabaseAuthConfig } = require('../lib/common');
const db = store('auth', { users: {}, sessions: {}, resets: {}, verifications: {} });
db.data.sessions ||= {};
db.data.resets ||= {};
db.data.verifications ||= {};

const ADMIN_ALLOWLIST = new Set(
  (process.env.ADMIN_USERS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
);

const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('base64url');
const legacyDigest = v => crypto.createHash('sha256').update(String(v)).digest('base64url');
const digest = v => crypto.createHmac('sha256', need('TOKEN_SECRET')).update(String(v)).digest('base64url');
const safeEqual = (a, b) => {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
};
const verifyAuthKeyHash = (rawKey, storedHash) => {
  if (!rawKey || !storedHash) return { ok: false, legacy: false };
  if (safeEqual(digest(rawKey), storedHash)) return { ok: true, legacy: false };
  if (safeEqual(legacyDigest(rawKey), storedHash)) return { ok: true, legacy: true };
  return { ok: false, legacy: false };
};
const allowFirstUserAdmin = () =>
  Object.keys(db.data.users).length === 0 && ADMIN_ALLOWLIST.size === 0 && process.env.NODE_ENV !== 'production';
const allowDevResetCodes = () =>
  process.env.KIN_ALLOW_DEV_RESET_CODES === '1' && process.env.NODE_ENV !== 'production';
const genAuthKey = () => 'kin_key_' + crypto.randomBytes(20).toString('base64url');
const keyPrefix = k => String(k).slice(0, 14) + '••••' + String(k).slice(-4);

function isAdminUser(u) {
  if (!u) return false;
  if (u.isAdmin) return true;
  if (ADMIN_ALLOWLIST.has(u.name)) return true;
  return false;
}

const pubUser = u => ({
  id: u.id,
  name: u.name,
  email: u.email || null,
  emailVerified: !!u.emailVerified,
  googleEmail: u.googleEmail || null,
  authKeyHint: u.authKeyHint || null,
  hasBackupPassword: !!u.hash,
  isAdmin: isAdminUser(u),
  cohort: u.cohort || 'standard',
});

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
  if (payload.sid) {
    const sess = db.data.sessions[payload.sid];
    if (!sess || sess.userId !== payload.id || sess.exp <= Date.now()) return null;
  }
  const u = db.data.users[payload.id];
  if (!u) return null;
  return { ...pubUser(u), sid: payload.sid || null };
}

function revokeAllForUser(userId) {
  for (const [sid, sess] of Object.entries(db.data.sessions)) {
    if (sess.userId === userId) delete db.data.sessions[sid];
  }
}

const reserved = ['kin', 'kim', 'admin', 'system', 'support'];
const validUsername = raw => {
  const name = String(raw || '').toLowerCase().trim();
  if (!/^[a-z0-9_]{3,20}$/.test(name)) fail(400, 'Username: 3-20 lowercase letters, numbers or _');
  return name;
};
const validPassword = raw => {
  const pw = String(raw || '');
  if (pw.length < 8 || pw.length > 200) fail(400, 'Password needs at least 8 characters');
  return pw;
};
const validEmail = e => {
  const s = String(e || '').trim().toLowerCase();
  if (!s) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || s.length > 120) fail(400, 'Enter a valid email address');
  return s;
};
const byName = n => Object.values(db.data.users).find(u => u.name === n);
const byGoogleEmail = e => Object.values(db.data.users).find(u => u.googleEmail === e);
const bySupabaseId = sid => Object.values(db.data.users).find(u => u.supabaseId === sid);

// Verify a Supabase Auth JWT server-side via Supabase Auth /auth/v1/user (never trusts client claims or user_metadata for roles)
async function verifySupabaseAccessToken(accessToken) {
  const supa = getSupabaseAuthConfig();
  if (!supa || !accessToken || accessToken.split('.').length !== 3) return null;
  try {
    const r = await fetch(`${supa.baseUrl}/auth/v1/user`, {
      headers: {
        apikey: supa.apiKey,
        authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    const sbUser = await r.json().catch(() => null);
    if (!sbUser?.id) return null;

    // Security: only auto-link by email when BOTH Supabase email AND existing local user email are verified
    const verifiedEmailMatch =
      sbUser.email && sbUser.email_confirmed_at
        ? Object.values(db.data.users).find(x => x.email === sbUser.email.toLowerCase() && x.emailVerified === true)
        : null;
    let u = bySupabaseId(sbUser.id) || verifiedEmailMatch;
    let generatedKey = null;
    // Security: ONLY app_metadata (never user_metadata) may convey admin claims from Supabase JWTs
    const sbAdmin = sbUser.app_metadata?.role === 'admin' || sbUser.app_metadata?.is_admin === true;

    if (!u) {
      const rawDesired = (sbUser.user_metadata?.username || (sbUser.email ? sbUser.email.split('@')[0] : 'user'))
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_')
        .slice(0, 16);
      const baseName = rawDesired.length >= 3 ? rawDesired : 'kin_' + crypto.randomBytes(2).toString('hex');
      const finalName = !reserved.includes(baseName) && !byName(baseName) ? baseName : baseName.slice(0, 14) + '_' + crypto.randomBytes(2).toString('hex');
      generatedKey = genAuthKey();
      const isFirst = allowFirstUserAdmin();
      u = {
        id: id(),
        supabaseId: sbUser.id,
        name: finalName,
        email: sbUser.email ? sbUser.email.toLowerCase() : null,
        emailVerified: !!sbUser.email_confirmed_at,
        googleEmail: sbUser.app_metadata?.provider === 'google' ? (sbUser.email || null) : null,
        salt: null,
        hash: null,
        authKeyHash: digest(generatedKey),
        authKeyHint: keyPrefix(generatedKey),
        isAdmin: isFirst || sbAdmin || ADMIN_ALLOWLIST.has(finalName),
        cohort: 'standard',
        createdAt: Date.now(),
      };
      db.data.users[u.id] = u;
      db.save();
    } else {
      let dirty = false;
      if (!u.supabaseId) { u.supabaseId = sbUser.id; dirty = true; }
      if (sbUser.email_confirmed_at && !u.emailVerified) { u.emailVerified = true; dirty = true; }
      if (sbAdmin && !u.isAdmin) { u.isAdmin = true; dirty = true; }
      if (dirty) db.save();
    }
    return { user: { ...pubUser(u), supabaseId: u.supabaseId, authProvider: 'supabase' }, internalUser: u, authKey: generatedKey };
  } catch {
    return null;
  }
}

service('auth', [
  ['GET', '/available', ({ query }) => {
    const raw = String(query.get('username') || '').toLowerCase().trim();
    const formatOk = /^[a-z0-9_]{3,20}$/.test(raw);
    const available = formatOk && !reserved.includes(raw) && !byName(raw);
    return { username: raw, formatOk, available };
  }],

  ['POST', '/register', ({ body }) => {
    const name = validUsername(body.username);
    if (reserved.includes(name) || byName(name)) fail(409, 'That username is taken');
    const email = validEmail(body.email);
    const backupPw = body.password || body.backupPassword;
    let salt = null, pwHash = null;
    if (backupPw !== undefined && String(backupPw).length > 0) {
      validPassword(backupPw);
      salt = crypto.randomBytes(16).toString('base64url');
      pwHash = hash(String(backupPw), salt);
    } else if (!body.authKeyOnly) {
      fail(400, 'Password needs at least 8 characters');
    }

    const authKey = genAuthKey();
    const isFirst = allowFirstUserAdmin();
    const u = {
      id: id(),
      name,
      email,
      emailVerified: false,
      googleEmail: null,
      salt,
      hash: pwHash,
      authKeyHash: digest(authKey),
      authKeyHint: keyPrefix(authKey),
      isAdmin: isFirst || ADMIN_ALLOWLIST.has(name),
      cohort: 'standard',
      createdAt: Date.now(),
    };
    db.data.users[u.id] = u;
    const token = issueSession(u);
    return { token, authKey, user: pubUser(u) };
  }],

  ['POST', '/login', ({ body }) => {
    const name = validUsername(body.username);
    const u = byName(name);
    if (!u) fail(401, 'Wrong username or credentials');

    const givenKey = String(body.authKey || '').trim();
    const givenPw = String(body.password || '');

    let ok = false;
    if (givenKey && u.authKeyHash) {
      const check = verifyAuthKeyHash(givenKey, u.authKeyHash);
      if (check.ok) {
        ok = true;
        if (check.legacy) {
          u.authKeyHash = digest(givenKey);
          db.save();
        }
      }
    } else if (givenPw && u.hash && u.salt) {
      if (safeEqual(hash(givenPw, u.salt), u.hash)) ok = true;
    } else if (!givenKey && !givenPw) {
      fail(400, 'Enter your Auth Key or Password');
    }

    if (!ok) fail(401, givenKey ? 'Invalid username or Auth Key' : 'Wrong username or password');
    const token = issueSession(u);
    return { token, user: pubUser(u) };
  }],

  // Google OAuth Sign-In / Account Link: strictly requires verified Google ID token when GOOGLE_CLIENT_ID is set or in production
  ['POST', '/google', async ({ user, body }) => {
    const googleEmail = validEmail(body.email);
    if (!googleEmail) fail(400, 'Provide a valid Google account email');
    const allowDevBypass = process.env.ALLOW_DEV_GOOGLE_OAUTH === '1' && process.env.NODE_ENV !== 'production';
    if (process.env.GOOGLE_CLIENT_ID || !allowDevBypass) {
      if (!body.idToken) fail(401, 'Verified Google ID token is required (use Supabase Google OAuth)');
      const info = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(body.idToken)}`).then(r => r.json()).catch(() => null);
      if (!info || info.aud !== process.env.GOOGLE_CLIENT_ID || info.email?.toLowerCase() !== googleEmail || info.email_verified !== 'true') {
        fail(401, 'Google token verification failed');
      }
    }
    // Linking to existing logged-in user
    if (user) {
      const u = db.data.users[user.id];
      if (!u) fail(404, 'User not found');
      const existing = byGoogleEmail(googleEmail);
      if (existing && existing.id !== u.id) fail(409, 'That Google account is already linked to another user');
      u.googleEmail = googleEmail;
      if (!u.email) { u.email = googleEmail; u.emailVerified = true; }
      db.save();
      return { ok: true, user: pubUser(u) };
    }
    // Sign-in or auto-create via Google
    let u = byGoogleEmail(googleEmail);
    let generatedKey = null;
    if (!u) {
      const desired = body.username
        ? validUsername(body.username)
        : googleEmail.split('@')[0].replace(/[^a-z0-9_]/g, '_').slice(0, 14) + '_' + crypto.randomBytes(2).toString('hex');
      const finalName = (!reserved.includes(desired) && !byName(desired)) ? desired : 'kin_' + crypto.randomBytes(3).toString('hex');
      generatedKey = genAuthKey();
      const isFirst = allowFirstUserAdmin();
      u = {
        id: id(),
        name: finalName,
        email: googleEmail,
        emailVerified: true,
        googleEmail,
        salt: null,
        hash: null,
        authKeyHash: digest(generatedKey),
        authKeyHint: keyPrefix(generatedKey),
        isAdmin: isFirst || ADMIN_ALLOWLIST.has(finalName),
        cohort: 'standard',
        createdAt: Date.now(),
      };
      db.data.users[u.id] = u;
    }
    const token = issueSession(u);
    return { token, authKey: generatedKey, user: pubUser(u) };
  }],

  // Rotate Auth Key while signed in
  ['POST', '/key/rotate', ({ user }) => {
    if (!user) fail(401, 'Please sign in');
    const u = db.data.users[user.id];
    if (!u) fail(404, 'User not found');
    const authKey = genAuthKey();
    u.authKeyHash = digest(authKey);
    u.authKeyHint = keyPrefix(authKey);
    db.save();
    return { ok: true, authKey, user: pubUser(u) };
  }],

  // Set or update Backup Password & Recovery Email from Account Security tab
  ['POST', '/backup-password', ({ user, body }) => {
    if (!user) fail(401, 'Please sign in');
    const u = db.data.users[user.id];
    if (!u) fail(404, 'User not found');
    if (body.email !== undefined) u.email = validEmail(body.email);
    if (body.password) {
      const pw = validPassword(body.password);
      const salt = crypto.randomBytes(16).toString('base64url');
      u.salt = salt;
      u.hash = hash(pw, salt);
    }
    db.save();
    return { ok: true, user: pubUser(u) };
  }],

  // Emergency Recovery ("Lost / Missing Auth Key?"): require matching Email + Backup Password -> rotate Auth Key
  ['POST', '/recover-key', ({ body }) => {
    const name = validUsername(body.username);
    const email = validEmail(body.email);
    const pw = String(body.backupPassword || '');
    const u = byName(name);
    if (!u || !u.hash || !u.salt) fail(401, 'Recovery not available for this account');
    if (!email || !u.email || u.email !== email) fail(401, 'Recovery email is required and must match');
    const candidate = Buffer.from(hash(pw, u.salt));
    const expected = Buffer.from(u.hash);
    if (candidate.length !== expected.length || !crypto.timingSafeEqual(candidate, expected)) {
      fail(401, 'Invalid backup password');
    }
    const authKey = genAuthKey();
    u.authKeyHash = digest(authKey);
    u.authKeyHint = keyPrefix(authKey);
    revokeAllForUser(u.id);
    const token = issueSession(u);
    return { ok: true, authKey, token, user: pubUser(u) };
  }],

  ['POST', '/verify', async ({ body }) => {
    const localUser = verifyToken(body.token);
    if (localUser) return { user: localUser };
    // Fallback: verify Supabase Auth JWT directly against Supabase Auth server
    const sb = await verifySupabaseAccessToken(body.token);
    if (sb) return { user: sb.user };
    fail(401, 'Session expired or revoked');
  }],
  ['POST', '/supabase/exchange', async ({ body }) => {
    const accessToken = String(body.accessToken || '').trim();
    const sb = await verifySupabaseAccessToken(accessToken);
    if (!sb) fail(401, 'Invalid or expired Supabase session');
    const token = issueSession(sb.internalUser);
    return { token, authKey: sb.authKey, user: sb.user };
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
    return { ok: true, email, devCode: allowDevResetCodes() ? code : undefined };
  }],
  ['POST', '/email/verify', ({ user, body }) => {
    if (!user) fail(401, 'Please sign in');
    const rec = db.data.verifications[user.id];
    const code = String(body.code || '').trim().toUpperCase();
    if (!rec || rec.exp <= Date.now() || !safeEqual(rec.codeHash, digest(code))) fail(400, 'Invalid or expired verification code');
    const u = db.data.users[user.id];
    u.email = rec.email;
    u.emailVerified = true;
    delete db.data.verifications[user.id];
    db.save();
    return { ok: true, user: pubUser(u) };
  }],
  ['POST', '/reset/request', ({ body }) => {
    const name = String(body.username || '').toLowerCase().trim();
    const u = byName(name);
    if (!u) return { ok: true, message: 'If that account exists, a reset code was prepared.' };
    const code = crypto.randomBytes(6).toString('base64url');
    db.data.resets[u.id] = { codeHash: digest(code), exp: Date.now() + 15 * 60_000 };
    db.save();
    return { ok: true, message: 'If that account exists, a reset code was prepared.', devCode: allowDevResetCodes() ? code : undefined };
  }],
  ['POST', '/reset/confirm', ({ body }) => {
    const name = String(body.username || '').toLowerCase().trim();
    const pw = validPassword(body.password);
    const code = String(body.code || '').trim();
    const u = byName(name);
    const rec = u && db.data.resets[u.id];
    if (!u || !rec || rec.exp <= Date.now() || !safeEqual(rec.codeHash, digest(code))) fail(400, 'Invalid or expired reset code');
    const salt = crypto.randomBytes(16).toString('base64url');
    u.salt = salt;
    u.hash = hash(pw, salt);
    const authKey = genAuthKey();
    u.authKeyHash = digest(authKey);
    u.authKeyHint = keyPrefix(authKey);
    delete db.data.resets[u.id];
    revokeAllForUser(u.id);
    db.save();
    return { ok: true, authKey };
  }],
  ['GET', '/lookup', ({ query }) => {
    const u = byName(String(query.get('username') || '').toLowerCase());
    if (!u) fail(404, 'No user with that username');
    return { id: u.id, name: u.name, email: u.email || null, cohort: u.cohort || 'standard' };
  }],
  ['GET', '/search', ({ query }) => {
    const q = String(query.get('q') || '').toLowerCase().trim();
    const matches = Object.values(db.data.users)
      .filter(u => !q || u.name.includes(q))
      .slice(0, 25)
      .map(u => ({ id: u.id, name: u.name, cohort: u.cohort || 'standard', isAdmin: isAdminUser(u) }));
    return { users: matches };
  }],
  ['GET', '/names', ({ query }) => Object.fromEntries(String(query.get('ids') || '').split(',').filter(i => Object.hasOwn(db.data.users, i)).map(i => [i, db.data.users[i].name]))],
]);
