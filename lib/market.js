// Dữ liệu Marketplace: sản phẩm (do admin đăng), nhà cung cấp, lọc và gợi ý theo nghi lễ
const db = require('./db');
const { normalize } = require('./text');
const { CATEGORIES, CATEGORY_NAME } = require('../data/catalog');

const REGION_PROVINCE = { bac: 'Hà Nội', trung: 'Đà Nẵng', nam: 'TP. Hồ Chí Minh' };
const PROVINCES = ['TP. Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng'];

// Bộ nhớ đệm: dữ liệu còn mới (< 5 phút) dùng ngay; cũ hơn thì vẫn trả bản cũ ngay lập tức
// và làm mới ngầm, để người dùng không phải chờ truy vấn Supabase. Admin sửa sản phẩm → gọi invalidate().
const FRESH_MS = 5 * 60 * 1000;
let cache = { at: 0 };
let pending = null;
async function fetchAll() {
  const [products, suppliers] = await Promise.all([
    db.select('supplier_products', { eq: { status: 'approved' }, order: 'id' }),
    db.select('suppliers', { eq: { status: 'approved' }, order: 'id' }),
  ]);
  const supById = Object.fromEntries(suppliers.map((s) => [s.id, s]));
  cache = { at: Date.now(), products: products.filter((p) => supById[p.supplier_id]), suppliers, supById };
  return cache;
}
function refresh() {
  if (!pending) pending = fetchAll().finally(() => { pending = null; });
  return pending;
}
async function load() {
  if (cache.products) {
    if (Date.now() - cache.at > FRESH_MS) refresh().catch((e) => console.error('[market]', e.message));
    return cache;
  }
  return refresh();
}
function invalidate() {
  cache = { at: 0 };
  pending = null;
}

const minPrice = (p) => (p.options && p.options.length ? Math.min(...p.options.map((o) => o.price)) : p.price_low || 0);

async function products(f = {}) {
  const { products: all, supById } = await load();
  const q = normalize(f.q || '');
  let out = all.filter((p) => {
    const s = supById[p.supplier_id];
    if (f.cats && f.cats.length && !f.cats.includes(p.category)) return false;
    if (f.province && s.province !== f.province) return false;
    if (f.verified && !s.verified) return false;
    if (f.diet && p.diet && p.diet !== f.diet) return false;
    if (f.supplier && p.supplier_id !== f.supplier) return false;
    if (f.min && minPrice(p) < f.min) return false;
    if (f.max && minPrice(p) > f.max) return false;
    if (q && !normalize(`${p.name} ${p.description || ''} ${CATEGORY_NAME[p.category] || ''} ${s.name}`).includes(q)) return false;
    return true;
  });
  if (f.sort === 'gia-tang') out.sort((a, b) => minPrice(a) - minPrice(b));
  else if (f.sort === 'gia-giam') out.sort((a, b) => minPrice(b) - minPrice(a));
  else if (f.sort === 'moi') out.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  else out.sort((a, b) => b.featured - a.featured || a.id - b.id);
  return f.limit ? out.slice(0, f.limit) : out;
}

async function productBySlug(slug) {
  const { products: all, supById } = await load();
  const p = all.find((x) => x.slug === slug);
  return p ? { product: p, supplier: supById[p.supplier_id] } : null;
}
async function supplierBySlug(slug) {
  const { suppliers } = await load();
  return suppliers.find((s) => s.slug === slug) || null;
}
async function suppliers(f = {}) {
  const { suppliers: all } = await load();
  return all.filter((s) => !f.province || s.province === f.province).sort((a, b) => b.verified - a.verified || a.id - b.id).slice(0, f.limit || 99);
}

// Gợi ý danh mục theo nghi lễ
const RITUAL_CATS = {
  'cung-gio': ['mam-cung-man', 'hoa-tuoi', 'trai-cay', 'nhang-den-nen'],
  'mung-mot-ram': ['hoa-tuoi', 'trai-cay', 'mam-cung-chay', 'nhang-den-nen'],
  'ong-cong-ong-tao': ['vat-pham-tho-cung', 'mam-cung-man', 'trai-cay'],
  'cung-giao-thua': ['mam-cung-man', 'thuc-pham', 'trai-cay', 'hoa-tuoi'],
  'ram-thang-gieng': ['mam-cung-chay', 'hoa-tuoi', 'trai-cay'],
  'vu-lan': ['mam-cung-chay', 'hoa-tuoi', 'trai-cay'],
  'tet-doan-ngo': ['trai-cay', 'thuc-pham', 'hoa-tuoi'],
  'nhap-trach': ['mam-cung-tron-goi', 'trai-cay', 'dich-vu'],
  'khai-truong': ['mam-cung-tron-goi', 'trai-cay', 'hoa-tuoi'],
  'day-thang': ['mam-cung-tron-goi', 'thuc-pham', 'hoa-tuoi'],
};
// Từ khóa trong đường dẫn sản phẩm cho biết sản phẩm dành riêng cho dịp nào (tránh gợi ý mâm khai trương cho lễ đầy tháng…)
const OCCASION_WORDS = { 'khai-truong': ['khai-truong'], 'nhap-trach': ['nhap-trach', 'tan-gia'], 'day-thang': ['day-thang', 'thoi-noi'], 'cung-gio': ['gio'], 'cung-giao-thua': ['giao-thua', 'tat-nien'], 'ong-cong-ong-tao': ['ong-tao', 'ong-cong'], 'vu-lan': ['vu-lan'], 'mung-mot-ram': ['ram', 'mung-mot'], 'ram-thang-gieng': ['ram'], 'tet-doan-ngo': ['doan-ngo'] };
const forOtherOccasion = (slug, ritualSlug) => {
  const words = slug.split('-');
  const has = (w) => (w.includes('-') ? slug.includes(w) : words.includes(w));
  const mine = OCCASION_WORDS[ritualSlug] || [];
  if (mine.some(has)) return false;
  return Object.entries(OCCASION_WORDS).some(([r, ws]) => r !== ritualSlug && ws.some(has));
};
async function recommend(ritualSlug, { region, diet, limit = 3 } = {}) {
  const cats = RITUAL_CATS[ritualSlug] || ['mam-cung-tron-goi', 'hoa-tuoi', 'trai-cay'];
  const all = await products({});
  const { supById } = await load();
  const prov = REGION_PROVINCE[region];
  const score = (p) => {
    let s = 0;
    const ci = cats.indexOf(p.category);
    if (ci >= 0) s += 10 - ci * 2;
    else return -1;
    if (forOtherOccasion(p.slug, ritualSlug)) return -1;
    if (prov && supById[p.supplier_id].province === prov) s += 5;
    if (diet && p.diet && p.diet !== diet) s -= 8;
    if (diet === 'chay' && p.category === 'mam-cung-man') s -= 8;
    if (diet === 'man' && p.category === 'mam-cung-chay') s -= 3;
    return s + (p.featured ? 1 : 0);
  };
  return all.map((p) => ({ p, s: score(p) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.p);
}

module.exports = { load, invalidate, products, productBySlug, supplierBySlug, suppliers, recommend, minPrice, CATEGORIES, CATEGORY_NAME, PROVINCES, REGION_PROVINCE };
