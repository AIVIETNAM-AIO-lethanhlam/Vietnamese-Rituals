// Kiểm tra nhanh: `npm test`
// Chạy máy chủ ở chế độ demo trên cổng tạm, gọi mọi trang + API chính, kiểm tra lịch âm và phân bổ ngân sách.
const { spawn } = require('child_process');
const path = require('path');
const assert = require('assert');

const PORT = 3999;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGES = [
  '/', '/tim-kiem?q=gio', '/nghi-le', '/nghi-le/cung-gio', '/van-khan', '/bai-viet', '/hoi-dap', '/lich',
  '/le-vat', '/nha-cung-cap', '/chia-se/demo-chia-se', '/dang-nhap', '/so-tay', '/so-tay/ke-hoach',
  '/ke-hoach/11111111-1111-4111-8111-111111111111', '/so-tay/nep-nha', '/so-tay/yeu-thich', '/tai-khoan',
  '/ban-hang/dang-ky', '/ban-hang', '/ban-hang/gian-hang', '/ban-hang/san-pham', '/admin', '/admin/noi-dung',
  '/admin/le-vat', '/admin/nha-cung-cap', '/admin/ai', '/admin/nguoi-dung', '/ho-tro', '/gioi-thieu',
  '/chinh-sach/dieu-khoan', '/robots.txt', '/api/health',
];

let failed = 0;
const ok = (name) => console.log('  ✓', name);
const bad = (name, e) => { failed++; console.log('  ✗', name, '-', e.message || e); };

function unitTests() {
  console.log('Đơn vị');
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
    for (const q of ['Giỗ ông nội miền Nam cúng gì?', 'Mâm ngũ quả miền Nam gồm gì', 'Xem tử vi giúp tôi']) {
      try {
        const res = await fetch(BASE + '/api/ask', {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: q }),
        });
        const j = await res.json();
        assert.ok(res.ok && (j.answer || j.text || j.refused || j.tier !== undefined), JSON.stringify(j).slice(0, 120));
        ok(`hỏi: "${q}" → tầng ${j.tier ?? '?'}`);
      } catch (e) { bad('hỏi: ' + q, e); }
    }
  } finally {
    srv.kill();
  }
}

(async () => {
  unitTests();
  await httpTests();
  console.log(failed ? `\n${failed} lỗi` : '\nTất cả đều ổn');
  process.exit(failed ? 1 : 0);
})();
