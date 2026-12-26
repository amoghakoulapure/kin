'use strict';
// Small configurable agents. "Training" = teaching question/answer examples.
// Built-in mode matches them locally. Model mode sends them to a small model you host.
// Includes Phase 3.5 privacy controls: users can view and delete what an agent logged about them.
const { service, store, id, fail, call, text } = require('../lib/common');
const { PERSONA_DEFS, MASTER_PROMPT, ensureGroupState, routePersonaMessage } = require('./agent-personas');
const db = store('agents', { agents: {}, personaState: {} });
const MODEL_URL = process.env.MODEL_URL; // e.g. http://127.0.0.1:11434/v1 (set by the operator, never by users)

const stop = new Set('a an the is are do does i we you to of in on for how what when can my our it and or'.split(' '));
const words = s => (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(w => !stop.has(w));
function best(question, examples) {
  const docs = examples.map(e => new Set(words(e.q)));
  const idf = w => Math.log(1 + (docs.length + 1) / (1 + docs.filter(d => d.has(w)).length));
  const q = new Set(words(question)), norm = s => Math.sqrt([...s].reduce((t, w) => t + idf(w) ** 2, 0));
  return examples.map((e, i) => {
    const dot = [...q].filter(w => docs[i].has(w)).reduce((t, w) => t + idf(w) ** 2, 0);
    return { e, score: dot / (norm(q) * norm(docs[i]) || 1) };
  }).sort((a, b) => b.score - a.score);
}
const group = (gid, user) => call('chat', '/internal/group/' + encodeURIComponent(gid), { user });
async function mine(aid, user, owner) {
  const a = Object.hasOwn(db.data.agents, aid) ? db.data.agents[aid] : null;
  if (!a) fail(404, 'Agent not found');
  const g = await group(a.groupId, user);
  if (owner && g.owner !== user.id) fail(403, 'Only the group owner can configure agents');
  return { a, g };
}
async function askModel(a, question, ranked) {
  const shots = ranked.slice(0, 4).flatMap(r => [{ role: 'user', content: r.e.q }, { role: 'assistant', content: r.e.a }]);
  const r = await fetch(MODEL_URL + '/chat/completions', {
    method: 'POST', signal: AbortSignal.timeout(15_000),
    headers: { 'content-type': 'application/json', ...(process.env.MODEL_KEY && { authorization: 'Bearer ' + process.env.MODEL_KEY }) },
    body: JSON.stringify({ model: a.model, temperature: a.temperature, max_tokens: 300, messages: [{ role: 'system', content: a.instructions || 'Answer briefly. Say when you do not know.' }, ...shots, { role: 'user', content: question }] }),
  });
  if (!r.ok) throw new Error('model ' + r.status);
  return (await r.json()).choices[0].message.content;
}
// Keeping track: "@bot track <item>", "@bot tasks", "@bot done 2"
function tracker(a, msg, who) {
  let m;
  if ((m = msg.match(/^track:?\s+(.+)/i))) { a.items.push({ text: m[1].slice(0, 200), by: who, done: false }); return `Tracked #${a.items.length}: ${m[1].slice(0, 200)}`; }
  if (/^tasks$/i.test(msg)) return a.items.map((t, i) => `${t.done ? '✓' : '○'} #${i + 1} ${t.text} (${t.by})`).join('\n') || 'Nothing tracked yet.';
  if ((m = msg.match(/^done\s+#?(\d+)$/i))) { const t = a.items[m[1] - 1]; if (!t) return 'No item with that number.'; t.done = true; return `Done: ${t.text}`; }
  return null;
}
const newAgent = (groupId, name, catalogKey = null) => ({ id: id(), groupId, name, catalogKey, instructions: '', mode: 'builtin', model: 'qwen2.5:1.5b', temperature: 0.2, threshold: 0.35, examples: [], items: [], log: [] });
async function requireEntitlement(user, itemKey) {
  const res = await call('billing', `/internal/check?userId=${encodeURIComponent(user.id)}&userName=${encodeURIComponent(user.name)}&cohort=${encodeURIComponent(user.cohort || 'standard')}&itemKey=${encodeURIComponent(itemKey)}`);
  if (!res.allowed) fail(402, `Upgrade required to unlock ${res.itemName || itemKey}`);
}
function configure(a, b) {
  if (b.instructions !== undefined) a.instructions = String(b.instructions).slice(0, 2000);
  if (['builtin', 'model'].includes(b.mode)) a.mode = b.mode;
  if (/^[\w.:/-]{1,80}$/.test(b.model || '')) a.model = b.model;
  for (const [k, lo, hi] of [['temperature', 0, 1], ['threshold', 0.1, 0.95]]) { const n = Number(b[k]); if (b[k] !== undefined && n >= lo && n <= hi) a[k] = n; }
}

service('agents', [
  ['GET', '/group/:gid', async ({ user, params }) => {
    const g = await group(params.gid, user);
    const isOwner = g.owner === user.id;
    const agents = Object.values(db.data.agents)
      .filter(a => a.groupId === params.gid)
      .map(a => ({ ...a, log: isOwner ? a.log : a.log.filter(l => l.by === user.name || l.byId === user.id) }));
    return { agents, modelAvailable: !!MODEL_URL };
  }],
  ['POST', '/group/:gid', async ({ user, params, body }) => {
    const g = await group(params.gid, user);
    if (g.owner !== user.id) fail(403, 'Only the group owner can add agents');
    const name = text(body.name, 20, 'Agent name').toLowerCase();
    if (!/^\w+$/.test(name)) fail(400, 'Use letters, numbers or _ in the agent name');
    if (Object.values(db.data.agents).some(a => a.groupId === params.gid && a.name === name)) fail(409, 'This group already has that agent');
    // Server-side entitlement check for paid catalog agents or Small Model mode
    const catalogKey = body.catalogKey ? String(body.catalogKey).trim() : null;
    if (catalogKey) await requireEntitlement(user, catalogKey);
    if (body.mode === 'model') await requireEntitlement(user, 'feature_small_model');
    const a = newAgent(params.gid, name, catalogKey); configure(a, body); db.data.agents[a.id] = a; db.save(); return a;
  }],
  ['PATCH', '/:aid', async ({ user, params, body }) => {
    const { a } = await mine(params.aid, user, true);
    if (body.mode === 'model' && a.mode !== 'model') await requireEntitlement(user, 'feature_small_model');
    configure(a, body); db.save(); return a;
  }],
  ['POST', '/:aid/examples', async ({ user, params, body }) => {
    const { a } = await mine(params.aid, user, true);
    if (a.examples.length >= 1000) fail(409, 'This agent has the maximum number of examples');
    const q = text(body.q, 300, 'Question');
    a.examples.push({ id: id(), q, a: text(body.a, 1500, 'Answer') });
    a.log.filter(l => l.q.toLowerCase() === q.toLowerCase()).forEach(l => (l.answered = true));
    db.save(); return a;
  }],
  ['DELETE', '/:aid/examples/:eid', async ({ user, params }) => { const { a } = await mine(params.aid, user, true); a.examples = a.examples.filter(e => e.id !== params.eid); db.save(); return a; }],
  // Phase 3.5: Users can see and delete what an agent logged about them; owner can delete any entry
  ['GET', '/:aid/logs', async ({ user, params }) => {
    const { a, g } = await mine(params.aid, user, false);
    const isOwner = g.owner === user.id;
    return { logs: isOwner ? a.log : a.log.filter(l => l.by === user.name || l.byId === user.id) };
  }],
  ['DELETE', '/:aid/logs/:lid', async ({ user, params }) => {
    const { a, g } = await mine(params.aid, user, false);
    const isOwner = g.owner === user.id;
    const entry = a.log.find(l => l.id === params.lid);
    if (!entry) fail(404, 'Log entry not found');
    if (!isOwner && entry.by !== user.name && entry.byId !== user.id) fail(403, 'You can only delete your own logged questions');
    a.log = a.log.filter(l => l.id !== params.lid);
    db.save();
    return { ok: true, logs: isOwner ? a.log : a.log.filter(l => l.by === user.name || l.byId === user.id) };
  }],
  ['DELETE', '/:aid/logs', async ({ user, params }) => {
    const { a, g } = await mine(params.aid, user, false);
    const isOwner = g.owner === user.id;
    a.log = isOwner ? [] : a.log.filter(l => l.by !== user.name && l.byId !== user.id);
    db.save();
    return { ok: true, logs: [] };
  }],
  ['GET', '/:aid/export', async ({ user, params }) => {
    const { a } = await mine(params.aid, user, true);
    return { jsonl: a.examples.map(e => JSON.stringify({ messages: [{ role: 'system', content: a.instructions }, { role: 'user', content: e.q }, { role: 'assistant', content: e.a }] })).join('\n') };
  }],
  // === ZERO-API 6-PERSONA MULTI-AGENT ROUTER ENDPOINTS ===
  ['GET', '/group/:gid/personas', async ({ user, params }) => {
    await group(params.gid, user);
    const st = ensureGroupState(db, params.gid);
    return {
      masterPrompt: MASTER_PROMPT,
      defs: PERSONA_DEFS,
      enabled: st.enabled,
      channelBindings: st.channelBindings,
      stats: {
        openTasks: st.tasks.filter(t => !t.done).length,
        checkedIn: Object.values(st.attendance).filter(a => a.status === 'in').length,
        faqCount: st.faqs.length,
        modLogCount: st.modLog.length,
        pilotNotes: st.pilotNotes.length,
      },
      tasks: st.tasks.slice(-20),
      attendance: Object.values(st.attendance),
      faqs: st.faqs,
      modLog: st.modLog.slice(-20),
    };
  }],
  ['POST', '/group/:gid/personas/toggle', async ({ user, params, body }) => {
    const g = await group(params.gid, user);
    if (g.owner !== user.id) fail(403, 'Only the group owner can configure persona agents');
    const st = ensureGroupState(db, params.gid);
    if (body.all !== undefined) {
      for (const d of PERSONA_DEFS) st.enabled[d.key] = !!body.all;
    } else if (PERSONA_DEFS.some(d => d.key === body.key)) {
      st.enabled[body.key] = body.enabled !== undefined ? !!body.enabled : !st.enabled[body.key];
    } else {
      fail(400, 'Unknown persona key');
    }
    db.save();
    return { ok: true, enabled: st.enabled };
  }],
  ['POST', '/group/:gid/personas/bind', async ({ user, params, body }) => {
    const g = await group(params.gid, user);
    if (g.owner !== user.id) fail(403, 'Only the group owner can bind channels to personas');
    const cid = text(body.channelId, 40, 'Channel ID');
    const st = ensureGroupState(db, params.gid);
    if (!body.personaKey) {
      delete st.channelBindings[cid];
    } else if (PERSONA_DEFS.some(d => d.key === body.personaKey)) {
      st.channelBindings[cid] = body.personaKey;
    } else {
      fail(400, 'Unknown persona key');
    }
    db.save();
    return { ok: true, channelBindings: st.channelBindings };
  }],

  ['POST', '/on-message', async ({ user, body }) => {
    const g = await group(body.groupId, user);
    const [, name, question = ''] = body.text.match(/^@(\w+)\s*([\s\S]*)/) || [];
    const customAgent = name
      ? Object.values(db.data.agents).find(a => a.groupId === body.groupId && a.name === name.toLowerCase())
      : null;

    if (customAgent) {
      const a = customAgent;
      const q = question.trim();
      let answer = tracker(a, q, user.name), answered = true;
      if (answer === null) {
        const ranked = best(q, a.examples);
        if (a.mode === 'model' && MODEL_URL) answer = await askModel(a, q, ranked).catch(e => { console.error(e.message); return null; });
        if (!answer) {
          answered = ranked[0]?.score >= a.threshold;
          answer = answered ? ranked[0].e.a : "I don't know that yet. The group owner can teach me.";
        }
        a.log.push({ id: id(), q: q.slice(0, 300), by: user.name, byId: user.id, answered, at: Date.now() }); a.log = a.log.slice(-500);
      }
      db.save();
      return { reply: { name: a.name, text: answer } };
    }

    // Route to the 6 self-contained Zero-API Persona Agents (@Tasky, @RollCall, @Wiki, @Shield, @Butler, @Pilot)
    const personaReply = await routePersonaMessage({
      db,
      group: g,
      channelId: body.channelId,
      channelName: body.channelName || 'general',
      user,
      text: body.text,
      callService: call,
      postBot: (cid, botName, botText) => {
        call('chat', '/internal/post', { method: 'POST', body: { groupId: g.id, channelId: cid, name: botName, text: botText } }).catch(() => {});
      },
    });
    if (personaReply) return { reply: personaReply };
    return {};
  }],
]);
