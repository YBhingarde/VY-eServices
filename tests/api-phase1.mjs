// Phase 1 API tests: roles (401/403), validation (400), customers, payments, cash book, reports, staff, leads, reminders, backup/restore
// Needs the migrated OLD-format test DB (it checks bills seeded by tests/seed-old.sql): run `npm run test:db` first, then `npm run dev:test`.
import { req, login, check, done, roles, ADMIN_PASS } from './lib.mjs';

const a = await login('', ADMIN_PASS);
check(a.status === 200 && a.json.role === 'admin', 'admin login');
const bad = await login('', 'wrong');
check(bad.status === 401, 'wrong admin password → 401');
const ck = { admin: a.cookie };

// ---- staff ----
const uname = 'staff' + Date.now().toString(36).slice(-4);
let r = await req('POST', '/api/admin/staff', { name: 'Test Staff', username: uname, pin: '4321' }, ck.admin);
check(r.status === 200, 'create staff', r.json);
const staffId = r.json && r.json.id;
check((await req('POST', '/api/admin/staff', { name: 'X', username: 'ab', pin: '1' }, ck.admin)).status === 400, 'create staff bad input → 400');
check((await req('POST', '/api/admin/staff', { name: 'Dup', username: uname, pin: '4321' }, ck.admin)).status === 409, 'duplicate username → 409');
const s = await login(uname, '4321');
check(s.status === 200 && s.json.role === 'staff', 'staff login');
check((await login(uname, '0000')).status === 401, 'staff wrong PIN → 401');
ck.staff = s.cookie;
r = await req('GET', '/api/admin/me', undefined, ck.staff);
check(r.json && r.json.role === 'staff', 'me → staff role');

// ---- admin-only routes: staff 403, anonymous 401 ----
for (const p of ['/api/admin/reports', '/api/admin/cash', '/api/admin/settings', '/api/admin/backup', '/api/admin/staff', '/api/admin/activity', '/api/admin/export', '/api/admin/bharti', '/api/admin/reviews'])
  await roles('GET', p, undefined, ck);
await roles('PUT', '/api/admin/services', { items: [] }, ck, { admin: 200, staff: 403 });
// staff-read
r = await req('GET', '/api/admin/services', undefined, ck.staff); check(r.status === 200, 'staff can read services');
// staff stats has no money
r = await req('GET', '/api/admin/stats', undefined, ck.staff); check(r.status === 200 && r.json.staff && r.json.today_stats === undefined, 'staff stats without money');

// ---- bills + customers ----
r = await req('POST', '/api/admin/bills', { customer_name: 'Staff Bill', mobile: '9000000001', service_name: 'PAN', govt_fee: 107, service_charge: 100, paid: 50, due_date: '2026-12-20' }, ck.staff);
check(r.status === 200, 'staff creates bill', r.json);
const billId = r.json.id;
r = await req('POST', '/api/admin/bills', { customer_name: '', mobile: '12', service_name: '' }, ck.admin);
check(r.status === 400, 'bill bad input → 400');
r = await req('GET', '/api/admin/bills/' + billId, undefined, ck.staff);
check(r.json.item.paid === 50 && r.json.item.pay_status === 'partial' && r.json.payments.length === 1 && r.json.item.due_date === '2026-12-20', 'bill has payment ledger + due date', r.json);
r = await req('GET', '/api/admin/customers?mobile=9000000001', undefined, ck.staff);
check(r.json.item && r.json.item.name === 'Staff Bill', 'customer auto-created from bill');
const custId = r.json.item.id;
r = await req('GET', '/api/admin/customers/' + custId, undefined, ck.staff);
check(r.json.bills.length === 1 && r.json.services.length === 1, 'customer page has bill history');
check((await req('GET', '/api/admin/customers?mobile=12', undefined, ck.staff)).status === 400, 'customer lookup bad mobile → 400');
check((await req('POST', '/api/admin/customers', { name: 'A', mobile: '1' }, ck.staff)).status === 400, 'customer create bad → 400');
r = await req('POST', '/api/admin/customers', { name: 'New Cust', mobile: '9000000002', address: 'गाव' }, ck.staff);
check(r.status === 200, 'staff creates customer');
check((await req('POST', '/api/admin/customers', { name: 'Dup', mobile: '9000000002' }, ck.staff)).status === 409, 'duplicate customer mobile → 409');
check((await req('DELETE', '/api/admin/customers/' + r.json.id, undefined, ck.staff)).status === 403, 'staff cannot delete customer');
r = await req('GET', '/api/admin/customers?q=Staff', undefined, ck.staff); check(r.json.items.length >= 1, 'customer search');

