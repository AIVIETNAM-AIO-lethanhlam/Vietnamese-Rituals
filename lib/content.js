// Đọc nội dung nghi lễ và ghép kế hoạch (dùng cho trang kết quả tìm kiếm và chi tiết nghi lễ)
const db = require('./db');
const Lunar = require('../public/js/lunar');
const { allocate } = require('./budget');

const REGION_NAME = { bac: 'Miền Bắc', trung: 'Miền Trung', nam: 'Miền Nam' };
const REGION_PROVINCE = { bac: 'Hà Nội', trung: 'Đà Nẵng', nam: 'TP. Hồ Chí Minh' };

// Bộ nhớ đệm kiểu "trả bản cũ, làm mới ngầm" (xem lib/market.js)
const FRESH_MS = 5 * 60 * 1000;
let cache = { at: 0 };
let pending = null;
async function fetchCatalog() {
  const [rituals, items, prayers] = await Promise.all([
    db.select('rituals', { eq: { status: 'published' }, order: 'id' }),
    db.select('offering_items', { order: 'id' }),
    db.select('prayers', { eq: { status: 'published' }, order: 'id' }),
  ]);
  cache = { at: Date.now(), rituals, items, prayers, itemById: Object.fromEntries(items.map((i) => [i.id, i])) };
  return cache;
}
function refreshCatalog() {
  if (!pending) pending = fetchCatalog().finally(() => { pending = null; });
  return pending;
}
async function catalog() {
  if (cache.rituals) {
    if (Date.now() - cache.at > FRESH_MS) refreshCatalog().catch((e) => console.error('[content]', e.message));
    return cache;
  }
  return refreshCatalog();
}
// Truy vấn dữ liệu công khai ít thay đổi (biến thể nghi lễ, bảng giá, bài viết…) qua cùng cơ chế đệm
const qcache = new Map();
function cachedSelect(table, q = {}) {
  const key = table + JSON.stringify(q);
  const hit = qcache.get(key);
  const load = () => {
    const p = db.select(table, q).then((rows) => { qcache.set(key, { at: Date.now(), rows }); return rows; });
    p.catch(() => qcache.delete(key));
    return p;
  };
  if (hit && hit.rows) {
    if (Date.now() - hit.at > FRESH_MS && !hit.loading) { hit.loading = true; load().catch((e) => console.error('[content]', e.message)); }
    return Promise.resolve(hit.rows);
  }
  if (hit && hit.promise) return hit.promise;
  const promise = load();
  qcache.set(key, { promise });
  return promise;
}
function invalidate() {
  cache = { at: 0 };
  pending = null;
  qcache.clear();
}

async function ritualBySlug(slug) {
  const c = await catalog();
  return c.rituals.find((r) => r.slug === slug) || null;
}

async function variantsOf(ritualId) {
  return cachedSelect('ritual_variants', { eq: { ritual_id: ritualId }, order: 'id' });
}

function pickVariant(variants, region, diet) {
  return (
    variants.find((v) => v.region === region && v.diet === diet) ||
    variants.find((v) => v.region === region) ||
    variants.find((v) => v.diet === diet && v.region === 'nam') ||
    variants[0]
  );
}

async function variantRows(variant) {
  const c = await catalog();
  const [vi, prices] = await Promise.all([
    cachedSelect('variant_items', { eq: { variant_id: variant.id }, order: 'priority' }),
    cachedSelect('price_reference', { eq: { region: variant.region } }),
  ]);
  const priceBy = Object.fromEntries(prices.map((p) => [p.item_id, p]));
  return vi.map((r) => ({
    ...r,
    item: c.itemById[r.item_id],
    price: priceBy[r.item_id],
    substitute: r.substitute_item_id ? c.itemById[r.substitute_item_id]?.name : null,
  }));
}

/** Ngày dương kế tiếp của nghi lễ (nếu có ngày âm cố định) */
function nextDateOf(r, from = new Date()) {
  if (r.recurrence === 'monthly') {
    const l = Lunar.solarToLunar(from.getDate(), from.getMonth() + 1, from.getFullYear());
    const cands = [];
    for (const [d, mo, y] of [[1, l.month, l.year], [15, l.month, l.year], [1, l.month === 12 ? 1 : l.month + 1, l.month === 12 ? l.year + 1 : l.year]]) {
      const s = Lunar.lunarToSolar(d, mo, y, l.leap && mo === l.month);
      if (s) cands.push({ date: new Date(s.year, s.month - 1, s.day), lunar: { day: d, month: mo } });
    }
    const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    return cands.filter((c) => c.date >= today).sort((a, b) => a.date - b.date)[0] || null;
  }
  if (!r.lunar_day || !r.lunar_month) return null;
  const n = Lunar.nextOccurrence(r.lunar_day, r.lunar_month, { from });
  return n ? { date: n.date, lunar: { day: n.date ? Lunar.solarToLunar(n.date.getDate(), n.date.getMonth() + 1, n.date.getFullYear()).day : r.lunar_day, month: r.lunar_month } } : null;
}

async function upcoming(limit = 4) {
  const c = await catalog();
  const now = new Date();
  return c.rituals
    .map((r) => ({ r, next: nextDateOf(r, now) }))
    .filter((x) => x.next)
    .sort((a, b) => a.next.date - b.next.date)
    .slice(0, limit)
    .map(({ r, next }) => ({ ...r, next_date: next.date, next_lunar: next.lunar, days_left: Math.round((next.date - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000) }));
}

/** Ghép kế hoạch hoàn chỉnh cho trang kết quả tìm kiếm */
async function buildPlan({ ritual: slug, region = 'nam', diet = 'man', people = 4, budget = null, level = 'day-du', owned = [] }) {
  const r = await ritualBySlug(slug);
  if (!r) return null;
  const variants = await variantsOf(r.id);
  const v = pickVariant(variants, region, diet);
  const rows = await variantRows(v);
  const alloc = allocate(rows, { people, budget, level, owned: new Set(owned) });
  const c = await catalog();
  const prayer = c.prayers.find((p) => p.id === r.prayer_id) || null;
  const next = nextDateOf(r);
  const products = await require('./market').recommend(r.slug, { region: v.region, diet: v.diet, limit: 3 });
  return {
    ritual: r, variant: v, variants: variants.map((x) => ({ region: x.region, diet: x.diet })),
    region: v.region, region_name: REGION_NAME[v.region], diet: v.diet, alloc, prayer, next, products,
    region_fallback: v.region !== region, diet_fallback: v.diet !== diet,
  };
}

module.exports = { cachedSelect, catalog, invalidate, ritualBySlug, variantsOf, pickVariant, variantRows, nextDateOf, upcoming, buildPlan, REGION_NAME, REGION_PROVINCE };
