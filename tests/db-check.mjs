// DB migration test.
//  1) OLD database (original schema + old-format bills) -> run every new migration TWICE -> old bills/bharti/services/reviews unchanged
//  2) FRESH database (current schema.sql) -> run every new migration TWICE -> no errors
// Uses separate persist folders, never the owner's local DB.  Usage: node tests/db-check.mjs [persistDirForOld]
import { execSync } from 'node:child_process';
import { readdirSync, rmSync, writeFileSync } from 'node:fs';

const OLD = process.argv[2] || '.wrangler-test', FRESH = '.wrangler-fresh';
const NEW_MIGRATIONS = readdirSync('migrations').filter((f) => /^\d{4}_/.test(f) && f >= '0003').sort();
const run = (dir, args) => execSync(`npx.cmd wrangler d1 execute vy-db --local --persist-to ${dir} ${args}`, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const file = (dir, f) => run(dir, `--file=${f}`);
const query = (dir, sql) => { writeFileSync('tests/tmp/q.sql', sql); return JSON.parse(run(dir, '--json --file=tests/tmp/q.sql'))[0].results; };
let fail = 0;
const check = (ok, msg) => { console.log((ok ? 'OK   ' : 'FAIL ') + msg); if (!ok) fail++; };

// ---- 1) existing database ----
rmSync(OLD, { recursive: true, force: true });
file(OLD, 'tests/old-schema.sql'); file(OLD, 'tests/seed-old.sql');
const snap = (dir) => JSON.stringify({
  bills: query(dir, 'SELECT * FROM bills ORDER BY id'), bharti: query(dir, 'SELECT * FROM bharti ORDER BY id'),
  services: query(dir, 'SELECT * FROM services ORDER BY key'), reviews: query(dir, 'SELECT * FROM reviews ORDER BY id'),
});
const before = snap(OLD);
for (let pass = 1; pass <= 2; pass++) for (const m of NEW_MIGRATIONS) {
  try { file(OLD, 'migrations/' + m); check(true, `existing DB: ${m} pass ${pass}`); } catch (e) { check(false, `existing DB: ${m} pass ${pass}: ${e.stderr}`); }
}
check(snap(OLD) === before, 'existing bills / bharti / services / reviews unchanged');
const pays = query(OLD, 'SELECT bill_id, SUM(amount) s FROM payments GROUP BY bill_id ORDER BY bill_id');
check(JSON.stringify(pays) === JSON.stringify([{ bill_id: 1, s: 207 }, { bill_id: 2, s: 500 }, { bill_id: 4, s: 500 }]), 'payments backfilled once: ' + JSON.stringify(pays));
const cust = query(OLD, 'SELECT name, mobile, address FROM customers ORDER BY mobile');
check(cust.length === 3 && cust.find((c) => c.mobile === '9876543210').address === 'शिरूर, पुणे', 'customers backfilled (newest name/address): ' + cust.length);

// ---- 2) fresh install ----
rmSync(FRESH, { recursive: true, force: true });
try { file(FRESH, 'schema.sql'); check(true, 'fresh: schema.sql'); } catch (e) { check(false, 'fresh: schema.sql ' + e.stderr); }
for (let pass = 1; pass <= 2; pass++) for (const m of NEW_MIGRATIONS) {
  try { file(FRESH, 'migrations/' + m); check(true, `fresh DB: ${m} pass ${pass}`); } catch (e) { check(false, `fresh DB: ${m} pass ${pass}: ${e.stderr}`); }
}
const tables = query(FRESH, "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").map((r) => r.name);
console.log('fresh tables: ' + tables.join(', '));
rmSync(FRESH, { recursive: true, force: true });
if (fail) { console.log(fail + ' FAILED'); process.exit(1); }
console.log('DB CHECK OK');
