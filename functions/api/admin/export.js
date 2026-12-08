// Download all bills as an Excel-friendly CSV
import { isDate } from '../../../lib/util.js';

const COLS = ['receipt_no','bill_date','customer_name','mobile','service_name','ref_no','govt_fee','service_charge','other_charge','discount','total','paid','payment_mode','pay_status','work_status','note'];
const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const from = u.searchParams.get('from'), to = u.searchParams.get('to');
  const where = [], args = [];
  if (isDate(from)) { where.push('bill_date >= ?'); args.push(from); }
  if (isDate(to)) { where.push('bill_date <= ?'); args.push(to); }
  const { results } = await env.DB.prepare(`SELECT ${COLS.join(',')} FROM bills ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id`).bind(...args).all();
  const csv = '﻿' + [COLS.join(','), ...results.map((r) => COLS.map((c) => esc(r[c])).join(','))].join('\r\n');
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="vy-bills-${from || 'all'}-${to || 'all'}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
