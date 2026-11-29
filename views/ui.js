// Khung trang dùng chung + biểu tượng + thành phần nhỏ (render phía máy chủ)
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
};
function icon(name, cls = '') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}
const CATEGORY_ICON = { 'Ngày giỗ': 'incense', 'Mùng Một & Rằm': 'moon', 'Lễ Tết truyền thống': 'lantern', 'Nhập trạch': 'house', 'Khai trương': 'store', 'Gia đình': 'baby' };

const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#a54b18"/><path d="M16 25c-4.5 0-8-2-9-5.5 3.2 0 6.2 1.2 9 4 2.8-2.8 5.8-4 9-4-1 3.5-4.5 5.5-9 5.5Z" fill="#fdf9ed"/><path d="M16 23c-2.2-3.2-2.2-7.6 0-11.8 2.2 4.2 2.2 8.6 0 11.8Z" fill="#f3d994"/></svg>`;

const NAV = [
  ['/', 'Trang chủ', 'home'],
  ['/nghi-le', 'Khám phá', 'compass'],
  ['/lich', 'Lịch nghi lễ', 'calendar'],
  ['/so-tay/ke-hoach', 'Kế hoạch', 'list'],
  ['/nha-cung-cap', 'Lễ vật &amp; nơi bán', 'basket'],
  ['/so-tay', 'Sổ tay', 'book'],
];
const TABBAR = [
  ['/', 'Trang chủ', 'home'],
  ['/nghi-le', 'Khám phá', 'compass'],
  ['/lich', 'Lịch', 'calendar'],
  ['/so-tay/ke-hoach', 'Kế hoạch', 'list'],
  ['/so-tay', 'Sổ tay', 'book'],
];

function isActive(href, path) {
  if (href === '/') return path === '/';
  if (href === '/so-tay') return path === '/so-tay' || (path.startsWith('/so-tay/') && !path.startsWith('/so-tay/ke-hoach'));
  return path === href || path.startsWith(href + '/') || (href === '/so-tay/ke-hoach' && path.startsWith('/ke-hoach'));
}

/**
 * opts: { title, desc, path, body, noindex, page (data-page cho JS phía trình duyệt), data (JSON nhúng), full (bỏ .wrap) }
 */