// staff may only change work status
r = await req('PUT', '/api/admin/bills/' + billId, { work_status: 'in_progress', total: 1, govt_fee: 0, customer_name: 'Hacked' }, ck.staff);
check(r.status === 200, 'staff updates work status');
r = await req('GET', '/api/admin/bills/' + billId, undefined, ck.admin);
check(r.json.item.work_status === 'in_progress' && r.json.item.customer_name === 'Staff Bill' && r.json.item.total === 207, 'staff cannot change amounts/name');
check((await req('DELETE', '/api/admin/bills/' + billId, undefined, ck.staff)).status === 403, 'staff cannot delete bill → 403');

// ---- payments ----
check((await req('POST', `/api/admin/bills/${billId}/payments`, { amount: 0 }, ck.staff)).status === 400, 'payment 0 → 400');
check((await req('POST', `/api/admin/bills/${billId}/payments`, { amount: 9999 }, ck.staff)).status === 400, 'payment over due → 400');
r = await req('POST', `/api/admin/bills/${billId}/payments`, { amount: 100, mode: 'Cash' }, ck.staff);
check(r.status === 200 && r.json.paid === 150 && r.json.pay_status === 'partial', 'partial payment', r.json);
r = await req('POST', `/api/admin/bills/${billId}/payments`, { amount: 57, mode: 'UPI' }, ck.admin);
check(r.json.paid === 207 && r.json.pay_status === 'paid', 'final payment → paid', r.json);
r = await req('GET', '/api/admin/bills/' + billId, undefined, ck.admin);
const lastPay = r.json.payments[r.json.payments.length - 1].id;
check((await req('DELETE', '/api/admin/payments/' + lastPay, undefined, ck.staff)).status === 403, 'staff cannot delete payment');
check((await req('DELETE', '/api/admin/payments/' + lastPay, undefined, ck.admin)).status === 200, 'admin deletes payment');
r = await req('GET', '/api/admin/bills/' + billId, undefined, ck.admin); check(r.json.item.paid === 150 && r.json.item.pay_status === 'partial', 'paid recalculated after delete');
// admin edit of "paid" stores a correction row
r = await req('PUT', '/api/admin/bills/' + billId, { ...r.json.item, paid: 207 }, ck.admin);
r = await req('GET', '/api/admin/bills/' + billId, undefined, ck.admin); check(r.json.item.paid === 207 && r.json.payments.some((p) => p.note === 'edit'), 'edit paid → correction payment');
r = await req('GET', '/api/admin/dues', undefined, ck.staff); check(r.status === 200 && typeof r.json.due === 'number', 'dues list', r.json);
// old bill (from migration) unchanged
r = await req('GET', '/api/admin/bills/2', undefined, ck.admin);
check(r.json.item.paid === 500 && r.json.item.pay_status === 'partial' && r.json.payments[0].note === 'opening', 'old partial bill keeps state');

// ---- todo / leads / reminders ----
r = await req('GET', '/api/admin/todo', undefined, ck.staff); check(r.status === 200 && r.json.items[0].due_date === '2026-12-20', 'todo sorted by due date', r.json.items[0]);
check((await req('POST', '/api/callback', { name: 'X', mobile: '123' })).status === 400, 'callback bad → 400');
check((await req('POST', '/api/callback', { name: 'Spam', mobile: '9876543210', message: 'visit http://x.com' })).status === 400, 'callback link blocked');
r = await req('POST', '/api/callback', { name: 'Lead One', mobile: '9876500001', service: 'PAN', message: 'please call', lang: 'mr' });
check(r.status === 200, 'callback saved', r.json);
await req('POST', '/api/callback', { name: 'Lead Two', mobile: '9876500002' }); await req('POST', '/api/callback', { name: 'Lead Three', mobile: '9876500003' });
r = await req('POST', '/api/callback', { name: 'Lead Four', mobile: '9876500004' }); check(r.status === 429, 'callback 4th per day → 429');
r = await req('GET', '/api/admin/leads', undefined, ck.staff); check(r.json.items.length >= 3 && r.json.items[0].status === 'new', 'leads list');
const leadId = r.json.items[0].id;
check((await req('PUT', '/api/admin/leads/' + leadId, { status: 'xx' }, ck.staff)).status === 400, 'lead bad status → 400');
check((await req('PUT', '/api/admin/leads/' + leadId, { status: 'called' }, ck.staff)).status === 200, 'lead → called');
check((await req('POST', '/api/admin/reminders', { name: 'R', title: '' }, ck.staff)).status === 400, 'reminder bad → 400');
r = await req('POST', '/api/admin/reminders', { name: 'Ramesh', mobile: '9876543210', title: 'Police bharti last date', due_date: '2026-12-01' }, ck.staff);
check(r.status === 200, 'reminder created');
r = await req('GET', '/api/admin/reminders', undefined, ck.staff); check(r.json.items.some((x) => x.name === 'Ramesh'), 'reminder listed (overdue)');

