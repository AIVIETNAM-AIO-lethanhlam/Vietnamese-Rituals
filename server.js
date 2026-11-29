/*
 * Nghi Lễ Việt – máy chủ web (Node 20+, không cần thư viện ngoài)
 * Chạy: node server.js   (mặc định cổng 3000, Render dùng biến PORT)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const db = require('./lib/db');
const ai = require('./lib/ai');
const C = require('./lib/content');
const P = require('./views/public');
const A = require('./views/app');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MIME = { '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8' };

// Giới hạn đơn giản số lượt hỏi AI theo IP (khách chưa đăng nhập) để kiểm soát chi phí
const ASK_LIMIT = Number(process.env.ASK_LIMIT_PER_DAY) || 30;
const askCount = new Map();
function allowAsk(ip) {
  const day = new Date().toISOString().slice(0, 10);
  const k = `${day}|${ip}`;
  const n = (askCount.get(k) || 0) + 1;
  askCount.set(k, n);
  if (askCount.size > 50000) askCount.clear();
  return { ok: n <= ASK_LIMIT, left: Math.max(0, ASK_LIMIT - n) };
}

function send(res, status, body, type = 'text/html; charset=utf-8', extra = {}) {
  res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', ...extra });
  res.end(body);
}
const json = (res, status, obj) => send(res, status, JSON.stringify(obj), 'application/json; charset=utf-8', { 'Cache-Control': 'no-store' });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 1e6) req.destroy();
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

function serveStatic(res, pathname) {
  const file = path.normalize(path.join(PUBLIC, pathname));
  if (!file.startsWith(PUBLIC)) return false;
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return false;
  const ext = path.extname(file);
  send(res, 200, fs.readFileSync(file), MIME[ext] || 'application/octet-stream', { 'Cache-Control': ext === '.css' || ext === '.js' ? 'public, max-age=300' : 'public, max-age=86400' });
  return true;
}

// Bảng định tuyến trang
const ROUTES = [
  [/^\/$/, (req, u) => P.home(req, u)],
  [/^\/tim-kiem$/, (req, u) => P.search(req, u)],
  [/^\/nghi-le$/, (req, u) => P.explore(req, u)],
  [/^\/nghi-le\/([\w-]+)$/, (req, u, m) => P.ritualDetail(req, u, m[1])],
  [/^\/van-khan$/, (req, u) => P.prayers(req, u)],
  [/^\/van-khan\/([\w-]+)$/, (req, u, m) => P.prayerDetail(req, u, m[1])],
  [/^\/bai-viet$/, (req, u) => P.articles(req, u)],
  [/^\/bai-viet\/([\w-]+)$/, (req, u, m) => P.articleDetail(req, u, m[1])],
  [/^\/hoi-dap$/, () => A.ask()],
  [/^\/lich$/, () => A.calendar()],
  [/^\/le-vat$/, (req, u) => P.items(req, u)],
  [/^\/le-vat\/([\w-]+)$/, (req, u, m) => P.itemDetail(req, u, m[1])],
  [/^\/nha-cung-cap$/, (req, u) => P.suppliers(req, u)],
  [/^\/nha-cung-cap\/([\w-]+)$/, (req, u, m) => P.supplierDetail(req, u, m[1])],
  [/^\/chia-se\/([\w-]+)$/, () => A.shared()],
  [/^\/dang-nhap$/, () => A.login()],
  [/^\/so-tay$/, () => A.notebook()],
  [/^\/so-tay\/ke-hoach$/, () => A.plans()],
  [/^\/ke-hoach\/([\w-]+)$/, () => A.plan()],
  [/^\/so-tay\/nep-nha$/, () => A.family()],
  [/^\/so-tay\/yeu-thich$/, () => A.favorites()],
  [/^\/tai-khoan$/, () => A.account()],
  [/^\/ban-hang\/dang-ky$/, () => A.sellerSignup()],
  [/^\/ban-hang$/, () => A.seller()],
  [/^\/ban-hang\/gian-hang$/, () => A.sellerShop()],
  [/^\/ban-hang\/san-pham$/, () => A.sellerProducts()],
  [/^\/admin$/, () => A.admin()],
  [/^\/admin\/noi-dung$/, () => A.adminContent()],
  [/^\/admin\/le-vat$/, () => A.adminItems()],
  [/^\/admin\/nha-cung-cap$/, () => A.adminSuppliers()],
  [/^\/admin\/ai$/, () => A.adminAi()],
  [/^\/admin\/nguoi-dung$/, () => A.adminUsers()],
  [/^\/ho-tro$/, () => P.help()],
  [/^\/gioi-thieu$/, () => P.about()],
  [/^\/chinh-sach\/([\w-]+)$/, (req, u, m) => P.policy(req, u, m[1])],
];

// Bảng chỉ cho phép thao tác trong chế độ demo (mô phỏng API Supabase)
const DEMO_TABLES = new Set(['profiles', 'family_profiles', 'family_members', 'events', 'event_overrides', 'plans', 'plan_items', 'share_links', 'favorites', 'suppliers', 'supplier_products', 'ai_answers', 'ai_queries', 'ai_eval_cases', 'content_reports', 'audit_log', 'rituals', 'ritual_variants', 'variant_items', 'offering_items', 'price_reference', 'prayers', 'articles', 'knowledge_chunks', 'lead_clicks', 'reminders']);

async function api(req, res, url) {
  const p = url.pathname;
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (p === '/api/health') return json(res, 200, { ok: true, demo: db.DEMO });
  if (req.method !== 'POST') return json(res, 405, { error: 'Chỉ hỗ trợ POST' });
  const b = await readBody(req).catch(() => null);
  if (!b) return json(res, 400, { error: 'Dữ liệu không hợp lệ' });

  if (p === '/api/ask') {
    const lim = allowAsk(ip);
    if (!lim.ok && !b.loggedIn) return json(res, 429, { error: `Bạn đã hỏi ${ASK_LIMIT} câu hôm nay. Đăng nhập để hỏi tiếp, hoặc quay lại vào ngày mai.` });
    const ctx = {};
    if (b.ritual) ctx.ritual = String(b.ritual).slice(0, 60);
    const r = await ai.ask(b.question, { context: ctx });
    return json(res, 200, { ...r, left: lim.left });
  }
  if (p === '/api/ask/eval') {
    // Chạy bộ câu hỏi kiểm thử, không lưu (dành cho trang quản trị)
    const cases = Array.isArray(b.cases) ? b.cases.slice(0, 50) : [];
    const out = [];
    for (const c of cases) {
      const r = await ai.ask(c.question, { dryRun: true });
      const text = (r.answer.blocks || []).map((x) => x.text || (x.items || []).join(' ')).join(' ').toLowerCase();
      const hits = (c.expected_keywords || []).filter((k) => text.includes(String(k).toLowerCase()));
      out.push({ id: c.id, tier: r.tier, status: r.status, pass: hits.length === (c.expected_keywords || []).length, hits, answer: text.slice(0, 400) });
    }
    return json(res, 200, { results: out });
  }
  if (p === '/api/feedback') {
    await db.rpc('ai_feedback', { p_id: Number(b.id), p_helpful: !!b.helpful }).catch(() => {});
    return json(res, 200, { ok: true });
  }
  if (p === '/api/lead') {
    await db.rpc('log_lead', { p_supplier_id: Number(b.supplier_id), p_channel: String(b.channel), p_plan_id: b.plan_id || null }).catch(() => {});
    return json(res, 200, { ok: true });
  }
  if (p === '/api/report') {
    await db.rpc('report_content', { p_target_type: String(b.type || ''), p_target_id: String(b.id || ''), p_reason: String(b.reason || ''), p_detail: String(b.detail || '') }).catch(() => {});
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
      if (b.name === 'rebuild_knowledge') C.invalidate();
      return json(res, 200, await db.rpc(b.name, b.args || {}));
    }
    if (!DEMO_TABLES.has(table)) return json(res, 400, { error: 'Bảng không hợp lệ' });
    if (['rituals', 'offering_items', 'price_reference', 'prayers', 'articles', 'ritual_variants', 'variant_items'].includes(table) && op !== 'select') C.invalidate();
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
  const pathname = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/';
  try {
    if (pathname.startsWith('/api/')) return await api(req, res, url);
    if (pathname === '/robots.txt') return send(res, 200, 'User-agent: *\nDisallow: /so-tay\nDisallow: /ke-hoach\nDisallow: /admin\nDisallow: /ban-hang\nDisallow: /chia-se\nDisallow: /tai-khoan\n', 'text/plain');
    if (pathname.includes('.') && serveStatic(res, pathname)) return;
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

server.listen(PORT, () => console.log(`Nghi Lễ Việt chạy tại http://localhost:${PORT} ${db.DEMO ? '(CHẾ ĐỘ DEMO – dữ liệu mẫu trong bộ nhớ)' : '(Supabase)'}`));
