'use strict';
// Tickets (with comments and subtasks) for groups, the Sprint loop (post, apply, pick, submit, review),
// and Pods matching (IMPROVE.md Step 10): skill check -> 3-person match -> shared group & ticket board.
const { service, store, id, fail, call, text } = require('../lib/common');
const db = store('work', { tickets: {}, sprints: {}, podQueue: [], pods: {} });
db.data.podQueue ||= [];
db.data.pods ||= {};

const group = (gid, user) => call('chat', '/internal/group/' + encodeURIComponent(gid), { user });
const get = (table, key, what) => (Object.hasOwn(db.data[table], key) ? db.data[table][key] : fail(404, what + ' not found'));
const ticket = async (tid, user) => { const t = get('tickets', tid, 'Ticket'); await group(t.groupId, user); return t; };
const sprintView = (s, u) => ({ ...s, applicants: s.ownerId === u.id ? s.applicants : undefined, applied: s.applicants.some(a => a.id === u.id), applicantCount: s.applicants.length,
  submission: [s.ownerId, s.worker?.id].includes(u.id) ? s.submission : undefined, review: [s.ownerId, s.worker?.id].includes(u.id) ? s.review : undefined });
const save = x => (db.save(), x);

function recordEvidence(userId, userName, payload) {
  call('dossier', '/internal/record', { method: 'POST', body: { userId, userName, ...payload } }).catch(() => {});
}
const emitGroupWork = (members, groupId) => {
  if (!members?.length) return;
  call('chat', '/internal/emit', { method: 'POST', body: { userIds: members, event: { type: 'work-updated', groupId } } }).catch(() => {});
};
const broadcastWork = () => {
  call('chat', '/internal/broadcast', { method: 'POST', body: { event: { type: 'work-updated' } } }).catch(() => {});
};

