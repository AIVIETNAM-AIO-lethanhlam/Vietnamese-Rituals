// Khung trang dùng chung + biểu tượng + thành phần nhỏ (render phía máy chủ)
// Mã phiên bản tài nguyên: băm nội dung CSS/JS lúc khởi động → trình duyệt cache lâu, đổi code là tự tải bản mới
const ASSET_V = (() => {
  const h = require('crypto').createHash('sha1');
  const base = require('path').join(__dirname, '..', 'public');
  for (const f of ['css/app.css', 'css/site.css', 'js/lunar.js', 'js/app.js', 'js/pages.js', 'img/logo.svg']) {
    try { h.update(require('fs').readFileSync(require('path').join(base, f))); } catch (e) { /* bỏ qua file thiếu */ }
  }
  return h.digest('hex').slice(0, 10);
})();
const { esc, vnd } = require('../lib/text');
const db = require('../lib/db');

const ICONS = {
  lotus: '<path d="M12 20c-4 0-8-2-9-6 3 0 6 1 9 4 3-3 6-4 9-4-1 4-5 6-9 6Z"/><path d="M12 18c-2-3-2-7 0-11 2 4 2 8 0 11Z"/><path d="M12 18c-3-2-5-5-5-9 3 1 5 4 5 9Zm0 0c3-2 5-5 5-9-3 1-5 4-5 9Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15 9-2 4-4 2 2-4 4-2Z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2Z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  basket: '<path d="M4 9h16l-1.5 10h-13L4 9Z"/><path d="m8 9 4-5 4 5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  incense: '<path d="M12 3c1 2-1 3 0 5M8 6c1 2-1 3 0 5M16 6c1 2-1 3 0 5"/><path d="M5 15h14l-2 6H7l-2-6Z"/><path d="M12 11v4M8 12v3M16 12v3"/>',
  moon: '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10Z"/>',
  fruit: '<circle cx="8" cy="15" r="4"/><circle cx="16" cy="15" r="4"/><circle cx="12" cy="9" r="4"/><path d="M12 5c0-1 1-2 2-2"/>',
  house: '<path d="M3 12 12 5l9 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
  store: '<path d="M4 9 5 4h14l1 5"/><path d="M4 9a3 3 0 0 0 5 0 3 3 0 0 0 6 0 3 3 0 0 0 5 0"/><path d="M5 11v9h14v-9"/>',
  baby: '<circle cx="12" cy="9" r="5"/><path d="M9 9h.01M15 9h.01M10 11.5c1 1 3 1 4 0"/><path d="M7 21c0-3 2-5 5-5s5 2 5 5"/>',
  lantern: '<path d="M12 2v3"/><path d="M8 5h8l1 3v8l-1 3H8l-1-3V8l1-3Z"/><path d="M7 12h10M12 19v3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  pin: '<path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
  chat: '<path d="M4 5h16v11H8l-4 4V5Z"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 11 7.6-3.8M8.2 13l7.6 3.8"/>',
  print: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
  cart: '<path d="M5 8h14l-1.4 11.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  truck: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  shield: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
  filter: '<path d="M4 5h16l-6 8v6l-4-2v-4L4 5Z"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
};
function icon(name, cls = '') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}
const CATEGORY_ICON = { 'Ngày giỗ': 'incense', 'Mùng Một & Rằm': 'moon', 'Lễ Tết truyền thống': 'lantern', 'Nhập trạch': 'house', 'Khai trương': 'store', 'Gia đình': 'baby' };

// ---------- Thương hiệu ----------
// Logo: /public/img/logo.svg (ô logo trên header, footer), logo-full.svg (logo đầy đủ có chữ – trang đăng nhập),
// logo-mark.svg (chỉ biểu tượng), /public/favicon.svg + favicon.png + apple-touch-icon.png (biểu tượng tab, màn hình điện thoại).
const BRAND = process.env.BRAND_NAME || 'Nghi Lễ Việt';
const LOGO = `<img class="brand-logo" src="/img/logo.svg?v=${ASSET_V}" alt="" width="44" height="44">`;

// Ảnh minh họa theo nhóm nghi lễ / bài viết (thay file trong /public/img để cập nhật)
const RITUAL_IMG = { 'Ngày giỗ': 'dip-ngay-gio', 'Mùng Một & Rằm': 'dip-mung-mot-ram', 'Lễ Tết truyền thống': 'dip-le-tet', 'Nhập trạch': 'dip-nhap-trach', 'Khai trương': 'dip-khai-truong', 'Gia đình': 'dip-tho-cung' };
const ritualImg = (r) => `/img/${RITUAL_IMG[r.category] || 'nl-ban-tho'}.jpg`;
const ARTICLE_IMG = ['bv-hoa-sen', 'bv-mai-dinh', 'bv-ban-tho', 'nl-ban-tho'];
// Ảnh bìa: dùng ảnh admin tải lên nếu có, không thì ảnh mặc định theo bài
const articleImg = (a, i = 0) => (a.cover_url ? esc(a.cover_url) : `/img/${ARTICLE_IMG[(a.id || i) % ARTICLE_IMG.length]}.jpg`);

