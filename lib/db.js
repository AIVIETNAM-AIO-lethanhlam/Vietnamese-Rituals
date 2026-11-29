/*
 * Lớp truy cập dữ liệu.
 * - Có SUPABASE_URL + SUPABASE_ANON_KEY: gọi PostgREST của Supabase (RLS áp dụng như khách vãng lai).
 * - Không có: CHẾ ĐỘ DEMO – dữ liệu mẫu nằm trong bộ nhớ, mọi chức năng vẫn bấm thử được.
 */
const crypto = require('crypto');
const { build, buildChunks } = require('../data/build');
const seed = require('../data/seed');
const { normalize, similarity } = require('./text');

const URL_ = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY = process.env.SUPABASE_ANON_KEY || '';
const DEMO = !(URL_ && KEY);

// ---------------- Chế độ demo ----------------
let mem = null;
function memdb() {
  if (mem) return mem;
  mem = build();
  const u = seed.DEMO.user;
  const now = new Date().toISOString();
  mem.profiles = [{ id: u.id, email: u.email, display_name: u.display_name, region: u.region, province: 'TP. Hồ Chí Minh', role: u.role, consent_at: now, created_at: now }];
  mem.family_profiles = [{ user_id: u.id, ...seed.DEMO.family, updated_at: now }];
  mem.events = [];
  mem.family_members = [];
  seed.DEMO.members.forEach((m, i) => {
    const ev = { id: crypto.randomUUID(), user_id: u.id, title: `Giỗ ${m.display_name.toLowerCase()}`, ritual_id: 1, date_type: 'lunar', day: m.lunar_day, month: m.lunar_month, year: null, is_leap: false, recurrence: 'yearly', leap_rule: 'regular', short_month_rule: 'last_day', remind_days: [7, 1], remind_tien_thuong: true, note: m.note, created_at: now };
    mem.events.push(ev);
    mem.family_members.push({ id: crypto.randomUUID(), user_id: u.id, display_name: m.display_name, relation: m.relation, lunar_day: m.lunar_day, lunar_month: m.lunar_month, is_leap: false, note: m.note, event_id: ev.id, created_at: now });
  });
  mem.event_overrides = [];
  mem.reminders = [];
  mem.plans = [];
  mem.plan_items = [];
  mem.share_links = [];
  mem.favorites = [{ id: crypto.randomUUID(), user_id: u.id, kind: 'supplier', ref_id: 2, created_at: now }];
  mem.lead_clicks = [];
  mem.ai_queries = [];
  mem.content_reports = [{ id: 1, target_type: 'ritual', target_id: 'cung-gio', reason: 'Thông tin chưa đúng', detail: 'Nhà tôi ở Huế không cúng vàng mã ngày giỗ, nên ghi là tùy nhà.', user_id: null, status: 'open', created_at: now }];
  mem.audit_log = [];
  mem.seller_applications = [];
  // Tài khoản demo sở hữu một gian hàng để xem Trung tâm người bán
  mem.suppliers.find((x) => x.id === 2).owner_id = u.id;
  mem.supplier_products.push({ id: 35, supplier_id: 2, item_id: null, name: 'Mâm cúng Tất niên 8 người', kind: 'tray', price_low: 950000, price_high: null, unit: 'mâm', components: 'Gà luộc, xôi gấc, thịt kho, chả giò, canh khổ qua, bánh tét', serves: 8, diet: 'man', in_stock: true, status: 'pending', updated_at: now });
  mem.suppliers.push({ id: 9, slug: 'hoa-qua-cho-lon-mau', name: 'Hoa quả Chợ Lớn (mẫu – chờ duyệt)', type: 'Trái cây', province: 'TP. Hồ Chí Minh', district: 'Quận 5', address: '9 đường Mẫu, Quận 5', lat: 10.7539, lng: 106.6588, phone: '0900000009', zalo: '0900000009', website: null, opening_hours: { mon_sat: '05:30–19:00', sun: '06:00–12:00' }, delivery_area: 'Quận 5, 6, 11', product_groups: ['Trái cây'], verified: false, verified_at: null, verify_checklist: {}, status: 'pending', description: 'Cửa hàng mẫu chờ duyệt.', owner_id: null, created_at: now });
  // Lượt liên hệ mẫu cho biểu đồ người bán
  for (let i = 0; i < 18; i++) mem.lead_clicks.push({ id: i + 1, supplier_id: 2, channel: i % 3 ? 'zalo' : 'phone', plan_id: null, created_at: new Date(Date.now() - (i % 12) * 86400000).toISOString() });
  // Một kế hoạch đang chuẩn bị: giỗ ông nội (3/11 âm), miền Nam, 6 người
  const { allocate } = require('./budget');
  const Lunar = require('../public/js/lunar');
  const v = mem.ritual_variants.find((x) => x.ritual_id === 1 && x.region === 'nam' && x.diet === 'man');
  const itemBy = Object.fromEntries(mem.offering_items.map((i) => [i.id, i]));
  const rows = mem.variant_items.filter((x) => x.variant_id === v.id).map((x) => ({ ...x, item: itemBy[x.item_id], price: mem.price_reference.find((p) => p.item_id === x.item_id && p.region === 'nam'), substitute: null }));
  const a = allocate(rows, { people: 6, budget: 900000, level: 'day-du' });
  const nx = Lunar.nextOccurrence(3, 11);
  const iso = nx ? `${nx.date.getFullYear()}-${String(nx.date.getMonth() + 1).padStart(2, '0')}-${String(nx.date.getDate()).padStart(2, '0')}` : null;
  const planId = '11111111-1111-4111-8111-111111111111';
  mem.plans.push({ id: planId, user_id: u.id, title: 'Giỗ ông nội', ritual_id: 1, variant_id: v.id, event_id: mem.events[0].id, region: 'nam', diet: 'man', level: 'day-du', people: 6, budget: 900000, event_date: iso, deceased_name: 'Ông nội', status: 'active', notes: 'Cô Út mang xôi. Anh Hai mua hoa.', created_at: now, updated_at: now });
  a.items.forEach((it, k) => mem.plan_items.push({ id: crypto.randomUUID(), plan_id: planId, item_id: it.item_id, name: it.name, group_name: it.group_name, qty: it.qty, unit: it.unit, unit_price: it.unit_price, price_actual: null, necessity: it.necessity, status: k < 3 ? 'da-co' : k === 4 ? 'da-mua' : 'can-mua', assignee: it.slug === 'hoa-cuc' ? 'Anh Hai' : it.slug === 'xoi' ? 'Cô Út' : null, note: null, checked_by: null, sort: k, created_at: now }));
  mem.share_links.push({ id: crypto.randomUUID(), plan_id: planId, token: 'demo-chia-se', can_check: true, show_budget: false, hide_names: true, revoked: false, created_at: now });
  return mem;
}

