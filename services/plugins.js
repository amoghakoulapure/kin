'use strict';
// A plugin is any web server that accepts a signed POST and returns {text}.
const crypto = require('crypto');
const { service, store, id, fail, call, text } = require('../lib/common');
const db = store('plugins', { installs: {} });
const ALLOWED = (process.env.PLUGIN_ALLOWED_HOSTS || '127.0.0.1:4100').split(',');
const SAMPLE = process.env.SAMPLE_PLUGIN_URL || 'http://127.0.0.1:4100';
const CATALOG = {
  poll: { name: 'Polls', command: 'poll', url: SAMPLE + '/poll', help: '/poll Lunch? | Dosa | Poha   then /poll vote 1' },
  standup: { name: 'Stand-up', command: 'standup', url: SAMPLE + '/standup', help: '/standup Fixed the cart bug   then /standup show' },
};
const group = (gid, user) => call('chat', '/internal/group/' + encodeURIComponent(gid), { user });
const installed = gid => Object.values(db.data.installs).filter(p => p.groupId === gid);
const pub = ({ secret, ...p }) => p;
const owner = async (gid, user) => { if ((await group(gid, user)).owner !== user.id) fail(403, 'Only the group owner can manage plugins'); };

service('plugins', [
  ['GET', '/group/:gid', async ({ user, params }) => { await group(params.gid, user); return { installed: installed(params.gid).map(pub), catalog: CATALOG }; }],
  ['POST', '/group/:gid', async ({ user, params, body }) => {
    await owner(params.gid, user);
    let p = Object.hasOwn(CATALOG, body.key) ? CATALOG[body.key] : null;
    if (!p) {
      let u; try { u = new URL(body.url); } catch { fail(400, 'Enter a valid plugin URL'); }
      if (!['http:', 'https:'].includes(u.protocol) || !ALLOWED.includes(u.host)) fail(403, 'This host is not on the allowed list. Ask the server operator to add it.');
      // Server-side entitlement check for custom webhook plugins
      const check = await call('billing', `/internal/check?userId=${encodeURIComponent(user.id)}&userName=${encodeURIComponent(user.name)}&cohort=${encodeURIComponent(user.cohort || 'standard')}&itemKey=feature_custom_plugins`);
      if (!check.allowed) fail(402, `Upgrade required to install custom plugins (${check.itemName || 'feature_custom_plugins'})`);
      p = { name: text(body.name, 30, 'Name'), command: text(body.command, 20, 'Command').toLowerCase(), url: u.href, help: '' };
    }
    if (installed(params.gid).some(x => x.command === p.command)) fail(409, `/${p.command} is already installed`);
    const inst = { ...p, id: id(), groupId: params.gid, secret: crypto.randomBytes(24).toString('base64url') };
    db.data.installs[inst.id] = inst; db.save();
    return { ...pub(inst), secret: inst.secret }; // shown once, so a custom plugin can check signatures
  }],
  ['DELETE', '/group/:gid/:pid', async ({ user, params }) => { await owner(params.gid, user); if (db.data.installs[params.pid]?.groupId === params.gid) delete db.data.installs[params.pid]; db.save(); return { ok: true }; }],
  ['POST', '/on-message', async ({ user, body }) => {
    await group(body.groupId, user);
    const [, command, args = ''] = body.text.match(/^\/(\w+)\s*([\s\S]*)/) || [];
    const p = installed(body.groupId).find(p => p.command === command?.toLowerCase());
    if (!p) return {};
    const payload = JSON.stringify({ groupId: body.groupId, channelId: body.channelId, user: user.name, args, at: Date.now() });
    const r = await fetch(p.url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000), body: payload,
      headers: { 'content-type': 'application/json', 'x-kin-signature': crypto.createHmac('sha256', p.secret).update(payload).digest('hex') } });
    if (!r.ok) fail(502, `${p.name} returned ${r.status}`);
    return { reply: { name: p.name, text: String((await r.json()).text || '') } };
  }],
]);
