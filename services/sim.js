'use strict';
// Work Sim service (IMPROVE.md Steps 7 & 8):
// Scenarios (including KIN-142), attempts, structured feedback, and isolated child-process code runner.
const { execFile } = require('child_process');
const path = require('path');
const { service, store, id, fail, call, text } = require('../lib/common');
const db = store('sim', { attempts: {} });
const RUNNER = path.join(__dirname, 'sim-runner.js');

const SCENARIOS = {
  'KIN-142': {
    id: 'KIN-142',
    title: 'Shift KIN-142 · Checkout Cart Discount Bug',
    role: 'Junior Backend Engineer',
    brief: 'Customers report negative totals when stacking a flat coupon on discounted carts. Fix applyDiscount(subtotal, percentOff, flatCoupon) so the percentage applies first, then the flat coupon, clamped at 0 and rounded to 2 decimals.',
    fnName: 'applyDiscount',
    starterCode: `function applyDiscount(subtotal, percentOff, flatCoupon) {\n  // Fix the calculation order and prevent negative totals\n  const afterPct = subtotal * (1 - percentOff / 100);\n  return Math.round(Math.max(0, afterPct - flatCoupon) * 100) / 100;\n}`,
    tests: [
      { name: 'Standard 10% + ₹50 coupon', args: [1000, 10, 50], expected: 850, hidden: false },
      { name: 'Coupon exceeds discounted subtotal (clamp to 0)', args: [100, 20, 150], expected: 0, hidden: false },
      { name: 'Floating-point rounding edge case', args: [99.99, 15, 5], expected: 79.99, hidden: true },
      { name: 'Zero discount preserves subtotal', args: [249.5, 0, 0], expected: 249.5, hidden: true },
    ],
  },
  'KIN-205': {
    id: 'KIN-205',
    title: 'Shift KIN-205 · Rate Limit Bucket Guard',
    role: 'Platform Engineer',
    brief: 'Implement allowRequest(timestamps, now, windowMs, limit) returning true if fewer than `limit` timestamps fall within `(now - windowMs, now]`.',
    fnName: 'allowRequest',
    starterCode: `function allowRequest(timestamps, now, windowMs, limit) {\n  const recent = timestamps.filter(t => t > now - windowMs && t <= now);\n  return recent.length < limit;\n}`,
    tests: [
      { name: 'Under limit allows request', args: [[1000, 2000], 2500, 5000, 3], expected: true, hidden: false },
      { name: 'At limit blocks request', args: [[1000, 2000, 2400], 2500, 5000, 3], expected: false, hidden: false },
      { name: 'Expired entries outside window are ignored', args: [[100, 200, 300], 6000, 5000, 3], expected: true, hidden: true },
    ],
  },
};

function runInSandbox(code, fnName, tests) {
  return new Promise(resolve => {
    const child = execFile(
      process.execPath,
      ['--permission', `--allow-fs-read=${RUNNER}`, '--max-old-space-size=64', '--disallow-code-generation-from-strings', RUNNER],
      { timeout: 1500, maxBuffer: 256 * 1024, env: {} },
      (err, stdout) => {
        if (err) {
          const msg = err.killed ? 'Execution timed out (limit: 1.5s)' : 'Sandbox blocked unsafe or failing code';
          return resolve({ ok: false, error: msg, results: [] });
        }
        try { resolve(JSON.parse(stdout)); } catch { resolve({ ok: false, error: 'Invalid sandbox output', results: [] }); }
      }
    );
    child.stdin.end(JSON.stringify({ code, fnName, tests }));
  });
}

const publicScenario = s => ({
  id: s.id,
  title: s.title,
  role: s.role,
  brief: s.brief,
  fnName: s.fnName,
  starterCode: s.starterCode,
  publicTests: s.tests.filter(t => !t.hidden).map(({ name, args, expected }) => ({ name, args, expected })),
  hiddenTestCount: s.tests.filter(t => t.hidden).length,
});

service('sim', [
  ['GET', '/scenarios', () => ({ scenarios: Object.values(SCENARIOS).map(publicScenario) })],
  ['GET', '/attempts', ({ user }) => ({
    attempts: Object.values(db.data.attempts).filter(a => a.userId === user.id).sort((a, b) => b.at - a.at),
  })],
  ['POST', '/scenarios/:sid/attempt', async ({ user, params, body }) => {
    const sc = Object.hasOwn(SCENARIOS, params.sid) ? SCENARIOS[params.sid] : null;
    if (!sc) fail(404, 'Scenario not found');
    const code = text(body.code, 12_000, 'Code');
    const run = await runInSandbox(code, sc.fnName, sc.tests);
    const passedCount = (run.results || []).filter(r => r.pass).length;
    const total = sc.tests.length;
    const score = run.ok ? Math.round((passedCount / total) * 100) : 0;
    const passed = run.ok && passedCount === total;
    const feedback = !run.ok
      ? `Sandbox rejected execution: ${run.error}`
      : passed
        ? `All ${total}/${total} checks passed (including ${sc.tests.filter(t => t.hidden).length} hidden tests). Ready to ship.`
        : `Passed ${passedCount}/${total} checks. Review failing cases before shipping.`;

    const attempt = {
      id: id(),
      scenarioId: sc.id,
      userId: user.id,
      userName: user.name,
      passed,
      score,
      feedback,
      results: run.results || [],
      error: run.error || null,
      at: Date.now(),
    };
    db.data.attempts[attempt.id] = attempt;
    db.save();

    if (passed) {
      call('dossier', '/internal/record', {
        method: 'POST',
        body: {
          userId: user.id,
          userName: user.name,
          source: 'sim',
          title: `${sc.id} · ${sc.role}`,
          score,
          summary: feedback,
          evidence: { scenarioId: sc.id, attemptId: attempt.id, passedCount, total },
        },
      }).catch(() => {});
    }
    return attempt;
  }],
]);
