'use strict';
// Signaling only: audio, video and screen share flow directly between browsers (WebRTC mesh).
// Includes ephemeral TURN REST credentials (IMPROVE.md Step 6) when TURN_SECRET & TURN_URLS are configured.
const crypto = require('crypto');
const { service, fail, call } = require('../lib/common');
const rooms = new Map(); // channelId -> Map(userId -> name)
const MAX = 6; // a mesh call gets heavy beyond this; use a media server for bigger rooms
const notify = (userIds, event) => call('chat', '/internal/emit', { method: 'POST', body: { userIds, event } }).catch(() => {});
const channel = (cid, user) => call('chat', '/internal/channel/' + encodeURIComponent(cid), { user });

function buildIceServers(user) {
  const servers = [{ urls: 'stun:stun.l.google.com:19302' }];
  if (process.env.TURN_URLS && process.env.TURN_SECRET) {
    const ttl = Number(process.env.TURN_TTL_SECONDS || 3600);
    const expiry = Math.floor(Date.now() / 1000) + ttl;
    const username = `${expiry}:${user.id}`;
    const credential = crypto.createHmac('sha1', process.env.TURN_SECRET).update(username).digest('base64');
    servers.push({
      urls: process.env.TURN_URLS.split(',').map(s => s.trim()).filter(Boolean),
      username,
      credential,
    });
  }
  return servers;
}

function drop(cid, uid) {
  const room = rooms.get(cid);
  if (!room?.delete(uid)) return;
  notify([...room.keys()], { type: 'call-left', channelId: cid, from: uid });
  if (!room.size) rooms.delete(cid);
}

service('calls', [
  ['GET', '/ice', ({ user }) => ({ iceServers: buildIceServers(user), turnEnabled: !!(process.env.TURN_URLS && process.env.TURN_SECRET) })],
  ['POST', '/:cid/join', async ({ user, params }) => {
    await channel(params.cid, user);
    const room = rooms.get(params.cid) || new Map();
    if (!room.has(user.id) && room.size >= MAX) fail(409, `Calls hold ${MAX} people`);
    const peers = [...room].filter(([i]) => i !== user.id).map(([i, name]) => ({ id: i, name }));
    rooms.set(params.cid, room.set(user.id, user.name));
    return { peers, iceServers: buildIceServers(user) };
  }],
  ['POST', '/:cid/signal', ({ user, params, body }) => {
    const room = rooms.get(params.cid);
    if (!room?.has(user.id) || !room.has(body.to)) fail(403, 'Not in this call');
    notify([body.to], { type: 'call-signal', channelId: params.cid, from: user.id, name: user.name, data: body.data });
    return { ok: true };
  }],
  ['POST', '/:cid/leave', ({ user, params }) => { drop(params.cid, user.id); return { ok: true }; }],
  ['POST', '/offline', ({ user }) => { [...rooms.keys()].forEach(c => drop(c, user.id)); return { ok: true }; }],
]);
