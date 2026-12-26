'use strict';
// Example third-party plugin. It runs on its own and knows nothing about KIN's internals.
// A plugin open to the internet must also verify the x-kin-signature header.
const http = require('http');
const { readBody, send } = require('../lib/common');
const polls = new Map(), standups = new Map();
const handlers = {
  '/poll'({ channelId, user, args }) {
    let p = polls.get(channelId);
    const vote = args.match(/^vote\s+(\d+)/i);
    if (vote) {
      if (!p || !p.options[vote[1] - 1]) return 'No such poll option.';
      p.votes.set(user, vote[1] - 1);
    } else {
      const [q, ...options] = args.split('|').map(s => s.trim()).filter(Boolean);
      if (options.length < 2) return 'Use: /poll Question | Option 1 | Option 2';
      polls.set(channelId, (p = { q, options, votes: new Map() }));
    }
    return p.q + '\n' + p.options.map((o, i) => `${i + 1}. ${o} (${[...p.votes.values()].filter(v => v === i).length})`).join('\n');
  },
  '/standup'({ channelId, user, args }) {
    const day = new Date().toISOString().slice(0, 10), k = channelId + day;
    const notes = standups.get(k) || new Map(); standups.set(k, notes);
    if (args && args !== 'show') notes.set(user, args.slice(0, 300));
    return `Stand-up ${day}\n` + ([...notes].map(([u, n]) => `${u}: ${n}`).join('\n') || 'No updates yet.');
  },
};
http.createServer(async (req, res) => {
  try {
    const h = req.method === 'POST' && handlers[req.url];
    if (!h) return send(res, 404, { error: 'Not found' });
    send(res, 200, { text: h(await readBody(req)) });
  } catch { send(res, 400, { error: 'Bad request' }); }
}).listen(process.env.PORT || (4100 + Number(process.env.KIN_TEST_PORT_OFFSET || 0)), process.env.HOST || '127.0.0.1');
