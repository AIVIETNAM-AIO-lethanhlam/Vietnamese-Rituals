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
      await post('/api/report', { type: 'contact', id: (Auth.user && Auth.user.email) || 'an-danh', reason: $('#ct-topic').value, detail: $('#ct-msg').value });
      e.target.reset();
      toast('Đã gửi góp ý. Cảm ơn bạn!');
    });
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
      // Chỉ đủ số hàng (tuần) để chứa tháng đang xem – thường 5 hàng, kèm vài ngày đầu/cuối của tháng kề
      const lead = (new Date(y, m, 1).getDay() + 6) % 7;
      const total = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7) * 7;
      for (let i = 0; i < total; i++) {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        const { l, out } = eventsOn(d);
        const isToday = d.getTime() === today().getTime();
        const kinds = new Set(out.map((o) => o.kind));
        const hl = kinds.has('gov') ? ' hl-gov' : kinds.has('sys') ? ' hl-sys' : kinds.has('fam') ? ' hl-fam' : '';
        cells.push(`<button class="day${d.getMonth() !== m ? ' other' : ' in-month'}${i >= total - 7 ? ' last-row' : ''}${isToday ? ' today' : ''}${hl}" data-date="${isoDate(d)}" aria-label="${dateVN(d)}${isToday ? ' (hôm nay)' : ''}, âm lịch ${l.day}/${l.month}${out.length ? ', ' + out.map((o) => o.name).join(', ') : ''}"><span class="day-top"><span class="d">${d.getDate()}</span></span><span class="l${l.day === 1 || l.day === 15 ? ' key' : ''}">${l.day === 1 ? `1/${l.month}${l.leap ? 'N' : ''}` : l.day}</span>${out.slice(0, 1).map((o) => `<span class="label ${o.kind}">${esc(o.name)}</span>`).join('')}${out.length > 1 ? `<span class="label more">+${out.length - 1} sự kiện</span>` : ''}</button>`);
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
        <div class="panel tint" style="margin-top:28px"><h3>Nhà bạn cũng có ngày giỗ cần nhớ?</h3><p class="small">Đăng nhập để lưu ngày giỗ theo âm lịch và nhận lời nhắc mỗi năm.</p><a class="btn small" href="/cua-toi">Lưu ngày giỗ của nhà bạn</a></div></div>`;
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
    const next = qs('next') || '/cua-toi';
    const after = () => (localStorage.getItem('pendingPlan') ? '/ke-hoach/moi' : next);
    if (Auth.user) {
      if (next === '/ke-hoach/moi' || localStorage.getItem('pendingPlan')) return (location.href = '/ke-hoach/moi');
      location.href = next;
      return;
    }
    let mode = location.pathname === '/dang-ky' ? 'signup' : 'login';
    const terms = '<p class="hint auth-terms">Khi tiếp tục, bạn đồng ý với <a href="/chinh-sach/dieu-khoan">điều khoản</a> và <a href="/chinh-sach/quyen-rieng-tu">chính sách quyền riêng tư</a>.</p>';
    const loginForm = `<form data-login novalidate>
        <div class="field"><label for="li-em">Email</label><input id="li-em" name="email" type="email" required autocomplete="username" placeholder="ban@email.com"></div>
        <div class="field"><label for="li-pw">Mật khẩu</label><input id="li-pw" name="password" type="password" required autocomplete="current-password" minlength="6"></div>
        <p class="form-error small" role="alert" hidden></p>
        <button class="btn auth-submit" type="submit">Đăng nhập</button>
      </form>`;
    const signupForm = `<form data-signup novalidate>
        <div class="field"><label for="su-name">Họ và tên</label><input id="su-name" name="full_name" required autocomplete="name" placeholder="Nguyễn Văn A"></div>
        <div class="field"><label for="su-em">Email</label><input id="su-em" name="email" type="email" required autocomplete="email" placeholder="ban@email.com"></div>
        <div class="field"><label for="su-ph">Số điện thoại</label><input id="su-ph" name="phone" type="tel" required autocomplete="tel" inputmode="tel" placeholder="0901 234 567"></div>
        <div class="field"><label for="su-pw">Mật khẩu</label><input id="su-pw" name="password" type="password" required autocomplete="new-password" minlength="6"><p class="hint">Ít nhất 6 ký tự.</p></div>
        <div class="field"><label for="su-pw2">Xác nhận mật khẩu</label><input id="su-pw2" name="password2" type="password" required autocomplete="new-password"></div>
        <p class="form-error small" role="alert" hidden></p>
        <button class="btn auth-submit" type="submit">Tạo tài khoản</button>
      </form>`;
    function render() {
      document.title = (mode === 'signup' ? 'Tạo tài khoản' : 'Đăng nhập') + ' – Nghi Lễ Việt';
      el.innerHTML = `<div class="auth-wrap"><div class="auth-card">
        <img class="auth-logo" src="/img/logo-full.svg" alt="Nghi Lễ Việt" width="150" height="110">
        <h1>${mode === 'signup' ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>
        ${next === '/hoi-dap' ? '<div class="note auth-why">Đăng nhập hoặc tạo tài khoản miễn phí để dùng <strong>Trợ lý lên kế hoạch</strong>.</div>' : ''}
        <div class="auth-tabs" role="tablist"><button type="button" role="tab" aria-selected="${mode === 'login'}" data-mode="login">Đăng nhập</button><button type="button" role="tab" aria-selected="${mode === 'signup'}" data-mode="signup">Tạo tài khoản</button></div>
        ${window.App.CFG.demo ? '<div class="note">Bản chạy thử dùng tài khoản demo có sẵn dữ liệu mẫu.</div><button class="btn auth-submit" data-demo-in>Vào bằng tài khoản demo</button>' : `
        ${mode === 'signup' ? signupForm : loginForm}
        <div class="auth-or"><span>hoặc</span></div>
        <button class="btn quiet auth-submit" type="button" data-google>Tiếp tục với Google</button>
        ${terms}`}
        <p class="auth-switch small">${mode === 'signup' ? 'Đã có tài khoản? <button type="button" class="linkish" data-mode="login">Đăng nhập</button>' : 'Chưa có tài khoản? <button type="button" class="linkish" data-mode="signup">Tạo tài khoản</button>'}</p>
      </div></div>`;
      $(mode === 'signup' ? '#su-name' : '#li-em')?.focus();
    }
    const fail = (form, msg) => { const e = $('.form-error', form); e.textContent = msg; e.hidden = false; $('button[type=submit]', form).disabled = false; };
    el.addEventListener('click', (e) => {
      const m = e.target.closest('[data-mode]');
      if (m && m.dataset.mode !== mode) { mode = m.dataset.mode; history.replaceState(null, '', (mode === 'signup' ? '/dang-ky' : '/dang-nhap') + location.search); render(); }
      if (e.target.closest('[data-demo-in]')) { localStorage.removeItem('demoOut'); location.href = after(); }
      if (e.target.closest('[data-google]')) Auth.signInGoogle(after()).catch((er) => toast(er.message));
    });
    el.addEventListener('submit', async (e) => {
      const form = e.target;
      e.preventDefault();
      $('.form-error', form).hidden = true;
      $('button[type=submit]', form).disabled = true;
      const f = formData(form);
      if (form.matches('[data-login]')) {
        if (!f.email || !f.password) return fail(form, 'Vui lòng nhập email và mật khẩu.');
        try { await Auth.signInPassword(f.email.trim(), f.password); location.href = after(); } catch (er) { fail(form, er.message); }
        return;
      }
      const phone = (f.phone || '').replace(/[^0-9+]/g, '');
      if (!f.full_name?.trim()) return fail(form, 'Vui lòng nhập họ và tên.');
      if (!/^\S+@\S+\.\S+$/.test(f.email || '')) return fail(form, 'Email chưa đúng định dạng.');
      if (!/^\+?[0-9]{9,14}$/.test(phone)) return fail(form, 'Số điện thoại chưa đúng (9–14 chữ số).');
      if ((f.password || '').length < 6) return fail(form, 'Mật khẩu cần ít nhất 6 ký tự.');
      if (f.password !== f.password2) return fail(form, 'Mật khẩu xác nhận không khớp.');
      try {
        const r = await Auth.signUp({ email: f.email.trim(), password: f.password, full_name: f.full_name.trim(), phone }, after());
        if (r.session) { location.href = after(); return; }
        el.innerHTML = `<div class="auth-wrap"><div class="auth-card"><h1>Kiểm tra hộp thư</h1><p>Chúng tôi đã gửi email xác nhận tới <strong>${esc(f.email)}</strong>. Bấm vào đường dẫn trong thư để kích hoạt tài khoản, sau đó đăng nhập bằng mật khẩu vừa tạo.</p><p class="small muted">Không thấy thư? Xem cả mục Spam hoặc thử lại sau vài phút.</p><a class="btn auth-submit" href="/dang-nhap">Về trang đăng nhập</a></div></div>`;
      } catch (er) { fail(form, er.message); }
    });
    render();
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

  // ================= 22. Tài khoản =================
  Pages.account = async () => {
    const el = app();
    if (!Auth.user) return loginPrompt(el);
    const u = Auth.user;
    const pref = JSON.parse(localStorage.getItem('remindPref') || '{"channel":"email","hour":"07:00","days":"7,1","monthly":false}');
    const [links, hasPw, pending] = await Promise.all([API.select('share_links', { eq: { revoked: false } }).catch(() => []), Auth.hasPassword().catch(() => true), Auth.pendingEmail().catch(() => null)]);
    if (qs('doi-email')) {
      // Quay lại từ link xác nhận trong email
      history.replaceState(null, '', '/tai-khoan');
      Auth.rememberProfile({});
      setTimeout(() => toast(pending ? 'Đã xác nhận một bước. Hãy bấm nốt link xác nhận trong email còn lại.' : 'Đã đổi email đăng nhập thành công.', 5000), 300);
    }
    el.innerHTML = `
      <form class="panel" data-profile novalidate><h3>Hồ sơ</h3><div class="row"><div class="field"><label for="pn">Tên hiển thị</label><input id="pn" name="display_name" required maxlength="60" value="${esc(u.display_name || '')}"></div><div class="field"><label for="pp">Số điện thoại</label><input id="pp" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="0901 234 567" value="${esc(u.phone || '')}"><p class="hint">Tự điền sẵn khi bạn đặt hàng.</p></div></div>
        <div class="row"><div class="field"><label for="pr">Vùng</label><select id="pr" name="region"><option value="">Chưa chọn</option>${Object.entries(REGION).map(([k, t]) => `<option value="${k}"${u.region === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div><div class="field"><label for="pv">Tỉnh / thành phố</label><input id="pv" name="province" value="${esc(u.province || '')}"><p class="hint">Để gợi ý cửa hàng gần bạn.</p></div></div>
        <p class="form-error small" role="alert" hidden></p><button class="btn" type="submit">Lưu hồ sơ</button></form>
      <div class="panel" style="margin-top:16px" data-email-box><h3>Email đăng nhập</h3>
        <div class="email-line"><div><strong>${esc(u.email || '')}</strong><p class="small muted" style="margin:2px 0 0">Dùng để đăng nhập và nhận thông báo.</p></div><button class="btn quiet" type="button" data-change-email>Đổi email</button></div>
        ${pending ? `<p class="note" style="margin:12px 0 0">Đang chờ xác nhận email mới <strong>${esc(pending)}</strong>. Mở hộp thư và bấm link xác nhận để hoàn tất (có thể cần xác nhận ở cả email cũ). Trong lúc chờ, bạn vẫn đăng nhập bằng email hiện tại.</p>` : ''}
      </div>
      <form class="panel" style="margin-top:16px" data-remind><h3>Nhắc nhở</h3><div class="row"><div class="field"><label for="rc">Kênh nhận nhắc</label><select id="rc" name="channel"><option value="email">Email</option><option value="push"${pref.channel === 'push' ? ' selected' : ''}>Thông báo trình duyệt</option></select></div><div class="field"><label for="rh">Giờ nhận</label><input id="rh" name="hour" type="time" value="${pref.hour}"></div><div class="field"><label for="rd">Mặc định nhắc trước (ngày)</label><input id="rd" name="days" value="${pref.days}"></div></div><label class="check"><input type="checkbox" name="monthly"${pref.monthly ? ' checked' : ''}> Nhắc mùng Một và ngày Rằm hằng tháng</label><p class="hint">Nhắc qua email sẽ hoạt động khi tính năng gửi email của Nghi Lễ Việt được bật. Hiện lời nhắc hiển thị ở biểu tượng chuông trên đầu trang.</p><button class="btn quiet" type="submit">Lưu cài đặt nhắc</button></form>
      <form class="panel" style="margin-top:16px" data-password novalidate><h3>${hasPw ? 'Đổi mật khẩu' : 'Đặt mật khẩu'}</h3>
        <p class="small">${hasPw ? 'Nên đổi mật khẩu ngay sau lần đăng nhập đầu tiên nếu tài khoản do Nghi Lễ Việt cấp.' : 'Bạn đang đăng nhập bằng Google. Đặt thêm mật khẩu để đăng nhập được bằng email.'}</p>
        <div class="row">
          ${hasPw ? `<div class="field"><label for="pw-cur">Mật khẩu hiện tại</label><input id="pw-cur" name="current" type="password" autocomplete="current-password" required></div>` : ''}
          <div class="field"><label for="pw-new">Mật khẩu mới</label><input id="pw-new" name="next" type="password" autocomplete="new-password" minlength="6" required><p class="hint">Ít nhất 6 ký tự.</p></div>
          <div class="field"><label for="pw-new2">Nhập lại mật khẩu mới</label><input id="pw-new2" name="next2" type="password" autocomplete="new-password" required></div>
        </div>
        <p class="form-error small" role="alert" hidden></p>
        <button class="btn" type="submit">${hasPw ? 'Đổi mật khẩu' : 'Đặt mật khẩu'}</button>
      </form>
      <div class="panel" style="margin-top:16px"><h3>Quyền riêng tư</h3><p class="small">Theo Luật Bảo vệ dữ liệu cá nhân 2025, bạn có quyền xem, tải về và xóa dữ liệu của mình.</p><p class="small">Link chia sẻ đang mở: <strong>${links.length}</strong></p><div class="row"><button class="btn quiet" data-export>Tải toàn bộ dữ liệu (JSON)</button><button class="btn danger" data-wipe>Xóa toàn bộ dữ liệu gia đình</button></div></div>
      <div class="row" style="margin-top:16px">${Auth.isEditor() ? '<a class="btn quiet" href="/admin">Trang quản trị</a>' : ''}${u.role === 'seller' || Auth.isAdmin() ? '<a class="btn quiet" href="/ban-hang">Trung tâm người bán</a>' : ''}<button class="btn quiet" data-out>Đăng xuất</button></div>`;
    el.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = formData(e.target);
      if (e.target.matches('[data-profile]')) {
        const err = $('.form-error', e.target);
        const fail = (m) => { err.textContent = m; err.hidden = false; };
        err.hidden = true;
        const name = (f.display_name || '').trim();
        const phone = (f.phone || '').replace(/[^0-9+]/g, '');
        if (!name) return fail('Vui lòng nhập tên hiển thị.');
        if (phone && !/^\+?[0-9]{9,14}$/.test(phone)) return fail('Số điện thoại chưa đúng (9–14 chữ số).');
        const patch = { display_name: name, phone: phone || null, region: f.region || null, province: f.province || null };
        try { await API.update('profiles', { eq: { id: u.id } }, patch); } catch (x) { return fail(x.message || 'Chưa lưu được, vui lòng thử lại.'); }
        Auth.rememberProfile(patch);
        toast('Đã lưu hồ sơ');
        return;
      }
      if (e.target.matches('[data-password]')) {
        const form = e.target, err = $('.form-error', form), btn = $('button[type=submit]', form);
        const fail = (m) => { err.textContent = m; err.hidden = false; };
        err.hidden = true;
        if (hasPw && !f.current) return fail('Vui lòng nhập mật khẩu hiện tại.');
        if ((f.next || '').length < 6) return fail('Mật khẩu mới cần ít nhất 6 ký tự.');
        if (f.next !== f.next2) return fail('Mật khẩu nhập lại chưa khớp.');
        if (hasPw && f.next === f.current) return fail('Mật khẩu mới phải khác mật khẩu hiện tại.');
        btn.disabled = true; btn.textContent = 'Đang lưu…';
        try {
          await Auth.changePassword(f.current, f.next);
          form.reset();
          toast('Đã đổi mật khẩu. Lần sau hãy đăng nhập bằng mật khẩu mới.', 4000);
        } catch (x) { fail(x.message); }
        btn.disabled = false; btn.textContent = hasPw ? 'Đổi mật khẩu' : 'Đặt mật khẩu';
        return;
      }
      if (e.target.matches('[data-remind]')) { localStorage.setItem('remindPref', JSON.stringify({ ...f, monthly: !!f.monthly })); if (f.channel === 'push' && 'Notification' in window) await Notification.requestPermission(); toast('Đã lưu cài đặt nhắc'); }
    });
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-out]')) Auth.signOut();
      if (e.target.closest('[data-change-email]')) {
        const { value, form } = await dialog('Đổi email đăng nhập', `<p class="small">Chúng tôi sẽ gửi thư xác nhận tới email mới (có thể gửi cả tới email hiện tại). Email chỉ đổi sau khi bạn bấm link trong thư.</p>
          <div class="field"><label for="ce-old">Email hiện tại</label><input id="ce-old" value="${esc(u.email || '')}" disabled></div>
          <div class="field"><label for="ce-new">Email mới</label><input id="ce-new" name="email" type="email" required autocomplete="email" placeholder="ban@email.com"></div>`, [{ label: 'Hủy', value: null }, { label: 'Gửi thư xác nhận', value: 'ok', primary: true }]);
        if (!value) return;
        const email = (formData(form).email || '').trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Email chưa đúng định dạng.');
        if (email === (u.email || '').toLowerCase()) return toast('Email mới trùng với email hiện tại.');
        try {
          const r = await Auth.changeEmail(email);
          if (r && r.changed) {
            // Hệ thống không yêu cầu xác nhận qua email: đổi xong ngay
            Auth.rememberProfile({ email });
            await dialog('Đã đổi email', `<p>Từ giờ bạn đăng nhập bằng <strong>${esc(email)}</strong>.</p>`, [{ label: 'Xong', value: null, primary: true }]);
            location.reload();
            return;
          }
          await dialog('Kiểm tra hộp thư', `<p>Đã gửi thư xác nhận tới <strong>${esc(email)}</strong>. Mở thư và bấm link xác nhận để hoàn tất.</p><p class="small muted">Nếu hệ thống yêu cầu, hãy xác nhận cả thư gửi tới email hiện tại. Không thấy thư? Xem mục Spam hoặc thử lại sau vài phút. Trong lúc chờ, bạn vẫn đăng nhập bằng email cũ.</p>`, [{ label: 'Đã hiểu', value: null, primary: true }]);
          location.reload();
        } catch (x) { toast(x.message, 5000); }
        return;
      }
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


  // ================= Dùng chung: đơn hàng =================
  const ORDER_ST = { moi: 'Đang xử lý', da_xac_nhan: 'Đã xác nhận', dang_giao: 'Đang giao hàng', hoan_thanh: 'Giao hàng thành công', da_huy: 'Đã hủy' };
  const PAY_ST = { cod: 'Thanh toán khi nhận hàng', chuyen_khoan: 'Chuyển khoản – chờ thanh toán', da_thanh_toan: 'Đã thanh toán' };
  const PAY_SHORT = { cod: 'Khi nhận hàng', chuyen_khoan: 'Chờ thanh toán', da_thanh_toan: 'Đã thanh toán' };
  const payPill = (p) => `<span class="pay-st ${p || 'cod'}">${PAY_SHORT[p] || PAY_SHORT.cod}</span>`;
  const evLabel = (st) => (st && st.startsWith('pay_') ? `Thanh toán: ${PAY_ST[st.slice(4)] || st}` : ORDER_ST[st] || st);
  // Đơn "đã giao dịch": đang giao, giao thành công hoặc đã thanh toán (quản trị chỉ theo dõi các đơn này)
  const isTransacted = (o) => o.status !== 'da_huy' && (o.status === 'dang_giao' || o.status === 'hoan_thanh' || o.payment_status === 'da_thanh_toan');
  const isBuying = (o) => !['hoan_thanh', 'da_huy'].includes(o.status);
  const ORDER_FLOW = ['moi', 'da_xac_nhan', 'dang_giao', 'hoan_thanh'];
  const ost = (s) => `<span class="ost ${s}">${ORDER_ST[s] || s}</span>`;
  const dt = (s) => (s ? new Date(s).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
  const orderSteps = (s) => (s === 'da_huy' ? '<p class="note warn">Đơn đã hủy.</p>' : `<div class="order-steps" aria-label="Tiến trình đơn: ${ORDER_ST[s]}">${ORDER_FLOW.map((k, i) => `<span class="${i <= ORDER_FLOW.indexOf(s) ? 'done' : ''}">${ORDER_ST[k]}</span>`).join('')}</div>`);
  const deliverText = (o) => [o.deliver_on ? dateVN(o.deliver_on) : '', o.deliver_time || ''].filter(Boolean).join(', ') || 'Sớm nhất có thể';

  async function orderBundle(o) {
    const [items, events] = await Promise.all([
      API.select('order_items', { eq: { order_id: o.id }, order: 'id' }).catch(() => []),
      API.select('order_events', { eq: { order_id: o.id }, order: 'created_at' }).catch(() => []),
    ]);
    return { items, events };
  }
  // Tài khoản nhận tiền của Nghi Lễ Việt (quản trị viên cập nhật)
  const payInfo = async () => (await API.one('app_settings', { eq: { key: 'payment' } }).catch(() => null))?.value || {};
  // Mã ngân hàng theo chuẩn VietQR, để tự tạo mã QR có sẵn số tiền và nội dung
  const VIETQR = { vietcombank: '970436', vietinbank: '970415', bidv: '970418', agribank: '970405', techcombank: '970407', 'mb bank': '970422', mbbank: '970422', mb: '970422', acb: '970416', vpbank: '970432', tpbank: '970423', sacombank: '970403', hdbank: '970437', vib: '970441', shb: '970443', ocb: '970448', seabank: '970440', msb: '970426', eximbank: '970431', lpbank: '970449', 'nam a bank': '970428', 'bac a bank': '970409', 'cake by vpbank': '546034', timo: '963388' };
  const autoQr = (pay, amount, memo) => {
    const code = VIETQR[String(pay.bank_name || '').trim().toLowerCase()];
    if (!code || !pay.bank_account) return '';
    return `https://img.vietqr.io/image/${code}-${encodeURIComponent(pay.bank_account)}-compact2.png?amount=${Number(amount) || 0}&addInfo=${encodeURIComponent(memo || '')}&accountName=${encodeURIComponent(pay.bank_holder || '')}`;
  };
  // Khung "Thông tin chuyển khoản": mã QR ở trên, thông tin tài khoản bên dưới
  const nlvBankHtml = (pay, amount, memo, preview = false) => {
    const ok = pay.bank_account && pay.bank_name;
    const qr = pay.bank_qr || (ok ? autoQr(pay, amount, memo) : '');
    return `<div class="fcard nlv-bank"><h3>Thông tin chuyển khoản</h3>
      <div class="nlv-qr-box">${qr ? `<img class="nlv-qr" src="${esc(qr)}" alt="Mã QR chuyển khoản Nghi Lễ Việt" onerror="this.parentNode.innerHTML='&lt;span class=&quot;nlv-qr-empty&quot;&gt;Chưa có mã QR&lt;/span&gt;'">` : '<span class="nlv-qr-empty">Chưa có mã QR</span>'}${qr ? '<span class="small muted">Mở app ngân hàng và quét mã</span>' : ''}</div>
      ${ok ? `<dl class="kv nlv-kv"><dt>Ngân hàng</dt><dd>${esc(pay.bank_name)}</dd><dt>Số tài khoản</dt><dd><strong>${esc(pay.bank_account)}</strong> ${preview ? '' : copyBtn(pay.bank_account)}</dd><dt>Chủ tài khoản</dt><dd>${esc(pay.bank_holder || '')}</dd><dt>Nội dung</dt><dd><strong>${esc(memo)}</strong> ${preview ? '' : copyBtn(memo)}</dd></dl>`
        : `<p class="warn-text" style="margin:12px 0 0">Nghi Lễ Việt đang cập nhật tài khoản nhận tiền. Vui lòng liên hệ <a href="mailto:hotro@nghileviet.vn">hotro@nghileviet.vn</a> hoặc chọn sửa đơn để thanh toán khi nhận hàng.</p>${Auth.isAdmin && Auth.isAdmin() ? '<p style="margin:10px 0 0"><a class="btn small" href="/admin/thanh-toan">Thêm thông tin chuyển khoản</a></p>' : ''}`}
      <div class="nlv-amount"><span>Số tiền cần chuyển</span><strong>${vnd(amount)}</strong>${preview ? '' : copyBtn(String(amount), 'Sao chép số tiền')}</div></div>`;
  };
  const canCancel = (o) => ['moi', 'da_xac_nhan'].includes(o.status) && o.payment_status !== 'da_thanh_toan';
  const awaitingTransfer = (o) => o.payment_status === 'chuyen_khoan' && o.status !== 'da_huy';
  // Sửa đơn: hủy đơn chưa thanh toán và đưa các món về lại giỏ để khách chọn lại
  async function editOrder(o, items) {
    const c = await dialog('Chỉnh sửa đơn hàng?', `<p>Đơn <strong>${esc(o.code)}</strong> sẽ được hủy và ${items.length} sản phẩm quay lại giỏ hàng để bạn thêm, bớt rồi đặt lại.</p>`, [{ label: 'Không', value: null }, { label: 'Sửa đơn', value: 'y', primary: true }]);
    if (!c.value) return false;
    await API.rpc('cancel_my_order', { p_order_id: o.id, p_note: 'Khách sửa đơn, đặt lại' });
    for (const i of items) if (i.product_id) await App.Cart.add({ product_id: i.product_id, option: i.option_name || '', qty: i.qty, name: i.name, price: i.unit_price, image: i.image_url, supplier_id: o.supplier_id });
    await App.Cart.sync();
    try { sessionStorage.setItem('nlv-cart-pick', JSON.stringify(items.map((i) => App.Cart.key({ product_id: i.product_id, option: i.option_name || '' })))); } catch (e) { /* bỏ qua */ }
    location.href = '/gio-hang';
    return true;
  }
  async function cancelOrder(o, supName) {
    const c = await dialog('Hủy đơn này?', `<p>Đơn <strong>${esc(o.code)}</strong>${supName ? ` của ${esc(supName)}` : ''} sẽ chuyển sang “Đã hủy”.</p>`, [{ label: 'Giữ đơn', value: null }, { label: 'Hủy đơn', value: 'y', danger: true }]);
    if (!c.value) return false;
    await API.rpc('cancel_my_order', { p_order_id: o.id });
    toast('Đã hủy đơn ' + o.code);
    return true;
  }
  function orderDetailHtml(o, { items, events }, sup) {
    return `<div class="order-detail">${orderSteps(o.status)}
      <dl class="kv"><dt>Mã đơn</dt><dd><strong>${esc(o.code)}</strong></dd><dt>Đặt lúc</dt><dd>${dt(o.created_at)}</dd>${sup ? `<dt>Nhà cung cấp</dt><dd>${esc(sup.name)}</dd>` : ''}<dt>Người nhận</dt><dd>${esc(o.customer_name)} · <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a></dd><dt>Địa chỉ</dt><dd>${esc(o.address)}</dd><dt>Giao</dt><dd>${esc(deliverText(o))}</dd><dt>Thanh toán</dt><dd>${payPill(o.payment_status)}</dd>${o.note ? `<dt>Ghi chú</dt><dd>${esc(o.note)}</dd>` : ''}</dl>
      <ul class="items-mini">${items.map((i) => `<li>${i.image_url ? `<img src="${esc(i.image_url)}" alt="">` : ''}<span>${esc(i.name)}${i.option_name ? ` <span class="small muted">(${esc(i.option_name)})</span>` : ''}<br><span class="small muted">${i.qty} × ${vnd(i.unit_price)}</span></span><strong>${vnd(i.qty * i.unit_price)}</strong></li>`).join('')}</ul>
      <p style="text-align:right;margin:8px 0 14px">Tổng cộng: <strong style="font-size:1.15rem;color:var(--copper)">${vnd(o.total)}</strong> <span class="small muted">· ${esc((PAY_ST[o.payment_status] || PAY_ST.cod).toLowerCase())}</span></p>
      ${events.length ? `<h4 style="margin:0 0 6px">Lịch sử đơn</h4><ul class="timeline">${events.map((e) => `<li class="${e.status && e.status.startsWith('pay_') ? 'pay' : ''}"><span><strong>${evLabel(e.status)}</strong> <span class="small muted">${dt(e.created_at)}</span>${e.note ? `<br><span class="small">${esc(e.note)}</span>` : ''}</span></li>`).join('')}</ul>` : ''}</div>`;
  }
  async function supplierMap() {
    const list = await API.select('suppliers', { order: 'name' }).catch(() => []);
    return Object.fromEntries(list.map((s) => [s.id, s]));
  }

  // ================= Cá nhân hóa kế hoạch: xem trước trực tiếp =================
  Pages.personalize = async () => {
    const form = $('[data-ph-form]');
    const out = $('[data-ph-preview]');
    if (!form || !out) return;
    const set = (k, v) => { const dd = $(`[data-k="${k}"]`, out); if (dd) dd.textContent = v; };
    const upd = () => {
      const f = formData(form);
      const sel = $('#p-loai');
      set('loai', sel && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : '—');
      if (f.ngay) { const d = new Date(f.ngay + 'T00:00:00'); set('ngay', `${WEEKDAY[d.getDay()]}, ${dateVN(d)} (${lunarText(d)})`); } else set('ngay', 'Chưa chọn');
      set('vung', REGION[f.vung] || '—');
      const n = Math.max(1, Number(f.nguoi) || 1);
      set('nguoi', `${n} người (${Math.max(1, Math.ceil(n / 8))} mâm)`);
      set('an', f.an === 'chay' ? 'Chay' : 'Mặn');
      set('ngansach', f.ngansach ? vnd(f.ngansach) : 'Chưa rõ');
    };
    $$('[name=quick]', form).forEach((r) => r.addEventListener('change', () => { $('#p-loai').value = r.value; upd(); }));
    form.addEventListener('input', upd);
    form.addEventListener('change', upd);
    upd();
  };

  // ================= Marketplace: bộ lọc =================
  Pages.market = async () => {
    // Gửi form: bỏ các ô trống để URL gọn
    $$('form.filters, .market-search form').forEach((f) => f.addEventListener('submit', () => {
      [...f.elements].forEach((i) => { if ((i.tagName === 'INPUT' || i.tagName === 'SELECT') && !i.value) i.disabled = true; });
      // Thanh giá ở hai đầu (0đ / 10 triệu) nghĩa là không giới hạn → không đưa lên URL
      const lo = f.querySelector('input[name="gia-tu"]'), hi = f.querySelector('input[name="gia-den"]');
      if (lo && Number(lo.value) <= 0) lo.disabled = true;
      if (hi && Number(hi.value) >= Number(hi.max)) hi.disabled = true;
      try { sessionStorage.setItem('nlv-market-scroll', String(window.scrollY)); } catch (e) { /* bỏ qua */ }
    }));
    // Giữ nguyên vị trí cuộn sau khi lọc, để người dùng không bị đưa về đầu trang
    try {
      const y = sessionStorage.getItem('nlv-market-scroll');
      if (y !== null) { sessionStorage.removeItem('nlv-market-scroll'); window.scrollTo(0, Number(y)); }
    } catch (e) { /* bỏ qua */ }
    // Bộ lọc tự áp dụng: tích danh mục / khu vực / chay-mặn / xác minh là lọc ngay; ô giá lọc khi rời ô hoặc nhấn Enter
    const form = $('#f-market');
    if (!form) return;
    const apply = () => (form.requestSubmit ? form.requestSubmit() : form.submit());
    form.addEventListener('change', (e) => {
      if (e.target.matches('input[type=checkbox], input[type=radio]')) apply();
      else if (e.target.matches('input[type=number], input[type=range]')) apply();
    });
    form.setAttribute('aria-description', 'Kết quả cập nhật ngay khi bạn chọn');
    // Thanh trượt giá hai đầu: kéo để chọn khoảng, thả chuột là lọc
    const pr = $('[data-price-range]', form);
    if (pr) {
      const MAX = Number(pr.dataset.max);
      const [lo, hi] = $$('input[type=range]', pr);
      const fill = $('.pr-fill', pr);
      const paint = (moved) => {
        const STEP = Number(lo.step) || 50000;
        let a = Number(lo.value), b = Number(hi.value);
        // Hai nút không vượt qua nhau, luôn cách nhau ít nhất 1 bước giá
        if (b - a < STEP) {
          if (moved === hi) { b = Math.max(STEP, b); a = Math.max(0, b - STEP); lo.value = a; hi.value = b; }
          else { a = Math.min(MAX - STEP, a); b = a + STEP; lo.value = a; hi.value = b; }
        }
        fill.style.left = (a / MAX) * 100 + '%';
        fill.style.right = 100 - (b / MAX) * 100 + '%';
        $('[data-lo]', pr).textContent = vnd(a);
        $('[data-hi]', pr).textContent = vnd(b);
        lo.setAttribute('aria-valuetext', vnd(a));
        hi.setAttribute('aria-valuetext', vnd(b));
      };
      // Bấm vào thanh: chọn nút gần điểm bấm nhất (khi hai nút sát nhau vẫn kéo đúng nút)
      const pickNearest = (e) => {
        if (e.buttons) return; // đang kéo thì giữ nguyên nút
        const r = e.currentTarget.getBoundingClientRect();
        const v = Math.max(0, Math.min(1, (e.clientX - r.left - 11) / (r.width - 22))) * MAX; // 11px = nửa nút kéo
        const dl = Math.abs(v - Number(lo.value)), dh = Math.abs(v - Number(hi.value));
        const pickLo = dl < dh || (dl === dh && v < Number(lo.value));
        lo.style.zIndex = pickLo ? 5 : 3;
        hi.style.zIndex = pickLo ? 3 : 5;
      };
      // Rê chuột trên thanh là đã chọn sẵn nút gần nhất, để lúc bấm kéo đúng nút
      $('.pr-track', pr).addEventListener('pointermove', pickNearest);
      $('.pr-track', pr).addEventListener('pointerenter', pickNearest);
      lo.addEventListener('input', () => paint(lo));
      hi.addEventListener('input', () => paint(hi));
      paint();
    }
  };

  // ================= Chi tiết sản phẩm: ảnh, quy cách, số lượng, thêm vào giỏ =================
  Pages.product = async () => {
    const { product: p } = pageData();
    const gal = $('[data-gallery]');
    if (gal) gal.addEventListener('click', (e) => {
      const b = e.target.closest('[data-src]');
      if (!b) return;
      $('[data-main]', gal).src = b.dataset.src;
      $$('[data-src]', gal).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    });
    const form = $('[data-add-cart]');
    if (!form || !p) return;
    const qty = $('[name=qty]', form);
    const price = () => Number(($('[name=option]:checked', form) || {}).dataset?.price || p.options[0].price);
    const showPrice = () => { $('[data-price]').textContent = vnd(price() * Math.max(1, Number(qty.value) || 1)); };
    form.addEventListener('change', showPrice);
    qty.addEventListener('input', showPrice);
    $$('[data-step]', form).forEach((b) => b.addEventListener('click', () => { qty.value = Math.max(1, Math.min(99, (Number(qty.value) || 1) + Number(b.dataset.step))); showPrice(); }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const act = e.submitter ? e.submitter.value : 'cart';
      const opt = ($('[name=option]:checked', form) || {}).value || p.options[0].name;
      const added = App.Cart.add({ product_id: p.id, slug: p.slug, name: p.name, option: opt, price: price(), qty: Math.max(1, Math.min(99, Number(qty.value) || 1)), image: p.image, supplier_id: p.supplier_id, supplier_name: p.supplier_name, unit: p.unit });
      if (act === 'buy') {
        // "Mua ngay": vào giỏ với đúng món này được chọn sẵn
        try { sessionStorage.setItem('nlv-cart-pick', JSON.stringify([App.Cart.key({ product_id: p.id, option: opt })])); } catch (x) { /* bỏ qua */ }
        Promise.resolve(added).finally(() => { location.href = '/gio-hang'; });
        return;
      }
      toast('Đã thêm vào giỏ hàng');
    });
  };

  // ================= Chi tiết nghi lễ =================
  Pages.ritual = async () => {
    // Nút "Lưu", "Thêm vào lịch", "Lập kế hoạch" dùng hành vi chung (initCommon).
  };

  // ================= Hợp tác nhà cung cấp =================
  Pages.partner = async () => {
    const form = $('[data-partner-form]');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('.form-error', form);
      err.hidden = true;
      const f = new FormData(form);
      const p = { business_name: f.get('business_name'), contact_name: f.get('contact_name') || null, email: f.get('email'), phone: String(f.get('phone') || '').replace(/[\s.-]/g, ''), province: f.get('province'), branches: f.get('branches') || null, categories: f.getAll('categories'), message: f.get('message') || null };
      const btn = $('button[type=submit]', form);
      btn.disabled = true;
      try {
        await API.rpc('submit_partner_request', { p });
        form.innerHTML = `<h3>Đã nhận đăng ký của ${esc(p.business_name)}</h3><p>Chúng tôi sẽ liên hệ qua <strong>${esc(p.email)}</strong> hoặc số <strong>${esc(p.phone)}</strong> trong 1–2 ngày làm việc để xác minh và tạo tài khoản cho bạn.</p><a class="btn light" href="/">Về trang chủ</a>`;
      } catch (x) {
        err.textContent = x.message;
        err.hidden = false;
        btn.disabled = false;
      }
    });
  };

  // ================= Giỏ hàng và đặt hàng =================
  Pages.cart = async () => {
    const el = app();
    el.innerHTML = '<div class="wrap" style="padding-top:40px;padding-bottom:40px"><p class="muted">Đang tải giỏ hàng…</p></div>';
    await (App.Cart.ready || Promise.resolve());
    // Món đang chọn để thanh toán – chỉ được thuộc MỘT nhà cung cấp
    let picked = new Set();
    try { picked = new Set(JSON.parse(sessionStorage.getItem('nlv-cart-pick') || '[]')); sessionStorage.removeItem('nlv-cart-pick'); } catch (e) { picked = new Set(); }
    const K = App.Cart.key;
    const pickedSupplier = () => { const it = App.Cart.get().find((x) => picked.has(K(x))); return it ? it.supplier_id : null; };
    const prune = () => { const keys = new Set(App.Cart.get().map(K)); picked = new Set([...picked].filter((k) => keys.has(k))); };
    // Mặc định chọn sẵn toàn bộ món của nhà cung cấp đầu tiên
    if (!picked.size) { const first = App.Cart.get().find((x) => x.available !== false); if (first) App.Cart.get().filter((x) => x.supplier_id === first.supplier_id && x.available !== false).forEach((x) => picked.add(K(x))); }
    const u = Auth.user || {};
    const tmr = new Date(); tmr.setDate(tmr.getDate() + 1);
    let form = { customer_name: u.display_name || '', phone: u.phone || '', address: '', deliver_on: isoDate(tmr), deliver_time: '', note: '', payment: 'cod' };
    const keepForm = () => { const f = $('[data-checkout]', el); if (f) form = { ...form, ...formData(f) }; };
    const render = () => {
      keepForm();
      prune();
      const list = App.Cart.get();
      if (!list.length) {
        el.innerHTML = '<div class="wrap" style="padding:56px 0 72px"><div class="empty-f"><h3>Giỏ hàng đang trống</h3><p>Chọn lễ vật, mâm cúng từ các nhà cung cấp đã xác minh.</p><a class="btn" href="/marketplace">Mở Marketplace</a></div></div>';
        return;
      }
      const groups = [];
      list.forEach((x, i) => { let g = groups.find((y) => y.id === x.supplier_id); if (!g) groups.push((g = { id: x.supplier_id, name: x.supplier_name, rows: [] })); g.rows.push([x, i]); });
      const sel = list.filter((x) => picked.has(K(x)));
      const supId = pickedSupplier();
      const supName = sel.length ? sel[0].supplier_name : '';
      const total = sel.reduce((s2, x) => s2 + x.price * x.qty, 0);
      const count = sel.reduce((s2, x) => s2 + x.qty, 0);
      el.innerHTML = `<div class="wrap"><div class="cart-layout">
        <div>
          <p class="cart-rule"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.5"/></svg><span>Mỗi lần đặt hàng chỉ thanh toán được sản phẩm của <strong>một nhà cung cấp</strong>. Bạn có thể chọn cả shop hoặc từng món; các shop còn lại vẫn nằm trong giỏ để đặt sau.</span></p>
          ${groups.map((g) => {
            const avail = g.rows.filter(([x]) => x.available !== false);
            const nPick = avail.filter(([x]) => picked.has(K(x))).length;
            const all = avail.length && nPick === avail.length;
            const other = supId != null && supId !== g.id;
            const sub = g.rows.reduce((s2, [x]) => s2 + x.price * x.qty, 0);
            return `<section class="cart-group${other ? ' is-other' : ''}${nPick ? ' is-active' : ''}" aria-label="Sản phẩm của ${esc(g.name)}">
            <div class="cart-group-head">
              <label class="cg-check"><input type="checkbox" data-pick-group="${g.id}"${all ? ' checked' : ''}${nPick && !all ? ' data-mixed="1"' : ''}${avail.length ? '' : ' disabled'}><span>Chọn cả shop</span></label>
              <span class="cg-name">${esc(g.name)}</span>
              <span class="small muted cg-meta">${g.rows.length} sản phẩm · ${vnd(sub)}</span>
              ${other ? `<button class="btn small light cg-switch" type="button" data-switch="${g.id}">Thanh toán shop này</button>` : ''}
            </div>
            ${g.rows.map(([x, i]) => `<div class="cart-item${picked.has(K(x)) ? ' picked' : ''}${x.available === false ? ' off' : ''}">
              <label class="ci-check"><input type="checkbox" data-pick="${esc(K(x))}"${picked.has(K(x)) ? ' checked' : ''}${x.available === false ? ' disabled' : ''} aria-label="Chọn ${esc(x.name)} (${esc(x.option)}) để thanh toán"></label>
              <img src="${esc(x.image || '/img/sp-trai-cay.jpg')}" alt="">
              <div><h3><a href="/san-pham/${esc(x.slug)}">${esc(x.name)}</a></h3><div class="opt">${esc(x.option)} · ${vnd(x.price)} / ${esc(x.unit || 'phần')}</div>${x.available === false ? '<div class="small warn-text">Tạm ngừng bán – bỏ khỏi giỏ hoặc chọn món khác</div>' : ''}</div>
              <span class="qty"><button type="button" data-q="${i}" data-d="-1" aria-label="Giảm số lượng ${esc(x.name)}">−</button><input type="number" min="1" max="99" value="${x.qty}" data-qi="${i}" aria-label="Số lượng ${esc(x.name)}"><button type="button" data-q="${i}" data-d="1" aria-label="Tăng số lượng ${esc(x.name)}">+</button></span>
              <div style="display:flex;align-items:center;gap:4px"><span class="line-total">${vnd(x.price * x.qty)}</span><button class="rm" type="button" data-rm="${i}" aria-label="Bỏ ${esc(x.name)} khỏi giỏ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button></div></div>`).join('')}</section>`;
          }).join('')}
        </div>
        <aside class="summary-card fcard"><h3>Thông tin giao hàng</h3>
          <div class="pay-for${sel.length ? '' : ' empty'}">${sel.length ? `<span class="small muted">Đang thanh toán cho</span><strong>${esc(supName)}</strong><span class="small">Đã chọn ${sel.length} món (${count} sản phẩm)</span>` : '<span class="small">Chưa chọn sản phẩm nào. Tích vào món hoặc “Chọn cả shop” để thanh toán.</span>'}</div>
          <form data-checkout novalidate>
            <div class="field"><label for="ck-name">Họ tên người nhận</label><input id="ck-name" name="customer_name" required autocomplete="name" value="${esc(form.customer_name)}"></div>
            <div class="field"><label for="ck-phone">Số điện thoại</label><input id="ck-phone" name="phone" type="tel" required autocomplete="tel" value="${esc(form.phone)}"></div>
            <div class="field"><label for="ck-addr">Địa chỉ giao hàng</label><textarea id="ck-addr" name="address" rows="2" required autocomplete="street-address">${esc(form.address)}</textarea></div>
            <div class="row"><div class="field"><label for="ck-day">Ngày nhận</label><input id="ck-day" name="deliver_on" type="date" min="${isoDate(today())}" value="${esc(form.deliver_on)}"></div>
              <div class="field"><label for="ck-time">Khung giờ</label><select id="ck-time" name="deliver_time">${['Sáng (6:00 – 10:00)', 'Trưa (10:00 – 13:00)', 'Chiều (13:00 – 17:00)', 'Tối (17:00 – 20:00)'].map((t) => `<option${form.deliver_time === t ? ' selected' : ''}>${t}</option>`).join('')}</select></div></div>
            <div class="field"><label for="ck-note">Ghi chú cho nhà cung cấp</label><textarea id="ck-note" name="note" rows="2" placeholder="Ví dụ: gọi trước khi giao, mâm cúng giỗ ông nội">${esc(form.note)}</textarea></div>
            <fieldset class="pay-choose"><legend>Cách thanh toán</legend>
              <label class="pay-opt"><input type="radio" name="payment" value="cod"${form.payment !== 'chuyen_khoan' ? ' checked' : ''}><span><strong>Thanh toán khi nhận hàng</strong><small>Trả tiền mặt cho người giao</small></span></label>
              <label class="pay-opt"><input type="radio" name="payment" value="chuyen_khoan"${form.payment === 'chuyen_khoan' ? ' checked' : ''}><span><strong>Chuyển khoản</strong><small>Chuyển cho Nghi Lễ Việt, hiện số tài khoản ngay sau khi đặt</small></span></label></fieldset>
            <div class="line"><span>Tạm tính (${count} sản phẩm)</span><span>${vnd(total)}</span></div>
            <div class="line"><span>Phí giao hàng</span><span class="free-ship">Miễn phí</span></div>
            <div class="grand"><span>Tổng cộng</span><strong>${vnd(total)}</strong></div>
            <p class="small muted" style="margin:8px 0 12px">Nhà cung cấp gọi xác nhận trước khi giao.</p>
            <p class="form-error small" role="alert" hidden></p>
            <button class="btn block" type="submit"${sel.length ? '' : ' disabled'}>${!Auth.user ? 'Đăng nhập để đặt hàng' : sel.length ? `Đặt hàng · ${vnd(total)}` : 'Chọn sản phẩm để đặt hàng'}</button>
          </form></aside></div></div>`;
      $$('[data-mixed]', el).forEach((c) => (c.indeterminate = true));
    };
    render();
    const pickSupplierOnly = (supplierId, keys) => {
      const before = pickedSupplier();
      const list = App.Cart.get();
      if (before != null && before !== supplierId) {
        picked = new Set();
        toast(`Đã chuyển sang thanh toán cho ${list.find((x) => x.supplier_id === supplierId)?.supplier_name || 'shop này'} – mỗi lần chỉ một nhà cung cấp`, 4200);
      }
      keys.forEach((k) => picked.add(k));
    };
    el.addEventListener('change', async (e) => {
      const one = e.target.closest('[data-pick]');
      if (one) {
        const it = App.Cart.get().find((x) => K(x) === one.dataset.pick);
        if (one.checked) pickSupplierOnly(it.supplier_id, [K(it)]); else picked.delete(K(it));
        return render();
      }
      const grp = e.target.closest('[data-pick-group]');
      if (grp) {
        const sid = App.Cart.get().find((x) => String(x.supplier_id) === grp.dataset.pickGroup)?.supplier_id;
        const keys = App.Cart.get().filter((x) => x.supplier_id === sid && x.available !== false).map(K);
        if (grp.checked) pickSupplierOnly(sid, keys); else keys.forEach((k) => picked.delete(k));
        return render();
      }
      if (e.target.matches('[data-qi]')) { keepForm(); App.Cart.setQty(Number(e.target.dataset.qi), Number(e.target.value) || 1); render(); }
    });
    el.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-switch]');
      if (sw) {
        const sid = App.Cart.get().find((x) => String(x.supplier_id) === sw.dataset.switch)?.supplier_id;
        pickSupplierOnly(sid, App.Cart.get().filter((x) => x.supplier_id === sid && x.available !== false).map(K));
        render();
        $('.summary-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const q = e.target.closest('[data-q]');
      if (q) { keepForm(); const it = App.Cart.get()[q.dataset.q]; App.Cart.setQty(Number(q.dataset.q), it.qty + Number(q.dataset.d)); return render(); }
      const rm = e.target.closest('[data-rm]');
      if (rm) { keepForm(); const it = App.Cart.get()[rm.dataset.rm]; picked.delete(K(it)); App.Cart.remove(Number(rm.dataset.rm)); toast('Đã bỏ khỏi giỏ'); render(); }
    });
    el.addEventListener('submit', async (e) => {
      if (!e.target.matches('[data-checkout]')) return;
      e.preventDefault();
      if (!Auth.user) { location.href = '/dang-nhap?next=/gio-hang'; return; }
      const f = e.target;
      const err = $('.form-error', f);
      err.hidden = true;
      const d = formData(f);
      d.phone = String(d.phone || '').replace(/[\s.-]/g, '');
      const sel = App.Cart.get().filter((x) => picked.has(K(x)));
      const sups = new Set(sel.map((x) => x.supplier_id));
      const problem = !sel.length ? 'Chọn ít nhất một sản phẩm để đặt hàng.' : sups.size > 1 ? 'Mỗi lần chỉ thanh toán được sản phẩm của một nhà cung cấp.' : d.customer_name.trim().length < 2 ? 'Vui lòng nhập họ tên người nhận.' : !/^\+?[0-9]{9,14}$/.test(d.phone) ? 'Số điện thoại chưa đúng, vui lòng kiểm tra lại.' : d.address.trim().length < 6 ? 'Vui lòng nhập địa chỉ giao hàng đầy đủ.' : '';
      if (problem) { err.textContent = problem; err.hidden = false; return; }
      const btn = $('button[type=submit]', f);
      btn.disabled = true;
      btn.textContent = 'Đang đặt hàng…';
      try {
        const items = sel.map((x) => ({ product_id: x.product_id, option: x.option, qty: x.qty }));
        const res = await API.rpc('place_order', { p: { ...d, payment: d.payment === 'chuyen_khoan' ? 'chuyen_khoan' : 'cod', deliver_on: d.deliver_on || null, items } });
        const orders = Array.isArray(res) ? res : [];
        const token = await App.accessToken();
        post('/api/orders/notify', { order_ids: orders.map((o) => o.id), token }).catch(() => null);
        // Chỉ bỏ các món vừa đặt; món của shop khác vẫn ở lại trong giỏ
        await App.Cart.removeKeys(sel.map(K));
        location.href = '/don-hang?ma=' + encodeURIComponent(orders.map((o) => o.code).join(','));
      } catch (x) {
        err.textContent = x.message;
        err.hidden = false;
        btn.disabled = false;
        btn.textContent = 'Đặt hàng';
      }
    });
  };

  // ================= Đặt hàng thành công =================
  Pages['order-done'] = async () => {
    const el = app();
    await (App.Cart.ready || Promise.resolve());
    const codes = (qs('ma') || '').split(',').filter(Boolean);
    let orders = [];
    if (Auth.user && codes.length) orders = await API.select('orders', { in: { code: codes } }).catch(() => []);
    const sups = orders.length ? await supplierMap() : {};
    const toPay = orders.filter(awaitingTransfer);
    const more = App.Cart.count() ? `<div class="fcard tinted" style="margin-top:16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><span>Giỏ hàng còn <strong>${App.Cart.count()} sản phẩm</strong> chưa đặt.</span><a class="btn small" href="/gio-hang">Thanh toán tiếp</a></div>` : '';
    if (!toPay.length) {
      el.innerHTML = `<div class="wrap" style="padding-top:40px;padding-bottom:72px;max-width:760px">
        <div class="fcard" style="text-align:center;padding:32px"><h2 style="margin:0 0 6px">${orders.some((o) => o.status === 'da_huy') && orders.every((o) => o.status === 'da_huy') ? 'Đơn hàng đã hủy' : 'Đơn hàng đã được gửi đến nhà cung cấp'}</h2><p style="margin:0 0 6px">Mã đơn: <strong>${codes.map(esc).join(', ') || '—'}</strong></p><p class="small muted" style="margin:0">Theo dõi trạng thái trong <a href="/cua-toi#don-hang">Của tôi › Đơn hàng của tôi</a>.</p></div>
        ${orders.map((o) => `<div class="fcard" style="margin-top:16px"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center"><h3 style="margin:0">${esc(sups[o.supplier_id]?.name || 'Nhà cung cấp')}</h3>${ost(o.status)}</div><p class="small" style="margin:6px 0 0">${esc(o.code)} · ${vnd(o.total)} · giao ${esc(deliverText(o))} · ${esc(PAY_ST[o.payment_status] || '')}</p></div>`).join('')}
        ${more}
        <div style="display:flex;gap:10px;justify-content:center;margin-top:24px"><a class="btn light" href="/marketplace">Tiếp tục mua</a><a class="btn" href="/cua-toi#don-hang">Xem đơn của tôi</a></div></div>`;
      return;
    }
    const [pay, bundles] = await Promise.all([payInfo(), Promise.all(toPay.map((o) => API.select('order_items', { eq: { order_id: o.id }, order: 'id' }).catch(() => [])))]);
    const hasBank = pay.bank_account && pay.bank_name;
    el.innerHTML = `<div class="wrap pay-page">${toPay.map((o, k) => {
      const items = bundles[k];
      const qty = items.reduce((a, i) => a + i.qty, 0);
      return `<section class="pay-order" data-order="${o.id}">
        <div class="pay-head"><div><h1>Chuyển khoản để hoàn tất đơn</h1><p class="muted" style="margin:0">Đơn <strong>${esc(o.code)}</strong> · ${esc(sups[o.supplier_id]?.name || '')}</p></div><span class="pay-st chuyen_khoan">Chờ thanh toán</span></div>
        <div class="pay-grid">
          ${nlvBankHtml(pay, o.total, o.code)}
          <div class="fcard invoice">
            <h3>Hóa đơn <span class="small muted">(${qty} sản phẩm)</span></h3>
            <ul class="inv-list">${items.map((i) => `<li>${i.image_url ? `<img src="${esc(i.image_url)}" alt="">` : '<span class="inv-ph"></span>'}<div><strong>${esc(i.name)}</strong>${i.option_name ? `<span class="small muted">${esc(i.option_name)}</span>` : ''}<span class="small muted">${i.qty} × ${vnd(i.unit_price)}</span></div><b>${vnd(i.qty * i.unit_price)}</b></li>`).join('')}</ul>
            <div class="inv-sum"><div><span>Tiền sản phẩm</span><span>${vnd(o.subtotal ?? o.total)}</span></div><div><span>Phí giao hàng</span><span class="free-ship">Miễn phí</span></div><div class="grand"><span>Tổng cộng</span><strong>${vnd(o.total)}</strong></div></div>
            <p class="small muted" style="margin:10px 0 0">Giao ${esc(deliverText(o))} · ${esc(o.customer_name)} · ${esc(o.phone)}<br>${esc(o.address)}</p>
          </div>
        </div>
        <div class="pay-actions">${canCancel(o) ? `<button class="btn light" data-edit-order="${o.id}">Chỉnh sửa đơn</button><button class="btn danger" data-cancel-order="${o.id}">Hủy đơn</button>` : ''}<a class="btn" href="/cua-toi#don-hang">Xem đơn của tôi</a></div>
      </section>`;
    }).join('')}${more}</div>`;
    wireCopy(el);
    el.addEventListener('click', async (e) => {
      const ed = e.target.closest('[data-edit-order]');
      const ca = e.target.closest('[data-cancel-order]');
      if (!ed && !ca) return;
      const k = toPay.findIndex((o) => o.id === (ed || ca).dataset.editOrder || o.id === (ed || ca).dataset.cancelOrder);
      const o = toPay[k];
      try {
        if (ed) await editOrder(o, bundles[k]);
        else if (await cancelOrder(o, sups[o.supplier_id]?.name)) Pages['order-done']();
      } catch (x) { toast(x.message, 4500); }
    });
  };

  // ================= Của tôi =================
  Pages.mine = async () => {
    const el = app();
    if (!Auth.user) { el.innerHTML = '<div class="wrap" style="padding-top:40px;padding-bottom:40px">' + '</div>'; return loginPrompt($('.wrap', el), 'Đăng nhập để lưu ngày giỗ, nghi lễ, kế hoạch và theo dõi đơn hàng.'); }
    const uid = Auth.user.id;
    const { allRituals = [] } = pageData();
    const ritualBySlug = Object.fromEntries(allRituals.map((r) => [r.slug, r]));
    const ritualById = Object.fromEntries(allRituals.map((r) => [String(r.id), r]));
    const [events, favs, plans, fam, orders] = await Promise.all([
      API.select('events', { eq: { user_id: uid } }).catch(() => []),
      API.select('favorites', { eq: { user_id: uid }, order: '-created_at' }).catch(() => []),
      API.select('plans', { eq: { user_id: uid }, order: '-created_at' }).catch(() => []),
      API.one('family_profiles', { eq: { user_id: uid } }).catch(() => null),
      API.select('orders', { eq: { user_id: uid }, order: '-created_at' }).catch(() => []),
    ]);
    const favP = favs.filter((f) => f.kind === 'product').map((f) => f.ref_id);
    const favS = favs.filter((f) => f.kind === 'supplier').map((f) => f.ref_id);
    const [prods, sups] = await Promise.all([
      favP.length ? API.select('supplier_products', { in: { id: favP } }).catch(() => []) : [],
      supplierMap(),
    ]);
    const upcoming = events.map((e) => ({ e, n: nextOfEvent(e) })).filter((x) => x.n).sort((a, b) => a.n.date - b.n.date);
    const savedRituals = favs.filter((f) => f.kind === 'ritual').map((f) => ritualBySlug[f.ref_id] || ritualById[f.ref_id]).filter(Boolean);
    const notes = (fam?.notes || '').split('\n').filter(Boolean);
    el.innerHTML = `<div class="wrap"><div class="mine-grid">
      <section class="fcard"><div class="section-head" style="margin-bottom:12px"><h3 style="margin:0">Lịch giỗ gia đình</h3><button class="btn small light" data-add-gio>Thêm ngày giỗ</button></div>
        ${upcoming.length ? upcoming.slice(0, 5).map(({ e, n }) => { const d = n.date; const left = daysBetween(today(), d); return `<div class="gio-row"><div class="datebox"><strong>${d.getDate()}</strong><span>Th${d.getMonth() + 1}</span></div><div><strong>${esc(e.title)}</strong><div class="small muted">${WEEKDAY[d.getDay()]}, ${dateVN(d)} · ${e.date_type === 'lunar' ? `âm lịch ${e.day}/${e.month}` : lunarText(d)}</div></div><span class="small" style="color:var(--copper);white-space:nowrap">${left === 0 ? 'Hôm nay' : `Còn ${left} ngày`}</span></div>`; }).join('') + '<a class="small" href="/lich">Xem trên lịch</a>' : '<p class="muted small">Chưa có ngày giỗ nào. Lưu theo âm lịch, hệ thống tự tính ngày dương mỗi năm và nhắc trước.</p>'}</section>
      <section class="fcard"><h3>Các nghi lễ đã lưu</h3>${savedRituals.length ? savedRituals.map((r) => `<a class="saved-row" href="/nghi-le/${esc(r.slug)}"><span>${esc(r.name)}</span><span class="arr" aria-hidden="true">›</span></a>`).join('') : '<p class="muted small">Bấm “Lưu” ở trang nghi lễ để giữ lại hướng dẫn hay dùng. <a href="/nghi-le">Khám phá nghi lễ</a></p>'}</section>
      <section class="fcard"><div class="section-head" style="margin-bottom:12px"><h3 style="margin:0">Checklist từng sử dụng</h3><a class="small" href="/ke-hoach">Tất cả kế hoạch</a></div>
        ${plans.length ? plans.slice(0, 4).map((p) => `<div class="cl-row"><div><strong>${esc(p.title)}</strong><div class="sub">${p.event_date ? dateVN(p.event_date) : 'Chưa chọn ngày'}${p.status === 'done' ? ' · Đã xong' : p.status === 'template' ? ' · Mẫu' : ''}</div></div><div style="display:flex;gap:6px"><a class="btn small light" href="/ke-hoach/${p.id}">Mở</a><button class="btn small soft" data-reuse="${p.id}">Dùng lại</button></div></div>`).join('') : '<p class="muted small">Chưa có kế hoạch nào. <a href="/ca-nhan-hoa">Lập kế hoạch đầu tiên</a></p>'}</section>
      <section class="fcard"><div class="section-head" style="margin-bottom:12px"><h3 style="margin:0">Ghi chú phong tục riêng</h3><button class="btn small light" data-add-note>Thêm ghi chú</button></div>
        ${notes.length ? `<div class="note-box">${notes.slice(-6).map((n) => `<p>${esc(n)}</p>`).join('')}</div>` : '<p class="muted small">Ghi lại nếp nhà: món bắt buộc, món kiêng, ai phụ trách việc gì… để năm sau không phải nhớ lại.</p>'}
        ${fam && (fam.always_items || fam.avoid_items) ? `<p class="small">${fam.always_items ? `<strong>Luôn có:</strong> ${esc(fam.always_items)}<br>` : ''}${fam.avoid_items ? `<strong>Không dùng:</strong> ${esc(fam.avoid_items)}` : ''}</p>` : ''}</section>
      <section class="fcard"><h3>Sản phẩm yêu thích</h3>${prods.length ? prods.map((p) => `<a class="saved-row" href="/san-pham/${esc(p.slug)}"><span>${esc(p.name)} <span class="small muted">· ${vnd(p.price_low)}</span></span><span class="arr" aria-hidden="true">›</span></a>`).join('') : '<p class="muted small">Bấm biểu tượng tim ở trang sản phẩm để lưu. <a href="/marketplace">Mở Marketplace</a></p>'}</section>
      <section class="fcard"><h3>Nhà cung cấp yêu thích</h3>${favS.map((id) => sups[id]).filter(Boolean).map((s) => `<a class="saved-row" href="/nha-cung-cap/${esc(s.slug)}"><span>${esc(s.name)} <span class="small muted">· ${esc(s.province || '')}</span></span><span class="arr" aria-hidden="true">›</span></a>`).join('') || '<p class="muted small">Chưa lưu nhà cung cấp nào.</p>'}</section>
      <section class="fcard full" id="don-hang"><div class="section-head" style="margin-bottom:12px"><h3 style="margin:0">Đơn hàng của tôi</h3>
          <div class="fchips" role="tablist" aria-label="Lọc đơn hàng"><button class="fchip on" role="tab" aria-selected="true" data-otab="all">Tất cả (${orders.length})</button><button class="fchip" role="tab" aria-selected="false" data-otab="buying">Đang mua (${orders.filter(isBuying).length})</button><button class="fchip" role="tab" aria-selected="false" data-otab="paid">Đã thanh toán (${orders.filter((o) => o.payment_status === 'da_thanh_toan').length})</button></div></div>
        <div data-orders-list></div></section>
    </div></div>`;
    const ORDER_TABS = { all: () => true, buying: isBuying, paid: (o) => o.payment_status === 'da_thanh_toan' };
    const ORDER_EMPTY = { all: 'Chưa có đơn hàng. Đơn đặt trên Marketplace sẽ hiện ở đây kèm trạng thái giao và thanh toán.', buying: 'Không có đơn nào đang mua. Đơn mới đặt, đang chuẩn bị hoặc đang giao sẽ hiện ở đây.', paid: 'Chưa có đơn nào đã thanh toán.' };
    const renderOrders = (tab) => {
      const list = orders.filter(ORDER_TABS[tab]);
      $('[data-orders-list]').innerHTML = list.length ? `<div class="table-scroll"><table class="f-table"><thead><tr><th>Mã đơn</th><th>Ngày đặt</th><th>Nhà cung cấp</th><th>Nhận hàng</th><th>Tổng tiền</th><th>Giao hàng</th><th>Thanh toán</th></tr></thead><tbody>${list.map((o) => `<tr class="click" data-order="${o.id}" tabindex="0"><td><strong>${esc(o.code)}</strong></td><td>${dateVN(o.created_at)}</td><td>${esc(sups[o.supplier_id]?.name || '')}</td><td>${esc(deliverText(o))}</td><td>${vnd(o.total)}</td><td>${ost(o.status)}</td><td>${payPill(o.payment_status)}</td></tr>`).join('')}</tbody></table></div><p class="small muted" style="margin:10px 0 0">Bấm vào một đơn để xem chi tiết và lịch sử. Đơn còn “Đang xử lý” có thể tự hủy.</p>` : `<p class="muted small">${ORDER_EMPTY[tab]}</p>`;
    };
    renderOrders(location.hash === '#da-thanh-toan' ? 'paid' : location.hash === '#dang-mua' ? 'buying' : 'all');
    $$('[data-otab]').forEach((b) => b.classList.toggle('on', b.dataset.otab === (location.hash === '#da-thanh-toan' ? 'paid' : location.hash === '#dang-mua' ? 'buying' : 'all')));
    $('#don-hang').addEventListener('click', (e) => {
      const t = e.target.closest('[data-otab]');
      if (!t) return;
      $$('[data-otab]').forEach((b) => { b.classList.toggle('on', b === t); b.setAttribute('aria-selected', String(b === t)); });
      renderOrders(t.dataset.otab);
    });
    const openOrder = async (id) => {
      const o = orders.find((x) => x.id === id);
      const b = await orderBundle(o);
      const btns = [...(canCancel(o) ? [{ label: 'Hủy đơn', value: 'cancel', danger: true }, { label: 'Chỉnh sửa đơn', value: 'edit' }] : []), ...(awaitingTransfer(o) ? [{ label: 'Thanh toán', value: 'pay', primary: true }] : []), { label: 'Đóng', value: null, primary: !awaitingTransfer(o) }];
      const { value } = await dialog(`Đơn ${o.code}`, orderDetailHtml(o, b, sups[o.supplier_id]), btns);
      try {
        if (value === 'pay') location.href = '/don-hang?ma=' + encodeURIComponent(o.code);
        if (value === 'edit') await editOrder(o, b.items);
        if (value === 'cancel' && (await cancelOrder(o, sups[o.supplier_id]?.name))) Pages.mine();
      } catch (x) { toast(x.message, 4000); }
    };
    el.onclick = async (e) => {
      const tr = e.target.closest('[data-order]');
      if (tr) return openOrder(tr.dataset.order);
      if (e.target.closest('[data-add-gio]')) { const ev = await eventDialog({ title: 'Giỗ ', date_type: 'lunar', recurrence: 'yearly', remind_days: [3, 1] }); if (ev) Pages.mine(); return; }
      const ru = e.target.closest('[data-reuse]');
      if (ru) { ru.disabled = true; location.href = '/ke-hoach/' + (await duplicatePlan(ru.dataset.reuse, 'active', true)); return; }
      if (e.target.closest('[data-add-note]')) {
        const { value, form } = await dialog('Ghi chú phong tục riêng', `<div class="field"><label for="fn">Ghi chú</label><textarea id="fn" name="n" rows="3" required placeholder="Ví dụ: giỗ ông nội luôn có canh khổ qua; nhà không đốt vàng mã"></textarea></div><div class="field"><label for="fa">Món luôn có</label><input id="fa" name="always" value="${esc(fam?.always_items || '')}"></div><div class="field"><label for="fv">Món không dùng</label><input id="fv" name="avoid" value="${esc(fam?.avoid_items || '')}"></div>`, [{ label: 'Hủy', value: null }, { label: 'Lưu', value: 'ok', primary: true }]);
        if (!value) return;
        const f = formData(form);
        const patch = { notes: [fam?.notes, f.n.trim()].filter(Boolean).join('\n'), always_items: f.always || null, avoid_items: f.avoid || null };
        if (fam) await API.update('family_profiles', { eq: { user_id: uid } }, patch); else await API.insert('family_profiles', patch);
        toast('Đã lưu ghi chú');
        Pages.mine();
      }
    };
    el.onkeydown = (e) => { const tr = e.target.closest('[data-order]'); if (tr && e.key === 'Enter') openOrder(tr.dataset.order); };
    if (location.hash === '#don-hang') $('#don-hang')?.scrollIntoView({ block: 'start' });
  };

  // ================= Kế hoạch của tôi: danh sách | trình chỉnh | ngân sách =================
  Pages.plans = async () => {
    const el = app();
    if (!Auth.user) { el.innerHTML = '<div class="wrap" style="padding-top:40px;padding-bottom:40px"></div>'; return loginPrompt($('.wrap', el), 'Đăng nhập để tạo và lưu kế hoạch của bạn.'); }
    const uid = Auth.user.id;
    let id = location.pathname.split('/')[2] || null;
    if (id === 'moi') {
      const pending = JSON.parse(localStorage.getItem('pendingPlan') || 'null');
      if (pending) { const p = await createPlanFrom(pending); localStorage.removeItem('pendingPlan'); id = p.id; history.replaceState(null, '', '/ke-hoach/' + id); } else id = null;
    }
    let list = await API.select('plans', { eq: { user_id: uid }, order: '-created_at' });
    if (!id && list.length) id = (list.find((p) => p.status === 'active') || list[0]).id;
    if (!list.length) {
      el.innerHTML = `<div class="wrap" style="padding-top:48px;padding-bottom:72px"><div class="empty-f"><h3>Bạn chưa có kế hoạch nào</h3><p>Chọn dịp lễ, số người và ngân sách – hệ thống gợi ý danh sách lễ vật để bạn chỉnh theo nếp nhà.</p><a class="btn" href="/ca-nhan-hoa">Tạo kế hoạch đầu tiên</a></div></div>`;
      return;
    }
    let plan = list.find((p) => String(p.id) === String(id));
    if (!plan) { el.innerHTML = '<div class="wrap" style="padding-top:48px;padding-bottom:48px"><div class="empty-f"><h3>Không tìm thấy kế hoạch</h3><p>Kế hoạch có thể đã bị xóa.</p><a class="btn" href="/ke-hoach">Về danh sách kế hoạch</a></div></div>'; return; }
    let items = await API.select('plan_items', { eq: { plan_id: plan.id }, order: 'sort' });
    const catalog = await API.select('offering_items', { order: 'name' }).catch(() => []);
    const priceOf = (i) => (i.price_actual != null ? Number(i.price_actual) : (Number(i.unit_price) || 0) * Number(i.qty || 1));
    const PILL = { 'can-mua': ['', 'Cần mua'], 'da-mua': ['bought', 'Đã mua'], 'da-co': ['ok', 'Đã có'] };
    const render = () => {
      const date = plan.event_date ? new Date(plan.event_date + 'T00:00:00') : null;
      const left = date ? daysBetween(today(), date) : null;
      const est = items.filter((i) => i.status !== 'da-co').reduce((s, i) => s + priceOf(i), 0);
      const bought = items.filter((i) => i.status === 'da-mua').reduce((s, i) => s + priceOf(i), 0);
      const missing = items.filter((i) => i.status === 'can-mua');
      const over = plan.budget && est > plan.budget;
      const pct = plan.budget ? Math.min(100, Math.round((est / plan.budget) * 100)) : 0;
      el.innerHTML = `<div class="wrap"><div class="plan3">
        <nav class="plan-list" aria-label="Danh sách kế hoạch"><h3>Kế hoạch đã lưu</h3>
          ${list.map((p) => `<a class="pl" href="/ke-hoach/${p.id}" aria-current="${String(p.id) === String(plan.id)}">${esc(p.title)}<small>${p.event_date ? dateVN(p.event_date) : 'Chưa chọn ngày'}${p.status === 'done' ? ' · Đã xong' : p.status === 'template' ? ' · Mẫu' : ''}</small></a>`).join('')}
          <a class="btn light block" href="/ca-nhan-hoa" style="margin-top:12px">Tạo kế hoạch mới</a></nav>
        <section class="plan-editor fcard">
          <div class="head"><div><h2 contenteditable="true" spellcheck="false" data-title aria-label="Tên kế hoạch">${esc(plan.title)}</h2>
            <p class="meta">${date ? `${WEEKDAY[date.getDay()]}, ${dateVN(date)} · ${lunarText(date)}${left >= 0 ? ` · còn ${left} ngày` : ''}` : 'Chưa chọn ngày'} <button class="linkish small" data-date>${date ? 'Đổi ngày' : 'Chọn ngày'}</button>${plan.people ? ` · ${plan.people} người` : ''}${plan.region ? ` · ${REGION[plan.region]}` : ''}${plan.diet ? ` · ${plan.diet === 'chay' ? 'chay' : 'mặn'}` : ''}</p></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn small light" data-share>Chia sẻ</button><button class="btn small light" onclick="window.print()">In</button><button class="btn small light" data-more>Tùy chọn</button></div></div>
          <div class="table-scroll"><table class="f-table"><thead><tr><th>Vật phẩm</th><th>Số lượng</th><th>Chi phí</th><th>Trạng thái</th><th><span class="sr-only">Thao tác</span></th></tr></thead><tbody>
            ${items.map((i) => `<tr><td><strong>${esc(i.name)}</strong>${i.necessity === 'tuy-chon' ? ' <span class="need tuy-chon">Tùy chọn</span>' : ''}${i.assignee || i.note ? `<div class="small muted">${[i.assignee ? `${esc(i.assignee)} phụ trách` : '', esc(i.note || '')].filter(Boolean).join(' · ')}</div>` : ''}</td><td>${i.qty} ${esc(i.unit || '')}</td><td>${vnd(priceOf(i))}</td><td><button class="st-pill ${PILL[i.status][0]}" data-tick="${i.id}" aria-label="${esc(i.name)}: ${PILL[i.status][1]}, bấm để đổi">${PILL[i.status][1]}</button></td><td style="white-space:nowrap"><button class="linkish small" data-edit-item="${i.id}">Sửa</button> · <button class="linkish small" data-del-item="${i.id}">Xóa</button></td></tr>`).join('') || '<tr><td colspan="5" class="muted">Chưa có vật phẩm nào.</td></tr>'}
          </tbody></table></div>
          <form class="row" data-add-item style="margin-top:14px;align-items:flex-end"><div class="field" style="flex:2 1 220px;margin:0"><label for="ni">Thêm vật phẩm</label><input id="ni" list="cat-list" placeholder="Gõ tên hoặc chọn từ danh mục" required></div><div class="field" style="flex:0 1 100px;margin:0"><label for="nq">Số lượng</label><input id="nq" type="number" min="1" value="1"></div><button class="btn soft" type="submit">+ Thêm vật phẩm</button><datalist id="cat-list">${catalog.map((c) => `<option value="${esc(c.name)}">`).join('')}</datalist></form>
          <div class="field" style="margin-top:20px"><label for="pn">Ghi chú</label><textarea id="pn" rows="3" data-notes placeholder="Ví dụ: cô Út mang xôi, anh Hai mua hoa">${esc(plan.notes || '')}</textarea></div>
        </section>
        <aside class="budget-side">
          <div class="fcard tinted"><h3>Ngân sách</h3><div class="big" style="${over ? 'color:#a3261b' : ''}">${vnd(est)}</div><p class="small muted" style="margin:2px 0 8px">${plan.budget ? `trên ${vnd(plan.budget)} dự kiến` : 'chưa đặt ngân sách'} <button class="linkish small" data-budget>${plan.budget ? 'Sửa' : 'Đặt'}</button></p>
            ${plan.budget ? `<div class="progress" role="img" aria-label="Đã dùng ${pct}% ngân sách"><span style="width:${pct}%;${over ? 'background:#a3261b' : ''}"></span></div>` : ''}
            <dl><dt>Đã mua</dt><dd>${vnd(bought)}</dd><dt>Còn phải mua</dt><dd>${vnd(est - bought)}</dd><dt>Đã có sẵn</dt><dd>${items.filter((i) => i.status === 'da-co').length} món</dd></dl>
            ${over ? `<p class="small" style="margin:10px 0 0;color:#a3261b">Vượt ${vnd(est - plan.budget)}. Có thể bỏ món tùy chọn hoặc đổi quy cách nhỏ hơn.</p>` : ''}</div>
          <div class="fcard"><h3>Còn thiếu (${missing.length})</h3>${missing.length ? `<ul class="missing-list">${missing.slice(0, 8).map((i) => `<li><span>${esc(i.name)}</span><a href="/marketplace?q=${encodeURIComponent(i.name)}">Tìm mua</a></li>`).join('')}</ul><a class="btn block" style="margin-top:12px" href="/marketplace">Đặt món còn thiếu</a>` : '<p class="small muted" style="margin:0">Đã chuẩn bị đủ tất cả các món.</p>'}</div>
        </aside></div></div>`;
    };
    render();
    const reload = async () => { items = await API.select('plan_items', { eq: { plan_id: plan.id }, order: 'sort' }); render(); };
    const pid = plan.id;
    el.onclick = async (e) => {
      const t = e.target.closest('[data-tick]');
      if (t) { const i = items.find((x) => String(x.id) === t.dataset.tick); i.status = NEXT_STATUS[i.status]; render(); await API.update('plan_items', { eq: { id: i.id } }, { status: i.status, checked_by: null }); return; }
      const del = e.target.closest('[data-del-item]');
      if (del) { await API.remove('plan_items', { eq: { id: del.dataset.delItem } }); toast('Đã xóa vật phẩm'); return reload(); }
      const ed = e.target.closest('[data-edit-item]');
      if (ed) {
        const i = items.find((x) => String(x.id) === ed.dataset.editItem);
        const { value, form } = await dialog('Sửa vật phẩm', `<div class="field"><label for="in">Tên</label><input id="in" name="name" required value="${esc(i.name)}"></div><div class="row"><div class="field"><label for="iq">Số lượng</label><input id="iq" name="qty" type="number" min="0" step="0.5" value="${i.qty}"></div><div class="field"><label for="ip">Chi phí thực tế (tổng)</label><input id="ip" name="price_actual" type="number" min="0" step="1000" value="${i.price_actual ?? ''}" placeholder="${priceOf(i)}"></div></div><div class="field"><label for="ia">Người phụ trách</label><input id="ia" name="assignee" value="${esc(i.assignee || '')}" placeholder="Ví dụ: Chị Ba"></div><div class="field"><label for="io">Ghi chú</label><input id="io" name="note" value="${esc(i.note || '')}"></div>`, [{ label: 'Hủy', value: null }, { label: 'Lưu', value: 'ok', primary: true }]);
        if (value === 'ok') { const f = formData(form); await API.update('plan_items', { eq: { id: i.id } }, { name: f.name, qty: Number(f.qty), price_actual: f.price_actual === '' ? null : Number(f.price_actual), assignee: f.assignee || null, note: f.note || null }); toast('Đã lưu'); return reload(); }
        return;
      }
      if (e.target.closest('[data-budget]')) {
        const { value, form } = await dialog('Ngân sách', `<div class="field"><label for="bg">Ngân sách (đồng)</label><input id="bg" name="b" type="number" min="0" step="10000" value="${plan.budget || ''}"></div>`, [{ label: 'Hủy', value: null }, { label: 'Lưu', value: 'ok', primary: true }]);
        if (value) { plan.budget = Number(formData(form).b) || null; await API.update('plans', { eq: { id: pid } }, { budget: plan.budget }); render(); }
        return;
      }
      if (e.target.closest('[data-date]')) {
        const { value, form } = await dialog('Ngày làm lễ', `<div class="field"><label for="dt">Ngày dương lịch</label><input id="dt" name="d" type="date" value="${plan.event_date || ''}"></div>`, [{ label: 'Hủy', value: null }, { label: 'Lưu', value: 'ok', primary: true }]);
        if (value) { plan.event_date = formData(form).d || null; await API.update('plans', { eq: { id: pid } }, { event_date: plan.event_date }); render(); }
        return;
      }
      if (e.target.closest('[data-share]')) {
        let link = await API.one('share_links', { eq: { plan_id: pid, revoked: false } });
        const { value, form } = await dialog('Chia sẻ checklist', `${link ? `<div class="field"><label for="lk">Link chia sẻ</label><input id="lk" readonly value="${location.origin}/chia-se/${link.token}"></div>` : '<p>Tạo link để anh chị em xem và tích món đã mua, không cần tài khoản.</p>'}<label class="check"><input type="checkbox" name="can_check" ${!link || link.can_check ? 'checked' : ''}> Cho phép tích món đã mua</label><label class="check"><input type="checkbox" name="show_budget" ${link?.show_budget ? 'checked' : ''}> Hiện ngân sách</label><label class="check"><input type="checkbox" name="hide_names" ${!link || link.hide_names ? 'checked' : ''}> Ẩn tên người đã khuất</label>`, link ? [{ label: 'Thu hồi link', value: 'revoke', danger: true }, { label: 'Sao chép link', value: 'copy', primary: true }] : [{ label: 'Hủy', value: null }, { label: 'Tạo link', value: 'create', primary: true }]);
        const f = formData(form);
        if (value === 'create') { const token = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join(''); [link] = await API.insert('share_links', { plan_id: pid, token, can_check: !!f.can_check, show_budget: !!f.show_budget, hide_names: !!f.hide_names }); await navigator.clipboard.writeText(`${location.origin}/chia-se/${link.token}`).catch(() => {}); toast('Đã tạo và sao chép link chia sẻ'); }
        if (value === 'copy') { await API.update('share_links', { eq: { id: link.id } }, { can_check: !!f.can_check, show_budget: !!f.show_budget, hide_names: !!f.hide_names }); await navigator.clipboard.writeText(`${location.origin}/chia-se/${link.token}`).catch(() => {}); toast('Đã sao chép link'); }
        if (value === 'revoke') { await API.update('share_links', { eq: { id: link.id } }, { revoked: true }); toast('Đã thu hồi link'); }
        return;
      }
      if (e.target.closest('[data-more]')) {
        const { value } = await dialog('Tùy chọn', '', [{ label: 'Nhân bản cho năm sau', value: 'dup' }, { label: 'Lưu làm mẫu', value: 'tpl' }, { label: plan.status === 'done' ? 'Mở lại' : 'Đánh dấu đã xong', value: 'done' }, { label: 'Xóa kế hoạch', value: 'del', danger: true }]);
        if (value === 'dup') location.href = '/ke-hoach/' + (await duplicatePlan(pid, 'active', true));
        if (value === 'tpl') { const nid = await duplicatePlan(pid, 'template'); toast('Đã lưu làm mẫu'); list = await API.select('plans', { eq: { user_id: uid }, order: '-created_at' }); render(); return nid; }
        if (value === 'done') { plan.status = plan.status === 'done' ? 'active' : 'done'; await API.update('plans', { eq: { id: pid } }, { status: plan.status }); render(); }
        if (value === 'del') { const c = await dialog('Xóa kế hoạch?', '<p>Toàn bộ checklist sẽ bị xóa, không thể khôi phục.</p>', [{ label: 'Giữ lại', value: null }, { label: 'Xóa vĩnh viễn', value: 'y', danger: true }]); if (c.value) { await API.remove('plans', { eq: { id: pid } }); location.href = '/ke-hoach'; } }
      }
    };
    el.onsubmit = async (e) => {
      if (!e.target.matches('[data-add-item]')) return;
      e.preventDefault();
      const name = $('#ni').value.trim();
      const c = catalog.find((x) => x.name === name);
      let price = null;
      if (c) { const pr = await API.one('price_reference', { eq: { item_id: c.id, region: plan.region || 'nam' } }).catch(() => null); price = pr?.price_mid ?? null; }
      await API.insert('plan_items', { plan_id: pid, item_id: c?.id || null, name, group_name: c?.group_name || 'Khác', unit: c?.unit || '', qty: Number($('#nq').value) || 1, unit_price: price, necessity: 'nen-co', status: 'can-mua', sort: items.length });
      toast('Đã thêm vật phẩm');
      reload();
    };
    el.addEventListener('focusout', async (e) => {
      if (e.target.matches('[data-title]')) { const t = e.target.textContent.trim(); if (t && t !== plan.title) { plan.title = t; await API.update('plans', { eq: { id: pid } }, { title: t }); toast('Đã đổi tên'); } }
      if (e.target.matches('[data-notes]')) { if (e.target.value !== (plan.notes || '')) { plan.notes = e.target.value; await API.update('plans', { eq: { id: pid } }, { notes: plan.notes }); toast('Đã lưu ghi chú'); } }
    });
  };

  // ================= Bảng đơn hàng dùng chung cho người bán và quản trị =================
  async function ordersBoard(el, { supplierId, admin }) {
    const sups = await supplierMap();
    let filter = qs('tt') || '';
    let search = '';
    let all = [];
    const load = async () => {
      const q = { order: '-created_at' };
      if (supplierId) q.eq = { supplier_id: supplierId };
      all = await API.select('orders', q);
      // Quản trị chỉ theo dõi đơn đã giao dịch; giỏ hàng / đơn khách đang mua chưa giao, chưa trả tiền thì không hiện
      if (admin) all = all.filter(isTransacted);
    };
    const DELIV = admin ? ['dang_giao', 'hoan_thanh'] : Object.keys(ORDER_ST);
    const FILTERS = [...DELIV.map((k) => ['st:' + k, ORDER_ST[k], (o) => o.status === k]), ...Object.keys(PAY_ST).map((k) => ['pay:' + k, PAY_ST[k], (o) => o.payment_status === k && o.status !== 'da_huy'])];
    const selDeliv = (o) => `<select class="mini-sel deliv ${o.status}" data-set-status="${o.id}" aria-label="Giao hàng của đơn ${esc(o.code)}">${Object.entries(ORDER_ST).map(([k, t]) => `<option value="${k}"${o.status === k ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
    const selPay = (o) => `<select class="mini-sel pay ${o.payment_status}" data-set-pay="${o.id}" aria-label="Thanh toán của đơn ${esc(o.code)}">${Object.entries(PAY_SHORT).map(([k, t]) => `<option value="${k}"${o.payment_status === k ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
    const render = () => {
      const f = FILTERS.find((x) => x[0] === filter);
      const rows = all.filter((o) => (!f || f[2](o)) && (!search || `${o.code} ${o.customer_name} ${o.phone}`.toLowerCase().includes(search)));
      const chip = ([k, t, fn]) => `<button class="fchip${filter === k ? ' on' : ''}" data-f="${k}">${t} (${all.filter(fn).length})</button>`;
      $('[data-board]', el).innerHTML = `<div class="filter-groups">
          <div class="fgroup"><span>Giao hàng</span><div class="fchips" role="group" aria-label="Lọc theo giao hàng"><button class="fchip${filter ? '' : ' on'}" data-f="">Tất cả (${all.length})</button>${FILTERS.filter((x) => x[0].startsWith('st:')).map(chip).join('')}</div></div>
          <div class="fgroup"><span>Thanh toán</span><div class="fchips" role="group" aria-label="Lọc theo thanh toán">${FILTERS.filter((x) => x[0].startsWith('pay:')).map(chip).join('')}</div></div></div>
        ${rows.length ? `<div class="table-scroll"><table class="f-table order-table"><thead><tr><th>Mã đơn</th><th>Đặt lúc</th>${admin ? '<th>Nhà cung cấp</th>' : ''}<th>Khách hàng</th><th>Tổng</th><th>Giao hàng</th><th>Thanh toán</th></tr></thead><tbody>${rows.map((o) => `<tr><td><button class="linkish code" data-order="${o.id}">${esc(o.code)}</button>${admin ? `<div class="small ${o.notified_at ? 'muted' : 'warn-text'}">${o.notified_at ? 'Đã gửi email NCC' : 'Chưa gửi email NCC'}</div>` : ''}</td><td>${dateVN(o.created_at)}<div class="small muted">${new Date(o.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</div></td>${admin ? `<td class="sup-col">${esc(sups[o.supplier_id]?.name || '')}</td>` : ''}<td>${esc(o.customer_name)}<div class="small muted">${esc(o.phone)}</div></td><td><strong>${vnd(o.total)}</strong></td><td>${selDeliv(o)}</td><td>${selPay(o)}</td></tr>`).join('')}</tbody></table></div>`
          : `<div class="empty-f"><h3>Không có đơn phù hợp</h3><p>${admin ? 'Đơn hiện ở đây khi đang giao, đã giao thành công hoặc đã thanh toán.' : 'Đơn mới từ khách sẽ hiện ở đây.'}</p></div>`}`;
    };
    el.innerHTML = `<div class="row" style="justify-content:space-between;align-items:flex-end;margin-bottom:12px"><h2 style="margin:0">Đơn hàng</h2><div class="field" style="margin:0;min-width:260px"><label for="os" class="sr-only">Tìm đơn</label><input id="os" type="search" placeholder="Tìm mã đơn, tên hoặc số điện thoại" data-search></div></div>
      ${admin ? '<p class="small muted" style="margin:-4px 0 14px">Chỉ hiện các đơn đã giao dịch: đang giao hàng, giao hàng thành công hoặc đã thanh toán. Đơn khách mới đặt (chưa giao, chưa trả tiền) do shop xử lý trong Trung tâm người bán.</p>' : '<p class="small muted" style="margin:-4px 0 14px">Đổi trạng thái ngay trong bảng, hoặc bấm mã đơn để xem chi tiết. Khách thấy trạng thái mới ngay trong mục Đơn hàng của họ.</p>'}
      <div data-board></div>`;
    await load();
    render();
    const apply = async (o, patch, note) => {
      try {
        await API.rpc('update_order', { p_order_id: o.id, p_status: patch.status || null, p_payment: patch.payment || null, p_note: note || null });
        toast(patch.status ? `Đơn ${o.code}: ${ORDER_ST[patch.status]}` : `Đơn ${o.code}: ${PAY_ST[patch.payment]}`);
      } catch (x) { toast(x.message, 4500); }
      await load();
      render();
    };
    const open = async (id) => {
      const o = all.find((x) => x.id === id);
      const b = await orderBundle(o);
      const seg = (name, map, cur) => `<div class="seg" role="radiogroup">${Object.entries(map).map(([k, t]) => `<label class="seg-opt"><input type="radio" name="${name}" value="${k}"${cur === k ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
      const body = orderDetailHtml(o, b, admin ? sups[o.supplier_id] : null) + `<hr><h4 style="margin:0 0 8px">Cập nhật đơn</h4>
        <div class="field"><span class="lbl">Giao hàng</span>${seg('status', ORDER_ST, o.status)}</div>
        <div class="field"><span class="lbl">Thanh toán</span>${seg('payment', PAY_ST, o.payment_status)}</div>
        <div class="field"><label for="nn">Ghi chú (khách cũng thấy)</label><input id="nn" name="note" placeholder="Ví dụ: shipper đang trên đường, đã nhận chuyển khoản"></div>`;
      const btns = [...(admin ? [{ label: o.notified_at ? 'Gửi lại email NCC' : 'Gửi email NCC', value: 'mail' }] : [{ label: 'In đơn', value: 'print' }]), { label: 'Đóng', value: null }, { label: 'Lưu thay đổi', value: 'save', primary: true }];
      const { value, form } = await dialog(`Đơn ${o.code}`, body, btns);
      if (value === 'print') window.print();
      if (value === 'mail') {
        const r = await post('/api/orders/notify', { order_ids: [o.id], token: await App.accessToken(), resend: true }).catch((x) => ({ error: x.message }));
        const res = r.results && r.results[0];
        toast(res && res.sent ? 'Đã gửi email cho nhà cung cấp' : `Chưa gửi được: ${res?.reason || r.error || (r.email_enabled === false ? 'chưa cấu hình RESEND_API_KEY' : 'lỗi')}`, 4500);
        await load(); render();
      }
      if (value === 'save') {
        const f = formData(form);
        const patch = { status: f.status !== o.status ? f.status : null, payment: f.payment !== o.payment_status ? f.payment : null };
        if (!patch.status && !patch.payment) { if (f.note) toast('Chưa đổi trạng thái nào – ghi chú chỉ lưu khi đổi trạng thái', 4000); return; }
        try {
          await API.rpc('update_order', { p_order_id: o.id, p_status: patch.status, p_payment: patch.payment, p_note: f.note || null });
          toast('Đã cập nhật đơn ' + o.code);
        } catch (x) { toast(x.message, 4500); }
        await load(); render();
      }
    };
    el.addEventListener('click', (e) => {
      const f = e.target.closest('[data-f]');
      if (f) { filter = f.dataset.f; render(); return; }
      const tr = e.target.closest('[data-order]');
      if (tr) open(tr.dataset.order);
    });
    el.addEventListener('change', async (e) => {
      const st = e.target.closest('[data-set-status]');
      const py = e.target.closest('[data-set-pay]');
      if (!st && !py) return;
      const o = all.find((x) => x.id === (st || py).dataset[st ? 'setStatus' : 'setPay']);
      if (st && st.value === 'da_huy') {
        const c = await dialog('Hủy đơn này?', `<p>Đơn ${esc(o.code)} của ${esc(o.customer_name)} sẽ chuyển sang “Đã hủy”.</p>`, [{ label: 'Không', value: null }, { label: 'Hủy đơn', value: 'y', danger: true }]);
        if (!c.value) { st.value = o.status; return; }
      }
      apply(o, st ? { status: st.value } : { payment: py.value });
    });
    el.addEventListener('input', (e) => { if (e.target.matches('[data-search]')) { search = e.target.value.trim().toLowerCase(); render(); } });
  }

  // ================= Trung tâm người bán =================
  async function mySupplier() {
    return Auth.user ? API.one('suppliers', { eq: { owner_id: Auth.user.id } }).catch(() => null) : null;
  }
  const noShop = '<div class="empty-f"><h3>Tài khoản chưa gắn với cửa hàng nào</h3><p>Tài khoản nhà cung cấp do đội ngũ Nghi Lễ Việt tạo sau khi hợp tác. Nếu bạn là cửa hàng muốn tham gia, hãy gửi đăng ký.</p><a class="btn" href="/hop-tac">Đăng ký hợp tác</a></div>';
  Pages.seller = async () => {
    const el = app();
    if (!Auth.user) return loginPrompt(el, 'Đăng nhập bằng tài khoản nhà cung cấp được cấp để xem đơn hàng.');
    const s = await mySupplier();
    if (!s) { el.innerHTML = noShop; return; }
    const ov = await API.rpc('seller_overview', { p_supplier_id: s.id }).catch(() => ({ by_status: {} }));
    const bs = ov.by_status || {};
    el.innerHTML = `<p class="small muted" style="margin:0 0 12px">Cửa hàng: <strong>${esc(s.name)}</strong> · email nhận đơn ${esc(s.email || 'chưa có')}</p>
      <div class="kpis"><div class="kpi hot"><span>Đang xử lý (cần xác nhận)</span><strong>${bs.moi || 0}</strong></div><div class="kpi"><span>Đang giao hàng</span><strong>${bs.dang_giao || 0}</strong></div><div class="kpi"><span>Chờ thanh toán (chuyển khoản)</span><strong>${(ov.by_payment || {}).chuyen_khoan || 0}</strong></div><div class="kpi"><span>Doanh thu 30 ngày (đã thu / đã giao)</span><strong>${vnd(ov.revenue_30d || 0)}</strong></div></div>
      <div data-orders></div>`;
    await ordersBoard($('[data-orders]', el), { supplierId: s.id });
  };
  Pages['seller-shop'] = async () => {
    const el = app();
    if (!Auth.user) return loginPrompt(el);
    const s = await mySupplier();
    if (!s) { el.innerHTML = noShop; return; }
    const prods = await API.select('supplier_products', { eq: { supplier_id: s.id }, order: 'name' }).catch(() => []);
    const branches = Array.isArray(s.branches) ? s.branches : [];
    const priv = await privOf(s.id);
    const extraPhones = Array.isArray(priv.phones) ? priv.phones : [];
    el.innerHTML = `<div class="fcard"><div class="section-head" style="margin-bottom:10px"><h3 style="margin:0">${esc(s.name)}</h3><span class="s-status${s.verified ? ' ok' : ''}">${s.verified ? 'Đã xác minh' : 'Chưa xác minh'}</span></div>
        <dl class="kv"><dt>Email nhận đơn</dt><dd>${esc(s.email || '—')}</dd><dt>Điện thoại</dt><dd>${esc(s.phone || '—')}</dd><dt>Chủ cửa hàng</dt><dd>${esc(priv.owner_name || s.contact_name || '—')}${priv.owner_email ? ` · ${esc(priv.owner_email)}` : ''}</dd>${extraPhones.length ? `<dt>Số điện thoại khác</dt><dd>${extraPhones.map(esc).join(', ')}</dd>` : ''}<dt>Khu vực giao</dt><dd>${esc(s.delivery_area || s.province || '—')}</dd><dt>Địa chỉ chính</dt><dd>${esc(s.address || '—')}</dd></dl>
        ${branches.length ? `<h4 style="margin:16px 0 6px">Chi nhánh</h4>${branches.map((b) => `<div class="branch"><strong>${esc(b.name || '')}</strong><div class="small">${esc(b.address || '')}${b.phone ? ` · ${esc(b.phone)}` : ''}</div></div>`).join('')}` : ''}
        <p class="note-f" style="margin:16px 0 0">Thông tin cửa hàng và sản phẩm do quản trị viên Nghi Lễ Việt cập nhật (riêng thông tin nhận tiền bên dưới bạn tự sửa được). Muốn sửa giá, thêm món hay đổi email nhận đơn, gửi yêu cầu về <a href="mailto:hotro@nghileviet.vn">hotro@nghileviet.vn</a>.</p>
        <a class="btn light small" style="margin-top:12px" href="/nha-cung-cap/${esc(s.slug)}">Xem trang cửa hàng công khai</a></div>
      <form class="fcard bank-card" data-bank style="margin-top:20px" novalidate><div class="section-head" style="margin-bottom:12px"><h3 style="margin:0">Thông tin nhận tiền</h3><span class="small muted">Phí trung gian: <strong>${Number(priv.commission_rate ?? 10)}%</strong> mỗi đơn</span></div>
        ${bankFields(priv, 'sb')}
        <p class="form-error small" role="alert" hidden></p>
        <button class="btn" type="submit">Lưu thông tin nhận tiền</button>${priv.updated_at && priv.bank_account ? `<span class="small muted" style="margin-left:10px">Cập nhật lần cuối ${dt(priv.updated_at)}</span>` : ''}</form>
      <div data-my-settle></div>
      <h3 style="margin:24px 0 10px">Sản phẩm đang bán (${prods.length})</h3>
      ${prods.length ? `<div class="table-scroll"><table class="f-table"><thead><tr><th>Sản phẩm</th><th>Quy cách &amp; giá</th><th>Trạng thái</th></tr></thead><tbody>${prods.map((p) => `<tr><td><a href="/san-pham/${esc(p.slug)}"><strong>${esc(p.name)}</strong></a><div class="small muted">${esc(p.unit || '')}</div></td><td class="small">${(p.options && p.options.length ? p.options : [{ name: 'Tiêu chuẩn', price: p.price_low }]).map((o) => `${esc(o.name)}: ${vnd(o.price)}`).join('<br>')}</td><td>${p.status === 'approved' ? (p.in_stock ? 'Đang bán' : 'Tạm hết') : 'Ẩn'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Chưa có sản phẩm. Quản trị viên sẽ đăng sản phẩm theo thông tin bạn gửi.</p>'}`;
    const bf = $('[data-bank]', el);
    wireBank(bf);
    bf.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('.form-error', bf);
      const b = bankRow(formData(bf));
      const problem = b.bank_account && !/^[0-9]{6,20}$/.test(b.bank_account) ? 'Số tài khoản chỉ gồm số (6–20 chữ số).' : (b.bank_account || b.bank_name || b.bank_holder) && !(b.bank_account && b.bank_name && b.bank_holder) ? 'Điền đủ ngân hàng, số tài khoản và tên chủ tài khoản.' : '';
      err.hidden = !problem; err.textContent = problem;
      if (problem) return;
      const btn = $('button[type=submit]', bf);
      btn.disabled = true;
      try { await API.rpc('seller_update_bank', { p_supplier_id: s.id, p: b }); toast('Đã lưu thông tin nhận tiền'); } catch (x) { err.hidden = false; err.textContent = x.message; }
      btn.disabled = false;
    });
    // Lịch sử nhận tiền gần đây
    const st = await API.select('supplier_settlements', { eq: { supplier_id: s.id }, order: '-day', limit: 10 }).catch(() => []);
    if (st.length) $('[data-my-settle]', el).innerHTML = `<h3 style="margin:24px 0 10px">Tiền Nghi Lễ Việt đã chuyển</h3><div class="table-scroll"><table class="f-table"><thead><tr><th>Ngày bán</th><th>Số đơn</th><th>Khách trả</th><th>Phí</th><th>Bạn nhận</th><th>Trạng thái</th></tr></thead><tbody>${st.map((r) => `<tr><td>${dayVN(r.day)}</td><td>${r.orders_count}</td><td>${vnd(r.gross)}</td><td>${vnd(r.fee)} <span class="small muted">(${Number(r.commission_rate)}%)</span></td><td><strong>${vnd(r.payout)}</strong></td><td>${r.paid_at ? `<span class="s-status ok">Đã chuyển</span> <span class="small muted">${dt(r.paid_at)}</span>` : 'Chưa chuyển'}</td></tr>`).join('')}</tbody></table></div>`;
  };

  // ================= Quản trị =================
  function guardEditor(el, admin) {
    if (!Auth.user) { loginPrompt(el, 'Trang dành cho đội vận hành.'); return false; }
    if (admin ? !Auth.isAdmin() : !Auth.isEditor()) { el.innerHTML = '<div class="empty-f"><h3>Bạn không có quyền truy cập</h3><p>Trang này dành cho biên tập viên và quản trị viên.</p></div>'; return false; }
    return true;
  }
  const refreshCache = () => post('/api/cache/refresh', {}).catch(() => null);
  Pages.admin = async () => {
    const el = app();
    if (!guardEditor(el)) return;
    const o = await API.rpc('admin_overview');
    const recent = (await API.select('orders', { order: '-updated_at', limit: 40 }).catch(() => [])).filter(isTransacted).slice(0, 6);
    const sups = await supplierMap();
    el.innerHTML = `<h1 style="margin-top:0">Tổng quan</h1>
      <div class="kpis"><div class="kpi hot"><span>Đang giao hàng</span><strong>${o.orders_shipping}</strong></div><div class="kpi"><span>Giao thành công 30 ngày</span><strong>${o.orders_done_30d}</strong></div><div class="kpi"><span>Đã thanh toán 30 ngày</span><strong>${o.orders_paid_30d}</strong></div><div class="kpi"><span>Doanh thu 30 ngày</span><strong>${vnd(o.revenue_30d)}</strong></div>
        <div class="kpi"><span>Người dùng</span><strong>${o.users}</strong></div><div class="kpi"><span>Nhà cung cấp hoạt động</span><strong>${o.suppliers}</strong></div><div class="kpi"><span>Sản phẩm đang bán</span><strong>${o.products}</strong></div><div class="kpi"><span>Kế hoạch đã tạo</span><strong>${o.plans}</strong></div></div>
      <div class="grid2" style="align-items:start"><div class="fcard"><div class="section-head" style="margin-bottom:10px"><h3 style="margin:0">Giao dịch gần đây</h3><a class="small" href="/admin/don-hang">Tất cả đơn</a></div>${recent.length ? recent.map((r) => `<div class="cl-row"><div><strong>${esc(r.code)}</strong><div class="sub">${esc(sups[r.supplier_id]?.name || '')} · ${vnd(r.total)}</div></div><div class="pills">${ost(r.status)}${payPill(r.payment_status)}</div></div>`).join('') : '<p class="muted small">Chưa có giao dịch.</p>'}</div>
        <div class="fcard"><h3>Cần xử lý</h3><ul style="margin:0;padding-left:18px;line-height:2"><li><a href="/admin/doi-soat">Chuyển tiền cho cửa hàng hôm nay</a></li><li><a href="/admin/don-hang?tt=st:dang_giao">${o.orders_shipping} đơn đang giao hàng</a></li><li><a href="/admin/hop-tac">${o.partner_new} yêu cầu hợp tác mới</a></li><li><a href="/admin/nguoi-dung">${o.open_reports} báo cáo nội dung chưa xem</a></li><li><a href="/admin/le-vat">Cập nhật bảng giá tham khảo trước mùa lễ</a></li></ul></div></div>`;
  };
  Pages['admin-orders'] = async () => {
    const el = app();
    if (!guardEditor(el, true)) return;
    await ordersBoard(el, { admin: true });
  };

  // ---------- Sản phẩm: quản trị viên đăng thay nhà cung cấp ----------
  const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const pairs = (s) => lines(s).map((l) => l.split('|').map((x) => x.trim()));
  Pages['admin-products'] = async () => {
    const el = app();
    if (!guardEditor(el, true)) return;
    const { categories = [] } = pageData();
    const catName = Object.fromEntries(categories.map(([k, t]) => [k, t]));
    let fSup = qs('ncc') || '';
    let fq = '';
    const render = async () => {
      const [sups, prods] = await Promise.all([API.select('suppliers', { order: 'name' }), API.select('supplier_products', { order: '-id' })]);
      const supById = Object.fromEntries(sups.map((s) => [s.id, s]));
      const rows = prods.filter((p) => (!fSup || String(p.supplier_id) === fSup) && (!fq || p.name.toLowerCase().includes(fq)));
      el.innerHTML = `<div class="section-head"><h1 style="margin:0">Sản phẩm</h1><button class="btn" data-new>Thêm sản phẩm</button></div>
        <p class="small muted" style="margin-top:0">Nhà cung cấp gửi thông tin sản phẩm, quản trị viên đăng lên và chọn nhà cung cấp. Khi khách đặt, đơn tự gửi về email của nhà cung cấp đó.</p>
        <div class="row" style="margin-bottom:12px"><div class="field" style="margin:0"><label for="fs">Nhà cung cấp</label><select id="fs" data-fsup><option value="">Tất cả</option>${sups.map((s) => `<option value="${s.id}"${String(s.id) === fSup ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div><div class="field" style="margin:0;flex:1"><label for="fq">Tìm</label><input id="fq" type="search" value="${esc(fq)}" data-fq placeholder="Tên sản phẩm"></div></div>
        <div class="table-scroll"><table class="f-table"><thead><tr><th>Sản phẩm</th><th>Nhà cung cấp</th><th>Danh mục</th><th>Giá từ</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows.map((p) => `<tr><td><div style="display:flex;gap:10px;align-items:center">${p.images && p.images[0] ? `<img src="${esc(p.images[0])}" alt="" style="width:48px;height:36px;object-fit:cover;border-radius:6px">` : ''}<div><strong>${esc(p.name)}</strong><div class="small muted">/${esc(p.slug || '')}</div></div></div></td><td>${esc(supById[p.supplier_id]?.name || '—')}<div class="small muted">ID ${p.supplier_id}</div></td><td>${esc(catName[p.category] || p.category || '')}</td><td>${vnd(p.price_low)}</td><td>${p.status === 'approved' ? (p.in_stock ? 'Đang bán' : 'Tạm hết') : p.status === 'pending' ? 'Nháp' : 'Ẩn'}${p.featured ? ' · Nổi bật' : ''}</td><td style="white-space:nowrap"><button class="linkish small" data-edit="${p.id}">Sửa</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">Không có sản phẩm.</td></tr>'}</tbody></table></div>`;
      el.dataset.sups = JSON.stringify(sups.map((s) => ({ id: s.id, name: s.name })));
      el._prods = prods;
    };
    const editor = async (p = {}) => {
      const sups = JSON.parse(el.dataset.sups || '[]');
      const opts = (p.options || []).map((o) => `${o.name} | ${o.price}`).join('\n');
      const specs = (p.specs || []).map((o) => `${o.label} | ${o.value}`).join('\n');
      const body = `<div class="wide-form"></div><div class="row"><div class="field" style="flex:2"><label for="ap-name">Tên sản phẩm</label><input id="ap-name" name="name" required value="${esc(p.name || '')}"></div><div class="field"><label for="ap-slug">Đường dẫn (slug)</label><input id="ap-slug" name="slug" value="${esc(p.slug || '')}" placeholder="tự tạo từ tên"></div></div>
        <div class="row"><div class="field" style="flex:2"><label for="ap-sup">Thuộc nhà cung cấp</label><select id="ap-sup" name="supplier_id" required><option value="">Chọn nhà cung cấp</option>${sups.map((s) => `<option value="${s.id}"${s.id === p.supplier_id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select><p class="hint">Mã nhà cung cấp được lưu ẩn cùng sản phẩm; đơn đặt sẽ gửi về email của họ.</p></div><div class="field"><label for="ap-cat">Danh mục</label><select id="ap-cat" name="category">${categories.map(([k, t]) => `<option value="${k}"${p.category === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div></div>
        <div class="row"><div class="field"><label for="ap-kind">Loại</label><select id="ap-kind" name="kind">${[['item', 'Vật phẩm'], ['tray', 'Mâm cúng'], ['service', 'Dịch vụ']].map(([k, t]) => `<option value="${k}"${(p.kind || 'item') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div><div class="field"><label for="ap-unit">Đơn vị</label><input id="ap-unit" name="unit" value="${esc(p.unit || '')}" placeholder="mâm, bó, kg…"></div><div class="field"><label for="ap-serves">Phục vụ (người)</label><input id="ap-serves" name="serves" type="number" min="0" value="${p.serves ?? ''}"></div><div class="field"><label for="ap-diet">Chay / mặn</label><select id="ap-diet" name="diet"><option value="">Không áp dụng</option><option value="man"${p.diet === 'man' ? ' selected' : ''}>Mặn</option><option value="chay"${p.diet === 'chay' ? ' selected' : ''}>Chay</option></select></div></div>
        <div class="field"><label for="ap-opts">Quy cách và giá (mỗi dòng: tên | giá)</label><textarea id="ap-opts" name="options" rows="3" placeholder="Tiêu chuẩn | 850000&#10;Cao cấp | 1250000">${esc(opts)}</textarea><p class="hint">Giá thấp nhất được dùng làm “giá từ”. Để trống nếu chỉ có một giá – điền ở ô bên dưới.</p></div>
        <div class="row"><div class="field"><label for="ap-pl">Giá từ (đồng)</label><input id="ap-pl" name="price_low" type="number" min="0" step="1000" value="${p.price_low ?? ''}"></div><div class="field"><label for="ap-ph">Giá đến (đồng)</label><input id="ap-ph" name="price_high" type="number" min="0" step="1000" value="${p.price_high ?? ''}"></div></div>
        <div class="field"><label for="ap-img">Ảnh (mỗi dòng một đường dẫn)</label><textarea id="ap-img" name="images" rows="2" placeholder="/img/sp-mam-cung.jpg hoặc https://…">${esc((p.images || []).join('\n'))}</textarea><div class="img-preview" data-imgs>${(p.images || []).map((u) => `<img src="${esc(u)}" alt="">`).join('')}</div></div>
        <div class="field"><label for="ap-desc">Mô tả</label><textarea id="ap-desc" name="description" rows="3">${esc(p.description || '')}</textarea></div>
        <div class="field"><label for="ap-comp">Thành phần</label><input id="ap-comp" name="components" value="${esc(p.components || '')}"></div>
        <div class="field"><label for="ap-specs">Thông tin chi tiết (mỗi dòng: nhãn | nội dung)</label><textarea id="ap-specs" name="specs" rows="3" placeholder="Xuất xứ | Đà Lạt&#10;Bảo quản | Nơi thoáng mát">${esc(specs)}</textarea></div>
        <div class="row"><div class="field"><label for="ap-st">Trạng thái</label><select id="ap-st" name="status"><option value="approved"${(p.status || 'approved') === 'approved' ? ' selected' : ''}>Đang bán (hiện công khai)</option><option value="pending"${p.status === 'pending' ? ' selected' : ''}>Nháp</option><option value="rejected"${p.status === 'rejected' ? ' selected' : ''}>Ẩn</option></select></div><label class="check" style="align-self:center"><input type="checkbox" name="in_stock"${p.in_stock !== false ? ' checked' : ''}> Còn hàng</label><label class="check" style="align-self:center"><input type="checkbox" name="featured"${p.featured ? ' checked' : ''}> Nổi bật trên trang chủ</label></div>
        <p class="form-error small" role="alert" hidden></p>`;
      const dlgP = dialog(p.id ? 'Sửa sản phẩm' : 'Thêm sản phẩm', body, [...(p.id ? [{ label: 'Xóa', value: 'del', danger: true }] : []), { label: 'Hủy', value: null }, { label: 'Lưu sản phẩm', value: 'save', primary: true }]);
      const dlg = $$('dialog').pop();
      $('#ap-img', dlg).addEventListener('input', (e) => { $('[data-imgs]', dlg).innerHTML = lines(e.target.value).map((u) => `<img src="${esc(u)}" alt="">`).join(''); });
      const { value, form } = await dlgP;
      if (value === 'del') {
        const c = await dialog('Xóa sản phẩm?', `<p>“${esc(p.name)}” sẽ bị xóa khỏi Marketplace. Đơn cũ vẫn giữ thông tin.</p>`, [{ label: 'Giữ lại', value: null }, { label: 'Xóa', value: 'y', danger: true }]);
        if (c.value) { await API.remove('supplier_products', { eq: { id: p.id } }); await refreshCache(); toast('Đã xóa sản phẩm'); render(); }
        return;
      }
      if (value !== 'save') return;
      const f = formData(form);
      const options = pairs(f.options).filter((x) => x[0] && Number(x[1]) > 0).map(([name, price]) => ({ name, price: Number(price) }));
      const priceLow = options.length ? Math.min(...options.map((o) => o.price)) : Number(f.price_low) || null;
      if (!f.supplier_id || !f.name.trim() || !priceLow) { toast('Cần tên, nhà cung cấp và ít nhất một giá', 4000); return editor({ ...p, ...f, supplier_id: Number(f.supplier_id) || null, options, images: lines(f.images) }); }
      const row = {
        name: f.name.trim(), slug: f.slug.trim() || slugify(f.name), supplier_id: Number(f.supplier_id), category: f.category, kind: f.kind, unit: f.unit || null,
        serves: f.serves ? Number(f.serves) : null, diet: f.diet || null, options, price_low: priceLow,
        price_high: options.length ? Math.max(...options.map((o) => o.price)) : Number(f.price_high) || priceLow,
        images: lines(f.images), description: f.description || null, components: f.components || null,
        specs: pairs(f.specs).filter((x) => x[0] && x[1]).map(([label, value]) => ({ label, value })),
        status: f.status, in_stock: !!f.in_stock, featured: !!f.featured, updated_at: new Date().toISOString(),
      };
      try {
        if (p.id) await API.update('supplier_products', { eq: { id: p.id } }, row); else await API.insert('supplier_products', row);
        await refreshCache();
        toast('Đã lưu sản phẩm');
        render();
      } catch (x) { toast(/duplicate|unique/i.test(x.message) ? 'Đường dẫn (slug) đã có, hãy đổi tên khác' : x.message, 4500); }
    };
    await render();
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-new]')) return editor({ supplier_id: fSup ? Number(fSup) : null });
      const ed = e.target.closest('[data-edit]');
      if (ed) editor(el._prods.find((x) => String(x.id) === ed.dataset.edit));
    });
    el.addEventListener('change', (e) => { if (e.target.matches('[data-fsup]')) { fSup = e.target.value; render(); } });
    el.addEventListener('keydown', (e) => { if (e.target.matches('[data-fq]') && e.key === 'Enter') { fq = e.target.value.trim().toLowerCase(); render(); } });
  };

  // ---------- Nhà cung cấp ----------
  const branchesText = (b) => (Array.isArray(b) ? b : []).map((x) => [x.name, x.address, x.phone].filter(Boolean).join(' | ')).join('\n');
  const parseBranches = (s) => pairs(s).map(([name, address, phone]) => ({ name: name || '', address: address || '', phone: phone || '' })).filter((b) => b.name || b.address);
  // ---------- Thông tin nhận tiền (dùng chung cho quản trị và nhà cung cấp) ----------
  const BANKS = ['Vietcombank', 'VietinBank', 'BIDV', 'Agribank', 'Techcombank', 'MB Bank', 'ACB', 'VPBank', 'TPBank', 'Sacombank', 'HDBank', 'VIB', 'SHB', 'OCB', 'SeABank', 'MSB', 'Eximbank', 'LPBank', 'Nam A Bank', 'Bac A Bank', 'Cake by VPBank', 'Timo'];
  const bankFields = (b = {}, pre = 'bk') => `<datalist id="${pre}-banks">${BANKS.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="row"><div class="field"><label for="${pre}-name">Ngân hàng</label><input id="${pre}-name" name="bank_name" list="${pre}-banks" value="${esc(b.bank_name || '')}" placeholder="Ví dụ: Vietcombank"></div>
        <div class="field"><label for="${pre}-acc">Số tài khoản</label><input id="${pre}-acc" name="bank_account" inputmode="numeric" value="${esc(b.bank_account || '')}" placeholder="Chỉ gồm số"></div></div>
      <div class="field"><label for="${pre}-holder">Tên chủ tài khoản</label><input id="${pre}-holder" name="bank_holder" value="${esc(b.bank_holder || '')}" placeholder="VIẾT HOA KHÔNG DẤU, đúng như trên thẻ" style="text-transform:uppercase"></div>
      <div class="field"><span class="lbl">Ảnh mã QR nhận tiền</span>
        <div class="qr-pick"><div class="qr-box" data-qr-box>${b.bank_qr ? `<img src="${esc(b.bank_qr)}" alt="Mã QR ngân hàng">` : '<span class="small muted">Chưa có ảnh</span>'}</div>
          <div><label class="btn small light" for="${pre}-qr">Chọn ảnh QR</label><input id="${pre}-qr" type="file" accept="image/*" data-qr-file hidden>
            <button type="button" class="linkish small" data-qr-clear${b.bank_qr ? '' : ' hidden'}>Xóa ảnh</button></div></div>
        <input type="hidden" name="bank_qr" value="${esc(b.bank_qr || '')}"></div>`;
  // Đọc ảnh QR, thu nhỏ còn tối đa 520px để lưu gọn
  function qrDataUrl(file, max = 520) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onerror = () => reject(new Error('Không đọc được ảnh'));
      r.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('File này không phải ảnh'));
        img.onload = () => {
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          const g = c.getContext('2d');
          g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
          g.drawImage(img, 0, 0, c.width, c.height);
          let out = c.toDataURL('image/png');
          if (out.length > 450000) out = c.toDataURL('image/jpeg', 0.85);
          resolve(out);
        };
        img.src = r.result;
      };
      r.readAsDataURL(file);
    });
  }
  function wireBank(root) {
    const file = $('[data-qr-file]', root);
    if (!file) return;
    const hidden = $('input[name=bank_qr]', root);
    const box = $('[data-qr-box]', root);
    const clear = $('[data-qr-clear]', root);
    file.addEventListener('change', async () => {
      const f = file.files[0];
      if (!f) return;
      try {
        const data = await qrDataUrl(f);
        hidden.value = data;
        box.innerHTML = `<img src="${data}" alt="Mã QR ngân hàng">`;
        clear.hidden = false;
      } catch (x) { toast(x.message, 4000); }
      file.value = '';
    });
    clear.addEventListener('click', () => { hidden.value = ''; box.innerHTML = '<span class="small muted">Chưa có ảnh</span>'; clear.hidden = true; });
  }
  const bankRow = (f) => ({ bank_name: (f.bank_name || '').trim() || null, bank_account: String(f.bank_account || '').replace(/\s/g, '') || null, bank_holder: String(f.bank_holder || '').trim().toUpperCase() || null, bank_qr: f.bank_qr || null });
  const phoneRow = (v = '') => `<div class="phone-row"><input name="phone_extra" type="tel" value="${esc(v)}" placeholder="Số điện thoại khác" aria-label="Số điện thoại khác"><button type="button" class="icon-btn" data-phone-del aria-label="Xóa số này">✕</button></div>`;
  function wirePhones(root) {
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-phone-add]')) { $('[data-phones]', root).insertAdjacentHTML('beforeend', phoneRow()); $$('[name=phone_extra]', root).pop().focus(); }
      const del = e.target.closest('[data-phone-del]');
      if (del) del.closest('.phone-row').remove();
    });
  }
  const privOf = async (id) => (id ? await API.one('supplier_private', { eq: { supplier_id: id } }).catch(() => null) : null) || {};

  async function supplierEditor(s = {}, priv = null) {
    priv = priv || (await privOf(s.id));
    const phones = Array.isArray(priv.phones) ? priv.phones : [];
    const body = `<div class="wide-form"></div>
      <h4 class="form-sec">Cửa hàng</h4>
      <div class="row"><div class="field" style="flex:2"><label for="as-name">Tên cửa hàng</label><input id="as-name" name="name" required value="${esc(s.name || '')}"></div><div class="field"><label for="as-slug">Slug</label><input id="as-slug" name="slug" value="${esc(s.slug || '')}" placeholder="tự tạo"></div></div>
      <div class="row"><div class="field"><label for="as-email">Email cửa hàng (nhận đơn)</label><input id="as-email" name="email" type="email" required value="${esc(s.email || '')}"></div><div class="field"><label for="as-phone">Số điện thoại cửa hàng</label><input id="as-phone" name="phone" type="tel" value="${esc(s.phone || '')}"></div><div class="field"><label for="as-zalo">Zalo</label><input id="as-zalo" name="zalo" value="${esc(s.zalo || '')}"></div></div>
      <h4 class="form-sec">Chủ cửa hàng</h4>
      <div class="row"><div class="field"><label for="as-ct">Tên chủ cửa hàng</label><input id="as-ct" name="owner_name" value="${esc(priv.owner_name || s.contact_name || '')}"></div><div class="field"><label for="as-oe">Email chủ cửa hàng</label><input id="as-oe" name="owner_email" type="email" value="${esc(priv.owner_email || '')}"></div></div>
      <div class="field"><span class="lbl">Số điện thoại khác (số 2, 3, 4…)</span><div data-phones>${phones.map(phoneRow).join('')}</div><button type="button" class="btn small light" data-phone-add style="margin-top:6px">+ Thêm số điện thoại</button></div>
      <h4 class="form-sec">Thanh toán cho cửa hàng</h4>
      <div class="row"><div class="field" style="max-width:220px"><label for="as-fee">Phí trung gian (%)</label><input id="as-fee" name="commission_rate" type="number" min="0" max="50" step="0.5" value="${priv.commission_rate ?? 10}"></div></div>
      ${bankFields(priv, 'as-bk')}
      <h4 class="form-sec">Địa chỉ &amp; hiển thị</h4>
      <div class="row"><div class="field"><label for="as-type">Loại hình</label><input id="as-type" name="type" value="${esc(s.type || '')}" placeholder="Cửa hàng mâm cúng…"></div><div class="field"><label for="as-prov">Tỉnh / thành</label><input id="as-prov" name="province" value="${esc(s.province || '')}"></div></div>
      <div class="field"><label for="as-addr">Địa chỉ chính</label><input id="as-addr" name="address" value="${esc(s.address || '')}"></div>
      <div class="field"><label for="as-br">Chi nhánh (mỗi dòng: tên | địa chỉ | điện thoại)</label><textarea id="as-br" name="branches" rows="3">${esc(branchesText(s.branches))}</textarea></div>
      <div class="row"><div class="field"><label for="as-area">Khu vực giao</label><input id="as-area" name="delivery_area" value="${esc(s.delivery_area || '')}"></div><div class="field"><label for="as-hours">Giờ mở cửa</label><input id="as-hours" name="hours" value="${esc((s.opening_hours && s.opening_hours.text) || '')}" placeholder="7:00 – 20:00 hằng ngày"></div></div>
      <div class="field"><label for="as-desc">Giới thiệu</label><textarea id="as-desc" name="description" rows="2">${esc(s.description || '')}</textarea></div>
      <div class="row"><div class="field"><label for="as-logo">Logo (URL)</label><input id="as-logo" name="logo_url" value="${esc(s.logo_url || '')}"></div><div class="field"><label for="as-cover">Ảnh bìa (URL)</label><input id="as-cover" name="cover_url" value="${esc(s.cover_url || '')}"></div></div>
      <div class="row"><div class="field"><label for="as-st">Trạng thái</label><select id="as-st" name="status">${[['approved', 'Đang hoạt động'], ['pending', 'Chờ duyệt'], ['hidden', 'Tạm ẩn'], ['rejected', 'Từ chối']].map(([k, t]) => `<option value="${k}"${(s.status || 'approved') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div><label class="check" style="align-self:center"><input type="checkbox" name="verified"${s.verified ? ' checked' : ''}> Đã xác minh</label></div>`;
    const dlgP = dialog(s.id ? 'Sửa nhà cung cấp' : 'Thêm nhà cung cấp', body, [{ label: 'Hủy', value: null }, { label: 'Lưu', value: 'save', primary: true }]);
    const dlg = $$('dialog').pop();
    wireBank(dlg); wirePhones(dlg);
    const { value, form } = await dlgP;
    if (value !== 'save') return null;
    const f = formData(form);
    const extra = $$('[name=phone_extra]', form).map((i) => i.value.trim()).filter(Boolean);
    const p2 = { owner_name: (f.owner_name || '').trim() || null, owner_email: (f.owner_email || '').trim().toLowerCase() || null, phones: extra, commission_rate: Math.min(50, Math.max(0, Number(f.commission_rate) || 0)), ...bankRow(f) };
    const retry = (msg) => { toast(msg, 4000); return supplierEditor({ ...s, ...f, branches: parseBranches(f.branches) }, { ...priv, ...p2 }); };
    if (!f.name.trim() || !/^\S+@\S+\.\S+$/.test(f.email)) return retry('Cần tên cửa hàng và email nhận đơn hợp lệ');
    if (p2.owner_email && !/^\S+@\S+\.\S+$/.test(p2.owner_email)) return retry('Email chủ cửa hàng chưa đúng');
    const badPhone = [f.phone, ...extra].find((x) => x && !/^\+?[0-9 .]{9,16}$/.test(x));
    if (badPhone) return retry(`Số điện thoại “${badPhone}” chưa đúng`);
    if (p2.bank_account && !/^[0-9]{6,20}$/.test(p2.bank_account)) return retry('Số tài khoản chỉ gồm số (6–20 chữ số)');
    const row = { name: f.name.trim(), slug: f.slug.trim() || slugify(f.name), email: f.email.trim().toLowerCase(), phone: f.phone || null, zalo: f.zalo || null, contact_name: p2.owner_name, type: f.type || null, province: f.province || null, address: f.address || null, branches: parseBranches(f.branches), delivery_area: f.delivery_area || null, opening_hours: f.hours ? { text: f.hours } : {}, description: f.description || null, logo_url: f.logo_url || null, cover_url: f.cover_url || null, status: f.status, verified: !!f.verified, verified_at: f.verified ? s.verified_at || new Date().toISOString() : null, updated_at: new Date().toISOString() };
    try {
      const saved = (s.id ? await API.update('suppliers', { eq: { id: s.id } }, row) : await API.insert('suppliers', row))[0];
      const privRow = { ...p2, updated_at: new Date().toISOString() };
      const had = await API.one('supplier_private', { eq: { supplier_id: saved.id } }).catch(() => null);
      if (had) await API.update('supplier_private', { eq: { supplier_id: saved.id } }, privRow); else await API.insert('supplier_private', { supplier_id: saved.id, ...privRow });
      await refreshCache();
      toast('Đã lưu nhà cung cấp');
      return saved;
    } catch (x) { toast(/duplicate|unique/i.test(x.message) ? 'Slug đã có, hãy đổi' : x.message, 4500); return null; }
  }
  async function accountDialog(s) {
    const { value, form } = await dialog(`Tạo tài khoản cho ${s.name}`, `<p class="small">Nhà cung cấp dùng tài khoản này để đăng nhập xem đơn hàng của mình. Gửi email và mật khẩu cho họ qua kênh riêng; nhắc họ đổi mật khẩu sau lần đăng nhập đầu.</p><div class="field"><label for="ac-email">Email đăng nhập</label><input id="ac-email" name="email" type="email" required value="${esc(s.email || '')}"></div><div class="field"><label for="ac-name">Tên người dùng</label><input id="ac-name" name="full_name" value="${esc(s.contact_name || s.name)}"></div><div class="field"><label for="ac-pw">Mật khẩu tạm</label><input id="ac-pw" name="password" type="text" minlength="8" required value="${Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('')}-${Math.floor(1000 + Math.random() * 9000)}"><p class="hint">Ít nhất 8 ký tự.</p></div>`, [{ label: 'Hủy', value: null }, { label: 'Tạo tài khoản', value: 'ok', primary: true }]);
    if (!value) return;
    const f = formData(form);
    try {
      await API.rpc('admin_create_account', { p_email: f.email, p_password: f.password, p_full_name: f.full_name || null, p_role: 'seller', p_supplier_id: s.id });
      await dialog('Đã tạo tài khoản', `<p>Tài khoản <strong>${esc(f.email)}</strong> đã gắn với <strong>${esc(s.name)}</strong>.</p><p class="small">Mật khẩu tạm chỉ hiển thị lần này – hãy sao chép và gửi cho nhà cung cấp:</p><div class="field"><input readonly value="${esc(f.password)}" onclick="this.select()"></div>`, [{ label: 'Xong', value: null, primary: true }]);
    } catch (x) { toast(x.message, 4500); }
  }
  async function resetPasswordDialog(s) {
    const { value, form } = await dialog('Đặt lại mật khẩu', `<p class="small">Đặt mật khẩu mới cho tài khoản quản lý ${esc(s.name)}.</p><div class="field"><label for="rp-pw">Mật khẩu mới</label><input id="rp-pw" name="pw" type="text" minlength="8" required></div>`, [{ label: 'Hủy', value: null }, { label: 'Đặt lại', value: 'ok', primary: true }]);
    if (!value) return;
    const pw = formData(form).pw;
    if (pw.length < 8) return toast('Mật khẩu cần ít nhất 8 ký tự', 4000);
    try { await API.rpc('admin_set_password', { p_user_id: s.owner_id, p_password: pw }); toast('Đã đặt lại mật khẩu'); } catch (x) { toast(x.message, 4500); }
  }
  Pages['admin-suppliers'] = async () => {
    const el = app();
    if (!guardEditor(el, true)) return;
    let list = [];
    const render = async () => {
      list = await API.select('suppliers', { order: 'name' });
      const priv = Object.fromEntries((await API.select('supplier_private', { select: 'supplier_id,bank_name,bank_account,commission_rate,phones' }).catch(() => [])).map((r) => [r.supplier_id, r]));
      const counts = {};
      (await API.select('supplier_products', { select: 'id,supplier_id' }).catch(() => [])).forEach((p) => (counts[p.supplier_id] = (counts[p.supplier_id] || 0) + 1));
      const ST = { approved: 'Hoạt động', pending: 'Chờ duyệt', hidden: 'Tạm ẩn', rejected: 'Từ chối' };
      el.innerHTML = `<div class="section-head"><h1 style="margin:0">Nhà cung cấp</h1><button class="btn" data-new>Thêm nhà cung cấp</button></div>
        <div class="table-scroll"><table class="f-table"><thead><tr><th>Cửa hàng</th><th>Liên hệ</th><th>Chi nhánh</th><th>Sản phẩm</th><th>Nhận tiền</th><th>Tài khoản</th><th>Trạng thái</th><th></th></tr></thead><tbody>${list.map((s) => `<tr><td><strong>${esc(s.name)}</strong><div class="small muted">ID ${s.id} · ${esc(s.province || '')}</div></td><td class="small">${esc(s.email || '—')}<br>${esc(s.phone || '')}${(priv[s.id]?.phones || []).length ? ` <span class="muted">+${priv[s.id].phones.length} số</span>` : ''}</td><td>${(s.branches || []).length}</td><td><a href="/admin/san-pham?ncc=${s.id}">${counts[s.id] || 0}</a></td><td class="small">${priv[s.id]?.bank_account ? `${esc(priv[s.id].bank_name || '')}<br><span class="muted">${esc(priv[s.id].bank_account)}</span>` : '<span class="warn-text">Chưa có</span>'}<div class="muted">Phí ${Number(priv[s.id]?.commission_rate ?? 10)}%</div></td><td class="small">${s.owner_id ? 'Đã có <button class="linkish small" data-reset="' + s.id + '">Đặt lại mật khẩu</button>' : `<button class="btn small soft" data-account="${s.id}">Tạo tài khoản</button>`}</td><td>${ST[s.status] || s.status}${s.verified ? ' · <span class="s-status ok">Xác minh</span>' : ''}</td><td><button class="linkish small" data-edit="${s.id}">Sửa</button></td></tr>`).join('')}</tbody></table></div>`;
    };
    await render();
    el.addEventListener('click', async (e) => {
      const find = (id) => list.find((x) => String(x.id) === id);
      if (e.target.closest('[data-new]')) { const s = await supplierEditor({}); if (s) { await render(); if (!s.owner_id) accountDialog(s); } return; }
      const ed = e.target.closest('[data-edit]');
      if (ed) { if (await supplierEditor(find(ed.dataset.edit))) render(); return; }
      const ac = e.target.closest('[data-account]');
      if (ac) { await accountDialog(find(ac.dataset.account)); return render(); }
      const rs = e.target.closest('[data-reset]');
      if (rs) resetPasswordDialog(find(rs.dataset.reset));
    });
    const openId = qs('sua');
    if (openId && list.some((x) => String(x.id) === openId)) { history.replaceState(null, '', '/admin/nha-cung-cap'); if (await supplierEditor(list.find((x) => String(x.id) === openId))) render(); }
  };

  // ================= Đối soát & báo cáo doanh thu =================
  // Ngày theo giờ Việt Nam (UTC+7) của một thời điểm
  const vnDay = (iso) => new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10);
  const dayVN = (d) => { const [y, m, dd] = String(d).slice(0, 10).split('-'); return `${dd}/${m}/${y}`; };
  const WD = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
  const shiftDay = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  const feeOf = (amount, rate) => Math.round((amount * Number(rate)) / 100);
  // Đơn được tính tiền: khách đã thanh toán và đơn không bị hủy. Ngày = ngày khách thanh toán (giờ VN).
  async function paidOrders() {
    const orders = (await API.select('orders', { eq: { payment_status: 'da_thanh_toan' }, order: 'paid_at' }).catch(() => [])).filter((o) => o.status !== 'da_huy');
    orders.forEach((o) => (o.day = vnDay(o.paid_at || o.created_at)));
    return orders;
  }
  async function itemsOf(orders) {
    const ids = orders.map((o) => o.id);
    const out = [];
    for (let i = 0; i < ids.length; i += 120) out.push(...(await API.select('order_items', { in: { order_id: ids.slice(i, i + 120) } }).catch(() => [])));
    return out;
  }
  const copyBtn = (text, label = 'Sao chép') => `<button type="button" class="linkish small" data-copy="${esc(text)}">${label}</button>`;
  function wireCopy(el) {
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-copy]');
      if (!b) return;
      try { await navigator.clipboard.writeText(b.dataset.copy); toast('Đã sao chép: ' + b.dataset.copy); } catch { toast('Không sao chép được, hãy chọn và chép tay', 3500); }
    });
  }

  Pages['admin-settle'] = async () => {
    const el = app();
    if (!guardEditor(el, true)) return;
    let day = qs('ngay') && /^\d{4}-\d{2}-\d{2}$/.test(qs('ngay')) ? qs('ngay') : vnDay(new Date().toISOString());
    let all = [], sups = {}, priv = {}, settles = [];
    const load = async () => {
      [all, sups, priv, settles] = await Promise.all([
        paidOrders(),
        API.select('suppliers', { select: 'id,name,slug,phone,email,contact_name,owner_id' }).then((r) => Object.fromEntries(r.map((x) => [x.id, x]))).catch(() => ({})),
        API.select('supplier_private').then((r) => Object.fromEntries(r.map((x) => [x.supplier_id, x]))).catch(() => ({})),
        API.select('supplier_settlements').catch(() => []),
      ]);
    };
    const groupDay = async (d) => {
      const orders = all.filter((o) => o.day === d);
      const items = await itemsOf(orders);
      const bySup = {};
      orders.forEach((o) => {
        const rate = priv[o.supplier_id]?.commission_rate ?? 10;
        const g = (bySup[o.supplier_id] ||= { supplier_id: o.supplier_id, rate: Number(rate), orders: [], lines: [], gross: 0, fee: 0, qty: 0 });
        g.orders.push(o);
        items.filter((i) => i.order_id === o.id).forEach((i) => {
          const amount = i.unit_price * i.qty;
          const fee = feeOf(amount, g.rate);
          g.lines.push({ ...i, code: o.code, amount, fee, payout: amount - fee });
          g.gross += amount; g.fee += fee; g.qty += i.qty;
        });
      });
      return Object.values(bySup).map((g) => ({ ...g, payout: g.gross - g.fee, settle: settles.find((x) => x.supplier_id === g.supplier_id && String(x.day).slice(0, 10) === d) })).sort((a, b) => b.gross - a.gross);
    };
    // Tóm tắt các ngày gần đây (để thấy ngày nào còn chưa chuyển tiền)
    const dayInfo = () => {
      const m = {};
      all.forEach((o) => {
        const r = (m[o.day] ||= { total: 0, sups: new Set() });
        r.total += o.total; r.sups.add(o.supplier_id);
      });
      Object.entries(m).forEach(([d, r]) => (r.done = [...r.sups].every((id) => settles.some((x) => x.supplier_id === id && String(x.day).slice(0, 10) === d && x.paid_at))));
      return m;
    };
    let calYM = day.slice(0, 7);
    const MONTHS_VN = (ym) => `Tháng ${Number(ym.slice(5))}, ${ym.slice(0, 4)}`;
    const calHtml = () => {
      const info = dayInfo();
      const [y, m] = calYM.split('-').map(Number);
      const first = new Date(Date.UTC(y, m - 1, 1));
      const lead = (first.getUTCDay() + 6) % 7; // tuần bắt đầu thứ Hai
      const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const rows = Math.ceil((lead + n) / 7) * 7;
      const today = vnDay(new Date().toISOString());
      const cells = Array.from({ length: rows }, (_, i) => {
        const d = new Date(Date.UTC(y, m - 1, 1 + i - lead)).toISOString().slice(0, 10);
        const r = info[d];
        const cls = ['cal-d', d.slice(0, 7) !== calYM && 'out', d === day && 'on', d === today && 'today', r && (r.done ? 'has done' : 'has')].filter(Boolean).join(' ');
        return `<button type="button" class="${cls}" data-day="${d}" aria-label="${dayVN(d)}${r ? `, ${vnd(r.total)}${r.done ? ', đã chuyển đủ' : ', còn shop chưa chuyển'}` : ''}"${d === day ? ' aria-current="date"' : ''}>${Number(d.slice(8))}</button>`;
      }).join('');
      return `<div class="cal-head"><button type="button" class="cal-nav" data-cal="-1" aria-label="Tháng trước">‹</button><strong>${MONTHS_VN(calYM)}</strong><button type="button" class="cal-nav" data-cal="1" aria-label="Tháng sau">›</button></div>
        <div class="cal-grid"><span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span>${cells}</div>
        <div class="cal-foot"><span class="cal-key"><i class="k-has"></i>Chưa chuyển <i class="k-done"></i>Đã chuyển đủ</span><button type="button" class="linkish small" data-day="${today}">Hôm nay</button></div>`;
    };
    const recentDays = () => {
      const m = {};
      all.forEach((o) => {
        const r = (m[o.day] ||= { day: o.day, total: 0, sups: new Set() });
        r.total += o.total; r.sups.add(o.supplier_id);
      });
      return Object.values(m).sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 10).map((r) => ({ ...r, paid: [...r.sups].filter((id) => settles.some((x) => x.supplier_id === id && String(x.day).slice(0, 10) === r.day && x.paid_at)).length }));
    };
    const render = async () => {
      const groups = await groupDay(day);
      const tot = groups.reduce((a, g) => ({ gross: a.gross + g.gross, fee: a.fee + g.fee, payout: a.payout + g.payout, done: a.done + (g.settle?.paid_at ? g.payout : 0) }), { gross: 0, fee: 0, payout: 0, done: 0 });
      const wd = WD[new Date(day + 'T12:00:00Z').getUTCDay()];
      const days = recentDays();
      el.innerHTML = `<div class="section-head"><h1 style="margin:0">Chuyển tiền cho cửa hàng</h1><a class="btn light small" href="/admin/thanh-toan">Tài khoản nhận tiền của Nghi Lễ Việt</a></div>
        <div class="settle-bar"><div class="day-pick"><button type="button" class="dp-step" data-day="${shiftDay(day, -1)}" aria-label="Ngày trước"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>
            <button type="button" class="dp-main" data-cal-toggle aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg><span>${wd}, <strong>${dayVN(day)}</strong></span><svg class="dp-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg></button>
            <button type="button" class="dp-step" data-day="${shiftDay(day, 1)}" aria-label="Ngày sau"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
            <div class="cal-pop" role="dialog" aria-label="Chọn ngày đối soát" data-cal-pop hidden>${calHtml()}</div></div>
          ${day !== vnDay(new Date().toISOString()) ? `<button class="btn small light" data-day="${vnDay(new Date().toISOString())}">Hôm nay</button>` : ''}</div>
        ${days.length ? `<div class="settle-days" aria-label="Các ngày có đơn đã thanh toán">${days.map((r) => `<button class="sday${r.day === day ? ' on' : ''}${r.paid === r.sups.size ? ' done' : ''}" data-day="${r.day}"><span>${dayVN(r.day).slice(0, 5)}</span><strong>${vnd(r.total)}</strong><small>${r.paid === r.sups.size ? 'Đã chuyển đủ' : `Còn ${r.sups.size - r.paid}/${r.sups.size} shop`}</small></button>`).join('')}</div>` : ''}
        <div class="kpis"><div class="kpi"><span>Khách đã trả</span><strong>${vnd(tot.gross)}</strong></div><div class="kpi"><span>Phí Nghi Lễ Việt thu</span><strong>${vnd(tot.fee)}</strong></div><div class="kpi hot"><span>Cần chuyển cho cửa hàng</span><strong>${vnd(tot.payout)}</strong></div><div class="kpi"><span>Đã chuyển</span><strong>${vnd(tot.done)}</strong></div></div>
        ${groups.length > 1 ? `<div class="fcard settle-sum"><div class="table-scroll"><table class="f-table"><thead><tr><th>Cửa hàng</th><th class="num">Đơn</th><th class="num">Khách trả</th><th class="num">Phí thu</th><th class="num">Cần chuyển</th><th>Trạng thái</th></tr></thead><tbody>${groups.map((g) => `<tr><td><a href="#shop-${g.supplier_id}">${esc((sups[g.supplier_id] || {}).name || '#' + g.supplier_id)}</a>${priv[g.supplier_id]?.bank_account ? '' : ' <span class="warn-text small">· chưa có ngân hàng</span>'}</td><td class="num">${g.orders.length}</td><td class="num">${vnd(g.gross)}</td><td class="num muted">${vnd(g.fee)}</td><td class="num"><strong>${vnd(g.payout)}</strong></td><td>${g.settle?.paid_at ? '<span class="s-status ok">Đã chuyển</span>' : '<span class="warn-text small">Chưa chuyển</span>'}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
        ${groups.length ? groups.map((g) => {
          const s = sups[g.supplier_id] || { name: 'Nhà cung cấp #' + g.supplier_id };
          const p = priv[g.supplier_id] || {};
          const paid = !!g.settle?.paid_at;
          const changed = paid && (g.settle.payout !== g.payout || g.settle.orders_count !== g.orders.length);
          const memo = `NLV ${dayVN(day).slice(0, 5)} ${s.name}`.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9 /]/g, '').replace(/\s+/g, ' ').trim().slice(0, 50);
          return `<section class="settle-card${paid ? ' paid' : ''}" id="shop-${g.supplier_id}" data-sup="${g.supplier_id}">
            <header><div><h3>${esc(s.name)}</h3><div class="small muted">${g.orders.length} đơn · ${g.qty} sản phẩm · phí ${g.rate}%${s.phone ? ` · ${esc(s.phone)}` : ''}</div></div>
              <label class="settle-check"><input type="checkbox" data-mark${paid ? ' checked' : ''}><span>${paid ? `Đã chuyển tiền<small>${dt(g.settle.paid_at)}</small>` : 'Đánh dấu đã chuyển tiền'}</span></label></header>
            ${changed ? `<p class="warn-box small">Có thay đổi sau khi đánh dấu: lúc đó chuyển ${vnd(g.settle.payout)} cho ${g.settle.orders_count} đơn, nay là ${vnd(g.payout)} cho ${g.orders.length} đơn. Bỏ dấu rồi đánh dấu lại sau khi chuyển phần chênh lệch.</p>` : ''}
            <div class="settle-body"><div class="table-scroll"><table class="f-table settle-table"><thead><tr><th>Đơn</th><th>Sản phẩm</th><th class="num">Đơn giá</th><th class="num">SL</th><th class="num">Thành tiền</th><th class="num">Phí thu</th><th class="num">Trả shop</th></tr></thead>
              <tbody>${g.lines.map((l) => `<tr><td class="small">${esc(l.code)}</td><td>${esc(l.name)}${l.option_name ? `<div class="small muted">${esc(l.option_name)}</div>` : ''}</td><td class="num">${vnd(l.unit_price)}</td><td class="num">${l.qty}</td><td class="num">${vnd(l.amount)}</td><td class="num muted">${vnd(l.fee)}</td><td class="num">${vnd(l.payout)}</td></tr>`).join('')}</tbody>
              <tfoot><tr><td colspan="3">Tổng cộng</td><td class="num">${g.qty}</td><td class="num">${vnd(g.gross)}</td><td class="num">${vnd(g.fee)}</td><td class="num"><strong>${vnd(g.payout)}</strong></td></tr></tfoot></table></div>
              <aside class="pay-to"><div class="pay-qr-wrap">${p.bank_qr ? `<img class="pay-qr" src="${esc(p.bank_qr)}" alt="Mã QR ngân hàng của ${esc(s.name)}">` : '<div class="pay-qr empty"><span>Chưa có<br>ảnh QR</span></div>'}</div>
                <div class="pay-info"><h4>Tài khoản nhận tiền</h4>
                  ${p.bank_account ? `<dl class="kv"><dt>Ngân hàng</dt><dd>${esc(p.bank_name || '—')}</dd><dt>Số tài khoản</dt><dd><strong>${esc(p.bank_account)}</strong> ${copyBtn(p.bank_account)}</dd><dt>Chủ tài khoản</dt><dd>${esc(p.bank_holder || '—')}</dd></dl>` : `<p class="warn-text small" style="margin:0 0 8px">Chưa có thông tin ngân hàng. ${s.owner_id ? 'Cửa hàng tự thêm khi đăng nhập, hoặc ' : ''}<a href="/admin/nha-cung-cap?sua=${g.supplier_id}">thêm ở trang Nhà cung cấp</a>.</p>`}
                  <div class="pay-memo small"><span class="muted">Nội dung chuyển khoản</span><div><code>${esc(memo)}</code> ${copyBtn(memo)}</div></div></div>
                <div class="pay-amt"><span>Số tiền cần chuyển</span><strong>${vnd(g.payout)}</strong>${copyBtn(String(g.payout), 'Sao chép số tiền')}</div></aside></div>
          </section>`;
        }).join('') : `<div class="empty-f"><h3>Ngày ${dayVN(day)} chưa có đơn nào được thanh toán</h3><p>Khi đơn được chuyển sang “Đã thanh toán”, đơn sẽ hiện ở đây để đối soát. Chọn một ngày khác ở trên.</p></div>`}`;
      el._groups = groups;
    };
    await load();
    await render();
    wireCopy(el);
    const go = async (d) => { day = d; history.replaceState(null, '', '/admin/doi-soat?ngay=' + d); await render(); };
    const pop = () => $('[data-cal-pop]', el);
    const closeCal = () => { const p = pop(); if (p && !p.hidden) { p.hidden = true; $('[data-cal-toggle]', el).setAttribute('aria-expanded', 'false'); } };
    el.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-cal]');
      if (nav) { const [y, m] = calYM.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + Number(nav.dataset.cal), 1)); calYM = d.toISOString().slice(0, 7); pop().innerHTML = calHtml(); return; }
      if (e.target.closest('[data-cal-toggle]')) { const p = pop(); calYM = day.slice(0, 7); p.innerHTML = calHtml(); p.hidden = !p.hidden; e.target.closest('[data-cal-toggle]').setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) $('.cal-d.on, .cal-d.today', p)?.focus(); return; }
      const b = e.target.closest('[data-day]');
      if (b) { calYM = b.dataset.day.slice(0, 7); go(b.dataset.day); }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.day-pick')) closeCal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCal(); });
    // Quay lại tab này thì tải lại để thấy thông tin ngân hàng / đơn mới nhất
    document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible') { await load(); await render(); } });
    el.addEventListener('change', async (e) => {
      if (!e.target.matches('[data-mark]')) return;
      const card = e.target.closest('[data-sup]');
      const g = el._groups.find((x) => String(x.supplier_id) === card.dataset.sup);
      const on = e.target.checked;
      if (on) {
        const s = sups[g.supplier_id] || {};
        const c = await dialog('Xác nhận đã chuyển tiền?', `<p>Đánh dấu đã chuyển <strong>${vnd(g.payout)}</strong> cho <strong>${esc(s.name || '')}</strong> (bán ngày ${dayVN(day)}, ${g.orders.length} đơn).</p>`, [{ label: 'Chưa', value: null }, { label: 'Đã chuyển', value: 'y', primary: true }]);
        if (!c.value) { e.target.checked = false; return; }
      }
      const row = { orders_count: g.orders.length, gross: g.gross, commission_rate: g.rate, fee: g.fee, payout: g.payout, paid_at: on ? new Date().toISOString() : null, paid_by: on ? Auth.user?.id || null : null, updated_at: new Date().toISOString() };
      try {
        if (g.settle) await API.update('supplier_settlements', { eq: { id: g.settle.id } }, row);
        else await API.insert('supplier_settlements', { supplier_id: g.supplier_id, day, ...row });
        settles = await API.select('supplier_settlements').catch(() => settles);
        toast(on ? 'Đã đánh dấu đã chuyển tiền' : 'Đã bỏ đánh dấu');
        await render();
      } catch (x) { e.target.checked = !on; toast(x.message, 4500); }
    });
  };

  // Tài khoản Nghi Lễ Việt nhận tiền chuyển khoản của khách
  Pages['admin-payment'] = async () => {
    const el = app();
    if (!guardEditor(el, true)) return;
    const row = await API.one('app_settings', { eq: { key: 'payment' } }).catch(() => null);
    let cur = row?.value || {};
    const preview = () => { $('[data-pv]', el).innerHTML = nlvBankHtml({ ...cur }, 520000, 'NLV261215-ABCDE', true); };
    el.innerHTML = `<div class="section-head"><h1 style="margin:0">Tài khoản nhận tiền</h1></div>
      <div class="pay-admin"><form class="fcard" data-nlv-form novalidate><h3 style="margin-top:0">Thông tin chuyển khoản của Nghi Lễ Việt</h3>
          ${bankFields(cur, 'nlv')}
          <p class="form-error small" role="alert" hidden></p>
          <button class="btn" type="submit">Lưu thông tin</button>${row?.updated_at && cur.bank_account ? `<span class="small muted" style="margin-left:10px">Cập nhật lần cuối ${dt(row.updated_at)}</span>` : ''}</form>
        <div><p class="small muted" style="margin:0 0 8px">Khách sẽ thấy như sau (ví dụ đơn 520.000đ):</p><div data-pv></div></div></div>`;
    const f = $('[data-nlv-form]', el);
    wireBank(f);
    preview();
    const sync = () => { cur = bankRow(formData(f)); preview(); };
    f.addEventListener('input', sync);
    new MutationObserver(sync).observe($('[data-qr-box]', f), { childList: true });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('.form-error', f);
      const b = bankRow(formData(f));
      const problem = !b.bank_name || !b.bank_account || !b.bank_holder ? 'Điền đủ ngân hàng, số tài khoản và tên chủ tài khoản.' : !/^[0-9]{6,20}$/.test(b.bank_account) ? 'Số tài khoản chỉ gồm số (6–20 chữ số).' : '';
      err.hidden = !problem; err.textContent = problem;
      if (problem) return;
      const btn = $('button[type=submit]', f);
      btn.disabled = true;
      try {
        const patch = { value: b, updated_at: new Date().toISOString(), updated_by: Auth.user?.id || null };
        const ex = await API.one('app_settings', { eq: { key: 'payment' } }).catch(() => null);
        if (ex) await API.update('app_settings', { eq: { key: 'payment' } }, patch); else await API.insert('app_settings', { key: 'payment', ...patch });
        toast('Đã lưu thông tin chuyển khoản');
      } catch (x) { err.hidden = false; err.textContent = x.message; }
      btn.disabled = false;
    });
  };

  Pages['admin-report'] = async () => {
    const el = app();
    if (!guardEditor(el, true)) return;
    const now = vnDay(new Date().toISOString());
    let mode = qs('ky') === 'nam' ? 'nam' : 'thang';
    let month = /^\d{4}-\d{2}$/.test(qs('thang') || '') ? qs('thang') : now.slice(0, 7);
    let year = /^\d{4}$/.test(qs('nam') || '') ? qs('nam') : now.slice(0, 4);
    const [all, supList, privList] = await Promise.all([paidOrders(), API.select('suppliers', { select: 'id,name' }).catch(() => []), API.select('supplier_private', { select: 'supplier_id,commission_rate' }).catch(() => [])]);
    const items = await itemsOf(all);
    const sups = Object.fromEntries(supList.map((s) => [s.id, s]));
    const rate = Object.fromEntries(privList.map((p) => [p.supplier_id, Number(p.commission_rate)]));
    const orderBy = Object.fromEntries(all.map((o) => [o.id, o]));
    const years = [...new Set([now.slice(0, 4), ...all.map((o) => o.day.slice(0, 4))])].sort().reverse();
    let pickYear = Number(now.slice(0, 4));
    const hasData = (k) => all.some((o) => o.day.startsWith(k));
    // Ô chọn tháng (12 tháng của một năm) hoặc chọn năm (12 năm)
    const pickerHtml = () => {
      if (mode === 'nam') {
        const start = pickYear - 7;
        const cells = Array.from({ length: 12 }, (_, i) => String(start + i)).map((y) => `<button type="button" class="mp-cell${y === year ? ' on' : ''}${y === now.slice(0, 4) ? ' today' : ''}${hasData(y) ? ' has' : ''}" data-pick="${y}">${y}</button>`).join('');
        return `<div class="cal-head"><button type="button" class="cal-nav" data-pyear="-1" aria-label="Các năm trước">‹</button><strong>${start} – ${start + 11}</strong><button type="button" class="cal-nav" data-pyear="1" aria-label="Các năm sau">›</button></div><div class="mp-grid">${cells}</div>`;
      }
      const cells = Array.from({ length: 12 }, (_, i) => `${pickYear}-${String(i + 1).padStart(2, '0')}`).map((k, i) => `<button type="button" class="mp-cell${k === month ? ' on' : ''}${k === now.slice(0, 7) ? ' today' : ''}${hasData(k) ? ' has' : ''}" data-pick="${k}">Tháng ${i + 1}</button>`).join('');
      return `<div class="cal-head"><button type="button" class="cal-nav" data-pyear="-1" aria-label="Năm trước">‹</button><strong>Năm ${pickYear}</strong><button type="button" class="cal-nav" data-pyear="1" aria-label="Năm sau">›</button></div><div class="mp-grid">${cells}</div>`;
    };
    const render = () => {
      const key = mode === 'nam' ? year : month;
      const orders = all.filter((o) => o.day.startsWith(key));
      const its = items.filter((i) => orderBy[i.order_id] && orderBy[i.order_id].day.startsWith(key));
      const fee = (o) => feeOf(o.total, rate[o.supplier_id] ?? 10);
      const gross = orders.reduce((a, o) => a + o.total, 0);
      const fees = orders.reduce((a, o) => a + fee(o), 0);
      const qty = its.reduce((a, i) => a + i.qty, 0);
      // Biểu đồ: theo ngày trong tháng hoặc theo tháng trong năm
      let buckets;
      if (mode === 'nam') buckets = Array.from({ length: 12 }, (_, m) => { const k = `${year}-${String(m + 1).padStart(2, '0')}`; return { label: 'T' + (m + 1), k }; });
      else { const [y, m] = month.split('-').map(Number); const n = new Date(Date.UTC(y, m, 0)).getUTCDate(); buckets = Array.from({ length: n }, (_, d) => ({ label: String(d + 1), k: `${month}-${String(d + 1).padStart(2, '0')}` })); }
      buckets.forEach((b) => (b.v = orders.filter((o) => o.day.startsWith(b.k)).reduce((a, o) => a + o.total, 0)));
      const max = Math.max(1, ...buckets.map((b) => b.v));
      // Xếp hạng cửa hàng
      const bySup = {};
      orders.forEach((o) => { const r = (bySup[o.supplier_id] ||= { id: o.supplier_id, orders: 0, gross: 0, fee: 0, qty: 0 }); r.orders++; r.gross += o.total; r.fee += fee(o); });
      its.forEach((i) => { const o = orderBy[i.order_id]; if (bySup[o.supplier_id]) bySup[o.supplier_id].qty += i.qty; });
      const supRank = Object.values(bySup).sort((a, b) => b.gross - a.gross);
      // Xếp hạng sản phẩm
      const byProd = {};
      its.forEach((i) => { const k = i.product_id || i.name; const r = (byProd[k] ||= { name: i.name, sup: orderBy[i.order_id].supplier_id, qty: 0, gross: 0, orders: new Set() }); r.qty += i.qty; r.gross += i.unit_price * i.qty; r.orders.add(i.order_id); });
      const prodRank = Object.values(byProd).sort((a, b) => b.qty - a.qty || b.gross - a.gross).slice(0, 15);
      const title = mode === 'nam' ? `năm ${year}` : `tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`;
      el.innerHTML = `<div class="section-head"><h1 style="margin:0">Báo cáo doanh thu</h1></div>
        <div class="settle-bar"><div class="seg" role="tablist" aria-label="Kỳ báo cáo"><button class="${mode === 'thang' ? 'on' : ''}" data-mode="thang" role="tab" aria-selected="${mode === 'thang'}">Theo tháng</button><button class="${mode === 'nam' ? 'on' : ''}" data-mode="nam" role="tab" aria-selected="${mode === 'nam'}">Theo năm</button></div>
          <div class="day-pick"><button type="button" class="dp-step" data-period="-1" aria-label="${mode === 'nam' ? 'Năm trước' : 'Tháng trước'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>
            <button type="button" class="dp-main" data-mp-toggle aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg><span>${mode === 'nam' ? `Năm <strong>${year}</strong>` : `Tháng <strong>${Number(month.slice(5))}/${month.slice(0, 4)}</strong>`}</span><svg class="dp-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg></button>
            <button type="button" class="dp-step" data-period="1" aria-label="${mode === 'nam' ? 'Năm sau' : 'Tháng sau'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
            <div class="cal-pop mp-pop" role="dialog" aria-label="${mode === 'nam' ? 'Chọn năm' : 'Chọn tháng'}" data-mp-pop hidden>${pickerHtml()}</div></div></div>
        <div class="kpis"><div class="kpi hot"><span>Doanh thu ${title}</span><strong>${vnd(gross)}</strong></div><div class="kpi"><span>Phí Nghi Lễ Việt thu</span><strong>${vnd(fees)}</strong></div><div class="kpi"><span>Trả cho cửa hàng</span><strong>${vnd(gross - fees)}</strong></div><div class="kpi"><span>Số đơn · sản phẩm bán</span><strong>${orders.length} · ${qty}</strong></div></div>
        <div class="fcard"><h3 style="margin-top:0">Doanh thu theo ${mode === 'nam' ? 'tháng' : 'ngày'}</h3>
          ${gross ? `<div class="bars${mode === 'nam' ? ' wide' : ''}" role="img" aria-label="Biểu đồ doanh thu ${title}">${buckets.map((b) => `<div class="bar" title="${b.label}: ${vnd(b.v)}"><i style="height:${Math.max(2, Math.round((b.v / max) * 170))}px"></i><span>${b.label}</span></div>`).join('')}</div>` : '<p class="muted">Chưa có doanh thu trong kỳ này.</p>'}</div>
        <div class="grid2" style="align-items:start;margin-top:16px">
          <div class="fcard"><h3 style="margin-top:0">Cửa hàng bán chạy</h3>${supRank.length ? `<div class="table-scroll"><table class="f-table"><thead><tr><th>#</th><th>Cửa hàng</th><th class="num">Đơn</th><th class="num">SP</th><th class="num">Doanh thu</th><th class="num">Phí thu</th></tr></thead><tbody>${supRank.map((r, k) => `<tr><td>${k + 1}</td><td>${esc(sups[r.id]?.name || '#' + r.id)}<div class="share"><i style="width:${Math.round((r.gross / gross) * 100)}%"></i></div></td><td class="num">${r.orders}</td><td class="num">${r.qty}</td><td class="num">${vnd(r.gross)}<div class="small muted">${Math.round((r.gross / gross) * 100)}%</div></td><td class="num">${vnd(r.fee)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Chưa có dữ liệu.</p>'}</div>
          <div class="fcard"><h3 style="margin-top:0">Sản phẩm được mua nhiều</h3>${prodRank.length ? `<div class="table-scroll"><table class="f-table"><thead><tr><th>#</th><th>Sản phẩm</th><th class="num">Đã bán</th><th class="num">Số đơn</th><th class="num">Doanh thu</th></tr></thead><tbody>${prodRank.map((r, k) => `<tr><td>${k + 1}</td><td>${esc(r.name)}<div class="small muted">${esc(sups[r.sup]?.name || '')}</div></td><td class="num">${r.qty}</td><td class="num">${r.orders.size}</td><td class="num">${vnd(r.gross)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Chưa có dữ liệu.</p>'}</div></div>`;
      history.replaceState(null, '', mode === 'nam' ? `/admin/bao-cao?ky=nam&nam=${year}` : `/admin/bao-cao?thang=${month}`);
    };
    render();
    const mpPop = () => $('[data-mp-pop]', el);
    const closeMp = () => { const p = mpPop(); if (p && !p.hidden) { p.hidden = true; $('[data-mp-toggle]', el).setAttribute('aria-expanded', 'false'); } };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]');
      if (b) { if (b.dataset.mode !== mode) { mode = b.dataset.mode; render(); } return; }
      const st = e.target.closest('[data-period]');
      if (st) {
        const n = Number(st.dataset.period);
        if (mode === 'nam') year = String(Number(year) + n);
        else { const [y, m] = month.split('-').map(Number); month = new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); }
        return render();
      }
      const yn = e.target.closest('[data-pyear]');
      if (yn) { pickYear += Number(yn.dataset.pyear) * (mode === 'nam' ? 12 : 1); mpPop().innerHTML = pickerHtml(); return; }
      if (e.target.closest('[data-mp-toggle]')) { const p = mpPop(); pickYear = Number((mode === 'nam' ? year : month).slice(0, 4)); p.innerHTML = pickerHtml(); p.hidden = !p.hidden; e.target.closest('[data-mp-toggle]').setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) $('.mp-cell.on, .mp-cell', p)?.focus(); return; }
      const c = e.target.closest('[data-pick]');
      if (c) { if (mode === 'nam') year = c.dataset.pick; else month = c.dataset.pick; render(); }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.day-pick')) closeMp(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMp(); });
  };

  // ---------- Yêu cầu hợp tác ----------
  Pages['admin-partners'] = async () => {
    const el = app();
    if (!guardEditor(el, true)) return;
    const ST = { moi: 'Mới', da_lien_he: 'Đã liên hệ', da_tao: 'Đã tạo nhà cung cấp', tu_choi: 'Từ chối' };
    let list = [];
    const render = async () => {
      list = await API.select('partner_requests', { order: '-created_at' });
      el.innerHTML = `<h1 style="margin-top:0">Yêu cầu hợp tác</h1><p class="small muted">Cửa hàng gửi thông tin từ trang <a href="/hop-tac">Hợp tác</a>. Sau khi xác minh, tạo nhà cung cấp và tài khoản cho họ.</p>
        ${list.length ? list.map((r) => `<div class="fcard" style="margin-bottom:12px"><div class="section-head" style="margin-bottom:8px"><div><h3 style="margin:0">${esc(r.business_name)}</h3><span class="small muted">${dt(r.created_at)} · ${esc(r.province || '')}</span></div><select data-st="${r.id}" aria-label="Trạng thái yêu cầu">${Object.entries(ST).map(([k, t]) => `<option value="${k}"${r.status === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
          <dl class="kv"><dt>Liên hệ</dt><dd>${esc(r.contact_name || '—')} · <a href="mailto:${esc(r.email)}">${esc(r.email)}</a> · <a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></dd>${r.branches ? `<dt>Chi nhánh</dt><dd style="white-space:pre-line">${esc(r.branches)}</dd>` : ''}${(r.categories || []).length ? `<dt>Nhóm hàng</dt><dd>${r.categories.map(esc).join(', ')}</dd>` : ''}${r.message ? `<dt>Giới thiệu</dt><dd>${esc(r.message)}</dd>` : ''}</dl>
          <div style="margin-top:10px">${r.supplier_id ? `<a class="btn small light" href="/admin/nha-cung-cap">Xem nhà cung cấp #${r.supplier_id}</a>` : `<button class="btn small" data-make="${r.id}">Tạo nhà cung cấp từ yêu cầu</button>`}</div></div>`).join('') : '<div class="empty-f"><h3>Chưa có yêu cầu</h3><p>Yêu cầu hợp tác mới sẽ hiện ở đây.</p></div>'}`;
    };
    await render();
    el.addEventListener('change', async (e) => { const s = e.target.closest('[data-st]'); if (s) { await API.update('partner_requests', { eq: { id: s.dataset.st } }, { status: s.value }); toast('Đã cập nhật'); } });
    el.addEventListener('click', async (e) => {
      const mk = e.target.closest('[data-make]');
      if (!mk) return;
      const r = list.find((x) => String(x.id) === mk.dataset.make);
      const branches = lines(r.branches).map((l) => { const [name, address, phone] = l.split(/\s*[|,–-]\s*/); return { name: name || '', address: address || l, phone: phone || '' }; });
      const s = await supplierEditor({ name: r.business_name, email: r.email, phone: r.phone, contact_name: r.contact_name, province: r.province, branches, description: r.message, status: 'approved' });
      if (!s) return;
      await API.update('partner_requests', { eq: { id: r.id } }, { status: 'da_tao', supplier_id: s.id });
      await render();
      accountDialog(s);
    });
  };

  // ================= Bài viết: danh sách + trình soạn thảo cho quản trị viên / biên tập viên =================
  const ART_ST = { draft: ['Nháp', ''], review: ['Chờ duyệt', 'review'], published: ['Đã xuất bản', 'pub'] };
  const artPill = (s) => `<span class="art-st ${ART_ST[s]?.[1] || ''}">${ART_ST[s]?.[0] || s}</span>`;
  const DEFAULT_COVER = ['bv-hoa-sen', 'bv-mai-dinh', 'bv-ban-tho', 'nl-ban-tho'];
  const coverOf = (a) => a.cover_url || `/img/${DEFAULT_COVER[(a.id || 0) % DEFAULT_COVER.length]}.jpg`;

  Pages['admin-articles'] = async () => {
    const el = app();
    if (!guardEditor(el)) return;
    let list = [];
    let filter = qs('tt') || '';
    let q = '';
    const render = () => {
      const counts = {};
      list.forEach((a) => (counts[a.status] = (counts[a.status] || 0) + 1));
      const rows = list.filter((a) => (!filter || a.status === filter) && (!q || `${a.title} ${a.category || ''} ${a.author || ''}`.toLowerCase().includes(q)));
      $('[data-list]', el).innerHTML = `<div class="fchips" role="group" aria-label="Lọc theo trạng thái" style="margin-bottom:14px"><button class="fchip${filter ? '' : ' on'}" data-f="">Tất cả (${list.length})</button>${Object.entries(ART_ST).map(([k, [t]]) => `<button class="fchip${filter === k ? ' on' : ''}" data-f="${k}">${t} (${counts[k] || 0})</button>`).join('')}</div>
        ${rows.length ? `<div class="table-scroll"><table class="data art-table"><thead><tr><th>Bài viết</th><th>Chủ đề</th><th>Trạng thái</th><th>Ngày đăng</th><th>Cập nhật</th><th><span class="sr-only">Thao tác</span></th></tr></thead><tbody>${rows.map((a) => `<tr>
          <td><a class="art-row" href="/admin/bai-viet/${a.id}"><img src="${esc(coverOf(a))}" alt=""><span><strong>${esc(a.title)}</strong><span class="small muted">${esc(a.excerpt || '').slice(0, 90)}${(a.excerpt || '').length > 90 ? '…' : ''}</span></span></a></td>
          <td>${esc(a.category || '—')}</td><td>${artPill(a.status)}</td><td>${a.published_at ? dateVN(a.published_at) : '—'}</td><td>${a.updated_at ? dateVN(a.updated_at) : '—'}</td>
          <td style="white-space:nowrap"><a class="linkish small" href="/admin/bai-viet/${a.id}">Sửa</a>${a.status === 'published' ? ` · <a class="linkish small" href="/bai-viet/${esc(a.slug)}" target="_blank" rel="noopener">Xem</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`
          : `<div class="empty-f"><h3>${list.length ? 'Không có bài phù hợp' : 'Chưa có bài viết nào'}</h3><p>Bài viết “Đã xuất bản” hiện ở mục Câu chuyện văn hóa trên web.</p><a class="btn" href="/admin/bai-viet/moi">Viết bài mới</a></div>`}`;
    };
    el.innerHTML = `<div class="section-head"><h1 style="margin:0">Bài viết</h1><div class="head-btns"><a class="btn" href="/admin/bai-viet/moi">Viết bài mới</a></div></div>
      <div class="row" style="margin-bottom:12px"><div class="field" style="margin:0;flex:1;max-width:420px"><label for="aq" class="sr-only">Tìm bài viết</label><input id="aq" type="search" placeholder="Tìm theo tiêu đề, chủ đề, tác giả" data-q></div></div>
      <div data-list></div>`;
    list = await API.select('articles', { order: '-updated_at' });
    render();
    el.addEventListener('click', (e) => { const f = e.target.closest('[data-f]'); if (f) { filter = f.dataset.f; render(); } });
    el.addEventListener('input', (e) => { if (e.target.matches('[data-q]')) { q = e.target.value.trim().toLowerCase(); render(); } });
  };

  // Thu nhỏ ảnh trước khi tải lên (tối đa 1600px, JPEG) để trang tải nhanh
  async function shrinkImage(file, max = 1600) {
    if (file.type === 'image/gif') return file;
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return await new Promise((ok) => c.toBlob((b) => ok(b || file), 'image/jpeg', 0.85));
    } finally { URL.revokeObjectURL(url); }
  }
  async function uploadArticleImage(file) {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new Error('Chỉ nhận ảnh JPG, PNG, WebP hoặc GIF');
    if (file.size > 15 * 1024 * 1024) throw new Error('Ảnh lớn quá 15MB, hãy chọn ảnh nhỏ hơn');
    const blob = await shrinkImage(file);
    if (blob.size > 5 * 1024 * 1024) throw new Error('Ảnh sau khi nén vẫn lớn hơn 5MB');
    if (App.sb) {
      const ext = blob.type === 'image/gif' ? 'gif' : 'jpg';
      const path = `${new Date().toISOString().slice(0, 7)}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await App.sb.storage.from('article-images').upload(path, blob, { contentType: blob.type || 'image/jpeg', cacheControl: '31536000', upsert: false });
      if (error) throw new Error('Không tải được ảnh: ' + error.message);
      return App.sb.storage.from('article-images').getPublicUrl(path).data.publicUrl;
    }
    // Chế độ demo: lưu ảnh ngay trong bài
    return await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  }

  const TEXT_COLORS = [['#3F1809', 'Nâu đậm'], ['#A54B18', 'Nâu đồng'], ['#A3261B', 'Đỏ son'], ['#B7791F', 'Vàng đồng'], ['#4A6B3A', 'Xanh rêu'], ['#2F5D7C', 'Xanh lam'], ['#6B5B4E', 'Xám nâu']];
  const RESET_COLOR = 'rgb(1, 2, 3)';
  const plainToHtml = (t) => String(t || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');

  Pages['admin-article-edit'] = async () => {
    const el = app();
    if (!guardEditor(el)) return;
    const { categories = [] } = pageData();
    const idPart = location.pathname.split('/').pop();
    let a = { status: 'draft', title: '', slug: '', category: '', author: Auth.user.display_name || '', excerpt: '', body: '', sources: [], sponsored: false, cover_url: '' };
    if (idPart !== 'moi') {
      const found = await API.one('articles', { eq: { id: Number(idPart) } });
      if (!found) { el.innerHTML = '<div class="empty-f"><h3>Không tìm thấy bài viết</h3><p>Bài có thể đã bị xóa.</p><a class="btn" href="/admin/bai-viet">Về danh sách bài viết</a></div>'; return; }
      a = found;
    }
    const allCats = [...new Set([...categories, ...(await API.select('articles', { select: 'category' }).catch(() => [])).map((x) => x.category).filter(Boolean)])];
    const DRAFT_KEY = 'nlv-article-draft-' + (a.id || 'moi');
    let local = null;
    try { local = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { local = null; }
    const bodyHtml = /^\s*</.test(a.body || '') ? a.body : plainToHtml(a.body);
    const srcText = (a.sources || []).map((s) => [s.title, s.url].filter(Boolean).join(' | ')).join('\n');
    const TB = (cmd, label, svg, extra = '') => `<button type="button" class="tb" data-cmd="${cmd}" ${extra} aria-label="${label}" title="${label}">${svg}</button>`;
    const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    el.innerHTML = `<div class="art-editor">
      <div class="art-top"><a class="small" href="/admin/bai-viet">← Danh sách bài viết</a><span class="art-save-state small muted" data-state aria-live="polite">${a.id ? `Đã lưu · ${artPill(a.status)}` : 'Bài mới, chưa lưu'}</span></div>
      <div class="art-grid">
        <div class="art-main">
          <label for="art-title" class="sr-only">Tiêu đề</label>
          <textarea id="art-title" class="art-title" rows="1" placeholder="Tiêu đề bài viết" maxlength="200">${esc(a.title)}</textarea>
          <div class="art-toolbar" role="toolbar" aria-label="Định dạng nội dung">
            <label class="sr-only" for="tb-block">Kiểu đoạn</label>
            <select id="tb-block" class="tb-block" data-block><option value="p">Đoạn văn</option><option value="h2">Tiêu đề lớn</option><option value="h3">Tiêu đề nhỏ</option><option value="blockquote">Trích dẫn</option></select>
            <span class="tb-sep"></span>
            ${TB('bold', 'In đậm (Ctrl+B)', I('<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>'))}
            ${TB('italic', 'In nghiêng (Ctrl+I)', I('<path d="M14 5h-4M14 19h-4M14 5l-4 14"/>'))}
            ${TB('underline', 'Gạch chân (Ctrl+U)', I('<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>'))}
            ${TB('strikeThrough', 'Gạch ngang', I('<path d="M5 12h14M16 7a4 3 0 0 0-4-2c-2.5 0-4 1.3-4 3M8 17a4 3 0 0 0 4 2c2.5 0 4-1.3 4-3"/>'))}
            <span class="tb-color"><button type="button" class="tb" data-color-open aria-haspopup="true" aria-expanded="false" aria-label="Màu chữ" title="Màu chữ">${I('<path d="M6 18 12 5l6 13M8.5 13h7"/>')}<span class="tb-swatch" data-swatch></span></button>
              <div class="tb-pop" hidden role="menu" aria-label="Chọn màu chữ"><button type="button" role="menuitem" class="tb-reset" data-color="">Màu mặc định</button><div class="tb-swatches">${TEXT_COLORS.map(([c, n]) => `<button type="button" role="menuitem" data-color="${c}" style="background:${c}" aria-label="${n}" title="${n}"></button>`).join('')}</div></div></span>
            <span class="tb-sep"></span>
            ${TB('insertUnorderedList', 'Danh sách chấm', I('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>'))}
            ${TB('insertOrderedList', 'Danh sách số', I('<path d="M10 6h10M10 12h10M10 18h10M4 5h1.5v4M4 9h3M4 15.5c0-1 .8-1.5 1.5-1.5S7 14.5 7 15.3c0 1-3 1.7-3 3.2h3"/>'))}
            ${TB('justifyLeft', 'Canh trái', I('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'))}
            ${TB('justifyCenter', 'Canh giữa', I('<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'))}
            <span class="tb-sep"></span>
            ${TB('link', 'Chèn liên kết', I('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'))}
            ${TB('image', 'Chèn ảnh', I('<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-5 4 4 2.5-2.5L20 18"/>'))}
            ${TB('insertHorizontalRule', 'Đường kẻ ngang', I('<path d="M4 12h16"/>'))}
            <span class="tb-sep"></span>
            ${TB('removeFormat', 'Xóa định dạng', I('<path d="M6 5h12M12 5l-3 14M4 20l16-16"/>'))}
            ${TB('undo', 'Hoàn tác (Ctrl+Z)', I('<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>'))}
            ${TB('redo', 'Làm lại (Ctrl+Y)', I('<path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3"/>'))}
          </div>
          <div class="art-body article-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Nội dung bài viết" data-body spellcheck="true">${bodyHtml || '<p><br></p>'}</div>
          <p class="hint">Mẹo: chọn “Tiêu đề lớn / Tiêu đề nhỏ” để chia mục. Nếu không đổi màu, chữ và tiêu đề tự dùng màu của giao diện web. Dán chữ từ nơi khác sẽ được giữ nguyên đoạn, bỏ định dạng lạ.</p>
        </div>
        <aside class="art-side">
          <div class="fcard"><h3>Xuất bản</h3>
            <p class="small" style="margin:0 0 12px">Trạng thái: ${artPill(a.status)}${a.published_at ? `<br><span class="muted">Đăng ngày ${dateVN(a.published_at)}</span>` : ''}</p>
            <div class="art-actions">
              <button class="btn light" type="button" data-save="draft">Lưu nháp</button>
              <button class="btn light" type="button" data-preview>Xem trước</button>
              ${a.status !== 'review' && a.status !== 'published' ? '<button class="btn light" type="button" data-save="review">Gửi duyệt</button>' : ''}
              <button class="btn" type="button" data-save="published">${a.status === 'published' ? 'Cập nhật bài đã đăng' : 'Xuất bản'}</button>
              ${a.status === 'published' ? `<button class="btn quiet" type="button" data-save="draft-unpublish">Gỡ xuống (về nháp)</button><a class="btn quiet" href="/bai-viet/${esc(a.slug)}" target="_blank" rel="noopener">Xem trên web</a>` : ''}
            </div>
            ${a.id ? '<button class="linkish small art-del" type="button" data-delete>Xóa bài viết</button>' : ''}
          </div>
          <div class="fcard"><h3>Ảnh bìa</h3>
            <div class="art-cover" data-cover>${a.cover_url ? `<img src="${esc(a.cover_url)}" alt="">` : '<span class="small muted">Chưa có ảnh bìa – web sẽ dùng ảnh mặc định.</span>'}</div>
            <div class="row" style="gap:8px;margin-top:10px"><label class="btn small light" style="cursor:pointer;margin:0">Tải ảnh lên<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" data-cover-file hidden></label><button class="btn small quiet" type="button" data-cover-url>Dán đường dẫn</button>${a.cover_url ? '<button class="btn small quiet" type="button" data-cover-clear>Bỏ ảnh</button>' : ''}</div>
            <p class="hint">Nên dùng ảnh ngang, tỉ lệ khoảng 16:9.</p>
          </div>
          <div class="fcard"><h3>Thông tin bài</h3>
            <div class="field"><label for="art-cat">Chủ đề</label><input id="art-cat" list="art-cats" value="${esc(a.category || '')}" placeholder="Chọn hoặc gõ chủ đề mới"><datalist id="art-cats">${allCats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></div>
            <div class="field"><label for="art-author">Tác giả</label><input id="art-author" value="${esc(a.author || '')}"></div>
            <div class="field"><label for="art-excerpt">Tóm tắt (hiện ở thẻ bài viết)</label><textarea id="art-excerpt" rows="3" maxlength="300">${esc(a.excerpt || '')}</textarea><p class="hint" data-excerpt-count></p></div>
            <div class="field"><label for="art-slug">Đường dẫn</label><div class="slug-row"><span>/bai-viet/</span><input id="art-slug" value="${esc(a.slug || '')}" placeholder="tự tạo từ tiêu đề"></div></div>
            <div class="field"><label for="art-src">Nguồn tham khảo (mỗi dòng: tên | đường dẫn)</label><textarea id="art-src" rows="3" placeholder="Việt Nam phong tục – Phan Kế Bính&#10;Bài báo | https://…">${esc(srcText)}</textarea></div>
            <label class="check"><input type="checkbox" id="art-spons"${a.sponsored ? ' checked' : ''}> Nội dung tài trợ</label>
          </div>
        </aside>
      </div></div>`;

    const title = $('#art-title'), ed = $('[data-body]'), slugIn = $('#art-slug'), excerpt = $('#art-excerpt');
    let coverUrl = a.cover_url || '';
    let dirty = false;
    let slugTouched = !!a.slug;
    const setState = (t) => { $('[data-state]').innerHTML = t; };
    const fitTitle = () => { title.style.height = 'auto'; title.style.height = title.scrollHeight + 'px'; };
    fitTitle();
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, false); } catch (e) { /* trình duyệt cũ */ }
    const countEx = () => { $('[data-excerpt-count]').textContent = `${excerpt.value.length}/300 ký tự`; };
    countEx();

    // Bản nháp chưa lưu trên máy (khi lỡ đóng trang)
    if (local && local.savedAt > new Date(a.updated_at || 0).getTime() && (local.body !== bodyHtml || local.title !== a.title)) {
      const { value } = await dialog('Có bản nháp chưa lưu', `<p>Trình duyệt còn giữ bản bạn đang viết dở lúc ${new Date(local.savedAt).toLocaleString('vi-VN')}. Khôi phục bản đó?</p>`, [{ label: 'Bỏ bản nháp', value: 'drop' }, { label: 'Khôi phục', value: 'ok', primary: true }]);
      if (value === 'ok') { title.value = local.title; ed.innerHTML = local.body; excerpt.value = local.excerpt || ''; fitTitle(); dirty = true; setState('Đã khôi phục bản nháp – nhớ bấm Lưu'); }
      else localStorage.removeItem(DRAFT_KEY);
    }
    const markDirty = () => {
      dirty = true;
      setState('Có thay đổi chưa lưu');
      clearTimeout(markDirty.t);
      markDirty.t = setTimeout(() => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ title: title.value, body: ed.innerHTML, excerpt: excerpt.value, savedAt: Date.now() })); } catch (e) { /* bộ nhớ đầy */ } }, 800);
    };
    window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
    title.addEventListener('input', () => { fitTitle(); if (!slugTouched) slugIn.value = slugify(title.value); markDirty(); });
    title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ed.focus(); } });
    slugIn.addEventListener('input', () => { slugTouched = true; markDirty(); });
    excerpt.addEventListener('input', () => { countEx(); markDirty(); });
    $$('.art-side input, .art-side textarea').forEach((i) => i.addEventListener('change', markDirty));
    ed.addEventListener('input', markDirty);

    // ----- Thanh công cụ -----
    let saved = null;
    const keepSel = () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); };
    const restoreSel = () => { ed.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } };
    document.addEventListener('selectionchange', () => {
      keepSel();
      const s = getSelection();
      if (!s.rangeCount || !ed.contains(s.anchorNode)) return;
      let n = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement;
      const blk = n.closest('h2, h3, blockquote, p, li');
      $('[data-block]').value = blk && ['h2', 'h3', 'blockquote'].includes(blk.tagName.toLowerCase()) ? blk.tagName.toLowerCase() : 'p';
      ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'justifyCenter'].forEach((c) => { const b = $(`[data-cmd="${c}"]`); try { b.classList.toggle('on', document.queryCommandState(c)); b.setAttribute('aria-pressed', String(document.queryCommandState(c))); } catch (e) { /* bỏ qua */ } });
    });
    ['keyup', 'mouseup', 'input', 'focus'].forEach((ev) => ed.addEventListener(ev, keepSel));
    const exec = (cmd, val = null) => {
      const sel = getSelection();
      if (sel.rangeCount && ed.contains(sel.anchorNode)) ed.focus(); else restoreSel();
      // Đậm/nghiêng dùng thẻ <b>/<i>; riêng màu chữ dùng style để giữ đúng mã màu
      const css = cmd === 'foreColor';
      if (css) document.execCommand('styleWithCSS', false, true);
      document.execCommand(cmd, false, val);
      if (css) document.execCommand('styleWithCSS', false, false);
      keepSel();
      markDirty();
    };
    $('[data-block]').addEventListener('change', (e) => exec('formatBlock', `<${e.target.value}>`));
    const colorPop = $('.tb-pop');
    $('.art-toolbar').addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); }); // giữ vùng chọn khi bấm nút
    $('.art-toolbar').addEventListener('click', async (e) => {
      if (e.target.closest('[data-color-open]')) { colorPop.hidden = !colorPop.hidden; $('[data-color-open]').setAttribute('aria-expanded', String(!colorPop.hidden)); return; }
      const col = e.target.closest('[data-color]');
      if (col) {
        colorPop.hidden = true;
        if (col.dataset.color) { exec('foreColor', col.dataset.color); $('[data-swatch]').style.background = col.dataset.color; }
        else {
          // Về màu mặc định của giao diện: tô màu đánh dấu rồi gỡ thẻ màu đó
          exec('foreColor', RESET_COLOR);
          $$('span[style], font[color]', ed).forEach((s) => {
            const c = s.style.color || s.getAttribute('color');
            if (c && c.replace(/\s/g, '') === RESET_COLOR.replace(/\s/g, '') || (s.getAttribute('color') || '').toLowerCase() === '#010203') {
              s.style.color = '';
              s.removeAttribute('color');
              if (!s.getAttribute('style') && !s.attributes.length) s.replaceWith(...s.childNodes);
            }
          });
          $('[data-swatch]').style.background = '';
        }
        return;
      }
      const b = e.target.closest('[data-cmd]');
      if (!b) return;
      const cmd = b.dataset.cmd;
      if (cmd === 'link') {
        keepSel();
        const { value, form } = await dialog('Chèn liên kết', '<div class="field"><label for="lk-url">Đường dẫn</label><input id="lk-url" name="url" type="url" placeholder="https://…" required></div><p class="hint">Bôi đen chữ trước khi bấm để gắn liên kết vào chữ đó.</p>', [{ label: 'Hủy', value: null }, { label: 'Chèn', value: 'ok', primary: true }]);
        if (!value) return;
        let url = formData(form).url.trim();
        if (!url) return;
        if (!/^(https?:\/\/|\/|mailto:|tel:)/i.test(url)) url = 'https://' + url;
        restoreSel();
        if (getSelection().isCollapsed) document.execCommand('insertHTML', false, `<a href="${esc(url)}">${esc(url)}</a>`);
        else document.execCommand('createLink', false, url);
        markDirty();
        return;
      }
      if (cmd === 'image') {
        keepSel();
        const { value, form } = await dialog('Chèn ảnh', `<div class="field"><label for="im-file">Chọn ảnh từ máy</label><input id="im-file" name="file" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></div><div class="field"><label for="im-url">hoặc dán đường dẫn ảnh</label><input id="im-url" name="url" type="url" placeholder="https://…"></div><div class="field"><label for="im-alt">Mô tả ảnh (cho người dùng trình đọc màn hình)</label><input id="im-alt" name="alt" placeholder="Ví dụ: Mâm ngũ quả miền Nam"></div><div class="field"><label for="im-cap">Chú thích dưới ảnh (không bắt buộc)</label><input id="im-cap" name="cap"></div><p class="form-error small" role="alert" hidden></p>`, [{ label: 'Hủy', value: null }, { label: 'Chèn ảnh', value: 'ok', primary: true }]);
        if (!value) return;
        const f = formData(form);
        const file = form.querySelector('[name=file]').files[0];
        let src = (f.url || '').trim();
        try {
          if (file) { toast('Đang tải ảnh lên…'); src = await uploadArticleImage(file); }
          if (!src) return toast('Chưa chọn ảnh', 3000);
          restoreSel();
          document.execCommand('insertHTML', false, `<figure><img src="${esc(src)}" alt="${esc(f.alt || '')}">${f.cap ? `<figcaption>${esc(f.cap)}</figcaption>` : ''}</figure><p><br></p>`);
          markDirty();
        } catch (x) { toast(x.message, 5000); }
        return;
      }
      exec(cmd);
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.tb-color')) colorPop.hidden = true; });
    // Dán: giữ chữ và xuống dòng, bỏ định dạng lạ từ trang khác
    ed.addEventListener('paste', (e) => {
      const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
      if (files.length) {
        e.preventDefault();
        (async () => { for (const f of files) { try { const src = await uploadArticleImage(f); document.execCommand('insertHTML', false, `<figure><img src="${esc(src)}" alt=""></figure><p><br></p>`); markDirty(); } catch (x) { toast(x.message, 5000); } } })();
        return;
      }
      const t = e.clipboardData?.getData('text/plain');
      if (t == null) return;
      e.preventDefault();
      const html = t.includes('\n\n') || t.includes('\n') ? t.replace(/\r/g, '').split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') : esc(t);
      document.execCommand('insertHTML', false, html);
    });
    ed.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(a.status === 'published' ? 'published' : 'draft'); }
      // Enter ở dòng trống trong trích dẫn / tiêu đề → quay về đoạn văn thường
      if (e.key === 'Enter' && !e.shiftKey) {
        const sel = getSelection();
        const n = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
        const blk = n && n.closest('blockquote, h2, h3, h4');
        if (blk && ed.contains(blk)) {
          const lineEmpty = !(n.closest('p, blockquote, h2, h3, h4') || blk).textContent.trim();
          if (blk.tagName === 'BLOCKQUOTE' && lineEmpty) { e.preventDefault(); document.execCommand('formatBlock', false, '<p>'); markDirty(); }
          else if (blk.tagName !== 'BLOCKQUOTE' && sel.isCollapsed) {
            // Hết tiêu đề → dòng mới là đoạn văn
            const r = sel.getRangeAt(0).cloneRange(); r.selectNodeContents(blk); r.setStart(sel.anchorNode, sel.anchorOffset);
            if (!r.toString().length) { e.preventDefault(); const p = document.createElement('p'); p.innerHTML = '<br>'; blk.after(p); const nr = document.createRange(); nr.setStart(p, 0); sel.removeAllRanges(); sel.addRange(nr); markDirty(); }
          }
        }
      }
    });

    // ----- Ảnh bìa -----
    const showCover = () => {
      $('[data-cover]').innerHTML = coverUrl ? `<img src="${esc(coverUrl)}" alt="">` : '<span class="small muted">Chưa có ảnh bìa – web sẽ dùng ảnh mặc định.</span>';
    };
    $('[data-cover-file]').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try { setState('Đang tải ảnh bìa…'); coverUrl = await uploadArticleImage(file); showCover(); markDirty(); } catch (x) { toast(x.message, 5000); setState('Có thay đổi chưa lưu'); }
      e.target.value = '';
    });
    $('.art-side').addEventListener('click', async (e) => {
      if (e.target.closest('[data-cover-url]')) {
        const { value, form } = await dialog('Ảnh bìa từ đường dẫn', `<div class="field"><label for="cv-url">Đường dẫn ảnh</label><input id="cv-url" name="url" type="url" value="${esc(coverUrl)}" placeholder="https://… hoặc /img/ten-anh.jpg"></div>`, [{ label: 'Hủy', value: null }, { label: 'Dùng ảnh này', value: 'ok', primary: true }]);
        if (value) { coverUrl = formData(form).url.trim(); showCover(); markDirty(); }
      }
      if (e.target.closest('[data-cover-clear]')) { coverUrl = ''; showCover(); markDirty(); }
    });

    // ----- Lưu / xuất bản / xem trước / xóa -----
    const collect = () => {
      // Dọn đoạn trống ở cuối
      const body = ed.innerHTML.replace(/(<p><br><\/p>\s*)+$/, '').trim();
      return {
        title: title.value.trim(),
        slug: (slugIn.value.trim() || slugify(title.value)).slice(0, 120),
        category: $('#art-cat').value.trim() || null,
        author: $('#art-author').value.trim() || null,
        excerpt: excerpt.value.trim() || null,
        body,
        cover_url: coverUrl || null,
        sources: lines($('#art-src').value).map((l) => { const [t, u] = l.split('|').map((x) => x.trim()); return /^https?:\/\//.test(t) && !u ? { title: t, url: t } : { title: t, url: u || null }; }),
        sponsored: $('#art-spons').checked,
      };
    };
    const save = async (mode) => {
      const row = collect();
      const textLen = ed.innerText.replace(/\s+/g, ' ').trim().length;
      if (!row.title) { toast('Bài viết cần có tiêu đề', 4000); title.focus(); return; }
      if (mode === 'published' && textLen < 50) { toast('Nội dung còn quá ngắn để xuất bản', 4000); ed.focus(); return; }
      if (mode === 'published' && !row.excerpt) row.excerpt = ed.innerText.replace(/\s+/g, ' ').trim().slice(0, 180) + (textLen > 180 ? '…' : '');
      // Đường dẫn trùng với bài khác → thêm số
      let slug = row.slug || 'bai-viet';
      for (let n = 2; ; n++) {
        const other = await API.one('articles', { eq: { slug } }).catch(() => null);
        if (!other || other.id === a.id) break;
        slug = `${row.slug}-${n}`;
      }
      row.slug = slug;
      const status = mode === 'draft-unpublish' ? 'draft' : mode === 'draft' && a.status !== 'draft' ? a.status : mode;
      row.status = status;
      if (status === 'published' && !a.published_at) row.published_at = new Date().toISOString();
      row.updated_at = new Date().toISOString();
      $$('.art-actions button').forEach((b) => (b.disabled = true));
      setState('Đang lưu…');
      try {
        if (a.id) await API.update('articles', { eq: { id: a.id } }, row);
        else { const [ins] = await API.insert('articles', row); a.id = ins.id; }
        a = { ...a, ...row };
        dirty = false;
        try { localStorage.removeItem(DRAFT_KEY); localStorage.removeItem('nlv-article-draft-moi'); } catch (e) { /* bỏ qua */ }
        await refreshCache();
        toast(status === 'published' ? (mode === 'published' && row.published_at ? 'Đã xuất bản bài viết' : 'Đã cập nhật bài trên web') : mode === 'draft-unpublish' ? 'Đã gỡ bài xuống, chuyển về nháp' : status === 'review' ? 'Đã gửi duyệt' : 'Đã lưu nháp');
        if (location.pathname.endsWith('/moi') || mode === 'published' || mode === 'draft-unpublish' || mode === 'review') { location.href = '/admin/bai-viet/' + a.id; return; }
        setState(`Đã lưu lúc ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} · ${artPill(a.status)}`);
      } catch (x) {
        toast(x.message, 5000);
        setState('Chưa lưu được – thử lại');
      } finally { $$('.art-actions button').forEach((b) => (b.disabled = false)); }
    };
    $('.art-side').addEventListener('click', async (e) => {
      const s = e.target.closest('[data-save]');
      if (s) return save(s.dataset.save);
      if (e.target.closest('[data-preview]')) {
        const row = collect();
        const out = await post('/api/article/preview', { body: row.body }).catch(() => ({ html: '' }));
        await dialog('Xem trước', `<div class="art-preview"><p class="eyebrow">${esc(row.category || 'Chưa chọn chủ đề')}</p><h1>${esc(row.title || 'Chưa có tiêu đề')}</h1><img class="cover" src="${esc(coverUrl || coverOf(a))}" alt=""><div class="article"><div class="article-body">${out.html}</div></div></div>`, [{ label: 'Đóng', value: null, primary: true }]);
        return;
      }
      if (e.target.closest('[data-delete]')) {
        const c = await dialog('Xóa bài viết?', `<p>“${esc(a.title)}” sẽ bị xóa vĩnh viễn${a.status === 'published' ? ' và gỡ khỏi web' : ''}. Không thể khôi phục.</p>`, [{ label: 'Giữ lại', value: null }, { label: 'Xóa vĩnh viễn', value: 'y', danger: true }]);
        if (!c.value) return;
        await API.remove('articles', { eq: { id: a.id } });
        dirty = false;
        await refreshCache();
        toast('Đã xóa bài viết');
        location.href = '/admin/bai-viet';
      }
    });
  };

  Pages['admin-content'] = async () => {
    const el = app();
    if (!guardEditor(el)) return;
    let tab = 'rituals';
    const ST = { draft: 'Nháp', review: 'Chờ duyệt', published: 'Đã xuất bản' };
    const render = async () => {
      const list = await API.select(tab, { order: 'id' });
      el.innerHTML = `<div class="section-head"><h1 style="margin:0">Nội dung nghi lễ</h1></div>
        <div class="tabs">${[['rituals', 'Nghi lễ'], ['prayers', 'Văn khấn']].map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${t}</button>`).join('')}<a class="tab-link" href="/admin/bai-viet">Bài viết →</a></div>
        <div class="table-scroll"><table class="data"><thead><tr><th>Tên</th><th>Trạng thái</th><th>Cập nhật</th><th></th></tr></thead><tbody>${list.map((r) => `<tr><td><strong>${esc(r.name || r.title)}</strong><div class="small muted">${esc(r.category || r.occasion || '')}</div></td><td><select data-status="${r.id}" aria-label="Trạng thái">${Object.entries(ST).map(([k, t]) => `<option value="${k}"${r.status === k ? ' selected' : ''}>${t}</option>`).join('')}</select></td><td class="small">${dateVN(r.updated_at)}</td><td><button class="linkish small" data-edit="${r.id}">Sửa</button></td></tr>`).join('')}</tbody></table></div>
        <p class="hint">Quy trình: Nháp → Chờ duyệt (đã kiểm nguồn) → Đã xuất bản. Chỉ nội dung “Đã xuất bản” mới hiện trên web; sửa xong là trang công khai cập nhật ngay.</p>`;
      el.onclick = async (e) => {
        const t = e.target.closest('[data-tab]');
        if (t) { tab = t.dataset.tab; return render(); }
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
    toast('Đã lưu nghi lễ'); post('/api/cache/refresh', {}).catch(() => null);
  }
  Pages['admin-items'] = async () => {
    const el = app();
    if (!guardEditor(el)) return;
    const [items, prices] = await Promise.all([API.select('offering_items', { order: 'group_name' }), API.select('price_reference', {})]);
    const P = (id, r) => prices.find((p) => p.item_id === id && p.region === r) || {};
    const stale = (p) => p.updated_at && daysBetween(new Date(p.updated_at), today()) > 60;
    el.innerHTML = `<div class="section-head"><h1 style="margin:0">Lễ vật & bảng giá</h1><div class="head-btns"><button class="btn quiet small" data-csv>Xuất CSV</button><label class="btn quiet small" style="cursor:pointer">Nhập CSV<input type="file" accept=".csv" data-import hidden></label><button class="btn small" data-new>+ Lễ vật</button></div></div>
      <p class="hint">Mỗi ô: tiết kiệm / phổ biến / chu đáo (đồng). Ô viền đỏ là giá cũ hơn 60 ngày. Sửa xong ô nào lưu ngay ô đó.</p>
      <div class="table-scroll"><table class="data price-table"><thead><tr><th>Lễ vật</th>${Object.values(REGION).map((r) => `<th>${r}</th>`).join('')}</tr></thead><tbody>${items.map((i) => `<tr><td><strong>${esc(i.name)}</strong><div class="small muted">${esc(i.group_name)}, ${esc(i.unit)}</div></td>${Object.keys(REGION).map((r) => { const p = P(i.id, r); return `<td style="${stale(p) ? 'box-shadow:inset 0 0 0 2px var(--bad)' : ''}">${['price_low', 'price_mid', 'price_high'].map((k) => `<input type="number" step="1000" value="${p[k] ?? ''}" data-pid="${p.id || ''}" data-item="${i.id}" data-region="${r}" data-k="${k}" aria-label="${esc(i.name)} ${REGION[r]} ${k}" style="width:92px;min-height:30px;padding:4px 6px;margin:1px 0">`).join('<br>')}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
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

  // ================= Trợ lý hỏi đáp lên kế hoạch =================
  // Chỉ dành cho người đã đăng nhập. Lịch sử trò chuyện lưu trên trình duyệt theo từng tài khoản.
  /** Định dạng câu trả lời: chỉ hỗ trợ ### tiêu đề, gạch đầu dòng, danh sách số và **đậm** (đã thoát HTML trước) */
  function chatMd(text) {
    const inline = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
    const out = [];
    let list = null;
    const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
    for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
      const line = raw.trim();
      let m;
      if (!line) { close(); continue; }
      if ((m = line.match(/^#{1,6}\s+(.*)$/))) { close(); out.push(`<h4>${inline(m[1].replace(/\*\*/g, ''))}</h4>`); continue; }
      if ((m = line.match(/^[-*•]\s+(.*)$/))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
      if ((m = line.match(/^\d+[.)]\s+(.*)$/))) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
      close();
      out.push(`<p>${inline(line)}</p>`);
    }
    close();
    return out.join('');
  }

  Pages.ask = async () => {
    const el = app();
    if (!Auth.user) { location.replace('/dang-nhap?next=' + encodeURIComponent('/hoi-dap')); return; }
    const KEY = 'nlv-chat-' + Auth.user.id;
    const SAMPLES = [
      'Tôi sắp làm giỗ ông nội, ở miền Nam, khoảng 5 người, ngân sách 700.000 đồng và muốn chuẩn bị mâm cúng đơn giản.',
      'Cúng Rằm tháng này ở Hà Nội cho 4 người, khoảng 500 nghìn thì chuẩn bị gì?',
      'Nhà mình sắp về nhà mới ở Đà Nẵng, 10 người, ngân sách 2 triệu.',
      'Cúng đầy tháng cho bé cần những gì, ngân sách 1,5 triệu?',
    ];
    let msgs = [];
    try { msgs = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { msgs = []; }
    let busy = false;
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(msgs.slice(-40))); } catch (e) { /* bộ nhớ đầy */ } };
    const planKey = (p) => (p ? [p.ritual.slug, p.region, p.diet, p.level, p.people, p.budget, p.total].join('|') : '');
    const name = (Auth.user.display_name || '').trim().split(/\s+/).pop() || 'bạn';

    const planCard = (p, i) => {
      const over = p.status === 'duoi-muc-toi-thieu';
      const pct = p.budget ? Math.min(100, Math.round((p.total / p.budget) * 100)) : 0;
      const groups = {};
      p.items.forEach((it) => (groups[it.group_name] = groups[it.group_name] || []).push(it));
      return `<div class="chat-plan">
        <div class="cp-head"><div><span class="cp-label">Kế hoạch tạm tính</span><h3>${esc(p.ritual.name)}</h3><p class="small">${esc(p.region_name)} · ${p.diet === 'chay' ? 'Cúng chay' : 'Cúng mặn'} · ${p.people} người (${p.trays} mâm) · mức ${p.level === 'don-gian' ? 'đơn giản' : 'đầy đủ'}</p></div>
          <div class="cp-total"><strong>${vnd(p.total)}</strong><span>${p.budget ? `/ ngân sách ${vnd(p.budget)}` : 'chưa đặt ngân sách'}</span></div></div>
        ${p.budget ? `<div class="cp-bar${over ? ' over' : ''}" role="img" aria-label="Đã dùng ${pct}% ngân sách"><span style="width:${over ? 100 : pct}%"></span></div><p class="small cp-note">${over ? `Các món bắt buộc cần tối thiểu ${vnd(p.min_cost)}, đang thiếu ${vnd(p.shortfall)}.` : `Còn dư ${vnd(p.budget - p.total)}.`}</p>` : ''}
        <details class="cp-items"><summary>Xem ${p.items.length} món lễ vật</summary>
          ${Object.entries(groups).map(([g, list]) => `<div class="cp-group"><span>${esc(g)}</span><ul>${list.map((it) => `<li><span>${esc(it.name)} <em>${it.qty} ${esc(it.unit)}</em></span><b>${vnd(it.total)}</b></li>`).join('')}</ul></div>`).join('')}
        </details>
        ${p.products.length ? `<div class="cp-products"><span class="small">Đặt sẵn trên Marketplace</span>${p.products.map((x) => `<a href="/san-pham/${esc(x.slug)}">${x.image ? `<img src="${esc(x.image)}" alt="" loading="lazy">` : ''}<span>${esc(x.name)}<b>từ ${vnd(x.price)}</b></span></a>`).join('')}</div>` : ''}
        <div class="cp-actions"><button class="btn small" type="button" data-save-plan="${i}">Lưu thành kế hoạch</button><a class="btn small quiet" href="${esc(p.detail_url)}">Xem hướng dẫn chi tiết</a>${p.prayer ? `<a class="btn small quiet" href="/van-khan/${esc(p.prayer.slug)}">${esc(p.prayer.title)}</a>` : ''}</div>
      </div>`;
    };
    const bubble = (m, i) => {
      if (m.role === 'user') return `<div class="chat-msg me"><div class="bubble">${esc(m.content).replace(/\n/g, '<br>')}</div></div>`;
      const prev = msgs.slice(0, i).reverse().find((x) => x.role === 'assistant' && x.plan);
      const showPlan = m.plan && planKey(m.plan) !== planKey(prev && prev.plan);
      return `<div class="chat-msg bot"><span class="chat-ava" aria-hidden="true">NL</span><div class="bot-body"><div class="bubble${m.error ? ' err' : ''}">${chatMd(m.content)}</div>${showPlan ? planCard(m.plan, i) : ''}</div></div>`;
    };

    el.innerHTML = `<div class="wrap chat-page">
      <section class="chat-box" aria-label="Trò chuyện với trợ lý">
        <div class="chat-top"><div><strong>Trợ lý Nghi Lễ Việt</strong><span class="small">Gợi ý lễ vật, chi phí và các bước chuẩn bị</span></div><button class="btn small quiet" type="button" data-new>Cuộc trò chuyện mới</button></div>
        <div class="chat-log" aria-live="polite"></div>
        <form class="chat-input" data-ask-form>
          <label class="sr-only" for="ask-q">Câu hỏi của bạn</label>
          <textarea id="ask-q" name="q" rows="1" maxlength="1000" placeholder="Ví dụ: Tôi sắp làm giỗ ông nội ở miền Nam, 5 người, ngân sách 700.000 đồng…"></textarea>
          <button class="btn" type="submit" aria-label="Gửi câu hỏi">Gửi</button>
        </form>
      </section>
      <aside class="chat-side">
        <div class="panel"><h3>Hỏi sao cho rõ</h3><ul class="small"><li>Dịp lễ: giỗ, Rằm, mùng Một, nhập trạch, khai trương, đầy tháng…</li><li>Vùng miền: Bắc, Trung hay Nam</li><li>Số người dự và ngân sách</li><li>Cúng mặn hay chay, đơn giản hay đầy đủ</li></ul><p class="small">Có thể hỏi tiếp để chỉnh, ví dụ "đổi thành 8 người" hoặc "nếu cúng chay thì sao?".</p></div>
        <div class="panel tint"><h3>Lưu lại để dùng</h3><p class="small">Bấm <strong>Lưu thành kế hoạch</strong> dưới mỗi gợi ý để có checklist mua sắm, chia sẻ cho người nhà và theo dõi trong <a href="/ke-hoach">Kế hoạch của tôi</a>.</p></div>
      </aside>
    </div>`;
    const log = $('.chat-log', el), form = $('[data-ask-form]', el), ta = $('#ask-q', el), sendBtn = $('button[type=submit]', form);

    function render() {
      if (!msgs.length) {
        log.innerHTML = `<div class="chat-welcome"><span class="chat-ava big" aria-hidden="true">NL</span><h2>Chào ${esc(name)}, bạn sắp chuẩn bị dịp lễ nào?</h2><p>Kể cho mình dịp lễ, vùng miền, số người và ngân sách. Mình sẽ lên danh sách lễ vật, chi phí và các bước chuẩn bị.</p>
          <div class="chat-samples">${SAMPLES.map((q) => `<button type="button" data-sample>${esc(q)}</button>`).join('')}</div></div>`;
      } else {
        log.innerHTML = msgs.map(bubble).join('') + (busy ? '<div class="chat-msg bot"><span class="chat-ava" aria-hidden="true">NL</span><div class="bubble typing" aria-label="Trợ lý đang soạn trả lời"><i></i><i></i><i></i></div></div>' : '');
      }
      // Câu trả lời mới: cuộn tới đầu câu trả lời (đọc từ trên xuống), còn lại cuộn xuống cuối
      const last = log.lastElementChild;
      if (!busy && last && last.classList.contains('bot') && msgs.length) log.scrollTop = Math.max(0, last.offsetTop - 12 - (last.previousElementSibling ? last.previousElementSibling.offsetHeight + 16 : 0));
      else log.scrollTop = log.scrollHeight;
    }
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; };

    async function ask(q) {
      q = q.trim();
      if (!q || busy) return;
      msgs.push({ role: 'user', content: q });
      busy = true; sendBtn.disabled = true; ta.value = ''; grow();
      render();
      try {
        const token = await window.App.accessToken();
        const history = msgs.filter((m) => !m.error).slice(-12).map((m) => ({ role: m.role, content: m.content }));
        const r = await post('/api/chat', { token, messages: history });
        msgs.push({ role: 'assistant', content: r.reply, plan: r.plan || null, model: r.model });
      } catch (e) {
        msgs.push({ role: 'assistant', content: e.message || 'Trợ lý đang bận, bạn thử lại sau ít phút nhé.', error: true });
      }
      busy = false; sendBtn.disabled = false;
      save(); render(); ta.focus({ preventScroll: true });
    }

    form.addEventListener('submit', (e) => { e.preventDefault(); ask(ta.value); });
    ta.addEventListener('input', grow);
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(ta.value); } });
    el.addEventListener('click', async (e) => {
      const s = e.target.closest('[data-sample]');
      if (s) return ask(s.textContent);
      if (e.target.closest('[data-new]')) {
        if (msgs.length && !(await dialog('Bắt đầu cuộc trò chuyện mới?', '<p>Cuộc trò chuyện hiện tại sẽ bị xóa khỏi trình duyệt. Các kế hoạch bạn đã lưu vẫn còn.</p>', [{ label: 'Hủy', value: null }, { label: 'Bắt đầu mới', value: 'ok', primary: true }])).value) return;
        msgs = []; save(); render(); ta.focus({ preventScroll: true });
        return;
      }
      const b = e.target.closest('[data-save-plan]');
      if (b) {
        const p = msgs[Number(b.dataset.savePlan)]?.plan;
        if (!p) return;
        b.disabled = true; b.textContent = 'Đang lưu…';
        try {
          const plan = await createPlanFrom({ title: `${p.ritual.name} – ${p.people} người`, ritual_id: p.ritual.id, variant_id: p.variant_id, region: p.region, diet: p.diet, level: p.level, people: p.people, budget: p.budget, notes: 'Tạo từ Trợ lý hỏi đáp', items: p.items });
          toast('Đã lưu vào Kế hoạch của tôi');
          b.outerHTML = `<a class="btn small" href="/ke-hoach/${esc(plan.id)}">Mở kế hoạch đã lưu</a>`;
        } catch (er) { b.disabled = false; b.textContent = 'Lưu thành kế hoạch'; toast(er.message || 'Chưa lưu được, thử lại nhé'); }
      }
    });
    render();
    const pre = qs('q');
    if (pre) { history.replaceState(null, '', '/hoi-dap'); ask(pre); } else if (matchMedia('(min-width: 861px)').matches) ta.focus({ preventScroll: true });
  };

  window.Pages = Pages;
})();
