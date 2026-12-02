// Kiểm tra nhanh: `npm test`
// Chạy máy chủ ở chế độ demo trên cổng tạm, gọi mọi trang + API chính, kiểm tra lịch âm và phân bổ ngân sách.
const { spawn } = require('child_process');
const path = require('path');
const assert = require('assert');

const PORT = 3999;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGES = [
  '/', '/tim-kiem?loai=cung-gio&vung=nam&an=man&nguoi=6', '/ca-nhan-hoa', '/nghi-le', '/nghi-le/cung-gio', '/van-khan', '/bai-viet', '/lich',
  '/marketplace', '/marketplace?dm=hoa-tuoi&sx=gia-tang', '/san-pham/hoa-sen-hong-10-bong', '/nha-cung-cap/mam-cung-an-binh',
  '/gio-hang', '/don-hang', '/chia-se/demo-chia-se', '/dang-nhap', '/dang-ky', '/cua-toi', '/ke-hoach',
  '/ke-hoach/11111111-1111-4111-8111-111111111111', '/tai-khoan', '/hop-tac', '/ho-tro', '/gioi-thieu', '/chinh-sach/dieu-khoan',
  '/ban-hang', '/ban-hang/cua-hang', '/admin', '/admin/don-hang', '/admin/san-pham', '/admin/nha-cung-cap', '/admin/hop-tac',
  '/admin/noi-dung', '/admin/bai-viet', '/admin/bai-viet/moi', '/admin/bai-viet/1', '/admin/le-vat', '/admin/nguoi-dung', '/hoi-dap', '/robots.txt', '/api/health',
];

let failed = 0;
const ok = (name) => console.log('  ✓', name);
const bad = (name, e) => { failed++; console.log('  ✗', name, '-', e.message || e); };

function unitTests() {
  console.log('Đơn vị');
  // Code chạy trên trình duyệt phải đúng cú pháp (lỗi ở đây làm mọi trang không tải được dữ liệu)
  for (const f of ['public/js/app.js', 'public/js/pages.js', 'public/js/lunar.js']) {
    try {
      require('child_process').execFileSync(process.execPath, ['--check', path.join(__dirname, '..', f)], { stdio: 'pipe' });
      ok('cú pháp ' + f);
    } catch (e) { bad('cú pháp ' + f, { message: String(e.stderr || e.message).split('\n').slice(0, 4).join(' ') }); }
  }
  const L = require('../public/js/lunar.js');
  try {
    // Tết Nguyên đán các năm (dương lịch)
    const tet = { 2024: [2, 10], 2025: [1, 29], 2026: [2, 17], 2027: [2, 6] };
    for (const [y, [m, d]] of Object.entries(tet)) {
      const s = L.lunarToSolar(1, 1, +y, 0);
      assert.deepStrictEqual([s.day, s.month, s.year], [d, m, +y], `Tết ${y}`);
    }
    ok('Tết 2024–2027 đúng ngày');
  } catch (e) { bad('lịch âm', e); }

  try {
    const { allocate } = require('../lib/budget.js');
    const P = (l, m, h) => ({ price_low: l, price_mid: m, price_high: h });
    const rows = [
      { item: { id: 1, slug: 'huong', name: 'Hương', group_name: 'Hương đèn' }, necessity: 'bat-buoc', priority: 1, qty: 1, qty_mode: 'fixed', price: P(10000, 20000, 30000) },
      { item: { id: 2, slug: 'hoa', name: 'Hoa', group_name: 'Hoa quả' }, necessity: 'nen-co', priority: 2, qty: 1, qty_mode: 'per_tray', price: P(50000, 80000, 120000) },
      { item: { id: 3, slug: 'xoi', name: 'Xôi', group_name: 'Món mặn' }, necessity: 'tuy-chon', priority: 3, qty: 1, qty_mode: 'fixed', price: P(40000, 60000, 90000) },
    ];
    const r = allocate(rows, { people: 6, budget: 200000 });
    assert.strictEqual(r.items.length, 2, 'gồm bắt buộc + nên có');
    assert.ok(r.items.reduce((s, i) => s + i.total, 0) <= 200000, 'không vượt ngân sách');
    assert.strictEqual(r.suggestions.length, 1, 'tùy chọn chỉ gợi ý');
    ok('phân bổ ngân sách chạy được');
  } catch (e) { bad('ngân sách', e); }
}

