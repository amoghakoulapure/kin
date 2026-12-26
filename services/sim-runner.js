'use strict';
// Isolated sandbox runner executed in a dedicated child process with:
//   --max-old-space-size=64 --disallow-code-generation-from-strings
// Never runs inside any service process. No fs, net, http, child_process, or process globals exposed.
const vm = require('vm');

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', c => { raw += c; if (raw.length > 100_000) process.exit(1); });
process.stdin.on('end', () => {
  try {
    const { code, fnName, tests } = JSON.parse(raw);
    const sandbox = Object.create(null);
    const ctx = vm.createContext(sandbox, { codeGeneration: { strings: false, wasm: false } });
    // Execute user code with a strict CPU timeout
    const userScript = new vm.Script(`"use strict";\n${code}\n;typeof ${fnName} === 'function' ? ${fnName} : null;`, { filename: 'submission.js' });
    const fn = userScript.runInContext(ctx, { timeout: 400 });
    if (typeof fn !== 'function') {
      process.stdout.write(JSON.stringify({ ok: false, error: `Export a function named ${fnName}(...)` }));
      return;
    }
    const results = [];
    for (const t of tests) {
      try {
        const clonedArgs = JSON.parse(JSON.stringify(t.args));
        const actual = vm.runInContext(`(${fnName})(...__args)`, Object.assign(ctx, { __args: clonedArgs }), { timeout: 250 });
        const pass = JSON.stringify(actual) === JSON.stringify(t.expected);
        results.push({
          name: t.name,
          hidden: !!t.hidden,
          pass,
          message: pass ? 'Passed' : (t.hidden ? 'Failed hidden edge case' : `Expected ${JSON.stringify(t.expected)}, got ${JSON.stringify(actual)}`),
        });
      } catch (err) {
        results.push({
          name: t.name,
          hidden: !!t.hidden,
          pass: false,
          message: String(err?.message || err).slice(0, 160),
        });
      }
    }
    process.stdout.write(JSON.stringify({ ok: true, results }));
  } catch (err) {
    process.stdout.write(JSON.stringify({ ok: false, error: String(err?.message || err).slice(0, 200) }));
  }
});
