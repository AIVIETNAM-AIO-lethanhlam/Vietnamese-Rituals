// Các trang công khai, render phía máy chủ (SSR) – theo thiết kế Figma
const db = require('../lib/db');
const C = require('../lib/content');
const M = require('../lib/market');
const Lunar = require('../public/js/lunar');
const { extract } = require('../lib/intent');
const H = require('../lib/html');
const { altarSection } = require('./altar');
const { BRAND, layout, icon, crumbs, pageHero, sectionHead, productCard, supplierCard, needTag, dateVN, WEEKDAY, LUNAR_MONTH, reportButton, regionInline, ritualImg, articleImg, esc, vnd } = require('./ui');

const REGIONS = [['bac', 'Miền Bắc'], ['trung', 'Miền Trung'], ['nam', 'Miền Nam']];
const opt = (v, t, cur) => `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(t)}</option>`;
const ritualOptions = (rituals, cur, empty = 'Chọn dịp lễ') => `<option value="">${empty}</option>${rituals.map((r) => opt(r.slug, r.name, cur)).join('')}`;
const regionOptions = (cur) => REGIONS.map(([k, t]) => opt(k, t, cur || 'nam')).join('');

// Chủ đề trên trang Khám phá (theo Figma)
const TOPICS = [
  ['tho-cung', 'Thờ cúng gia tiên', 'dip-tho-cung', '/nghi-le?chu-de=tho-cung', 'Bàn thờ, giỗ chạp và lễ Tết trong nhà'],
  ['ngay-gio', 'Ngày giỗ', 'dip-ngay-gio', '/nghi-le?chu-de=ngay-gio', 'Tưởng nhớ người đã khuất theo âm lịch'],
  ['mung-mot-ram', 'Mùng Một và ngày Rằm', 'dip-mung-mot-ram', '/nghi-le?chu-de=mung-mot-ram', 'Lễ cúng đầu tháng và giữa tháng'],
  ['le-tet', 'Lễ Tết truyền thống', 'dip-le-tet', '/nghi-le?chu-de=le-tet', 'Ông Táo, Giao thừa, Rằm tháng Giêng…'],
  ['nhap-trach', 'Nhập trạch', 'dip-nhap-trach', '/nghi-le?chu-de=nhap-trach', 'Lễ về nhà mới'],
  ['khai-truong', 'Khai trương', 'dip-khai-truong', '/nghi-le?chu-de=khai-truong', 'Mở cửa hàng, công ty'],
  ['van-khan', 'Văn khấn', 'nl-ban-tho', '/van-khan', 'Bài khấn tham khảo, điền sẵn thông tin'],
  ['le-vat', 'Cách chuẩn bị lễ vật', 'nl-mam-cung', '/bai-viet', 'Chọn, mua và bày lễ vật'],
  ['vung-mien', 'Phong tục theo vùng miền', 'sp-trai-cay', '/bai-viet/mam-ngu-qua-ba-mien', 'Khác biệt giữa ba miền'],
];
const TOPIC_CATS = {
  'tho-cung': ['Ngày giỗ', 'Mùng Một & Rằm', 'Lễ Tết truyền thống'],
  'ngay-gio': ['Ngày giỗ'], 'mung-mot-ram': ['Mùng Một & Rằm'], 'le-tet': ['Lễ Tết truyền thống'],
  'nhap-trach': ['Nhập trạch'], 'khai-truong': ['Khai trương'], 'gia-dinh': ['Gia đình'],
};

function ritualCard(r) {
  const n = C.nextDateOf(r);
  return `<a class="r-card" href="/nghi-le/${r.slug}"><div class="img"><img src="${ritualImg(r)}" alt="" loading="lazy"></div><div class="body"><p class="eyebrow">${esc(r.category)}</p><h3>${esc(r.name)}</h3><p>${esc(r.summary)}</p><p class="when">${n ? `Lần tới ${dateVN(n.date)}` : 'Ngày do gia đình chọn'}</p></div></a>`;
}
function articleCard(a, i) {
  return `<a class="a-card" href="/bai-viet/${a.slug}"><div class="img"><img src="${articleImg(a, i)}" alt="" loading="lazy"></div><p class="eyebrow">${esc(a.category)}</p><h3>${esc(a.title)}</h3><p>${esc(a.excerpt)}</p></a>`;
}
function prayerHtml(text) {
  return esc(text).replace(/\{([^}]+)\}/g, '<span class="slot">{$1}</span>');
}

// ================= Trang chủ =================
async function home() {
  const [up, c, prods, sups, arts] = await Promise.all([
    C.upcoming(3), C.catalog(), M.products({ limit: 4 }), M.suppliers({ limit: 3 }), C.cachedSelect('articles', { eq: { status: 'published' }, order: '-published_at', limit: 3 }),
  ]);
  const { supById } = await M.load();
  const body = `
<section class="home-hero"><div class="wrap">
  <h1>Giữ nếp nhà, trọn lễ nghi</h1>
  <p class="key">Lịch âm – dương, hướng dẫn nghi lễ theo vùng miền và lễ vật đặt sẵn từ nhà cung cấp đã xác minh – gói gọn cho từng gia đình.</p>
  <form class="planner" action="/tim-kiem" method="get">
    <p class="planner-title">Bạn đang chuẩn bị dịp lễ nào?</p>
    <div class="planner-fields">
      <div class="field wide"><label for="h-loai">Dịp lễ</label><select id="h-loai" name="loai" required>${ritualOptions(c.rituals, up[0]?.slug)}</select></div>
      <div class="field"><label for="h-vung">Vùng miền</label><select id="h-vung" name="vung">${regionOptions('nam')}</select></div>
      <div class="field"><label for="h-nguoi">Số người</label><input id="h-nguoi" name="nguoi" type="number" min="1" max="200" value="6"></div>
      <div class="field"><label for="h-ns">Ngân sách (đồng)</label><input id="h-ns" name="ngansach" type="number" min="0" step="50000" placeholder="Ví dụ 700000"></div>
    </div>
    <div class="planner-foot"><span class="small">Bạn có thể chỉnh sửa thông tin và cá nhân hóa kết quả ở bước sau.</span><button class="btn" type="submit">Lên kế hoạch nghi lễ</button></div>
  </form>
  <div class="hero-under"><a class="btn light" href="/nghi-le">Khám phá phong tục</a><span>Không yêu cầu đăng nhập khi tìm hiểu nghi lễ</span><a class="btn light" href="/hoi-dap" data-ask-link>${icon('chat')} Hỏi trợ lý lên kế hoạch</a></div>
</div></section>

<section class="section"><div class="wrap">
  ${sectionHead('Lịch nghi lễ', 'Các dịp lễ sắp tới', ['/lich', 'Xem lịch nghi lễ'])}
  <div class="grid3">${up.map((r) => `<a class="ev-card" href="/tim-kiem?loai=${r.slug}"><span class="datebox"><strong>${r.next_lunar.day} - ${r.next_lunar.month}</strong><span>Âm lịch</span></span><span class="txt"><h3>${esc(r.name)}</h3><span class="sub">Dương lịch: ${WEEKDAY[new Date(r.next_date).getDay()]}, ${dateVN(r.next_date)}</span><span class="go">${r.days_left === 0 ? 'Hôm nay' : `Còn ${r.days_left} ngày`} · Bắt đầu chuẩn bị →</span></span></a>`).join('')}</div>
</div></section>

<section class="section" style="padding-top:48px"><div class="wrap">
  ${sectionHead('Khám phá', 'Khám phá theo dịp lễ', ['/nghi-le', 'Tất cả nghi lễ'])}
  <div class="grid3">${TOPICS.slice(0, 6).map(([, t, img, href]) => `<a class="topic" href="${href}"><div class="img"><img src="/img/${img}.jpg" alt="" loading="lazy"></div><h3>${t}</h3></a>`).join('')}</div>
</div></section>

<section class="section band plan-band"><div class="wrap"><div class="split2">
  <div>
    <p class="eyebrow">Cá nhân hóa kế hoạch</p>
    <h2>Lên kế hoạch theo vùng miền, ngân sách, quy mô và phong tục gia đình</h2>
    <ul class="checklist-f"><li>Vùng miền</li><li>Ngân sách</li><li>Quy mô buổi lễ</li><li>Phong tục gia đình</li><li>Mâm chay hoặc mặn</li></ul>
    <a class="btn light" href="/ca-nhan-hoa">Lên kế hoạch nghi lễ</a>
  </div>
  <div class="mock-plan" aria-label="Ví dụ một kế hoạch">
    <h3>Giỗ ông nội</h3><p class="meta">Miền Nam · 6 người · mâm mặn</p>
    <div class="small" style="display:flex;justify-content:space-between;margin-bottom:6px"><span>Tiến độ chuẩn bị</span><span>3 / 5 món</span></div>
    <div class="progress"><span style="width:60%"></span></div>
    <ul><li class="done"><span>Hương, nến</span><span>60.000 đ</span></li><li class="done"><span>Hoa cúc</span><span>65.000 đ</span></li><li class="done"><span>Mâm ngũ quả</span><span>190.000 đ</span></li><li><span>Mâm cúng giỗ 6 người</span><span>650.000 đ</span></li><li><span>Xôi gấc</span><span>55.000 đ</span></li></ul>
    <div class="total"><span>Tổng ngân sách dự kiến</span><strong>1.020.000 đ</strong></div>
    <p class="small" style="margin:10px 0 0;color:var(--copper)">Tìm mua món còn thiếu trên Marketplace →</p>
  </div>
</div></div></section>

<section class="section"><div class="wrap">
  ${sectionHead('Marketplace', 'Sản phẩm, mâm cúng & nhà cung cấp đề xuất', ['/marketplace', 'Vào Marketplace'])}
  <div class="fchips" style="margin-bottom:20px"><a class="fchip on" href="/marketplace">Tất cả</a>${M.CATEGORIES.map(([k, t]) => `<a class="fchip" href="/marketplace?dm=${k}">${t}</a>`).join('')}</div>
  <div class="grid4">${prods.map((p) => productCard(p, supById[p.supplier_id])).join('')}</div>
  <div class="grid3" style="margin-top:20px">${sups.map(supplierCard).join('')}</div>
</div></section>

<section class="section band"><div class="wrap">
  ${sectionHead('Câu chuyện văn hóa', 'Văn hóa, ý nghĩa nghi lễ & gìn giữ truyền thống', ['/bai-viet', 'Xem thêm'])}
  <div class="grid3">${arts.map(articleCard).join('')}</div>
  <div class="mine-cta"><div><p class="eyebrow">Của tôi</p><h2>Tạo lịch gia đình, lưu ngày giỗ và lưu lại nếp nhà</h2></div><a class="btn light" href="/cua-toi">Tạo lịch gia đình</a></div>
</div></section>`;
  return layout({ path: '/', body, page: 'home' });
}

