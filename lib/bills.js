import { str, isDate, todayIST, calcBill, num, WORK, PAYMODES } from './util.js';

export function cleanBill(b) {
  const money = calcBill(b);
  const mobile = str(b.mobile, 15).replace(/\D/g, '').slice(-10);
  return {
    bill_date: isDate(b.bill_date) ? b.bill_date : todayIST(),
    customer_name: str(b.customer_name, 120),
    mobile,
    address: str(b.address, 300),
    service_key: str(b.service_key, 40),
    service_name: str(b.service_name, 200),
    ref_no: str(b.ref_no, 80),
    ...money,
    other_label: str(b.other_label, 80),
    payment_mode: PAYMODES.includes(b.payment_mode) ? b.payment_mode : 'UPI',
    work_status: WORK.includes(b.work_status) ? b.work_status : 'received',
    note: str(b.note, 500),
  };
}
export const BILL_FIELDS = ['bill_date','customer_name','mobile','address','service_key','service_name','ref_no','govt_fee','service_charge','other_charge','other_label','discount','total','paid','payment_mode','pay_status','work_status','note'];
// Fields an admin edit may change directly (paid / pay_status come from the payments table)
export const EDIT_FIELDS = BILL_FIELDS.filter((f) => f !== 'paid' && f !== 'pay_status');

// bills.paid = sum of payments (capped at total), then pay_status from it
export function recalc(env, id) {
  return [
    env.DB.prepare(`UPDATE bills SET paid = MIN(total, MAX(0, (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE bill_id = ?1))), updated_at = datetime('now') WHERE id = ?1`).bind(id),
    env.DB.prepare(`UPDATE bills SET pay_status = CASE WHEN total <= 0 OR paid >= total THEN 'paid' WHEN paid > 0 THEN 'partial' ELSE 'pending' END WHERE id = ?1`).bind(id),
  ];
}

// Create the customer, or refresh name/address of the existing one with the same mobile
export function upsertCustomer(env, b) {
  return env.DB.prepare(
    `INSERT INTO customers (name, mobile, address) VALUES (?,?,?)
     ON CONFLICT(mobile) DO UPDATE SET name = excluded.name, address = COALESCE(NULLIF(excluded.address, ''), customers.address), updated_at = datetime('now')`
  ).bind(b.customer_name, b.mobile, b.address || null);
}

export function dueStmt(env, id, due) {
  return isDate(due)
    ? env.DB.prepare('INSERT INTO work_due (bill_id, due_date) VALUES (?,?) ON CONFLICT(bill_id) DO UPDATE SET due_date = excluded.due_date').bind(id, due)
    : env.DB.prepare('DELETE FROM work_due WHERE bill_id = ?').bind(id);
}

export function cleanPayment(p, maxAmount) {
  const amount = num(p.amount);
  if (!(amount > 0) || amount > maxAmount + 0.001) return null;
  return {
    amount, mode: PAYMODES.includes(p.mode) ? p.mode : 'UPI',
    pay_date: isDate(p.pay_date) ? p.pay_date : todayIST(), note: str(p.note, 200),
  };
}
