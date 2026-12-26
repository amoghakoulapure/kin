'use strict';
// Starts every service on a fresh data folder and walks through core flows, IMPROVE.md,
// Monetization (Razorpay webhooks, coupons, admin overrides), Auth Keys, Projects & Client Portal.
const { spawn } = require('child_process'), crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kin-'));
const WEBHOOK_SECRET = 'kin_e2e_webhook_secret_987654321';
const OFFSET = Number(process.env.KIN_TEST_PORT_OFFSET || 0);
const P = p => p + OFFSET;
const env = {
  ...process.env,
  DATA_DIR: dir,
  ADMIN_USERS: 'asha',
  AUTH_PER_MINUTE: '200',
  API_PER_MINUTE: '800',
  MSG_PER_MINUTE: '100',
  TURN_URLS: 'turn:turn.example.org:3478',
  TURN_SECRET: 'test-turn-secret-123456',
  RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
  ...(OFFSET ? {
    AUTH_URL: `http://127.0.0.1:${P(4001)}`,
    SOCIAL_URL: `http://127.0.0.1:${P(4002)}`,
    CHAT_URL: `http://127.0.0.1:${P(4003)}`,
    CALLS_URL: `http://127.0.0.1:${P(4004)}`,
    AGENTS_URL: `http://127.0.0.1:${P(4005)}`,
    PLUGINS_URL: `http://127.0.0.1:${P(4006)}`,
    WORK_URL: `http://127.0.0.1:${P(4007)}`,
    SIM_URL: `http://127.0.0.1:${P(4008)}`,
    DOSSIER_URL: `http://127.0.0.1:${P(4009)}`,
    BILLING_URL: `http://127.0.0.1:${P(4010)}`,
    PROJECTS_URL: `http://127.0.0.1:${P(4011)}`,
    SAMPLE_PLUGIN_URL: `http://127.0.0.1:${P(4100)}`,
    PLUGIN_ALLOWED_HOSTS: `127.0.0.1:${P(4100)}`,
  } : {}),
};