// ---- cash book + reports (admin) ----
check((await req('POST', '/api/admin/cash', { kind: 'x', amount: 5 }, ck.admin)).status === 400, 'cash bad → 400');
r = await req('POST', '/api/admin/cash', { date: '2026-12-09', kind: 'out', amount: 120, category: 'चहा' }, ck.admin); check(r.status === 200, 'cash expense');
r = await req('POST', '/api/admin/cash', { date: '2026-12-09', kind: 'in', amount: 50, category: 'Xerox' }, ck.admin); check(r.status === 200, 'cash income');
r = await req('GET', '/api/admin/cash?date=2026-12-09', undefined, ck.admin); check(r.json.figures.expense === 120 && r.json.figures.income === 50, 'cash day figures', r.json.figures);
r = await req('POST', '/api/admin/cash', { date: '2026-12-09', action: 'close' }, ck.admin); check(r.status === 200, 'day close');
check((await req('POST', '/api/admin/cash', { date: '2026-12-09', kind: 'in', amount: 5 }, ck.admin)).status === 409, 'closed day blocks entries');
r = await req('GET', '/api/admin/cash?month=2026-12', undefined, ck.admin); check(r.json.days.some((d) => d.d === '2026-12-09' && d.closed), 'month view shows closed day');
check((await req('DELETE', '/api/admin/cash/day/2026-12-09', undefined, ck.admin)).status === 200, 'reopen day');
r = await req('GET', '/api/admin/reports?month=2026-11', undefined, ck.admin);
check(r.json.totals.n === 2 && r.json.totals.govt === 1107 && r.json.totals.earn === 260, 'report Nov totals', r.json.totals);
r = await req('GET', '/api/admin/reports?month=2026-11&format=csv', undefined, ck.admin); check(r.text.includes('Net profit'), 'report CSV');

// ---- backup + restore ----
r = await req('GET', '/api/admin/backup', undefined, ck.admin); check(r.json.tables.some((t) => t.name === 'bills' && t.count >= 5), 'backup overview');
check(!r.json.tables.some((t) => t.name === 'staff'), 'staff not in backup');
r = await req('GET', '/api/admin/backup?table=bills', undefined, ck.admin); check(r.json.rows.length >= 5, 'backup bills page');
check((await req('GET', '/api/admin/backup?table=staff', undefined, ck.admin)).status === 400, 'backup unknown table → 400');
check((await req('POST', '/api/admin/restore', { table: 'bills', rows: [{ id: 999 }] }, ck.admin)).status === 400, 'restore missing column → 400');
r = await req('POST', '/api/admin/restore', { table: 'bills', rows: [{ id: 1, bill_date: '2020-01-01', customer_name: 'OVERWRITE?', mobile: '1', service_name: 'x' }, { id: 900, receipt_no: 'VY-2020-0900', bill_date: '2020-01-01', customer_name: 'Restored', mobile: '9111111111', service_name: 'Old', total: 10, paid: 10, pay_status: 'paid', work_status: 'done' }] }, ck.admin);
check(r.json.added === 1 && r.json.skipped === 1, 'restore INSERT OR IGNORE (no overwrite)', r.json);
r = await req('GET', '/api/admin/bills/1', undefined, ck.admin); check(r.json.item.customer_name === 'रमेश पाटील', 'existing bill not overwritten');

// ---- activity log ----
r = await req('GET', '/api/admin/activity?actor=' + uname, undefined, ck.admin); check(r.json.items.some((x) => x.entity === 'bill' && x.action === 'create'), 'activity log records staff actions');

// ---- disable staff: session stops working ----
check((await req('PUT', '/api/admin/staff/' + staffId, { active: 0 }, ck.admin)).status === 200, 'disable staff');
check((await req('GET', '/api/admin/me', undefined, ck.staff)).status === 401, 'disabled staff session → 401');
check((await login(uname, '4321')).status === 401, 'disabled staff cannot log in');
await req('DELETE', '/api/admin/staff/' + staffId, undefined, ck.admin);
done('phase1 api');