// ================= Kết quả tìm kiếm (kế hoạch gợi ý) =================
function needPanel(c, o, action = '/tim-kiem') {
  return `<form class="need-panel" action="${action}" method="get">
    <p class="planner-title" style="margin:0 0 12px">Nhu cầu của bạn</p>
    <div class="fields">
      <div class="field wide"><label for="n-loai">Dịp lễ</label><select id="n-loai" name="loai" required>${ritualOptions(c.rituals, o.ritual)}</select></div>
      <div class="field"><label for="n-vung">Vùng miền</label><select id="n-vung" name="vung">${regionOptions(o.region)}</select></div>
      <div class="field"><label for="n-an">Mâm cúng</label><select id="n-an" name="an">${opt('man', 'Mặn', o.diet)}${opt('chay', 'Chay', o.diet)}</select></div>
      <div class="field"><label for="n-nguoi">Số người</label><input id="n-nguoi" name="nguoi" type="number" min="1" max="200" value="${o.people || 4}"></div>
      <div class="field"><label for="n-ns">Ngân sách (đồng)</label><input id="n-ns" name="ngansach" type="number" min="0" step="50000" value="${o.budget || ''}" placeholder="Chưa rõ"></div>
    </div>
    ${o.note ? `<input type="hidden" name="ghichu" value="${esc(o.note)}">` : ''}${o.date ? `<input type="hidden" name="ngay" value="${esc(o.date)}">` : ''}
    <div class="need-chips"><span class="small" style="color:var(--muted)">Hệ thống nhận diện:</span>${(o.chips || []).map((t) => `<span class="tagc">${esc(t)}</span>`).join('') || '<span class="small">Chưa có thông tin</span>'}
      <span style="flex:1"></span><label class="small" style="display:inline-flex;gap:6px;align-items:center;margin:0"><input type="checkbox" name="mucdo" value="don-gian"${o.level === 'don-gian' ? ' checked' : ''}> Mâm cúng đơn giản</label><button class="btn" type="submit">Cập nhật kết quả</button></div>
  </form>`;
}
async function search(req, url) {
  const p = (k) => url.searchParams.get(k);
  const q = p('q') || '';
  const intent = q ? extract(q) : {};
  const o = {
    ritual: p('loai') || intent.ritual, region: p('vung') || intent.region || 'nam',
    people: Number(p('nguoi')) || intent.people || 4,
    budget: p('ngansach') !== null ? Number(p('ngansach')) || null : intent.budget || null,
    diet: p('an') || intent.diet || 'man', level: p('mucdo') || intent.level || 'day-du', note: p('ghichu') || '', date: p('ngay') || '',
  };
  const c = await C.catalog();
  if (!o.ritual) {
    const body = pageHero({ crumbs: [['/', 'Trang chủ'], ['', 'Lên kế hoạch']], title: 'Bạn đang chuẩn bị dịp nào?', lede: q ? `Chưa nhận ra dịp lễ trong “${esc(q)}”. Hãy chọn dịp lễ, các thông tin khác đã điền sẵn.` : 'Chọn dịp lễ và vài thông tin cơ bản, hệ thống ghép sẵn hướng dẫn, danh sách lễ vật và ngân sách.', extra: needPanel(c, { ...o, chips: [] }) }) + '<div class="section"></div>';
    return layout({ title: 'Lên kế hoạch nghi lễ', path: '/tim-kiem', body, page: 'search' });
  }
  const plan = await C.buildPlan({ ritual: o.ritual, region: o.region, diet: o.diet, people: o.people, budget: o.budget, level: o.level, owned: (p('daco') || '').split(',').filter(Boolean) });
  if (!plan) return null;
  const { ritual: r, alloc: a } = plan;
  const { supById } = await M.load();
  o.chips = [r.name, plan.region_name, `${a.people} người`, ...(a.budget ? [vnd(a.budget)] : []), plan.diet === 'chay' ? 'Mâm chay' : 'Mâm mặn', ...(a.level === 'don-gian' ? ['Mâm cúng đơn giản'] : [])];
  const planData = { title: r.name, ritual_id: r.id, ritual_slug: r.slug, variant_id: plan.variant.id, region: plan.region, diet: plan.diet, level: a.level, people: a.people, budget: a.budget, items: a.items, event_date: o.date || (plan.next ? plan.next.date : null), notes: o.note || null };
  const pct = a.budget ? Math.min(100, Math.round((a.total / a.budget) * 100)) : 100;
  const body = `
${pageHero({ crumbs: [['/', 'Trang chủ'], ['/nghi-le', 'Khám phá nghi lễ'], ['', 'Kế hoạch gợi ý']], title: 'Kế hoạch gợi ý cho bạn', extra: needPanel(c, o) })}
<section class="section"><div class="wrap">
  <div class="result-head">
    <div><p class="eyebrow">Kế hoạch tổng hợp</p><h2>${esc(r.name)}</h2><p class="small" style="margin:4px 0 0;color:var(--muted)">Phong tục ${regionInline(plan.region_name)} · ${plan.diet === 'chay' ? 'mâm chay' : 'mâm mặn'} · ${a.people} người (${a.trays} mâm)</p></div>
    <div class="result-actions"><button class="btn light" data-save-ritual="${r.slug}">${icon('heart')}Lưu kết quả</button><button class="btn" data-create-plan>Tạo kế hoạch từ kết quả này</button></div>
  </div>
  ${plan.region_fallback || plan.diet_fallback ? `<p class="note warn">Chưa có hướng dẫn riêng cho lựa chọn của bạn; đang hiển thị biến thể gần nhất (${plan.region_name}, ${plan.diet === 'chay' ? 'chay' : 'mặn'}).</p>` : ''}
  <div class="grid2">
    <div class="fcard"><h3>Ý nghĩa của nghi lễ</h3><p style="margin:0">${esc(r.meaning)}</p></div>
    <div class="fcard"><h3>Thời gian thực hiện tham khảo</h3><p>${esc(r.time_note)}</p>
      ${plan.next ? `<p class="note-f" style="margin:0">Lần tới: <strong>${WEEKDAY[new Date(plan.next.date).getDay()]}, ${dateVN(plan.next.date)}</strong> (âm lịch ${plan.next.lunar.day}/${plan.next.lunar.month}). <button class="linkish" data-add-event data-ritual="${r.id}" data-title="${esc(r.name)}" data-lday="${plan.next.lunar.day}" data-lmonth="${plan.next.lunar.month}">Thêm vào lịch</button></p>` : `<p class="note-f" style="margin:0">Ngày làm lễ do gia đình chọn. <button class="linkish" data-add-event data-ritual="${r.id}" data-title="${esc(r.name)}">Thêm vào lịch</button></p>`}</div>
    <div class="fcard"><h3>Danh sách lễ vật</h3>
      ${a.status === 'duoi-muc-toi-thieu' ? `<p class="note warn">Ngân sách thấp hơn mức tối thiểu tham khảo khoảng ${vnd(a.shortfall)}; dưới đây là phương án tối giản.</p>` : ''}
      <ul class="offer-list" data-offer-list>${a.items.map((i) => `<li><input type="checkbox" data-owned="${i.item_id}" aria-label="Đã có ${esc(i.name)}"><span>${esc(i.name)} <span class="small" style="color:var(--muted)">× ${i.qty} ${esc(i.unit)}</span> ${needTag(i.necessity)}</span><span class="price">${i.total ? vnd(i.total) : '—'}</span></li>`).join('')}</ul>
      <p class="small" style="margin:10px 0 0;color:var(--muted)">Đánh dấu món đã có, kế hoạch tạo ra sẽ ghi nhận sẵn. Giá tham khảo ${regionInline(plan.region_name)}.</p></div>
    <div class="fcard"><h3>Hướng dẫn chuẩn bị</h3><ul style="margin:0;padding-left:18px"><li>Mua hoa, trái cây trước 1 ngày để còn tươi; món mặn nấu buổi sáng ngày cúng.</li><li>Lau dọn bàn thờ, thay nước, chuẩn bị bát đũa${a.trays > 1 ? ` cho ${a.trays} mâm` : ''}.</li>${r.slug === 'cung-gio' ? '<li>Nếu nhà làm lễ tiên thường, chuẩn bị mâm nhỏ vào chiều hôm trước.</li>' : ''}<li>Đặt mâm cúng sẵn trên Marketplace nếu không tự nấu.</li></ul></div>
    <div class="fcard"><h3>Cách sắp xếp mâm cúng</h3><div class="tray-img"><img src="/img/nl-mam-cung.jpg" alt="" loading="lazy"></div><p class="small" style="margin:10px 0 0">${esc(r.tray_layout || '')} <a href="/nghi-le/${r.slug}?vung=${plan.region}&an=${plan.diet}#bay-mam">Xem sơ đồ bày mâm chi tiết</a></p></div>
    <div class="fcard"><h3>Trình tự thực hiện</h3><ol class="steps-f">${plan.variant.steps.map((s) => `<li><span>${esc(s)}</span></li>`).join('')}</ol></div>
    <div class="fcard"><h3>Văn khấn tham khảo</h3>${plan.prayer ? `<p style="margin:0 0 8px">${esc(plan.prayer.title)}</p><a class="small" href="/van-khan/${plan.prayer.slug}">Xem hướng dẫn chi tiết →</a>` : '<p class="muted" style="margin:0">Chưa có văn khấn đã kiểm duyệt.</p>'}</div>
    <div class="fcard tinted budget-box"><h3>Ngân sách dự kiến</h3><div class="big">${vnd(a.total)}${a.budget ? ` / ${vnd(a.budget)}` : ''}</div><div class="progress" role="img" aria-label="Đã dùng ${pct}% ngân sách"><span style="width:${pct}%"></span></div>
      <p class="small" style="margin:10px 0 0">Mức tiết kiệm nhất: ${vnd(a.min_cost)}. ${a.by_group.slice(0, 3).map((g) => `${esc(g.name)} ${vnd(g.value)}`).join(' · ')}</p></div>
  </div>
  <p class="small" style="color:var(--copper);margin:16px 0 40px">Phong tục có thể khác nhau giữa các vùng miền và gia đình – bạn có thể chỉnh sửa mọi lựa chọn trong kế hoạch.</p>
  ${sectionHead('', 'Các sản phẩm và nhà cung cấp phù hợp', ['/marketplace', 'Xem trên Marketplace'])}
  <div class="grid3">${plan.products.map((x) => productCard(x, supById[x.supplier_id])).join('')}</div>
</div></section>`;
  return layout({ title: `Kế hoạch ${r.name.toLowerCase()}`, path: '/tim-kiem', body, page: 'search', data: { plan: planData }, noindex: true });
}