function match(row, q = {}) {
  for (const [k, v] of Object.entries(q.eq || {})) if (String(row[k]) !== String(v)) return false;
  for (const [k, v] of Object.entries(q.neq || {})) if (String(row[k]) === String(v)) return false;
  for (const [k, arr] of Object.entries(q.in || {})) if (!arr.map(String).includes(String(row[k]))) return false;
  for (const [k, v] of Object.entries(q.gte || {})) if (!(row[k] >= v)) return false;
  for (const [k, v] of Object.entries(q.ilike || {})) if (!normalize(row[k]).includes(normalize(v))) return false;
  return true;
}
function sortRows(rows, order) {
  if (!order) return rows;
  const desc = order.startsWith('-');
  const col = order.replace(/^-/, '');
  return rows.slice().sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (desc ? -1 : 1));
}
function nextId(rows) {
  return rows.reduce((m, r) => (typeof r.id === 'number' && r.id > m ? r.id : m), 0) + 1;
}
const UUID_TABLES = new Set(['events', 'family_members', 'plans', 'plan_items', 'share_links', 'favorites', 'event_overrides', 'reminders', 'seller_applications']);

const demo = {
  async select(table, q = {}) {
    const rows = (memdb()[table] || []).filter((r) => match(r, q));
    const out = sortRows(rows, q.order);
    return JSON.parse(JSON.stringify(q.limit ? out.slice(0, q.limit) : out));
  },
  async insert(table, data) {
    const db = memdb();
    db[table] = db[table] || [];
    const list = Array.isArray(data) ? data : [data];
    const out = list.map((d) => {
      const row = { created_at: new Date().toISOString(), ...d };
      if (row.id == null) row.id = UUID_TABLES.has(table) ? crypto.randomUUID() : nextId(db[table]);
      if (['events', 'plans', 'family_members', 'favorites'].includes(table) && !row.user_id) row.user_id = seed.DEMO.user.id;
      db[table].push(row);
      return row;
    });
    return JSON.parse(JSON.stringify(out));
  },
  async update(table, q, patch) {
    const rows = (memdb()[table] || []).filter((r) => match(r, q));
    rows.forEach((r) => Object.assign(r, patch, r.updated_at !== undefined ? { updated_at: new Date().toISOString() } : {}));
    return JSON.parse(JSON.stringify(rows));
  },
  async remove(table, q) {
    const db = memdb();
    const before = (db[table] || []).length;
    db[table] = (db[table] || []).filter((r) => !match(r, q));
    if (table === 'plans') db.plan_items = db.plan_items.filter((i) => db.plans.some((p) => p.id === i.plan_id));
    return before - db[table].length;
  },
  async upsert(table, row, key) {
    const found = (memdb()[table] || []).find((r) => String(r[key]) === String(row[key]));
    if (found) return demo.update(table, { eq: { [key]: row[key] } }, row);
    return demo.insert(table, row);
  },
  async rpc(name, a = {}) {
    const fn = RPC[name];
    if (!fn) throw new Error('RPC không tồn tại: ' + name);
    return fn(memdb(), a);
  },
};

