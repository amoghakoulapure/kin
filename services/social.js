'use strict';
const { service, store, id, fail, call, text } = require('../lib/common');
const db = store('social', { links: {}, blocks: {}, reports: [] }); // links: "a:b" -> {from, status}
db.data.blocks ||= {}; // blockerId -> [blockedId, ...]
db.data.reports ||= [];

const key = (a, b) => [a, b].sort().join(':');
const isBlockedBetween = (a, b) => (db.data.blocks[a] || []).includes(b) || (db.data.blocks[b] || []).includes(a);
const emitSocial = ids => call('chat', '/internal/emit', { method: 'POST', body: { userIds: [...new Set(ids)], event: { type: 'social-updated' } } }).catch(() => {});

async function list(user) {
  const rows = Object.entries(db.data.links).map(([k, v]) => ({ ids: k.split(':'), ...v })).filter(r => r.ids.includes(user.id));
  const other = r => r.ids.find(i => i !== user.id);
  const blockedIds = db.data.blocks[user.id] || [];
  const allIds = [...new Set([...rows.map(other), ...blockedIds])];
  const names = allIds.length ? await call('auth', '/names?ids=' + allIds.join(',')) : {};
  const pick = f => rows.filter(f).map(r => ({ id: other(r), name: names[other(r)] }));
  return {
    friends: pick(r => r.status === 'friends'),
    incoming: pick(r => r.status === 'pending' && r.from !== user.id),
    outgoing: pick(r => r.status === 'pending' && r.from === user.id),
    blocked: blockedIds.map(bid => ({ id: bid, name: names[bid] || bid })),
  };
}

service('social', [
  ['GET', '/friends', ({ user }) => list(user)],
  ['POST', '/friends/request', async ({ user, body }) => {
    const other = await call('auth', '/lookup?username=' + encodeURIComponent(text(body.username, 20, 'Username')));
    if (other.id === user.id) fail(400, 'That is your own username');
    if (isBlockedBetween(user.id, other.id)) fail(403, 'Cannot connect with this user');
    const k = key(user.id, other.id), link = db.data.links[k];
    if (link?.status === 'friends') fail(409, 'You are already friends');
    db.data.links[k] = link && link.from !== user.id ? { from: link.from, status: 'friends' } : { from: user.id, status: 'pending' };
    db.save(); emitSocial([user.id, other.id]); return list(user);
  }],
  ['POST', '/friends/respond', ({ user, body }) => {
    const otherId = String(body.userId);
    const k = key(user.id, otherId), link = db.data.links[k];
    if (!link || link.status !== 'pending' || link.from === user.id) fail(404, 'No request to answer');
    if (body.accept) link.status = 'friends'; else delete db.data.links[k];
    db.save(); emitSocial([user.id, otherId]); return list(user);
  }],
  ['POST', '/friends/remove', ({ user, body }) => { const otherId = String(body.userId); delete db.data.links[key(user.id, otherId)]; db.save(); emitSocial([user.id, otherId]); return list(user); }],
  // Block, Unblock, and Report (IMPROVE.md Step 5)
  ['POST', '/block', async ({ user, body }) => {
    const targetId = body.userId || (await call('auth', '/lookup?username=' + encodeURIComponent(text(body.username, 20, 'Username')))).id;
    if (targetId === user.id) fail(400, 'Cannot block yourself');
    const arr = (db.data.blocks[user.id] ||= []);
    if (!arr.includes(targetId)) arr.push(targetId);
    delete db.data.links[key(user.id, targetId)];
    db.save();
    emitSocial([user.id, targetId]);
    return list(user);
  }],
  ['POST', '/unblock', ({ user, body }) => {
    const targetId = String(body.userId);
    db.data.blocks[user.id] = (db.data.blocks[user.id] || []).filter(i => i !== targetId);
    db.save();
    emitSocial([user.id, targetId]);
    return list(user);
  }],
  ['POST', '/report', async ({ user, body }) => {
    const target = body.username
      ? await call('auth', '/lookup?username=' + encodeURIComponent(text(body.username, 20, 'Username')))
      : { id: text(body.userId, 40, 'User ID'), name: body.userId };
    const reason = text(body.reason, 500, 'Reason');
    const r = { id: id(), by: user.id, targetId: target.id, reason, at: Date.now() };
    db.data.reports.push(r);
    db.save();
    return { ok: true, reportId: r.id };
  }],
  ['GET', '/check', ({ query }) => {
    const a = query.get('a'), b = query.get('b');
    return { friends: db.data.links[key(a, b)]?.status === 'friends', blocked: isBlockedBetween(a, b) };
  }],
]);
