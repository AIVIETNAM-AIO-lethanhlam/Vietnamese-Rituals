// Các trang công khai, render phía máy chủ (SSR) để Google lập chỉ mục
const db = require('../lib/db');
const C = require('../lib/content');
const Lunar = require('../public/js/lunar');
const { extract } = require('../lib/intent');
const { productThumb, regionInline, layout, icon, crumbs, needTag, dateVN, WEEKDAY, LUNAR_MONTH, CATEGORY_ICON, supplierCard, reportButton, esc, vnd } = require('./ui');

const REGIONS = [['bac', 'Miền Bắc'], ['trung', 'Miền Trung'], ['nam', 'Miền Nam']];
const EXAMPLES = [
  'Tôi sắp làm giỗ ông nội ở miền Nam, khoảng 5 người, ngân sách 700.000 đồng, mâm cúng đơn giản',
  'Cúng ông Công ông Táo ở Hà Nội, 1 triệu',
  'Về nhà mới tuần sau, nhà 4 người, muốn làm lễ gọn nhẹ',
];
const lunarLabel = (l) => `${l.day}/${l.month}${l.leap ? ' nhuận' : ''}`;

// ---------- 1. Trang chủ ----------
async function home(req) {
  const now = new Date();
  const l = Lunar.solarToLunar(now.getDate(), now.getMonth() + 1, now.getFullYear());
  const [up, c, suppliers, articles] = await Promise.all([C.upcoming(4), C.catalog(), db.select('suppliers', { eq: { status: 'approved', verified: true }, limit: 4, order: 'id' }), db.select('articles', { eq: { status: 'published' }, order: '-published_at', limit: 3 })]);
  const next = up[0];
  const cats = [...new Set(c.rituals.map((r) => r.category))];
  const body = `
<section class="hero">
  <div class="wrap">
    <div>
      <h1>Chuẩn bị lễ cúng theo nếp nhà mình</h1>
      <p class="lede">Kể cho chúng tôi nghe dịp lễ sắp tới. Bạn nhận về hướng dẫn, danh sách lễ vật vừa với ngân sách và lời nhắc theo ngày âm lịch.</p>
      <form class="ask-box" action="/tim-kiem" method="get" role="search">
        <label for="q" class="sr-only">Mô tả dịp lễ của nhà bạn</label>
        <textarea id="q" name="q" placeholder="Ví dụ: Giỗ bà nội ở Huế, khoảng 8 người, muốn cúng chay, tầm 1 triệu" required></textarea>
        <div class="ask-foot">
          <span class="small muted">Nói rõ dịp lễ, vùng miền, số người, ngân sách – thiếu gì chúng tôi sẽ hỏi lại.</span>
          <button class="btn" type="submit">Lên kế hoạch nghi lễ</button>
        </div>
      </form>
      <div class="examples" aria-label="Câu mẫu">${EXAMPLES.map((e) => `<button type="button" data-example>${esc(e)}</button>`).join('')}</div>
      <div class="hero-links"><a class="btn ghost" href="/nghi-le">Khám phá phong tục</a><a href="/tim-kiem">Hoặc chọn bằng bộ lọc</a></div>
    </div>
    <aside class="bloc" aria-label="Tờ lịch hôm nay">
      <div class="bloc-sheet">
        <div class="bloc-top"><div class="bloc-month">Tháng ${now.getMonth() + 1} năm ${now.getFullYear()}</div></div>
        <div class="bloc-day">${now.getDate()}</div>
        <div class="bloc-weekday">${WEEKDAY[now.getDay()]}</div>
        <div class="bloc-lunar">
          <div><strong>${l.day}</strong><span class="small">tháng ${LUNAR_MONTH[l.month - 1]}${l.leap ? ' (nhuận)' : ''}</span></div>
          <div><strong style="font-size:1.25rem;padding-top:8px">${Lunar.yearName(l.year)}</strong><span class="small">năm âm lịch</span></div>
        </div>
        ${next ? `<div class="bloc-foot">Sắp tới: <a href="/nghi-le/${next.slug}">${esc(next.name)}</a><br><span class="muted">${dateVN(next.next_date)}, còn ${next.days_left} ngày</span></div>` : ''}
      </div>
    </aside>
  </div>
</section>

<section class="section"><div class="wrap">
  <div class="section-head"><h2>Dịp lễ sắp tới</h2><a href="/lich">Xem lịch nghi lễ</a></div>
  <div class="upcoming" data-upcoming>
    ${up.map((r) => `<div>
      <span class="muted small">${esc(r.category)}</span>
      <h3 style="margin:0">${esc(r.name)}</h3>
      <span class="when">${dateVN(r.next_date).slice(0, 5)}</span>
      <span class="small muted">Âm lịch ${r.next_lunar.day}/${r.next_lunar.month}</span>
      <span class="left">${r.days_left === 0 ? 'Hôm nay' : `Còn ${r.days_left} ngày`}</span>
      <a class="btn small quiet" href="/tim-kiem?loai=${r.slug}">Bắt đầu chuẩn bị</a>
    </div>`).join('')}
  </div>
</div></section>

<section class="section"><div class="wrap">
  <div class="section-head"><h2>Khám phá theo dịp</h2><a href="/nghi-le">Tất cả nghi lễ</a></div>
  <div class="occasions">
    ${cats.map((cat) => { const rs = c.rituals.filter((r) => r.category === cat); return `<a class="occasion" href="/nghi-le?loai=${encodeURIComponent(cat)}">${icon(CATEGORY_ICON[cat] || 'lotus')}<h3>${esc(cat)}</h3><p>${esc(rs[0].summary)}</p><span class="meta">${rs.length} hướng dẫn</span></a>`; }).join('')}
  </div>
</div></section>

<section class="section"><div class="wrap">
  <div class="split right">
    <div>
      <h2>Kế hoạch theo vùng miền, ngân sách và nếp nhà</h2>
      <p class="muted" style="max-width:58ch">Cùng là đám giỗ nhưng mâm cỗ Bắc khác mâm cúng Nam. Bạn chọn vùng, số người, ngân sách và những gì nhà đã có; danh sách lễ vật tự điều chỉnh, món nào bỏ được đều ghi rõ.</p>
      <ol class="how">
        <li><h3>Mô tả</h3><p class="muted">Một câu là đủ, hoặc chọn bằng bộ lọc.</p></li>
        <li><h3>Điều chỉnh</h3><p class="muted">Đổi vùng miền, chay mặn, ngân sách – kết quả cập nhật ngay.</p></li>
        <li><h3>Lưu và nhắc</h3><p class="muted">Checklist có giá, gắn vào lịch, chia sẻ cho cả nhà.</p></li>
      </ol>
    </div>
    <div class="panel tint">
      <p class="small muted" style="margin-bottom:6px">Ví dụ: giỗ miền Nam, 5 người, 700.000đ</p>
      <div class="budget-bar" aria-hidden="true"><span style="width:34%;background:var(--copper)"></span><span style="width:22%;background:var(--ochre)"></span><span style="width:18%;background:var(--ink-2)"></span><span style="width:14%;background:var(--sand)"></span></div>
      <div class="legend"><span><i style="background:var(--copper)"></i>Món mặn</span><span><i style="background:var(--ochre)"></i>Trái cây</span><span><i style="background:var(--ink-2)"></i>Hoa</span><span><i style="background:var(--sand)"></i>Hương đèn</span></div>
      <a class="btn" style="margin-top:16px" href="/tim-kiem?q=${encodeURIComponent(EXAMPLES[0])}">Xem kế hoạch mẫu</a>
    </div>
  </div>
</div></section>

${suppliers.length ? `<section class="section"><div class="wrap">
  <div class="section-head"><h2>Nơi bán lễ vật đã xác minh</h2><a href="/nha-cung-cap">Danh bạ cửa hàng</a></div>
  <div class="grid g4">${suppliers.map((s) => supplierCard(s)).join('')}</div>
</div></section>` : ''}

<section class="section"><div class="wrap">
  <div class="section-head"><h2>Câu chuyện văn hóa</h2><a href="/bai-viet">Tất cả bài viết</a></div>
  <div class="grid g3">${articles.map((a) => `<a class="card" href="/bai-viet/${a.slug}"><span class="small muted">${esc(a.category)}</span><h3>${esc(a.title)}</h3><p>${esc(a.excerpt)}</p></a>`).join('')}</div>
</div></section>

<section class="section"><div class="wrap">
  <div class="cta-band">
    <div><h2>Lưu ngày giỗ, giữ nếp nhà</h2><p>Ghi lại ngày giỗ theo âm lịch một lần, năm nào cũng được nhắc trước. Ghi chú nếp nhà để lần sau gợi ý đúng ý gia đình.</p><a class="btn" href="/so-tay">Tạo sổ tay miễn phí</a></div>
    <ul><li>Nhắc trước 7 ngày và 1 ngày</li><li>Tự xử lý tháng nhuận, tháng thiếu</li><li>Chia sẻ checklist cho anh chị em qua Zalo</li></ul>
  </div>
</div></section>`;
  return layout({ path: '/', body, page: 'home' });
}