service('work', [
  ['GET', '/group/:gid/tickets', async ({ user, params }) => { await group(params.gid, user); return { tickets: Object.values(db.data.tickets).filter(t => t.groupId === params.gid) }; }],
  ['POST', '/group/:gid/tickets', async ({ user, params, body }) => {
    const g = await group(params.gid, user);
    const t = { id: id(), groupId: params.gid, title: text(body.title, 120, 'Title'), status: 'todo', assignee: user.name, comments: [], subtasks: [] };
    db.data.tickets[t.id] = t; save(t); emitGroupWork(g.members, params.gid); return t;
  }],
  ['PATCH', '/tickets/:tid', async ({ user, params, body }) => {
    const t = await ticket(params.tid, user);
    const g = await group(t.groupId, user);
    const prev = t.status;
    if (['todo', 'doing', 'done'].includes(body.status)) t.status = body.status;
    if (body.comment) t.comments.push({ by: user.name, text: text(body.comment, 1000, 'Comment'), at: Date.now() });
    if (body.subtask) t.subtasks.push({ text: text(body.subtask, 120, 'Subtask'), done: false });
    if (Number.isInteger(body.toggle) && t.subtasks[body.toggle]) t.subtasks[body.toggle].done = !t.subtasks[body.toggle].done;
    save(t);
    emitGroupWork(g.members, t.groupId);
    if (prev !== 'done' && t.status === 'done') {
      recordEvidence(user.id, user.name, {
        source: 'ticket',
        title: `Closed ticket: ${t.title}`,
        score: 100,
        summary: `Completed group ticket with ${t.subtasks.length} subtask(s) and ${t.comments.length} note(s).`,
        evidence: { ticketId: t.id, groupId: t.groupId, title: t.title },
      });
    }
    return t;
  }],
  ['GET', '/sprints', ({ user }) => ({ sprints: Object.values(db.data.sprints).map(s => sprintView(s, user)) })],
  ['POST', '/sprints', ({ user, body }) => {
    const s = { id: id(), ownerId: user.id, owner: user.name, title: text(body.title, 100, 'Title'), brief: text(body.brief, 1000, 'Brief'), stipend: Math.max(0, Math.min(1e6, Number(body.stipend) || 0)), status: 'open', applicants: [] };
    db.data.sprints[s.id] = s; save(s); broadcastWork(); return sprintView(s, user);
  }],
  ['POST', '/sprints/:sid/:action', ({ user, params, body }) => {
    const s = get('sprints', params.sid, 'Sprint'), isOwner = s.ownerId === user.id, is = st => s.status === st || fail(409, 'Not possible while the sprint is ' + s.status);
    if (params.action === 'apply') { is('open'); if (isOwner) fail(400, 'You posted this sprint'); if (s.applicants.length >= 15) fail(409, 'All slots are taken'); if (!s.applicants.some(a => a.id === user.id)) s.applicants.push({ id: user.id, name: user.name }); }
    else if (params.action === 'pick') { is('open'); if (!isOwner) fail(403, 'Only the poster can pick'); s.worker = s.applicants.find(a => a.name === body.username) || fail(404, 'That person has not applied'); s.status = 'in_progress'; }
    else if (params.action === 'submit') { if (s.worker?.id !== user.id) fail(403, 'Only the selected person can submit'); if (s.status !== 'changes') is('in_progress'); s.submission = text(body.text, 4000, 'Submission'); s.status = 'submitted'; }
    else if (params.action === 'review') {
      is('submitted'); if (!isOwner) fail(403, 'Only the poster can review');
      s.review = text(body.text, 1000, 'Review'); s.status = body.accept ? 'completed' : 'changes';
      if (body.accept && s.worker) {
        recordEvidence(s.worker.id, s.worker.name, {
          source: 'sprint',
          title: `Completed sprint: ${s.title}`,
          score: 100,
          summary: `Accepted by ${s.owner}: ${s.review}`,
          evidence: { sprintId: s.id, title: s.title, review: s.review },
        });
      }
    }
    else fail(404, 'Unknown action');
    save(s); broadcastWork(); return sprintView(s, user);
  }],
  // Pods: skill check, 3-stranger matching, shared board (IMPROVE.md Step 10)
  ['GET', '/pods', ({ user }) => {
    const myPods = Object.values(db.data.pods).filter(p => p.members.some(m => m.id === user.id));
    const queued = db.data.podQueue.find(q => q.id === user.id) || null;
    return { pods: myPods, queued, queueSize: db.data.podQueue.length };
  }],
  ['POST', '/pods/join', async ({ user, body }) => {
    const track = text(body.track || 'fullstack', 40, 'Skill track');
    const level = ['beginner', 'intermediate', 'advanced'].includes(body.level) ? body.level : 'intermediate';
    const checkPassed = Number(body.skillScore ?? 100) >= 60;
    if (!checkPassed) fail(400, 'Complete the skill check (score >= 60%) before matching into a Pod');

    if (!db.data.podQueue.some(q => q.id === user.id)) {
      db.data.podQueue.push({ id: user.id, name: user.name, track, level, at: Date.now() });
    }
    let formedPod = null;
    if (db.data.podQueue.length >= 3) {
      const trio = db.data.podQueue.splice(0, 3);
      const podNumber = Object.keys(db.data.pods).length + 1;
      const g = await call('chat', '/internal/pod-group', {
        method: 'POST',
        body: { name: `Pod #${podNumber} · ${trio[0].track}`, members: trio.map(m => m.id) },
      });
      const starterTicket = {
        id: id(),
        groupId: g.id,
        title: `Pod #${podNumber} Milestone: Ship shared feature & review`,
        status: 'todo',
        assignee: trio[0].name,
        comments: [{ by: 'kin', text: `Pod matched: ${trio.map(m => m.name).join(', ')}. Close this ticket together!`, at: Date.now() }],
        subtasks: [
          { text: 'Align on API contract in #general', done: false },
          { text: 'Implement & verify edge cases', done: false },
        ],
      };
      db.data.tickets[starterTicket.id] = starterTicket;
      formedPod = {
        id: id(),
        name: g.name,
        groupId: g.id,
        channelId: g.channels[0].id,
        members: trio,
        starterTicketId: starterTicket.id,
        createdAt: Date.now(),
      };
      db.data.pods[formedPod.id] = formedPod;
    }
    db.save();
    const myPods = Object.values(db.data.pods).filter(p => p.members.some(m => m.id === user.id));
    return {
      matched: !!formedPod,
      pod: formedPod,
      pods: myPods,
      queued: db.data.podQueue.find(q => q.id === user.id) || null,
      queueSize: db.data.podQueue.length,
    };
  }],
]);