// ================= Cá nhân hóa kế hoạch =================
async function personalize(req, url) {
  const c = await C.catalog();
  const pre = url.searchParams.get('loai') || '';
  const body = `${pageHero({ crumbs: [['/', 'Trang chủ'], ['', 'Cá nhân hóa kế hoạch']], title: 'Cá nhân hóa kế hoạch', lede: 'Cho chúng tôi biết dịp lễ và nếp nhà, hệ thống ghép hướng dẫn, danh sách lễ vật và ngân sách phù hợp. Bạn được toàn quyền chỉnh sửa sau đó.' })}
<div class="wrap"><form class="ph-form section tight" action="/tim-kiem" method="get" data-ph-form>
  <div class="fcard">
    <fieldset class="radio-pills"><legend>Dịp lễ thường gặp</legend>${c.rituals.slice(0, 6).map((r) => `<label><input type="radio" name="quick" value="${r.slug}"${pre === r.slug ? ' checked' : ''}> ${esc(r.name.replace(/\s*\(.*\)/, ''))}</label>`).join('')}</fieldset>
    <div class="row2">
      <div class="field"><label for="p-loai">Loại nghi lễ</label><select id="p-loai" name="loai" required>${ritualOptions(c.rituals, pre)}</select></div>
      <div class="field"><label for="p-ngay">Ngày tổ chức (nếu đã biết)</label><input id="p-ngay" name="ngay" type="date"></div>
      <div class="field"><label for="p-vung">Vùng miền</label><select id="p-vung" name="vung">${regionOptions('nam')}</select></div>
      <div class="field"><label for="p-nguoi">Quy mô (số người)</label><input id="p-nguoi" name="nguoi" type="number" min="1" max="200" value="6"></div>
    </div>
    <fieldset class="radio-pills"><legend>Mâm chay hoặc mặn</legend><label><input type="radio" name="an" value="man" checked> Mâm mặn</label><label><input type="radio" name="an" value="chay"> Mâm chay</label></fieldset>
    <fieldset class="radio-pills"><legend>Mức độ</legend><label><input type="radio" name="mucdo" value="day-du" checked> Đầy đủ</label><label><input type="radio" name="mucdo" value="don-gian"> Đơn giản, gọn nhẹ</label></fieldset>
    <div class="field"><label for="p-note">Phong tục gia đình &amp; yêu cầu riêng</label><textarea id="p-note" name="ghichu" rows="4" maxlength="500" placeholder="Ví dụ: nhà không cúng vàng mã; bà nội ăn chay nên có thêm một mâm chay nhỏ."></textarea><p class="hint">Ghi chú được lưu vào kế hoạch để cả nhà cùng xem.</p></div>
    <div class="field"><label for="p-ns">Ngân sách dự kiến (đồng)</label><input id="p-ns" name="ngansach" type="number" min="0" step="50000" placeholder="Để trống nếu chưa rõ"></div>
    <div style="display:flex;justify-content:flex-end;gap:10px;border-top:1px solid var(--line-soft);padding-top:16px"><a class="btn light" href="/nghi-le">Xem hướng dẫn trước</a><button class="btn" type="submit">Xem kế hoạch gợi ý</button></div>
  </div>
  <aside class="fcard tinted preview-card" aria-live="polite"><h3>Xem trước kế hoạch</h3><dl data-ph-preview>
    <dt>Dịp lễ</dt><dd data-k="loai">—</dd><dt>Ngày</dt><dd data-k="ngay">Chưa chọn</dd><dt>Vùng miền</dt><dd data-k="vung">Miền Nam</dd><dt>Số người</dt><dd data-k="nguoi">6 người (1 mâm)</dd><dt>Mâm</dt><dd data-k="an">Mặn</dd><dt>Ngân sách</dt><dd data-k="ngansach">Chưa rõ</dd></dl>
    <p class="small" style="margin:14px 0 0;color:var(--muted)">Sau bước này bạn có thể đánh dấu món đã có, đặt món còn thiếu và chia sẻ danh sách cho người nhà.</p></aside>
</form></div>`;
  return layout({ title: 'Cá nhân hóa kế hoạch', path: '/ca-nhan-hoa', body, page: 'personalize' });
}

// ================= Khám phá nghi lễ =================
async function explore(req, url) {
  const c = await C.catalog();
  const p = (k) => url.searchParams.get(k) || '';
  const kw = p('tu-khoa'), topic = p('chu-de'), region = p('vung'), diet = p('an'), when = p('thoi-diem');
  const filtering = !!(kw || topic || region || diet || when);
  let list = c.rituals;
  if (topic && TOPIC_CATS[topic]) list = list.filter((r) => TOPIC_CATS[topic].includes(r.category));
  if (kw) {
    const { normalize } = require('../lib/text');
    const k = normalize(kw);
    const it = extract(kw);
    list = list.filter((r) => normalize(`${r.name} ${r.category} ${r.summary}`).includes(k) || r.slug === it.ritual);
  }
  if (region || diet) {
    const vs = await C.cachedSelect('ritual_variants', {});
    list = list.filter((r) => vs.some((v) => v.ritual_id === r.id && (!region || v.region === region) && (!diet || v.diet === diet)));
  }
  if (when === 'sap-toi') list = list.filter((r) => { const n = C.nextDateOf(r); return n && n.date - new Date() < 45 * 86400000; });
  if (when === 'gia-dinh-chon') list = list.filter((r) => r.recurrence === 'once');
  const arts = await C.cachedSelect('articles', { eq: { status: 'published' }, order: '-published_at', limit: 4 });
  const topicName = (TOPICS.find((t) => t[0] === topic) || [])[1];
  const body = `${pageHero({ crumbs: [['/', 'Trang chủ'], ['', 'Khám phá nghi lễ']], title: 'Khám phá nghi lễ', lede: 'Tìm hiểu ý nghĩa, thời gian, lễ vật và cách thực hiện từng dịp lễ – có ghi rõ khác biệt giữa ba miền và nguồn tham khảo.' })}
<section class="search-band"><div class="wrap"><form method="get" action="/nghi-le">
  <div class="sb-row"><div class="field"><label for="kw">Tìm kiếm nhanh</label><input id="kw" type="search" name="tu-khoa" value="${esc(kw)}" placeholder="Nhập dịp lễ, ví dụ: rằm, nhập trạch, giỗ"></div><button class="btn light" type="submit">${icon('search')}Tìm kiếm</button><a class="btn light" href="/ca-nhan-hoa">Cá nhân hóa kế hoạch</a></div>
  <div class="sb-filters">
    <div class="field"><label for="f-cd">Loại nghi lễ</label><select id="f-cd" name="chu-de"><option value="">Tất cả</option>${Object.keys(TOPIC_CATS).map((k) => opt(k, (TOPICS.find((t) => t[0] === k) || [, 'Gia đình'])[1], topic)).join('')}</select></div>
    <div class="field"><label for="f-vung">Vùng miền</label><select id="f-vung" name="vung"><option value="">Tất cả</option>${REGIONS.map(([k, t]) => opt(k, t, region)).join('')}</select></div>
    <div class="field"><label for="f-an">Mâm chay hoặc mặn</label><select id="f-an" name="an"><option value="">Tất cả</option>${opt('man', 'Mặn', diet)}${opt('chay', 'Chay', diet)}</select></div>
    <div class="field"><label for="f-td">Thời điểm</label><select id="f-td" name="thoi-diem"><option value="">Tất cả</option>${opt('sap-toi', 'Sắp tới (45 ngày)', when)}${opt('gia-dinh-chon', 'Ngày do gia đình chọn', when)}</select></div>
    <div class="field" style="display:flex;align-items:flex-end"><button class="btn light block" type="submit">Áp dụng</button></div>
  </div>
</form></div></section>
${filtering ? `<section class="section"><div class="wrap">
  ${sectionHead('Kết quả', `${list.length} nghi lễ${topicName ? ` · ${topicName}` : ''}${kw ? ` cho “${kw}”` : ''}`, ['/nghi-le', 'Xóa bộ lọc'])}
  ${list.length ? `<div class="grid3">${list.map(ritualCard).join('')}</div>` : `<div class="empty-f"><p>Chưa có nghi lễ phù hợp. Thử từ khóa khác hoặc <a href="/ca-nhan-hoa">cá nhân hóa kế hoạch</a>.</p></div>`}
</div></section>` : `<section class="section"><div class="wrap">
  ${sectionHead('Danh mục nghi lễ', 'Chủ đề')}
  <div class="grid3">${TOPICS.map(([, t, img, href, d]) => `<a class="topic" href="${href}"><div class="img"><img src="/img/${img}.jpg" alt="" loading="lazy"></div><h3>${t}</h3><p>${d}</p></a>`).join('')}</div>
</div></section>
<section class="section" style="padding-top:48px"><div class="wrap">
  ${sectionHead('Tất cả nghi lễ', `${c.rituals.length} dịp lễ có hướng dẫn`)}
  <div class="grid3">${c.rituals.map(ritualCard).join('')}</div>
</div></section>`}
<section class="section band"><div class="wrap">
  ${sectionHead('Bài viết', 'Hướng dẫn & bài viết', ['/bai-viet', 'Tất cả bài viết'])}
  <div class="grid2">${arts.slice(0, 4).map(articleCard).join('')}</div>
</div></section>`;
  return layout({ title: 'Khám phá nghi lễ', path: '/nghi-le', body, page: 'explore' });
}