const NAV = [
  ['/', 'Trang chủ'],
  ['/nghi-le', 'Khám phá nghi lễ'],
  ['/lich', 'Lịch nghi lễ'],
  ['/ke-hoach', 'Kế hoạch của tôi'],
  ['/marketplace', 'Marketplace'],
  ['/cua-toi', 'Của tôi'],
];
const TABBAR = [['/', 'Trang chủ', 'home'], ['/nghi-le', 'Khám phá', 'compass'], ['/lich', 'Lịch', 'calendar'], ['/marketplace', 'Mua sắm', 'store'], ['/cua-toi', 'Của tôi', 'user']];
const SECTION_OF = [
  [/^\/(nghi-le|van-khan|bai-viet|tim-kiem|ca-nhan-hoa)/, '/nghi-le'],
  [/^\/lich/, '/lich'],
  [/^\/ke-hoach|^\/chia-se/, '/ke-hoach'],
  [/^\/(marketplace|san-pham|nha-cung-cap|gio-hang|don-hang)/, '/marketplace'],
  [/^\/(cua-toi|tai-khoan)/, '/cua-toi'],
];
function isActive(href, path) {
  if (href === '/') return path === '/';
  const sec = SECTION_OF.find(([re]) => re.test(path));
  return sec ? sec[1] === href : path.startsWith(href);
}

