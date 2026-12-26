'use strict';
// Collaborative Project Notebooks, Username Invites, Granular Roles & Client Guest Portal (Port 4011)
const crypto = require('crypto');
const { service, store, id, fail, call, text } = require('../lib/common');

const db = store('projects', { projects: {}, invites: {} });
db.data.projects ||= {};
db.data.invites ||= {};

const PRESET_ROLES = [
  'Project Manager',
  'Full-Stack Dev',
  'Frontend Dev',
  'Backend Dev',
  'UI/UX Designer',
  'QA',
];

const genClientId = () =>
  'PRJ-' +
  crypto.randomBytes(2).toString('hex').toUpperCase() +
  '-' +
  crypto.randomBytes(2).toString('hex').toUpperCase();

function safePasscodeMatch(expected, given) {
  const a = Buffer.from(String(expected || ''));
  const b = Buffer.from(String(given || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function memberOf(p, userId) {
  return p.members.find(m => m.id === userId) || null;
}

function isManager(p, userId) {
  const m = memberOf(p, userId);
  return !!m && (p.ownerId === userId || m.role === 'Project Manager');
}

function requireProject(pid, user) {
  const p = Object.hasOwn(db.data.projects, pid) ? db.data.projects[pid] : null;
  if (!p || !memberOf(p, user.id)) fail(404, 'Project notebook not found');
  return p;
}

function seedStarterTasks(prefix, creatorName) {
  const today = new Date();
  const iso = offsetDays => {
    const d = new Date(today.getTime() + offsetDays * 864e5);
    return d.toISOString().slice(0, 10);
  };
  return [
    {
      id: id(),
      key: `${prefix}-101`,
      title: 'Finalize sprint architecture & milestones',
      status: 'done',
      stage: 'Initiation',
      priority: 'high',
      assignee: creatorName,
      startDate: iso(-3),
      dueDate: iso(0),
      tags: ['Planning', 'Architecture'],
      subtasks: [
        { text: 'Confirm project scope & roles', done: true },
        { text: 'Generate Client Access ID', done: true },
      ],
      comments: [],
      internalOnly: false,
      color: '#10B981',
    },
    {
      id: id(),
      key: `${prefix}-102`,
      title: 'Build core API & workspace screens',
      status: 'in_progress',
      stage: 'Execution',
      priority: 'urgent',
      assignee: creatorName,
      startDate: iso(-1),
      dueDate: iso(4),
      tags: ['Engineering', 'Sprint'],
      subtasks: [
        { text: 'Implement real-time task updates', done: true },
        { text: 'Verify mobile responsive layout', done: false },
      ],
      comments: [],
      internalOnly: false,
      color: '#3B82F6',
    },
    {
      id: id(),
      key: `${prefix}-103`,
      title: 'QA launch review & client walkthrough',
      status: 'review',
      stage: 'Launch',
      priority: 'medium',
      assignee: creatorName,
      startDate: iso(2),
      dueDate: iso(6),
      tags: ['QA', 'Client'],
      subtasks: [],
      comments: [],
      internalOnly: false,
      color: '#F59E0B',
    },
    {
      id: id(),
      key: `${prefix}-104`,
      title: 'Internal infra secrets & staging audit',
      status: 'todo',
      stage: 'Execution',
      priority: 'high',
      assignee: creatorName,
      startDate: iso(3),
      dueDate: iso(7),
      tags: ['Internal', 'Security'],
      subtasks: [],
      comments: [],
      internalOnly: true, // Strictly hidden from Client Portal!
      color: '#8B5CF6',
    },
  ];
}

// Sanitized read-only client portal view — hides internal dev tasks, internal notes & secrets
function clientView(p) {
  const publicTasks = p.tasks.filter(t => !t.internalOnly);
  const doneCount = publicTasks.filter(t => t.status === 'done').length;
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    coverColor: p.coverColor,
    tag: p.tag,
    clientAccessId: p.clientAccessId,
    buildStatus: p.buildStatus || 'On Track · Staging Ready',
    meetingRoomUrl: p.meetingRoomUrl || `kin-call://${p.clientAccessId.toLowerCase()}`,
    progressPct: publicTasks.length ? Math.round((doneCount / publicTasks.length) * 100) : 0,
    team: p.members.map(m => ({ name: m.name, role: m.role })),
    tasks: publicTasks.map(({ internalOnly: _io, ...t }) => t),
    updates: p.updates.filter(u => !u.internalOnly),
    featureRequests: p.featureRequests,
  };
}

service('projects', [
  ['GET', '/roles', () => ({ roles: PRESET_ROLES })],

  ['GET', '/', ({ user }) => {
    const projects = Object.values(db.data.projects)
      .filter(p => memberOf(p, user.id))
      .sort((a, b) => b.createdAt - a.createdAt);
    return { projects };
  }],

  ['POST', '/', ({ user, body }) => {
    const title = text(body.title, 80, 'Project title');
    const prefix = title.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3) || 'KIN';
    const clientAccessId = genClientId();
    const p = {
      id: id(),
      title,
      description: String(body.description || 'Collaborative sprint notebook & client delivery workspace.').slice(0, 400),
      coverColor: String(body.coverColor || '#5267FF').slice(0, 20),
      tag: String(body.tag || 'Sprint').slice(0, 30),
      ownerId: user.id,
      clientAccessId,
      clientPasscode: String(body.clientPasscode || '').trim().slice(0, 30) || null,
      buildStatus: 'Active Sprint · In Progress',
      meetingRoomUrl: `kin-room://${clientAccessId.toLowerCase()}`,
      members: [{ id: user.id, name: user.name, role: 'Project Manager', joinedAt: Date.now() }],
      tasks: seedStarterTasks(prefix, user.name),
      updates: [
        {
          id: id(),
          author: user.name,
          text: `Created ${title} notebook. Share Client Access ID ${clientAccessId} with stakeholders for live progress.`,
          internalOnly: false,
          at: Date.now(),
        },
      ],
      featureRequests: [],
      taskSeq: 105,
      createdAt: Date.now(),
    };
    db.data.projects[p.id] = p;
    db.save();
    return p;
  }],

  // Update project metadata / build status / client passcode (Manager only)
  ['PATCH', '/:pid', ({ user, params, body }) => {
    const p = requireProject(params.pid, user);
    if (!isManager(p, user.id)) fail(403, 'Only Project Managers can edit project settings');
    if (body.title !== undefined) p.title = text(body.title, 80, 'Project title');
    if (body.description !== undefined) p.description = String(body.description).slice(0, 400);
    if (body.coverColor !== undefined) p.coverColor = String(body.coverColor).slice(0, 20);
    if (body.tag !== undefined) p.tag = String(body.tag).slice(0, 30);
    if (body.buildStatus !== undefined) p.buildStatus = String(body.buildStatus).slice(0, 100);
    if (body.clientPasscode !== undefined) p.clientPasscode = String(body.clientPasscode || '').trim().slice(0, 30) || null;
    if (body.meetingRoomUrl !== undefined) p.meetingRoomUrl = String(body.meetingRoomUrl).slice(0, 200);
    db.save();
    return p;
  }],

  // Add a timeline sticky note / team update
  ['POST', '/:pid/updates', ({ user, params, body }) => {
    const p = requireProject(params.pid, user);
    const note = {
      id: id(),
      author: user.name,
      text: text(body.text, 600, 'Update'),
      internalOnly: !!body.internalOnly,
      at: Date.now(),
    };
    p.updates.unshift(note);
    db.save();
    return p;
  }],

  // Create task inside project (any team member)
  ['POST', '/:pid/tasks', ({ user, params, body }) => {
    const p = requireProject(params.pid, user);
    const prefix = p.title.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3) || 'KIN';
    const seq = (p.taskSeq = (p.taskSeq || 105) + 1);
    const todayIso = new Date().toISOString().slice(0, 10);
    const dueIso = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
    const t = {
      id: id(),
      key: `${prefix}-${seq}`,
      title: text(body.title, 140, 'Task title'),
      status: ['todo', 'in_progress', 'review', 'done'].includes(body.status) ? body.status : 'todo',
      stage: String(body.stage || 'Planning').slice(0, 30),
      priority: ['urgent', 'high', 'medium', 'low'].includes(body.priority) ? body.priority : 'medium',
      assignee: String(body.assignee || user.name).slice(0, 30),
      startDate: String(body.startDate || todayIso).slice(0, 10),
      dueDate: String(body.dueDate || dueIso).slice(0, 10),
      tags: Array.isArray(body.tags) ? body.tags.slice(0, 6).map(x => String(x).slice(0, 24)) : ['Sprint'],
      subtasks: [],
      comments: [],
      internalOnly: !!body.internalOnly,
      color: String(body.color || '#5267FF').slice(0, 20),
    };
    p.tasks.push(t);
    db.save();
    return { task: t, project: p };
  }],

  // Update task (status, stage, priority, assignee, dates, subtasks, comments)
  ['PATCH', '/:pid/tasks/:tid', ({ user, params, body }) => {
    const p = requireProject(params.pid, user);
    const t = p.tasks.find(x => x.id === params.tid);
    if (!t) fail(404, 'Task not found');
    if (body.title !== undefined) t.title = text(body.title, 140, 'Task title');
    if (['todo', 'in_progress', 'review', 'done'].includes(body.status)) t.status = body.status;
    if (body.stage !== undefined) t.stage = String(body.stage).slice(0, 30);
    if (['urgent', 'high', 'medium', 'low'].includes(body.priority)) t.priority = body.priority;
    if (body.assignee !== undefined) t.assignee = String(body.assignee).slice(0, 30);
    if (body.startDate !== undefined) t.startDate = String(body.startDate).slice(0, 10);
    if (body.dueDate !== undefined) t.dueDate = String(body.dueDate).slice(0, 10);
    if (body.internalOnly !== undefined) t.internalOnly = !!body.internalOnly;
    if (body.subtask) t.subtasks.push({ text: text(body.subtask, 140, 'Subtask'), done: false });
    if (Number.isInteger(body.toggleSubtask) && t.subtasks[body.toggleSubtask]) {
      t.subtasks[body.toggleSubtask].done = !t.subtasks[body.toggleSubtask].done;
    }
    if (body.comment) {
      t.comments.push({ by: user.name, text: text(body.comment, 800, 'Comment'), at: Date.now() });
    }
    db.save();
    return { task: t, project: p };
  }],

  // Invite collaborator by Unique Username with granular role (Project Manager only)
  ['POST', '/:pid/invites', async ({ user, params, body }) => {
    const p = requireProject(params.pid, user);
    if (!isManager(p, user.id)) fail(403, 'Only Project Managers can invite collaborators');
    const username = text(body.username, 20, 'Username').toLowerCase();
    const target = await call('auth', '/lookup?username=' + encodeURIComponent(username));
    if (memberOf(p, target.id)) fail(409, `@${target.name} is already on this project`);
    const role = text(body.role || 'Full-Stack Dev', 40, 'Role');
    const existing = Object.values(db.data.invites).find(
      inv => inv.projectId === p.id && inv.toUserId === target.id && inv.status === 'pending'
    );
    if (existing) fail(409, 'An invite is already pending for this user');

    const inv = {
      id: id(),
      projectId: p.id,
      projectTitle: p.title,
      projectColor: p.coverColor,
      fromUserId: user.id,
      fromUserName: user.name,
      toUserId: target.id,
      toUserName: target.name,
      role,
      status: 'pending',
      at: Date.now(),
    };
    db.data.invites[inv.id] = inv;
    db.save();
    return inv;
  }],

  // Requests & Invites Inbox for current user
  ['GET', '/invites/inbox', ({ user }) => {
    const incoming = Object.values(db.data.invites)
      .filter(i => i.toUserId === user.id && i.status === 'pending')
      .sort((a, b) => b.at - a.at);
    const outgoing = Object.values(db.data.invites)
      .filter(i => i.fromUserId === user.id && i.status === 'pending')
      .sort((a, b) => b.at - a.at);
    return { incoming, outgoing };
  }],

  ['POST', '/invites/:iid/respond', ({ user, params, body }) => {
    const inv = db.data.invites[params.iid];
    if (!inv || inv.toUserId !== user.id || inv.status !== 'pending') fail(404, 'Invite not found');
    const accept = !!body.accept;
    inv.status = accept ? 'accepted' : 'declined';
    inv.respondedAt = Date.now();
    if (accept) {
      const p = db.data.projects[inv.projectId];
      if (p && !memberOf(p, user.id)) {
        p.members.push({ id: user.id, name: user.name, role: inv.role, joinedAt: Date.now() });
      }
    }
    db.save();
    return { ok: true, invite: inv };
  }],

  // Edit team member role (Project Manager only)
  ['PATCH', '/:pid/members/:uid', ({ user, params, body }) => {
    const p = requireProject(params.pid, user);
    if (!isManager(p, user.id)) fail(403, 'Only Project Managers can change team roles');
    const m = memberOf(p, params.uid);
    if (!m) fail(404, 'Member not found');
    m.role = text(body.role, 40, 'Role');
    db.save();
    return p;
  }],

  // Manager updates client feature request status (Under Review | Planned | Completed)
  ['PATCH', '/:pid/requests/:rid', ({ user, params, body }) => {
    const p = requireProject(params.pid, user);
    if (!isManager(p, user.id)) fail(403, 'Only Project Managers can approve or update client requests');
    const reqItem = p.featureRequests.find(r => r.id === params.rid);
    if (!reqItem) fail(404, 'Feature request not found');
    if (['Under Review', 'Planned', 'Completed'].includes(body.status)) reqItem.status = body.status;
    if (body.teamReply !== undefined) reqItem.teamReply = String(body.teamReply).slice(0, 500);
    db.save();
    return { request: reqItem, project: p };
  }],

  // === CLIENT GUEST PORTAL (Public via Client Access ID + optional passcode — NO Auth Key needed) ===
  ['GET', '/client/:accessId', ({ params, query }) => {
    const code = String(params.accessId || '').trim().toUpperCase();
    const p = Object.values(db.data.projects).find(x => x.clientAccessId === code);
    if (!p) fail(404, 'Client Project ID not found');
    const givenPass = String(query.get('passcode') || '').trim();
    if (p.clientPasscode && !safePasscodeMatch(p.clientPasscode, givenPass)) {
      fail(403, 'Client passcode required or incorrect');
    }
    return clientView(p);
  }],

  ['POST', '/client/:accessId/requests', ({ params, body }) => {
    const code = String(params.accessId || '').trim().toUpperCase();
    const p = Object.values(db.data.projects).find(x => x.clientAccessId === code);
    if (!p) fail(404, 'Client Project ID not found');
    if (p.clientPasscode && !safePasscodeMatch(p.clientPasscode, String(body.passcode || '').trim())) {
      fail(403, 'Client passcode required or incorrect');
    }
    const item = {
      id: id(),
      title: text(body.title, 120, 'Request title'),
      description: text(body.description, 1500, 'Description'),
      kind: ['Feature', 'Bug', 'Change'].includes(body.kind) ? body.kind : 'Feature',
      priority: ['Urgent', 'High', 'Medium', 'Low'].includes(body.priority) ? body.priority : 'Medium',
      attachmentNote: String(body.attachmentNote || '').slice(0, 240),
      submittedBy: String(body.clientName || 'Client Guest').slice(0, 50),
      status: 'Under Review',
      teamReply: '',
      at: Date.now(),
    };
    p.featureRequests.unshift(item);
    db.save();
    return { request: item, portal: clientView(p) };
  }],
]);