async function contentTests() {
  console.log('Nội dung nghi lễ 3 miền');
  const { extract } = require('../lib/intent');
  const C = require('../lib/content');
  // [câu hỏi, nghi lễ, vùng, món phải có, món không được có]
  const CASES = [
    ['Cúng đưa ông Táo về trời của người Bắc chuẩn bị như thế nào?', 'ong-cong-ong-tao', 'bac', ['ca-chep', 'ngu-qua-bac'], ['ca-chep-giay', 'ngu-qua-nam']],
    ['Cúng ông Táo ở Sài Gòn', 'ong-cong-ong-tao', 'nam', ['ca-chep-giay', 'ngu-qua-nam'], ['ngu-qua-bac']],
    ['Mùng 1 Tết ngoài Bắc cúng gì', 'tet-nguyen-dan', 'bac', ['banh-chung', 'ga-luoc'], ['banh-tet']],
    ['Mâm cỗ Tết miền Nam', 'tet-nguyen-dan', 'nam', ['banh-tet', 'thit-kho'], ['banh-chung']],
    ['Cúng giao thừa ở Huế', 'cung-giao-thua', 'trung', ['banh-tet', 'thit-heo-luoc'], ['banh-chung']],
    ['Giỗ bà nội ở Quảng Nam', 'cung-gio', 'trung', ['thit-heo-luoc', 'ngu-qua-trung'], ['ngu-qua-nam']],
    ['Tết Đoan Ngọ ở Hà Nội', 'tet-doan-ngo', 'bac', ['ruou-nep'], ['banh-u']],
    ['Tết Đoan Ngọ ở Cần Thơ', 'tet-doan-ngo', 'nam', ['banh-u'], ['ruou-nep']],
    ['Vía Thần Tài mùng 10 ở Bình Dương', 'than-tai', 'nam', ['tam-sen'], []],
    ['Rằm tháng 7 cúng cô hồn miền Trung', 'vu-lan', 'trung', ['le-chung-sinh'], []],
    ['Trung thu kiểu Bắc', 'trung-thu', 'bac', ['banh-trung-thu', 'buoi'], []],
    ['Thôi nôi cho bé ở Đà Nẵng', 'thoi-noi', 'trung', ['xoi-che-day-thang', 'do-thoi-noi'], []],
  ];
  for (const [q, ritual, region, has, not] of CASES) {
    try {
      const it = extract(q);
      assert.strictEqual(it.ritual, ritual, 'nghi lễ');
      assert.strictEqual(it.region, region, 'vùng');
      const p = await C.buildPlan({ ritual, region, diet: 'man' });
      assert.strictEqual(p.region, region, 'có mâm riêng của vùng');
      const slugs = p.alloc.items.map((i) => i.slug).concat(p.alloc.suggestions.map((i) => i.slug));
      has.forEach((x) => assert.ok(slugs.includes(x), 'thiếu ' + x));
      not.forEach((x) => assert.ok(!slugs.includes(x), 'không được có ' + x));
      ok(`${q} → ${ritual} / ${region}`);
    } catch (e) { bad(q, e); }
  }
  try {
    const S = require('../data/seed');
    const missing = S.RITUALS.flatMap((r) => ['bac', 'trung', 'nam'].filter((g) => !r.variants[g]).map((g) => r.slug + '/' + g));
    assert.deepStrictEqual(missing, []);
    ok(`${S.RITUALS.length} nghi lễ đều có mâm cho cả 3 miền`);
  } catch (e) { bad('đủ 3 miền', e); }
}

