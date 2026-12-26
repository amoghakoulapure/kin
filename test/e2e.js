'use strict';
// Starts every service on a fresh data folder and walks through the main flows + IMPROVE.md checks.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kin-'));
const server = spawn(process.execPath, [path.join(__dirname, '..', 'run-all.js')], {
  env: { ...process.env, DATA_DIR: dir, AUTH_PER_MINUTE: '100', API_PER_MINUTE: '500', MSG_PER_MINUTE: '50', TURN_URLS: 'turn:turn.example.org:3478', TURN_SECRET: 'test-turn-secret-123456' },
  stdio: ['ignore', 'ignore', 'inherit'],
});
const base = 'http://127.0.0.1:8080/api', wait = ms => new Promise(r => setTimeout(r, ms));
let passed = 0;
const ok = (cond, name) => { assert(cond, name); passed++; console.log('ok', name); };
async function req(token, p, method = 'GET', body) {
  const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
  const raw = await r.text();
  try { return { ...JSON.parse(raw), http: r.status }; }
  catch (e) { throw new Error(`${method} ${p} -> HTTP ${r.status} non-JSON: ${JSON.stringify(raw)}`); }
}
async function main() {
  for (let i = 0; i < 60; i++) {
    await wait(200);
    try {
      if ((await Promise.all([4001,4002,4003,4004,4005,4006,4007,4008,4009].map(p => fetch(`http://127.0.0.1:${p}/health`)))).every(r => r.ok) && (await fetch('http://127.0.0.1:8080/')).ok) break;
    } catch {}
  }
  const user = async n => (await req(null, '/auth/register', 'POST', { username: n, password: 'password123' })).token;
  let a = await user('asha'), b = await user('bala'), c = await user('chen');
  ok(a && b && c, 'register three users');
  ok((await req(null, '/auth/register', 'POST', { username: 'asha', password: 'password123' })).http === 409, 'usernames are unique');
  ok((await req(null, '/auth/login', 'POST', { username: 'asha', password: 'wrongpass1' })).http === 401, 'wrong password rejected');
  ok((await req(null, '/chat/groups')).http === 401, 'sign-in required');
  ok((await fetch('http://127.0.0.1:4003/groups')).status === 403, 'services reject direct calls');
  ok((await req(a, '/chat/groups', 'POST', { name: 'Pod', members: ['bala'] })).http === 403, 'only friends can be added');
  await req(a, '/social/friends/request', 'POST', { username: 'bala' });
  const inc = (await req(b, '/social/friends')).incoming;
  await req(b, '/social/friends/respond', 'POST', { userId: inc[0].id, accept: true });
  ok((await req(a, '/social/friends')).friends[0].name === 'bala', 'friend request accepted');
  const g = await req(a, '/chat/groups', 'POST', { name: 'Pod', members: ['bala'] }), ch = g.channels[0].id;
  ok(g.members.length === 2, 'group chat created');
  ok((await req(c, `/chat/channels/${ch}/messages`)).http === 404, 'outsider cannot read messages');
  ok((await req(c, `/calls/${ch}/join`, 'POST')).http === 404, 'outsider cannot join call');
  ok((await req(a, '/chat/internal/emit', 'POST', { userIds: [], event: {} })).http === 404, 'internal routes are hidden');
  const say = async (t, text) => { await req(t, `/chat/channels/${ch}/messages`, 'POST', { text }); await wait(250); return (await req(t, `/chat/channels/${ch}/messages`)).messages.at(-1); };
  const agent = await req(a, `/agents/group/${g.id}`, 'POST', { name: 'helper' });
  ok(agent.id, 'agent created');
  ok((await req(b, `/agents/${agent.id}/examples`, 'POST', { q: 'x', a: 'y' })).http === 403, 'only owner teaches agent');
  ok((await say(b, '@helper when is the demo?')).text.startsWith("I don't know"), 'agent admits it does not know');
  await req(a, `/agents/${agent.id}/examples`, 'POST', { q: 'When is the demo?', a: 'Friday at 5 pm.' });
  ok((await say(b, '@helper when is our demo')).text === 'Friday at 5 pm.', 'agent answers after teaching');
  ok((await say(a, '@helper track: fix cart bug')).text.startsWith('Tracked #1'), 'agent tracks items');
  ok((await say(b, '@helper done 1')).text.startsWith('Done'), 'agent closes items');
  ok((await req(a, `/agents/${agent.id}/export`)).jsonl.includes('Friday'), 'training data export');
  // Phase 3.5: agent log visibility and deletion by user
  const bLogs = await req(b, `/agents/${agent.id}/logs`);
  ok(bLogs.logs.length >= 1, 'member can view own agent logs');
  await req(b, `/agents/${agent.id}/logs`, 'DELETE');
  ok((await req(b, `/agents/${agent.id}/logs`)).logs.length === 0, 'member can delete own agent logs');

  ok((await req(a, `/plugins/group/${g.id}`, 'POST', { name: 'x', command: 'x', url: 'http://127.0.0.1:4001/register' })).http === 403, 'unlisted plugin host refused');
  await req(a, `/plugins/group/${g.id}`, 'POST', { key: 'poll' });
  await say(a, '/poll Lunch? | Dosa | Poha');
  ok((await say(b, '/poll vote 2')).text.includes('Poha (1)'), 'poll plugin works');
  const t = await req(b, `/work/group/${g.id}/tickets`, 'POST', { title: 'Fix cart' });
  ok((await req(a, `/work/tickets/${t.id}`, 'PATCH', { comment: 'On it', status: 'doing' })).comments.length === 1, 'ticket comment and status');
  ok((await req(c, `/work/tickets/${t.id}`, 'PATCH', { status: 'done' })).http === 404, 'outsider cannot change ticket');
  const s = await req(a, '/work/sprints', 'POST', { title: 'QA audit', brief: 'Test checkout', stipend: 1500 });
  await req(c, `/work/sprints/${s.id}/apply`, 'POST');
  ok((await req(b, `/work/sprints/${s.id}/pick`, 'POST', { username: 'chen' })).http === 403, 'only poster picks');
  await req(a, `/work/sprints/${s.id}/pick`, 'POST', { username: 'chen' });
  await req(c, `/work/sprints/${s.id}/submit`, 'POST', { text: 'Found 3 bugs' });
  ok((await req(a, `/work/sprints/${s.id}/review`, 'POST', { text: 'Great', accept: true })).status === 'completed', 'sprint completed');
  ok((await req(b, '/work/sprints')).sprints[0].submission === undefined, 'others cannot see the delivery');

  // IMPROVE.md Step 6: ephemeral TURN ICE credentials
  const ice = await req(a, '/calls/ice');
  ok(ice.turnEnabled && ice.iceServers.length === 2, 'ephemeral TURN credentials issued');

  // IMPROVE.md Steps 7 & 8: Work Sim KIN-142 + isolated sandbox blocks hostile code
  const scenarios = await req(a, '/sim/scenarios');
  ok(scenarios.scenarios.some(sc => sc.id === 'KIN-142'), 'KIN-142 scenario available');
  const hostile = await req(a, '/sim/scenarios/KIN-142/attempt', 'POST', {
    code: `function applyDiscount() { return this.constructor.constructor("return process.env")(); }`,
  });
  ok(!hostile.passed, 'sandbox blocks hostile host escape');
  const goodAttempt = await req(a, '/sim/scenarios/KIN-142/attempt', 'POST', {
    code: `function applyDiscount(subtotal, percentOff, flatCoupon) { const afterPct = subtotal * (1 - percentOff / 100); return Math.round(Math.max(0, afterPct - flatCoupon) * 100) / 100; }`,
  });
  ok(goodAttempt.passed && goodAttempt.score === 100, 'KIN-142 shift passes hidden tests');

  // IMPROVE.md Step 9: Dossier evidence + recruiter sees only what was shared
  await wait(200);
  const myDossier = await req(a, '/dossier/me');
  ok(myDossier.entries.length >= 1, 'sim evidence recorded in dossier');
  const pubBefore = await req(null, `/dossier/public/${myDossier.shareToken}`);
  ok(pubBefore.entries.length === 0, 'recruiter sees nothing before student shares');
  await req(a, `/dossier/entries/${myDossier.entries[0].id}`, 'PATCH', { shared: true });
  const pubAfter = await req(null, `/dossier/public/${myDossier.shareToken}`);
  ok(pubAfter.entries.length === 1, 'recruiter sees only explicitly shared evidence');

  // IMPROVE.md Step 10: Three strangers form a pod and close a ticket
  const d = await user('diya'), e = await user('elias'), f = await user('farah');
  await req(d, '/work/pods/join', 'POST', { track: 'backend', level: 'intermediate', skillScore: 90 });
  await req(e, '/work/pods/join', 'POST', { track: 'backend', level: 'intermediate', skillScore: 85 });
  const podJoin = await req(f, '/work/pods/join', 'POST', { track: 'backend', level: 'intermediate', skillScore: 95 });
  ok(podJoin.matched && podJoin.pod.members.length === 3, 'three strangers matched into a pod');
  const closedPodTicket = await req(d, `/work/tickets/${podJoin.pod.starterTicketId}`, 'PATCH', { status: 'done', comment: 'Pod shipped!' });
  ok(closedPodTicket.status === 'done', 'pod members can close shared pod ticket');

  // IMPROVE.md Step 5: roles, kick, block
  const balaId = g.members.find(m => g.names[m] === 'bala');
  await req(a, `/chat/groups/${g.id}/roles`, 'POST', { userId: balaId, role: 'moderator' });
  const kicked = await req(a, `/chat/groups/${g.id}/kick`, 'POST', { userId: balaId });
  ok(!kicked.members.includes(balaId), 'owner can kick member from group');
  await req(a, '/social/block', 'POST', { username: 'chen' });
  ok((await req(c, '/social/friends/request', 'POST', { username: 'asha' })).http === 403, 'blocked user cannot send friend request');

  // IMPROVE.md Steps 2 & 4: email check, password reset, and revocable sessions (logout everywhere)
  const emailReq = await req(a, '/auth/email/request', 'POST', { email: 'asha@kin.local' });
  ok(emailReq.devCode, 'email verification code generated');
  const emailVer = await req(a, '/auth/email/verify', 'POST', { code: emailReq.devCode });
  ok(emailVer.user.emailVerified, 'email verified');
  const resetReq = await req(null, '/auth/reset/request', 'POST', { username: 'asha' });
  ok(resetReq.devCode, 'password reset code generated');
  const resetDone = await req(null, '/auth/reset/confirm', 'POST', { username: 'asha', code: resetReq.devCode, password: 'newpassword123' });
  ok(resetDone.ok, 'password reset succeeded');
  ok((await req(a, '/auth/me')).http === 401, 'old token revoked after password reset');
  const aNew = (await req(null, '/auth/login', 'POST', { username: 'asha', password: 'newpassword123' })).token;
  ok(aNew, 'login with new password works');
  await req(aNew, '/auth/logout-all', 'POST');
  ok((await req(aNew, '/auth/me')).http === 401, 'logout everywhere revokes token immediately');

  // Verify built React 19 3D book app + Kin SVG brand logos are served by gateway
  const homeHtml = await (await fetch('http://127.0.0.1:8080/')).text();
  ok(homeHtml.includes('Cormorant+Garamond') && homeHtml.includes('kin-icon.svg'), 'gateway serves built 3D book frontend');
  for (const logo of ['/kin-icon.svg', '/kin-mark.svg', '/kin-wordmark.svg']) {
    const lr = await fetch('http://127.0.0.1:8080' + logo);
    ok(lr.ok && (lr.headers.get('content-type') || '').includes('svg'), `gateway serves ${logo}`);
  }

  console.log(`\n${passed} checks passed`);
}
main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => { server.kill(); setTimeout(() => fs.rmSync(dir, { recursive: true, force: true }), 300); });
