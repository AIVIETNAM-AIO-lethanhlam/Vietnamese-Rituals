/* Các trang phía trình duyệt. Mỗi hàm nhận vùng #app và vẽ nội dung theo dữ liệu của người dùng. */
(function () {
  const { API, Auth, $, $$, esc, vnd, isoDate, dateVN, WEEKDAY, LUNAR_MONTH, REGION, today, daysBetween, pageData, post, toast, dialog, formData, loginPrompt, nextOfEvent, lunarText, eventDialog, createPlanFrom, stateHolidays, customaryOn, RECURRENCE_TEXT, remindLabel } = window.App;
  const app = () => $('#app');
  const qs = (k) => new URLSearchParams(location.search).get(k);
  const STATUS_LABEL = { 'can-mua': 'Cần mua', 'da-mua': 'Đã mua', 'da-co': 'Đã có' };
  const NEXT_STATUS = { 'can-mua': 'da-mua', 'da-mua': 'da-co', 'da-co': 'can-mua' };
  const TICK = { 'can-mua': '', 'da-mua': '✓', 'da-co': '•' };
  const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const ROLE = { user: 'Người dùng', seller: 'Người bán', editor: 'Biên tập viên', admin: 'Quản trị' };

  const Pages = {};

  // ================= Trang chủ: thêm ngày giỗ của gia đình vào "Dịp lễ sắp tới" =================
  Pages.home = async () => {
    if (!Auth.user) return;
    const evs = await API.select('events', { eq: { user_id: Auth.user.id } }).catch(() => []);
    const mine = evs.map((e) => ({ e, n: nextOfEvent(e) })).filter((x) => x.n).sort((a, b) => a.n.date - b.n.date)[0];
    const box = $('[data-upcoming]');
    if (mine && box) {
      const left = daysBetween(today(), mine.n.date);
      box.firstElementChild.outerHTML = `<div style="background:var(--paper-2)"><span class="muted small">Gia đình bạn</span><h3 style="margin:0">${esc(mine.e.title)}</h3><span class="when">${dateVN(mine.n.date).slice(0, 5)}</span><span class="small muted">${lunarText(mine.n.date)}</span><span class="left">${left === 0 ? 'Hôm nay' : `Còn ${left} ngày`}</span><a class="btn small quiet" href="/so-tay">Mở sổ tay</a></div>`;
    }
  };

  // ================= 2. Kết quả tìm kiếm =================
  Pages.search = async () => {
    const data = pageData();
    $$('[data-chip-edit]').forEach((chip) => {
      chip.setAttribute('role', 'button');
      chip.tabIndex = 0;
      const open = async () => {
        const k = chip.dataset.chipEdit;
        const label = k === 'nguoi' ? 'Số người' : 'Ngân sách (đồng)';
        const { value, form } = await dialog(label, `<div class="field"><label for="ce">${label}</label><input id="ce" name="v" type="number" min="${k === 'nguoi' ? 1 : 0}" step="${k === 'nguoi' ? 1 : 10000}" value="${esc(chip.dataset.value)}"></div>${k === 'ngansach' ? '<p class="hint">Để trống nếu chưa có ngân sách cụ thể.</p>' : ''}`, [{ label: 'Hủy', value: null }, { label: 'Cập nhật', value: 'ok', primary: true }]);
        if (!value) return;
        const u = new URL(location.href);
        const v = formData(form).v;
        v ? u.searchParams.set(k, v) : u.searchParams.delete(k);
        location.href = u.toString();
      };
      chip.addEventListener('click', open);
      chip.addEventListener('keydown', (e) => e.key === 'Enter' && open());
    });
    const btn = $('[data-create-plan]');
    if (btn && data.plan) btn.addEventListener('click', async () => {
      if (!Auth.user) {
        localStorage.setItem('pendingPlan', JSON.stringify(data.plan));
        location.href = '/dang-nhap?next=' + encodeURIComponent('/ke-hoach/moi');
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Đang tạo kế hoạch…';
      const plan = await createPlanFrom(data.plan);
      location.href = '/ke-hoach/' + plan.id;
    });
  };

  // ================= 6. Văn khấn: điền thông tin, sao chép, chế độ đọc =================
  Pages.prayer = async () => {
    const box = $('#prayer-text');
    const raw = box.dataset.raw;
    let filled = raw;
    const render = () => (box.innerHTML = esc(filled).replace(/\{([^}]+)\}/g, '<span class="slot">{$1}</span>'));
    $('[data-fill-prayer]').addEventListener('click', async () => {
      const slots = [...new Set([...raw.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]))];
      const l = Lunar.solarToLunar(new Date().getDate(), new Date().getMonth() + 1, new Date().getFullYear());
      const defaults = { 'ngày': l.day, 'tháng': l.month, 'năm': Lunar.yearName(l.year) };
      const { value, form } = await dialog('Điền thông tin nhà tôi', slots.map((s, i) => `<div class="field"><label for="sl${i}">${esc(s)}</label><input id="sl${i}" name="${esc(s)}" value="${esc(defaults[s] ?? '')}"></div>`).join('') + '<p class="hint">Ngày tháng mặc định theo âm lịch hôm nay. Thông tin chỉ xử lý trên máy của bạn.</p>', [{ label: 'Hủy', value: null }, { label: 'Điền vào bài', value: 'ok', primary: true }]);
      if (!value) return;
      const f = formData(form);
      filled = raw.replace(/\{([^}]+)\}/g, (m, k) => (f[k] ? f[k] : m));
      render();
    });
    $('[data-copy-prayer]').addEventListener('click', async () => { await navigator.clipboard.writeText(filled); toast('Đã sao chép bài văn khấn'); });
    $('[data-read-mode]').addEventListener('click', () => (box.requestFullscreen ? box.requestFullscreen() : null));
  };

  // ================= Hỗ trợ: gửi góp ý =================
  Pages.help = async () => {
    $('[data-contact]').addEventListener('submit', async (e) => {
      e.preventDefault();
      await post('/api/report', { type: 'contact', id: $('#ct-email').value || 'an-danh', reason: $('#ct-topic').value, detail: $('#ct-msg').value });
      e.target.reset();
      toast('Đã gửi góp ý. Cảm ơn bạn!');
    });
  };

  // ================= 12. Chi tiết lễ vật: thêm vào kế hoạch =================
  Pages.item = async () => {
    const b = $('[data-add-item]');
    b.addEventListener('click', async () => {
      if (!Auth.user) return (location.href = '/dang-nhap?next=' + encodeURIComponent(location.pathname));
      const plans = await API.select('plans', { eq: { user_id: Auth.user.id, status: 'active' }, order: '-created_at' });
      if (!plans.length) return toast('Bạn chưa có kế hoạch nào đang chuẩn bị.');
      const { value, form } = await dialog('Thêm vào kế hoạch', `<div class="field"><label for="pl">Kế hoạch</label><select id="pl" name="plan">${plans.map((p) => `<option value="${p.id}">${esc(p.title)}${p.event_date ? ` (${dateVN(p.event_date)})` : ''}</option>`).join('')}</select></div><div class="field"><label for="qt">Số lượng</label><input id="qt" name="qty" type="number" min="1" value="1"></div>`, [{ label: 'Hủy', value: null }, { label: 'Thêm món', value: 'ok', primary: true }]);
      if (!value) return;
      const f = formData(form);
      await API.insert('plan_items', { plan_id: f.plan, item_id: Number(b.dataset.addItem), name: b.dataset.name, group_name: b.dataset.group, unit: b.dataset.unit, qty: Number(f.qty), unit_price: Number(b.dataset.price) || null, necessity: 'nen-co', status: 'can-mua', sort: 999 });
      toast('Đã thêm vào kế hoạch');
    });
  };

  // ================= 9. Trợ lý AI =================
  Pages.ask = async () => {
    const el = app();
    const SUGGEST = ['Cúng ông Táo ngày nào?', 'Mâm ngũ quả miền Nam gồm những gì?', 'Người mất tháng nhuận thì giỗ tháng nào?', 'Lễ nhập trạch cần chuẩn bị gì?', 'Vì sao miền Nam kiêng chuối trên mâm ngũ quả?', 'Thả cá chép ở đâu sau lễ ông Táo?'];
    el.innerHTML = `<div class="split right"><div><div class="chat" id="chat" aria-live="polite"><div class="empty" id="chat-empty"><h3>Bạn muốn tìm hiểu điều gì?</h3><div class="examples" style="justify-content:center">${SUGGEST.map((s) => `<button type="button" data-s>${esc(s)}</button>`).join('')}</div></div></div>
      <form class="chat-input" id="chat-form"><label for="chat-q" class="sr-only">Câu hỏi</label><input id="chat-q" type="text" maxlength="500" placeholder="Hỏi về phong tục, lễ vật, cách cúng…" autocomplete="off" required><button class="btn" type="submit">Gửi</button></form><p class="small muted" id="chat-left"></p></div>
      <aside class="sticky"><div class="panel"><h3>Nguồn đang trích</h3><div id="chat-sources" class="small muted">Câu trả lời sẽ ghi nguồn ở đây.</div></div><div class="panel tint" style="margin-top:12px"><h3>Cần danh sách lễ vật và ngân sách?</h3><p class="small">Dùng công cụ lập kế hoạch để có checklist cụ thể.</p><a class="btn small" href="/tim-kiem">Lên kế hoạch</a></div></aside></div>`;
    const chat = $('#chat');
    const ritual = qs('loai');
    const STATUS = { verified: ['', ''], pending: ['pending', 'Tham khảo – chưa được biên tập viên duyệt'], 'no-source': ['bad', 'Chưa có nguồn'], refused: ['bad', 'Ngoài phạm vi'] };
    const renderBlocks = (blocks) => (blocks || []).map((b) => (b.type === 'list' ? `<ul>${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : b.type === 'link' ? `<p><a class="btn small quiet" href="${esc(b.url)}">${esc(b.text)}</a></p>` : `<p>${esc(b.text).replace(/\[(\d+)\]/g, '<sup>[$1]</sup>')}</p>`)).join('');
    async function ask(q) {
      $('#chat-empty')?.remove();
      chat.insertAdjacentHTML('beforeend', `<div class="msg user">${esc(q)}</div><div class="msg bot" id="pending"><div class="skeleton" style="width:220px"></div></div>`);
      try {
        const r = await post('/api/ask', { question: q, ritual, loggedIn: !!Auth.user });
        const [cls, label] = STATUS[r.status] || ['', ''];
        $('#pending').outerHTML = `<div class="msg bot">${renderBlocks(r.answer.blocks)}${r.sources?.length ? `<p class="small">Nguồn: ${r.sources.map((s, i) => `[${i + 1}] <a href="${esc(s.url)}">${esc(s.title)}</a>`).join('; ')}</p>` : ''}<div class="msg-meta">${label ? `<span class="tag ${cls}">${label}</span>` : ''}${r.answer_id ? `<button class="linkish" data-fb="1" data-id="${r.answer_id}">Hữu ích</button><button class="linkish" data-fb="0" data-id="${r.answer_id}">Chưa đúng</button>` : ''}</div></div>`;
        $('#chat-sources').innerHTML = r.sources?.length ? r.sources.map((s, i) => `<p>[${i + 1}] <a href="${esc(s.url)}">${esc(s.title)}</a></p>`).join('') : 'Không có nguồn cho câu trả lời này.';
        if (r.left !== undefined && !Auth.user) $('#chat-left').textContent = `Còn ${r.left} lượt hỏi hôm nay. Đăng nhập để hỏi không giới hạn.`;
      } catch (e) {
        $('#pending').outerHTML = `<div class="msg bot"><p>${esc(e.message)}</p></div>`;
      }
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }
    $('#chat-form').addEventListener('submit', (e) => { e.preventDefault(); const q = $('#chat-q').value.trim(); if (q) { $('#chat-q').value = ''; ask(q); } });
    el.addEventListener('click', async (e) => {
      const s = e.target.closest('[data-s]');
      if (s) ask(s.textContent);
      const fb = e.target.closest('[data-fb]');
      if (fb) { await post('/api/feedback', { id: fb.dataset.id, helpful: fb.dataset.fb === '1' }); fb.parentElement.querySelectorAll('[data-fb]').forEach((x) => x.remove()); toast('Cảm ơn bạn đã góp ý'); }
    });
    if (qs('q')) ask(qs('q'));
  };

  // ================= 10. Lịch nghi lễ =================
  Pages.calendar = async () => {
    const el = app();
    const { rituals, allRituals } = pageData();
    let cur = new Date(today().getFullYear(), today().getMonth(), 1);
    let events = Auth.user ? await API.select('events', { eq: { user_id: Auth.user.id } }) : [];
    const show = { sys: true, gov: true, monthly: false, fam: true };
    const picker = { open: false, year: cur.getFullYear() };
    function eventsOn(d) {
      const l = Lunar.solarToLunar(d.getDate(), d.getMonth() + 1, d.getFullYear());
      const out = [];
      if (show.gov) stateHolidays(d, l).forEach((name) => out.push({ kind: 'gov', name }));
      if (show.sys) customaryOn(d, rituals, l).forEach((r) => out.push({ kind: 'sys', name: r.name, slug: r.slug }));
      if (show.monthly && (l.day === 1 || l.day === 15) && !out.some((o) => o.slug === 'mung-mot-ram')) out.push({ kind: 'sys', name: l.day === 1 ? 'Mùng Một' : 'Rằm', slug: 'mung-mot-ram' });
      if (show.fam) events.forEach((e) => { const n = nextOfEvent(e, new Date(d.getFullYear(), d.getMonth(), d.getDate())); if (n && n.date.getTime() === d.getTime()) out.push({ kind: 'fam', name: e.title, ev: e }); });
      return { l, out };
    }
    const KIND_TEXT = { gov: 'Ngày nghỉ lễ (Nhà nước)', sys: 'Lễ theo phong tục', fam: 'Sự kiện gia đình' };
    function render() {
      const y = cur.getFullYear(), m = cur.getMonth();
      const start = new Date(y, m, 1 - ((new Date(y, m, 1).getDay() + 6) % 7));
      const cells = [];
      for (let i = 0; i < 42; i++) {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        const { l, out } = eventsOn(d);
        const isToday = d.getTime() === today().getTime();
        const kinds = new Set(out.map((o) => o.kind));
        const hl = kinds.has('gov') ? ' hl-gov' : kinds.has('sys') ? ' hl-sys' : kinds.has('fam') ? ' hl-fam' : '';
        cells.push(`<button class="day${d.getMonth() !== m ? ' other' : ''}${isToday ? ' today' : ''}${hl}" data-date="${isoDate(d)}" aria-label="${dateVN(d)}${isToday ? ' (hôm nay)' : ''}, âm lịch ${l.day}/${l.month}${out.length ? ', ' + out.map((o) => o.name).join(', ') : ''}"><span class="day-top"><span class="d">${d.getDate()}</span></span><span class="l${l.day === 1 || l.day === 15 ? ' key' : ''}">${l.day === 1 ? `1/${l.month}${l.leap ? 'N' : ''}` : l.day}</span>${out.slice(0, 2).map((o) => `<span class="label ${o.kind}">${esc(o.name)}</span>`).join('')}${out.length > 2 ? `<span class="label more">+${out.length - 2}</span>` : ''}</button>`);
      }
      const l1 = Lunar.solarToLunar(15, m + 1, y);
      const upcoming = [];
      for (let i = 0; i <= 90 && upcoming.length < 8; i++) {
        const d = new Date(today().getFullYear(), today().getMonth(), today().getDate() + i);
        eventsOn(d).out.filter((o) => !(o.kind === 'gov' && o.name.startsWith('Nghỉ Tết'))).forEach((o) => upcoming.length < 8 && upcoming.push({ ...o, d }));
      }
      el.innerHTML = `
        <div class="cal-head">
          <div class="mp">
            <button type="button" class="mp-btn" data-mp aria-haspopup="dialog" aria-expanded="${picker.open}"><span class="mp-month">Tháng ${m + 1}</span><span class="mp-year-label">${y}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
            <div class="mp-pop" role="dialog" aria-label="Chọn tháng và năm"${picker.open ? '' : ' hidden'}>
              <div class="mp-yearbar"><button type="button" class="mp-arrow" data-yr="-1" aria-label="Năm trước">‹</button><strong>${picker.year}</strong><button type="button" class="mp-arrow" data-yr="1" aria-label="Năm sau">›</button></div>
              <div class="mp-grid">${Array.from({ length: 12 }, (_, k) => `<button type="button" data-pm="${k}" class="${picker.year === y && k === m ? 'on' : ''}${picker.year === today().getFullYear() && k === today().getMonth() ? ' now' : ''}"${picker.year === y && k === m ? ' aria-current="true"' : ''}>Th ${k + 1}</button>`).join('')}</div>
              <div class="mp-foot"><button type="button" class="linkish small" data-mp-today>Về tháng hiện tại</button></div>
            </div>
          </div>
          <span class="muted small">Tháng ${LUNAR_MONTH[l1.month - 1]} năm ${Lunar.yearName(l1.year)} (âm lịch)</span>
        </div>
        <div class="split right cal-layout">
          <div class="chips"><label class="chip"><input type="checkbox" data-show="sys"${show.sys ? ' checked' : ''}> Lễ phong tục</label><label class="chip"><input type="checkbox" data-show="gov"${show.gov ? ' checked' : ''}> Ngày nghỉ lễ</label><label class="chip"><input type="checkbox" data-show="monthly"${show.monthly ? ' checked' : ''}> Mùng Một & Rằm</label><label class="chip"><input type="checkbox" data-show="fam"${show.fam ? ' checked' : ''}> Gia đình</label></div>
          <div class="cal-side-top"><button class="btn small" data-new>+ Thêm sự kiện</button></div>
          <div><div class="cal">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((x) => `<div class="dow">${x}</div>`).join('')}${cells.join('')}</div>
            <div class="cal-legend small"><span><i class="sw gov"></i>Ngày nghỉ lễ do Nhà nước quy định</span><span><i class="sw sys"></i>Lễ theo phong tục</span><span><i class="sw fam"></i>Sự kiện gia đình</span><span><i class="sw today"></i>Hôm nay</span><span class="muted">Số nhỏ là ngày âm lịch.</span></div>
            <p class="small muted">Ngày nghỉ Tết và ngày nghỉ liền kề Quốc khánh cụ thể do Bộ Nội vụ công bố hằng năm.</p></div>
          <aside><div class="panel"><h3>Sắp tới</h3>${upcoming.length ? upcoming.map((u) => `<div class="event-row"><div class="date ${u.kind}"><strong>${u.d.getDate()}</strong><span>th ${u.d.getMonth() + 1}</span></div><div class="body"><strong>${esc(u.name)}</strong><div class="small muted">${WEEKDAY[u.d.getDay()]}, ${lunarText(u.d)}, ${daysBetween(today(), u.d) === 0 ? 'hôm nay' : `còn ${daysBetween(today(), u.d)} ngày`}</div>${u.kind === 'fam' ? `<button class="linkish small" data-edit="${u.ev.id}">Sửa</button> <a class="small" href="/tim-kiem?loai=${(allRituals.find((r) => r.id === u.ev.ritual_id) || {}).slug || 'cung-gio'}">Chuẩn bị</a>` : u.kind === 'sys' ? `<a class="small" href="/tim-kiem?loai=${u.slug}">Chuẩn bị</a>` : '<span class="small muted">Ngày nghỉ lễ</span>'}</div></div>`).join('') : '<p class="muted">Không có sự kiện trong 90 ngày tới.</p>'}</div>
          ${Auth.user ? `<div class="panel" style="margin-top:12px"><h3>Đồng bộ lịch</h3><p class="small">Tải file lịch (.ics) để thêm các ngày giỗ vào Google Calendar hoặc lịch điện thoại, đã tính sẵn ngày dương 3 năm tới.</p><button class="btn small quiet" data-ics>Tải file lịch</button></div>` : `<div class="panel tint" style="margin-top:12px"><h3>Lưu ngày giỗ của gia đình</h3><p class="small">Đăng nhập để thêm ngày giỗ theo âm lịch và nhận lời nhắc.</p><a class="btn small" href="/dang-nhap?next=/lich">Đăng nhập</a></div>`}
        </aside></div>`;
    }
    render();
    const openPicker = (open) => { picker.open = open; if (open) picker.year = cur.getFullYear(); render(); el.querySelector(open ? '.mp-grid .on, .mp-grid button' : '[data-mp]')?.focus(); };
    document.addEventListener('click', (e) => { if (picker.open && !e.target.closest('.mp')) openPicker(false); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && picker.open) openPicker(false); });
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-mp]')) return openPicker(!picker.open);
      const yr = e.target.closest('[data-yr]');
      if (yr) { picker.year += Number(yr.dataset.yr); render(); return el.querySelector(`[data-yr="${yr.dataset.yr}"]`)?.focus(); }
      const pm = e.target.closest('[data-pm]');
      if (pm) { cur = new Date(picker.year, Number(pm.dataset.pm), 1); return openPicker(false); }
      if (e.target.closest('[data-mp-today]')) { cur = new Date(today().getFullYear(), today().getMonth(), 1); return openPicker(false); }
      if (e.target.closest('[data-new]')) { const ev = await eventDialog({ date_type: 'lunar', recurrence: 'yearly', day: 1, month: 1 }, allRituals); if (ev) { events = await API.select('events', { eq: { user_id: Auth.user.id } }); render(); } return; }
      const ed = e.target.closest('[data-edit]');
      if (ed) { const ev = events.find((x) => x.id === ed.dataset.edit); const r = await eventDialog(ev, allRituals); if (r) { events = await API.select('events', { eq: { user_id: Auth.user.id } }); render(); } return; }
      const day = e.target.closest('[data-date]');
      if (day) {
        const d = new Date(day.dataset.date + 'T00:00:00');
        const { l, out } = eventsOn(d);
        const { value } = await dialog(`${WEEKDAY[d.getDay()]}, ${dateVN(d)}`, `<p><strong>Âm lịch:</strong> ngày ${l.day} tháng ${LUNAR_MONTH[l.month - 1]}${l.leap ? ' (nhuận)' : ''} năm ${Lunar.yearName(l.year)}</p>${out.length ? out.map((o) => `<div class="event-row"><div class="body"><strong>${esc(o.name)}</strong><div class="small">${KIND_TEXT[o.kind]}</div></div>${o.kind === 'gov' ? '' : `<a class="btn small quiet" href="/${o.kind === 'fam' ? 'tim-kiem?loai=cung-gio' : 'nghi-le/' + o.slug}">Xem hướng dẫn</a>`}</div>`).join('') : '<p class="muted">Không có sự kiện.</p>'}`, [{ label: 'Đóng', value: null }, { label: 'Thêm sự kiện ngày này', value: 'add', primary: true }]);
        if (value === 'add') { const ev = await eventDialog({ date_type: 'lunar', recurrence: 'yearly', day: l.day, month: l.month }, allRituals); if (ev) { events = await API.select('events', { eq: { user_id: Auth.user.id } }); render(); } }
        return;
      }
      if (e.target.closest('[data-ics]')) downloadIcs(events);
    });
    el.addEventListener('change', (e) => {
      const s = e.target.closest('[data-show]'); if (s) { show[s.dataset.show] = s.checked; render(); return; }
    });
  };
  function downloadIcs(events) {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nghi Le Viet//VI', 'CALSCALE:GREGORIAN'];
    const alarms = (e) => (e.remind_days || []).map((d) => `BEGIN:VALARM\nTRIGGER:-P${d}D\nACTION:DISPLAY\nDESCRIPTION:${e.title}\nEND:VALARM`);
    events.forEach((e) => {
      // Lặp theo dương lịch (tuần / tháng dương) dùng RRULE; theo âm lịch thì tính sẵn từng lần
      if (e.recurrence === 'weekly' || (e.recurrence === 'monthly' && e.date_type === 'solar')) {
        const n = nextOfEvent(e, today());
        if (!n) return;
        const ymd = isoDate(n.date).replace(/-/g, '');
        lines.push('BEGIN:VEVENT', `UID:${e.id}@nghilevet`, `DTSTART;VALUE=DATE:${ymd}`, `RRULE:FREQ=${e.recurrence === 'weekly' ? 'WEEKLY' : 'MONTHLY'}`, `SUMMARY:${e.title}`, ...alarms(e), 'END:VEVENT');
        return;
      }
      const count = e.recurrence === 'monthly' ? 24 : 3;
      let from = today();
      for (let i = 0; i < count; i++) {
        const n = nextOfEvent(e, from);
        if (!n) break;
        const ymd = isoDate(n.date).replace(/-/g, '');
        lines.push('BEGIN:VEVENT', `UID:${e.id}-${ymd}@nghilevet`, `DTSTART;VALUE=DATE:${ymd}`, `SUMMARY:${e.title} (${lunarText(n.date)})`, ...alarms(e), 'END:VEVENT');
        if (e.recurrence === 'once') break;
        from = new Date(n.date.getFullYear(), n.date.getMonth(), n.date.getDate() + 1);
      }
    });
    lines.push('END:VCALENDAR');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
    a.download = 'lich-nghi-le.ics';
    a.click();
  }

  // ================= 15. Checklist được chia sẻ =================
  Pages.shared = async () => {
    const el = app();
    const token = location.pathname.split('/').pop();
    const load = async () => post('/api/shared', { action: 'get', token });
    let d = await load();
    if (!d) { el.innerHTML = '<div class="empty" style="margin:40px 0"><h3>Link chia sẻ không còn hiệu lực</h3><p>Chủ kế hoạch có thể đã thu hồi link. Hãy hỏi lại người gửi.</p></div>'; return; }
    let me = localStorage.getItem('sharedName') || '';
    const render = () => {
      const items = d.items;
      const done = items.filter((i) => i.status !== 'can-mua').length;
      const left = d.plan.event_date ? daysBetween(today(), new Date(d.plan.event_date + 'T00:00:00')) : null;
      const groups = {};
      items.forEach((i) => (groups[i.group_name || 'Khác'] = groups[i.group_name || 'Khác'] || []).push(i));
      el.innerHTML = `<div class="narrow" style="padding:32px 0">
        <span class="tag">Checklist được chia sẻ</span><h1 style="margin-top:10px">${esc(d.plan.title)}</h1>
        <p>${d.plan.event_date ? `${dateVN(d.plan.event_date)} (${lunarText(new Date(d.plan.event_date + 'T00:00:00'))})${left >= 0 ? `, còn ${left} ngày` : ''}` : 'Chưa chọn ngày'}${d.plan.deceased_name ? `. Tưởng nhớ ${esc(d.plan.deceased_name)}` : ''}</p>
        <div class="progress" aria-label="Tiến độ"><span style="width:${items.length ? (done / items.length) * 100 : 0}%"></span></div><p class="small muted">Đã xong ${done}/${items.length} món${d.show_budget && d.plan.budget ? `. Ngân sách ${vnd(d.plan.budget)}` : ''}</p>
        ${Object.entries(groups).map(([g, its]) => `<div class="group-title">${esc(g)}</div>${its.map((i) => `<div class="item-row${i.status !== 'can-mua' ? ' done' : ''}"><button class="tick" data-status="${i.status}" data-id="${i.id}" ${d.can_check ? '' : 'disabled'} aria-label="${esc(i.name)}: ${STATUS_LABEL[i.status]}">${TICK[i.status]}</button><div><div class="name">${esc(i.name)}</div><div class="sub">${i.qty} ${esc(i.unit || '')}${i.assignee ? `, ${esc(i.assignee)} phụ trách` : ''}${i.checked_by ? `, ${esc(i.checked_by)} đã cập nhật` : ''}</div></div><span class="small muted">${STATUS_LABEL[i.status]}</span></div>`).join('')}`).join('')}
        <div class="panel tint" style="margin-top:28px"><h3>Nhà bạn cũng có ngày giỗ cần nhớ?</h3><p class="small">Tạo sổ tay để lưu ngày giỗ theo âm lịch và nhận lời nhắc mỗi năm.</p><a class="btn small" href="/so-tay">Tạo sổ tay cho nhà bạn</a></div></div>`;
    };
    render();
    el.addEventListener('click', async (e) => {
      const t = e.target.closest('.tick');
      if (!t || t.disabled) return;
      if (!me) {
        const { value, form } = await dialog('Bạn là ai?', '<div class="field"><label for="nm">Tên để cả nhà biết ai đã mua</label><input id="nm" name="n" required placeholder="Ví dụ: Anh Hai"></div>', [{ label: 'Bỏ qua', value: 'skip' }, { label: 'Lưu', value: 'ok', primary: true }]);
        if (value === 'ok') { me = formData(form).n; localStorage.setItem('sharedName', me); }
      }
      const next = NEXT_STATUS[t.dataset.status];
      await post('/api/shared', { action: 'set', token, item_id: t.dataset.id, status: next, by: me || null });
      d = await load();
      render();
    });
  };

  // ================= 16. Đăng nhập =================
  Pages.login = async () => {
    const el = app();
    const next = qs('next') || '/so-tay';
    if (Auth.user) {
      if (next === '/ke-hoach/moi' || localStorage.getItem('pendingPlan')) return (location.href = '/ke-hoach/moi');
      location.href = next;
      return;
    }
    el.innerHTML = `<div class="split right" style="padding:40px 0"><div class="narrow">
      <h1>Đăng nhập hoặc tạo tài khoản</h1><p class="muted">Đăng nhập bằng mật khẩu, hoặc nhận đường dẫn đăng nhập qua email (không cần mật khẩu).</p>
      ${window.App.CFG.demo ? '<div class="panel"><p>Bản chạy thử dùng tài khoản demo có sẵn dữ liệu mẫu.</p><button class="btn" data-demo-in>Vào bằng tài khoản demo</button></div>' : `
      <div class="panel">
      <form data-password><div class="field"><label for="pw-em">Email</label><input id="pw-em" type="email" required autocomplete="username" placeholder="ban@email.com"></div><div class="field"><label for="pw">Mật khẩu</label><input id="pw" type="password" required autocomplete="current-password" minlength="6"></div><button class="btn" style="width:100%" type="submit">Đăng nhập</button><p class="form-error small" role="alert" hidden></p></form>
      <p class="small muted" style="text-align:center;margin:14px 0">hoặc</p>
      <button class="btn quiet" style="width:100%" data-google>Tiếp tục với Google</button>
      <p class="small muted" style="text-align:center;margin:14px 0">hoặc nhận link đăng nhập qua email</p>
      <form data-email><div class="field"><label for="em">Email</label><input id="em" type="email" required autocomplete="email" placeholder="ban@email.com"></div><button class="btn quiet" style="width:100%" type="submit">Gửi link đăng nhập</button></form>
      <p class="hint">Khi đăng nhập, bạn đồng ý với <a href="/chinh-sach/dieu-khoan">điều khoản</a> và <a href="/chinh-sach/quyen-rieng-tu">chính sách quyền riêng tư</a>.</p></div>`}
    </div><aside class="panel tint"><h3>Có tài khoản, bạn sẽ</h3><ul><li>Được nhắc ngày giỗ theo âm lịch mỗi năm</li><li>Lưu nếp nhà để lần sau gợi ý đúng ý</li><li>Chia sẻ checklist cho anh chị em qua Zalo</li></ul></aside></div>`;
    $('[data-demo-in]')?.addEventListener('click', () => { localStorage.removeItem('demoOut'); location.href = localStorage.getItem('pendingPlan') ? '/ke-hoach/moi' : next; });
    $('[data-google]')?.addEventListener('click', () => Auth.signInGoogle(localStorage.getItem('pendingPlan') ? '/ke-hoach/moi' : next).catch((e) => toast(e.message)));
    $('[data-password]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('[data-password] .form-error'), btn = $('[data-password] button');
      err.hidden = true; btn.disabled = true;
      try {
        await Auth.signInPassword($('#pw-em').value.trim(), $('#pw').value);
        location.href = localStorage.getItem('pendingPlan') ? '/ke-hoach/moi' : next;
      } catch (er) { err.textContent = er.message; err.hidden = false; btn.disabled = false; }
    });
    $('[data-email]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await Auth.signInEmail($('#em').value, localStorage.getItem('pendingPlan') ? '/ke-hoach/moi' : next); el.innerHTML = `<div class="empty" style="margin:40px 0"><h3>Kiểm tra hộp thư của bạn</h3><p>Chúng tôi đã gửi link đăng nhập tới <strong>${esc($('#em')?.value || '')}</strong>. Mở link trên chính thiết bị này.</p></div>`; } catch (err) { toast(err.message); }
    });
  };

  // ================= 17. Sổ tay – tổng quan =================
  Pages.notebook = async () => {
    const el = app();
    if (!Auth.user) return loginPrompt(el, 'Sổ tay lưu ngày giỗ, kế hoạch và nếp nhà của riêng gia đình bạn.');
    const [events, plans, fam] = await Promise.all([API.select('events', { eq: { user_id: Auth.user.id } }), API.select('plans', { eq: { user_id: Auth.user.id }, order: 'event_date' }), API.one('family_profiles', { eq: { user_id: Auth.user.id } })]);
    const now = new Date();
    const l = Lunar.solarToLunar(now.getDate(), now.getMonth() + 1, now.getFullYear());
    const up = events.map((e) => ({ e, n: nextOfEvent(e) })).filter((x) => x.n && daysBetween(today(), x.n.date) <= 60).sort((a, b) => a.n.date - b.n.date);
    const active = plans.filter((p) => p.status === 'active');
    let first = '';
    if (up[0]) {
      const p = active.find((x) => x.event_id === up[0].e.id || (x.event_date && x.event_date === isoDate(up[0].n.date)));
      let prog = '';
      if (p) { const its = await API.select('plan_items', { eq: { plan_id: p.id } }); const done = its.filter((i) => i.status !== 'can-mua').length; prog = `, đã chuẩn bị ${done}/${its.length} món`; }
      const left = daysBetween(today(), up[0].n.date);
      first = `<div class="panel tint" style="padding:24px"><span class="small muted">Việc gần nhất</span><h2 style="margin:4px 0">${esc(up[0].e.title)}</h2><p>${up[0].e.date_type === 'lunar' ? `${up[0].e.day}/${up[0].e.month} âm` : ''} (${dateVN(up[0].n.date)}), ${left === 0 ? 'hôm nay' : `còn ${left} ngày`}${prog}</p>${p ? `<a class="btn" href="/ke-hoach/${p.id}">Tiếp tục chuẩn bị</a>` : `<a class="btn" href="/tim-kiem?loai=cung-gio${fam?.home_region ? `&vung=${fam.home_region}` : ''}${fam?.default_diet ? `&an=${fam.default_diet}` : ''}">Lập kế hoạch</a>`}</div>`;
    }
    const isNew = !events.length && !plans.length;
    el.innerHTML = `<h1>Chào ${esc(Auth.user.display_name || 'bạn')}</h1><p class="muted">Hôm nay ${WEEKDAY[now.getDay()]}, ${dateVN(now)}, nhằm ngày ${l.day} tháng ${LUNAR_MONTH[l.month - 1]} năm ${Lunar.yearName(l.year)}.</p>
      ${isNew ? `<div class="empty" style="text-align:left"><h3>Bắt đầu sổ tay trong 3 bước</h3><ol class="steps" style="margin-top:16px"><li><a href="#" data-add>Thêm ngày giỗ đầu tiên</a> theo âm lịch</li><li><a href="/so-tay/nep-nha">Ghi vùng gốc và nếp nhà</a> để gợi ý đúng ý gia đình</li><li><a href="/tim-kiem">Thử lập một kế hoạch</a> có checklist và ngân sách</li></ol></div>` : first}
      <div class="grid g2" style="margin-top:20px">
        <div class="panel"><h3>Sắp tới trong 60 ngày</h3>${up.length ? up.map((x) => `<div class="event-row"><div class="date"><strong>${x.n.date.getDate()}</strong><span>th ${x.n.date.getMonth() + 1}</span></div><div class="body"><strong>${esc(x.e.title)}</strong><div class="small muted">${lunarText(x.n.date)}, còn ${daysBetween(today(), x.n.date)} ngày</div></div></div>`).join('') : '<p class="muted small">Chưa có sự kiện nào trong 60 ngày tới.</p>'}<a class="small" href="/lich">Mở lịch gia đình</a></div>
        <div class="panel"><h3>Kế hoạch đang làm</h3>${active.slice(0, 3).map((p) => `<div class="event-row"><div class="body"><a href="/ke-hoach/${p.id}"><strong>${esc(p.title)}</strong></a><div class="small muted">${p.event_date ? dateVN(p.event_date) : 'Chưa chọn ngày'}</div></div></div>`).join('') || '<p class="muted small">Chưa có kế hoạch nào.</p>'}<a class="small" href="/so-tay/ke-hoach">Xem tất cả</a></div>
      </div>
      <h3 style="margin-top:28px">Lối tắt</h3><div class="row"><button class="btn quiet" data-add>Thêm ngày giỗ</button><a class="btn quiet" href="/tim-kiem">Tạo kế hoạch</a><a class="btn quiet" href="/so-tay/nep-nha">Ghi nếp nhà</a></div>`;
    $$('[data-add]', el).forEach((b) => b.addEventListener('click', async (e) => { e.preventDefault(); const ev = await eventDialog({ date_type: 'lunar', recurrence: 'yearly', day: 1, month: 1, title: 'Giỗ ', remind_tien_thuong: fam?.tien_thuong }); if (ev) location.reload(); }));
  };

  // ================= 18. Kế hoạch – danh sách =================
  Pages.plans = async () => {
    const el = app();
    if (!Auth.user) return loginPrompt(el, 'Kế hoạch giúp bạn theo dõi lễ vật cần mua và ngân sách cho từng dịp.');
    let tab = qs('tab') || 'active';
    const plans = await API.select('plans', { eq: { user_id: Auth.user.id }, order: '-created_at' });
    const items = plans.length ? await API.select('plan_items', { in: { plan_id: plans.map((p) => p.id) } }) : [];
    const render = () => {
      const list = plans.filter((p) => p.status === tab);
      el.innerHTML = `<div class="section-head"><h1 style="margin:0">Kế hoạch của tôi</h1><button class="btn" data-new>+ Kế hoạch mới</button></div>
        <div class="tabs" role="tablist">${[['active', 'Đang chuẩn bị'], ['done', 'Đã xong'], ['template', 'Mẫu đã lưu']].map(([k, t]) => `<button role="tab" class="${tab === k ? 'on' : ''}" data-tab="${k}">${t} (${plans.filter((p) => p.status === k).length})</button>`).join('')}</div>
        ${list.length ? `<div class="grid g2">${list.map((p) => { const its = items.filter((i) => i.plan_id === p.id); const done = its.filter((i) => i.status !== 'can-mua').length; const est = its.filter((i) => i.status !== 'da-co').reduce((s, i) => s + (i.price_actual ?? i.unit_price ?? 0) * (i.price_actual ? 1 : i.qty), 0); return `<article class="card"><div style="display:flex;justify-content:space-between;gap:8px"><h3><a href="/ke-hoach/${p.id}">${esc(p.title)}</a></h3><button class="linkish small" data-menu="${p.id}">Tùy chọn</button></div><p class="small">${p.event_date ? `${dateVN(p.event_date)} (${lunarText(new Date(p.event_date + 'T00:00:00'))})` : 'Chưa chọn ngày'}</p><div class="progress"><span style="width:${its.length ? (done / its.length) * 100 : 0}%"></span></div><div class="foot"><span>Xong ${done}/${its.length} món</span><span>Dự kiến ${vnd(est)}${p.budget ? ` / ${vnd(p.budget)}` : ''}</span></div></article>`; }).join('')}</div>` : `<div class="empty"><h3>${tab === 'active' ? 'Chưa có kế hoạch đang chuẩn bị' : tab === 'done' ? 'Chưa có kế hoạch đã xong' : 'Chưa lưu mẫu nào'}</h3><p>${tab === 'template' ? 'Lưu một kế hoạch làm mẫu để dùng lại cho năm sau.' : 'Tạo kế hoạch từ một dịp lễ để có checklist và ngân sách.'}</p><a class="btn" href="/tim-kiem">Tạo kế hoạch</a></div>`}`;
    };
    render();
    el.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) { tab = t.dataset.tab; return render(); }
      if (e.target.closest('[data-new]')) {
        const tpls = plans.filter((p) => p.status === 'template');
        const { value, form } = await dialog('Kế hoạch mới', `<div class="field"><label class="check"><input type="radio" name="from" value="search" checked> Mô tả hoặc chọn dịp lễ</label><label class="check"><input type="radio" name="from" value="tpl"${tpls.length ? '' : ' disabled'}> Từ mẫu đã lưu${tpls.length ? '' : ' (chưa có)'}</label></div>${tpls.length ? `<div class="field"><label for="tp">Mẫu</label><select id="tp" name="tpl">${tpls.map((p) => `<option value="${p.id}">${esc(p.title)}</option>`).join('')}</select></div>` : ''}`, [{ label: 'Hủy', value: null }, { label: 'Tiếp tục', value: 'ok', primary: true }]);
        if (!value) return;
        const f = formData(form);
        if (f.from === 'tpl') { const id = await duplicatePlan(f.tpl, 'active'); location.href = '/ke-hoach/' + id; } else location.href = '/tim-kiem';
      }
      const m = e.target.closest('[data-menu]');
      if (m) {
        const p = plans.find((x) => x.id === m.dataset.menu);
        const { value } = await dialog(p.title, '<p>Bạn muốn làm gì với kế hoạch này?</p>', [{ label: 'Nhân bản cho năm sau', value: 'dup' }, { label: 'Lưu làm mẫu', value: 'tpl' }, { label: 'Xóa', value: 'del', danger: true }, { label: 'Đóng', value: null }]);
        if (value === 'dup') { const id = await duplicatePlan(p.id, 'active', true); location.href = '/ke-hoach/' + id; }
        if (value === 'tpl') { await duplicatePlan(p.id, 'template'); toast('Đã lưu làm mẫu'); location.href = '?tab=template'; }
        if (value === 'del') { const c = await dialog('Xóa kế hoạch?', `<p>Kế hoạch “${esc(p.title)}” và toàn bộ checklist sẽ bị xóa, không thể khôi phục.</p>`, [{ label: 'Giữ lại', value: null }, { label: 'Xóa vĩnh viễn', value: 'y', danger: true }]); if (c.value) { await API.remove('plans', { eq: { id: p.id } }); toast('Đã xóa kế hoạch'); location.reload(); } }
      }
    });
  };
  async function duplicatePlan(id, status, nextYear) {
    const p = await API.one('plans', { eq: { id } });
    const its = await API.select('plan_items', { eq: { plan_id: id }, order: 'sort' });
    let date = p.event_date;
    if (nextYear && p.event_date) {
      const d = new Date(p.event_date + 'T00:00:00');
      const l = Lunar.solarToLunar(d.getDate(), d.getMonth() + 1, d.getFullYear());
      const n = Lunar.nextOccurrence(l.day, l.month, { from: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) });
      date = n ? isoDate(n.date) : null;
    }
    const [np] = await API.insert('plans', { title: status === 'template' ? `Mẫu: ${p.title}` : p.title, ritual_id: p.ritual_id, variant_id: p.variant_id, event_id: status === 'template' ? null : p.event_id, region: p.region, diet: p.diet, level: p.level, people: p.people, budget: p.budget, event_date: status === 'template' ? null : date, deceased_name: p.deceased_name, status, notes: p.notes });
    if (its.length) await API.insert('plan_items', its.map((i) => ({ plan_id: np.id, item_id: i.item_id, name: i.name, group_name: i.group_name, qty: i.qty, unit: i.unit, unit_price: i.price_actual ? Math.round(i.price_actual / (i.qty || 1)) : i.unit_price, necessity: i.necessity, status: 'can-mua', assignee: i.assignee, note: i.note, sort: i.sort })));
    return np.id;
  }

  // ================= 19. Kế hoạch – chi tiết (Planner) =================
  Pages.plan = async () => {
    const el = app();
    let id = location.pathname.split('/').pop();
    if (!Auth.user) return loginPrompt(el, 'Đăng nhập để xem và lưu kế hoạch của bạn.');
    if (id === 'moi') {
      const pending = JSON.parse(localStorage.getItem('pendingPlan') || 'null');
      if (!pending) return (location.href = '/so-tay/ke-hoach');
      const p = await createPlanFrom(pending);
      localStorage.removeItem('pendingPlan');
      history.replaceState(null, '', '/ke-hoach/' + p.id);
      id = p.id;
    }
    let plan = await API.one('plans', { eq: { id } });
    if (!plan) { el.innerHTML = '<div class="empty" style="margin:40px 0"><h3>Không tìm thấy kế hoạch</h3><p>Kế hoạch có thể đã bị xóa.</p><a class="btn" href="/so-tay/ke-hoach">Về danh sách kế hoạch</a></div>'; return; }
    let items = await API.select('plan_items', { eq: { plan_id: id }, order: 'sort' });
    const variant = plan.variant_id ? await API.one('ritual_variants', { eq: { id: plan.variant_id } }) : null;
    const ritual = plan.ritual_id ? await API.one('rituals', { eq: { id: plan.ritual_id } }) : null;
    const catalog = await API.select('offering_items', { order: 'name' });
    const priceOf = (i) => (i.price_actual != null ? Number(i.price_actual) : (Number(i.unit_price) || 0) * Number(i.qty || 1));
    const render = () => {
      const date = plan.event_date ? new Date(plan.event_date + 'T00:00:00') : null;
      const left = date ? daysBetween(today(), date) : null;
      const done = items.filter((i) => i.status !== 'can-mua').length;
      const est = items.filter((i) => i.status !== 'da-co').reduce((s, i) => s + priceOf(i), 0);
      const missing = items.filter((i) => i.status === 'can-mua');
      const over = plan.budget && est > plan.budget;
      const groups = {};
      items.forEach((i) => (groups[i.group_name || 'Khác'] = groups[i.group_name || 'Khác'] || []).push(i));
      const after = date && left < 0 && plan.status === 'active';
      el.innerHTML = `<div style="padding:28px 0">
        <div class="crumbs"><a href="/so-tay/ke-hoach">Kế hoạch của tôi</a> / ${esc(plan.title)}</div>
        ${after ? `<div class="panel tint" style="margin-bottom:16px"><h3>Lần này nhà mình có thay đổi gì không?</h3><p class="small">Ghi lại để năm sau kế hoạch đúng ý gia đình hơn.</p><textarea id="after-note" rows="2" placeholder="Ví dụ: năm nay thêm món canh khổ qua, bớt rượu"></textarea><div class="row" style="margin-top:10px"><button class="btn small" data-finish>Lưu vào nếp nhà và đánh dấu đã xong</button><button class="btn small quiet" data-finish-skip>Đánh dấu đã xong</button></div></div>` : ''}
        <div class="section-head"><h1 contenteditable="true" spellcheck="false" data-title style="margin:0;outline:none" aria-label="Tên kế hoạch">${esc(plan.title)}</h1>
          <div class="row"><button class="btn small quiet" data-share>Chia sẻ</button><button class="btn small quiet" onclick="window.print()">In</button><button class="btn small quiet" data-more>Tùy chọn</button></div></div>
        <p>${date ? `<strong>${WEEKDAY[date.getDay()]}, ${dateVN(date)}</strong> (${lunarText(date)})${left >= 0 ? `, còn <strong>${left} ngày</strong>` : ''} <button class="linkish small" data-date>Đổi ngày</button>` : '<button class="btn small quiet" data-date>Chọn ngày</button>'}</p>
        <div class="chips">${plan.region ? `<span class="chip">${REGION[plan.region]}</span>` : ''}${plan.people ? `<span class="chip">${plan.people} người</span>` : ''}${plan.diet ? `<span class="chip">${plan.diet === 'chay' ? 'Chay' : 'Mặn'}</span>` : ''}${plan.status !== 'active' ? `<span class="tag">${plan.status === 'done' ? 'Đã xong' : 'Mẫu'}</span>` : ''}</div>
        <div class="grid g2" style="margin:20px 0">
          <div class="panel"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="small muted">Dự kiến chi</span><button class="linkish small" data-budget>${plan.budget ? 'Sửa ngân sách' : 'Đặt ngân sách'}</button></div><div class="bignum" style="color:${over ? 'var(--bad)' : 'inherit'}">${vnd(est)}${plan.budget ? `<span class="small muted" style="font-family:var(--sans)"> / ${vnd(plan.budget)}</span>` : ''}</div>${plan.budget ? `<div class="progress" style="margin-top:8px"><span style="width:${Math.min(100, (est / plan.budget) * 100)}%;background:${over ? 'var(--bad)' : 'var(--copper)'}"></span></div>` : ''}${over ? `<p class="small" style="margin:8px 0 0">Vượt ${vnd(est - plan.budget)}. Bạn có thể bỏ món tùy chọn hoặc dùng món thay thế.</p>` : ''}</div>
          <div class="panel"><span class="small muted">Tiến độ</span><div class="bignum">${done}/${items.length} món</div><div class="progress" style="margin-top:8px"><span style="width:${items.length ? (done / items.length) * 100 : 0}%"></span></div><p class="small" style="margin:8px 0 0">Chạm ô vuông để đổi: Cần mua → Đã mua → Đã có.</p></div>
        </div>
        ${missing.length ? `<p class="note">Còn thiếu ${missing.length} món. <a href="/nha-cung-cap?can=${[...new Set(missing.map((i) => i.item_id).filter(Boolean))].join(',')}">Tìm nơi bán</a></p>` : items.length ? '<p class="note">Đã chuẩn bị đủ tất cả các món.</p>' : ''}
        ${Object.entries(groups).map(([g, its]) => `<div class="group-title"><span>${esc(g)}</span><span class="small muted">${vnd(its.filter((i) => i.status !== 'da-co').reduce((s, i) => s + priceOf(i), 0))}</span></div>${its.map((i) => `<div class="item-row${i.status !== 'can-mua' ? ' done' : ''}"><button class="tick" data-tick="${i.id}" data-status="${i.status}" aria-label="${esc(i.name)}: ${STATUS_LABEL[i.status]}">${TICK[i.status]}</button><div><div class="name">${esc(i.name)} ${i.necessity === 'tuy-chon' ? '<span class="need tuy-chon">Tùy chọn</span>' : ''}</div><div class="sub">${i.qty} ${esc(i.unit || '')}${i.assignee ? `, ${esc(i.assignee)} phụ trách` : ''}${i.checked_by ? `, ${esc(i.checked_by)} cập nhật` : ''}${i.note ? `, ${esc(i.note)}` : ''} <button class="linkish" data-edit-item="${i.id}">Sửa</button></div></div><div class="price">${vnd(priceOf(i))}<div class="sub">${i.price_actual != null ? 'giá thực tế' : 'tham khảo'}</div></div></div>`).join('')}`).join('')}
        <form class="row" data-add-item style="margin-top:16px"><div class="field" style="flex:2 1 220px"><label for="ni">Thêm món</label><input id="ni" list="cat-list" placeholder="Gõ tên món hoặc chọn từ danh mục" required></div><div class="field" style="flex:0 1 100px"><label for="nq">Số lượng</label><input id="nq" type="number" min="1" value="1"></div><button class="btn quiet" type="submit">Thêm</button><datalist id="cat-list">${catalog.map((c) => `<option value="${esc(c.name)}">`).join('')}</datalist></form>
        ${variant ? `<details class="fold" style="margin-top:24px"><summary>Trình tự nghi lễ</summary><ol class="steps">${(variant.steps || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${ritual ? `<a href="/nghi-le/${ritual.slug}">Xem hướng dẫn đầy đủ và văn khấn</a>` : ''}</details>` : ''}
        <div class="field" style="margin-top:20px"><label for="pn">Ghi chú chung</label><textarea id="pn" rows="3" data-notes placeholder="Ví dụ: cô Út mang xôi, anh Hai mua hoa">${esc(plan.notes || '')}</textarea></div>
      </div>`;
    };
    render();
    const reload = async () => { items = await API.select('plan_items', { eq: { plan_id: id }, order: 'sort' }); render(); };
    el.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-tick]');
      if (t) { const i = items.find((x) => x.id === t.dataset.tick); i.status = NEXT_STATUS[i.status]; render(); await API.update('plan_items', { eq: { id: i.id } }, { status: i.status, checked_by: null }); return; }
      const ed = e.target.closest('[data-edit-item]');
      if (ed) {
        const i = items.find((x) => x.id === ed.dataset.editItem);
        const { value, form } = await dialog('Sửa món', `<div class="field"><label for="in">Tên món</label><input id="in" name="name" required value="${esc(i.name)}"></div><div class="row"><div class="field"><label for="iq">Số lượng</label><input id="iq" name="qty" type="number" min="0" step="0.5" value="${i.qty}"></div><div class="field"><label for="ip">Giá thực tế (tổng)</label><input id="ip" name="price_actual" type="number" min="0" step="1000" value="${i.price_actual ?? ''}" placeholder="${priceOf(i)}"></div></div><div class="field"><label for="ia">Người phụ trách</label><input id="ia" name="assignee" value="${esc(i.assignee || '')}" placeholder="Ví dụ: Chị Ba"></div><div class="field"><label for="io">Ghi chú</label><input id="io" name="note" value="${esc(i.note || '')}"></div>${i.necessity === 'bat-buoc' ? '<p class="hint">Món này thường có trong nghi lễ; bạn vẫn có thể bỏ nếu nhà không dùng.</p>' : ''}`, [{ label: 'Xóa món', value: 'del', danger: true }, { label: 'Hủy', value: null }, { label: 'Lưu', value: 'ok', primary: true }]);
        if (value === 'del') { await API.remove('plan_items', { eq: { id: i.id } }); toast('Đã xóa món'); return reload(); }
        if (value === 'ok') { const f = formData(form); await API.update('plan_items', { eq: { id: i.id } }, { name: f.name, qty: Number(f.qty), price_actual: f.price_actual === '' ? null : Number(f.price_actual), assignee: f.assignee || null, note: f.note || null }); toast('Đã lưu'); return reload(); }
        return;
      }
      if (e.target.closest('[data-budget]')) {
        const { value, form } = await dialog('Ngân sách', `<div class="field"><label for="bg">Ngân sách (đồng)</label><input id="bg" name="b" type="number" min="0" step="10000" value="${plan.budget || ''}"></div>`, [{ label: 'Hủy', value: null }, { label: 'Lưu', value: 'ok', primary: true }]);
        if (value) { plan.budget = Number(formData(form).b) || null; await API.update('plans', { eq: { id } }, { budget: plan.budget }); render(); }
        return;
      }
      if (e.target.closest('[data-date]')) {
        const { value, form } = await dialog('Ngày làm lễ', `<div class="field"><label for="dt">Ngày dương lịch</label><input id="dt" name="d" type="date" value="${plan.event_date || ''}"></div><p class="hint" data-lunar-hint></p>`, [{ label: 'Hủy', value: null }, { label: 'Lưu', value: 'ok', primary: true }]);
        if (value) { plan.event_date = formData(form).d || null; await API.update('plans', { eq: { id } }, { event_date: plan.event_date }); render(); }
        return;
      }
      if (e.target.closest('[data-share]')) {
        let link = await API.one('share_links', { eq: { plan_id: id, revoked: false } });
        const { value, form } = await dialog('Chia sẻ checklist', `${link ? `<div class="field"><label for="lk">Link chia sẻ</label><input id="lk" readonly value="${location.origin}/chia-se/${link.token}"></div>` : '<p>Tạo link để anh chị em xem và tích món đã mua, không cần tài khoản.</p>'}<label class="check"><input type="checkbox" name="can_check" ${!link || link.can_check ? 'checked' : ''}> Cho phép tích món đã mua</label><label class="check"><input type="checkbox" name="show_budget" ${link?.show_budget ? 'checked' : ''}> Hiện ngân sách</label><label class="check"><input type="checkbox" name="hide_names" ${!link || link.hide_names ? 'checked' : ''}> Ẩn tên người đã khuất</label>`, link ? [{ label: 'Thu hồi link', value: 'revoke', danger: true }, { label: 'Sao chép link', value: 'copy', primary: true }] : [{ label: 'Hủy', value: null }, { label: 'Tạo link', value: 'create', primary: true }]);
        const f = formData(form);
        if (value === 'create') { const token = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join(''); [link] = await API.insert('share_links', { plan_id: id, token, can_check: !!f.can_check, show_budget: !!f.show_budget, hide_names: !!f.hide_names }); await navigator.clipboard.writeText(`${location.origin}/chia-se/${link.token}`).catch(() => {}); toast('Đã tạo và sao chép link chia sẻ'); }
        if (value === 'copy') { await API.update('share_links', { eq: { id: link.id } }, { can_check: !!f.can_check, show_budget: !!f.show_budget, hide_names: !!f.hide_names }); await navigator.clipboard.writeText(`${location.origin}/chia-se/${link.token}`).catch(() => {}); toast('Đã sao chép link'); }
        if (value === 'revoke') { await API.update('share_links', { eq: { id: link.id } }, { revoked: true }); toast('Đã thu hồi link'); }
        return;
      }
      if (e.target.closest('[data-more]')) {
        const { value } = await dialog('Tùy chọn', '', [{ label: 'Nhân bản cho năm sau', value: 'dup' }, { label: 'Lưu làm mẫu', value: 'tpl' }, { label: plan.status === 'done' ? 'Mở lại' : 'Đánh dấu đã xong', value: 'done' }, { label: 'Xóa kế hoạch', value: 'del', danger: true }]);
        if (value === 'dup') location.href = '/ke-hoach/' + (await duplicatePlan(id, 'active', true));
        if (value === 'tpl') { await duplicatePlan(id, 'template'); toast('Đã lưu làm mẫu'); }
        if (value === 'done') { plan.status = plan.status === 'done' ? 'active' : 'done'; await API.update('plans', { eq: { id } }, { status: plan.status }); render(); }
        if (value === 'del') { const c = await dialog('Xóa kế hoạch?', '<p>Toàn bộ checklist sẽ bị xóa, không thể khôi phục.</p>', [{ label: 'Giữ lại', value: null }, { label: 'Xóa vĩnh viễn', value: 'y', danger: true }]); if (c.value) { await API.remove('plans', { eq: { id } }); location.href = '/so-tay/ke-hoach'; } }
        return;
      }
      if (e.target.closest('[data-finish]') || e.target.closest('[data-finish-skip]')) {
        const note = $('#after-note')?.value.trim();
        if (note && e.target.closest('[data-finish]')) {
          const fam = await API.one('family_profiles', { eq: { user_id: Auth.user.id } });
          const line = `${dateVN(today())} – ${plan.title}: ${note}`;
          if (fam) await API.update('family_profiles', { eq: { user_id: Auth.user.id } }, { notes: [fam.notes, line].filter(Boolean).join('\n') });
          else await API.insert('family_profiles', { notes: line });
        }
        plan.status = 'done';
        await API.update('plans', { eq: { id } }, { status: 'done' });
        toast('Đã lưu. Năm sau bạn có thể nhân bản kế hoạch này.');
        render();
      }
    });
    el.addEventListener('submit', async (e) => {
      if (!e.target.matches('[data-add-item]')) return;
      e.preventDefault();
      const name = $('#ni').value.trim();
      const c = catalog.find((x) => x.name === name);
      let price = null;
      if (c) { const pr = await API.one('price_reference', { eq: { item_id: c.id, region: plan.region || 'nam' } }); price = pr?.price_mid ?? null; }
      await API.insert('plan_items', { plan_id: id, item_id: c?.id || null, name, group_name: c?.group_name || 'Khác', unit: c?.unit || '', qty: Number($('#nq').value) || 1, unit_price: price, necessity: 'nen-co', status: 'can-mua', sort: items.length });
      toast('Đã thêm món');
      reload();
    });
    el.addEventListener('focusout', async (e) => {
      if (e.target.matches('[data-title]')) { const t = e.target.textContent.trim(); if (t && t !== plan.title) { plan.title = t; await API.update('plans', { eq: { id } }, { title: t }); toast('Đã đổi tên'); } }
      if (e.target.matches('[data-notes]')) { if (e.target.value !== (plan.notes || '')) { plan.notes = e.target.value; await API.update('plans', { eq: { id } }, { notes: plan.notes }); toast('Đã lưu ghi chú'); } }
    });
  };

  // ================= 20. Nếp nhà =================
  Pages.family = async () => {
    const el = app();
    if (!Auth.user) return loginPrompt(el, 'Nếp nhà giúp hệ thống gợi ý đúng phong tục riêng của gia đình bạn.');
    let fam = await API.one('family_profiles', { eq: { user_id: Auth.user.id } });
    let members = await API.select('family_members', { eq: { user_id: Auth.user.id }, order: 'created_at' });
    const render = () => {
      el.innerHTML = `<h1>Nếp nhà</h1><p class="muted">Những thông tin này được dùng làm mặc định khi bạn tìm kiếm và lập kế hoạch. Chỉ bạn xem được.</p>
      <form class="panel" data-fam>
        <div class="row"><div class="field"><label for="hr">Vùng gốc của gia đình</label><select id="hr" name="home_region"><option value="">Chưa chọn</option>${Object.entries(REGION).map(([k, t]) => `<option value="${k}"${fam?.home_region === k ? ' selected' : ''}>${t}</option>`).join('')}</select><p class="hint">Dùng để chọn phong tục mặc định khi lập kế hoạch.</p></div>
        <div class="field"><label for="dd">Thường cúng</label><select id="dd" name="default_diet"><option value="man">Mặn</option><option value="chay"${fam?.default_diet === 'chay' ? ' selected' : ''}>Chay</option></select></div></div>
        <label class="check"><input type="checkbox" name="tien_thuong"${fam?.tien_thuong ? ' checked' : ''}> Nhà có làm lễ tiên thường (chiều hôm trước ngày giỗ)</label>
        <div class="field" style="margin-top:14px"><label for="ai">Món luôn có trên mâm nhà mình</label><input id="ai" name="always_items" value="${esc((fam?.always_items || []).join(', '))}" placeholder="Ngăn cách bằng dấu phẩy"><p class="hint">Sẽ được thêm sẵn vào checklist.</p></div>
        <div class="field"><label for="av">Món nhà không dùng</label><input id="av" name="avoid_items" value="${esc((fam?.avoid_items || []).join(', '))}"></div>
        <div class="field"><label for="nt">Ghi chú nếp nhà</label><textarea id="nt" name="notes" rows="4">${esc(fam?.notes || '')}</textarea></div>
        <button class="btn" type="submit">Lưu nếp nhà</button>
      </form>
      <div class="section-head" style="margin-top:32px"><h2>Người được thờ cúng</h2><button class="btn small" data-add-member>+ Thêm người</button></div>
      ${members.length ? `<table class="data"><thead><tr><th>Tên hiển thị</th><th>Quan hệ</th><th>Ngày giỗ (âm)</th><th>Ghi chú</th><th></th></tr></thead><tbody>${members.map((m) => `<tr><td>${esc(m.display_name)}</td><td>${esc(m.relation || '')}</td><td>${m.lunar_day ? `${m.lunar_day}/${m.lunar_month}${m.is_leap ? ' (nhuận)' : ''}` : ''}</td><td class="small">${esc(m.note || '')}</td><td><button class="linkish small" data-del-member="${m.id}">Xóa</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty"><p>Chưa có ai. Thêm người thân để tự tạo ngày giỗ trong lịch.</p></div>'}`;
    };
    render();
    el.addEventListener('submit', async (e) => {
      if (!e.target.matches('[data-fam]')) return;
      e.preventDefault();
      const f = formData(e.target);
      const row = { home_region: f.home_region || null, default_diet: f.default_diet, tien_thuong: !!f.tien_thuong, always_items: f.always_items.split(',').map((s) => s.trim()).filter(Boolean), avoid_items: f.avoid_items.split(',').map((s) => s.trim()).filter(Boolean), notes: f.notes || null };
      if (fam) await API.update('family_profiles', { eq: { user_id: Auth.user.id } }, row); else [fam] = await API.insert('family_profiles', row);
      fam = { ...fam, ...row };
      toast('Đã lưu nếp nhà');
    });
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-add-member]')) {
        const { value, form } = await dialog('Thêm người được thờ cúng', `<div class="field"><label for="mn">Tên hiển thị</label><input id="mn" name="display_name" required placeholder="Ví dụ: Ông nội"></div><div class="field"><label for="mr">Quan hệ</label><input id="mr" name="relation"></div><div class="row"><div class="field"><label for="md">Ngày mất (âm)</label><input id="md" name="lunar_day" type="number" min="1" max="30"></div><div class="field"><label for="mm">Tháng (âm)</label><input id="mm" name="lunar_month" type="number" min="1" max="12"></div></div><label class="check"><input type="checkbox" name="is_leap"> Mất vào tháng nhuận</label><div class="field" style="margin-top:12px"><label for="mo">Ghi chú</label><input id="mo" name="note" placeholder="Ví dụ: bà ăn chay – cúng mâm chay"></div><label class="check"><input type="checkbox" name="mk" checked> Tạo ngày giỗ trong lịch và nhắc trước</label>`, [{ label: 'Hủy', value: null }, { label: 'Thêm', value: 'ok', primary: true }]);
        if (!value) return;
        const f = formData(form);
        let event_id = null;
        if (f.mk && f.lunar_day && f.lunar_month) { const [ev] = await API.insert('events', { title: `Giỗ ${f.display_name.toLowerCase()}`, ritual_id: 1, date_type: 'lunar', day: Number(f.lunar_day), month: Number(f.lunar_month), is_leap: !!f.is_leap, recurrence: 'yearly', remind_days: [7, 1], remind_tien_thuong: !!fam?.tien_thuong, note: f.note || null }); event_id = ev.id; }
        await API.insert('family_members', { display_name: f.display_name, relation: f.relation || null, lunar_day: f.lunar_day ? Number(f.lunar_day) : null, lunar_month: f.lunar_month ? Number(f.lunar_month) : null, is_leap: !!f.is_leap, note: f.note || null, event_id });
        members = await API.select('family_members', { eq: { user_id: Auth.user.id }, order: 'created_at' });
        toast(event_id ? 'Đã thêm và tạo ngày giỗ trong lịch' : 'Đã thêm');
        render();
      }
      const d = e.target.closest('[data-del-member]');
      if (d) { const c = await dialog('Xóa người này?', '<p>Ngày giỗ đã tạo trong lịch vẫn được giữ; bạn có thể xóa riêng trong Lịch.</p>', [{ label: 'Giữ lại', value: null }, { label: 'Xóa', value: 'y', danger: true }]); if (c.value) { await API.remove('family_members', { eq: { id: d.dataset.delMember } }); members = members.filter((m) => m.id !== d.dataset.delMember); render(); } }
    });
  };

  // ================= 21. Yêu thích =================
  Pages.favorites = async () => {
    const el = app();
    if (!Auth.user) return loginPrompt(el);
    const favs = await API.select('favorites', { eq: { user_id: Auth.user.id } });
    const supIds = favs.filter((f) => f.kind === 'supplier').map((f) => Number(f.ref_id));
    const sups = supIds.length ? await API.select('suppliers', { in: { id: supIds } }) : [];
    el.innerHTML = `<h1>Yêu thích</h1><div class="tabs"><button class="on">Cửa hàng (${sups.length})</button></div>${sups.length ? `<div class="grid g2">${sups.map((s) => `<article class="card"><h3><a href="/nha-cung-cap/${s.slug}">${esc(s.name)}</a></h3><p>${esc(s.type)}, ${esc(s.district)}, ${esc(s.province)}</p><div class="foot"><a class="btn small" href="https://zalo.me/${esc(s.zalo)}" target="_blank" rel="noopener" data-lead="${s.id}" data-channel="zalo">Nhắn Zalo</a><button class="linkish small" data-unfav="${favs.find((f) => f.kind === 'supplier' && Number(f.ref_id) === s.id).id}">Bỏ lưu</button></div></article>`).join('')}</div>` : '<div class="empty"><h3>Chưa lưu cửa hàng nào</h3><p>Bấm “Lưu” trên trang cửa hàng để xem lại nhanh tại đây.</p><a class="btn" href="/nha-cung-cap">Xem cửa hàng</a></div>'}`;
    el.addEventListener('click', async (e) => { const u = e.target.closest('[data-unfav]'); if (u) { await API.remove('favorites', { eq: { id: u.dataset.unfav } }); u.closest('.card').remove(); toast('Đã bỏ lưu'); } });
  };

  // ================= 22. Tài khoản =================
  Pages.account = async () => {
    const el = app();
    if (!Auth.user) return loginPrompt(el);
    const u = Auth.user;
    const pref = JSON.parse(localStorage.getItem('remindPref') || '{"channel":"email","hour":"07:00","days":"7,1","monthly":false}');
    const links = await API.select('share_links', { eq: { revoked: false } }).catch(() => []);
    el.innerHTML = `<h1>Tài khoản</h1>
      <form class="panel" data-profile><h3>Hồ sơ</h3><div class="row"><div class="field"><label for="pn">Tên hiển thị</label><input id="pn" name="display_name" value="${esc(u.display_name || '')}"></div><div class="field"><label>Email</label><input value="${esc(u.email || '')}" disabled></div></div>
        <div class="row"><div class="field"><label for="pr">Vùng</label><select id="pr" name="region"><option value="">Chưa chọn</option>${Object.entries(REGION).map(([k, t]) => `<option value="${k}"${u.region === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div><div class="field"><label for="pv">Tỉnh / thành phố</label><input id="pv" name="province" value="${esc(u.province || '')}"><p class="hint">Để gợi ý cửa hàng gần bạn.</p></div></div><button class="btn" type="submit">Lưu hồ sơ</button></form>
      <form class="panel" style="margin-top:16px" data-remind><h3>Nhắc nhở</h3><div class="row"><div class="field"><label for="rc">Kênh nhận nhắc</label><select id="rc" name="channel"><option value="email">Email</option><option value="push"${pref.channel === 'push' ? ' selected' : ''}>Thông báo trình duyệt</option></select></div><div class="field"><label for="rh">Giờ nhận</label><input id="rh" name="hour" type="time" value="${pref.hour}"></div><div class="field"><label for="rd">Mặc định nhắc trước (ngày)</label><input id="rd" name="days" value="${pref.days}"></div></div><label class="check"><input type="checkbox" name="monthly"${pref.monthly ? ' checked' : ''}> Nhắc mùng Một và ngày Rằm hằng tháng</label><p class="hint">Gửi email/thông báo tự động sẽ bật khi cấu hình dịch vụ gửi (xem README).</p><button class="btn quiet" type="submit">Lưu cài đặt nhắc</button></form>
      <div class="panel" style="margin-top:16px"><h3>Quyền riêng tư</h3><p class="small">Theo Luật Bảo vệ dữ liệu cá nhân 2025, bạn có quyền xem, tải về và xóa dữ liệu của mình.</p><p class="small">Link chia sẻ đang mở: <strong>${links.length}</strong></p><div class="row"><button class="btn quiet" data-export>Tải toàn bộ dữ liệu (JSON)</button><button class="btn danger" data-wipe>Xóa toàn bộ dữ liệu gia đình</button></div></div>
      <div class="row" style="margin-top:16px">${Auth.isEditor() ? '<a class="btn quiet" href="/admin">Trang quản trị</a>' : ''}<a class="btn quiet" href="/ban-hang">Trung tâm người bán</a><button class="btn quiet" data-out>Đăng xuất</button></div>`;
    el.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = formData(e.target);
      if (e.target.matches('[data-profile]')) { await API.update('profiles', { eq: { id: u.id } }, { display_name: f.display_name, region: f.region || null, province: f.province || null }); toast('Đã lưu hồ sơ'); }
      if (e.target.matches('[data-remind]')) { localStorage.setItem('remindPref', JSON.stringify({ ...f, monthly: !!f.monthly })); if (f.channel === 'push' && 'Notification' in window) await Notification.requestPermission(); toast('Đã lưu cài đặt nhắc'); }
    });
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-out]')) Auth.signOut();
      if (e.target.closest('[data-export]')) {
        const out = {};
        for (const t of ['profiles', 'family_profiles', 'family_members', 'events', 'plans', 'favorites']) out[t] = await API.select(t, { eq: t === 'profiles' ? { id: u.id } : { user_id: u.id } }).catch(() => []);
        out.plan_items = out.plans.length ? await API.select('plan_items', { in: { plan_id: out.plans.map((p) => p.id) } }) : [];
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
        a.download = 'du-lieu-nghi-le-viet.json';
        a.click();
      }
      if (e.target.closest('[data-wipe]')) {
        const c = await dialog('Xóa toàn bộ dữ liệu gia đình?', '<p>Ngày giỗ, kế hoạch, nếp nhà và mục yêu thích sẽ bị xóa vĩnh viễn. Tài khoản đăng nhập vẫn giữ; để xóa cả tài khoản, hãy liên hệ hỗ trợ.</p>', [{ label: 'Giữ lại', value: null }, { label: 'Xóa vĩnh viễn', value: 'y', danger: true }]);
        if (!c.value) return;
        for (const t of ['plans', 'family_members', 'events', 'favorites', 'family_profiles']) await API.remove(t, { eq: { user_id: u.id } }).catch(() => {});
        toast('Đã xóa dữ liệu');
      }
    });
  };

  // ================= 23–26. Người bán =================
  async function mySupplier() {
    return Auth.user ? API.one('suppliers', { eq: { owner_id: Auth.user.id } }) : null;
  }
  Pages['seller-signup'] = async () => {
    const el = app();
    if (!Auth.user) return loginPrompt(el, 'Đăng nhập để đăng ký gian hàng.');
    const mine = await mySupplier();
    if (mine) { location.href = '/ban-hang'; return; }
    const items = await API.select('offering_items', { order: 'group_name' });
    const groups = [...new Set(items.map((i) => i.group_name)), 'Mâm cúng', 'Dịch vụ'];
    let step = 1;
    const data = {};
    const render = () => {
      el.innerHTML = `<div class="split right" style="padding:32px 0"><div><h1>Đăng ký bán hàng</h1><p class="muted">Khách tìm đến bạn đúng lúc họ đang chuẩn bị lễ. Miễn phí trong giai đoạn đầu; gian hàng hiển thị sau khi được xác minh.</p>
        <div class="progress" style="margin:16px 0"><span style="width:${(step / 3) * 100}%"></span></div><p class="small muted">Bước ${step}/3</p>
        <form class="panel" data-step>${step === 1 ? `<h3>Thông tin cửa hàng</h3><div class="field"><label for="sn">Tên cửa hàng</label><input id="sn" name="name" required value="${esc(data.name || '')}"></div><div class="field"><label for="st">Loại hình</label><select id="st" name="type">${['Tiệm hoa', 'Trái cây', 'Mâm cúng trọn gói', 'Đồ thờ, hương nến', 'Dịch vụ chuẩn bị lễ'].map((t) => `<option${data.type === t ? ' selected' : ''}>${t}</option>`).join('')}</select></div><div class="row"><div class="field"><label for="sp">Tỉnh / thành phố</label><input id="sp" name="province" required value="${esc(data.province || '')}"></div><div class="field"><label for="sd">Quận / huyện</label><input id="sd" name="district" required value="${esc(data.district || '')}"></div></div><div class="field"><label for="sa">Địa chỉ</label><input id="sa" name="address" required value="${esc(data.address || '')}"></div><div class="row"><div class="field"><label for="ph">Số điện thoại</label><input id="ph" name="phone" type="tel" required value="${esc(data.phone || '')}"></div><div class="field"><label for="zl">Zalo</label><input id="zl" name="zalo" value="${esc(data.zalo || '')}"></div></div>`
          : step === 2 ? `<h3>Hoạt động</h3><div class="row"><div class="field"><label for="h1">Giờ mở cửa (T2–T7)</label><input id="h1" name="mon_sat" value="${esc(data.mon_sat || '06:30–20:00')}"></div><div class="field"><label for="h2">Chủ nhật</label><input id="h2" name="sun" value="${esc(data.sun || '07:00–18:00')}"></div></div><div class="field"><label for="dl">Khu vực giao hàng</label><input id="dl" name="delivery_area" value="${esc(data.delivery_area || '')}" placeholder="Ví dụ: Quận 1, 3, 10 hoặc Không giao hàng"></div><fieldset class="field" style="border:0;padding:0"><legend style="font-weight:500;margin-bottom:6px">Nhóm sản phẩm chính</legend><div class="chips">${groups.map((g) => `<label class="chip"><input type="checkbox" name="g_${esc(g)}"${(data.groups || []).includes(g) ? ' checked' : ''}> ${esc(g)}</label>`).join('')}</div></fieldset>`
          : `<h3>Xác minh</h3><p class="small">Chúng tôi sẽ gọi điện xác minh trong 1–3 ngày làm việc.</p><div class="field"><label for="ds">Giới thiệu ngắn</label><textarea id="ds" name="description" rows="3">${esc(data.description || '')}</textarea></div><div class="field"><label for="ph2">Link ảnh mặt tiền cửa hàng (tùy chọn)</label><input id="ph2" name="storefront_photo_url" type="url"></div><label class="check"><input type="checkbox" name="agree" required> Tôi đồng ý với <a href="/chinh-sach/nguoi-ban" target="_blank">điều khoản người bán</a> và cam kết thông tin giá, thành phần là đúng thực tế.</label>`}
          <div class="row" style="margin-top:16px">${step > 1 ? '<button class="btn quiet" type="button" data-back>Quay lại</button>' : ''}<button class="btn" type="submit">${step < 3 ? 'Tiếp tục' : 'Gửi đăng ký'}</button></div></form></div>
        <aside class="panel tint"><h3>Vì sao nên tham gia</h3><ul class="small"><li>Xuất hiện khi khách lập kế hoạch và còn thiếu món bạn bán</li><li>Khách liên hệ trực tiếp qua Zalo, điện thoại</li><li>Theo dõi lượt xem, lượt liên hệ theo từng dịp lễ</li></ul></aside></div>`;
    };
    render();
    el.addEventListener('click', (e) => { if (e.target.closest('[data-back]')) { step--; render(); } });
    el.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = formData(e.target);
      if (step === 2) f.groups = groups.filter((g) => f['g_' + g]);
      Object.assign(data, f);
      if (step < 3) { step++; return render(); }
      await API.insert('suppliers', { slug: slugify(data.name) + '-' + Math.random().toString(36).slice(2, 6), owner_id: Auth.user.id, name: data.name, type: data.type, province: data.province, district: data.district, address: data.address, phone: data.phone, zalo: data.zalo || data.phone, opening_hours: { mon_sat: data.mon_sat, sun: data.sun }, delivery_area: data.delivery_area, product_groups: data.groups || [], description: data.description, storefront_photo_url: data.storefront_photo_url || null, status: 'pending' });
      location.href = '/ban-hang';
    });
  };
  Pages.seller = async () => {
    const el = app();
    if (!Auth.user) return loginPrompt(el, 'Đăng nhập để quản lý gian hàng.');
    const s = await mySupplier();
    if (!s) { el.innerHTML = '<div class="empty"><h3>Bạn chưa có gian hàng</h3><p>Đăng ký miễn phí để khách tìm thấy bạn khi chuẩn bị lễ.</p><a class="btn" href="/ban-hang/dang-ky">Đăng ký bán hàng</a></div>'; return; }
    const [stats, products] = await Promise.all([API.rpc('seller_stats', { p_supplier_id: s.id }).catch(() => ({ leads_30d: 0, by_channel: {}, by_day: [] })), API.select('supplier_products', { eq: { supplier_id: s.id } })]);
    const ST = { pending: ['pending', 'Chờ duyệt'], approved: ['verified', 'Đang hiển thị'], hidden: ['bad', 'Tạm ẩn'], rejected: ['bad', 'Bị từ chối'] };
    const [cls, lbl] = ST[s.status] || ['', s.status];
    const max = Math.max(1, ...stats.by_day.map((d) => d.n));
    const noPhoto = products.filter((p) => !p.price_low).length;
    const old = products.filter((p) => p.updated_at && daysBetween(new Date(p.updated_at), today()) > 60).length;
    el.innerHTML = `<div class="section-head"><h1 style="margin:0">${esc(s.name)}</h1><span class="tag ${cls}">${lbl}</span></div>${s.review_note ? `<p class="note warn">Ghi chú từ quản trị: ${esc(s.review_note)}</p>` : ''}
      <div class="grid g3" style="margin:16px 0"><div class="stat"><strong>${stats.leads_30d}</strong><span>Lượt liên hệ 30 ngày</span></div><div class="stat"><strong>${stats.by_channel.zalo || 0}</strong><span>Qua Zalo</span></div><div class="stat"><strong>${stats.by_channel.phone || 0}</strong><span>Gọi điện</span></div></div>
      <div class="panel"><h3>Lượt liên hệ 30 ngày qua</h3>${(() => { const by = Object.fromEntries(stats.by_day.map((d) => [d.day, d.n])); const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(today().getFullYear(), today().getMonth(), today().getDate() - 29 + i); return { d, n: by[isoDate(d)] || 0 }; }); return `<div class="bars" role="img" aria-label="Lượt liên hệ theo ngày trong 30 ngày qua">${days.map((x) => `<i class="${x.n ? '' : 'zero'}" title="${dateVN(x.d)}: ${x.n} lượt" style="height:${x.n ? Math.max(6, (x.n / max) * 100) : 2}%"></i>`).join('')}</div><div class="bars-axis"><span>${dateVN(days[0].d).slice(0, 5)}</span><span>Hôm nay</span></div>`; })()}</div>
      <div class="panel" style="margin-top:16px"><h3>Việc cần làm</h3><ul>${s.status === 'pending' ? '<li>Gian hàng đang chờ xác minh – chúng tôi sẽ gọi cho bạn.</li>' : ''}${!products.length ? '<li><a href="/ban-hang/san-pham">Thêm sản phẩm đầu tiên</a></li>' : ''}${old ? `<li>${old} sản phẩm chưa cập nhật giá hơn 60 ngày.</li>` : ''}${noPhoto ? `<li>${noPhoto} sản phẩm chưa có giá.</li>` : ''}<li>Sắp đến mùa Tết – hãy cập nhật giá hoa, trái cây và giờ mở cửa dịp lễ.</li></ul></div>`;
  };
  Pages['seller-shop'] = async () => {
    const el = app();
    if (!Auth.user) return loginPrompt(el);
    const s = await mySupplier();
    if (!s) return (location.href = '/ban-hang/dang-ky');
    const oh = s.opening_hours || {};
    el.innerHTML = `<h1>Gian hàng</h1><div class="split right"><form class="panel" data-shop>
      <div class="field"><label for="n">Tên cửa hàng</label><input id="n" name="name" value="${esc(s.name)}" required><p class="hint">Đổi tên hoặc địa chỉ cần duyệt lại.</p></div>
      <div class="field"><label for="d">Giới thiệu</label><textarea id="d" name="description" rows="3">${esc(s.description || '')}</textarea></div>
      <div class="field"><label for="a">Địa chỉ</label><input id="a" name="address" value="${esc(s.address || '')}"></div>
      <div class="row"><div class="field"><label for="p">Điện thoại</label><input id="p" name="phone" value="${esc(s.phone || '')}"></div><div class="field"><label for="z">Zalo</label><input id="z" name="zalo" value="${esc(s.zalo || '')}"></div></div>
      <div class="row"><div class="field"><label for="h1">Giờ mở cửa T2–T7</label><input id="h1" name="mon_sat" value="${esc(oh.mon_sat || '')}"></div><div class="field"><label for="h2">Chủ nhật</label><input id="h2" name="sun" value="${esc(oh.sun || '')}"></div></div>
      <div class="field"><label for="h3">Giờ đặc biệt dịp lễ</label><input id="h3" name="holiday" value="${esc(oh.holiday || '')}" placeholder="Ví dụ: Mở từ 5:30 ngày Rằm, mùng Một"></div>
      <div class="field"><label for="dl">Khu vực và phí giao hàng</label><input id="dl" name="delivery_area" value="${esc(s.delivery_area || '')}"></div>
      <button class="btn" type="submit">Lưu thay đổi</button></form>
      <aside><p class="small muted">Xem trước như khách sẽ thấy</p><article class="card"><h3>${esc(s.name)}</h3><p>${esc(s.type || '')}, ${esc(s.district || '')}, ${esc(s.province || '')}</p><p class="small muted">Giao hàng: ${esc(s.delivery_area || 'Liên hệ')}</p>${s.status === 'approved' ? `<a href="/nha-cung-cap/${s.slug}" target="_blank">Mở trang công khai</a>` : '<span class="tag pending">Chưa hiển thị công khai</span>'}</article></aside></div>`;
    el.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = formData(e.target);
      await API.update('suppliers', { eq: { id: s.id } }, { name: f.name, description: f.description, address: f.address, phone: f.phone, zalo: f.zalo, delivery_area: f.delivery_area, opening_hours: { mon_sat: f.mon_sat, sun: f.sun, holiday: f.holiday } });
      toast('Đã lưu gian hàng');
    });
  };
  Pages['seller-products'] = async () => {
    const el = app();
    if (!Auth.user) return loginPrompt(el);
    const s = await mySupplier();
    if (!s) return (location.href = '/ban-hang/dang-ky');
    const catalog = await API.select('offering_items', { order: 'name' });
    let products = await API.select('supplier_products', { eq: { supplier_id: s.id }, order: 'id' });
    const ST = { pending: ['pending', 'Chờ duyệt'], approved: ['verified', 'Đã duyệt'], rejected: ['bad', 'Từ chối'] };
    const render = () => {
      el.innerHTML = `<div class="section-head"><h1 style="margin:0">Sản phẩm</h1><button class="btn" data-new>+ Thêm sản phẩm</button></div>
      ${products.length ? `<div class="table-scroll"><table class="data"><thead><tr><th>Sản phẩm</th><th>Giá</th><th>Còn hàng</th><th>Trạng thái</th><th>Cập nhật</th><th></th></tr></thead><tbody>${products.map((p) => `<tr><td><strong>${esc(p.name)}</strong><div class="small muted">${p.kind === 'tray' ? 'Mâm trọn gói' : p.kind === 'service' ? 'Dịch vụ' : esc(catalog.find((c) => c.id === p.item_id)?.name || '')}</div></td><td><input class="price-in" type="number" step="1000" value="${p.price_low ?? ''}" data-price="${p.id}" aria-label="Giá ${esc(p.name)}" style="width:120px;min-height:34px"></td><td><label class="check"><input type="checkbox" data-stock="${p.id}"${p.in_stock ? ' checked' : ''}> ${p.in_stock ? 'Còn' : 'Hết'}</label></td><td><span class="tag ${ST[p.status][0]}">${ST[p.status][1]}</span></td><td class="small${p.updated_at && daysBetween(new Date(p.updated_at), today()) > 60 ? '" style="color:var(--bad)' : ''}">${dateVN(p.updated_at)}</td><td><button class="linkish small" data-edit="${p.id}">Sửa</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><h3>Chưa có sản phẩm</h3><p>Thêm món bạn bán, gắn với lễ vật chuẩn để khách tìm thấy khi còn thiếu món đó.</p></div>'}`;
    };
    render();
    const edit = async (p = {}) => {
      const { value, form } = await dialog(p.id ? 'Sửa sản phẩm' : 'Thêm sản phẩm', `<div class="field"><label for="k">Loại</label><select id="k" name="kind"><option value="item">Lễ vật lẻ</option><option value="tray"${p.kind === 'tray' ? ' selected' : ''}>Mâm cúng trọn gói</option><option value="service"${p.kind === 'service' ? ' selected' : ''}>Dịch vụ</option></select></div>
        <div class="field"><label for="it">Lễ vật chuẩn tương ứng</label><select id="it" name="item_id"><option value="">Không gắn (mâm/dịch vụ)</option>${catalog.map((c) => `<option value="${c.id}"${p.item_id === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select><p class="hint">Gắn đúng món để sản phẩm hiện ra khi khách còn thiếu món này.</p></div>
        <div class="field"><label for="nm">Tên hiển thị</label><input id="nm" name="name" required value="${esc(p.name || '')}"></div>
        <div class="field"><label for="img">Ảnh sản phẩm (đường link, không bắt buộc)</label><input id="img" name="image_url" type="url" placeholder="https://…" value="${esc(p.image_url || '')}"><p class="hint">Ảnh vuông, chụp thật món bạn bán. Để trống sẽ hiện hình minh họa theo nhóm.</p></div>
        <div class="row"><div class="field"><label for="pl">Giá từ (đồng)</label><input id="pl" name="price_low" type="number" step="1000" required value="${p.price_low ?? ''}"></div><div class="field"><label for="ph">Giá đến</label><input id="ph" name="price_high" type="number" step="1000" value="${p.price_high ?? ''}"></div><div class="field"><label for="u">Đơn vị</label><input id="u" name="unit" value="${esc(p.unit || '')}"></div></div>
        <div class="field"><label for="cp">Thành phần (với mâm cúng)</label><textarea id="cp" name="components" rows="2">${esc(p.components || '')}</textarea></div>
        <div class="row"><div class="field"><label for="sv">Phù hợp số người</label><input id="sv" name="serves" type="number" value="${p.serves ?? ''}"></div><div class="field"><label for="di">Chay/mặn</label><select id="di" name="diet"><option value="">Không áp dụng</option><option value="man"${p.diet === 'man' ? ' selected' : ''}>Mặn</option><option value="chay"${p.diet === 'chay' ? ' selected' : ''}>Chay</option></select></div></div>`, [...(p.id ? [{ label: 'Xóa', value: 'del', danger: true }] : []), { label: 'Hủy', value: null }, { label: 'Lưu', value: 'ok', primary: true }]);
      if (value === 'del') { await API.remove('supplier_products', { eq: { id: p.id } }); }
      if (value === 'ok') {
        const f = formData(form);
        const row = { kind: f.kind, item_id: f.item_id ? Number(f.item_id) : null, name: f.name, price_low: Number(f.price_low), price_high: f.price_high ? Number(f.price_high) : null, unit: f.unit, components: f.components || null, serves: f.serves ? Number(f.serves) : null, diet: f.diet || null, image_url: /^https:\/\//.test(f.image_url || '') ? f.image_url : null, updated_at: new Date().toISOString() };
        if (p.id) await API.update('supplier_products', { eq: { id: p.id } }, row); else await API.insert('supplier_products', { ...row, supplier_id: s.id, status: 'pending', in_stock: true });
        toast(p.id ? 'Đã lưu' : 'Đã thêm, chờ duyệt');
      }
      products = await API.select('supplier_products', { eq: { supplier_id: s.id }, order: 'id' });
      render();
    };
    el.addEventListener('click', (e) => { if (e.target.closest('[data-new]')) edit(); const ed = e.target.closest('[data-edit]'); if (ed) edit(products.find((p) => String(p.id) === ed.dataset.edit)); });
    el.addEventListener('change', async (e) => {
      const st = e.target.closest('[data-stock]');
      if (st) { await API.update('supplier_products', { eq: { id: st.dataset.stock } }, { in_stock: st.checked }); toast(st.checked ? 'Đã bật còn hàng' : 'Đã đánh dấu tạm hết'); }
      const pr = e.target.closest('[data-price]');
      if (pr) { await API.update('supplier_products', { eq: { id: pr.dataset.price } }, { price_low: Number(pr.value), updated_at: new Date().toISOString() }); toast('Đã cập nhật giá'); }
    });
  };

  // ================= 27–32. Quản trị =================
  function guardEditor(el, admin) {
    if (!Auth.user) { loginPrompt(el, 'Trang dành cho đội vận hành.'); return false; }
    if (admin ? !Auth.isAdmin() : !Auth.isEditor()) { el.innerHTML = '<div class="empty"><h3>Bạn không có quyền truy cập</h3><p>Trang này dành cho biên tập viên và quản trị viên.</p></div>'; return false; }
    return true;
  }
  Pages.admin = async () => {
    const el = app();
    if (!guardEditor(el)) return;
    const o = await API.rpc('admin_overview');
    const tiers = o.queries_by_tier || {};
    const total = Object.values(tiers).reduce((a, b) => a + Number(b), 0) || 0;
    const free = (Number(tiers[0] || 0) + Number(tiers[1] || 0) + Number(tiers[2] || 0));
    const funnel = [['Kế hoạch đã tạo', o.plans], ['Kế hoạch có ngày', o.plans_with_date], ['Lượt liên hệ cửa hàng', o.leads_30d]];
    const fmax = Math.max(1, ...funnel.map((f) => f[1]));
    el.innerHTML = `<h1>Tổng quan</h1>
      <div class="grid g4"><div class="stat"><strong>${o.users}</strong><span>Người dùng</span></div><div class="stat"><strong>${o.events}</strong><span>Sự kiện lịch</span></div><div class="stat"><strong>${o.queries_30d}</strong><span>Câu hỏi AI 30 ngày</span></div><div class="stat"><strong>${total ? Math.round((free / total) * 100) : 0}%</strong><span>Câu hỏi không tốn AI (tầng 0–2)</span></div></div>
      <div class="grid g2" style="margin-top:16px"><div class="panel"><h3>Phễu chính</h3><div class="funnel">${funnel.map(([t, n]) => `<div><span>${t}</span><b style="width:${(n / fmax) * 100}%"></b><span>${n}</span></div>`).join('')}</div></div>
      <div class="panel"><h3>Chi phí AI 30 ngày</h3><p class="bignum">${new Intl.NumberFormat('vi-VN').format(o.tokens_30d)} token</p><p class="small">Theo tầng: ${[0, 1, 2, 3].map((t) => `tầng ${t}: ${tiers[t] || 0}`).join(', ')}. Tầng 3 mới gọi mô hình (nếu đã cấu hình Gemini).</p></div></div>
      <div class="panel" style="margin-top:16px"><h3>Cần xử lý</h3><ul><li><a href="/admin/ai">${o.pending_ai} câu trả lời AI chờ duyệt</a></li><li><a href="/admin/nha-cung-cap">${o.pending_suppliers} cửa hàng chờ xác minh</a></li><li><a href="/admin/nguoi-dung">${o.open_reports} báo cáo nội dung chưa xem</a></li><li>Sắp đến mùa Tết: <a href="/admin/le-vat">cập nhật bảng giá hoa, trái cây</a></li></ul></div>`;
  };
  Pages['admin-content'] = async () => {
    const el = app();
    if (!guardEditor(el)) return;
    let tab = 'rituals';
    const ST = { draft: 'Nháp', review: 'Chờ duyệt', published: 'Đã xuất bản' };
    const render = async () => {
      const list = await API.select(tab, { order: 'id' });
      el.innerHTML = `<div class="section-head"><h1 style="margin:0">Nội dung</h1><button class="btn quiet" data-rebuild>Cập nhật kho kiến thức cho trợ lý AI</button></div>
        <div class="tabs">${[['rituals', 'Nghi lễ'], ['prayers', 'Văn khấn'], ['articles', 'Bài viết']].map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${t}</button>`).join('')}</div>
        <div class="table-scroll"><table class="data"><thead><tr><th>Tên</th><th>Trạng thái</th><th>Cập nhật</th><th></th></tr></thead><tbody>${list.map((r) => `<tr><td><strong>${esc(r.name || r.title)}</strong><div class="small muted">${esc(r.category || r.occasion || '')}</div></td><td><select data-status="${r.id}" aria-label="Trạng thái">${Object.entries(ST).map(([k, t]) => `<option value="${k}"${r.status === k ? ' selected' : ''}>${t}</option>`).join('')}</select></td><td class="small">${dateVN(r.updated_at)}</td><td><button class="linkish small" data-edit="${r.id}">Sửa</button></td></tr>`).join('')}</tbody></table></div>
        <p class="hint">Quy trình: Nháp → Chờ duyệt (đã kiểm nguồn) → Đã xuất bản. Sau khi sửa nội dung đã xuất bản, bấm “Cập nhật kho kiến thức” để trợ lý dùng bản mới; câu trả lời AI dựa trên đoạn cũ sẽ tự chuyển sang “cần duyệt lại”.</p>`;
      el.onclick = async (e) => {
        const t = e.target.closest('[data-tab]');
        if (t) { tab = t.dataset.tab; return render(); }
        if (e.target.closest('[data-rebuild]')) { const r = await API.rpc('rebuild_knowledge'); toast(`Đã cập nhật: ${r.changed} đoạn thay đổi, ${r.stale} câu trả lời cần duyệt lại`); }
        const ed = e.target.closest('[data-edit]');
        if (ed) { const r = list.find((x) => String(x.id) === ed.dataset.edit); await (tab === 'rituals' ? editRitual(r) : editSimple(tab, r)); render(); }
      };
      el.onchange = async (e) => { const s = e.target.closest('[data-status]'); if (s) { await API.update(tab, { eq: { id: s.dataset.status } }, { status: s.value }); toast('Đã đổi trạng thái'); } };
    };
    render();
  };
  async function editSimple(table, r) {
    const isP = table === 'prayers';
    const { value, form } = await dialog('Sửa ' + (isP ? 'văn khấn' : 'bài viết'), `<div class="field"><label for="t">Tiêu đề</label><input id="t" name="title" value="${esc(r.title)}"></div>${isP ? '' : `<div class="field"><label for="ex">Tóm tắt</label><textarea id="ex" name="excerpt" rows="2">${esc(r.excerpt || '')}</textarea></div><label class="check"><input type="checkbox" name="sponsored"${r.sponsored ? ' checked' : ''}> Nội dung tài trợ</label>`}<div class="field"><label for="b">${isP ? 'Nội dung (dùng {…} cho chỗ cần điền)' : 'Nội dung (cách đoạn bằng dòng trống)'}</label><textarea id="b" name="body" rows="12">${esc(isP ? r.content : r.body)}</textarea></div><div class="field"><label for="s">Nguồn</label><input id="s" name="source" value="${esc(isP ? r.source : (r.sources || []).map((x) => x.title).join('; '))}"></div>`, [{ label: 'Hủy', value: null }, { label: 'Lưu', value: 'ok', primary: true }]);
    if (!value) return;
    const f = formData(form);
    await API.update(table, { eq: { id: r.id } }, isP ? { title: f.title, content: f.body, source: f.source } : { title: f.title, excerpt: f.excerpt, body: f.body, sponsored: !!f.sponsored, sources: f.source ? f.source.split(';').map((t) => ({ title: t.trim(), url: null })) : [] });
    toast('Đã lưu');
  }
  async function editRitual(r) {
    const [variants, items] = await Promise.all([API.select('ritual_variants', { eq: { ritual_id: r.id }, order: 'id' }), API.select('offering_items', { order: 'name' })]);
    let v = variants[0];
    const vItems = async () => API.select('variant_items', { eq: { variant_id: v.id }, order: 'priority' });
    let vi = await vItems();
    const NEED = { 'bat-buoc': 'Bắt buộc', 'nen-co': 'Nên có', 'tuy-chon': 'Tùy chọn' };
    const body = () => `<div class="field"><label for="rn">Tên</label><input id="rn" name="name" value="${esc(r.name)}"></div><div class="field"><label for="rs">Tóm tắt</label><textarea id="rs" name="summary" rows="2">${esc(r.summary || '')}</textarea></div><div class="field"><label for="rm">Ý nghĩa</label><textarea id="rm" name="meaning" rows="4">${esc(r.meaning || '')}</textarea></div><div class="field"><label for="rt">Thời gian</label><input id="rt" name="time_note" value="${esc(r.time_note || '')}"></div><div class="field"><label for="rl">Cách bày mâm</label><textarea id="rl" name="tray_layout" rows="2">${esc(r.tray_layout || '')}</textarea></div>
      <h4 style="margin-top:18px">Biến thể</h4><div class="chips" style="margin-bottom:10px">${variants.map((x) => `<button type="button" class="chip${x.id === v.id ? ' on' : ''}" data-v="${x.id}">${REGION[x.region]} – ${x.diet === 'chay' ? 'chay' : 'mặn'}</button>`).join('')}</div>
      <div class="field"><label for="st">Trình tự (mỗi dòng một bước)</label><textarea id="st" name="steps" rows="5">${esc((v.steps || []).join('\n'))}</textarea></div>
      <table class="data"><thead><tr><th>Lễ vật</th><th>Mức</th><th>SL</th><th>Theo mâm</th><th></th></tr></thead><tbody>${vi.map((x) => `<tr><td>${esc(items.find((i) => i.id === x.item_id)?.name || '')}</td><td><select name="need_${x.id}">${Object.entries(NEED).map(([k, t]) => `<option value="${k}"${x.necessity === k ? ' selected' : ''}>${t}</option>`).join('')}</select></td><td><input name="qty_${x.id}" type="number" step="0.5" value="${x.qty}" style="width:70px;min-height:34px"></td><td><input type="checkbox" name="tray_${x.id}"${x.qty_mode === 'per_tray' ? ' checked' : ''}></td><td><button type="button" class="linkish small" data-rm="${x.id}">Bỏ</button></td></tr>`).join('')}</tbody></table>
      <div class="row" style="margin-top:8px"><div class="field"><label for="ad">Thêm lễ vật</label><select id="ad" name="add_item"><option value="">Chọn</option>${items.map((i) => `<option value="${i.id}">${esc(i.name)}</option>`).join('')}</select></div></div>
      <div class="panel tint" style="margin-top:12px"><strong>Thử ngân sách</strong><div class="row"><div class="field"><label for="tp">Số người</label><input id="tp" type="number" value="6"></div><div class="field"><label for="tb">Ngân sách</label><input id="tb" type="number" step="10000" value="700000"></div><button type="button" class="btn small quiet" data-try>Tính thử</button></div><p class="small" data-try-out></p></div>`;
    const p = dialog('Sửa nghi lễ: ' + r.name, body(), [{ label: 'Hủy', value: null }, { label: 'Lưu', value: 'ok', primary: true }]);
    const dlg = $$('dialog').pop();
    dlg.addEventListener('click', async (e) => {
      const vb = e.target.closest('[data-v]');
      if (vb) { v = variants.find((x) => String(x.id) === vb.dataset.v); vi = await vItems(); $('.dlg-body', dlg).innerHTML = body(); }
      const rm = e.target.closest('[data-rm]');
      if (rm) { await API.remove('variant_items', { eq: { id: rm.dataset.rm } }); vi = await vItems(); $('.dlg-body', dlg).innerHTML = body(); }
      if (e.target.closest('[data-try]')) { const out = await post('/api/plan/preview', { ritual: r.slug, region: v.region, diet: v.diet, people: Number($('#tp', dlg).value), budget: Number($('#tb', dlg).value) }); $('[data-try-out]', dlg).textContent = out ? `Dự kiến ${vnd(out.alloc.total)} cho ${out.alloc.items.length} món (${out.alloc.trays} mâm), mức tối thiểu ${vnd(out.alloc.min_cost)}${out.alloc.status === 'duoi-muc-toi-thieu' ? ' – ngân sách thấp hơn mức tối thiểu' : ''}. Kết quả theo dữ liệu đã lưu.` : 'Không tính được.'; }
    });
    const { value, form } = await p;
    if (!value) return;
    const f = formData(form);
    await API.update('rituals', { eq: { id: r.id } }, { name: f.name, summary: f.summary, meaning: f.meaning, time_note: f.time_note, tray_layout: f.tray_layout });
    await API.update('ritual_variants', { eq: { id: v.id } }, { steps: f.steps.split('\n').map((s) => s.trim()).filter(Boolean) });
    for (const x of vi) await API.update('variant_items', { eq: { id: x.id } }, { necessity: f['need_' + x.id], qty: Number(f['qty_' + x.id]), qty_mode: f['tray_' + x.id] ? 'per_tray' : 'fixed' });
    if (f.add_item) await API.insert('variant_items', { variant_id: v.id, item_id: Number(f.add_item), necessity: 'nen-co', qty: 1, qty_mode: 'fixed', priority: vi.length + 1 });
    toast('Đã lưu nghi lễ. Nhớ cập nhật kho kiến thức cho trợ lý.');
  }
  Pages['admin-items'] = async () => {
    const el = app();
    if (!guardEditor(el)) return;
    const [items, prices] = await Promise.all([API.select('offering_items', { order: 'group_name' }), API.select('price_reference', {})]);
    const P = (id, r) => prices.find((p) => p.item_id === id && p.region === r) || {};
    const stale = (p) => p.updated_at && daysBetween(new Date(p.updated_at), today()) > 60;
    el.innerHTML = `<div class="section-head"><h1 style="margin:0">Lễ vật & bảng giá</h1><div class="row"><button class="btn quiet small" data-csv>Xuất CSV</button><label class="btn quiet small" style="cursor:pointer">Nhập CSV<input type="file" accept=".csv" data-import hidden></label><button class="btn small" data-new>+ Lễ vật</button></div></div>
      <p class="hint">Mỗi ô: tiết kiệm / phổ biến / chu đáo (đồng). Ô viền đỏ là giá cũ hơn 60 ngày. Sửa xong ô nào lưu ngay ô đó.</p>
      <div class="table-scroll"><table class="data"><thead><tr><th>Lễ vật</th>${Object.values(REGION).map((r) => `<th>${r}</th>`).join('')}</tr></thead><tbody>${items.map((i) => `<tr><td><strong>${esc(i.name)}</strong><div class="small muted">${esc(i.group_name)}, ${esc(i.unit)}</div></td>${Object.keys(REGION).map((r) => { const p = P(i.id, r); return `<td style="${stale(p) ? 'box-shadow:inset 0 0 0 2px var(--bad)' : ''}">${['price_low', 'price_mid', 'price_high'].map((k) => `<input type="number" step="1000" value="${p[k] ?? ''}" data-pid="${p.id || ''}" data-item="${i.id}" data-region="${r}" data-k="${k}" aria-label="${esc(i.name)} ${REGION[r]} ${k}" style="width:92px;min-height:30px;padding:4px 6px;margin:1px 0">`).join('<br>')}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
    el.addEventListener('change', async (e) => {
      const inp = e.target.closest('[data-k]');
      if (inp) {
        if (inp.dataset.pid) await API.update('price_reference', { eq: { id: inp.dataset.pid } }, { [inp.dataset.k]: Number(inp.value), updated_at: new Date().toISOString() });
        else { const [row] = await API.insert('price_reference', { item_id: Number(inp.dataset.item), region: inp.dataset.region, [inp.dataset.k]: Number(inp.value) }); inp.dataset.pid = row.id; }
        inp.closest('td').style.boxShadow = '';
        toast('Đã lưu giá');
      }
      const file = e.target.closest('[data-import]');
      if (file && file.files[0]) {
        const text = await file.files[0].text();
        let n = 0;
        for (const line of text.split(/\r?\n/).slice(1)) {
          const [slug, region, lo, mid, hi] = line.split(',').map((s) => s.trim());
          const it = items.find((i) => i.slug === slug);
          const p = it && P(it.id, region);
          if (p && p.id) { await API.update('price_reference', { eq: { id: p.id } }, { price_low: Number(lo), price_mid: Number(mid), price_high: Number(hi), updated_at: new Date().toISOString() }); n++; }
        }
        toast(`Đã cập nhật ${n} dòng giá`);
        setTimeout(() => location.reload(), 800);
      }
    });
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-csv]')) {
        const rows = ['slug,region,price_low,price_mid,price_high'];
        items.forEach((i) => Object.keys(REGION).forEach((r) => { const p = P(i.id, r); rows.push([i.slug, r, p.price_low ?? '', p.price_mid ?? '', p.price_high ?? ''].join(',')); }));
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
        a.download = 'bang-gia.csv';
        a.click();
      }
      if (e.target.closest('[data-new]')) {
        const { value, form } = await dialog('Thêm lễ vật', '<div class="field"><label for="n">Tên</label><input id="n" name="name" required></div><div class="row"><div class="field"><label for="g">Nhóm</label><input id="g" name="group_name" required list="grp"></div><div class="field"><label for="u">Đơn vị</label><input id="u" name="unit" required></div></div><div class="field"><label for="m">Ý nghĩa</label><textarea id="m" name="meaning" rows="2"></textarea></div><datalist id="grp">' + [...new Set(items.map((i) => i.group_name))].map((g) => `<option value="${esc(g)}">`).join('') + '</datalist>', [{ label: 'Hủy', value: null }, { label: 'Thêm', value: 'ok', primary: true }]);
        if (!value) return;
        const f = formData(form);
        await API.insert('offering_items', { ...f, slug: slugify(f.name) });
        toast('Đã thêm lễ vật');
        location.reload();
      }
    });
  };
  Pages['admin-suppliers'] = async () => {
    const el = app();
    if (!guardEditor(el, true)) return;
    let tab = 'pending';
    const CHECKS = [['phone', 'Đã gọi điện xác nhận'], ['address', 'Địa chỉ khớp bản đồ'], ['price', 'Giá hợp lý so với thị trường'], ['photo', 'Ảnh thật của cửa hàng']];
    const render = async () => {
      const [sups, prods] = await Promise.all([API.select('suppliers', { order: '-created_at' }), API.select('supplier_products', { eq: { status: 'pending' } })]);
      const list = tab === 'products' ? [] : sups.filter((s) => s.status === tab);
      el.innerHTML = `<h1>Duyệt cửa hàng</h1><div class="tabs">${[['pending', 'Chờ duyệt'], ['approved', 'Đang hiển thị'], ['hidden', 'Tạm ẩn'], ['rejected', 'Từ chối'], ['products', 'Sản phẩm chờ duyệt']].map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${t} (${k === 'products' ? prods.length : sups.filter((s) => s.status === k).length})</button>`).join('')}</div>
      ${tab === 'products' ? (prods.length ? `<table class="data"><thead><tr><th>Sản phẩm</th><th>Cửa hàng</th><th>Giá</th><th></th></tr></thead><tbody>${prods.map((p) => `<tr><td><strong>${esc(p.name)}</strong><div class="small">${esc(p.components || '')}</div></td><td>${esc(sups.find((s) => s.id === p.supplier_id)?.name || '')}</td><td>${vnd(p.price_low)}</td><td><button class="btn small" data-prod="${p.id}" data-st="approved">Duyệt</button> <button class="btn small danger" data-prod="${p.id}" data-st="rejected">Từ chối</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty"><p>Không có sản phẩm chờ duyệt.</p></div>')
        : list.length ? list.map((s) => `<article class="panel" style="margin-bottom:12px"><div class="section-head" style="margin:0"><h3 style="margin:0">${esc(s.name)}</h3><span class="small muted">Đăng ký ${dateVN(s.created_at)}</span></div><p class="small">${esc(s.type || '')}, ${esc(s.address || '')}, ${esc(s.district || '')}, ${esc(s.province || '')}. Điện thoại ${esc(s.phone || '')}. Giao: ${esc(s.delivery_area || '')}</p>${s.storefront_photo_url ? `<p class="small"><a href="${esc(s.storefront_photo_url)}" target="_blank" rel="noopener">Ảnh mặt tiền</a></p>` : ''}${s.lat ? `<p class="small"><a href="https://www.google.com/maps?q=${s.lat},${s.lng}" target="_blank" rel="noopener">Xem vị trí</a></p>` : ''}
          <form data-review="${s.id}"><div class="chips">${CHECKS.map(([k, t]) => `<label class="chip"><input type="checkbox" name="c_${k}"${(s.verify_checklist || {})[k] ? ' checked' : ''}> ${t}</label>`).join('')}</div><div class="field" style="margin-top:10px"><label for="rn${s.id}">Ghi chú gửi người bán</label><input id="rn${s.id}" name="note" value="${esc(s.review_note || '')}"></div>
          <div class="row"><button class="btn small" name="act" value="approved">Duyệt và xác minh</button><button class="btn small quiet" name="act" value="pending">Yêu cầu bổ sung</button><button class="btn small quiet" name="act" value="hidden">Tạm ẩn</button><button class="btn small danger" name="act" value="rejected">Từ chối</button></div></form></article>`).join('') : '<div class="empty"><p>Không có cửa hàng nào.</p></div>'}`;
    };
    render();
    el.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) { tab = t.dataset.tab; return render(); }
      const p = e.target.closest('[data-prod]');
      if (p) { await API.update('supplier_products', { eq: { id: p.dataset.prod } }, { status: p.dataset.st }); toast('Đã cập nhật'); render(); }
    });
    el.addEventListener('submit', async (e) => {
      const f = e.target.closest('[data-review]');
      if (!f) return;
      e.preventDefault();
      const d = formData(f);
      const act = e.submitter.value;
      const checklist = Object.fromEntries(CHECKS.map(([k]) => [k, !!d['c_' + k]]));
      const patch = { status: act, review_note: d.note || null, verify_checklist: checklist };
      if (act === 'approved') { patch.verified = Object.values(checklist).filter(Boolean).length >= 2; patch.verified_at = patch.verified ? new Date().toISOString() : null; }
      const [sup] = await API.update('suppliers', { eq: { id: f.dataset.review } }, patch);
      // Duyệt gian hàng thì chủ gian hàng (đang là người dùng thường) được nâng lên vai trò "người bán"
      if (act === 'approved' && sup?.owner_id) await API.update('profiles', { eq: { id: sup.owner_id, role: 'user' } }, { role: 'seller' }).catch(() => null);
      toast(act === 'approved' ? (patch.verified ? 'Đã duyệt và gắn huy hiệu xác minh' : 'Đã duyệt (chưa đủ mục để gắn huy hiệu xác minh)') : 'Đã cập nhật');
      render();
    });
  };
  Pages['admin-ai'] = async () => {
    const el = app();
    if (!guardEditor(el)) return;
    let tab = 'queue';
    const render = async () => {
      if (tab === 'eval') return renderEval();
      const all = await API.select('ai_answers', { order: '-hit_count' });
      const list = tab === 'queue' ? all.filter((a) => ['pending', 'stale'].includes(a.status)) : tab === 'flagged' ? all.filter((a) => a.not_helpful > 0 && a.status !== 'rejected') : all.filter((a) => a.status === 'approved');
      el.innerHTML = `<h1>Duyệt trả lời AI</h1><div class="tabs">${[['queue', `Chờ duyệt (${all.filter((a) => ['pending', 'stale'].includes(a.status)).length})`], ['flagged', 'Bị báo chưa đúng'], ['approved', 'Đã duyệt'], ['eval', 'Bộ kiểm thử']].map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${t}</button>`).join('')}</div>
        <p class="hint">Sắp theo số lần được dùng lại – câu phổ biến nên duyệt trước. Câu trả lời đã duyệt được hiện với nhãn “đã kiểm duyệt” cho các câu hỏi tương tự.</p>
        ${list.length ? list.map((a) => `<article class="panel" style="margin-bottom:12px"><div class="section-head" style="margin:0 0 6px"><h3 style="margin:0">${esc(a.question)}</h3><span>${a.status === 'stale' ? '<span class="tag bad">Nguồn đã thay đổi</span> ' : ''}${a.no_source ? '<span class="tag bad">Chưa có nguồn</span> ' : ''}<span class="tag">Dùng lại ${a.hit_count} lần</span> <span class="tag">Hữu ích ${a.helpful} / Chưa đúng ${a.not_helpful}</span></span></div>
          <p class="small muted">Khóa: ${esc(a.cache_key)}. Nguồn sinh: ${esc(a.provider || '')}. ${dateVN(a.created_at)}</p>
          <form data-ans="${a.id}"><div class="field"><label for="at${a.id}">Câu trả lời</label><textarea id="at${a.id}" name="text" rows="4">${esc((a.answer?.blocks || []).map((b) => b.text || (b.items || []).join('\n')).join('\n'))}</textarea></div>
          <p class="small">Nguồn: ${(a.sources || []).map((s) => `<a href="${esc(s.url)}" target="_blank">${esc(s.title)}</a>`).join('; ') || 'không có'}</p>
          <div class="row"><button class="btn small" name="act" value="approved">${a.status === 'approved' ? 'Lưu' : 'Duyệt'}</button><button class="btn small danger" name="act" value="rejected">Loại bỏ</button></div></form></article>`).join('') : '<div class="empty"><p>Không có câu trả lời nào ở mục này.</p></div>'}`;
    };
    const renderEval = async () => {
      const cases = await API.select('ai_eval_cases', { order: 'id' });
      el.innerHTML = `<h1>Duyệt trả lời AI</h1><div class="tabs">${[['queue', 'Chờ duyệt'], ['flagged', 'Bị báo chưa đúng'], ['approved', 'Đã duyệt'], ['eval', 'Bộ kiểm thử']].map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${t}</button>`).join('')}</div>
        <div class="section-head"><p class="hint" style="margin:0">Chạy lại sau mỗi lần đổi nội dung, prompt hoặc mô hình để biết chất lượng có giảm không.</p><div class="row"><button class="btn small quiet" data-add-case>+ Câu hỏi</button><button class="btn small" data-run>Chạy kiểm thử</button></div></div>
        <table class="data"><thead><tr><th>Câu hỏi</th><th>Từ khóa mong đợi</th><th>Kết quả gần nhất</th></tr></thead><tbody>${cases.map((c) => `<tr><td>${esc(c.question)}</td><td class="small">${(c.expected_keywords || []).map(esc).join(', ')}</td><td class="small">${c.last_result ? `<span class="tag ${c.last_result.pass ? 'verified' : 'bad'}">${c.last_result.pass ? 'Đạt' : 'Chưa đạt'}</span> tầng ${c.last_result.tier}, ${dateVN(c.last_run_at)}` : 'Chưa chạy'}</td></tr>`).join('')}</tbody></table>`;
    };
    render();
    el.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) { tab = t.dataset.tab; return render(); }
      if (e.target.closest('[data-run]')) {
        const cases = await API.select('ai_eval_cases', { order: 'id' });
        const { results } = await post('/api/ask/eval', { cases });
        for (const r of results) await API.update('ai_eval_cases', { eq: { id: r.id } }, { last_result: r, last_run_at: new Date().toISOString() });
        toast(`Đạt ${results.filter((r) => r.pass).length}/${results.length} câu`);
        renderEval();
      }
      if (e.target.closest('[data-add-case]')) {
        const { value, form } = await dialog('Thêm câu hỏi kiểm thử', '<div class="field"><label for="q">Câu hỏi</label><input id="q" name="q" required></div><div class="field"><label for="k">Từ khóa phải có trong câu trả lời</label><input id="k" name="k" required placeholder="Ngăn cách bằng dấu phẩy"></div>', [{ label: 'Hủy', value: null }, { label: 'Thêm', value: 'ok', primary: true }]);
        if (value) { const f = formData(form); await API.insert('ai_eval_cases', { question: f.q, expected_keywords: f.k.split(',').map((s) => s.trim()).filter(Boolean) }); renderEval(); }
      }
    });
    el.addEventListener('submit', async (e) => {
      const f = e.target.closest('[data-ans]');
      if (!f) return;
      e.preventDefault();
      const act = e.submitter.value;
      const text = formData(f).text;
      await API.update('ai_answers', { eq: { id: f.dataset.ans } }, { status: act, answer: { blocks: [{ type: 'text', text }] }, answer_text: text, reviewed_by: Auth.user.id, reviewed_at: new Date().toISOString(), no_source: act === 'approved' ? false : undefined });
      toast(act === 'approved' ? 'Đã duyệt' : 'Đã loại bỏ');
      render();
    });
  };
  Pages['admin-users'] = async () => {
    const el = app();
    if (!guardEditor(el)) return;
    let tab = 'reports';
    const render = async () => {
      if (tab === 'reports') {
        const reps = await API.select('content_reports', { order: '-created_at' });
        el.innerHTML = `<h1>Người dùng & báo cáo</h1><div class="tabs"><button class="on" data-tab="reports">Báo cáo nội dung</button>${Auth.isAdmin() ? '<button data-tab="users">Người dùng</button>' : ''}</div>
          ${reps.length ? `<table class="data"><thead><tr><th>Nội dung</th><th>Vấn đề</th><th>Chi tiết</th><th>Ngày</th><th></th></tr></thead><tbody>${reps.map((r) => `<tr><td><a href="${r.target_type === 'ritual' ? '/nghi-le/' : r.target_type === 'supplier' ? '/nha-cung-cap/' : r.target_type === 'article' ? '/bai-viet/' : r.target_type === 'prayer' ? '/van-khan/' : '#'}${esc(r.target_id)}">${esc(r.target_type)}: ${esc(r.target_id)}</a></td><td>${esc(r.reason || '')}</td><td class="small">${esc(r.detail || '')}</td><td class="small">${dateVN(r.created_at)}</td><td>${r.status === 'open' ? `<button class="btn small" data-rep="${r.id}" data-st="resolved">Đã xử lý</button> <button class="btn small quiet" data-rep="${r.id}" data-st="dismissed">Bỏ qua</button>` : `<span class="tag">${r.status === 'resolved' ? 'Đã xử lý' : 'Bỏ qua'}</span>`}</td></tr>`).join('')}</tbody></table>` : '<div class="empty"><p>Chưa có báo cáo.</p></div>'}`;
      } else {
        const users = await API.select('profiles', { order: '-created_at' });
        el.innerHTML = `<h1>Người dùng & báo cáo</h1><div class="tabs"><button data-tab="reports">Báo cáo nội dung</button><button class="on" data-tab="users">Người dùng</button></div>
          <p class="hint">Quản trị chỉ xem thông tin tài khoản, không xem ngày giỗ hay nếp nhà của người dùng.</p>
          <table class="data"><thead><tr><th>Tên</th><th>Email</th><th>Vùng</th><th>Vai trò</th><th>Tham gia</th></tr></thead><tbody>${users.map((u) => `<tr><td>${esc(u.display_name || '')}</td><td>${esc(u.email || '')}</td><td>${REGION[u.region] || ''}</td><td><select data-role="${u.id}" aria-label="Vai trò">${Object.entries(ROLE).map(([k, t]) => `<option value="${k}"${u.role === k ? ' selected' : ''}>${t}</option>`).join('')}</select></td><td class="small">${dateVN(u.created_at)}</td></tr>`).join('')}</tbody></table>`;
      }
    };
    render();
    el.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) { tab = t.dataset.tab; return render(); }
      const r = e.target.closest('[data-rep]');
      if (r) { await API.update('content_reports', { eq: { id: r.dataset.rep } }, { status: r.dataset.st }); render(); }
    });
    el.addEventListener('change', async (e) => { const s = e.target.closest('[data-role]'); if (s) { await API.update('profiles', { eq: { id: s.dataset.role } }, { role: s.value }); toast('Đã đổi vai trò'); } });
  };

  window.Pages = Pages;
})();
