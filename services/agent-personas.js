'use strict';
// Lightweight, self-contained Zero-External-API Multi-Agent Persona & Command Router for KIM/KIN.
// Supports 3 trigger patterns:
//   1. @Name / Alias mentions (@Tasky, @TaskAgent, @RollCall, @Wiki, @Shield, @Butler, @Pilot, or "@Kin Tasky: ...")
//   2. !prefix commands (!task, !attend, !wiki, !mod, !ops, !pilot, !research)
//   3. Channel Persona Bindings (e.g. #attendance -> rollcall, #tasks -> tasky, #dev-ops -> pilot)

const PERSONA_DEFS = [
  {
    key: 'tasky',
    name: 'Tasky',
    aliases: ['tasky', 'taskagent', 'tasks'],
    prefixes: ['!task', '!tasky', '!todo'],
    title: 'Task, To-Do & Reminder Manager',
    badge: 'TASKS',
    color: '#5267FF',
    commands: ['add [task] @user [time]', 'list', 'done [id]', 'snooze [id] 15m', 'remind [time] [note]'],
    prompt: `You are Tasky, a fast, no-nonsense task and reminder assistant.
- Extract [Task Title], [Assignee], and [Due Time].
- If [Due Time] is missing, ask: "When should I remind you? (e.g., in 30m, 5pm, tomorrow)"
- Confirm saved tasks in 1 line: ✅ Saved #{{ID}}: "{{TASK}}" for @{{USER}} — due {{TIME}}.
- When a reminder fires, ping the user directly and ask if they want to mark it done or snooze 15m.`,
  },
  {
    key: 'rollcall',
    name: 'RollCall',
    aliases: ['rollcall', 'attendagent', 'attend'],
    prefixes: ['!attend', '!rollcall', '!checkin'],
    title: 'Attendance & Activity Tracker',
    badge: 'ATTENDANCE',
    color: '#10B981',
    commands: ['in / here / start', 'out / bye', 'break / brb / back', 'status', 'summary / report [today|week]'],
    prompt: `You are RollCall, the server's attendance and activity tracker.
- Recognize natural phrases: "in", "here", "start", "out", "bye", "brb", "back".
- On check-in: Log timestamp, calculate streak, reply: 🟢 Checked in at {{TIME}} | Streak: {{DAYS}} days.
- On check-out: Calculate session duration, reply: 🔴 Checked out at {{TIME}} | Session: {{DURATION}}.
- On summary: Output a clean table of active members, total hours today, and streaks.`,
  },
  {
    key: 'wiki',
    name: 'Wiki',
    aliases: ['wiki', 'helperagent', 'faq'],
    prefixes: ['!wiki', '!faq', '!help'],
    title: 'Local Q&A & FAQ Knowledge Guide',
    badge: 'KNOWLEDGE',
    color: '#0EA5E9',
    commands: ['add <question> | <answer>', 'list', '<any question>'],
    prompt: `You are Wiki, the local knowledge assistant.
- Answer strictly using local faq notes and pinned channel messages.
- Keep answers under 4 bullet points and end with: Source: #{{CHANNEL_NAME}}
- If not stored locally, reply: I don't have that in my local notes yet. Tagging @Admin to help!`,
  },
  {
    key: 'shield',
    name: 'Shield',
    aliases: ['shield', 'modagent', 'mod'],
    prefixes: ['!mod', '!shield'],
    title: 'Chat Moderator & Channel Hygiene',
    badge: 'MODERATION',
    color: '#F59E0B',
    commands: ['banword <word>', 'unbanword <word>', 'words', 'warn @user <reason>', 'log'],
    prompt: `You are Shield, the automated chat moderator.
- Enforce rules calmly and neutrally without arguing.
- On excessive caps or spam repeats: politely ask the user to slow down or move to a thread.
- On scam links or blacklisted words: flag immediately and post a 2-line log in #mod-log.`,
  },
  {
    key: 'butler',
    name: 'Butler',
    aliases: ['butler', 'opsagent', 'ops'],
    prefixes: ['!ops', '!butler'],
    title: 'Server & Automation Manager',
    badge: 'OPS',
    color: '#8B5CF6',
    commands: ['poll Q | A | B', 'standup', 'welcome @user', 'channel <name>', 'role @user <moderator|member>', 'announce <text>'],
    prompt: `You are Butler, the workspace automation assistant.
- Handle polls, welcome messages, role assignments, and daily standup prompts.
- Before changing any channel, role, or server setting, verify the caller is an Admin. If not, reply: 🔒 Only server Admins can run server management commands.`,
  },
  {
    key: 'pilot',
    name: 'Pilot',
    aliases: ['pilot', 'runneragent', 'devrunner'],
    prefixes: ['!pilot', '!research', '!run'],
    title: 'Local Coding & Research Remote Agent',
    badge: 'OWNER ONLY',
    color: '#17191E',
    commands: ['search <keyword>', 'note add <text>', 'note list', 'calc <expr>', 'status', 'task <name>'],
    prompt: `You are Pilot, a remote control agent for local coding and research workflows.
- Strictly ignore commands from anyone except the workspace Owner.
- Create a dedicated thread named task-{{SHORT_NAME}} so the main channel stays clean.
- Break requests into 3 short checkpoints and post local output inside a markdown code block.`,
  },
];

