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
    if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(String(fnName || ''))) {
      process.stdout.write(JSON.stringify({ ok: false, error: 'Invalid target function name' }));
      return;
    }
    const sandbox = Object.create(null);
    const ctx = vm.createContext(sandbox, { codeGeneration: { strings: false, wasm: false } });
    // Execute user code with a strict CPU timeout; return boolean primitive so no guest function crosses into host
    const hasFn = vm.runInContext(`"use strict";\n${code}\n;typeof ${fnName} === 'function';`, ctx, { filename: 'submission.js', timeout: 400 });
    if (hasFn !== true) {
      process.stdout.write(JSON.stringify({ ok: false, error: `Export a function named ${fnName}(...)` }));
      return;
    }
    const results = [];
    for (const t of tests) {
      try {
        // Security: pass ONLY a primitive string into the vm context and serialize result back to a primitive string
        // inside the vm realm so ZERO host-realm Array/Object references ever enter untrusted code.
        ctx.__argJson = JSON.stringify(t.args);
        const actualJson = vm.runInContext(`JSON.stringify((${fnName})(...JSON.parse(__argJson)))`, ctx, { timeout: 250 });
        const expectedJson = JSON.stringify(t.expected);
        const pass = actualJson === expectedJson;
        results.push({
          name: t.name,
          hidden: !!t.hidden,
          pass,
          message: pass ? 'Passed' : (t.hidden ? 'Failed hidden edge case' : `Expected ${expectedJson}, got ${actualJson}`),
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
