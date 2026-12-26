'use strict';
// Local start: `node run-all.js`, then open http://localhost:8080
// Automatically loads `.env` if present (falling back to generated `data/secrets.json`).
const { spawn } = require('child_process'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const { loadEnv } = require('./lib/env');

const dotEnv = loadEnv(path.join(__dirname, '.env'));
const dir = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'secrets.json');
if (!fs.existsSync(file)) {
  fs.writeFileSync(file, JSON.stringify({
    INTERNAL_SECRET: crypto.randomBytes(32).toString('hex'),
    TOKEN_SECRET: crypto.randomBytes(32).toString('hex'),
  }), { mode: 0o600 });
}
const env = { ...JSON.parse(fs.readFileSync(file)), ...dotEnv, ...process.env, DATA_DIR: dir };
delete env.PORT;

const kids = ['auth', 'social', 'chat', 'calls', 'agents', 'plugins', 'work', 'sim', 'dossier', 'billing', 'projects', 'sample-plugin', 'gateway'].map(s => {
  const k = spawn(process.execPath, [path.join(__dirname, 'services', s + '.js')], { env, stdio: 'inherit' });
  k.on('exit', code => { if (code) { console.error(s, 'stopped with code', code); stop(1); } });
  return k;
});
function stop(code = 0) { kids.forEach(k => k.kill()); process.exit(code); }
process.on('SIGINT', () => stop()); process.on('SIGTERM', () => stop());
console.log(`KIN is starting on http://localhost:${8080 + Number(env.KIN_TEST_PORT_OFFSET || 0)}${env.NEXT_PUBLIC_SUPABASE_URL ? ' (Supabase sync enabled)' : ''}`);