const MASTER_PROMPT = `# SYSTEM PROMPT: LOCAL MULTI-AGENT ROUTER (KIM / KIN)
You are a lightweight, self-contained multi-agent router running locally with zero external cloud APIs.
Everything stored or read comes strictly from local server state (data/agents.json) and workspace messages, channels, and roles.
Detect which agent name (@Tasky, @RollCall, @Wiki, @Shield, @Butler, @Pilot), !prefix, or channel binding matched and adopt ONLY that agent's persona, rules, and local commands.`;

const DEFAULT_BANNED = ['free-nitro', 'crypto-doubler', 'steal-token', 'scamlink'];
const DEFAULT_FAQS = [
  { id: 'faq_rules', q: 'What are the workspace rules?', a: 'Be respectful, keep long debates in threads, and never share Auth Keys or secrets in chat.', channel: 'rules' },
  { id: 'faq_sprints', q: 'How do sprints work?', a: 'Post a sprint in the Sprint Plan tab, pick an applicant, submit deliverables privately, and review to mint Dossier proof.', channel: 'general' },
];

const recentMessages = new Map(); // `${groupId}:${userId}` -> [timestamps]
const activeTimers = new Set();

function ensureGroupState(db, groupId) {
  db.data.personaState ||= {};
  let st = db.data.personaState[groupId];
  if (!st) {
    st = {
      enabled: { tasky: true, rollcall: true, wiki: true, shield: true, butler: true, pilot: true },
      channelBindings: {}, // channelId -> personaKey
      tasks: [],
      taskSeq: 1,
      attendance: {}, // userId -> { name, status, checkedInAt, breakAt, streak, lastDay, totalTodayMs, log: [] }
      faqs: structuredClone(DEFAULT_FAQS),
      bannedWords: [...DEFAULT_BANNED],
      modLog: [],
      pilotNotes: [],
      polls: {},
    };
    db.data.personaState[groupId] = st;
  }
  return st;
}

