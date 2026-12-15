/*
 * Nghi Lễ Việt – máy chủ web (Node 20+, không cần thư viện ngoài)
 * Chạy: node server.js   (mặc định cổng 3000, Render dùng biến PORT)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const db = require('./lib/db');
const M = require('./lib/market');
const mail = require('./lib/mail');
const C = require('./lib/content');
const assistant = require('./lib/assistant');
const P = require('./views/public');
const A = require('./views/app');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8' };

// Nén gzip phản hồi dạng chữ (HTML, CSS, JS, JSON) – giảm 70–80% dung lượng tải về
const COMPRESSIBLE = /^(text\/|application\/(javascript|json|manifest\+json)|image\/svg)/;
function send(res, status, body, type = 'text/html; charset=utf-8', extra = {}) {
  const headers = { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', ...extra };
  if (res.acceptGzip && body && body.length > 1024 && COMPRESSIBLE.test(type)) {
    headers['Content-Encoding'] = 'gzip';
    headers.Vary = 'Accept-Encoding';
    body = zlib.gzipSync(body, { level: 6 });
  }
  res.writeHead(status, headers);
  res.end(body);
}
const json = (res, status, obj) => send(res, status, JSON.stringify(obj), 'application/json; charset=utf-8', { 'Cache-Control': 'no-store' });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 6e6) req.destroy(); // tối đa ~6MB (bài viết có ảnh ở chế độ demo)
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(e);
      }
    });
  });
}

const staticCache = new Map(); // giữ file tĩnh trong bộ nhớ, khỏi đọc đĩa mỗi lần
function serveStatic(res, pathname, versioned) {
  const file = path.normalize(path.join(PUBLIC, pathname));
  if (!file.startsWith(PUBLIC)) return false;
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return false;
  const ext = path.extname(file);
  let buf = staticCache.get(file);
  if (!buf) { buf = fs.readFileSync(file); if (buf.length < 2_000_000) staticCache.set(file, buf); }
  // CSS/JS được gắn ?v=<mã nội dung> nên cache lâu được; đổi file → mã đổi → trình duyệt tải bản mới
  const cc = versioned ? 'public, max-age=31536000, immutable' : ext === '.css' || ext === '.js' ? 'public, max-age=300' : 'public, max-age=604800';
  send(res, 200, buf, MIME[ext] || 'application/octet-stream', { 'Cache-Control': cc });
  return true;
}

// Bảng định tuyến trang
const ROUTES = [
  [/^\/$/, (req, u) => P.home(req, u)],
  [/^\/tim-kiem$/, (req, u) => P.search(req, u)],
  [/^\/ca-nhan-hoa$/, (req, u) => P.personalize(req, u)],
  [/^\/nghi-le$/, (req, u) => P.explore(req, u)],
  [/^\/nghi-le\/([\w-]+)$/, (req, u, m) => P.ritualDetail(req, u, m[1])],
  [/^\/van-khan$/, (req, u) => P.prayers(req, u)],
  [/^\/van-khan\/([\w-]+)$/, (req, u, m) => P.prayerDetail(req, u, m[1])],
  [/^\/bai-viet$/, (req, u) => P.articles(req, u)],
  [/^\/bai-viet\/([\w-]+)$/, (req, u, m) => P.articleDetail(req, u, m[1])],
  [/^\/hoi-dap$/, () => A.ask()],
  [/^\/lich$/, () => A.calendar()],
  [/^\/ke-hoach$/, () => A.plans()],
  [/^\/ke-hoach\/([\w-]+)$/, () => A.plans()],
  [/^\/marketplace$/, (req, u) => P.marketplace(req, u)],
  [/^\/san-pham\/([\w-]+)$/, (req, u, m) => P.productDetail(req, u, m[1])],
  [/^\/nha-cung-cap\/([\w-]+)$/, (req, u, m) => P.supplierDetail(req, u, m[1])],
  [/^\/gio-hang$/, () => A.cart()],
  [/^\/don-hang$/, () => A.orderDone()],
  [/^\/cua-toi$/, () => A.mine()],
  [/^\/chia-se\/([\w-]+)$/, () => A.shared()],
  [/^\/dang-nhap$/, () => A.login()],
  [/^\/dang-ky$/, () => A.signup()],
  [/^\/tai-khoan$/, () => A.account()],
  [/^\/hop-tac$/, () => P.partner()],
  [/^\/ban-hang$/, () => A.seller()],
  [/^\/ban-hang\/cua-hang$/, () => A.sellerShop()],
  [/^\/admin$/, () => A.admin()],
  [/^\/admin\/don-hang$/, () => A.adminOrders()],
  [/^\/admin\/doi-soat$/, () => A.adminSettle()],
  [/^\/admin\/bao-cao$/, () => A.adminReport()],
  [/^\/admin\/thanh-toan$/, () => A.adminPayment()],
  [/^\/admin\/san-pham$/, () => A.adminProducts()],
  [/^\/admin\/nha-cung-cap$/, () => A.adminSuppliers()],
  [/^\/admin\/hop-tac$/, () => A.adminPartners()],
  [/^\/admin\/noi-dung$/, () => A.adminContent()],
  [/^\/admin\/bai-viet$/, () => A.adminArticles()],
  [/^\/admin\/bai-viet\/(moi|\d+)$/, () => A.adminArticleEdit()],
  [/^\/admin\/le-vat$/, () => A.adminItems()],
  [/^\/admin\/nguoi-dung$/, () => A.adminUsers()],
  [/^\/ho-tro$/, (req, u) => P.help(req, u)],
  [/^\/gioi-thieu$/, () => P.about()],
  [/^\/chinh-sach\/([\w-]+)$/, (req, u, m) => P.policy(req, u, m[1])],
];
// Đường dẫn cũ → trang mới (giữ link đã chia sẻ không bị hỏng)
const REDIRECTS = {
  '/so-tay': '/cua-toi', '/so-tay/ke-hoach': '/ke-hoach', '/so-tay/nep-nha': '/cua-toi#nep-nha', '/so-tay/yeu-thich': '/cua-toi#yeu-thich',
  '/le-vat': '/marketplace', '/nha-cung-cap': '/marketplace#nha-cung-cap', '/ban-hang/dang-ky': '/hop-tac', '/ban-hang/gian-hang': '/ban-hang/cua-hang', '/ban-hang/san-pham': '/ban-hang', '/admin/ai': '/admin',
};

// Bảng chỉ cho phép thao tác trong chế độ demo (mô phỏng API Supabase)
const DEMO_TABLES = new Set(['profiles', 'family_profiles', 'family_members', 'events', 'event_overrides', 'plans', 'plan_items', 'share_links', 'favorites', 'suppliers', 'supplier_products', 'orders', 'order_items', 'order_events', 'partner_requests', 'content_reports', 'audit_log', 'rituals', 'ritual_variants', 'variant_items', 'offering_items', 'price_reference', 'prayers', 'articles', 'reminders', 'cart_items', 'supplier_private', 'supplier_settlements', 'app_settings']);

// Giới hạn số câu hỏi trợ lý mỗi ngày (giữ trong bộ nhớ, đủ cho bản demo; khởi động lại thì đếm lại)
const CHAT_DAILY_LIMIT = Number(process.env.CHAT_DAILY_LIMIT) || 40;
const chatCount = new Map();
function chatQuota(key, factor = 1) {
  const day = new Date().toISOString().slice(0, 10);
  const c = chatCount.get(key);
  const n = c && c.day === day ? c.n + 1 : 1;
  if (n > CHAT_DAILY_LIMIT * factor) return false;
  chatCount.set(key, { day, n });
  if (chatCount.size > 5000) for (const [k, v] of chatCount) if (v.day !== day) chatCount.delete(k);
  return true;
}

async function api(req, res, url) {
  const p = url.pathname;
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (p === '/api/health') return json(res, 200, { ok: true, demo: db.DEMO });
  if (req.method !== 'POST') return json(res, 405, { error: 'Chỉ hỗ trợ POST' });
  const b = await readBody(req).catch(() => null);
  if (!b) return json(res, 400, { error: 'Dữ liệu không hợp lệ' });

  if (p === '/api/orders/notify') {
    // Gửi email báo đơn cho nhà cung cấp. Dữ liệu đơn đọc bằng phiên đăng nhập của người đặt (RLS),
    // nên chỉ người đặt hoặc quản trị viên kích hoạt được, và mỗi đơn chỉ gửi một lần.
    const ids = (Array.isArray(b.order_ids) ? b.order_ids : []).slice(0, 10).map(String);
    const token = typeof b.token === 'string' ? b.token : undefined;
    const base = process.env.PUBLIC_URL || `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers.host}`;
    const out = [];
    for (const id of ids) {
      try {
        const info = await db.rpc('order_notify_info', { p_order_id: id }, token);
        if (!info || !info.order) { out.push({ id, sent: false, reason: 'Không có quyền' }); continue; }
        if (info.order.notified_at && !b.resend) { out.push({ id, sent: false, reason: 'Đã gửi trước đó' }); continue; }
        const r = await mail.sendOrderEmail(info, base);
        if (r.sent || db.DEMO) await db.rpc('mark_order_notified', { p_order_id: id }, token).catch(() => null);
        out.push({ id, ...r });
      } catch (e) {
        out.push({ id, sent: false, reason: 'Lỗi gửi email' });
        console.error('[email]', e.message);
      }
    }
    return json(res, 200, { results: out, email_enabled: mail.enabled() });
  }
  if (p === '/api/orders/preview-email' && db.DEMO) {
    const info = await db.rpc('order_notify_info', { p_order_id: String(b.id) });
    if (!info) return json(res, 404, { error: 'Không thấy đơn' });
    return send(res, 200, mail.orderEmailHtml(info, `http://${req.headers.host}`));
  }
  if (p === '/api/chat') {
    // Trợ lý lên kế hoạch: chỉ cho người đã đăng nhập, mỗi tài khoản tối đa CHAT_DAILY_LIMIT câu/ngày
    const user = await db.authUser(typeof b.token === 'string' ? b.token : null);
    if (!user) return json(res, 401, { error: 'Vui lòng đăng nhập để dùng trợ lý.' });
    if (!chatQuota(user.id) || !chatQuota('ip:' + ip, 3)) return json(res, 429, { error: 'Bạn đã hỏi nhiều câu trong hôm nay. Vui lòng quay lại vào ngày mai nhé.' });
    try {
      return json(res, 200, await assistant.chat(b.messages));
    } catch (e) {
      console.error('[trợ lý]', e.message);
      return json(res, 400, { error: e.message === 'Thiếu câu hỏi' ? 'Bạn hãy nhập câu hỏi.' : 'Trợ lý đang bận, bạn thử lại sau ít phút nhé.' });
    }
  }
  if (p === '/api/report') {
    await db.rpc('report_content', { p_target_type: String(b.type || ''), p_target_id: String(b.id || ''), p_reason: String(b.reason || ''), p_detail: String(b.detail || '') }).catch(() => {});
    return json(res, 200, { ok: true });
  }
  if (p === '/api/article/preview') {
    // Xem trước bài viết đúng như khi đăng (đã lọc HTML an toàn)
    return json(res, 200, { html: require('./lib/html').articleHtml(String(b.body || '')) });
  }
  if (p === '/api/cache/refresh') {
    // Trang quản trị gọi sau khi sửa sản phẩm / nội dung để trang công khai cập nhật ngay
    M.invalidate();
    C.invalidate();
    return json(res, 200, { ok: true });
  }
  if (p === '/api/shared') {
    // Checklist chia sẻ qua link – đi qua hàm RPC an toàn, không cần đăng nhập
    if (b.action === 'get') return json(res, 200, await db.rpc('get_shared_plan', { p_token: String(b.token) }));
    if (b.action === 'set') return json(res, 200, await db.rpc('set_shared_item_status', { p_token: String(b.token), p_item_id: b.item_id, p_status: b.status, p_by: b.by || null }));
  }
  if (p === '/api/plan/preview') {
    const plan = await C.buildPlan(b);
    return json(res, 200, plan ? { alloc: plan.alloc, variant_id: plan.variant.id, region: plan.region } : null);
  }
  // ---- Chế độ demo: mô phỏng truy vấn Supabase cho trang phía trình duyệt ----
  if (p === '/api/demo') {
    if (!db.DEMO) return json(res, 404, { error: 'Không có ở chế độ thật' });
    const { op, table } = b;
    if (op === 'me') return json(res, 200, (await db.select('profiles', {}))[0]);
    if (op === 'rpc') {
      try {
        return json(res, 200, await db.rpc(b.name, b.args || {}));
      } catch (e) {
        return json(res, 400, { error: e.message });
      }
    }
    if (!DEMO_TABLES.has(table)) return json(res, 400, { error: 'Bảng không hợp lệ' });
    if (['rituals', 'offering_items', 'price_reference', 'prayers', 'articles', 'ritual_variants', 'variant_items'].includes(table) && op !== 'select') C.invalidate();
    if (['supplier_products', 'suppliers'].includes(table) && op !== 'select') M.invalidate();
    if (op === 'select') return json(res, 200, await db.select(table, b.q || {}));
    if (op === 'insert') return json(res, 200, await db.insert(table, b.row));
    if (op === 'update') return json(res, 200, await db.update(table, b.q || {}, b.patch || {}));
    if (op === 'delete') return json(res, 200, await db.remove(table, b.q || {}));
    return json(res, 400, { error: 'Thao tác không hợp lệ' });
  }
  return json(res, 404, { error: 'Không tìm thấy API' });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  res.acceptGzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  const pathname = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/';
  try {
    if (pathname.startsWith('/api/')) return await api(req, res, url);
    if (REDIRECTS[pathname]) return send(res, 301, '', 'text/plain', { Location: REDIRECTS[pathname] });
    if (pathname === '/robots.txt') return send(res, 200, 'User-agent: *\nDisallow: /ke-hoach\nDisallow: /cua-toi\nDisallow: /gio-hang\nDisallow: /don-hang\nDisallow: /admin\nDisallow: /ban-hang\nDisallow: /chia-se\nDisallow: /tai-khoan\n', 'text/plain');
    if (pathname.includes('.') && serveStatic(res, pathname, url.searchParams.has('v'))) return;
    for (const [re, handler] of ROUTES) {
      const m = pathname.match(re);
      if (m) {
        const html = await handler(req, url, m);
        if (html) return send(res, 200, html, 'text/html; charset=utf-8', { 'Cache-Control': 'no-cache' });
        break;
      }
    }
    send(res, 404, P.notFound(404));
  } catch (e) {
    console.error('[lỗi]', req.method, req.url, e);
    if (pathname.startsWith('/api/')) return json(res, 500, { error: 'Lỗi máy chủ, vui lòng thử lại.' });
    send(res, 500, P.notFound(500));
  }
});

server.listen(PORT, () => {
  // Nạp sẵn dữ liệu công khai vào bộ nhớ đệm để lượt truy cập đầu không phải chờ
  Promise.all([C.catalog(), M.load()]).catch((e) => console.error('[warmup]', e.message));
  console.log(`Nghi Lễ Việt chạy tại http://localhost:${PORT} ${db.DEMO ? '(CHẾ ĐỘ DEMO – dữ liệu mẫu trong bộ nhớ)' : '(Supabase)'}`);
});
