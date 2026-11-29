// Khung các trang có dữ liệu riêng của người dùng / người bán / quản trị.
// Nội dung được public/js/pages.js tải phía trình duyệt (theo phiên đăng nhập + RLS của Supabase).
const C = require('../lib/content');
const { layout, crumbs, esc } = require('./ui');

const SK = '<div class="skeleton" style="width:60%"></div><div class="skeleton"></div><div class="skeleton" style="width:80%"></div>';

function shell({ title, path, page, nav, navTitle, head = '', data }) {
  const side = nav
    ? `<nav class="side-nav" aria-label="${esc(navTitle)}"><span class="head">${esc(navTitle)}</span>${nav.map(([h, t]) => `<a href="${h}"${h === path ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`
    : '';
  const body = nav
    ? `<div class="wrap app-shell">${side}<div>${head}<div id="app">${SK}</div></div></div>`
    : `<div class="wrap">${head}<div id="app">${SK}</div></div>`;
  return layout({ title, path, page, body, noindex: true, data });
}

const NOTEBOOK = [['/so-tay', 'Tổng quan'], ['/so-tay/ke-hoach', 'Kế hoạch'], ['/lich', 'Lịch gia đình'], ['/so-tay/nep-nha', 'Nếp nhà'], ['/so-tay/yeu-thich', 'Yêu thích'], ['/tai-khoan', 'Tài khoản']];
const SELLER = [['/ban-hang', 'Tổng quan'], ['/ban-hang/gian-hang', 'Gian hàng'], ['/ban-hang/san-pham', 'Sản phẩm'], ['/ho-tro', 'Hỗ trợ']];
const ADMIN = [['/admin', 'Tổng quan'], ['/admin/noi-dung', 'Nội dung nghi lễ'], ['/admin/le-vat', 'Lễ vật & bảng giá'], ['/admin/nha-cung-cap', 'Duyệt cửa hàng'], ['/admin/ai', 'Duyệt trả lời AI'], ['/admin/nguoi-dung', 'Người dùng & báo cáo']];

async function calendar() {
  const c = await C.catalog();
  const sys = c.rituals.filter((r) => r.lunar_day).map((r) => ({ id: r.id, slug: r.slug, name: r.name, recurrence: r.recurrence, day: r.lunar_day, month: r.lunar_month }));
  const head = `<div class="page-head" style="padding-bottom:12px">${crumbs([['/', 'Trang chủ'], ['', 'Lịch nghi lễ']])}<h1>Lịch nghi lễ</h1><p>Lịch dương kèm ngày âm, các ngày lễ truyền thống và ngày giỗ của gia đình bạn.</p></div>`;
  return shell({ title: 'Lịch nghi lễ', path: '/lich', page: 'calendar', head, data: { rituals: sys, allRituals: c.rituals.map((r) => ({ id: r.id, name: r.name, slug: r.slug })) } });
}

const pages = {
  ask: (q) => shell({ title: 'Hỏi trợ lý', path: '/hoi-dap', page: 'ask', head: `<div class="page-head narrow">${crumbs([['/', 'Trang chủ'], ['', 'Hỏi trợ lý']])}<h1>Hỏi về phong tục, nghi lễ</h1><p>Trợ lý trả lời dựa trên kho nội dung đã kiểm duyệt và luôn ghi nguồn. Không xem bói, tử vi hay chọn ngày tốt xấu.</p></div>` }),
  calendar,
  shared: () => shell({ title: 'Checklist được chia sẻ', path: '/chia-se', page: 'shared' }),
  login: () => shell({ title: 'Đăng nhập', path: '/dang-nhap', page: 'login' }),
  notebook: () => shell({ title: 'Sổ tay của tôi', path: '/so-tay', page: 'notebook', nav: NOTEBOOK, navTitle: 'Sổ tay của tôi' }),
  plans: () => shell({ title: 'Kế hoạch của tôi', path: '/so-tay/ke-hoach', page: 'plans', nav: NOTEBOOK, navTitle: 'Sổ tay của tôi' }),
  plan: () => shell({ title: 'Kế hoạch', path: '/so-tay/ke-hoach', page: 'plan' }),
  family: () => shell({ title: 'Nếp nhà', path: '/so-tay/nep-nha', page: 'family', nav: NOTEBOOK, navTitle: 'Sổ tay của tôi' }),
  favorites: () => shell({ title: 'Yêu thích', path: '/so-tay/yeu-thich', page: 'favorites', nav: NOTEBOOK, navTitle: 'Sổ tay của tôi' }),
  account: () => shell({ title: 'Tài khoản', path: '/tai-khoan', page: 'account', nav: NOTEBOOK, navTitle: 'Sổ tay của tôi' }),
  sellerSignup: () => shell({ title: 'Đăng ký bán hàng', path: '/ban-hang/dang-ky', page: 'seller-signup' }),
  seller: () => shell({ title: 'Trung tâm người bán', path: '/ban-hang', page: 'seller', nav: SELLER, navTitle: 'Người bán' }),
  sellerShop: () => shell({ title: 'Gian hàng', path: '/ban-hang/gian-hang', page: 'seller-shop', nav: SELLER, navTitle: 'Người bán' }),
  sellerProducts: () => shell({ title: 'Sản phẩm', path: '/ban-hang/san-pham', page: 'seller-products', nav: SELLER, navTitle: 'Người bán' }),
  admin: () => shell({ title: 'Quản trị', path: '/admin', page: 'admin', nav: ADMIN, navTitle: 'Quản trị' }),
  adminContent: () => shell({ title: 'Nội dung nghi lễ', path: '/admin/noi-dung', page: 'admin-content', nav: ADMIN, navTitle: 'Quản trị' }),
  adminItems: () => shell({ title: 'Lễ vật & bảng giá', path: '/admin/le-vat', page: 'admin-items', nav: ADMIN, navTitle: 'Quản trị' }),
  adminSuppliers: () => shell({ title: 'Duyệt cửa hàng', path: '/admin/nha-cung-cap', page: 'admin-suppliers', nav: ADMIN, navTitle: 'Quản trị' }),
  adminAi: () => shell({ title: 'Duyệt trả lời AI', path: '/admin/ai', page: 'admin-ai', nav: ADMIN, navTitle: 'Quản trị' }),
  adminUsers: () => shell({ title: 'Người dùng & báo cáo', path: '/admin/nguoi-dung', page: 'admin-users', nav: ADMIN, navTitle: 'Quản trị' }),
};

module.exports = pages;
