import { str, isDate, todayIST, calcBill, WORK, PAYMODES } from './util.js';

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