function layout(opts) {
  const { title, desc = 'Hướng dẫn nghi lễ, lịch âm – dương, kế hoạch chuẩn bị lễ vật theo vùng miền và ngân sách, cùng Marketplace lễ vật từ nhà cung cấp đã xác minh.', path = '/', body, noindex, page = '', data } = opts;
  const cfg = { supabaseUrl: db.config.url, anonKey: db.config.key, demo: db.DEMO, brand: BRAND };
  const nav = NAV.map(([h, t]) => `<a href="${h}"${isActive(h, path) ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const tab = TABBAR.map(([h, t, i]) => `<a href="${h}"${isActive(h, path) ? ' aria-current="page"' : ''}>${icon(i)}<span>${t}</span></a>`).join('');
  const year = new Date().getFullYear();
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title ? `${title} – ${BRAND}` : `${BRAND} – giữ nếp nhà, trọn lễ nghi`)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta name="theme-color" content="#6f3118">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.png" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">${db.DEMO ? '' : `<link rel="preconnect" href="${process.env.SUPABASE_URL}" crossorigin><link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>`}<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600&family=Lora:wght@500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/app.css?v=${ASSET_V}">
<link rel="stylesheet" href="/css/site.css?v=${ASSET_V}">
</head>
<body data-page="${esc(page)}">
<a class="skip" href="#main">Bỏ qua tới nội dung</a>
${db.DEMO ? '<div class="demo-bar">Bản chạy thử với dữ liệu mẫu – bạn đang đăng nhập bằng tài khoản demo có quyền quản trị. <a href="/admin">Xem trang quản trị</a></div>' : ''}
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="/">${LOGO}<span>${esc(BRAND)}</span></a>
    <nav class="nav" aria-label="Điều hướng chính">${nav}</nav>
    <div class="head-actions">
      <div class="notif" data-notif><button type="button" class="icon-btn" aria-label="Thông báo" aria-haspopup="true" aria-expanded="false">${icon('bell')}</button><div class="notif-panel" hidden></div></div>
      <a class="icon-btn" href="/gio-hang" aria-label="Giỏ hàng" data-cart-count>${icon('cart')}</a>
      <span data-account><a class="avatar-btn" href="/dang-nhap" aria-label="Đăng nhập">${icon('user')}</a></span>
    </div>
  </div>
</header>
<main id="main">${body}</main>
${/^\/(hoi-dap|dang-nhap|dang-ky|admin|ban-hang)/.test(path) ? '' : `<a class="ask-fab" href="/hoi-dap" data-ask-link>${icon('chat')}<span>Hỏi trợ lý</span></a>`}
<footer class="site-footer">
  <div class="wrap">
    <div class="cols">
      <div><h4>Thông tin thương hiệu</h4><ul><li><a href="/gioi-thieu">Giới thiệu ${esc(BRAND)}</a></li><li><a href="/bai-viet">Câu chuyện văn hóa</a></li></ul></div>
      <div><h4>Chính sách</h4><ul><li><a href="/chinh-sach/dieu-khoan">Điều khoản sử dụng</a></li><li><a href="/chinh-sach/quyen-rieng-tu">Quyền riêng tư</a></li><li><a href="/chinh-sach/dat-hang">Đặt hàng & giao nhận</a></li></ul></div>
      <div><h4>Hỗ trợ khách hàng</h4><ul><li><a href="/ho-tro">Trung tâm hỗ trợ</a></li><li><a href="/cua-toi#don-hang">Theo dõi đơn hàng</a></li></ul></div>
      <div><h4>Đăng ký nhà cung cấp</h4><ul><li><a href="/hop-tac">Hợp tác cùng ${esc(BRAND)}</a></li><li><a href="/ban-hang">Trung tâm người bán</a></li></ul></div>
      <div><h4>Thông tin liên hệ</h4><ul><li><a href="mailto:hotro@nghileviet.vn">hotro@nghileviet.vn</a></li><li>Hằng ngày 8:00 – 20:00</li></ul></div>
    </div>
    <p class="copyright">© ${year} ${esc(BRAND)}. Nội dung nghi lễ mang tính tham khảo.</p>
  </div>
</footer>
<nav class="tabbar" aria-label="Điều hướng nhanh">${tab}</nav>
<script>window.APP_CONFIG=${JSON.stringify(cfg)};</script>
${data !== undefined ? `<script type="application/json" id="page-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>` : ''}
${db.DEMO ? '' : '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>'}
<script src="/js/lunar.js?v=${ASSET_V}"></script>
<script src="/js/app.js?v=${ASSET_V}"></script>
<script src="/js/pages.js?v=${ASSET_V}"></script>
</body>
</html>`;
}

// ---------- Thành phần dùng chung ----------
function crumbs(items) {
  return `<nav class="crumbs" aria-label="Đường dẫn">${items.map(([h, t], i) => (i < items.length - 1 ? `<a href="${h}">${esc(t)}</a><span class="sep" aria-hidden="true">/</span>` : `<span aria-current="page">${esc(t)}</span>`)).join('')}</nav>`;
}
/** Dải tiêu đề màu đồng ở đầu mỗi trang (theo Figma) */
function pageHero({ crumbs: cr, title, lede, actions = '', extra = '', compact = false }) {
  return `<section class="page-hero${compact ? ' compact' : ''}"><div class="wrap">
    ${cr ? crumbs(cr) : ''}
    <h1>${esc(title)}</h1>
    ${lede ? `<p class="lede">${lede}</p>` : ''}
    ${actions ? `<div class="hero-actions">${actions}</div>` : ''}
    ${extra}
  </div></section>`;
}
function sectionHead(eyebrow, title, link) {
  return `<div class="section-head"><div>${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}<h2>${esc(title)}</h2></div>${link ? `<a class="more" href="${link[0]}">${esc(link[1])} <span aria-hidden="true">→</span></a>` : ''}</div>`;
}
function productCard(p, supplier, opts = {}) {
  const img = (p.images && p.images[0]) || '/img/sp-trai-cay.jpg';
  const price = p.options && p.options.length > 1 ? `Từ ${vnd(Math.min(...p.options.map((o) => o.price)))}` : vnd(p.price_low);
  return `<article class="p-card">
    <a class="p-img" href="/san-pham/${esc(p.slug)}"><img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy"></a>
    <div class="p-body">
      <h3><a href="/san-pham/${esc(p.slug)}">${esc(p.name)}</a></h3>
      <p class="p-price">${price}<span>/${esc(p.unit || '')}</span></p>
      ${supplier ? `<p class="p-meta">${esc(supplier.name)} · ${esc(supplier.province || '')}</p>` : ''}
      ${opts.note ? `<p class="p-note">${opts.note}</p>` : `<p class="p-note">Giá tham khảo · cập nhật ${dateVN(p.updated_at)}</p>`}
    </div>
  </article>`;
}
function supplierCard(s) {
  const initials = String(s.name || '?').replace(/\(.*\)/, '').trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase();
  return `<a class="s-card" href="/nha-cung-cap/${esc(s.slug)}">
    <span class="s-logo">${s.logo_url ? `<img src="${esc(s.logo_url)}" alt="">` : esc(initials)}</span>
    <span class="s-body"><strong>${esc(s.name)}</strong><span>${esc(s.province || '')} · ${esc((s.product_groups || []).slice(0, 2).join(', ') || s.type || '')}</span>
    <span class="s-status${s.verified ? ' ok' : ''}">${s.verified ? 'Đã xác minh' : 'Chưa xác minh'}</span></span>
  </a>`;
}
function needTag(n) {
  const t = { 'bat-buoc': 'Bắt buộc', 'nen-co': 'Nên có', 'tuy-chon': 'Tùy chọn' }[n] || n;
  return `<span class="need ${n}">${t}</span>`;
}
function dateVN(d) {
  if (!d) return '';
  const x = new Date(d);
  return x.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
const WEEKDAY = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const LUNAR_MONTH = ['Giêng', 'Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười', 'Mười một', 'Chạp'];
function reportButton(type, id) {
  return `<button class="linkish small" data-report="${esc(type)}" data-report-id="${esc(id)}">Báo thông tin chưa đúng</button>`;
}
/** 'Miền Nam' -> 'miền Nam' khi đứng giữa câu */
const regionInline = (name) => String(name || '').replace(/^Miền/, 'miền');

module.exports = { BRAND, LOGO, layout, icon, crumbs, pageHero, sectionHead, productCard, supplierCard, needTag, dateVN, WEEKDAY, LUNAR_MONTH, CATEGORY_ICON, reportButton, regionInline, ritualImg, articleImg, esc, vnd };
