// Khung các trang có dữ liệu riêng của người dùng / nhà cung cấp / quản trị.
// Nội dung do public/js/pages.js tải phía trình duyệt (theo phiên đăng nhập + RLS của Supabase).
const C = require('../lib/content');
const { CATEGORIES } = require('../data/catalog');
const { layout, crumbs, pageHero, esc } = require('./ui');

const SK = '<div class="skeleton" style="width:60%"></div><div class="skeleton"></div><div class="skeleton" style="width:80%"></div>';

function shell({ title, path, page, nav, navTitle, head = '', hero, data, plain }) {
  const side = nav
    ? `<nav class="side-nav" aria-label="${esc(navTitle)}"><span class="head">${esc(navTitle)}</span>${nav.map(([h, t]) => `<a href="${h}"${h === path ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`
    : '';
  let body;
  if (nav) body = `${hero ? pageHero(hero) : ''}<div class="wrap app-shell">${side}<div>${head}<div id="app">${SK}</div></div></div>`;
  else if (plain) body = `${hero ? pageHero(hero) : ''}<div id="app"><div class="wrap" style="padding-top:40px;padding-bottom:40px">${SK}</div></div>`;
  else body = `${hero ? pageHero(hero) : ''}<div class="wrap">${head}<div id="app">${SK}</div></div>`;
  return layout({ title, path, page, body, noindex: true, data });
}

const ARTICLE_CATS = ['Ý nghĩa nghi lễ', 'Phong tục vùng miền', 'Câu chuyện gia đình', 'Hướng dẫn chuẩn bị', 'Văn khấn & lễ nghi', 'Tin tức'];
const SELLER = [['/ban-hang', 'Đơn hàng'], ['/ban-hang/cua-hang', 'Thông tin cửa hàng'], ['/ho-tro', 'Hỗ trợ']];
const ADMIN = [['/admin', 'Tổng quan'], ['/admin/don-hang', 'Đơn hàng'], ['/admin/doi-soat', 'Chuyển tiền cho shop'], ['/admin/bao-cao', 'Báo cáo doanh thu'], ['/admin/thanh-toan', 'Tài khoản nhận tiền'], ['/admin/san-pham', 'Sản phẩm'], ['/admin/nha-cung-cap', 'Nhà cung cấp'], ['/admin/hop-tac', 'Yêu cầu hợp tác'], ['/admin/noi-dung', 'Nội dung nghi lễ'], ['/admin/bai-viet', 'Bài viết'], ['/admin/le-vat', 'Bảng giá tham khảo'], ['/admin/nguoi-dung', 'Người dùng & báo cáo']];
const adminData = () => ({ categories: CATEGORIES });

async function calendar() {
  const c = await C.catalog();
  const sys = c.rituals.filter((r) => r.lunar_day).map((r) => ({ id: r.id, slug: r.slug, name: r.name, recurrence: r.recurrence, day: r.lunar_day, month: r.lunar_month }));
  const head = `<div class="page-head" style="padding-bottom:12px">${crumbs([['/', 'Trang chủ'], ['', 'Lịch nghi lễ']])}<h1>Lịch nghi lễ</h1><p>Lịch dương kèm ngày âm, các ngày lễ truyền thống và ngày giỗ của gia đình bạn.</p></div>`;
  return shell({ title: 'Lịch nghi lễ', path: '/lich', page: 'calendar', head, data: { rituals: sys, allRituals: c.rituals.map((r) => ({ id: r.id, name: r.name, slug: r.slug })) } });
}
async function plans() {
  const c = await C.catalog();
  return shell({
    title: 'Kế hoạch của tôi', path: '/ke-hoach', page: 'plans', plain: true,
    hero: { crumbs: [['/', 'Trang chủ'], ['', 'Kế hoạch của tôi']], title: 'Kế hoạch của tôi', lede: 'Xây dựng kế hoạch chuẩn bị riêng cho mỗi dịp lễ. Bạn được toàn quyền điều chỉnh theo điều kiện thực tế, không bị ép mua trọn bộ lễ vật.' },
    data: { rituals: c.rituals.map((r) => ({ id: r.id, name: r.name, slug: r.slug })) },
  });
}
async function mine() {
  const c = await C.catalog();
  return shell({
    title: 'Của tôi', path: '/cua-toi', page: 'mine', plain: true,
    hero: { crumbs: [['/', 'Trang chủ'], ['', 'Của tôi']], title: 'Của tôi', lede: 'Không gian gia đình: nơi lưu giữ ngày giỗ, nếp nhà, kế hoạch và đơn hàng của riêng bạn.' },
    data: { allRituals: c.rituals.map((r) => ({ id: r.id, name: r.name, slug: r.slug })) },
  });
}

async function ask() {
  const c = await C.catalog();
  return shell({
    title: 'Trợ lý lên kế hoạch', path: '/hoi-dap', page: 'ask', plain: true,
    hero: { crumbs: [['/', 'Trang chủ'], ['', 'Trợ lý lên kế hoạch']], title: 'Hỏi đáp lên kế hoạch', lede: 'Kể cho trợ lý dịp lễ bạn sắp làm, vùng miền, số người và ngân sách. Trợ lý gợi ý lễ vật, chi phí và các bước chuẩn bị theo bảng giá tham khảo của Nghi Lễ Việt.', compact: true },
    data: { rituals: c.rituals.map((r) => ({ slug: r.slug, name: r.name })) },
  });
}

const pages = {
  ask,
  calendar,
  plans,
  mine,
  shared: () => shell({ title: 'Checklist được chia sẻ', path: '/chia-se', page: 'shared' }),
  login: () => shell({ title: 'Đăng nhập', path: '/dang-nhap', page: 'login' }),
  signup: () => shell({ title: 'Tạo tài khoản', path: '/dang-ky', page: 'login' }),
  account: () => shell({ title: 'Tài khoản', path: '/tai-khoan', page: 'account', hero: { crumbs: [['/', 'Trang chủ'], ['/cua-toi', 'Của tôi'], ['', 'Tài khoản']], title: 'Tài khoản', compact: true } }),
  cart: () => shell({ title: 'Giỏ hàng', path: '/gio-hang', page: 'cart', plain: true, hero: { crumbs: [['/', 'Trang chủ'], ['/marketplace', 'Marketplace'], ['', 'Giỏ hàng']], title: 'Giỏ hàng và đặt hàng', compact: true } }),
  orderDone: () => shell({ title: 'Đặt hàng thành công', path: '/don-hang', page: 'order-done', plain: true, hero: { crumbs: [['/', 'Trang chủ'], ['/marketplace', 'Marketplace'], ['', 'Đặt hàng']], title: 'Cảm ơn bạn đã đặt hàng', compact: true } }),
  seller: () => shell({ title: 'Đơn hàng của cửa hàng', path: '/ban-hang', page: 'seller', nav: SELLER, navTitle: 'Nhà cung cấp', hero: { crumbs: [['/', 'Trang chủ'], ['', 'Trung tâm người bán']], title: 'Trung tâm người bán', lede: 'Theo dõi đơn hàng khách đặt qua Marketplace.', compact: true } }),
  sellerShop: () => shell({ title: 'Thông tin cửa hàng', path: '/ban-hang/cua-hang', page: 'seller-shop', nav: SELLER, navTitle: 'Nhà cung cấp', hero: { crumbs: [['/', 'Trang chủ'], ['/ban-hang', 'Trung tâm người bán'], ['', 'Thông tin cửa hàng']], title: 'Thông tin cửa hàng', compact: true } }),
  admin: () => shell({ title: 'Quản trị', path: '/admin', page: 'admin', nav: ADMIN, navTitle: 'Quản trị' }),
  adminOrders: () => shell({ title: 'Đơn hàng', path: '/admin/don-hang', page: 'admin-orders', nav: ADMIN, navTitle: 'Quản trị' }),
  adminSettle: () => shell({ title: 'Chuyển tiền cho cửa hàng', path: '/admin/doi-soat', page: 'admin-settle', nav: ADMIN, navTitle: 'Quản trị' }),
  adminPayment: () => shell({ title: 'Tài khoản nhận tiền', path: '/admin/thanh-toan', page: 'admin-payment', nav: ADMIN, navTitle: 'Quản trị' }),
  adminReport: () => shell({ title: 'Báo cáo doanh thu', path: '/admin/bao-cao', page: 'admin-report', nav: ADMIN, navTitle: 'Quản trị' }),
  adminProducts: () => shell({ title: 'Sản phẩm', path: '/admin/san-pham', page: 'admin-products', nav: ADMIN, navTitle: 'Quản trị', data: adminData() }),
  adminSuppliers: () => shell({ title: 'Nhà cung cấp', path: '/admin/nha-cung-cap', page: 'admin-suppliers', nav: ADMIN, navTitle: 'Quản trị', data: adminData() }),
  adminPartners: () => shell({ title: 'Yêu cầu hợp tác', path: '/admin/hop-tac', page: 'admin-partners', nav: ADMIN, navTitle: 'Quản trị' }),
  adminContent: () => shell({ title: 'Nội dung nghi lễ', path: '/admin/noi-dung', page: 'admin-content', nav: ADMIN, navTitle: 'Quản trị' }),
  adminArticles: () => shell({ title: 'Bài viết', path: '/admin/bai-viet', page: 'admin-articles', nav: ADMIN, navTitle: 'Quản trị' }),
  adminArticleEdit: () => shell({ title: 'Soạn bài viết', path: '/admin/bai-viet', page: 'admin-article-edit', nav: ADMIN, navTitle: 'Quản trị', data: { categories: ARTICLE_CATS } }),
  adminItems: () => shell({ title: 'Bảng giá tham khảo', path: '/admin/le-vat', page: 'admin-items', nav: ADMIN, navTitle: 'Quản trị' }),
  adminUsers: () => shell({ title: 'Người dùng & báo cáo', path: '/admin/nguoi-dung', page: 'admin-users', nav: ADMIN, navTitle: 'Quản trị' }),
};

module.exports = pages;
