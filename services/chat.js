'use strict';
const { service, store, id, fail, call, text } = require('../lib/common');
const db = store('chat', { groups: {}, messages: {} });
const streams = new Map(); // userId -> Set of open event streams

const emit = (userIds, event) => userIds.forEach(u => streams.get(u)?.forEach(res => res.write(`data: ${JSON.stringify(event)}\n\n`)));
const broadcast = event => streams.forEach(set => set.forEach(res => res.write(`data: ${JSON.stringify(event)}\n\n`)));
const group = (gid, user) => {
  const g = Object.hasOwn(db.data.groups, gid) ? db.data.groups[gid] : null;
  if (!g || !g.members.includes(user.id)) fail(404, 'Group not found');
  return g;
};
const byChannel = (cid, user) => {
  const g = Object.values(db.data.groups).find(g => g.channels.some(c => c.id === cid));
  if (!g) fail(404, 'Channel not found');
  return group(g.id, user);
};
const roleOf = (g, uid) => g.owner === uid ? 'owner' : (g.roles?.[uid] || 'member');
const view = async g => ({
  ...g,
  roles: Object.fromEntries(g.members.map(m => [m, roleOf(g, m)])),
  names: await call('auth', '/names?ids=' + g.members.join(',')),
  online: g.members.filter(m => streams.get(m)?.size),
});
const friendId = async (user, username) => {
  const other = await call('auth', '/lookup?username=' + encodeURIComponent(text(username, 20, 'Username')));
  const { friends, blocked } = await call('social', `/check?a=${user.id}&b=${other.id}`);
  if (blocked) fail(403, 'Cannot connect with this user');
  if (!friends) fail(403, `Add ${other.name} as a friend first`);
  return other.id;
};
const create = (name, type, members, owner) => {
  const g = { id: id(), name, type, owner, roles: { [owner]: 'owner' }, members, channels: [{ id: id(), name: 'general' }] };
  db.data.groups[g.id] = g; db.save();
  emit(members, { type: 'groups' });
  return g;
};
function post(g, channelId, authorId, author, body, bot = false) {
  const m = { id: id(), authorId, author, text: body, bot, at: Date.now() };
  (db.data.messages[channelId] ||= []).push(m); db.save();
  emit(g.members, { type: 'message', groupId: g.id, channelId, message: m });
  return m;
}
// Slash commands go to plugins; mentions, !prefixes, bound-channel messages & Shield hygiene go to agents. Bot messages never trigger bots.
async function dispatch(g, channelId, user, body) {
  const target = body.startsWith('/') ? 'plugins' : 'agents';
  const ch = g.channels.find(c => c.id === channelId);
  try {
    const { reply } = await call(target, '/on-message', {
      method: 'POST',
      body: { groupId: g.id, channelId, channelName: ch?.name || 'general', text: body },
      user,
    });
    if (reply) post(g, channelId, 'bot', reply.name, String(reply.text).slice(0, 2000), true);
  } catch (e) {
    if (body.startsWith('/') || /^[@!]/.test(body)) {
      post(g, channelId, 'bot', 'system', `${target} is unavailable: ${e.message}`, true);
    }
  }
}