// ================= Hướng dẫn chi tiết một nghi lễ =================
async function ritualDetail(req, url, slug) {
  const r = await C.ritualBySlug(slug);
  if (!r) return null;
  const variants = await C.variantsOf(r.id);
  const v = C.pickVariant(variants, url.searchParams.get('vung') || 'nam', url.searchParams.get('an') || 'man');
  const rows = await C.variantRows(v);
  const c = await C.catalog();
  const prayer = c.prayers.find((p) => p.id === r.prayer_id);
  const next = C.nextDateOf(r);
  const diets = [...new Set(variants.filter((x) => x.region === v.region).map((x) => x.diet))];
  const prods = await M.recommend(r.slug, { region: v.region, diet: v.diet, limit: 3 });
  const { supById } = await M.load();
  // Khác biệt giữa ba miền: món riêng của từng miền so với miền khác
  const diff = [];
  for (const [k, name] of REGIONS) {
    const vr = variants.find((x) => x.region === k && x.diet === v.diet) || variants.find((x) => x.region === k);
    if (!vr) { diff.push([name, 'Đang cập nhật']); continue; }
    const mine = (await C.variantRows(vr)).map((x) => x.item.name);
    const others = [];
    for (const [k2] of REGIONS) if (k2 !== k) { const o = variants.find((x) => x.region === k2 && x.diet === v.diet); if (o) others.push(...(await C.variantRows(o)).map((x) => x.item.name)); }
    const own = mine.filter((n) => !others.includes(n));
    diff.push([name, own.length ? `Thường có thêm: ${own.slice(0, 4).join(', ').toLowerCase()}.` : 'Lễ vật cơ bản giống các miền khác.']);
  }
  const toc = [['y-nghia', 'Ý nghĩa'], ['thoi-gian', 'Thời gian thực hiện'], ['le-vat', 'Lễ vật'], ['chuan-bi', 'Hướng dẫn chuẩn bị'], ['bay-mam', 'Cách sắp xếp mâm cúng'], ['trinh-tu', 'Trình tự thực hiện'], ['van-khan', 'Văn khấn tham khảo'], ['vung-mien', 'Khác biệt vùng miền'], ['nguon', 'Nguồn tham khảo']];
  const topic = Object.entries(TOPIC_CATS).find(([k, cats]) => k !== 'tho-cung' && cats.includes(r.category));
  const body = `${pageHero({
    crumbs: [['/', 'Trang chủ'], ['/nghi-le', 'Khám phá nghi lễ'], [topic ? `/nghi-le?chu-de=${topic[0]}` : '/nghi-le', r.category], ['', r.name]],
    title: r.name,
    lede: esc(r.summary),
    extra: `<p class="hero-meta">Cập nhật: ${dateVN(r.updated_at)} · Nguồn tham khảo: nội dung mẫu, chờ biên tập viên bổ sung${next ? ` · Lần tới: ${WEEKDAY[next.date.getDay()]}, ${dateVN(next.date)} (âm lịch ${next.lunar.day}/${next.lunar.month})` : ''}</p>`,
    actions: `<a class="btn light" href="/tim-kiem?loai=${r.slug}&vung=${v.region}&an=${v.diet}">Lên kế hoạch cho nghi lễ này</a><button class="btn light" data-add-event data-ritual="${r.id}" data-title="${esc(r.name)}" data-lday="${r.lunar_day || ''}" data-lmonth="${r.lunar_month || ''}">${icon('calendar')}Lưu vào lịch</button><button class="btn light" data-save-ritual="${r.slug}">${icon('heart')}Lưu nghi lễ</button>`,
  })}
<div class="wrap"><div class="guide">
  <nav class="guide-toc" aria-label="Mục lục"><ul>${toc.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ul></nav>
  <div class="guide-main">
    <div class="guide-hero-img"><img src="/img/nl-ban-tho.jpg" alt="Bàn thờ gia tiên"></div>
    <p class="note-f">Lưu ý: không có một cách thực hiện nghi lễ đúng cho tất cả gia đình. Phong tục có thể khác nhau giữa các vùng miền và gia đình.</p>
    <div class="fchips" style="margin:16px 0 28px" role="group" aria-label="Chọn vùng miền">${REGIONS.filter(([k]) => variants.some((x) => x.region === k)).map(([k, t]) => `<a class="fchip${v.region === k ? ' on' : ''}" href="/nghi-le/${r.slug}?vung=${k}&an=${v.diet}">${t}</a>`).join('')}${diets.length > 1 ? diets.map((d) => `<a class="fchip${v.diet === d ? ' on' : ''}" href="/nghi-le/${r.slug}?vung=${v.region}&an=${d}">${d === 'chay' ? 'Chay' : 'Mặn'}</a>`).join('') : ''}</div>
    <section id="y-nghia"><h2>Ý nghĩa</h2><p>${esc(r.meaning)}</p></section>
    <section id="thoi-gian"><h2>Thời gian thực hiện</h2><p>${esc(r.time_note)}</p>${next ? `<p class="note-f">Lần tới: <strong>${WEEKDAY[next.date.getDay()]}, ${dateVN(next.date)}</strong> (âm lịch ${next.lunar.day}/${next.lunar.month}).</p>` : ''}</section>
    <section id="le-vat"><h2>Lễ vật ${regionInline(C.REGION_NAME[v.region])}</h2>
      <div class="table-scroll"><table class="f-table"><thead><tr><th>Món</th><th>Mức cần thiết</th><th>Ý nghĩa</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${esc(x.item.name)}</td><td>${needTag(x.necessity)}</td><td class="small">${esc(x.item.meaning)}</td></tr>`).join('')}</tbody></table></div>
      <button class="btn soft small" style="margin-top:12px" data-plan-from="${r.slug}" data-vung="${v.region}" data-an="${v.diet}">${icon('plus')}Thêm vào checklist</button>
    </section>
    <section id="chuan-bi"><h2>Hướng dẫn chuẩn bị</h2><ul><li>Mua hoa, trái cây trước 1 ngày; món mặn nấu buổi sáng ngày cúng.</li><li>Lau dọn bàn thờ, thay nước, thay chân nhang nếu cần.</li><li>Chuẩn bị bát đũa, chén rượu theo số người được mời.</li></ul>
      ${(r.faq || []).map((f) => `<details class="faq"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</section>
    <section id="bay-mam"><h2>Cách sắp xếp mâm cúng</h2>${altarSection(r, v)}</section>
    <section id="trinh-tu"><h2>Trình tự thực hiện</h2><ol class="steps-f">${v.steps.map((s) => `<li><span>${esc(s)}</span></li>`).join('')}</ol></section>
    <section id="van-khan"><div class="fcard tinted"><h3>Văn khấn tham khảo</h3>${prayer ? `<div class="prayer" style="max-height:260px;overflow:hidden;-webkit-mask-image:linear-gradient(#000 70%,transparent)">${prayerHtml(prayer.content)}</div><a class="btn light small" style="margin-top:12px" href="/van-khan/${prayer.slug}">Đọc đầy đủ &amp; điền thông tin nhà tôi</a>` : '<p class="muted">Chưa có văn khấn đã kiểm duyệt.</p>'}</div></section>
    <section id="vung-mien"><h2>Những lưu ý về sự khác biệt giữa các phong tục</h2><div class="region-diff">${diff.map(([n, t]) => `<div class="fcard"><h4>${n}</h4><p>${esc(t)}</p></div>`).join('')}</div></section>
    <section id="nguon" style="border-top:1px solid var(--line-soft);padding-top:20px"><h2>Nguồn tham khảo</h2><ul>${(r.sources || []).map((s) => `<li>${s.url ? `<a href="${esc(s.url)}">${esc(s.title)}</a>` : esc(s.title)}</li>`).join('')}</ul><p class="small">${reportButton('ritual', r.slug)}</p></section>
  </div>
  <aside class="guide-aside">
    <div class="fcard"><h3>Chuẩn bị nhanh</h3><p class="small" style="margin:0 0 12px">Tạo checklist lễ vật theo số người và ngân sách của gia đình bạn.</p><a class="btn block" href="/tim-kiem?loai=${r.slug}&vung=${v.region}&an=${v.diet}">Lên kế hoạch</a></div>
    ${prods.length ? `<div class="fcard"><h3>Đặt sẵn lễ vật</h3>${prods.map((x) => `<a class="saved-row" href="/san-pham/${x.slug}"><span>${esc(x.name)}<br><span class="small" style="color:var(--copper)">${vnd(M.minPrice(x))}</span></span><span class="arr">→</span></a>`).join('')}<a class="small" href="/marketplace">Xem thêm trên Marketplace →</a></div>` : ''}
  </aside>
</div></div>`;
  return layout({ title: r.name, desc: r.summary, path: '/nghi-le', body, page: 'ritual' });
}

// ================= Văn khấn & bài viết =================
async function prayers(req, url) {
  const c = await C.catalog();
  const occ = url.searchParams.get('dip') || '';
  const list = occ ? c.prayers.filter((p) => p.occasion === occ) : c.prayers;
  const occs = [...new Set(c.prayers.map((p) => p.occasion))];
  const body = `${pageHero({ crumbs: [['/', 'Trang chủ'], ['/nghi-le', 'Khám phá nghi lễ'], ['', 'Văn khấn']], title: 'Văn khấn', lede: 'Các bài văn khấn tham khảo, có chỗ trống để điền thông tin gia đình trước khi in.' })}
  <section class="section"><div class="wrap">
  <div class="fchips" style="margin-bottom:24px"><a class="fchip${!occ ? ' on' : ''}" href="/van-khan">Tất cả</a>${occs.map((o) => `<a class="fchip${occ === o ? ' on' : ''}" href="/van-khan?dip=${encodeURIComponent(o)}">${esc(o)}</a>`).join('')}</div>
  <div class="grid3">${list.map((p) => `<a class="fcard" style="text-decoration:none;color:inherit" href="/van-khan/${p.slug}"><p class="eyebrow">${esc(p.occasion)}</p><h3>${esc(p.title)}</h3><p class="small" style="margin:0">Áp dụng chung các miền · có chỗ điền thông tin</p></a>`).join('')}</div></div></section>`;
  return layout({ title: 'Văn khấn', path: '/nghi-le', body });
}
async function prayerDetail(req, url, slug) {
  const c = await C.catalog();
  const p = c.prayers.find((x) => x.slug === slug);
  if (!p) return null;
  const body = `${pageHero({ crumbs: [['/', 'Trang chủ'], ['/van-khan', 'Văn khấn'], ['', p.title]], title: p.title, lede: esc(p.occasion), actions: '<button class="btn light" data-fill-prayer>Điền thông tin nhà tôi</button><button class="btn light" data-copy-prayer>Sao chép</button><button class="btn light" data-read-mode>Chế độ đọc</button><button class="btn light" onclick="window.print()">In</button>' })}
  <div class="wrap narrow" style="padding:40px 20px 64px"><div class="prayer" id="prayer-text" data-raw="${esc(p.content)}">${prayerHtml(p.content)}</div>
  <p class="source">${esc(p.source)} Thông tin bạn điền chỉ xử lý trên máy, không lưu lên hệ thống. ${reportButton('prayer', p.slug)}</p></div>`;
  return layout({ title: p.title, path: '/nghi-le', body, page: 'prayer' });
}
async function articles(req, url) {
  const list = await C.cachedSelect('articles', { eq: { status: 'published' }, order: '-published_at' });
  const cat = url.searchParams.get('muc') || '';
  const shown = cat ? list.filter((a) => a.category === cat) : list;
  const cats = [...new Set(list.map((a) => a.category))];
  const body = `${pageHero({ crumbs: [['/', 'Trang chủ'], ['', 'Câu chuyện văn hóa']], title: 'Câu chuyện văn hóa', lede: 'Ý nghĩa nghi lễ, phong tục vùng miền và chuyện gìn giữ nếp nhà.' })}
  <section class="section"><div class="wrap">
  <div class="fchips" style="margin-bottom:24px"><a class="fchip${!cat ? ' on' : ''}" href="/bai-viet">Tất cả</a>${cats.map((x) => `<a class="fchip${cat === x ? ' on' : ''}" href="/bai-viet?muc=${encodeURIComponent(x)}">${esc(x)}</a>`).join('')}</div>
  <div class="grid3">${shown.map(articleCard).join('')}</div></div></section>`;
  return layout({ title: 'Câu chuyện văn hóa', path: '/nghi-le', body });
}
async function articleDetail(req, url, slug) {
  const a = (await C.cachedSelect('articles', { eq: { status: 'published' }, order: '-published_at' })).find((x) => x.slug === slug) || null;
  if (!a) return null;
  const c = await C.catalog();
  const text = H.plainText(a.body).toLowerCase();
  const related = c.rituals.filter((r) => text.includes(r.name.split(' (')[0].toLowerCase().replace('cúng ', ''))).slice(0, 2);
  const sources = (Array.isArray(a.sources) ? a.sources : []).filter((x) => x && (x.title || x.url));
  const body = `${pageHero({ crumbs: [['/', 'Trang chủ'], ['/bai-viet', 'Câu chuyện văn hóa'], ['', a.title]], title: a.title, extra: `<p class="hero-meta">${esc(a.category)} · ${esc(a.author)} · cập nhật ${dateVN(a.updated_at)}${a.sponsored ? ' · Tài trợ' : ''}</p>` })}
  <div class="wrap"><div class="article" style="margin:0 auto;padding:40px 0 64px">
  <div class="guide-hero-img"><img src="${articleImg(a)}" alt=""></div>
  <div class="article-body">${H.articleHtml(a.body)}</div>
  ${sources.length ? `<div class="article-sources"><h2>Nguồn tham khảo</h2><ul>${sources.map((x) => `<li>${x.url && /^https?:\/\//.test(x.url) ? `<a href="${esc(x.url)}" target="_blank" rel="noopener nofollow">${esc(x.title || x.url)}</a>` : esc(x.title)}</li>`).join('')}</ul></div>` : ''}
  <p class="source">${sources.length ? 'Thấy thông tin chưa đúng?' : 'Nguồn: bài viết mẫu, chờ biên tập viên bổ sung tài liệu tham khảo.'} ${reportButton('article', a.slug)}</p>
  ${related.length ? `<div class="fcard tinted" style="margin-top:24px"><h3>Chuẩn bị cho dịp này</h3>${related.map((r) => `<a class="saved-row" style="background:var(--cream)" href="/tim-kiem?loai=${r.slug}"><span>${esc(r.name)}</span><span class="arr">Lên kế hoạch →</span></a>`).join('')}</div>` : ''}
  </div></div>`;
  return layout({ title: a.title, desc: a.excerpt, path: '/nghi-le', body });
}

// ================= Marketplace =================
async function marketplace(req, url) {
  const sp = url.searchParams;
  const f = {
    q: sp.get('tu-khoa') || '', province: sp.get('khu-vuc') || '', cats: sp.getAll('dm').filter(Boolean),
    min: Number(sp.get('gia-tu')) || 0, max: Number(sp.get('gia-den')) || 0, verified: sp.get('xac-minh') === '1', diet: sp.get('an') || '', sort: sp.get('sx') || '',
  };
  const [list, sups, { supById }] = await Promise.all([M.products(f), M.suppliers({ province: f.province || undefined, limit: 6 }), M.load()]);
  const keep = (patch) => {
    const u = new URLSearchParams(url.search);
    for (const [k, v] of Object.entries(patch)) { u.delete(k); if (v) u.append(k, v); }
    const s = u.toString();
    return '/marketplace' + (s ? '?' + s : '');
  };
  const body = `${pageHero({ crumbs: [['/', 'Trang chủ'], ['', 'Marketplace']], title: 'Marketplace', lede: 'Sàn kết nối người mua và nhà cung cấp, chuyên biệt cho nhu cầu chuẩn bị lễ nghi. Đặt hàng qua ' + esc(BRAND) + ', nhà cung cấp nhận đơn và giao tận nơi.' })}
<section class="market-search"><div class="wrap">
  <form method="get" action="/marketplace" role="search">
    <div class="field"><label for="m-q">Tìm sản phẩm, dịch vụ</label><input id="m-q" type="search" name="tu-khoa" value="${esc(f.q)}" placeholder="Nhập từ khóa, ví dụ: mâm ngũ quả, hoa sen"></div>
    <div class="field"><label for="m-kv">Khu vực</label><select id="m-kv" name="khu-vuc"><option value="">Chọn khu vực</option>${M.PROVINCES.map((p) => opt(p, p, f.province)).join('')}</select></div>
    ${f.cats.map((c) => `<input type="hidden" name="dm" value="${esc(c)}">`).join('')}
    <button class="btn light" type="submit">${icon('search')}Tìm kiếm</button>
  </form>
  <div class="fchips"><a class="fchip${!f.cats.length ? ' on' : ''}" href="${keep({ dm: '' })}">Tất cả</a>${M.CATEGORIES.map(([k, t]) => `<a class="fchip${f.cats.length === 1 && f.cats[0] === k ? ' on' : ''}" href="${keep({ dm: k })}">${t}</a>`).join('')}</div>
</div></section>
<div class="wrap"><div class="market">
  <form class="filters" id="f-market" method="get" action="/marketplace">
    <div class="filters-head"><h3>Bộ lọc</h3>${f.cats.length || f.province || f.min || f.max || f.diet || f.verified ? '<a class="small" href="/marketplace">Bỏ chọn tất cả</a>' : ''}</div>
    ${f.q ? `<input type="hidden" name="tu-khoa" value="${esc(f.q)}">` : ''}
    <fieldset><legend>Danh mục</legend>${M.CATEGORIES.map(([k, t]) => `<label class="check"><input type="checkbox" name="dm" value="${k}"${f.cats.includes(k) ? ' checked' : ''}> ${t}</label>`).join('')}</fieldset>
    <fieldset><legend>Khu vực</legend><label class="check"><input type="radio" name="khu-vuc" value=""${!f.province ? ' checked' : ''}> Tất cả</label>${M.PROVINCES.map((p) => `<label class="check"><input type="radio" name="khu-vuc" value="${esc(p)}"${f.province === p ? ' checked' : ''}> ${esc(p)}</label>`).join('')}</fieldset>
    <fieldset><legend>Khoảng giá</legend>${(() => {
      const MAX = 10000000;
      const lo = Math.min(Math.max(0, f.min || 0), MAX), hi = Math.min(f.max || MAX, MAX);
      const fmt = (v) => vnd(v);
      return `<div class="price-range" data-price-range data-max="${MAX}">
        <div class="pr-values"><output data-lo>${fmt(lo)}</output><span aria-hidden="true">–</span><output data-hi>${fmt(hi)}${hi >= MAX ? '' : ''}</output></div>
        <div class="pr-track"><span class="pr-fill" style="left:${(lo / MAX) * 100}%;right:${100 - (hi / MAX) * 100}%"></span>
          <input type="range" name="gia-tu" min="0" max="${MAX}" step="50000" value="${lo}" aria-label="Giá thấp nhất" aria-valuetext="${fmt(lo)}">
          <input type="range" name="gia-den" min="0" max="${MAX}" step="50000" value="${hi}" aria-label="Giá cao nhất" aria-valuetext="${fmt(hi)}"></div>
        <div class="pr-scale" aria-hidden="true"><span>0đ</span><span>10 triệu đ</span></div></div>`;
    })()}</fieldset>
    <fieldset><legend>Mâm cúng</legend><label class="check"><input type="radio" name="an" value=""${!f.diet ? ' checked' : ''}> Tất cả</label><label class="check"><input type="radio" name="an" value="chay"${f.diet === 'chay' ? ' checked' : ''}> Chay</label><label class="check"><input type="radio" name="an" value="man"${f.diet === 'man' ? ' checked' : ''}> Mặn</label></fieldset>
    <fieldset><legend>Nhà cung cấp</legend><label class="check"><input type="checkbox" name="xac-minh" value="1"${f.verified ? ' checked' : ''}> Chỉ nhà cung cấp đã xác minh</label></fieldset>
    <div class="filters-actions"><button class="btn block" type="submit">Áp dụng bộ lọc</button><a class="btn light block" href="/marketplace">Xóa lọc</a></div>
  </form>
  <div>
    <div class="market-top"><span class="count">${list.length} sản phẩm${f.q ? ` cho “${esc(f.q)}”` : ''}</span><label class="sort-box"><span>Sắp xếp theo</span><select name="sx" form="f-market" data-autosubmit>${opt('', 'Đề xuất', f.sort)}${opt('gia-tang', 'Giá thấp đến cao', f.sort)}${opt('gia-giam', 'Giá cao đến thấp', f.sort)}${opt('moi', 'Mới nhất', f.sort)}</select></label></div>
    ${list.length ? `<div class="grid3">${list.map((p) => productCard(p, supById[p.supplier_id])).join('')}</div>` : '<div class="empty-f"><p>Không có sản phẩm phù hợp bộ lọc.</p><a class="btn light" href="/marketplace">Xem tất cả sản phẩm</a></div>'}
    <p class="small" style="color:var(--copper);margin-top:20px">Giá là giá tham khảo, kèm thời điểm cập nhật. Thông tin sản phẩm minh bạch về giá, thành phần, số lượng, khu vực phục vụ và điều kiện giao hàng.</p>
  </div>
</div></div>
<section class="section band" id="nha-cung-cap"><div class="wrap">
  ${sectionHead('Nhà cung cấp', 'Nhà cung cấp theo khu vực', ['/hop-tac', 'Trở thành nhà cung cấp'])}
  <div class="grid3">${sups.map(supplierCard).join('')}</div>
</div></section>`;
  return layout({ title: 'Marketplace', path: '/marketplace', body, page: 'market' });
}

async function productDetail(req, url, slug) {
  const found = await M.productBySlug(slug);
  if (!found) return null;
  const { product: p, supplier: s } = found;
  const related = (await M.products({ cats: [p.category] })).filter((x) => x.id !== p.id).slice(0, 4);
  const others = related.length < 4 ? (await M.products({ limit: 8 })).filter((x) => x.id !== p.id && !related.includes(x)).slice(0, 4 - related.length) : [];
  const { supById } = await M.load();
  const opts = p.options && p.options.length ? p.options : [{ name: 'Tiêu chuẩn', price: p.price_low }];
  const imgs = p.images && p.images.length ? p.images : ['/img/sp-trai-cay.jpg'];
  const specs = [['Danh mục', M.CATEGORY_NAME[p.category] || ''], ['Đơn vị', p.unit], ...(p.serves ? [['Phù hợp', `${p.serves} người`]] : []), ...(p.diet ? [['Loại', p.diet === 'chay' ? 'Chay' : 'Mặn']] : []), ['Khu vực giao', s.delivery_area || s.province], ...((p.specs || []).map((x) => [x.label, x.value]))];
  const productData = { id: p.id, slug: p.slug, name: p.name, unit: p.unit, image: imgs[0], supplier_id: s.id, supplier_name: s.name, options: opts };
  const body = `<div class="wrap" style="padding-top:24px">${crumbs([['/', 'Trang chủ'], ['/marketplace', 'Marketplace'], [`/marketplace?dm=${p.category}`, M.CATEGORY_NAME[p.category] || 'Sản phẩm'], ['', p.name]])}
<div class="pd">
  <div class="pd-gallery" data-gallery>
    <div class="main"><img src="${esc(imgs[0])}" alt="${esc(p.name)}" data-main></div>
    ${imgs.length > 1 ? `<div class="pd-thumbs">${imgs.map((im, i) => `<button type="button" aria-pressed="${i === 0}" data-src="${esc(im)}" aria-label="Ảnh ${i + 1}"><img src="${esc(im)}" alt=""></button>`).join('')}</div>` : ''}
  </div>
  <div class="pd-info">
    <p class="eyebrow">${esc(M.CATEGORY_NAME[p.category] || '')}</p>
    <h1>${esc(p.name)}</h1>
    <div class="pd-price" data-price>${vnd(opts[0].price)}</div>
    <p class="small" style="margin:0;color:var(--muted)">Giá tham khảo / ${esc(p.unit)} · cập nhật ${dateVN(p.updated_at)}</p>
    <a class="pd-sup" href="/nha-cung-cap/${esc(s.slug)}"><span class="s-logo" style="width:36px;height:36px;font-size:0.75rem">${esc(s.name.replace(/\(.*\)/, '').trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase())}</span><span>Cung cấp bởi <strong>${esc(s.name)}</strong><br><span class="s-status${s.verified ? ' ok' : ''}">${s.verified ? 'Nhà cung cấp đã xác minh' : 'Chưa xác minh'}</span></span></a>
    <form data-add-cart novalidate>
      <fieldset class="opt-pills"><legend>Quy cách</legend>${opts.map((o, i) => `<label><input type="radio" name="option" value="${esc(o.name)}" data-price="${o.price}"${i === 0 ? ' checked' : ''}>${esc(o.name)}<span>${vnd(o.price)}</span></label>`).join('')}</fieldset>
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px"><span style="font-weight:600;font-size:0.9rem">Số lượng</span><span class="qty"><button type="button" data-step="-1" aria-label="Giảm">−</button><input name="qty" type="number" min="1" max="99" value="1" aria-label="Số lượng"><button type="button" data-step="1" aria-label="Tăng">+</button></span></div>
      <div class="buy-row"><button class="btn" type="submit" name="act" value="cart">${icon('cart')}Thêm vào giỏ</button><button class="btn light" type="submit" name="act" value="buy">Đặt ngay</button><button class="btn light" type="button" data-fav-product="${p.id}" aria-label="Lưu sản phẩm yêu thích">${icon('heart')}</button></div>
    </form>
    <div class="trust"><span>${icon('truck')}Giao bởi nhà cung cấp trong khu vực: ${esc(s.delivery_area || s.province)}</span><span>${icon('shield')}Thanh toán khi nhận hàng · đơn được ${esc(BRAND)} theo dõi</span><span>${icon('mail')}Nhà cung cấp nhận thông báo đơn ngay khi bạn đặt</span></div>
  </div>
</div>
<section class="section tight" style="border-top:1px solid var(--line-soft)"><div class="grid2" style="align-items:start">
  <div><h2 style="font-size:1.5rem">Mô tả sản phẩm</h2><p>${esc(p.description || '')}</p><p class="small" style="color:var(--muted)">Hình ảnh mang tính minh họa; sản phẩm thực tế có thể khác đôi chút theo mùa.</p></div>
  <div><h2 style="font-size:1.5rem">Thông tin chi tiết</h2><table class="spec"><tbody>${specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>
</div></section>
<section class="section" style="padding-top:8px">${sectionHead('Có thể bạn cần', 'Sản phẩm liên quan', ['/marketplace', 'Xem tất cả'])}<div class="grid4">${[...related, ...others].map((x) => productCard(x, supById[x.supplier_id])).join('')}</div></section>
</div>`;
  return layout({ title: p.name, desc: p.description, path: '/marketplace', body, page: 'product', data: { product: productData } });
}

async function supplierDetail(req, url, slug) {
  const s = await M.supplierBySlug(slug);
  if (!s) return null;
  const list = await M.products({ supplier: s.id });
  const cover = s.cover_url || (list[0] && list[0].images[0]) || '/img/nl-ban-tho.jpg';
  const initials = s.name.replace(/\(.*\)/, '').trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase();
  const oh = s.opening_hours || {};
  const body = `<div class="wrap" style="padding-top:24px">${crumbs([['/', 'Trang chủ'], ['/marketplace', 'Marketplace'], ['/marketplace#nha-cung-cap', 'Nhà cung cấp'], ['', s.name]])}
  <div class="sup-cover"><img src="${esc(cover)}" alt=""><div class="over"><span class="s-logo">${s.logo_url ? `<img src="${esc(s.logo_url)}" alt="">` : esc(initials)}</span><div><h1>${esc(s.name)}</h1><span class="small">${esc(s.type || '')} · ${esc(s.province || '')} · ${s.verified ? 'Đã xác minh' : 'Chưa xác minh'}</span></div></div></div>
  <div class="sup-layout">
    <aside>
      <div class="fcard"><h3>Thông tin</h3><dl><dt>Khu vực phục vụ</dt><dd>${esc(s.delivery_area || s.province || '')}</dd><dt>Nhóm sản phẩm</dt><dd>${esc((s.product_groups || []).join(', '))}</dd>${oh.mon_sat ? `<dt>Giờ mở cửa</dt><dd>Thứ Hai – Thứ Bảy: ${esc(oh.mon_sat)}<br>Chủ nhật: ${esc(oh.sun || '')}${oh.holiday ? `<br><span class="small" style="color:var(--muted)">${esc(oh.holiday)}</span>` : ''}</dd>` : ''}</dl></div>
      ${(s.branches || []).length ? `<div class="fcard"><h3>Chi nhánh</h3>${s.branches.map((b) => `<div class="branch"><strong>${esc(b.name || 'Cơ sở')}</strong><br>${esc(b.address || '')}</div>`).join('')}</div>` : ''}
      <div class="fcard tinted"><p class="small" style="margin:0">Đặt hàng qua ${esc(BRAND)}: nhà cung cấp nhận email báo đơn và xác nhận với bạn trước khi giao. <button class="linkish small" data-fav-supplier="${s.id}">Lưu nhà cung cấp</button></p></div>
    </aside>
    <div>${sectionHead('Sản phẩm', `${list.length} sản phẩm của nhà cung cấp`)}${list.length ? `<div class="grid3">${list.map((p) => productCard(p, s)).join('')}</div>` : '<div class="empty-f">Nhà cung cấp chưa có sản phẩm đang bán.</div>'}
      <p class="small" style="margin-top:20px">${esc(s.description || '')} ${reportButton('supplier', s.id)}</p></div>
  </div></div>`;
  return layout({ title: s.name, path: '/marketplace', body });
}

// ================= Hỗ trợ, Giới thiệu, Hợp tác, Chính sách =================
const FAQ = [
  ['dat-hang', 'Đặt hàng & giao nhận', 'Đặt mâm cúng, theo dõi và hủy đơn', [
    ['Đặt hàng trên Marketplace thế nào?', 'Chọn sản phẩm, chọn quy cách và số lượng rồi thêm vào giỏ. Ở bước đặt hàng, nhập người nhận, số điện thoại, địa chỉ và thời gian nhận. Giỏ có sản phẩm của nhiều nhà cung cấp sẽ được tách thành nhiều đơn.'],
    ['Ai giao hàng cho tôi?', 'Nhà cung cấp trong khu vực trực tiếp chuẩn bị và giao. Ngay khi bạn đặt, nhà cung cấp nhận email báo đơn và xem được đơn trong tài khoản của họ.'],
    ['Thanh toán thế nào?', 'Hiện tại bạn thanh toán khi nhận hàng. Giá trên web là giá tham khảo; nếu có chênh lệch, nhà cung cấp sẽ gọi xác nhận trước khi giao.'],
    ['Tôi theo dõi và hủy đơn ở đâu?', 'Vào Của tôi → Đơn hàng của tôi. Đơn còn ở trạng thái “Mới” có thể tự hủy; đơn đã xác nhận vui lòng liên hệ hỗ trợ.'],
  ]],
  ['tai-khoan', 'Tài khoản & dữ liệu', 'Đăng nhập, quyền riêng tư', [
    ['Tôi có cần đăng nhập không?', 'Không cần khi xem hướng dẫn. Bạn cần đăng nhập để lưu kế hoạch, lưu ngày giỗ vào lịch và đặt hàng.'],
    ['Ai xem được ngày giỗ của nhà tôi?', 'Chỉ bạn. Người nhận link chia sẻ chỉ thấy checklist bạn chọn chia sẻ, mặc định ẩn tên người đã khuất.'],
    ['Xóa dữ liệu thế nào?', 'Vào Tài khoản → Quyền riêng tư để tải toàn bộ dữ liệu hoặc xóa tài khoản.'],
  ]],
  ['nghi-le', 'Nghi lễ & kế hoạch', 'Lịch âm, nhắc ngày, ngân sách', [
    ['Giá trong kế hoạch lấy ở đâu?', 'Là giá tham khảo theo vùng, ghi rõ ngày cập nhật. Bạn có thể sửa thành giá thực tế trong checklist.'],
    ['Tháng nhuận thì sao?', 'Khi năm đó có tháng nhuận trùng tháng giỗ, hệ thống hỏi bạn xác nhận và nhớ lựa chọn cho các năm sau.'],
    ['Ngày 30 mà tháng thiếu?', 'Mặc định chuyển về ngày cuối tháng (29), bạn có thể đổi ngày cho năm đó.'],
  ]],
];
function help(req, url) {
  const q = (url && url.searchParams.get('q')) || '';
  const { normalize } = require('../lib/text');
  const nq = normalize(q);
  const groups = FAQ.map(([id, t, d, items]) => [id, t, d, nq ? items.filter(([a, b]) => normalize(a + ' ' + b).includes(nq)) : items]).filter((g) => g[3].length);
  const body = `${pageHero({ crumbs: [['/', 'Trang chủ'], ['', 'Trung tâm hỗ trợ']], title: 'Trung tâm hỗ trợ', lede: 'Câu trả lời nhanh cho việc đặt hàng, tài khoản và chuẩn bị nghi lễ.', extra: `<form class="help-search" role="search" method="get" action="/ho-tro"><label for="h-q" class="sr-only">Tìm trợ giúp</label><input id="h-q" name="q" type="search" value="${esc(q)}" placeholder="Bạn cần hỗ trợ điều gì?"><button class="btn light" type="submit">Tìm trợ giúp</button></form>` })}
<div class="wrap"><div class="help-layout">
  <div>
    ${q ? '' : `<div class="help-cats">${FAQ.map(([id, t, d]) => `<a href="#${id}"><strong>${t}</strong><span>${d}</span></a>`).join('')}</div>`}
    ${groups.length ? groups.map(([id, t, , items]) => `<h2 id="${id}" style="font-size:1.4rem;margin:28px 0 4px">${t}</h2>${items.map(([a, b]) => `<details class="faq"><summary>${esc(a)}</summary><p>${esc(b)}</p></details>`).join('')}`).join('') : `<div class="empty-f">Không tìm thấy câu trả lời cho “${esc(q)}”. Gửi câu hỏi cho chúng tôi ở khung bên cạnh.</div>`}
  </div>
  <aside style="display:flex;flex-direction:column;gap:16px">
    <div class="fcard" id="lien-he"><h3>Liên hệ hỗ trợ</h3><p class="small">Email <a href="mailto:hotro@nghileviet.vn">hotro@nghileviet.vn</a><br>Hằng ngày 8:00 – 20:00</p>
      <form data-contact><div class="field"><label for="ct-topic">Chủ đề</label><select id="ct-topic"><option>Đơn hàng</option><option>Góp ý nội dung</option><option>Lỗi kỹ thuật</option><option>Hợp tác</option></select></div><div class="field"><label for="ct-msg">Nội dung</label><textarea id="ct-msg" rows="3" required></textarea></div><button class="btn block" type="submit">Gửi</button></form></div>
    <div class="fcard tinted"><h3>Dành cho nhà cung cấp</h3><p class="small">Muốn bán lễ vật, mâm cúng trên ${esc(BRAND)}?</p><a class="btn light block" href="/hop-tac">Đăng ký hợp tác</a></div>
  </aside>
</div></div>`;
  return layout({ title: 'Trung tâm hỗ trợ', path: '/ho-tro', body, page: 'help' });
}
function about() {
  const body = `<section class="about-hero"><img src="/img/nl-ban-tho.jpg" alt=""><div class="wrap"><p class="eyebrow" style="color:var(--sand)">Về ${esc(BRAND)}</p><h1>Giữ nếp nhà, nhẹ việc chuẩn bị</h1><p>Nhiều người trẻ lần đầu tự lo đám giỗ, lễ Rằm hay ngày về nhà mới mà không biết bắt đầu từ đâu. Chúng tôi gom hướng dẫn, lịch âm và lễ vật vào một chỗ.</p></div></section>
<section class="section"><div class="wrap">${sectionHead('Giá trị', 'Điều chúng tôi theo đuổi')}<div class="grid3">
  <div class="fcard value-card"><div class="num">01</div><h3>Nội dung có nguồn</h3><p>Mọi hướng dẫn ghi nguồn và ngày cập nhật, ghi rõ khác biệt giữa các vùng; không khẳng định chỉ có một cách đúng.</p></div>
  <div class="fcard value-card"><div class="num">02</div><h3>Vừa túi tiền</h3><p>Kế hoạch tính theo số người và ngân sách, ưu tiên món cần thiết và gợi ý món thay thế.</p></div>
  <div class="fcard value-card"><div class="num">03</div><h3>Nhà cung cấp minh bạch</h3><p>Nhà cung cấp được xác minh trước khi bán; sản phẩm ghi rõ giá, thành phần, khu vực giao.</p></div>
</div></div></section>
<section class="section band"><div class="wrap grid2" style="align-items:center"><div><p class="eyebrow">Cách hoạt động</p><h2>Từ tìm hiểu đến đặt lễ vật, trong một nơi</h2></div>
  <ol class="steps-h" style="color:var(--cream)"><li>Tìm hiểu ý nghĩa và cách làm từng dịp lễ theo vùng miền.</li><li>Lập kế hoạch: lễ vật, ngân sách, ngày âm lịch và lời nhắc.</li><li>Đặt món còn thiếu từ nhà cung cấp trong khu vực.</li><li>Lưu nếp nhà để năm sau chỉ cần dùng lại.</li></ol></div></section>
<section class="section"><div class="wrap" style="display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap"><div><h2 style="margin:0">Bạn là cửa hàng lễ vật, mâm cúng?</h2><p style="margin:6px 0 0;color:var(--muted)">Hợp tác cùng ${esc(BRAND)} để nhận đơn từ các gia đình trong khu vực.</p></div><a class="btn" href="/hop-tac">Đăng ký hợp tác</a></div></section>`;
  return layout({ title: 'Giới thiệu', path: '/gioi-thieu', body });
}
function partner() {
  const body = `${pageHero({ crumbs: [['/', 'Trang chủ'], ['', 'Hợp tác nhà cung cấp']], title: 'Trở thành nhà cung cấp', lede: `Gửi thông tin cửa hàng. Đội ngũ ${esc(BRAND)} liên hệ xác minh, tạo tài khoản và đăng sản phẩm giúp bạn – bạn chỉ cần nhận đơn và giao hàng.` })}
<div class="wrap"><div class="partner-layout">
  <form class="fcard" data-partner-form novalidate style="padding:28px">
    <h3>Thông tin cửa hàng</h3>
    <div class="ph-form" style="display:block"><div class="row2">
      <div class="field"><label for="pt-name">Tên cửa hàng / doanh nghiệp</label><input id="pt-name" name="business_name" required></div>
      <div class="field"><label for="pt-contact">Người liên hệ</label><input id="pt-contact" name="contact_name" autocomplete="name"></div>
      <div class="field"><label for="pt-email">Email nhận đơn hàng</label><input id="pt-email" name="email" type="email" required autocomplete="email"></div>
      <div class="field"><label for="pt-phone">Số điện thoại</label><input id="pt-phone" name="phone" type="tel" required autocomplete="tel"></div>
    </div></div>
    <div class="field"><label for="pt-prov">Tỉnh / thành phố</label><select id="pt-prov" name="province">${M.PROVINCES.map((p) => `<option>${esc(p)}</option>`).join('')}<option>Khác</option></select></div>
    <div class="field"><label for="pt-br">Địa chỉ các chi nhánh</label><textarea id="pt-br" name="branches" rows="3" placeholder="Mỗi chi nhánh một dòng: tên, địa chỉ, số điện thoại"></textarea></div>
    <fieldset class="radio-pills"><legend>Nhóm sản phẩm</legend>${M.CATEGORIES.map(([k, t]) => `<label><input type="checkbox" name="categories" value="${esc(t)}"> ${t}</label>`).join('')}</fieldset>
    <div class="field"><label for="pt-msg">Giới thiệu thêm (sản phẩm, giá, khu vực giao…)</label><textarea id="pt-msg" name="message" rows="4"></textarea></div>
    <p class="form-error small" role="alert" hidden></p>
    <button class="btn" type="submit">Gửi đăng ký hợp tác</button>
  </form>
  <aside style="display:flex;flex-direction:column;gap:16px">
    <div class="fcard"><h3>Quy trình</h3><ol class="steps-h"><li>Gửi thông tin cửa hàng qua form này.</li><li>Đội ngũ liên hệ xác minh và thống nhất danh sách sản phẩm, giá.</li><li>Quản trị viên tạo tài khoản và đăng sản phẩm lên Marketplace.</li><li>Nhận email khi có đơn; đăng nhập để xem và theo dõi đơn.</li></ol></div>
    <div class="fcard tinted"><p class="small" style="margin:0">Đã có tài khoản nhà cung cấp? <a href="/ban-hang">Vào Trung tâm người bán</a></p></div>
  </aside>
</div></div>`;
  return layout({ title: 'Hợp tác nhà cung cấp', path: '/hop-tac', body, page: 'partner' });
}
const POLICIES = {
  'dieu-khoan': ['Điều khoản sử dụng', [['Nội dung tham khảo', 'Hướng dẫn nghi lễ mang tính tham khảo; mỗi gia đình tự quyết định cách làm theo nếp riêng.'], ['Đặt hàng', 'Đơn hàng được chuyển tới nhà cung cấp; nhà cung cấp chịu trách nhiệm về chất lượng sản phẩm và giao hàng. Chúng tôi theo dõi trạng thái đơn và hỗ trợ khi có sự cố.']]],
  'quyen-rieng-tu': ['Chính sách quyền riêng tư', [['Dữ liệu chúng tôi thu thập', 'Thông tin tài khoản (họ tên, email, số điện thoại), ngày giỗ và ghi chú nếp nhà bạn tự nhập, kế hoạch, đơn hàng.'], ['Chia sẻ với nhà cung cấp', 'Khi bạn đặt hàng, nhà cung cấp nhận họ tên, số điện thoại, địa chỉ và nội dung đơn để giao hàng. Không chia sẻ cho mục đích khác.'], ['Quyền của bạn', 'Theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15, bạn có quyền được biết, đồng ý, truy cập, chỉnh sửa, yêu cầu xóa và rút lại sự đồng ý.'], ['Lưu trữ', 'Dữ liệu lưu trên máy chủ Supabase (Singapore), mỗi tài khoản chỉ đọc được dữ liệu của chính mình.']]],
  'dat-hang': ['Đặt hàng & giao nhận', [['Tách đơn theo nhà cung cấp', 'Giỏ hàng có sản phẩm của nhiều nhà cung cấp được tách thành nhiều đơn, mỗi đơn có mã riêng.'], ['Thanh toán', 'Thanh toán khi nhận hàng. Giá hiển thị là giá tham khảo tại thời điểm đặt.'], ['Hủy đơn', 'Bạn tự hủy được khi đơn còn ở trạng thái Mới. Sau khi nhà cung cấp xác nhận, liên hệ hỗ trợ để được giúp.']]],
  'nguoi-ban': ['Điều khoản nhà cung cấp', [['Thông tin minh bạch', 'Giá, thành phần, số lượng, khu vực phục vụ và điều kiện giao hàng phải đúng thực tế.'], ['Xử lý đơn', 'Nhà cung cấp xác nhận đơn với khách và giao đúng thời gian đã hẹn.']]],
};
function policy(req, url, kind) {
  const p = POLICIES[kind];
  if (!p) return null;
  const body = `${pageHero({ crumbs: [['/', 'Trang chủ'], ['', p[0]]], title: p[0], compact: true, extra: '<p class="hero-meta">Hiệu lực từ 01/12/2026. Bản nháp – cần người có chuyên môn pháp lý xem lại trước khi ra mắt.</p>' })}
  <div class="wrap"><div class="guide" style="grid-template-columns:220px minmax(0,1fr)"><nav class="guide-toc"><ul>${Object.entries(POLICIES).map(([k, v]) => `<li><a href="/chinh-sach/${k}"${k === kind ? ' style="color:var(--copper);font-weight:600"' : ''}>${v[0]}</a></li>`).join('')}</ul></nav>
  <div class="article">${p[1].map(([h, t]) => `<h2>${h}</h2><p>${t}</p>`).join('')}</div></div></div>`;
  return layout({ title: p[0], path: '/chinh-sach', body });
}
function notFound(code = 404) {
  const body = `${pageHero({ title: code === 404 ? 'Không tìm thấy trang này' : 'Hệ thống đang gặp lỗi', lede: code === 404 ? 'Đường dẫn có thể đã thay đổi. Bạn thử các trang dưới đây.' : `Mã lỗi ${code}. Bạn thử tải lại trang; nếu vẫn lỗi, hãy báo cho chúng tôi kèm mã này.`, actions: `${code === 500 ? '<button class="btn light" onclick="location.reload()">Thử lại</button>' : ''}<a class="btn light" href="/">Trang chủ</a><a class="btn light" href="/nghi-le">Khám phá nghi lễ</a><a class="btn light" href="/marketplace">Marketplace</a>` })}<div class="section"></div>`;
  return layout({ title: code === 404 ? 'Không tìm thấy' : 'Lỗi', body, noindex: true });
}

module.exports = { home, search, personalize, explore, ritualDetail, prayers, prayerDetail, articles, articleDetail, marketplace, productDetail, supplierDetail, help, about, partner, policy, notFound, prayerHtml };