// Các hàm RPC – mô phỏng đúng hàm SQL trong supabase/migrations
const RPC = {
  // Giống hàm SQL search_knowledge: khớp nguyên từ, cộng điểm cụm 2 từ, phạt đoạn dài, trả về độ phủ
  search_knowledge(db, { p_tokens = [], p_limit = 5 }) {
    const bigrams = p_tokens.slice(0, -1).map((t, i) => t + ' ' + p_tokens[i + 1]);
    return db.knowledge_chunks
      .map((c) => {
        const body = ' ' + c.norm + ' ';
        const title = ' ' + normalize(c.title) + ' ';
        const hit = p_tokens.filter((t) => body.includes(' ' + t + ' '));
        const raw = hit.length + 1.5 * bigrams.filter((b) => body.includes(' ' + b + ' ')).length + 0.5 * p_tokens.filter((t) => title.includes(' ' + t + ' ')).length;
        const score = (raw / (1 + Math.log(1 + c.norm.length / 120))) * (c.ckey.includes(':items:') ? 0.5 : 1);
        return { ...c, raw, score, coverage: p_tokens.length ? hit.length / p_tokens.length : 0 };
      })
      .filter((c) => c.raw > 0)
      .sort((a, b) => b.score - a.score || a.id - b.id)
      .slice(0, p_limit);
  },
  ai_find_cached(db, { p_key, p_q }) {
    let best = null;
    for (const a of db.ai_answers) {
      if (!['approved', 'pending'].includes(a.status) || a.cache_key !== p_key || a.no_source) continue;
      const sim = similarity(a.normalized_question, p_q);
      if (sim >= 0.5 && (!best || sim > best.sim)) best = { ...a, sim };
    }
    return best ? [best] : [];
  },
  ai_store_answer(db, { p }) {
    const id = nextId(db.ai_answers);
    db.ai_answers.push({ id, status: 'pending', hit_count: 0, helpful: 0, not_helpful: 0, created_at: new Date().toISOString(), ...p });
    return id;
  },
  ai_register_hit(db, { p_id }) {
    const a = db.ai_answers.find((x) => x.id === Number(p_id));
    if (a) a.hit_count++;
    return true;
  },
  ai_feedback(db, { p_id, p_helpful }) {
    const a = db.ai_answers.find((x) => x.id === Number(p_id));
    if (a) p_helpful ? a.helpful++ : a.not_helpful++;
    return true;
  },
  log_ai_query(db, { p_question, p_tier, p_answer_id }) {
    db.ai_queries.push({ id: nextId(db.ai_queries), question: p_question, tier: p_tier, answer_id: p_answer_id, created_at: new Date().toISOString() });
    return true;
  },
  get_shared_plan(db, { p_token }) {
    const link = db.share_links.find((l) => l.token === p_token && !l.revoked);
    if (!link) return null;
    const plan = db.plans.find((p) => p.id === link.plan_id);
    if (!plan) return null;
    const items = db.plan_items.filter((i) => i.plan_id === plan.id).sort((a, b) => a.sort - b.sort);
    return { plan: { ...plan, deceased_name: link.hide_names ? null : plan.deceased_name }, items, can_check: link.can_check, show_budget: link.show_budget };
  },
  set_shared_item_status(db, { p_token, p_item_id, p_status, p_by }) {
    const link = db.share_links.find((l) => l.token === p_token && !l.revoked && l.can_check);
    if (!link) return false;
    const it = db.plan_items.find((i) => i.id === p_item_id && i.plan_id === link.plan_id);
    if (!it) return false;
    it.status = p_status;
    it.checked_by = p_by || null;
    return true;
  },
  log_lead(db, { p_supplier_id, p_channel, p_plan_id }) {
    db.lead_clicks.push({ id: nextId(db.lead_clicks), supplier_id: Number(p_supplier_id), channel: p_channel, plan_id: p_plan_id || null, created_at: new Date().toISOString() });
    return true;
  },
  report_content(db, { p_target_type, p_target_id, p_reason, p_detail }) {
    db.content_reports.push({ id: nextId(db.content_reports), target_type: p_target_type, target_id: String(p_target_id), reason: p_reason, detail: p_detail, status: 'open', created_at: new Date().toISOString() });
    return true;
  },
  admin_overview(db) {
    const since = Date.now() - 30 * 86400000;
    const q = db.ai_queries.filter((x) => new Date(x.created_at) > since);
    const tiers = {};
    q.forEach((x) => (tiers[x.tier] = (tiers[x.tier] || 0) + 1));
    return {
      users: db.profiles.length, plans: db.plans.length, plans_with_date: db.plans.filter((p) => p.event_date || p.event_id).length, events: db.events.length,
      queries_30d: q.length, queries_by_tier: tiers, tokens_30d: db.ai_answers.reduce((s, a) => s + (a.tokens_in || 0) + (a.tokens_out || 0), 0),
      leads_30d: db.lead_clicks.filter((l) => new Date(l.created_at) > since).length, pending_suppliers: db.suppliers.filter((s) => s.status === 'pending').length,
      pending_ai: db.ai_answers.filter((a) => ['pending', 'stale'].includes(a.status)).length, open_reports: db.content_reports.filter((r) => r.status === 'open').length,
    };
  },
  seller_stats(db, { p_supplier_id }) {
    const since = Date.now() - 30 * 86400000;
    const l = db.lead_clicks.filter((x) => x.supplier_id === Number(p_supplier_id) && new Date(x.created_at) > since);
    const by_channel = {};
    const days = {};
    l.forEach((x) => { by_channel[x.channel] = (by_channel[x.channel] || 0) + 1; const d = x.created_at.slice(0, 10); days[d] = (days[d] || 0) + 1; });
    return { leads_30d: l.length, by_channel, by_day: Object.entries(days).sort().map(([day, n]) => ({ day, n })) };
  },
  rebuild_knowledge(db) {
    const fresh = buildChunks({ ...db, articles: db.articles.filter((a) => a.status === 'published'), rituals: db.rituals.filter((r) => r.status === 'published') });
    let changed = 0;
    for (const c of fresh) {
      const old = db.knowledge_chunks.find((x) => x.ckey === c.ckey);
      if (!old) db.knowledge_chunks.push({ ...c, id: nextId(db.knowledge_chunks) });
      else if (old.content !== c.content || old.title !== c.title) {
        Object.assign(old, { content: c.content, title: c.title, norm: c.norm, version: old.version + 1 });
        changed++;
      }
    }
    let stale = 0;
    for (const a of db.ai_answers) {
      if (!['pending', 'approved'].includes(a.status)) continue;
      for (const [ckey, ver] of Object.entries(a.source_versions || {})) {
        const c = db.knowledge_chunks.find((x) => x.ckey === ckey);
        if (!c || c.version !== ver) {
          a.status = 'stale';
          stale++;
          break;
        }
      }
    }
    return { changed, stale };
  },
};