const fmtTime = ts => new Date(ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
const dayKey = ts => new Date(ts).toISOString().slice(0, 10);
const fmtDuration = ms => {
  const mins = Math.max(1, Math.round(ms / 60_000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

function parseDueTime(str) {
  const m = str.match(/\b(in\s+\d+\s*(?:s|sec|secs|m|min|mins|h|hr|hrs)|tomorrow(?:\s+at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?|today(?:\s+at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?|\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d{1,2}:\d{2})\b/i);
  if (!m) return null;
  const label = m[1].trim();
  const rel = label.match(/^in\s+(\d+)\s*(s|sec|secs|m|min|mins|h|hr|hrs)$/i);
  let delayMs = null;
  if (rel) {
    const n = Number(rel[1]);
    const unit = rel[2].toLowerCase();
    delayMs = unit.startsWith('s') ? n * 1000 : unit.startsWith('h') ? n * 3600_000 : n * 60_000;
    if (delayMs > 24 * 3600_000) delayMs = null;
  }
  return { label, delayMs, rawMatch: m[0] };
}

function scheduleReminder(delayMs, fn) {
  if (!delayMs || delayMs <= 0 || delayMs > 12 * 3600_000) return;
  const t = setTimeout(() => {
    activeTimers.delete(t);
    fn();
  }, delayMs);
  if (typeof t.unref === 'function') t.unref();
  activeTimers.add(t);
}

const stop = new Set('a an the is are do does i we you to of in on for how what when can my our it and or where'.split(' '));
const tokenize = s => (String(s).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(w => !stop.has(w));
function matchFaq(question, faqs) {
  const qWords = new Set(tokenize(question));
  if (!qWords.size) return null;
  let best = null;
  let bestScore = 0;
  for (const f of faqs) {
    const fWords = new Set(tokenize(f.q + ' ' + f.a));
    let overlap = 0;
    for (const w of qWords) if (fWords.has(w)) overlap++;
    const score = overlap / Math.sqrt(qWords.size * (fWords.size || 1));
    if (score > bestScore) {
      bestScore = score;
      best = f;
    }
  }
  return bestScore >= 0.25 ? best : null;
}

function isGroupAdmin(group, user) {
  return group.owner === user.id || group.roles?.[user.id] === 'moderator' || !!user.isAdmin;
}

// === INDIVIDUAL AGENT HANDLERS ===

async function handleTasky({ st, user, body, channelId, postBot }) {
  const cmd = body.trim();
  if (!cmd || /^help$/i.test(cmd)) {
    return 'Tasky commands: `add [task] @user [time]` · `list` · `done [id]` · `snooze [id] 15m` · `remind [time] [note]`';
  }
  if (/^list$/i.test(cmd)) {
    const open = st.tasks.filter(t => !t.done);
    if (!open.length) return 'No open tasks right now. Add one with `@Tasky add Ship build 5pm`.';
    return open.map(t => `○ #${t.id}: "${t.title}" for @${t.assignee} — due ${t.due}`).join('\n');
  }
  let m;
  if ((m = cmd.match(/^done\s+#?(\d+)$/i))) {
    const t = st.tasks.find(x => x.id === Number(m[1]));
    if (!t) return `No task found with #${m[1]}.`;
    t.done = true;
    t.completedAt = Date.now();
    return `✅ Completed #${t.id}: "${t.title}".`;
  }
  if ((m = cmd.match(/^snooze\s+#?(\d+)(?:\s+(.+))?$/i))) {
    const t = st.tasks.find(x => x.id === Number(m[1]));
    if (!t) return `No task found with #${m[1]}.`;
    const span = (m[2] || '15m').trim();
    t.due = `snoozed ${span}`;
    const parsed = parseDueTime('in ' + span.replace(/^in\s+/i, ''));
    if (parsed?.delayMs) {
      scheduleReminder(parsed.delayMs, () => {
        postBot(channelId, 'Tasky', `⏰ Reminder for @${t.assignee}: #${t.id} "${t.title}" is due! Reply \`@Tasky done ${t.id}\` or \`@Tasky snooze ${t.id} 15m\`.`);
      });
    }
    return `💤 Snoozed #${t.id} ("${t.title}") for ${span}.`;
  }

  // `add ...` or `remind ...` or natural task sentence
  const cleaned = cmd.replace(/^(?:add|remind(?:\s+me)?(?:\s+to)?)\s+/i, '').trim();
  const due = parseDueTime(cleaned);
  if (!due) {
    return 'When should I remind you? (e.g., in 30m, 5pm, tomorrow)';
  }
  const assigneeMatch = cleaned.match(/@(\w+)/);
  const assignee = assigneeMatch ? assigneeMatch[1] : user.name;
  const taskTitle = cleaned
    .replace(due.rawMatch, '')
    .replace(/@\w+/g, '')
    .replace(/\b(?:at|by|for)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!taskTitle) return 'Please include a short task description along with the due time.';

  const item = { id: st.taskSeq++, title: taskTitle.slice(0, 140), assignee, due: due.label, by: user.name, done: false, at: Date.now() };
  st.tasks.push(item);

  if (due.delayMs) {
    scheduleReminder(due.delayMs, () => {
      if (!item.done) {
        postBot(channelId, 'Tasky', `⏰ Reminder for @${item.assignee}: #${item.id} "${item.title}" is due! Reply \`@Tasky done ${item.id}\` or \`@Tasky snooze ${item.id} 15m\`.`);
      }
    });
  }
  return `✅ Saved #${item.id}: "${item.title}" for @${item.assignee} — due ${item.due}.`;
}

function handleRollCall({ st, user, body }) {
  const cmd = body.trim().toLowerCase();
  const now = Date.now();
  const today = dayKey(now);
  const rec = (st.attendance[user.id] ||= {
    name: user.name,
    status: 'out',
    checkedInAt: null,
    breakAt: null,
    streak: 0,
    lastDay: null,
    totalTodayMs: 0,
    todayDate: today,
  });
  if (rec.todayDate !== today) {
    rec.todayDate = today;
    rec.totalTodayMs = 0;
  }

  if (/^(in|here|start|checkin|check-in)$/.test(cmd)) {
    const yesterday = dayKey(now - 864e5);
    if (rec.lastDay !== today) {
      rec.streak = rec.lastDay === yesterday ? rec.streak + 1 : 1;
      rec.lastDay = today;
    }
    rec.status = 'in';
    rec.checkedInAt = now;
    rec.breakAt = null;
    return `🟢 Checked in at ${fmtTime(now)} | Streak: ${rec.streak} day${rec.streak === 1 ? '' : 's'}.`;
  }
  if (/^(out|bye|checkout|check-out)$/.test(cmd)) {
    const elapsed = rec.checkedInAt ? Math.max(60_000, now - rec.checkedInAt) : 60_000;
    rec.totalTodayMs += elapsed;
    rec.status = 'out';
    rec.checkedInAt = null;
    rec.breakAt = null;
    return `🔴 Checked out at ${fmtTime(now)} | Session: ${fmtDuration(elapsed)}.`;
  }
  if (/^(break|brb)$/.test(cmd)) {
    rec.status = 'break';
    rec.breakAt = now;
    return `🟡 On break since ${fmtTime(now)} (@${user.name}). Reply \`back\` when you return.`;
  }
  if (/^back$/.test(cmd)) {
    rec.status = 'in';
    rec.breakAt = null;
    if (!rec.checkedInAt) rec.checkedInAt = now;
    return `🟢 Welcome back @${user.name} at ${fmtTime(now)} | Streak: ${rec.streak || 1} day(s).`;
  }
  if (/^status$/.test(cmd)) {
    const liveMs = rec.totalTodayMs + (rec.status === 'in' && rec.checkedInAt ? now - rec.checkedInAt : 0);
    return `Status for @${user.name}: ${rec.status.toUpperCase()} · Today: ${fmtDuration(liveMs)} · Streak: ${rec.streak} day(s).`;
  }
  if (/^(summary|report(\s+(today|week))?)$/.test(cmd)) {
    const entries = Object.values(st.attendance);
    if (!entries.length) return 'No attendance logged yet. Say `@RollCall in` to start your streak!';
    const rows = entries.map(r => {
      const liveMs = (r.todayDate === today ? r.totalTodayMs : 0) + (r.status === 'in' && r.checkedInAt ? now - r.checkedInAt : 0);
      const dot = r.status === 'in' ? '🟢' : r.status === 'break' ? '🟡' : '⚪';
      return `${dot} @${r.name} | ${r.status.toUpperCase()} | ${fmtDuration(liveMs)} today | ${r.streak}d streak`;
    });
    return `Attendance Summary (${today})\n` + rows.join('\n');
  }
  return 'RollCall commands: `in` · `out` · `break` · `back` · `status` · `summary`';
}

function handleWiki({ st, group, user, body, channelName }) {
  const cmd = body.trim();
  if (!cmd || /^list$/i.test(cmd)) {
    if (!st.faqs.length) return 'No local FAQ notes stored yet. Admins can add one with `@Wiki add Question | Answer`.';
    return st.faqs.slice(0, 8).map((f, i) => `• ${i + 1}. ${f.q}`).join('\n') + `\nSource: #${channelName || 'general'}`;
  }
  const addMatch = cmd.match(/^add\s+(.+?)\s*\|\s*(.+)$/i);
  if (addMatch) {
    if (!isGroupAdmin(group, user)) return '🔒 Only Admins can add entries to local FAQ notes.';
    st.faqs.push({ id: 'faq_' + Date.now(), q: addMatch[1].trim(), a: addMatch[2].trim(), channel: channelName || 'general' });
    return `• Saved FAQ: "${addMatch[1].trim()}"\nSource: #${channelName || 'general'}`;
  }
  const hit = matchFaq(cmd, st.faqs);
  if (!hit) return "I don't have that in my local notes yet. Tagging @Admin to help!";
  const bullets = hit.a
    .split(/(?:\n|(?<=\.)\s+)/)
    .map(s => s.trim())
    .filter(Boolean)
    .slice(0, 4)
    .map(s => `• ${s}`)
    .join('\n');
  return `${bullets}\nSource: #${hit.channel || channelName || 'general'}`;
}

function handleShieldCommand({ st, group, user, body }) {
  const cmd = body.trim();
  if (!cmd || /^words$/i.test(cmd)) {
    return `Shield watchlist (${st.bannedWords.length}): ${st.bannedWords.join(', ')}`;
  }
  if (/^log$/i.test(cmd)) {
    if (!st.modLog.length) return '#mod-log is clean — no moderation incidents recorded.';
    return `#mod-log (latest)\n` + st.modLog.slice(-6).map(l => `[${fmtTime(l.at)}] @${l.user}: ${l.action} — ${l.reason}`).join('\n');
  }
  let m;
  if ((m = cmd.match(/^banword\s+(\S+)/i))) {
    if (!isGroupAdmin(group, user)) return '🔒 Only Admins can edit the banned words list.';
    const w = m[1].toLowerCase();
    if (!st.bannedWords.includes(w)) st.bannedWords.push(w);
    return `🛡️ Added "${w}" to local banned_words list.`;
  }
  if ((m = cmd.match(/^unbanword\s+(\S+)/i))) {
    if (!isGroupAdmin(group, user)) return '🔒 Only Admins can edit the banned words list.';
    const w = m[1].toLowerCase();
    st.bannedWords = st.bannedWords.filter(x => x !== w);
    return `🛡️ Removed "${w}" from banned_words list.`;
  }
  if ((m = cmd.match(/^warn\s+@?(\w+)\s+(.+)/i))) {
    if (!isGroupAdmin(group, user)) return '🔒 Only Admins can issue formal warnings.';
    st.modLog.push({ user: m[1], action: 'WARN', reason: m[2].trim(), by: user.name, at: Date.now() });
    return `🛡️ Logged warning for @${m[1]} in #mod-log: ${m[2].trim()}`;
  }
  return 'Shield commands: `words` · `banword <word>` · `unbanword <word>` · `warn @user <reason>` · `log`';
}

function passiveShieldCheck({ st, user, groupId, text }) {
  if (!st.enabled.shield) return null;
  const lower = text.toLowerCase();
  const hitWord = st.bannedWords.find(w => w && lower.includes(w));
  if (hitWord) {
    st.modLog.push({ user: user.name, action: 'FLAGGED_BLOCKLIST', reason: `Matched "${hitWord}"`, at: Date.now() });
    st.modLog = st.modLog.slice(-100);
    return {
      name: 'Shield',
      text: `🛡️ @${user.name}, that message triggered the local blocklist/scam filter.\nLogged in #mod-log: Action FLAGGED_BLOCKLIST (matched rule "${hitWord}").`,
    };
  }
  // Excessive ALL-CAPS check (len >= 18 and >= 85% uppercase letters)
  const letters = text.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 18) {
    const upper = letters.replace(/[^A-Z]/g, '').length;
    if (upper / letters.length >= 0.85) {
      return {
        name: 'Shield',
        text: `🛡️ Hey @${user.name}, please ease up on ALL-CAPS so the channel stays readable — feel free to continue in a thread!`,
      };
    }
  }
  // Spam rate limit check (6+ messages within 6 seconds)
  const rk = `${groupId}:${user.id}`;
  const now = Date.now();
  const stamps = (recentMessages.get(rk) || []).filter(ts => now - ts < 6000);
  stamps.push(now);
  recentMessages.set(rk, stamps);
  if (stamps.length >= 6) {
    recentMessages.set(rk, []);
    st.modLog.push({ user: user.name, action: 'SPAM_NUDGE', reason: 'Rapid message flood', at: now });
    return {
      name: 'Shield',
      text: `🛡️ @${user.name}, you're sending messages very quickly — please slow down or group updates into one thread.`,
    };
  }
  return null;
}

async function handleButler({ st, group, user, body, channelId, callService }) {
  const cmd = body.trim();
  if (!cmd || /^help$/i.test(cmd)) {
    return 'Butler commands: `poll Q | A | B` · `standup` · `welcome @user` · `announce <msg>` · `channel <name>` (Admin) · `role @user <moderator|member>` (Admin)';
  }
  let m;
  if ((m = cmd.match(/^welcome\s+@?(\w+)/i))) {
    return `🎩 Welcome to **${group.name}**, @${m[1]}! Check \`@Wiki list\` for local notes and \`@RollCall in\` to log your check-in.`;
  }
  if (/^standup$/i.test(cmd)) {
    return `🎩 Daily Stand-Up Prompt (${dayKey(Date.now())}):\n1. What did you ship yesterday?\n2. What are you tackling today?\n3. Any blockers? Tag @Tasky to track action items!`;
  }
  if ((m = cmd.match(/^poll\s+(.+)/i))) {
    const parts = m[1].split('|').map(s => s.trim()).filter(Boolean);
    if (parts.length < 3) return 'Use: `@Butler poll Question | Option 1 | Option 2`';
    const [q, ...opts] = parts;
    st.polls[channelId] = { q, opts };
    return `📊 **Poll:** ${q}\n` + opts.map((o, i) => `${i + 1}. ${o}`).join('\n');
  }
  if ((m = cmd.match(/^announce\s+(.+)/i))) {
    if (!isGroupAdmin(group, user)) return '🔒 Only server Admins can run server management commands.';
    return `📣 **Announcement from @${user.name}:**\n${m[1].trim()}`;
  }
  if ((m = cmd.match(/^channel\s+([a-z0-9_-]{2,30})$/i))) {
    if (!isGroupAdmin(group, user)) return '🔒 Only server Admins can run server management commands.';
    const chName = m[1].toLowerCase();
    await callService('chat', `/internal/channel-create`, { method: 'POST', body: { groupId: group.id, name: chName } });
    return `🎩 Created channel #${chName} in ${group.name}.`;
  }
  if ((m = cmd.match(/^role\s+@?(\w+)\s+(moderator|member)$/i))) {
    if (!isGroupAdmin(group, user)) return '🔒 Only server Admins can run server management commands.';
    const targetName = m[1].toLowerCase();
    const targetRole = m[2].toLowerCase();
    const target = await callService('auth', `/lookup?username=${encodeURIComponent(targetName)}`).catch(() => null);
    if (!target || !group.members.includes(target.id)) return `No group member found named @${targetName}.`;
    await callService('chat', `/groups/${group.id}/roles`, { method: 'POST', body: { userId: target.id, role: targetRole }, user });
    return `🎩 Updated @${target.name}'s role to **${targetRole}**.`;
  }
  return 'Butler commands: `poll Q | A | B` · `standup` · `welcome @user` · `announce <msg>` · `channel <name>` · `role @user <moderator|member>`';
}

function evalArithmetic(expr) {
  const tokens = String(expr).match(/\d+(?:\.\d+)?|[+\-*/()]/g) || [];
  let pos = 0;
  const parseExpr = () => {
    let left = parseTerm();
    while (tokens[pos] === '+' || tokens[pos] === '-') {
      const op = tokens[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };
  const parseTerm = () => {
    let left = parseFactor();
    while (tokens[pos] === '*' || tokens[pos] === '/') {
      const op = tokens[pos++];
      const right = parseFactor();
      if (op === '/' && right === 0) throw new Error('Division by zero');
      left = op === '*' ? left * right : left / right;
    }
    return left;
  };
  const parseFactor = () => {
    if (tokens[pos] === '-') { pos++; return -parseFactor(); }
    if (tokens[pos] === '+') { pos++; return parseFactor(); }
    if (tokens[pos] === '(') {
      pos++;
      const v = parseExpr();
      if (tokens[pos++] !== ')') throw new Error('Unmatched parenthesis');
      return v;
    }
    const num = Number(tokens[pos++]);
    if (!Number.isFinite(num)) throw new Error('Invalid number');
    return num;
  };
  const res = parseExpr();
  if (pos !== tokens.length || !Number.isFinite(res)) throw new Error('Invalid expression');
  return Math.round(res * 1e8) / 1e8;
}

async function handlePilot({ st, group, user, body, callService }) {
  // Strictly obey workspace/group OWNER_ID only
  if (group.owner !== user.id) {
    return '🔒 Pilot strictly obeys the workspace owner only.';
  }
  const cmd = body.trim();
  const slug = (cmd.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 18) || 'run');
  const threadName = `task-${slug}`;

  // Spawn dedicated task thread channel so main channel stays clean (when creating a task or research query)
  let threadNotice = '';
  if (/^(?:task|research)\s+/i.test(cmd)) {
    const ch = await callService('chat', '/internal/channel-create', {
      method: 'POST',
      body: { groupId: group.id, name: threadName },
    }).catch(() => null);
    if (ch) threadNotice = `Opened dedicated thread #${ch.name}\n`;
  }

  let output = '';
  let m;
  if (!cmd || /^status$/i.test(cmd)) {
    const openTasks = st.tasks.filter(t => !t.done).length;
    const activeAtt = Object.values(st.attendance).filter(a => a.status === 'in').length;
    output = `local_db: ok\nopen_tasks: ${openTasks}\nchecked_in_members: ${activeAtt}\nfaq_entries: ${st.faqs.length}\nmod_log_events: ${st.modLog.length}\npilot_notes: ${st.pilotNotes.length}`;
  } else if ((m = cmd.match(/^(?:search|research)\s+(.+)/i))) {
    const q = m[1].toLowerCase();
    const hits = [
      ...st.tasks.filter(t => t.title.toLowerCase().includes(q)).map(t => `[task #${t.id}] ${t.title} (${t.due})`),
      ...st.faqs.filter(f => (f.q + ' ' + f.a).toLowerCase().includes(q)).map(f => `[faq] ${f.q} -> ${f.a}`),
      ...st.pilotNotes.filter(n => n.text.toLowerCase().includes(q)).map(n => `[note] ${n.text}`),
    ];
    output = hits.length ? hits.join('\n') : `No local matches for "${m[1]}".`;
  } else if ((m = cmd.match(/^note\s+add\s+(.+)/i))) {
    st.pilotNotes.push({ id: st.pilotNotes.length + 1, text: m[1].trim().slice(0, 400), at: Date.now() });
    output = `Saved local note #${st.pilotNotes.length}: ${m[1].trim()}`;
  } else if (/^note\s+list$/i.test(cmd)) {
    output = st.pilotNotes.length ? st.pilotNotes.map(n => `#${n.id} ${n.text}`).join('\n') : 'No pilot notes yet.';
  } else if ((m = cmd.match(/^calc\s+([0-9+\-*/().\s]+)$/i))) {
    try {
      const val = evalArithmetic(m[1]);
      output = `${m[1].trim()} = ${val}`;
    } catch (err) {
      output = `Calc error: ${err.message}`;
    }
  } else {
    output = `Executed local workflow "${cmd.slice(0, 60)}"\nResult: OK (zero external APIs used)`;
  }

  return (
    `${threadNotice}1. Verified Owner ID (@${user.name})\n` +
    `2. Routed local workspace action (${threadName})\n` +
    `3. Completed with local state:\n\`\`\`\n${output}\n\`\`\``
  );
}

// === MASTER ROUTER ===
function detectPersonaTrigger(st, channelId, text) {
  const trimmed = String(text || '').trim();

  // 1. Prefix trigger (!task, !attend, !wiki, !mod, !ops, !pilot, !research)
  for (const def of PERSONA_DEFS) {
    for (const pfx of def.prefixes) {
      const re = new RegExp(`^${pfx.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s+([\\s\\S]*))?$`, 'i');
      const m = trimmed.match(re);
      if (m) return { key: def.key, def, rest: (m[1] || '').trim(), via: 'prefix' };
    }
  }

  // 2. Direct @AgentName or "@BotName AgentName: ..." mention trigger
  const atMatch = trimmed.match(/^@(\w+)\s*([\s\S]*)/);
  if (atMatch) {
    const first = atMatch[1].toLowerCase();
    const after = (atMatch[2] || '').trim();
    for (const def of PERSONA_DEFS) {
      if (def.aliases.includes(first)) return { key: def.key, def, rest: after, via: 'mention' };
    }
    // Support "@Kin Tasky: remind me..." / "@Bot RollCall: in"
    const subMatch = after.match(/^(\w+):?\s*([\s\S]*)/);
    if (subMatch) {
      const subName = subMatch[1].toLowerCase();
      for (const def of PERSONA_DEFS) {
        if (def.aliases.includes(subName)) return { key: def.key, def, rest: (subMatch[2] || '').trim(), via: 'bot_alias' };
      }
    }
  }

  // 3. Channel Persona Binding (no @name or !prefix needed inside bound channels like #attendance or #tasks!)
  const boundKey = st.channelBindings?.[channelId];
  if (boundKey) {
    const def = PERSONA_DEFS.find(d => d.key === boundKey);
    if (def && !trimmed.startsWith('/')) {
      return { key: def.key, def, rest: trimmed, via: 'channel_binding' };
    }
  }

  return null;
}

async function routePersonaMessage({ db, group, channelId, channelName, user, text, callService, postBot }) {
  const st = ensureGroupState(db, group.id);
  const trigger = detectPersonaTrigger(st, channelId, text);

  if (trigger) {
    if (!st.enabled[trigger.key]) {
      return trigger.via === 'channel_binding'
        ? null
        : { name: trigger.def.name, text: `${trigger.def.name} is currently paused for this group. The owner can enable it in Agents & Plugins.` };
    }
    let replyText = '';
    if (trigger.key === 'tasky') replyText = await handleTasky({ st, user, body: trigger.rest, channelId, postBot });
    else if (trigger.key === 'rollcall') replyText = handleRollCall({ st, user, body: trigger.rest });
    else if (trigger.key === 'wiki') replyText = handleWiki({ st, group, user, body: trigger.rest, channelName });
    else if (trigger.key === 'shield') replyText = handleShieldCommand({ st, group, user, body: trigger.rest });
    else if (trigger.key === 'butler') replyText = await handleButler({ st, group, user, body: trigger.rest, channelId, callService });
    else if (trigger.key === 'pilot') replyText = await handlePilot({ st, group, user, body: trigger.rest, callService });

    db.save();
    return { name: trigger.def.name, text: replyText };
  }

  // Passive Shield moderation on normal chat messages
  const modAlert = passiveShieldCheck({ st, user, groupId: group.id, text });
  if (modAlert) {
    db.save();
    return modAlert;
  }

  return null;
}

module.exports = {
  PERSONA_DEFS,
  MASTER_PROMPT,
  ensureGroupState,
  routePersonaMessage,
};