const server = spawn(process.execPath, [path.join(__dirname, '..', 'run-all.js')], { env, stdio: ['ignore', 'ignore', 'inherit'] });
const base = `http://127.0.0.1:${P(8080)}/api`, wait = ms => new Promise(r => setTimeout(r, ms));
let passed = 0;
const ok = (cond, name) => { assert(cond, name); passed++; console.log('ok', name); };
async function req(token, p, method = 'GET', body, extraHeaders = {}) {
  const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }), ...extraHeaders }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
  const raw = await r.text();
  try { return { ...JSON.parse(raw), http: r.status }; }
  catch { throw new Error(`${method} ${p} -> HTTP ${r.status} non-JSON: ${JSON.stringify(raw)}`); }
}
async function main() {
  for (let i = 0; i < 60; i++) {
    await wait(200);
    try {
      if ((await Promise.all([4001,4002,4003,4004,4005,4006,4007,4008,4009,4010,4011].map(p => fetch(`http://127.0.0.1:${P(p)}/health`)))).every(r => r.ok) && (await fetch(`http://127.0.0.1:${P(8080)}/`)).ok) break;
    } catch {}
  }
  ok((await req(null, '/auth/available?username=asha')).available === true, 'username availability check works');
  const regA = await req(null, '/auth/register', 'POST', { username: 'asha', password: 'password123', email: 'asha@kin.local' });
  const regB = await req(null, '/auth/register', 'POST', { username: 'bala', password: 'password123' });
  const regC = await req(null, '/auth/register', 'POST', { username: 'chen', password: 'password123' });
  let a = regA.token, b = regB.token, c = regC.token;
  ok(a && b && c && regA.authKey?.startsWith('kin_key_'), 'register three users & issue Auth Key');
  ok((await req(null, '/auth/login', 'POST', { username: 'asha', authKey: regA.authKey })).http === 200, 'login with Auth Key works');
  ok((await req(null, '/auth/register', 'POST', { username: 'asha', password: 'password123' })).http === 409, 'usernames are unique');
  ok((await req(null, '/auth/login', 'POST', { username: 'asha', password: 'wrongpass1' })).http === 401, 'wrong password rejected');
  ok((await req(null, '/chat/groups')).http === 401, 'sign-in required');
  ok((await req(null, '/projects/')).http === 401, 'projects route protected (401)');
  ok((await req(null, '/billing/me')).http === 401, 'billing route protected (401)');
  ok((await req(null, '/auth/supabase/exchange', 'POST', { accessToken: 'fake.jwt.token' })).http === 401, 'forged Supabase JWT rejected (401)');
  ok((await req(null, '/auth/google', 'POST', { email: 'victim@gmail.com' })).http === 401, 'unverified Google OAuth without idToken rejected (401)');
  ok((await req(null, '/auth/reset/request', 'POST', { username: 'asha' })).devCode === undefined, 'SEC-01: password reset request never leaks devCode by default');
  ok((await fetch(base + '/auth/login')).status === 401, 'GET /api/auth/login refused (strict POST)');
  const csrfRes = await fetch(base + '/auth/logout', { method: 'POST', headers: { 'content-type': 'application/json', cookie: 'kin=' + a, origin: 'https://evil.example' }, body: '{}' });
  ok(csrfRes.status === 403, 'SEC-04: cross-origin cookie mutation blocked (CSRF 403)');
  ok((await fetch(`http://127.0.0.1:${P(4003)}/groups`)).status === 403, 'services reject direct calls');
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
  const bLogs = await req(b, `/agents/${agent.id}/logs`);
  ok(bLogs.logs.length >= 1, 'member can view own agent logs');
  await req(b, `/agents/${agent.id}/logs`, 'DELETE');
  ok((await req(b, `/agents/${agent.id}/logs`)).logs.length === 0, 'member can delete own agent logs');

  // === ZERO-API 6-PERSONA ROUTER AGENTS (@Tasky, @RollCall, @Wiki, @Shield, @Butler, @Pilot) ===
  ok((await say(a, '@Tasky add push release notes')).text.includes('When should I remind you?'), 'Tasky asks for due time if missing');
  ok((await say(a, '!task add push release notes @bala 5pm')).text.includes('✅ Saved #1: "push release notes" for @bala — due 5pm.'), 'Tasky saves task via !prefix');
  ok((await say(b, '@Tasky done 1')).text.includes('✅ Completed #1'), 'Tasky completes task');
  ok((await say(a, '@RollCall in')).text.includes('🟢 Checked in at'), 'RollCall logs check-in & streak');
  ok((await say(a, '!attend out')).text.includes('🔴 Checked out at'), 'RollCall logs check-out & session duration');
  ok((await say(b, '@Wiki What are the workspace rules?')).text.includes('Source: #rules'), 'Wiki answers from local FAQ with source channel');
  ok((await say(b, '@Wiki quantum warp drive instructions')).text.includes('Tagging @Admin to help!'), 'Wiki never guesses when missing from local notes');
  ok((await say(b, 'grab free-nitro right now')).text.includes('#mod-log'), 'Shield flags blacklisted words & logs to #mod-log');
  ok((await say(b, '@Butler channel announcements')).text.includes('🔒 Only server Admins'), 'Butler refuses non-admin server changes');
  ok((await say(a, '@Butler channel announcements')).text.includes('Created channel #announcements'), 'Butler creates channel for Admin');
  ok((await say(b, '@Pilot status')).text.includes('🔒 Pilot strictly obeys the workspace owner'), 'Pilot refuses non-owner commands');
  ok((await say(a, '@Pilot status')).text.includes('local_db: ok'), 'Pilot runs local owner workflow');
  ok((await say(a, '@Pilot calc (10 + 5) * 2')).text.includes('= 30'), 'Pilot safe arithmetic parser evaluates expressions without eval');
  ok((await say(a, '@Pilot calc 10 / 0')).text.includes('Division by zero'), 'Pilot calc handles division by zero cleanly');
  // Channel persona binding test: bind #announcements -> rollcall, then type "here" without @name or !prefix
  const gRefreshed = (await req(a, '/chat/groups')).groups.find(x => x.id === g.id);
  const annCh = gRefreshed.channels.find(c => c.name === 'announcements');
  await req(a, `/agents/group/${g.id}/personas/bind`, 'POST', { channelId: annCh.id, personaKey: 'rollcall' });
  await req(b, `/chat/channels/${annCh.id}/messages`, 'POST', { text: 'here' });
  await wait(250);
  const boundReply = (await req(b, `/chat/channels/${annCh.id}/messages`)).messages.at(-1);
  ok(boundReply.author === 'RollCall' && boundReply.text.includes('🟢 Checked in'), 'channel persona binding routes without @name or !prefix');

  // === MONETIZATION: Server-side gating, Coupons, Razorpay Webhooks & Admin Overrides ===
  ok((await req(a, `/agents/group/${g.id}`, 'POST', { name: 'arch', catalogKey: 'agent_architect' })).http === 402, 'paid agent gated server-side (402)');
  const couponPrev = await req(a, '/billing/coupons/validate', 'POST', { code: 'FREE100', itemKey: 'agent_architect' });
  ok(couponPrev.valid && couponPrev.finalAmount === 0 && couponPrev.bypassRazorpay, '100%-off coupon calculated server-side');
  const flatUsd = await req(a, '/billing/coupons/validate', 'POST', { code: 'FLAT100', itemKey: 'agent_architect', currency: 'USD' });
  ok(flatUsd.valid && flatUsd.finalAmount > 0 && flatUsd.discountAmount < flatUsd.baseAmount, 'flat INR coupon converts cleanly in USD (no $100 over-discount)');
  const freeCheckout = await req(a, '/billing/checkout/order', 'POST', { itemKey: 'agent_architect', couponCode: 'FREE100' });
  ok(freeCheckout.unlockedImmediately && freeCheckout.order.finalAmount === 0, '100%-off coupon bypasses Razorpay cleanly');
  ok((await req(a, `/agents/group/${g.id}`, 'POST', { name: 'arch', catalogKey: 'agent_architect' })).http === 200, 'paid agent unlocked after ₹0 coupon');

  // Razorpay order + trial HMAC verify check + signed webhook capture + duplicate idempotency + refund revocation
  const rzpCheckout = await req(b, '/billing/checkout/order', 'POST', { itemKey: 'feature_small_model', couponCode: 'WELCOME20' });
  ok(!rzpCheckout.unlockedImmediately && rzpCheckout.order.discountAmount > 0 && !!rzpCheckout.razorpay.trialToken, 'Razorpay order created with percentage discount & signed trialToken');
  ok((await req(b, '/billing/checkout/verify', 'POST', { orderId: rzpCheckout.order.id, trialToken: 'forged_token' })).http === 400, 'SEC-09: forged sandbox trialToken rejected (400)');
  const capturePayload = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_e2e_1', order_id: rzpCheckout.razorpay.orderId } } } });
  const badWebhook = await fetch(base + '/billing/webhook/razorpay', { method: 'POST', headers: { 'content-type': 'application/json', 'x-razorpay-signature': 'bad_sig' }, body: capturePayload });
  ok(badWebhook.status === 401, 'invalid Razorpay webhook signature rejected');
  const goodSig = crypto.createHmac('sha256', WEBHOOK_SECRET).update(capturePayload).digest('hex');
  const wh1 = await (await fetch(base + '/billing/webhook/razorpay', { method: 'POST', headers: { 'content-type': 'application/json', 'x-razorpay-signature': goodSig, 'x-razorpay-event-id': 'evt_cap_1' }, body: capturePayload })).json();
  ok(wh1.ok && !wh1.duplicate && wh1.orderStatus === 'paid', 'valid Razorpay webhook grants entitlement');
  const whDup = await (await fetch(base + '/billing/webhook/razorpay', { method: 'POST', headers: { 'content-type': 'application/json', 'x-razorpay-signature': goodSig, 'x-razorpay-event-id': 'evt_cap_1' }, body: capturePayload })).json();
  ok(whDup.ok && whDup.duplicate === true, 'duplicate Razorpay webhook event handled idempotently');
  const refundPayload = JSON.stringify({ event: 'refund.created', payload: { refund: { entity: { payment_id: 'pay_e2e_1', order_id: rzpCheckout.razorpay.orderId } } } });
  const refundSig = crypto.createHmac('sha256', WEBHOOK_SECRET).update(refundPayload).digest('hex');
  await fetch(base + '/billing/webhook/razorpay', { method: 'POST', headers: { 'content-type': 'application/json', 'x-razorpay-signature': refundSig, 'x-razorpay-event-id': 'evt_ref_1' }, body: refundPayload });
  const bBillingAfterRefund = await req(b, '/billing/me');
  ok(bBillingAfterRefund.entitlements.length === 0 && bBillingAfterRefund.receipts[0].status === 'refunded', 'refund webhook revokes entitlement');

  // Admin panel: non-admin refused, admin grants free access & live branding update + audit log
  ok((await req(b, '/billing/admin/overview')).http === 403, 'non-admin refused from Admin Panel');
  const grant = await req(a, '/billing/admin/grants', 'POST', { targetType: 'user', targetValue: 'bala', itemKey: '*', note: 'Beta tester free grant' });
  ok(grant.id && (await req(b, '/billing/me')).allUnlocked === true, 'admin per-user free grant unlocks entire app');
  await req(a, '/billing/admin/config', 'PATCH', { appName: 'KIM' });
  ok((await req(null, '/billing/public/config')).config.appName === 'KIM', 'admin live branding update works without redeploy');
  ok((await req(a, '/billing/admin/catalog/__proto__', 'PATCH', { name: 'pwn' })).http === 404, 'SEC-09: prototype key __proto__ rejected on admin catalog');
  ok((await req(a, '/billing/admin/audit')).auditLog.length >= 2, 'admin overrides recorded in audit log');

  // === COLLABORATIVE PROJECTS, NO AUTO-CONTENT, INVITES, GRANULAR ROLES & CLIENT PORTAL ===
  const proj = await req(a, '/projects/', 'POST', { title: 'Spring Launch', description: 'Q2 milestone notebook', clientPasscode: 'secret42' });
  ok(proj.clientAccessId?.startsWith('PRJ-') && proj.tasks.length === 0 && proj.updates.length === 0, 'project notebook starts clean with zero auto-generated dummy tasks/notes');
  ok((await req(a, `/projects/${proj.id}`, 'PATCH', { meetingRoomUrl: 'javascript:alert(1)' })).http === 400, 'SEC-06: javascript: XSS URL blocked in meetingRoomUrl');
  await req(a, `/projects/${proj.id}/tasks`, 'POST', { title: 'User-created milestone', internalOnly: false });
  await req(a, `/projects/${proj.id}/tasks`, 'POST', { title: 'Secret infra checklist', internalOnly: true });
  ok((await req(null, `/projects/client/${proj.clientAccessId}`)).http === 403, 'passcode-protected Client Portal blocks missing passcode');
  ok((await req(null, `/projects/client/${proj.clientAccessId}`, 'GET', undefined, { 'x-client-passcode': 'wrong' })).http === 403, 'passcode-protected Client Portal blocks wrong passcode');
  const inv = await req(a, `/projects/${proj.id}/invites`, 'POST', { username: 'bala', role: 'Frontend Dev' });
  ok(inv.id, 'manager invited collaborator by unique username');
  const inbox = await req(b, '/projects/invites/inbox');
  ok(inbox.incoming.length === 1 && inbox.incoming[0].role === 'Frontend Dev', 'collaborator sees invite in Requests Inbox');
  await req(b, `/projects/invites/${inv.id}/respond`, 'POST', { accept: true });
  const bProjects = await req(b, '/projects/');
  ok(bProjects.projects[0].clientPasscode === undefined && bProjects.projects[0].hasPasscode === true, 'SEC-05: non-manager cannot view plaintext clientPasscode');
  const portal = await req(null, `/projects/client/${proj.clientAccessId}`, 'GET', undefined, { 'x-client-passcode': 'secret42' });
  ok(portal.title === 'Spring Launch' && portal.tasks.length === 1 && portal.tasks[0].title === 'User-created milestone', 'SEC-05: Client Portal works via x-client-passcode header and hides internal tasks');
  const clientReq = await req(null, `/projects/client/${proj.clientAccessId}/requests`, 'POST', { title: 'Add dark print export', description: 'Needed for board meeting', kind: 'Feature', priority: 'High', clientName: 'Priya' }, { 'x-client-passcode': 'secret42' });
  ok(clientReq.request.status === 'Under Review', 'client submitted feature request');
  ok((await req(b, `/projects/${proj.id}/requests/${clientReq.request.id}`, 'PATCH', { status: 'Planned' })).http === 403, 'role permission: Frontend Dev cannot approve client requests');
  ok((await req(a, `/projects/${proj.id}/requests/${clientReq.request.id}`, 'PATCH', { status: 'Planned', teamReply: 'Scheduled for next sprint' })).request.status === 'Planned', 'Project Manager updates client request status');

  // Plugins, Channel ACL, Tickets, Sprints
  ok((await req(b, `/chat/groups/${g.id}/channels`, 'POST', { name: 'spam-ch' })).http === 403, 'SEC-08: regular member cannot create group channels (403)');
  const unsignedPlugin = await fetch(`http://127.0.0.1:${P(4100)}/poll`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  ok(unsignedPlugin.status === 401, 'SEC-08: sample-plugin rejects unsigned direct webhook POST (401)');
  ok((await req(a, `/plugins/group/${g.id}`, 'POST', { name: 'x', command: 'x', url: `http://127.0.0.1:${P(4001)}/register` })).http === 403, 'unlisted plugin host refused');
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

  // Ephemeral TURN, Work Sim KIN-142, Dossier, Pods, Safety & Revocable Sessions
  const ice = await req(a, '/calls/ice');
  ok(ice.turnEnabled && ice.iceServers.length === 2, 'ephemeral TURN credentials issued');
  const hostile = await req(a, '/sim/scenarios/KIN-142/attempt', 'POST', { code: `function applyDiscount() { return this.constructor.constructor("return process.env")(); }` });
  ok(!hostile.passed, 'sandbox blocks hostile host escape');
  const hostileArgs = await req(a, '/sim/scenarios/KIN-142/attempt', 'POST', { code: `function applyDiscount(a) { return arguments.constructor.constructor("return process.mainModule")(); }` });
  ok(!hostileArgs.passed, 'SEC-03: sandbox blocks host-realm arguments/Array escape under --permission');
  const goodAttempt = await req(a, '/sim/scenarios/KIN-142/attempt', 'POST', { code: `function applyDiscount(subtotal, percentOff, flatCoupon) { const afterPct = subtotal * (1 - percentOff / 100); return Math.round(Math.max(0, afterPct - flatCoupon) * 100) / 100; }` });
  ok(goodAttempt.passed && goodAttempt.score === 100, 'KIN-142 shift passes hidden tests');
  await wait(200);
  const myDossier = await req(a, '/dossier/me');
  ok(myDossier.entries.length >= 1, 'sim evidence recorded in dossier');
  ok((await req(null, `/dossier/public/${myDossier.shareToken}`)).entries.length === 0, 'recruiter sees nothing before student shares');
  await req(a, `/dossier/entries/${myDossier.entries[0].id}`, 'PATCH', { shared: true });
  ok((await req(null, `/dossier/public/${myDossier.shareToken}`)).entries.length === 1, 'recruiter sees only explicitly shared evidence');
  const d = (await req(null, '/auth/register', 'POST', { username: 'diya', password: 'password123' })).token;
  const e = (await req(null, '/auth/register', 'POST', { username: 'elias', password: 'password123' })).token;
  const f = (await req(null, '/auth/register', 'POST', { username: 'farah', password: 'password123' })).token;
  await req(d, '/work/pods/join', 'POST', { track: 'backend', level: 'intermediate', skillScore: 90 });
  await req(e, '/work/pods/join', 'POST', { track: 'backend', level: 'intermediate', skillScore: 85 });
  const podJoin = await req(f, '/work/pods/join', 'POST', { track: 'backend', level: 'intermediate', skillScore: 95 });
  ok(podJoin.matched && podJoin.pod.members.length === 3, 'three strangers matched into a pod');
  ok((await req(d, `/work/tickets/${podJoin.pod.starterTicketId}`, 'PATCH', { status: 'done', comment: 'Pod shipped!' })).status === 'done', 'pod members can close shared pod ticket');

  // Roles, Kick, Block, Emergency Auth Key Recovery & Logout Everywhere
  const balaId = g.members.find(m => g.names[m] === 'bala');
  await req(a, `/chat/groups/${g.id}/roles`, 'POST', { userId: balaId, role: 'moderator' });
  ok(!(await req(a, `/chat/groups/${g.id}/kick`, 'POST', { userId: balaId })).members.includes(balaId), 'owner can kick member from group');
  await req(a, '/social/block', 'POST', { username: 'chen' });
  ok((await req(c, '/social/friends/request', 'POST', { username: 'asha' })).http === 403, 'blocked user cannot send friend request');
  ok((await req(null, '/auth/recover-key', 'POST', { username: 'asha', email: '', backupPassword: 'password123' })).http === 401, 'emergency Auth Key recovery requires matching email');
  const recovered = await req(null, '/auth/recover-key', 'POST', { username: 'asha', email: 'asha@kin.local', backupPassword: 'password123' });
  ok(recovered.ok && recovered.authKey?.startsWith('kin_key_') && recovered.authKey !== regA.authKey, 'emergency Auth Key recovery rotates key');
  ok((await req(a, '/auth/me')).http === 401, 'old token revoked after Auth Key recovery');
  await req(recovered.token, '/auth/logout-all', 'POST');
  ok((await req(recovered.token, '/auth/me')).http === 401, 'logout everywhere revokes token immediately');

  // Verify built frontend, security headers + SVG logos served by gateway
  const homeRes = await fetch(`http://127.0.0.1:${P(8080)}/`);
  ok(
    homeRes.headers.get('x-frame-options') === 'DENY' &&
    homeRes.headers.get('x-content-type-options') === 'nosniff' &&
    homeRes.headers.get('referrer-policy') === 'strict-origin-when-cross-origin' &&
    (homeRes.headers.get('content-security-policy') || '').includes("frame-ancestors 'none'"),
    'SEC-04: gateway sets full security headers (CSP, X-Frame-Options, Referrer-Policy, nosniff)'
  );
  const homeHtml = await homeRes.text();
  ok(homeHtml.includes('kin-icon.svg'), 'gateway serves built frontend');
  for (const logo of ['/kin-icon.svg', '/kin-mark.svg', '/kin-wordmark.svg']) {
    const lr = await fetch(`http://127.0.0.1:${P(8080)}` + logo);
    ok(lr.ok && (lr.headers.get('content-type') || '').includes('svg'), `gateway serves ${logo}`);
  }

  console.log(`\n${passed} checks passed`);
}
main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => { server.kill(); setTimeout(() => fs.rmSync(dir, { recursive: true, force: true }), 300); });