// ---------- 2. Kết quả tìm kiếm thông minh ----------
async function search(req, url) {
  const q = url.searchParams.get('q') || '';
  const intent = q ? extract(q) : {};
  const p = (k) => url.searchParams.get(k);
  const o = {
    ritual: p('loai') || intent.ritual,
    region: p('vung') || intent.region,
    people: Number(p('nguoi')) || intent.people,
    budget: p('ngansach') !== null ? Number(p('ngansach')) || null : intent.budget || null,
    diet: p('an') || intent.diet,
    level: p('mucdo') || intent.level,
  };
  const c = await C.catalog();
  const filterForm = (msg) => `
    <div class="wrap narrow" style="padding:40px 20px">
      ${crumbs([['/', 'Trang chủ'], ['', 'Tìm kiếm']])}
      <h1>Bạn đang chuẩn bị dịp nào?</h1>
      ${msg ? `<p class="note warn">${msg}</p>` : '<p class="muted">Chọn nhanh bằng bộ lọc, hoặc mô tả bằng một câu ở trang chủ.</p>'}
      <form class="panel" action="/tim-kiem" method="get">
        ${q ? `<input type="hidden" name="q" value="${esc(q)}">` : ''}
        <div class="field"><label for="loai">Loại nghi lễ</label><select id="loai" name="loai" required><option value="">Chọn dịp lễ</option>${c.rituals.map((r) => `<option value="${r.slug}"${o.ritual === r.slug ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}</select></div>
        <div class="row">
          <div class="field"><label for="vung">Vùng miền</label><select id="vung" name="vung">${REGIONS.map(([k, t]) => `<option value="${k}"${(o.region || 'nam') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
          <div class="field"><label for="an">Chay hay mặn</label><select id="an" name="an"><option value="man">Mặn</option><option value="chay"${o.diet === 'chay' ? ' selected' : ''}>Chay</option></select></div>
        </div>
        <div class="row">
          <div class="field"><label for="nguoi">Số người</label><input id="nguoi" name="nguoi" type="number" min="1" max="200" value="${o.people || 4}"></div>
          <div class="field"><label for="ngansach">Ngân sách (đồng)</label><input id="ngansach" name="ngansach" type="number" min="0" step="10000" value="${o.budget || ''}" placeholder="Để trống nếu chưa rõ"></div>
          <div class="field"><label for="mucdo">Mức độ</label><select id="mucdo" name="mucdo"><option value="day-du">Đầy đủ</option><option value="don-gian"${o.level === 'don-gian' ? ' selected' : ''}>Đơn giản</option></select></div>
        </div>
        <button class="btn" type="submit">Xem kế hoạch</button>
      </form>
      ${q ? `<p class="small muted" style="margin-top:16px">Muốn hỏi một câu khác về phong tục? <a href="/hoi-dap?q=${encodeURIComponent(q)}">Hỏi trợ lý</a></p>` : ''}
    </div>`;
  if (!o.ritual) {
    const body = filterForm(q ? `Chúng tôi chưa nhận ra dịp lễ trong câu “${esc(q)}”. Hãy chọn dịp lễ bên dưới, các thông tin khác đã được điền sẵn.` : '');
    return layout({ title: 'Tìm kiếm nghi lễ', path: '/tim-kiem', body, page: 'search' });
  }
  const plan = await C.buildPlan({ ritual: o.ritual, region: o.region || 'nam', diet: o.diet || 'man', people: o.people || 4, budget: o.budget, level: o.level || 'day-du', owned: (p('daco') || '').split(',').filter(Boolean) });
  if (!plan) return layout({ title: 'Tìm kiếm', path: '/tim-kiem', body: filterForm('Không tìm thấy nghi lễ này.') });
  const { ritual: r, alloc: a } = plan;
  const qs = (patch) => {
    const u = new URLSearchParams({ loai: r.slug, vung: plan.region, an: plan.diet, nguoi: a.people, mucdo: a.level, ...(a.budget ? { ngansach: a.budget } : {}), ...(q ? { q } : {}) });
    for (const [k, v] of Object.entries(patch)) v === null ? u.delete(k) : u.set(k, v);
    return '/tim-kiem?' + u.toString();
  };
  const colors = ['var(--copper)', 'var(--ochre)', 'var(--ink-2)', 'var(--sand)', 'var(--copper-dark)', '#c69a5a', '#d9b98a'];
  const groups = {};
  a.items.forEach((i) => (groups[i.group_name] = groups[i.group_name] || []).push(i));
  const planData = { title: `${r.name}`, ritual_id: r.id, ritual_slug: r.slug, variant_id: plan.variant.id, region: plan.region, diet: plan.diet, level: a.level, people: a.people, budget: a.budget, items: a.items, event_date: plan.next ? plan.next.date : null };
  const body = `
<div class="understood"><div class="wrap">
  ${q ? `<div class="q">“${esc(q)}”</div>` : ''}
  <div class="chips" role="group" aria-label="Thông tin bạn đang chuẩn bị">
    <span class="chip on">${esc(r.name)}</span>
    ${REGIONS.map(([k, t]) => `<a class="chip${plan.region === k ? ' on' : ''}" href="${qs({ vung: k })}">${t}</a>`).join('')}
    <a class="chip${plan.diet === 'man' ? ' on' : ''}" href="${qs({ an: 'man' })}">Mặn</a><a class="chip${plan.diet === 'chay' ? ' on' : ''}" href="${qs({ an: 'chay' })}">Chay</a>
    <span class="chip" data-chip-edit="nguoi" data-value="${a.people}">${a.people} người</span>
    <span class="chip${a.budget ? '' : ' missing'}" data-chip-edit="ngansach" data-value="${a.budget || ''}">${a.budget ? vnd(a.budget) : '+ Thêm ngân sách'}</span>
    <a class="chip${a.level === 'don-gian' ? ' on' : ''}" href="${qs({ mucdo: a.level === 'don-gian' ? 'day-du' : 'don-gian' })}">${a.level === 'don-gian' ? 'Đơn giản' : 'Đầy đủ'}</a>
  </div>
</div></div>
<div class="wrap">
  <div class="summary">
    <p>${esc(r.summary)} Kế hoạch dưới đây theo phong tục ${regionInline(plan.region_name)}, ${plan.diet === 'chay' ? 'mâm chay' : 'mâm mặn'}, cho ${a.people} người (${a.trays} mâm)${a.budget ? `, ngân sách ${vnd(a.budget)}` : ''}.</p>
    <button class="btn" data-create-plan>Lên kế hoạch từ gợi ý này</button>
  </div>
  ${plan.region_fallback || plan.diet_fallback ? `<p class="note warn">Chưa có hướng dẫn riêng cho lựa chọn của bạn; đang hiển thị biến thể gần nhất (${plan.region_name}, ${plan.diet === 'chay' ? 'chay' : 'mặn'}).</p>` : ''}
  <div class="split">
    <nav class="sticky" aria-label="Mục lục"><ul class="toc">
      ${[['y-nghia', 'Ý nghĩa'], ['thoi-gian', 'Thời gian'], ['le-vat', 'Lễ vật'], ['chuan-bi', 'Chuẩn bị'], ['bay-mam', 'Cách bày mâm'], ['trinh-tu', 'Trình tự'], ['van-khan', 'Văn khấn'], ['ngan-sach', 'Ngân sách'], ['noi-mua', 'Nơi mua gần bạn']].map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}
    </ul></nav>
    <div>
      <section class="block" id="y-nghia"><h2>Ý nghĩa</h2><p>${esc(r.meaning)}</p><p class="source">Nguồn: nội dung mẫu, chờ biên tập viên bổ sung nguồn. Cập nhật ${dateVN(r.updated_at)}.</p></section>
      <section class="block" id="thoi-gian"><h2>Thời gian</h2><p>${esc(r.time_note)}</p>
        ${plan.next ? `<p class="note">Lần tới: <strong>${WEEKDAY[new Date(plan.next.date).getDay()]}, ${dateVN(plan.next.date)}</strong> (âm lịch ${plan.next.lunar.day}/${plan.next.lunar.month}). <button class="linkish" data-add-event data-ritual="${r.id}" data-title="${esc(r.name)}" data-lday="${plan.next.lunar.day}" data-lmonth="${plan.next.lunar.month}">Thêm vào lịch</button></p>` : '<p class="note">Ngày làm lễ do gia đình chọn. <button class="linkish" data-add-event data-ritual="' + r.id + '" data-title="' + esc(r.name) + '">Thêm vào lịch</button></p>'}
      </section>
      <section class="block" id="le-vat"><h2>Lễ vật</h2>
        ${a.status === 'duoi-muc-toi-thieu' ? `<p class="note warn">Ngân sách ${vnd(a.budget)} thấp hơn mức tối thiểu tham khảo khoảng ${vnd(a.shortfall)}. Dưới đây là phương án tối giản chỉ gồm các món cơ bản; bạn có thể dùng món thay thế hoặc bỏ bớt món tùy nếp nhà.</p>` : ''}
        <div class="table-scroll"><table class="items">
          <thead><tr><th>Món</th><th>Mức cần thiết</th><th class="num">Số lượng</th><th class="num">Giá tham khảo</th></tr></thead>
          <tbody>${a.items.map((i) => `<tr><td>${esc(i.name)}${i.substitute ? `<div class="small muted">Có thể thay: ${esc(i.substitute)}</div>` : ''}</td><td>${needTag(i.necessity)}</td><td class="num">${i.qty} ${esc(i.unit)}</td><td class="num">${i.total ? vnd(i.total) : '—'}<div class="small muted">${i.tier}</div></td></tr>`).join('')}
          ${a.skipped.map((i) => `<tr class="optional"><td>${esc(i.name)}<div class="small">Chưa đưa vào vì vượt ngân sách</div></td><td>${needTag('nen-co')}</td><td></td><td class="num">${vnd(i.price)}</td></tr>`).join('')}
          ${a.suggestions.map((i) => `<tr class="optional"><td>${esc(i.name)}</td><td>${needTag('tuy-chon')}</td><td></td><td class="num">${vnd(i.price)}</td></tr>`).join('')}
          </tbody></table></div>
        <p class="source">Giá tham khảo ${regionInline(plan.region_name)}, cập nhật ${dateVN(a.items[0]?.price_updated_at)}. Giá thực tế thay đổi theo mùa lễ và nơi mua.</p>
      </section>
      <section class="block" id="chuan-bi"><h2>Chuẩn bị</h2>
        <ul><li>Mua hoa, trái cây trước 1 ngày để còn tươi; món mặn nấu buổi sáng ngày cúng.</li><li>Lau dọn bàn thờ, thay nước, chuẩn bị bát đũa${a.trays > 1 ? ` cho ${a.trays} mâm` : ''}.</li>${r.slug === 'cung-gio' ? '<li>Nếu nhà làm lễ tiên thường, chuẩn bị mâm nhỏ vào chiều hôm trước.</li>' : ''}</ul>
      </section>
      <section class="block" id="bay-mam"><h2>Cách bày mâm</h2>
        <div class="tray" aria-hidden="true"><div>Mâm ngũ quả</div><div class="center">Bát hương</div><div>Bình hoa</div><div>Nến</div><div>Mâm cỗ</div><div>Nến</div></div>
        <p>${esc(r.tray_layout)}</p>
      </section>
      <section class="block" id="trinh-tu"><h2>Trình tự</h2><ol class="steps">${plan.variant.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></section>
      <section class="block" id="van-khan"><h2>Văn khấn</h2>
        ${plan.prayer ? `<details class="fold"><summary>Xem “${esc(plan.prayer.title)}”</summary><div class="prayer">${prayerHtml(plan.prayer.content)}</div></details><p class="source">${esc(plan.prayer.source)} <a href="/van-khan/${plan.prayer.slug}">Mở trang văn khấn để điền thông tin và in</a></p>` : '<p class="muted">Chưa có văn khấn đã kiểm duyệt cho dịp này.</p>'}
      </section>
      <section class="block" id="ngan-sach"><h2>Ngân sách</h2>
        <div class="row" style="align-items:center;gap:28px;margin-bottom:12px">
          <div><span class="small muted">Dự kiến</span><div class="bignum">${vnd(a.total)}</div></div>
          ${a.budget ? `<div><span class="small muted">Ngân sách của bạn</span><div class="bignum">${vnd(a.budget)}</div></div>` : ''}
          <div><span class="small muted">Mức tiết kiệm nhất</span><div class="bignum">${vnd(a.min_cost)}</div></div>
        </div>
        <div class="budget-bar" role="img" aria-label="Phân bổ ngân sách theo nhóm">${a.by_group.map((g, i) => `<span style="width:${a.total ? (g.value / a.total) * 100 : 0}%;background:${colors[i % colors.length]}"></span>`).join('')}</div>
        <div class="legend">${a.by_group.map((g, i) => `<span><i style="background:${colors[i % colors.length]}"></i>${esc(g.name)}: ${vnd(g.value)}</span>`).join('')}</div>
      </section>
      <section class="block" id="noi-mua"><h2>Nơi mua gần bạn</h2>
        ${plan.suppliers.length ? `<div class="grid g2">${plan.suppliers.map((s) => supplierCard(s, { extra: `<p class="small">${s.covers ? `Có bán ${s.covers}/${plan.need_count} món bạn cần` : ''}${s.tray ? `${s.covers ? '. ' : ''}Có “${esc(s.tray.name)}”, ${vnd(s.tray.price_low)}` : ''}</p>` })).join('')}</div>` : `<p class="muted">Chưa có cửa hàng đã xác minh ở ${regionInline(plan.region_name)}. <a href="/nha-cung-cap">Xem danh bạ</a>.</p>`}
      </section>
      <div class="panel tint" style="margin:24px 0"><h3>Còn thắc mắc?</h3><form action="/hoi-dap" method="get" class="row"><div class="field" style="margin:0"><label for="ask2" class="sr-only">Câu hỏi</label><input id="ask2" name="q" type="text" placeholder="Ví dụ: nhà không có bàn thờ thì bày ở đâu?"></div><input type="hidden" name="loai" value="${r.slug}"><button class="btn" type="submit">Hỏi trợ lý</button></form></div>
      <p>${reportButton('ritual', r.slug)}</p>
    </div>
  </div>
</div>`;
  return layout({ title: `Kế hoạch ${r.name.toLowerCase()}`, path: '/tim-kiem', body, page: 'search', data: { plan: planData }, noindex: !!q });
}

function prayerHtml(text) {
  return esc(text).replace(/\{([^}]+)\}/g, '<span class="slot">{$1}</span>');
}

// ---------- 3. Khám phá nghi lễ ----------
async function explore(req, url) {
  const c = await C.catalog();
  const cat = url.searchParams.get('loai') || '';
  const kw = url.searchParams.get('tu-khoa') || '';
  const { normalize } = require('../lib/text');
  let list = c.rituals;
  if (cat) list = list.filter((r) => r.category === cat);
  if (kw) list = list.filter((r) => normalize(r.name + ' ' + r.summary).includes(normalize(kw)));
  const cats = [...new Set(c.rituals.map((r) => r.category))];
  const now = new Date();
  const withNext = list.map((r) => ({ ...r, next: C.nextDateOf(r, now) }));
  const body = `<div class="wrap">
  <div class="page-head">${crumbs([['/', 'Trang chủ'], ['', 'Khám phá nghi lễ']])}<h1>Khám phá nghi lễ</h1><p>Hướng dẫn theo từng dịp, có khác biệt giữa ba miền và ghi rõ nguồn tham khảo.</p></div>
  <form class="row" style="margin-bottom:12px" method="get"><div class="field" style="flex:2 1 260px"><label for="kw" class="sr-only">Tìm nghi lễ</label><input id="kw" type="search" name="tu-khoa" value="${esc(kw)}" placeholder="Tìm theo tên, ví dụ: rằm, nhập trạch"></div>${cat ? `<input type="hidden" name="loai" value="${esc(cat)}">` : ''}<button class="btn quiet" type="submit">Tìm</button></form>
  <div class="chips" style="margin-bottom:28px"><a class="chip${!cat ? ' on' : ''}" href="/nghi-le">Tất cả</a>${cats.map((x) => `<a class="chip${cat === x ? ' on' : ''}" href="/nghi-le?loai=${encodeURIComponent(x)}">${esc(x)}</a>`).join('')}</div>
  ${withNext.length ? `<div class="occasions">${withNext.map((r) => `<a class="occasion" href="/nghi-le/${r.slug}">${icon(CATEGORY_ICON[r.category] || 'lotus')}<h3>${esc(r.name)}</h3><p>${esc(r.summary)}</p><span class="meta">${r.next ? `Lần tới ${dateVN(r.next.date)}` : r.recurrence === 'once' ? 'Ngày do gia đình chọn' : ''}</span></a>`).join('')}</div>` : `<div class="empty"><h3>Chưa có nghi lễ phù hợp</h3><p>Thử từ khóa khác, hoặc <a href="/hoi-dap?q=${encodeURIComponent(kw)}">hỏi trợ lý</a>.</p></div>`}
</div>`;
  return layout({ title: 'Khám phá nghi lễ', path: '/nghi-le', body });
}

// ---------- 4. Chi tiết nghi lễ ----------
async function ritualDetail(req, url, slug) {
  const r = await C.ritualBySlug(slug);
  if (!r) return null;
  const variants = await C.variantsOf(r.id);
  const region = url.searchParams.get('vung') || 'nam';
  const diet = url.searchParams.get('an') || 'man';
  const v = C.pickVariant(variants, region, diet);
  const rows = await C.variantRows(v);
  const c = await C.catalog();
  const prayer = c.prayers.find((p) => p.id === r.prayer_id);
  const next = C.nextDateOf(r);
  const related = c.rituals.filter((x) => x.category === r.category && x.id !== r.id).slice(0, 3);
  const diets = [...new Set(variants.filter((x) => x.region === v.region).map((x) => x.diet))];
  const body = `<div class="wrap">
  <div class="page-head">${crumbs([['/', 'Trang chủ'], ['/nghi-le', 'Khám phá nghi lễ'], ['', r.name]])}
    <span class="tag">${esc(r.category)}</span>
    <h1 style="margin-top:10px">${esc(r.name)}</h1>
    <p>${esc(r.summary)}</p>
    ${next ? `<p class="small"><strong>Lần tới:</strong> ${WEEKDAY[next.date.getDay()]}, ${dateVN(next.date)} (âm lịch ${next.lunar.day}/${next.lunar.month})</p>` : ''}
    <div class="row" style="margin-top:12px"><a class="btn" href="/tim-kiem?loai=${r.slug}&vung=${v.region}&an=${v.diet}">Cá nhân hóa cho nhà tôi</a><button class="btn quiet" data-add-event data-ritual="${r.id}" data-title="${esc(r.name)}" data-lday="${r.lunar_day || ''}" data-lmonth="${r.lunar_month || ''}">${icon('calendar')}Thêm vào lịch</button><button class="btn quiet" onclick="window.print()">${icon('print')}In hướng dẫn</button></div>
  </div>
  <div class="chips" role="group" aria-label="Chọn vùng miền" style="margin-bottom:8px">${REGIONS.filter(([k]) => variants.some((x) => x.region === k)).map(([k, t]) => `<a class="chip${v.region === k ? ' on' : ''}" href="/nghi-le/${r.slug}?vung=${k}">${t}</a>`).join('')}
  ${diets.length > 1 ? diets.map((d) => `<a class="chip${v.diet === d ? ' on' : ''}" href="/nghi-le/${r.slug}?vung=${v.region}&an=${d}">${d === 'chay' ? 'Chay' : 'Mặn'}</a>`).join('') : ''}</div>
  <div class="split">
    <nav class="sticky" aria-label="Mục lục"><ul class="toc"><li><a href="#y-nghia">Ý nghĩa</a></li><li><a href="#le-vat">Lễ vật</a></li><li><a href="#bay-mam">Cách bày mâm</a></li><li><a href="#trinh-tu">Trình tự</a></li><li><a href="#van-khan">Văn khấn</a></li><li><a href="#hoi-dap">Câu hỏi thường gặp</a></li></ul></nav>
    <div>
      <section class="block" id="y-nghia"><h2>Ý nghĩa</h2><p>${esc(r.meaning)}</p><h3 style="font-size:1.05rem">Thời gian</h3><p>${esc(r.time_note)}</p></section>
      <section class="block" id="le-vat"><h2>Lễ vật ${regionInline(C.REGION_NAME[v.region])}</h2>
        <table class="items"><thead><tr><th>Món</th><th>Mức cần thiết</th><th>Ý nghĩa</th></tr></thead><tbody>
        ${rows.map((x) => `<tr><td><a href="/le-vat/${x.item.slug}">${esc(x.item.name)}</a></td><td>${needTag(x.necessity)}</td><td class="small">${esc(x.item.meaning)}</td></tr>`).join('')}</tbody></table>
        <div class="note" style="margin-top:16px"><strong>Khác biệt theo vùng và gia đình.</strong> ${variants.length > 1 ? `Nghi lễ này có ${variants.length} biến thể theo vùng miền và chay/mặn. ` : ''}Mỗi nhà có thể thêm bớt theo nếp riêng; không có một cách làm đúng duy nhất.</div>
      </section>
      <section class="block" id="bay-mam"><h2>Cách bày mâm</h2><div class="tray" aria-hidden="true"><div>Mâm ngũ quả</div><div class="center">Bát hương</div><div>Bình hoa</div><div>Nến</div><div>Mâm cỗ</div><div>Nến</div></div><p>${esc(r.tray_layout)}</p></section>
      <section class="block" id="trinh-tu"><h2>Trình tự</h2><ol class="steps">${v.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></section>
      <section class="block" id="van-khan"><h2>Văn khấn</h2>${prayer ? `<div class="prayer">${prayerHtml(prayer.content)}</div><p class="source">${esc(prayer.source)} <a href="/van-khan/${prayer.slug}">Điền thông tin nhà tôi</a></p>` : '<p class="muted">Chưa có văn khấn đã kiểm duyệt.</p>'}</section>
      <section class="block" id="hoi-dap"><h2>Câu hỏi thường gặp</h2>${(r.faq || []).length ? r.faq.map((f) => `<details class="fold"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('') : '<p class="muted">Chưa có câu hỏi. <a href="/hoi-dap?loai=' + r.slug + '">Hỏi trợ lý</a>.</p>'}</section>
      <p class="source">Nguồn: ${(r.sources || []).map((s) => (s.url ? `<a href="${esc(s.url)}">${esc(s.title)}</a>` : esc(s.title))).join('; ')}. Cập nhật ${dateVN(r.updated_at)}. ${reportButton('ritual', r.slug)}</p>
      ${related.length ? `<h2 style="margin-top:36px">Nghi lễ liên quan</h2><div class="grid g3">${related.map((x) => `<a class="card" href="/nghi-le/${x.slug}"><h3>${esc(x.name)}</h3><p>${esc(x.summary)}</p></a>`).join('')}</div>` : ''}
    </div>
  </div>
</div>`;
  return layout({ title: r.name, desc: r.summary, path: '/nghi-le', body });
}

// ---------- 5–6. Văn khấn ----------
async function prayers(req, url) {
  const c = await C.catalog();
  const occ = url.searchParams.get('dip') || '';
  const list = occ ? c.prayers.filter((p) => p.occasion === occ) : c.prayers;
  const occs = [...new Set(c.prayers.map((p) => p.occasion))];
  const body = `<div class="wrap narrow"><div class="page-head">${crumbs([['/', 'Trang chủ'], ['', 'Văn khấn']])}<h1>Văn khấn</h1><p>Các bài văn khấn tham khảo, có chỗ trống để điền thông tin gia đình trước khi in.</p></div>
  <div class="chips" style="margin-bottom:20px"><a class="chip${!occ ? ' on' : ''}" href="/van-khan">Tất cả</a>${occs.map((o) => `<a class="chip${occ === o ? ' on' : ''}" href="/van-khan?dip=${encodeURIComponent(o)}">${esc(o)}</a>`).join('')}</div>
  <div style="display:flex;flex-direction:column;gap:10px">${list.map((p) => `<a class="card" href="/van-khan/${p.slug}"><h3>${esc(p.title)}</h3><p class="small">${esc(p.occasion)}, áp dụng chung các miền</p></a>`).join('')}</div></div>`;
  return layout({ title: 'Văn khấn', path: '/nghi-le', body });
}
async function prayerDetail(req, url, slug) {
  const c = await C.catalog();
  const p = c.prayers.find((x) => x.slug === slug);
  if (!p) return null;
  const body = `<div class="wrap narrow"><div class="page-head">${crumbs([['/', 'Trang chủ'], ['/van-khan', 'Văn khấn'], ['', p.title]])}<h1>${esc(p.title)}</h1><p>${esc(p.occasion)}</p>
    <div class="row"><button class="btn" data-fill-prayer>Điền thông tin nhà tôi</button><button class="btn quiet" data-copy-prayer>Sao chép</button><button class="btn quiet" data-read-mode>Chế độ đọc</button><button class="btn quiet" onclick="window.print()">In</button></div></div>
  <div class="prayer" id="prayer-text" data-raw="${esc(p.content)}">${prayerHtml(p.content)}</div>
  <p class="source">${esc(p.source)} Thông tin bạn điền chỉ xử lý trên máy, không lưu lên hệ thống. ${reportButton('prayer', p.slug)}</p></div>`;
  return layout({ title: p.title, path: '/nghi-le', body, page: 'prayer' });
}

// ---------- 7–8. Bài viết ----------
async function articles(req, url) {
  const list = await db.select('articles', { eq: { status: 'published' }, order: '-published_at' });
  const cat = url.searchParams.get('muc') || '';
  const shown = cat ? list.filter((a) => a.category === cat) : list;
  const cats = [...new Set(list.map((a) => a.category))];
  const [top, ...rest] = shown;
  const body = `<div class="wrap"><div class="page-head">${crumbs([['/', 'Trang chủ'], ['', 'Bài viết']])}<h1>Câu chuyện văn hóa</h1><p>Ý nghĩa nghi lễ, phong tục vùng miền và chuyện gìn giữ nếp nhà.</p></div>
  <div class="chips" style="margin-bottom:24px"><a class="chip${!cat ? ' on' : ''}" href="/bai-viet">Tất cả</a>${cats.map((x) => `<a class="chip${cat === x ? ' on' : ''}" href="/bai-viet?muc=${encodeURIComponent(x)}">${esc(x)}</a>`).join('')}</div>
  ${top ? `<a class="card" href="/bai-viet/${top.slug}" style="padding:28px;margin-bottom:16px;background:var(--paper-2)"><span class="small muted">${esc(top.category)}</span><h2 style="margin:4px 0">${esc(top.title)}</h2><p style="font-size:1.05rem">${esc(top.excerpt)}</p></a>` : ''}
  <div class="grid g3">${rest.map((a) => `<a class="card" href="/bai-viet/${a.slug}"><span class="small muted">${esc(a.category)}</span><h3>${esc(a.title)}</h3><p>${esc(a.excerpt)}</p>${a.sponsored ? '<span class="tag sponsor">Tài trợ</span>' : ''}</a>`).join('')}</div></div>`;
  return layout({ title: 'Bài viết', path: '/nghi-le', body });
}
async function articleDetail(req, url, slug) {
  const a = await db.one('articles', { eq: { slug, status: 'published' } });
  if (!a) return null;
  const c = await C.catalog();
  const related = c.rituals.filter((r) => a.body.toLowerCase().includes(r.name.split(' (')[0].toLowerCase().replace('cúng ', ''))).slice(0, 2);
  const body = `<div class="wrap"><div class="article" style="margin:0 auto;padding:40px 0">${crumbs([['/', 'Trang chủ'], ['/bai-viet', 'Bài viết'], ['', a.title]])}
  <h1>${esc(a.title)}</h1><div class="meta">${esc(a.author)}, cập nhật ${dateVN(a.updated_at)}${a.sponsored ? ' <span class="tag sponsor">Tài trợ</span>' : ''}</div>
  ${a.body.split('\n\n').map((p) => `<p>${esc(p)}</p>`).join('')}
  <p class="source">Nguồn: bài viết mẫu, chờ biên tập viên bổ sung tài liệu tham khảo. ${reportButton('article', a.slug)}</p>
  ${related.length ? `<div class="panel tint" style="margin-top:24px"><h3>Chuẩn bị cho dịp này</h3>${related.map((r) => `<p><a href="/nghi-le/${r.slug}">${esc(r.name)}</a> <a class="btn small" style="margin-left:8px" href="/tim-kiem?loai=${r.slug}">Lên kế hoạch</a></p>`).join('')}</div>` : ''}
  </div></div>`;
  return layout({ title: a.title, desc: a.excerpt, path: '/nghi-le', body });
}

// ---------- 11–12. Lễ vật ----------
async function items(req, url) {
  const c = await C.catalog();
  const group = url.searchParams.get('nhom') || '';
  const region = url.searchParams.get('vung') || 'nam';
  const prices = await db.select('price_reference', { eq: { region } });
  const pb = Object.fromEntries(prices.map((p) => [p.item_id, p]));
  const groups = [...new Set(c.items.map((i) => i.group_name))];
  const list = group ? c.items.filter((i) => i.group_name === group) : c.items;
  const body = `<div class="wrap"><div class="page-head">${crumbs([['/', 'Trang chủ'], ['', 'Lễ vật']])}<h1>Danh mục lễ vật</h1><p>Ý nghĩa, cách dùng và giá tham khảo theo vùng. Giá ghi rõ ngày cập nhật vì thay đổi theo mùa lễ.</p></div>
  <div class="chips" style="margin-bottom:10px">${REGIONS.map(([k, t]) => `<a class="chip${region === k ? ' on' : ''}" href="/le-vat?vung=${k}${group ? `&nhom=${encodeURIComponent(group)}` : ''}">${t}</a>`).join('')}</div>
  <div class="chips" style="margin-bottom:24px"><a class="chip${!group ? ' on' : ''}" href="/le-vat?vung=${region}">Tất cả nhóm</a>${groups.map((g) => `<a class="chip${group === g ? ' on' : ''}" href="/le-vat?vung=${region}&nhom=${encodeURIComponent(g)}">${esc(g)}</a>`).join('')}</div>
  <div class="grid g4">${list.map((i) => `<a class="card" href="/le-vat/${i.slug}?vung=${region}"><span class="small muted">${esc(i.group_name)}</span><h3>${esc(i.name)}</h3><p class="small">${esc(i.meaning)}</p><div class="foot"><span>${pb[i.id] && pb[i.id].price_mid ? `${vnd(pb[i.id].price_low)} – ${vnd(pb[i.id].price_high)} / ${esc(i.unit)}` : 'Không tốn chi phí'}</span></div></a>`).join('')}</div></div>`;
  return layout({ title: 'Lễ vật', path: '/nha-cung-cap', body });
}
async function itemDetail(req, url, slug) {
  const c = await C.catalog();
  const it = c.items.find((i) => i.slug === slug);
  if (!it) return null;
  const [prices, products, sups, vis] = await Promise.all([db.select('price_reference', { eq: { item_id: it.id } }), db.select('supplier_products', { eq: { item_id: it.id, status: 'approved' } }), db.select('suppliers', { eq: { status: 'approved' } }), db.select('variant_items', { eq: { item_id: it.id } })]);
  const variants = await db.select('ritual_variants', { in: { id: [...new Set(vis.map((v) => v.variant_id))].concat([0]) } });
  const ritualIds = new Set(variants.map((v) => v.ritual_id));
  const usedIn = c.rituals.filter((r) => ritualIds.has(r.id));
  const sub = vis.find((v) => v.substitute_item_id);
  const subItem = sub ? c.itemById[sub.substitute_item_id] : null;
  const body = `<div class="wrap"><div class="page-head">${crumbs([['/', 'Trang chủ'], ['/le-vat', 'Lễ vật'], ['', it.name]])}<span class="tag">${esc(it.group_name)}</span><h1 style="margin-top:8px">${esc(it.name)}</h1><p>${esc(it.meaning)}</p></div>
  <div class="split right"><div>
    <h2>Giá tham khảo theo vùng</h2>
    <table class="items"><thead><tr><th>Vùng</th><th class="num">Tiết kiệm</th><th class="num">Phổ biến</th><th class="num">Chu đáo</th></tr></thead><tbody>
    ${REGIONS.map(([k, t]) => { const p = prices.find((x) => x.region === k); return p ? `<tr><td>${t}</td><td class="num">${vnd(p.price_low)}</td><td class="num">${vnd(p.price_mid)}</td><td class="num">${vnd(p.price_high)}</td></tr>` : ''; }).join('')}</tbody></table>
    <p class="source">Đơn vị: ${esc(it.unit)}. ${esc(prices[0]?.note || '')}, cập nhật ${dateVN(prices[0]?.updated_at)}.</p>
    ${subItem ? `<p class="note">Có thể thay bằng <a href="/le-vat/${subItem.slug}">${esc(subItem.name)}</a> nếu khó mua hoặc muốn tiết kiệm.</p>` : ''}
    <h2 style="margin-top:28px">Dùng trong các nghi lễ</h2>
    <div class="chips">${usedIn.map((r) => `<a class="chip" href="/nghi-le/${r.slug}">${esc(r.name)}</a>`).join('') || '<span class="muted">Chưa gắn với nghi lễ nào.</span>'}</div>
    <h2 style="margin-top:28px">Nơi bán</h2>
    ${products.length ? `<table class="items"><thead><tr><th>Cửa hàng</th><th>Khu vực</th><th class="num">Giá</th><th></th></tr></thead><tbody>${products.map((p) => { const s = sups.find((x) => x.id === p.supplier_id); return s ? `<tr><td><a href="/nha-cung-cap/${s.slug}">${esc(s.name)}</a> ${s.verified ? '<span class="tag verified">Đã xác minh</span>' : ''}</td><td>${esc(s.district)}, ${esc(s.province)}</td><td class="num">${vnd(p.price_low)}/${esc(p.unit)}</td><td><a class="btn small" href="https://zalo.me/${esc(s.zalo)}" target="_blank" rel="noopener" data-lead="${s.id}" data-channel="zalo">Zalo</a></td></tr>` : ''; }).join('')}</tbody></table>` : '<p class="muted">Chưa có cửa hàng nào đăng món này.</p>'}
  </div><aside><div class="panel"><h3>Thêm vào kế hoạch</h3><p class="small muted">Thêm món này vào kế hoạch đang chuẩn bị.</p><button class="btn" data-add-item="${it.id}" data-name="${esc(it.name)}" data-group="${esc(it.group_name)}" data-unit="${esc(it.unit)}" data-price="${prices.find((p) => p.region === 'nam')?.price_mid || 0}">Thêm vào kế hoạch</button></div></aside></div></div>`;
  return layout({ title: it.name, path: '/nha-cung-cap', body, page: 'item' });
}

// ---------- 13–14. Nhà cung cấp ----------
async function suppliers(req, url) {
  const all = await db.select('suppliers', { eq: { status: 'approved' }, order: 'id' });
  const products = await db.select('supplier_products', { eq: { status: 'approved' } });
  const province = url.searchParams.get('tinh') || '';
  const group = url.searchParams.get('nhom') || '';
  const verified = url.searchParams.get('xacminh') === '1';
  const delivery = url.searchParams.get('giao') === '1';
  const need = (url.searchParams.get('can') || '').split(',').filter(Boolean).map(Number);
  let list = all;
  if (province) list = list.filter((s) => s.province === province);
  if (group) list = list.filter((s) => (s.product_groups || []).includes(group));
  if (verified) list = list.filter((s) => s.verified);
  if (delivery) list = list.filter((s) => s.delivery_area && !/không giao/i.test(s.delivery_area));
  list = list.map((s) => ({ ...s, covers: need.length ? products.filter((p) => p.supplier_id === s.id && need.includes(p.item_id)).length : 0 }));
  if (need.length) list.sort((a, b) => b.covers - a.covers);
  const provinces = [...new Set(all.map((s) => s.province))];
  const groups = [...new Set(all.flatMap((s) => s.product_groups || []))];
  const first = list[0];
  const body = `<div class="wrap"><div class="page-head">${crumbs([['/', 'Trang chủ'], ['', 'Nơi bán lễ vật']])}<h1>Nơi bán lễ vật</h1><p>Cửa hàng hoa, trái cây, mâm cúng trọn gói và đồ thờ. Liên hệ trực tiếp qua Zalo hoặc điện thoại.</p></div>
  ${need.length ? `<p class="note">Đang lọc theo ${need.length} món còn thiếu trong kế hoạch của bạn. <a href="/nha-cung-cap">Bỏ lọc</a></p>` : ''}
  <form class="row panel" method="get" style="margin:16px 0 24px">
    <div class="field"><label for="tinh">Khu vực</label><select id="tinh" name="tinh"><option value="">Tất cả</option>${provinces.map((p) => `<option${p === province ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></div>
    <div class="field"><label for="nhom">Nhóm sản phẩm</label><select id="nhom" name="nhom"><option value="">Tất cả</option>${groups.map((g) => `<option${g === group ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select></div>
    <div class="field" style="flex:0 0 auto"><label class="check"><input type="checkbox" name="xacminh" value="1"${verified ? ' checked' : ''}>Đã xác minh</label><label class="check"><input type="checkbox" name="giao" value="1"${delivery ? ' checked' : ''}>Có giao hàng</label></div>
    ${need.length ? `<input type="hidden" name="can" value="${need.join(',')}">` : ''}
    <button class="btn quiet" type="submit">Lọc</button>
  </form>
  <div class="split right"><div>
    ${list.length ? `<div class="grid g2">${list.map((s) => supplierCard(s, { extra: need.length ? `<p class="small"><strong>Bán ${s.covers}/${need.length} món bạn cần</strong></p>` : `<p class="small">${(s.product_groups || []).map(esc).join(', ')}</p>` })).join('')}</div>` : `<div class="empty"><h3>Khu vực này chưa có cửa hàng</h3><p>Chúng tôi đang mở rộng mạng lưới. Bạn biết một cửa hàng uy tín? <a href="/ho-tro#lien-he">Gợi ý cho chúng tôi</a>.</p></div>`}
  </div><aside class="sticky">${first ? `<iframe class="map" title="Bản đồ ${esc(first.name)}" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${first.lng - 0.03}%2C${first.lat - 0.02}%2C${first.lng + 0.03}%2C${first.lat + 0.02}&layer=mapnik&marker=${first.lat}%2C${first.lng}"></iframe><p class="small muted">Bản đồ hiển thị ${esc(first.name)}. Mở từng cửa hàng để xem chỉ đường.</p>` : ''}</aside></div></div>`;
  return layout({ title: 'Nơi bán lễ vật', path: '/nha-cung-cap', body });
}
async function supplierDetail(req, url, slug) {
  const s = await db.one('suppliers', { eq: { slug, status: 'approved' } });
  if (!s) return null;
  const products = await db.select('supplier_products', { eq: { supplier_id: s.id, status: 'approved' }, order: 'id' });
  const byGroup = {};
  const c = await C.catalog();
  products.forEach((p) => { const g = p.kind === 'tray' ? 'Mâm cúng trọn gói' : c.itemById[p.item_id]?.group_name || 'Khác'; (byGroup[g] = byGroup[g] || []).push(p); });
  const oh = s.opening_hours || {};
  const body = `<div class="wrap"><div class="page-head">${crumbs([['/', 'Trang chủ'], ['/nha-cung-cap', 'Nơi bán'], ['', s.name]])}
    <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><h1 style="margin:0">${esc(s.name)}</h1>${s.verified ? `<span class="tag verified" title="Đã gọi điện và kiểm tra địa chỉ ngày ${dateVN(s.verified_at)}">Đã xác minh ${dateVN(s.verified_at)}</span>` : '<span class="tag">Chưa xác minh</span>'}</div>
    <p>${esc(s.type)}. ${esc(s.description || '')}</p>
    <div class="row actions"><a class="btn" href="https://zalo.me/${esc(s.zalo)}" target="_blank" rel="noopener" data-lead="${s.id}" data-channel="zalo">Nhắn Zalo</a><a class="btn quiet" href="tel:${esc(s.phone)}" aria-label="Gọi ${esc(s.phone)}" data-lead="${s.id}" data-channel="phone">${icon('phone')}${esc(s.phone)}</a><a class="btn quiet" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}" data-lead="${s.id}" data-channel="map">${icon('pin')}Chỉ đường</a><button class="btn quiet" data-fav="supplier" data-fav-id="${s.id}">${icon('heart')}Lưu</button></div>
  </div>
  <div class="split right"><div>
    <h2>Sản phẩm và dịch vụ</h2>
    ${Object.entries(byGroup).map(([g, ps]) => `<section class="menu-group"><h3>${esc(g)}</h3><ul class="menu-list">${ps.map((p) => `<li class="menu-item${p.in_stock ? '' : ' out'}">${productThumb(p, g === 'Mâm cúng trọn gói' ? g : c.itemById[p.item_id]?.group_name)}<div class="menu-info"><strong>${esc(p.name)}</strong>${p.components ? `<span class="small muted">Thành phần: ${esc(p.components)}</span>` : ''}${p.serves ? `<span class="small muted">Phù hợp ${p.serves} người${p.diet ? `, ${p.diet === 'chay' ? 'chay' : 'mặn'}` : ''}</span>` : ''}${p.in_stock ? '' : '<span class="tag bad">Tạm hết</span>'}</div><div class="menu-price">${vnd(p.price_low)}${p.price_high ? ` – ${vnd(p.price_high)}` : ''}<span class="small muted">/${esc(p.unit || '')}</span></div></li>`).join('')}</ul></section>`).join('')}
    <p class="source">Giá do cửa hàng cung cấp, cập nhật ${dateVN(products[0]?.updated_at)}. Đánh giá từ khách sẽ mở khi có giao dịch qua nền tảng. ${reportButton('supplier', s.slug)}</p>
  </div><aside class="panel">
    <h3>Thông tin</h3>
    <p><strong>Địa chỉ:</strong> ${esc(s.address)}, ${esc(s.district)}, ${esc(s.province)}</p>
    <p><strong>Giờ mở cửa:</strong><br>Thứ Hai – Thứ Bảy: ${esc(oh.mon_sat || '')}<br>Chủ nhật: ${esc(oh.sun || '')}<br><span class="small muted">${esc(oh.holiday || '')}</span></p>
    <p><strong>Giao hàng:</strong> ${esc(s.delivery_area || '')}</p>
    <iframe class="map" title="Bản đồ" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${s.lng - 0.01}%2C${s.lat - 0.007}%2C${s.lng + 0.01}%2C${s.lat + 0.007}&layer=mapnik&marker=${s.lat}%2C${s.lng}"></iframe>
  </aside></div></div>`;
  return layout({ title: s.name, path: '/nha-cung-cap', body });
}

// ---------- 33–36. Hỗ trợ ----------
function help() {
  const faq = [
    ['Dùng tìm kiếm và kế hoạch', [['Tôi có cần đăng nhập không?', 'Không. Bạn xem hướng dẫn và tạo kế hoạch tạm mà không cần tài khoản; chỉ khi lưu vào lịch hoặc chia sẻ mới cần đăng nhập.'], ['Giá trong kế hoạch lấy ở đâu?', 'Là giá tham khảo theo vùng, ghi rõ ngày cập nhật. Bạn có thể sửa thành giá thực tế trong checklist.']]],
    ['Lịch âm và nhắc nhở', [['Tháng nhuận thì sao?', 'Khi năm đó có tháng nhuận trùng tháng giỗ, hệ thống hỏi bạn xác nhận và nhớ lựa chọn cho các năm sau.'], ['Ngày 30 mà tháng thiếu?', 'Mặc định chuyển về ngày cuối tháng (29), bạn có thể đổi ngày cho năm đó.']]],
    ['Tài khoản và dữ liệu', [['Ai xem được ngày giỗ của nhà tôi?', 'Chỉ bạn. Người nhận link chia sẻ chỉ thấy checklist bạn chọn chia sẻ, mặc định ẩn tên người đã khuất.'], ['Xóa dữ liệu thế nào?', 'Vào Tài khoản, chọn Quyền riêng tư, bạn có thể tải toàn bộ dữ liệu hoặc xóa tài khoản.']]],
    ['Dành cho người bán', [['Đăng ký có mất phí không?', 'Miễn phí trong giai đoạn đầu. Gian hàng được hiển thị sau khi chúng tôi xác minh.']]],
  ];
  const body = `<div class="wrap narrow"><div class="page-head">${crumbs([['/', 'Trang chủ'], ['', 'Hỗ trợ']])}<h1>Câu hỏi thường gặp</h1></div>
  ${faq.map(([g, qs]) => `<h2 style="margin-top:28px">${g}</h2>${qs.map(([q, a]) => `<details class="fold"><summary>${q}</summary><p>${a}</p></details>`).join('')}`).join('')}
  <h2 id="lien-he" style="margin-top:36px">Liên hệ</h2>
  <form class="panel" data-contact><div class="field"><label for="ct-topic">Chủ đề</label><select id="ct-topic"><option>Góp ý nội dung</option><option>Gợi ý cửa hàng</option><option>Lỗi kỹ thuật</option><option>Hợp tác</option></select></div><div class="field"><label for="ct-msg">Nội dung</label><textarea id="ct-msg" rows="4" required></textarea></div><div class="field"><label for="ct-email">Email để chúng tôi trả lời</label><input id="ct-email" type="email"></div><button class="btn" type="submit">Gửi góp ý</button></form></div>`;
  return layout({ title: 'Hỗ trợ', path: '/ho-tro', body, page: 'help' });
}
function about() {
  const body = `<div class="wrap"><div class="article" style="margin:0 auto;padding:40px 0">${crumbs([['/', 'Trang chủ'], ['', 'Giới thiệu']])}<h1>Giữ nếp nhà, nhẹ việc chuẩn bị</h1>
  <p>Nhiều người trẻ lần đầu tự lo đám giỗ, lễ Rằm hay ngày về nhà mới mà không biết bắt đầu từ đâu. Nghi Lễ Việt gom hướng dẫn, lịch âm và danh sách lễ vật vào một chỗ, để việc chuẩn bị gọn hơn và gia đình có thêm thời gian cho nhau.</p>
  <h2>Nguyên tắc nội dung</h2><p>Mọi hướng dẫn đều ghi nguồn và ngày cập nhật. Chúng tôi ghi rõ khác biệt giữa các vùng và không khẳng định chỉ có một cách đúng. Không dùng thông điệp gây lo sợ để bán hàng; nội dung tài trợ luôn được gắn nhãn.</p>
  <h2>Trợ lý AI dùng thế nào</h2><p>Trợ lý chỉ trả lời dựa trên kho nội dung đã kiểm duyệt và luôn dẫn nguồn. Câu trả lời mới được biên tập viên xem lại trước khi trở thành câu trả lời chuẩn. Trợ lý không xem bói, tử vi hay chọn ngày tốt xấu.</p>
  <h2>Hợp tác</h2><p>Cửa hàng lễ vật muốn tham gia có thể <a href="/ban-hang/dang-ky">đăng ký bán hàng</a>. Chuyên gia văn hóa muốn góp ý nội dung, vui lòng <a href="/ho-tro#lien-he">liên hệ</a>.</p></div></div>`;
  return layout({ title: 'Giới thiệu', path: '/gioi-thieu', body });
}
const POLICIES = {
  'quyen-rieng-tu': ['Chính sách quyền riêng tư', [['Dữ liệu chúng tôi thu thập', 'Email đăng nhập, khu vực sống, ngày giỗ và ghi chú nếp nhà bạn tự nhập, kế hoạch và checklist, lượt bấm liên hệ cửa hàng.'], ['Mục đích sử dụng', 'Để nhắc lịch, gợi ý kế hoạch phù hợp nếp nhà và cải thiện nội dung. Không bán dữ liệu, không dùng thông tin gia đình cho quảng cáo.'], ['Quyền của bạn', 'Theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15, bạn có quyền được biết, đồng ý, truy cập, chỉnh sửa, yêu cầu xóa và rút lại sự đồng ý. Thực hiện trong mục Tài khoản > Quyền riêng tư.'], ['Lưu trữ', 'Dữ liệu lưu trên máy chủ Supabase (Singapore), mỗi tài khoản chỉ đọc được dữ liệu của chính mình.']]],
  'dieu-khoan': ['Điều khoản sử dụng', [['Nội dung tham khảo', 'Hướng dẫn nghi lễ mang tính tham khảo; mỗi gia đình tự quyết định cách làm theo nếp riêng.'], ['Giá và cửa hàng', 'Giá là giá tham khảo. Giao dịch với cửa hàng là thỏa thuận trực tiếp giữa bạn và cửa hàng.']]],
  'nguoi-ban': ['Điều khoản người bán', [['Thông tin minh bạch', 'Giá, thành phần, số lượng, khu vực phục vụ và điều kiện giao hàng phải đúng thực tế.'], ['Xác minh', 'Gian hàng chỉ hiển thị sau khi được xác minh; thông tin sai lệch có thể bị tạm ẩn.']]],
  'noi-dung': ['Chính sách nội dung và quảng cáo', [['Phân biệt rõ', 'Nội dung tài trợ luôn có nhãn “Tài trợ” và không xen vào phần hướng dẫn nghi lễ.'], ['Trợ lý AI', 'Câu trả lời của trợ lý dựa trên kho nội dung đã kiểm duyệt, có nguồn; câu trả lời chưa duyệt được ghi rõ là tham khảo.']]],
};
function policy(req, url, kind) {
  const p = POLICIES[kind];
  if (!p) return null;
  const body = `<div class="wrap"><div class="split" style="padding:40px 0"><nav class="sticky"><ul class="toc">${Object.entries(POLICIES).map(([k, v]) => `<li><a href="/chinh-sach/${k}"${k === kind ? ' style="color:var(--ink);border-left-color:var(--copper)"' : ''}>${v[0]}</a></li>`).join('')}</ul></nav>
  <div class="article">${crumbs([['/', 'Trang chủ'], ['', p[0]]])}<h1>${p[0]}</h1><div class="meta">Hiệu lực từ 01/12/2026. Bản nháp – cần người có chuyên môn pháp lý xem lại trước khi ra mắt.</div>${p[1].map(([h, t]) => `<h2>${h}</h2><p>${t}</p>`).join('')}</div></div></div>`;
  return layout({ title: p[0], path: '/chinh-sach', body });
}
function notFound(code = 404) {
  const body = `<div class="wrap narrow" style="padding:72px 20px;text-align:center"><h1>${code === 404 ? 'Không tìm thấy trang này' : 'Hệ thống đang gặp lỗi'}</h1><p class="muted">${code === 404 ? 'Đường dẫn có thể đã thay đổi. Bạn thử tìm nghi lễ cần chuẩn bị:' : `Mã lỗi ${code}. Bạn thử tải lại trang; nếu vẫn lỗi, hãy báo cho chúng tôi kèm mã này.`}</p>
  ${code === 500 ? '<p><button class="btn" onclick="location.reload()">Thử lại</button></p>' : ''}
  <form action="/tim-kiem" class="row" style="justify-content:center;margin:20px 0"><div class="field" style="max-width:360px"><input name="q" type="search" placeholder="Ví dụ: cúng rằm tháng Giêng" aria-label="Tìm nghi lễ"></div><button class="btn" type="submit">Tìm</button></form>
  <p><a href="/">Trang chủ</a> &nbsp; <a href="/nghi-le">Khám phá nghi lễ</a> &nbsp; <a href="/lich">Lịch nghi lễ</a></p></div>`;
  return layout({ title: code === 404 ? 'Không tìm thấy' : 'Lỗi', body, noindex: true });
}

module.exports = { home, search, explore, ritualDetail, prayers, prayerDetail, articles, articleDetail, items, itemDetail, suppliers, supplierDetail, help, about, policy, notFound, prayerHtml };
