// Sinh supabase/migrations/003_seed.sql từ data/seed.js (nguồn duy nhất của dữ liệu mẫu)
const fs = require('fs');
const path = require('path');
const { build } = require('../data/build');

const t = build();
const JSONB = new Set(['faq', 'sources', 'steps', 'opening_hours', 'intent', 'answer', 'source_versions']);
const lit = (v, col) => {
  if (v === null || v === undefined) return 'null';
  if (JSONB.has(col)) return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v.length ? `array[${v.map(lit).join(',')}]::text[]` : `'{}'::text[]`;
  if (typeof v === 'object') return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
};
const COLS = {
  offering_items: ['id', 'slug', 'name', 'group_name', 'unit', 'meaning'],
  price_reference: ['id', 'item_id', 'region', 'price_low', 'price_mid', 'price_high', 'note', 'updated_at'],
  prayers: ['id', 'slug', 'title', 'occasion', 'region', 'content', 'source', 'status', 'updated_at'],
  rituals: ['id', 'slug', 'name', 'category', 'recurrence', 'lunar_day', 'lunar_month', 'summary', 'meaning', 'time_note', 'faq', 'tray_layout', 'prayer_id', 'status', 'sources', 'updated_at'],
  ritual_variants: ['id', 'ritual_id', 'region', 'diet', 'steps', 'notes'],
  variant_items: ['id', 'variant_id', 'item_id', 'necessity', 'qty', 'qty_mode', 'priority', 'substitute_item_id'],
  articles: ['id', 'slug', 'title', 'category', 'excerpt', 'body', 'author', 'sources', 'status', 'sponsored', 'published_at', 'updated_at'],
  suppliers: ['id', 'slug', 'name', 'type', 'province', 'district', 'address', 'lat', 'lng', 'phone', 'zalo', 'website', 'opening_hours', 'delivery_area', 'product_groups', 'verified', 'verified_at', 'status', 'description'],
  supplier_products: ['id', 'supplier_id', 'item_id', 'name', 'kind', 'price_low', 'price_high', 'unit', 'components', 'serves', 'diet', 'in_stock', 'status'],
  ai_answers: ['id', 'question', 'normalized_question', 'cache_key', 'intent', 'answer', 'answer_text', 'sources', 'source_versions', 'no_source', 'status', 'provider', 'hit_count', 'not_helpful'],
  ai_eval_cases: ['id', 'question', 'expected_keywords'],
};
let sql = '-- Sinh tự động bởi scripts/gen-seed-sql.js – DỮ LIỆU MẪU, cần biên tập viên kiểm duyệt\n';
sql += '-- Tắt trigger kiểm soát người bán trong lúc nạp dữ liệu mẫu\nalter table public.suppliers disable trigger suppliers_guard;\nalter table public.supplier_products disable trigger supplier_products_guard;\n';
for (const [table, cols] of Object.entries(COLS)) {
  const rows = t[table];
  sql += `\n-- ${table} (${rows.length})\ninsert into public.${table} (${cols.join(', ')}) values\n`;
  sql += rows.map((r) => `(${cols.map((c) => lit(r[c], c)).join(', ')})`).join(',\n') + ';\n';
  sql += `select setval(pg_get_serial_sequence('public.${table}', 'id'), (select max(id) from public.${table}));\n`;
}
sql += '\n-- Sinh đoạn kiến thức cho trợ lý AI từ nội dung vừa nạp\nselect public.rebuild_knowledge();\n';
sql += '\nalter table public.suppliers enable trigger suppliers_guard;\nalter table public.supplier_products enable trigger supplier_products_guard;\n';
const out = path.join(__dirname, '..', 'supabase', 'migrations', '003_seed.sql');
fs.writeFileSync(out, sql);
console.log('Đã ghi', out, (sql.length / 1024).toFixed(1) + ' KB');
