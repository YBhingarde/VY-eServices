// Tables included in the JSON backup. key = sort column, need = columns a restored row must have.
// Staff accounts are left out on purpose (PIN hashes never leave the database).
export const BACKUP_VERSION = 1;
export const BACKUP_TABLES = {
  settings: { key: 'key', need: ['key'], cols: ['key', 'value'] },
  services: { key: 'sort', need: ['key', 'name_mr'], cols: ['key', 'name_mr', 'name_hi', 'name_en', 'govt_fee', 'service_charge', 'sort', 'icon', 'color', 'show_web', 'show_price', 'desc_mr', 'desc_hi', 'desc_en'] },
  service_docs: { key: 'service_key', need: ['service_key'], cols: ['service_key', 'docs_mr', 'docs_hi', 'docs_en'] },
  faqs: { key: 'id', need: ['q_mr', 'a_mr'], cols: ['id', 'q_mr', 'a_mr', 'q_hi', 'a_hi', 'q_en', 'a_en', 'sort', 'active'] },
  bharti: { key: 'id', need: ['title_mr'], cols: ['id', 'category', 'title_mr', 'title_hi', 'title_en', 'subtitle', 'posts', 'last_date', 'fee_note', 'docs_mr', 'docs_hi', 'docs_en', 'official_link', 'image', 'active', 'created_at', 'updated_at'] },
  customers: { key: 'id', need: ['name', 'mobile'], cols: ['id', 'name', 'mobile', 'address', 'notes', 'created_at', 'updated_at'] },
  bills: { key: 'id', need: ['bill_date', 'customer_name', 'mobile', 'service_name'], cols: ['id', 'receipt_no', 'bill_date', 'customer_name', 'mobile', 'address', 'service_key', 'service_name', 'ref_no', 'govt_fee', 'service_charge', 'other_charge', 'other_label', 'discount', 'total', 'paid', 'payment_mode', 'pay_status', 'work_status', 'note', 'created_at', 'updated_at'] },
  payments: { key: 'id', need: ['bill_id', 'amount', 'pay_date'], cols: ['id', 'bill_id', 'amount', 'mode', 'pay_date', 'note', 'created_by', 'created_at'] },
  work_due: { key: 'bill_id', need: ['bill_id', 'due_date'], cols: ['bill_id', 'due_date'] },
  cash_entries: { key: 'id', need: ['entry_date', 'kind', 'amount'], cols: ['id', 'entry_date', 'kind', 'amount', 'category', 'note', 'created_by', 'created_at'] },
  cash_days: { key: 'day', need: ['day'], cols: ['day', 'earn', 'income', 'expense', 'collected', 'net', 'note', 'closed_by', 'closed_at'] },
  leads: { key: 'id', need: ['name', 'mobile'], cols: ['id', 'name', 'mobile', 'service', 'message', 'lang', 'status', 'created_at', 'updated_at'] },
  reminders: { key: 'id', need: ['name', 'title', 'due_date'], cols: ['id', 'name', 'mobile', 'title', 'due_date', 'note', 'done', 'created_at'] },
  reviews: { key: 'id', need: ['name', 'rating'], cols: ['id', 'name', 'rating', 'comment', 'tool', 'lang', 'status', 'created_at'] },
  activity: { key: 'id', need: ['actor', 'action'], cols: ['id', 'at', 'actor', 'role', 'action', 'entity', 'entity_id', 'detail'] },
  posts: { key: 'id', need: ['kind', 'title_mr'], cols: ['id', 'kind', 'slug', 'title_mr', 'title_hi', 'title_en', 'summary_mr', 'summary_hi', 'summary_en', 'body_mr', 'body_hi', 'body_en', 'official_link', 'image', 'min_age', 'max_age', 'gender', 'max_income', 'active', 'created_at', 'updated_at'] },
  links: { key: 'id', need: ['title_mr', 'url'], cols: ['id', 'grp', 'title_mr', 'title_hi', 'title_en', 'url', 'sort', 'active'] },
  bharti_elig: { key: 'bharti_id', need: ['bharti_id'], cols: ['bharti_id', 'min_age', 'max_age', 'qual', 'gender'] },
  tool_usage: { key: 'tool', need: ['tool'], cols: ['tool', 'n', 'last_at'] },
  media: { key: 'id', need: ['mime', 'data', 'size'], cols: ['id', 'mime', 'data', 'size', 'created_at'] },
};
