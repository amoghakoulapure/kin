'use strict';
// Dossier service (IMPROVE.md Step 9):
// Each verified score stores its evidence; the student controls what is shared with recruiters.
const crypto = require('crypto');
const { service, store, id, fail, text } = require('../lib/common');
const db = store('dossier', { profiles: {} }); // userId -> { userId, userName, shareToken, entries: [] }

function ensureProfile(userId, userName) {
  let p = db.data.profiles[userId];
  if (!p) {
    p = { userId, userName, shareToken: crypto.randomBytes(12).toString('base64url'), entries: [] };
    db.data.profiles[userId] = p;
    db.save();
  }
  return p;
}

service('dossier', [
  ['GET', '/me', ({ user }) => ensureProfile(user.id, user.name)],
  ['PATCH', '/entries/:eid', ({ user, params, body }) => {
    const p = ensureProfile(user.id, user.name);
    const e = p.entries.find(x => x.id === params.eid);
    if (!e) fail(404, 'Evidence entry not found');
    e.shared = !!body.shared;
    db.save();
    return p;
  }],
  ['POST', '/share/rotate', ({ user }) => {
    const p = ensureProfile(user.id, user.name);
    p.shareToken = crypto.randomBytes(12).toString('base64url');
    db.save();
    return { shareToken: p.shareToken };
  }],
  // Recruiter read-only view: sees ONLY entries explicitly marked shared === true (constant-time token match)
  ['GET', '/public/:token', ({ params }) => {
    const given = Buffer.from(String(params.token || ''));
    const p = Object.values(db.data.profiles).find(x => {
      const exp = Buffer.from(String(x.shareToken || ''));
      return exp.length > 0 && exp.length === given.length && crypto.timingSafeEqual(exp, given);
    });
    if (!p) fail(404, 'Dossier link not found');
    return {
      userName: p.userName,
      entries: p.entries.filter(e => e.shared),
      sharedCount: p.entries.filter(e => e.shared).length,
    };
  }],
  // Internal hook called by sim & work services to attach verified evidence
  ['POST', '/internal/record', ({ body }) => {
    const p = ensureProfile(text(body.userId, 40, 'User ID'), text(body.userName || 'member', 40, 'User name'));
    const entry = {
      id: id(),
      source: text(body.source || 'sim', 30, 'Source'),
      title: text(body.title, 120, 'Title'),
      score: Math.max(0, Math.min(100, Number(body.score) || 0)),
      summary: text(body.summary || 'Verified evidence', 500, 'Summary'),
      evidence: body.evidence || {},
      shared: false, // Private by default until the student explicitly shares it
      at: Date.now(),
    };
    p.entries.unshift(entry);
    db.save();
    return entry;
  }],
]);
