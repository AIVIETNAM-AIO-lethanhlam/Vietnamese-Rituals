/*
 * Lớp truy cập dữ liệu.
 * - Có SUPABASE_URL + SUPABASE_ANON_KEY: gọi PostgREST của Supabase (RLS áp dụng như khách vãng lai).
 * - Không có: CHẾ ĐỘ DEMO – dữ liệu mẫu nằm trong bộ nhớ, mọi chức năng vẫn bấm thử được.
 */
const crypto = require('crypto');
const { build } = require('../data/build');
const seed = require('../data/seed');
const { normalize } = require('./text');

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
  mem.favorites = [{ id: crypto.randomUUID(), user_id: u.id, kind: 'supplier', ref_id: '2', created_at: now }, { id: crypto.randomUUID(), user_id: u.id, kind: 'product', ref_id: '1', created_at: now }, { id: crypto.randomUUID(), user_id: u.id, kind: 'product', ref_id: '4', created_at: now }, { id: crypto.randomUUID(), user_id: u.id, kind: 'product', ref_id: '7', created_at: now }, { id: crypto.randomUUID(), user_id: u.id, kind: 'ritual', ref_id: 'cung-gio', created_at: now }, { id: crypto.randomUUID(), user_id: u.id, kind: 'ritual', ref_id: 'vu-lan', created_at: now }]
  mem.content_reports = [{ id: 1, target_type: 'ritual', target_id: 'cung-gio', reason: 'Thông tin chưa đúng', detail: 'Nhà tôi ở Huế không cúng vàng mã ngày giỗ, nên ghi là tùy nhà.', user_id: null, status: 'open', created_at: now }];
  mem.audit_log = [];
  mem.role_invites = [];
  // Tài khoản demo là quản trị viên và cũng là chủ tài khoản của NCC số 2 (để xem trang Người bán)
  mem.suppliers.find((x) => x.id === 2).owner_id = u.id;
  mem.partner_requests = [
    { id: 1, business_name: 'Tiệm hoa Cát Tường (mẫu)', contact_name: 'Chị Tường', email: 'cattuong@example.com', phone: '0900000021', province: 'TP. Hồ Chí Minh', branches: '15 đường Mẫu, Quận 7', categories: ['Hoa tươi'], message: 'Muốn hợp tác cung cấp hoa cúng Rằm, mùng Một.', status: 'moi', supplier_id: null, created_at: now },
    { id: 2, business_name: 'Bánh chưng Tranh Khúc (mẫu)', contact_name: 'Anh Khúc', email: 'tranhkhuc@example.com', phone: '0900000022', province: 'Hà Nội', branches: 'Thôn Mẫu, Thanh Trì', categories: ['Thực phẩm'], message: '', status: 'da_lien_he', supplier_id: null, created_at: now },
  ];
  // Thông tin riêng & tài khoản nhận tiền của nhà cung cấp (mẫu)
  const BANKS = ['Vietcombank', 'Techcombank', 'MB Bank', 'ACB', 'VietinBank', 'BIDV', 'Sacombank', 'TPBank'];
  mem.supplier_private = mem.suppliers.map((s, k) => ({ supplier_id: s.id, owner_name: s.contact_name || null, owner_email: s.email || null, phones: k % 2 ? [] : ['09000001' + String(10 + k)], bank_name: k < 5 ? BANKS[k] : null, bank_account: k < 5 ? '00710' + String(1000000 + s.id * 13579).slice(0, 7) : null, bank_holder: k < 5 ? (s.contact_name ? 'NGUYEN VAN ' + String.fromCharCode(65 + k) : 'CUA HANG MAU') : null, bank_qr: null, commission_rate: 10, updated_at: now }));
  mem.supplier_settlements = [];
  mem.app_settings = [{ key: 'payment', value: { bank_name: 'Vietcombank', bank_account: '1029384756', bank_holder: 'CONG TY NGHI LE VIET (MAU)', bank_qr: null }, updated_at: now }];
  // Đơn hàng mẫu
  mem.orders = [];
  mem.order_items = [];
  mem.order_events = [];
  const P = Object.fromEntries(mem.supplier_products.map((p) => [p.slug, p]));
  const mk = (code, sup, status, days, lines, extra = {}) => {
    const id = crypto.randomUUID();
    const at = new Date(Date.now() - days * 86400000).toISOString();
    let total = 0;
    lines.forEach(([slug, qty, optIdx]) => {
      const p = P[slug];
      const o = p.options[optIdx || 0];
      total += o.price * qty;
      mem.order_items.push({ id: mem.order_items.length + 1, order_id: id, product_id: p.id, name: p.name, option_name: o.name, unit: p.unit, unit_price: o.price, qty, image_url: p.images[0] });
    });
    mem.orders.push({ id, code, user_id: u.id, supplier_id: sup, status, payment_status: extra.pay || 'cod', paid_at: extra.pay === 'da_thanh_toan' ? at : null, customer_name: 'Nguyễn Văn Demo', phone: '0901234567', address: '12 đường Mẫu, Phường 7, Quận 3, TP. Hồ Chí Minh', deliver_on: new Date(Date.now() + (3 - days) * 86400000).toISOString().slice(0, 10), deliver_time: '07:00–09:00', note: extra.note || null, subtotal: total, total, notified_at: at, admin_note: null, created_at: at, updated_at: at });
    const flow = ['moi', 'da_xac_nhan', 'dang_giao', 'hoan_thanh'];
    const upto = status === 'da_huy' ? ['moi', 'da_huy'] : flow.slice(0, flow.indexOf(status) + 1);
    upto.forEach((st, k) => mem.order_events.push({ id: mem.order_events.length + 1, order_id: id, status: st, note: k === 0 ? 'Khách đặt hàng' : null, by_user: u.id, created_at: at }));
    if (extra.pay && extra.pay !== 'cod') mem.order_events.push({ id: mem.order_events.length + 1, order_id: id, status: 'pay_' + extra.pay, note: null, by_user: u.id, created_at: at });
  };
  mk('NLV261102-K7Q2M', 2, 'hoan_thanh', 28, [['tron-goi-khai-truong', 1, 0]], { pay: 'da_thanh_toan', note: 'Giao trước 7 giờ sáng giúp em' });
  mk('NLV261114-H3D8P', 1, 'hoan_thanh', 16, [['hoa-sen-hong-10-bong', 1, 1], ['binh-hoa-cung-tong-hong', 1, 0]], { pay: 'da_thanh_toan' });
  mk('NLV261127-B5T9R', 4, 'da_xac_nhan', 3, [['bo-nhang-tram-nen', 2, 1]], { pay: 'da_thanh_toan', note: 'Đã chuyển khoản, nhờ shop gói kỹ' });
  mk('NLV261128-M2X6C', 2, 'dang_giao', 2, [['mam-gio-mien-nam-6-nguoi', 1, 1], ['xoi-gac', 1, 1]], { note: 'Mâm giỗ ông nội, gọi trước khi giao' });
  mk('NLV261129-F8N4W', 2, 'da_xac_nhan', 1, [['mam-chay-ram-4-nguoi', 1, 1]], { pay: 'chuyen_khoan', note: 'Em sẽ chuyển khoản trong hôm nay' });
  mk('NLV261130-J6R1V', 3, 'moi', 0, [['mam-ngu-qua-mien-nam', 1, 1]]);
  mk('NLV261130-P4A7S', 2, 'dang_giao', 0, [['mam-chay-ram-4-nguoi', 2, 0], ['xoi-gac', 1, 0]], { pay: 'da_thanh_toan' });
  mk('NLV261130-T2C5L', 1, 'da_xac_nhan', 0, [['hoa-sen-hong-10-bong', 2, 0]], { pay: 'da_thanh_toan' });
  mk('NLV261130-W9E3D', 4, 'da_xac_nhan', 0, [['bo-nhang-tram-nen', 1, 0], ['den-dau-tho-dong', 1, 0]], { pay: 'da_thanh_toan' });
  // Giỏ hàng mẫu: sản phẩm của nhiều nhà cung cấp
  mem.cart_items = [];
  [['hoa-sen-hong-10-bong', '10 bông', 1], ['binh-hoa-cung-tong-hong', 'Bình lớn (cao 50 cm)', 1], ['mam-gio-mien-nam-6-nguoi', '6 người', 1], ['xoi-gac', 'Đĩa nhỏ', 2], ['tron-goi-day-thang', 'Bé gái', 1], ['mam-ngu-qua-mien-nam', 'Mâm lớn', 1], ['den-dau-tho-dong', 'Cao 20 cm', 2], ['tra-cung-thai-nguyen', 'Hộp 250 g', 1]]
    .forEach(([slug, option, qty], k) => P[slug] && mem.cart_items.push({ id: k + 1, user_id: u.id, product_id: P[slug].id, option, qty, created_at: now, updated_at: now }));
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
const UUID_TABLES = new Set(['events', 'family_members', 'plans', 'plan_items', 'share_links', 'favorites', 'event_overrides', 'reminders', 'orders']);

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
      if (['events', 'plans', 'family_members', 'favorites', 'cart_items'].includes(table) && !row.user_id) row.user_id = seed.DEMO.user.id;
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
const ORDER_STATUS = ['moi', 'da_xac_nhan', 'dang_giao', 'hoan_thanh', 'da_huy'];
const RPC = {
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
  report_content(db, { p_target_type, p_target_id, p_reason, p_detail }) {
    db.content_reports.push({ id: nextId(db.content_reports), target_type: p_target_type, target_id: String(p_target_id), reason: p_reason, detail: p_detail, status: 'open', created_at: new Date().toISOString() });
    return true;
  },
  seller_update_bank(db, { p_supplier_id, p }) {
    const id = Number(p_supplier_id);
    if (String(p?.bank_qr || '').length > 600000) throw new Error('Ảnh QR quá lớn');
    let r = db.supplier_private.find((x) => x.supplier_id === id);
    if (!r) { r = { supplier_id: id, phones: [], commission_rate: 10 }; db.supplier_private.push(r); }
    Object.assign(r, { bank_name: (p.bank_name || '').trim() || null, bank_account: String(p.bank_account || '').replace(/\s/g, '') || null, bank_holder: String(p.bank_holder || '').trim().toUpperCase() || null, bank_qr: p.bank_qr || null, updated_at: new Date().toISOString() });
    return r;
  },
  admin_overview(db) {
    const since = Date.now() - 30 * 86400000;
    const recent = db.orders.filter((o) => new Date(o.created_at) > since);
    return {
      users: db.profiles.length, plans: db.plans.length, events: db.events.length,
      suppliers: db.suppliers.filter((s) => s.status === 'approved').length, products: db.supplier_products.filter((p) => p.status === 'approved').length,
      orders_shipping: db.orders.filter((o) => o.status === 'dang_giao').length,
      orders_done_30d: recent.filter((o) => o.status === 'hoan_thanh').length,
      orders_paid_30d: recent.filter((o) => o.payment_status === 'da_thanh_toan').length,
      revenue_30d: recent.filter((o) => o.status !== 'da_huy' && (o.payment_status === 'da_thanh_toan' || o.status === 'hoan_thanh')).reduce((s, o) => s + o.total, 0),
      partner_new: db.partner_requests.filter((r) => r.status === 'moi').length, open_reports: db.content_reports.filter((r) => r.status === 'open').length,
    };
  },
  seller_overview(db, { p_supplier_id }) {
    const since = Date.now() - 30 * 86400000;
    const mine = db.orders.filter((o) => o.supplier_id === Number(p_supplier_id));
    const by_status = {};
    mine.forEach((o) => (by_status[o.status] = (by_status[o.status] || 0) + 1));
    const recent = mine.filter((o) => new Date(o.created_at) > since);
    const by_payment = {};
    mine.filter((o) => o.status !== 'da_huy').forEach((o) => (by_payment[o.payment_status] = (by_payment[o.payment_status] || 0) + 1));
    return { by_status, by_payment, orders_30d: recent.length, revenue_30d: recent.filter((o) => o.status !== 'da_huy' && (o.payment_status === 'da_thanh_toan' || o.status === 'hoan_thanh')).reduce((s, o) => s + o.total, 0) };
  },
  place_order(db, { p }) {
    const items = Array.isArray(p?.items) ? p.items : [];
    if (!p || String(p.customer_name || '').trim().length < 2) throw new Error('Thiếu họ tên người nhận');
    if (!/^\+?[0-9]{9,14}$/.test(p.phone || '')) throw new Error('Số điện thoại chưa đúng');
    if (String(p.address || '').trim().length < 6) throw new Error('Thiếu địa chỉ giao hàng');
    if (!items.length) throw new Error('Giỏ hàng trống');
    const prods = items.map((it) => ({ it, p: db.supplier_products.find((x) => x.id === Number(it.product_id)) })).filter((x) => x.p);
    const out = [];
    const d0 = new Date();
    const ck = `TT${String(d0.getFullYear()).slice(2)}${String(d0.getMonth() + 1).padStart(2, '0')}${String(d0.getDate()).padStart(2, '0')}-${crypto.randomBytes(3).toString('hex').slice(0, 5).toUpperCase()}`;
    for (const sup of [...new Set(prods.map((x) => x.p.supplier_id))]) {
      const id = crypto.randomUUID();
      const d = new Date();
      const code = `NLV${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${crypto.randomBytes(3).toString('hex').slice(0, 5).toUpperCase()}`;
      let total = 0;
      prods.filter((x) => x.p.supplier_id === sup).forEach(({ it, p: pr }) => {
        const opt = it.option ? pr.options.find((o) => o.name === it.option) : null;
        if (it.option && !opt) throw new Error(`Quy cách "${it.option}" không có`);
        const qty = Math.max(1, Math.min(99, Number(it.qty) || 1));
        const price = opt ? opt.price : pr.price_low;
        total += price * qty;
        db.order_items.push({ id: nextId(db.order_items), order_id: id, product_id: pr.id, name: pr.name, option_name: opt ? opt.name : null, unit: pr.unit, unit_price: price, qty, image_url: pr.images[0] || null });
      });
      const at = new Date().toISOString();
      db.orders.push({ id, code, checkout_code: ck, user_id: seed.DEMO.user.id, supplier_id: sup, status: 'moi', payment_status: p.payment === 'chuyen_khoan' ? 'chuyen_khoan' : 'cod', paid_at: null, customer_name: p.customer_name.trim(), phone: p.phone, address: p.address.trim(), deliver_on: p.deliver_on || null, deliver_time: p.deliver_time || null, note: p.note || null, subtotal: total, total, notified_at: null, admin_note: null, created_at: at, updated_at: at });
      db.order_events.push({ id: nextId(db.order_events), order_id: id, status: 'moi', note: 'Khách đặt hàng', by_user: seed.DEMO.user.id, created_at: at });
      out.push({ id, code, supplier_id: sup, checkout_code: ck });
    }
    if (!out.length) throw new Error('Không tìm thấy sản phẩm trong giỏ');
    return out;
  },
  order_notify_info(db, { p_order_id }) {
    const o = db.orders.find((x) => x.id === p_order_id);
    if (!o) return null;
    const s = db.suppliers.find((x) => x.id === o.supplier_id);
    return { order: o, items: db.order_items.filter((i) => i.order_id === o.id), supplier: { name: s.name, email: s.email, contact_name: s.contact_name } };
  },
  mark_order_notified(db, { p_order_id }) {
    const o = db.orders.find((x) => x.id === p_order_id);
    if (o) o.notified_at = new Date().toISOString();
    return null;
  },
  update_order(db, { p_order_id, p_status, p_payment, p_note }) {
    if (p_status && !ORDER_STATUS.includes(p_status)) throw new Error('Trạng thái giao hàng không hợp lệ');
    if (p_payment && !['cod', 'chuyen_khoan', 'da_thanh_toan'].includes(p_payment)) throw new Error('Trạng thái thanh toán không hợp lệ');
    const o = db.orders.find((x) => x.id === p_order_id);
    if (!o) throw new Error('Không tìm thấy đơn');
    const at = new Date().toISOString();
    if (p_status && p_status !== o.status) {
      o.status = p_status;
      db.order_events.push({ id: nextId(db.order_events), order_id: o.id, status: p_status, note: p_note || null, by_user: seed.DEMO.user.id, created_at: at });
    }
    if (p_payment && p_payment !== o.payment_status) {
      o.payment_status = p_payment;
      o.paid_at = p_payment === 'da_thanh_toan' ? at : null;
      db.order_events.push({ id: nextId(db.order_events), order_id: o.id, status: 'pay_' + p_payment, note: p_status ? null : p_note || null, by_user: seed.DEMO.user.id, created_at: at });
    }
    o.updated_at = at;
    return null;
  },
  admin_set_order_status(db, { p_order_id, p_status, p_note }) {
    return RPC.update_order(db, { p_order_id, p_status, p_note });
  },
  cancel_my_order(db, { p_order_id, p_note }) {
    const o = db.orders.find((x) => x.id === p_order_id && ['moi', 'da_xac_nhan'].includes(x.status) && x.payment_status !== 'da_thanh_toan');
    if (!o) throw new Error('Đơn đã thanh toán hoặc đang giao, vui lòng liên hệ hỗ trợ để hủy');
    return RPC.admin_set_order_status(db, { p_order_id, p_status: 'da_huy', p_note: p_note || 'Khách hủy đơn' });
  },
  submit_partner_request(db, { p }) {
    if (!p || String(p.business_name || '').trim().length < 2) throw new Error('Thiếu tên cửa hàng');
    if (!/^\S+@\S+\.\S+$/.test(p.email || '')) throw new Error('Email chưa đúng');
    if (!/^\+?[0-9]{9,14}$/.test(p.phone || '')) throw new Error('Số điện thoại chưa đúng');
    const id = nextId(db.partner_requests);
    db.partner_requests.push({ id, business_name: p.business_name.trim(), contact_name: p.contact_name || null, email: p.email.trim().toLowerCase(), phone: p.phone, province: p.province || null, branches: p.branches || null, categories: p.categories || [], message: p.message || null, status: 'moi', supplier_id: null, created_at: new Date().toISOString() });
    return id;
  },
  admin_create_account(db, { p_email, p_password, p_full_name, p_role = 'seller', p_supplier_id }) {
    const email = String(p_email || '').trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Email chưa đúng');
    if (String(p_password || '').length < 6) throw new Error('Mật khẩu cần ít nhất 6 ký tự');
    if (db.profiles.some((x) => x.email === email)) throw new Error('Email này đã có tài khoản');
    const id = crypto.randomUUID();
    db.profiles.push({ id, email, display_name: p_full_name || email.split('@')[0], role: p_role, phone: null, region: null, province: null, consent_at: null, created_at: new Date().toISOString() });
    if (p_supplier_id) db.suppliers.find((s) => s.id === Number(p_supplier_id)).owner_id = id;
    return id;
  },
  admin_set_password() { return null; },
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
  rpc: (name, args, token) => rest(`rpc/${name}`, { method: 'POST', body: JSON.stringify(args || {}), token }),
};

const db = DEMO ? demo : supa;
db.DEMO = DEMO;
db.one = async (t, q) => (await db.select(t, { ...q, limit: 1 }))[0] || null;
db.config = { url: URL_, key: KEY };
/** Xác minh phiên đăng nhập (access token của Supabase) → {id, email} hoặc null. Chế độ demo: tài khoản demo. */
db.authUser = async (token) => {
  if (DEMO) return { id: 'demo-user', email: 'demo@nghileviet.vn' };
  if (!token) return null;
  const res = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${token}` } }).catch(() => null);
  if (!res || !res.ok) return null;
  const u = await res.json().catch(() => null);
  return u && u.id ? { id: u.id, email: u.email } : null;
};
module.exports = db;