service('chat', [
  ['GET', '/events', ({ req, res, user }) => {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    res.write(': connected\n\n');
    if (!streams.has(user.id)) streams.set(user.id, new Set());
    streams.get(user.id).add(res);
    const ping = setInterval(() => res.write(': ping\n\n'), 25_000);
    req.on('close', () => {
      clearInterval(ping); streams.get(user.id).delete(res);
      if (!streams.get(user.id).size) call('calls', '/offline', { method: 'POST', user }).catch(() => {});
    });
  }],
  ['GET', '/groups', async ({ user }) => ({ groups: await Promise.all(Object.values(db.data.groups).filter(g => g.members.includes(user.id)).map(view)) })],
  ['POST', '/groups', async ({ user, body }) => {
    const members = new Set([user.id]);
    for (const n of (Array.isArray(body.members) ? body.members.slice(0, 50) : [])) members.add(await friendId(user, n));
    return view(create(text(body.name, 40, 'Group name'), 'server', [...members], user.id));
  }],
  ['POST', '/dm', async ({ user, body }) => {
    const other = await friendId(user, body.username);
    const found = Object.values(db.data.groups).find(g => g.type === 'dm' && g.members.includes(user.id) && g.members.includes(other));
    return view(found || create('Direct message', 'dm', [user.id, other], user.id));
  }],
  ['POST', '/groups/:gid/members', async ({ user, params, body }) => {
    const g = group(params.gid, user);
    if (g.type === 'dm') fail(400, 'Create a group to add more people');
    const other = await friendId(user, body.username);
    if (!g.members.includes(other)) { g.members.push(other); db.save(); emit(g.members, { type: 'groups' }); }
    return view(g);
  }],
  // Kick & Roles (IMPROVE.md Step 5)
  ['POST', '/groups/:gid/kick', ({ user, params, body }) => {
    const g = group(params.gid, user);
    if (g.type === 'dm') fail(400, 'Cannot kick in a direct message');
    const actorRole = roleOf(g, user.id);
    if (!['owner', 'moderator'].includes(actorRole)) fail(403, 'Only owners and moderators can kick members');
    const targetId = String(body.userId || '');
    if (!g.members.includes(targetId)) fail(404, 'Member not found');
    if (targetId === g.owner) fail(403, 'Cannot kick the group owner');
    if (actorRole === 'moderator' && roleOf(g, targetId) !== 'member') fail(403, 'Moderators can only kick regular members');
    g.members = g.members.filter(m => m !== targetId);
    if (g.roles) delete g.roles[targetId];
    db.save();
    emit([...g.members, targetId], { type: 'groups' });
    return view(g);
  }],
  ['POST', '/groups/:gid/roles', ({ user, params, body }) => {
    const g = group(params.gid, user);
    if (g.owner !== user.id) fail(403, 'Only the group owner can change roles');
    const targetId = String(body.userId || '');
    const role = String(body.role || '');
    if (!g.members.includes(targetId) || targetId === g.owner) fail(400, 'Invalid target member');
    if (!['moderator', 'member'].includes(role)) fail(400, 'Role must be moderator or member');
    g.roles ||= {};
    g.roles[targetId] = role;
    db.save();
    emit(g.members, { type: 'groups' });
    return view(g);
  }],
  ['POST', '/groups/:gid/leave', ({ user, params }) => {
    const g = group(params.gid, user);
    g.members = g.members.filter(m => m !== user.id);
    if (g.members.length === 0) {
      delete db.data.groups[g.id];
    } else if (g.owner === user.id) {
      g.owner = g.members[0];
    }
    db.save(); emit([...g.members, user.id], { type: 'groups' }); return { ok: true };
  }],
  ['POST', '/groups/:gid/channels', ({ user, params, body }) => {
    const g = group(params.gid, user);
    if (!['owner', 'moderator'].includes(roleOf(g, user.id))) fail(403, 'Only owners and moderators can create channels');
    if (g.channels.length >= 30) fail(409, 'Channel limit reached for this group');
    g.channels.push({ id: id(), name: text(body.name, 30, 'Channel name') }); db.save(); emit(g.members, { type: 'groups' }); return view(g);
  }],
  ['GET', '/groups/:gid/export', ({ user, params }) => { const g = group(params.gid, user); return { group: g.name, channels: g.channels.map(c => ({ name: c.name, messages: db.data.messages[c.id] || [] })) }; }],
  ['GET', '/channels/:cid/messages', ({ user, params }) => { byChannel(params.cid, user); return { messages: (db.data.messages[params.cid] || []).slice(-200) }; }],
  ['POST', '/channels/:cid/messages', ({ user, params, body }) => {
    const g = byChannel(params.cid, user), t = text(body.text, 2000, 'Message');
    const m = post(g, params.cid, user.id, user.name, t);
    dispatch(g, params.cid, user, t);
    return m;
  }],
  // Internal helpers used by other services (the gateway never forwards these).
  ['GET', '/internal/group/:gid', ({ user, params }) => group(params.gid, user)],
  ['GET', '/internal/channel/:cid', ({ user, params }) => { const g = byChannel(params.cid, user); return { groupId: g.id, members: g.members }; }],
  ['POST', '/internal/pod-group', async ({ body }) => {
    const members = Array.isArray(body.members) ? [...new Set(body.members)] : [];
    if (members.length < 2) fail(400, 'Pod needs at least 2 members');
    return view(create(text(body.name || 'Pod', 40, 'Pod name'), 'pod', members, members[0]));
  }],
  ['POST', '/internal/post', ({ body }) => {
    const g = Object.hasOwn(db.data.groups, body.groupId) ? db.data.groups[body.groupId] : null;
    if (!g) fail(404, 'Group not found');
    return post(g, body.channelId, 'bot', text(body.name || 'Tasky', 30, 'Bot name'), text(body.text, 2000, 'Text'), true);
  }],
  ['POST', '/internal/channel-create', ({ body }) => {
    const g = Object.hasOwn(db.data.groups, body.groupId) ? db.data.groups[body.groupId] : null;
    if (!g) fail(404, 'Group not found');
    const name = text(body.name, 30, 'Channel name').toLowerCase();
    let existing = g.channels.find(c => c.name === name);
    if (!existing) {
      existing = { id: id(), name };
      g.channels.push(existing);
      db.save();
      emit(g.members, { type: 'groups' });
    }
    return existing;
  }],
  ['POST', '/internal/emit', ({ body }) => { emit(body.userIds, body.event); return { ok: true }; }],
  ['POST', '/internal/broadcast', ({ body }) => { broadcast(body.event); return { ok: true }; }],
]);
