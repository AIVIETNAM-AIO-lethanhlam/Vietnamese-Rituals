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
  'tet-nguyen-dan': ['mam-cung-man', 'thuc-pham', 'trai-cay', 'hoa-tuoi'],
  'tat-nien': ['mam-cung-man', 'thuc-pham', 'trai-cay', 'hoa-tuoi'],
  'ram-thang-gieng': ['mam-cung-chay', 'hoa-tuoi', 'trai-cay'],
  'vu-lan': ['mam-cung-chay', 'hoa-tuoi', 'trai-cay'],
  'tet-doan-ngo': ['trai-cay', 'hoa-tuoi'],
  'han-thuc': ['hoa-tuoi', 'trai-cay'],
  'thanh-minh': ['hoa-tuoi', 'nhang-den-nen', 'thuc-pham', 'trai-cay'],
  'trung-thu': ['trai-cay', 'hoa-tuoi', 'thuc-pham'],
  'than-tai': ['trai-cay', 'hoa-tuoi', 'thuc-pham', 'nhang-den-nen'],
  'nhap-trach': ['mam-cung-tron-goi', 'trai-cay', 'dich-vu'],
  'khai-truong': ['mam-cung-tron-goi', 'trai-cay', 'hoa-tuoi'],
  'day-thang': ['mam-cung-tron-goi', 'thuc-pham', 'hoa-tuoi'],
  'thoi-noi': ['mam-cung-tron-goi', 'thuc-pham', 'hoa-tuoi'],
};
// Sản phẩm dành riêng cho dịp nào (nhận ra qua đường dẫn sản phẩm). Sản phẩm thuộc nhóm nào thì chỉ gợi ý cho các dịp trong nhóm đó.
const PRODUCT_OCCASIONS = [
  [['mam-gio', 'co-gio'], ['cung-gio']],
  [['banh-chung', 'banh-tet'], ['tet-nguyen-dan', 'cung-giao-thua', 'tat-nien', 'ong-cong-ong-tao']],
  [['tat-nien'], ['tat-nien', 'cung-giao-thua', 'tet-nguyen-dan']],
  [['giao-thua'], ['cung-giao-thua']],
  [['ong-tao', 'ong-cong'], ['ong-cong-ong-tao']],
  [['khai-truong'], ['khai-truong', 'than-tai']],
  [['than-tai'], ['than-tai', 'khai-truong']],
  [['nhap-trach', 'tan-gia'], ['nhap-trach']],
  [['day-thang', 'thoi-noi'], ['day-thang', 'thoi-noi']],
  [['vu-lan'], ['vu-lan']],
  [['mam-chay-ram', 'mung-mot'], ['mung-mot-ram', 'ram-thang-gieng', 'vu-lan']],
  [['doan-ngo'], ['tet-doan-ngo']],
  [['trung-thu'], ['trung-thu']],
];
const hasWord = (slug, w) => (w.includes('-') ? `-${slug}-`.includes(`-${w}-`) : slug.split('-').includes(w));
/** Sản phẩm này có phải đồ riêng của dịp khác không */
function forOtherOccasion(slug, ritualSlug) {
  const groups = PRODUCT_OCCASIONS.filter(([ws]) => ws.some((w) => hasWord(slug, w)));
  return groups.length > 0 && !groups.some(([, rs]) => rs.includes(ritualSlug));
}
const isOwnOccasion = (slug, ritualSlug) => PRODUCT_OCCASIONS.some(([ws, rs]) => rs.includes(ritualSlug) && ws.some((w) => hasWord(slug, w)));
const REGION_WORD = { bac: 'mien-bac', trung: 'mien-trung', nam: 'mien-nam' };
// Món chỉ hợp vài vùng: bánh chưng (Bắc), bánh tét (Trung, Nam)
const PRODUCT_REGIONS = [[['banh-chung'], ['bac']], [['banh-tet'], ['trung', 'nam']]];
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
    // Đồ thờ cúng chung (bình gốm, bát hương…) không phải lễ vật của một dịp: chỉ gợi ý khi đúng là đồ của dịp đó
    if (p.category === 'vat-pham-tho-cung' && !isOwnOccasion(p.slug, ritualSlug)) return -1;
    // Đồ theo vùng (mâm ngũ quả miền Bắc / miền Nam…) chỉ gợi ý đúng vùng
    if (region && Object.values(REGION_WORD).some((w) => p.slug.includes(w)) && !p.slug.includes(REGION_WORD[region])) return -1;
    if (region && PRODUCT_REGIONS.some(([ws, rs]) => ws.some((w) => hasWord(p.slug, w)) && !rs.includes(region))) return -1;
    if (isOwnOccasion(p.slug, ritualSlug)) s += 4;
    if (prov && supById[p.supplier_id].province === prov) s += 5;
    if (diet && p.diet && p.diet !== diet) s -= 8;
    if (diet === 'chay' && p.category === 'mam-cung-man') s -= 8;
    if (diet === 'man' && p.category === 'mam-cung-chay') s -= 3;
    return s + (p.featured ? 1 : 0);
  };
  return all.map((p) => ({ p, s: score(p) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.p);
}

module.exports = { load, invalidate, products, productBySlug, supplierBySlug, suppliers, recommend, minPrice, CATEGORIES, CATEGORY_NAME, PROVINCES, REGION_PROVINCE };