async function httpTests() {
  console.log('Máy chủ (demo)');
  const env = { ...process.env, PORT: String(PORT), SUPABASE_URL: '', SUPABASE_ANON_KEY: '' };
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env, stdio: 'ignore' });
  try {
    for (let i = 0; i < 50; i++) {
      try { if ((await fetch(BASE + '/api/health')).ok) break; } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    for (const p of PAGES) {
      try {
        const res = await fetch(BASE + p);
        assert.strictEqual(res.status, 200, `HTTP ${res.status}`);
        ok(p);
      } catch (e) { bad(p, e); }
    }
    try {
      const res = await fetch(BASE + '/trang-khong-co');
      assert.strictEqual(res.status, 404);
      ok('trang lạ → 404');
    } catch (e) { bad('404', e); }
    // Chuyển hướng từ đường dẫn cũ
    for (const [from, to] of [['/so-tay', '/cua-toi'], ['/le-vat', '/marketplace']]) {
      try {
        const res = await fetch(BASE + from, { redirect: 'manual' });
        assert.ok([301, 302].includes(res.status), `HTTP ${res.status}`);
        ok(`${from} → chuyển hướng ${res.headers.get('location')}`);
      } catch (e) { bad('chuyển hướng ' + from, e); }
    }
    // Trợ lý hỏi đáp: hiểu câu hỏi, ghép kế hoạch từ bảng giá, không vượt ngân sách; ngoài chủ đề thì từ chối
    try {
      const ask = (messages) => fetch(BASE + '/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages }) }).then(async (r) => ({ ok: r.ok, j: await r.json() }));
      const r = await ask([{ role: 'user', content: 'Tôi sắp làm giỗ ông nội, ở miền Nam, khoảng 5 người, ngân sách 700.000 đồng và muốn chuẩn bị mâm cúng đơn giản.' }]);
      assert.ok(r.ok && r.j.plan, 'có kế hoạch');
      const p = r.j.plan;
      assert.deepStrictEqual([p.ritual.slug, p.region, p.people, p.budget, p.level], ['cung-gio', 'nam', 5, 700000, 'don-gian']);
      assert.ok(p.total > 0 && p.total <= 700000 && r.j.reply.length > 50, 'tổng trong ngân sách');
      ok(`trợ lý: giỗ miền Nam 5 người 700k → ${p.items.length} món, ${p.total}đ`);
      const r2 = await ask([{ role: 'user', content: 'Cúng rằm ở Hà Nội 4 người' }, { role: 'assistant', content: '...' }, { role: 'user', content: 'đổi thành 8 người, cúng chay' }]);
      assert.ok(r2.j.plan && r2.j.plan.people === 8 && r2.j.plan.region === 'bac' && r2.j.plan.ritual.slug === 'mung-mot-ram', 'hỏi tiếp giữ ngữ cảnh');
      ok('trợ lý: câu hỏi nối tiếp giữ ngữ cảnh');
      const r3 = await ask([{ role: 'user', content: 'xem tử vi năm nay giúp tôi' }]);
      assert.ok(r3.ok && !r3.j.plan, 'không lập kế hoạch');
      ok('trợ lý: từ chối câu hỏi bói toán');
      const r4 = await ask([]);
      assert.strictEqual(r4.ok, false);
      ok('trợ lý: thiếu câu hỏi → báo lỗi');
    } catch (e) { bad('trợ lý', e); }
    // Đặt hàng (demo): giá lấy từ CSDL, tự tách đơn theo nhà cung cấp
    try {
      const rpc = (name, args) => fetch(BASE + '/api/demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'rpc', name, args }) }).then(async (r) => ({ ok: r.ok, j: await r.json() }));
      const prods = await fetch(BASE + '/api/demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'select', table: 'supplier_products', q: {} }) }).then((r) => r.json());
      const a = prods.find((p) => p.slug === 'hoa-sen-hong-10-bong');
      const b = prods.find((p) => p.supplier_id !== a.supplier_id);
      const r = await rpc('place_order', { p: { customer_name: 'Khách thử', phone: '0901234567', address: '12 Lê Lợi, Quận 1', items: [{ product_id: a.id, option: '20 bông', qty: 2, price: 1 }, { product_id: b.id, qty: 1 }] } });
      assert.ok(r.ok && r.j.length === 2, JSON.stringify(r.j).slice(0, 120));
      ok('đặt hàng → tách 2 đơn theo nhà cung cấp');
      const bad1 = await rpc('place_order', { p: { customer_name: 'A', phone: '123', address: 'x', items: [] } });
      assert.ok(!bad1.ok, 'phải từ chối');
      ok('đặt hàng thiếu thông tin → bị từ chối');
      const st = await rpc('admin_set_order_status', { p_order_id: r.j[0].id, p_status: 'dang_giao', p_note: 'thử' });
      assert.ok(st.ok);
      ok('admin chuyển trạng thái đơn');
    } catch (e) { bad('đặt hàng', e); }
  } finally {
    srv.kill();
  }
}

(async () => {
  unitTests();
  await contentTests();
  await httpTests();
  console.log(failed ? `\n${failed} lỗi` : '\nTất cả đều ổn');
  process.exit(failed ? 1 : 0);
})();