// ---------------- Supabase (PostgREST) ----------------
function qs(q = {}) {
  const p = new URLSearchParams();
  p.set('select', q.select || '*');
  for (const [k, v] of Object.entries(q.eq || {})) p.append(k, `eq.${v}`);
  for (const [k, v] of Object.entries(q.neq || {})) p.append(k, `neq.${v}`);
  for (const [k, arr] of Object.entries(q.in || {})) p.append(k, `in.(${arr.map((x) => `"${x}"`).join(',')})`);
  for (const [k, v] of Object.entries(q.gte || {})) p.append(k, `gte.${v}`);
  for (const [k, v] of Object.entries(q.ilike || {})) p.append(k, `ilike.*${v}*`);
  if (q.order) p.set('order', q.order.startsWith('-') ? `${q.order.slice(1)}.desc` : `${q.order}.asc`);
  if (q.limit) p.set('limit', q.limit);
  return p.toString();
}
async function rest(path, opts = {}) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    ...opts,
    headers: { apikey: KEY, Authorization: `Bearer ${opts.token || KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(opts.headers || {}) },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}
const supa = {
  select: (t, q) => rest(`${t}?${qs(q)}`),
  insert: (t, d) => rest(t, { method: 'POST', body: JSON.stringify(d) }),
  update: (t, q, patch) => rest(`${t}?${qs(q)}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  remove: (t, q) => rest(`${t}?${qs(q)}`, { method: 'DELETE' }),
  upsert: (t, row, key) => rest(`${t}?on_conflict=${key}`, { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=representation,resolution=merge-duplicates' } }),
  rpc: (name, args) => rest(`rpc/${name}`, { method: 'POST', body: JSON.stringify(args || {}) }),
};

const db = DEMO ? demo : supa;
db.DEMO = DEMO;
db.one = async (t, q) => (await db.select(t, { ...q, limit: 1 }))[0] || null;
db.config = { url: URL_, key: KEY };
module.exports = db;