function layout(opts) {
  const { title, desc = 'Hướng dẫn nghi lễ, lịch âm – dương và lập kế hoạch chuẩn bị lễ vật theo vùng miền, ngân sách và nếp nhà.', path = '/', body, noindex, page = '', data } = opts;
  const cfg = { supabaseUrl: db.config.url, anonKey: db.config.key, demo: db.DEMO };
  const nav = NAV.filter(([h]) => h !== '/').map(([h, t]) => `<a href="${h}"${isActive(h, path) ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const tab = TABBAR.map(([h, t, i]) => `<a href="${h}"${isActive(h, path) ? ' aria-current="page"' : ''}>${icon(i)}<span>${t}</span></a>`).join('');
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title ? `${title} – Nghi Lễ Việt` : 'Nghi Lễ Việt – chuẩn bị nghi lễ theo nếp nhà')}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta name="theme-color" content="#a54b18">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600&family=Lora:wght@500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/app.css">
</head>
<body data-page="${esc(page)}">
<a class="skip" href="#main">Bỏ qua tới nội dung</a>
${db.DEMO ? '<div class="demo-bar">Bản chạy thử với dữ liệu mẫu – bạn đang đăng nhập bằng tài khoản demo có quyền quản trị. <a href="/admin">Xem trang quản trị</a></div>' : ''}
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="/">${LOGO}<span>Nghi Lễ Việt</span></a>
    <nav class="nav" aria-label="Điều hướng chính">${nav}</nav>
    <div class="head-actions">
      ${path === '/' ? '' : `<a class="icon-btn head-search" href="/tim-kiem" aria-label="Tìm kiếm">${icon('search')}</a>`}
      <a class="icon-btn" href="/so-tay/ke-hoach" aria-label="Danh sách cần mua" data-need-count>${icon('basket')}</a>
      <div class="notif" data-notif><button type="button" class="icon-btn" aria-label="Thông báo" aria-haspopup="true" aria-expanded="false">${icon('bell')}</button><div class="notif-panel" hidden></div></div>
      <span data-account><a class="btn small ghost" href="/dang-nhap">Đăng nhập</a></span>
    </div>
  </div>
</header>
<main id="main">${body}</main>
<footer class="site-footer">
  <div class="wrap">
    <div class="cols">
      <div>
        <a class="brand" href="/">${LOGO}<span>Nghi Lễ Việt</span></a>
        <p style="margin-top:12px;max-width:36ch">Hướng dẫn nghi lễ có nguồn, lịch âm – dương và kế hoạch chuẩn bị vừa túi tiền cho từng gia đình.</p>
      </div>
      <div><h4>Khám phá</h4><ul><li><a href="/nghi-le">Nghi lễ</a></li><li><a href="/van-khan">Văn khấn</a></li><li><a href="/bai-viet">Bài viết</a></li><li><a href="/hoi-dap">Hỏi trợ lý</a></li></ul></div>
      <div><h4>Chuẩn bị</h4><ul><li><a href="/lich">Lịch nghi lễ</a></li><li><a href="/le-vat">Lễ vật</a></li><li><a href="/nha-cung-cap">Nơi bán</a></li><li><a href="/ban-hang/dang-ky">Đăng ký bán hàng</a></li></ul></div>
      <div><h4>Hỗ trợ</h4><ul><li><a href="/ho-tro">Câu hỏi thường gặp</a></li><li><a href="/gioi-thieu">Giới thiệu</a></li><li><a href="/chinh-sach/quyen-rieng-tu">Quyền riêng tư</a></li><li><a href="/chinh-sach/dieu-khoan">Điều khoản</a></li></ul></div>
    </div>
  </div>
</footer>
<nav class="tabbar" aria-label="Điều hướng nhanh">${tab}</nav>
<script>window.APP_CONFIG=${JSON.stringify(cfg)};</script>
${data !== undefined ? `<script type="application/json" id="page-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>` : ''}
${db.DEMO ? '' : '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>'}
<script src="/js/lunar.js"></script>
<script src="/js/app.js"></script>
<script src="/js/pages.js"></script>
</body>
</html>`;
}

/* Ảnh minh họa mặc định cho sản phẩm (khi cửa hàng chưa tải ảnh thật) – vẽ bằng SVG theo nhóm lễ vật */
const THUMBS = {
  'Hương đèn': '<rect x="14" y="40" width="36" height="14" rx="4" fill="#a54b18"/><rect x="12" y="38" width="40" height="5" rx="2" fill="#823919"/><path d="M24 38V14M32 38V10M40 38V14" stroke="#3f1809" stroke-width="2.4" stroke-linecap="round"/><circle cx="24" cy="13" r="2" fill="#e8aa37"/><circle cx="32" cy="9" r="2" fill="#e8aa37"/><circle cx="40" cy="13" r="2" fill="#e8aa37"/>',
  'Hoa': '<path d="M32 54V30" stroke="#5f7a3a" stroke-width="3" stroke-linecap="round"/><path d="M32 44c-6-1-10-5-11-10 6 0 10 4 11 10Z" fill="#7d9a4a"/><g fill="#e8aa37"><ellipse cx="32" cy="16" rx="6" ry="9"/><ellipse cx="32" cy="32" rx="6" ry="9"/><ellipse cx="24" cy="24" rx="9" ry="6"/><ellipse cx="40" cy="24" rx="9" ry="6"/></g><circle cx="32" cy="24" r="5" fill="#a54b18"/>',
  'Trái cây': '<path d="M10 44h44l-4 10H14Z" fill="#a54b18"/><circle cx="22" cy="36" r="9" fill="#e8aa37"/><circle cx="42" cy="36" r="9" fill="#c8632a"/><circle cx="32" cy="26" r="9" fill="#7d9a4a"/><path d="M32 17c0-3 2-5 5-6" stroke="#3f1809" stroke-width="2" stroke-linecap="round" fill="none"/>',
  'Đồ cúng khô': '<path d="M14 30h36l-4 22H18Z" fill="#a54b18"/><ellipse cx="32" cy="30" rx="18" ry="5" fill="#fdf9ed" stroke="#823919" stroke-width="2"/><g fill="#e8aa37"><circle cx="26" cy="28" r="1.6"/><circle cx="32" cy="27" r="1.6"/><circle cx="38" cy="29" r="1.6"/><circle cx="30" cy="31" r="1.4"/></g><rect x="22" y="12" width="20" height="12" rx="3" fill="#e8aa37"/><path d="M26 18h12" stroke="#823919" stroke-width="2"/>',
  'Món mặn': '<ellipse cx="32" cy="46" rx="24" ry="7" fill="#fdf9ed" stroke="#823919" stroke-width="2"/><path d="M16 44c0-12 7-20 16-20s16 8 16 20Z" fill="#c8632a"/><path d="M22 36c3-4 7-6 10-6" stroke="#f3d994" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
  'Món ngọt': '<path d="M12 30h40c0 13-9 22-20 22S12 43 12 30Z" fill="#a54b18"/><ellipse cx="32" cy="30" rx="20" ry="5" fill="#e8aa37"/><circle cx="26" cy="29" r="3" fill="#fdf9ed"/><circle cx="35" cy="30" r="3" fill="#fdf9ed"/><path d="M40 12 34 30" stroke="#3f1809" stroke-width="2.4" stroke-linecap="round"/>',
  'Món chay': '<ellipse cx="32" cy="46" rx="24" ry="7" fill="#fdf9ed" stroke="#823919" stroke-width="2"/><path d="M18 42c0-14 10-24 24-26-1 14-10 24-24 26Z" fill="#7d9a4a"/><path d="M20 40 38 22" stroke="#4d6630" stroke-width="2" stroke-linecap="round"/><rect x="34" y="34" width="12" height="9" rx="2" fill="#f3d994" stroke="#e8aa37"/>',
  'Lễ vật đặc biệt': '<rect x="16" y="16" width="32" height="32" rx="3" fill="#7d9a4a"/><path d="M32 16v32M16 32h32" stroke="#f3d994" stroke-width="3"/><rect x="16" y="16" width="32" height="32" rx="3" fill="none" stroke="#4d6630" stroke-width="2"/>',
  'Mâm cúng trọn gói': '<ellipse cx="32" cy="44" rx="26" ry="10" fill="#a54b18"/><ellipse cx="32" cy="41" rx="26" ry="10" fill="#e8aa37"/><circle cx="20" cy="38" r="6" fill="#fdf9ed" stroke="#823919" stroke-width="1.5"/><circle cx="44" cy="38" r="6" fill="#fdf9ed" stroke="#823919" stroke-width="1.5"/><circle cx="32" cy="45" r="6" fill="#fdf9ed" stroke="#823919" stroke-width="1.5"/><circle cx="20" cy="37" r="3" fill="#c8632a"/><circle cx="44" cy="37" r="3" fill="#7d9a4a"/><circle cx="32" cy="44" r="3" fill="#e8aa37"/><circle cx="32" cy="30" r="6" fill="#c8632a"/>',
  'Khác': '<path d="M12 26h40l-4 26H16Z" fill="#a54b18"/><path d="m20 26 12-14 12 14" stroke="#3f1809" stroke-width="2.4" fill="none" stroke-linejoin="round"/>',
};
function productThumb(p, group) {
  if (p.image_url) return `<img class="thumb" src="${esc(p.image_url)}" alt="" loading="lazy" width="64" height="64">`;
  return `<svg class="thumb" viewBox="0 0 64 64" aria-hidden="true">${THUMBS[group] || THUMBS['Khác']}</svg>`;
}

function crumbs(items) {
  return `<nav class="crumbs" aria-label="Đường dẫn">${items.map(([h, t], i) => (i < items.length - 1 ? `<a href="${h}">${esc(t)}</a><span class="sep" aria-hidden="true">/</span>` : `<span aria-current="page">${esc(t)}</span>`)).join('')}</nav>`;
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

function supplierCard(s, opts = {}) {
  return `<article class="card supplier-card">
    <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
      <h3><a href="/nha-cung-cap/${esc(s.slug)}">${esc(s.name)}</a></h3>
      ${s.verified ? '<span class="tag verified">Đã xác minh</span>' : '<span class="tag">Chưa xác minh</span>'}
    </div>
    <p>${esc(s.type || '')}, ${esc(s.district || '')}, ${esc(s.province || '')}</p>
    ${opts.extra || ''}
    <p class="small muted">Giao hàng: ${esc(s.delivery_area || 'Liên hệ')}</p>
    <div class="contact">
      <a class="btn small" href="https://zalo.me/${esc(s.zalo || s.phone)}" target="_blank" rel="noopener" data-lead="${s.id}" data-channel="zalo">Nhắn Zalo</a>
      <a class="btn small quiet" href="tel:${esc(s.phone)}" data-lead="${s.id}" data-channel="phone">${icon('phone')}Gọi</a>
    </div>
  </article>`;
}

function reportButton(type, id) {
  return `<button class="linkish small" data-report="${esc(type)}" data-report-id="${esc(id)}">Báo thông tin chưa đúng</button>`;
}

/** 'Miền Nam' -> 'miền Nam' khi đứng giữa câu */
const regionInline = (name) => String(name || '').replace(/^Miền/, 'miền');

module.exports = { productThumb, regionInline, layout, icon, crumbs, needTag, dateVN, WEEKDAY, LUNAR_MONTH, CATEGORY_ICON, supplierCard, reportButton, esc, vnd, LOGO };
