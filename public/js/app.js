/*
 * Lõi phía trình duyệt: cấu hình, gọi dữ liệu (Supabase hoặc demo), đăng nhập, hộp thoại, thông báo.
 * Trang cụ thể nằm trong pages.js.
 */
(function () {
  const CFG = window.APP_CONFIG || { demo: true };
  const sb = !CFG.demo && window.supabase ? window.supabase.createClient(CFG.supabaseUrl, CFG.anonKey) : null;

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const vnd = (n) => (n == null || n === '' ? '' : new Intl.NumberFormat('vi-VN').format(Math.round(Number(n))) + 'đ');
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dateVN = (d) => (d ? (typeof d === 'string' ? new Date(d.length === 10 ? d + 'T00:00:00' : d) : d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
  const WEEKDAY = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const LUNAR_MONTH = ['Giêng', 'Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười', 'Mười một', 'Chạp'];
  const REGION = { bac: 'Miền Bắc', trung: 'Miền Trung', nam: 'Miền Nam' };
  const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  const daysBetween = (a, b) => Math.round((b - a) / 86400000);
  const pageData = () => { const el = $('#page-data'); return el ? JSON.parse(el.textContent) : {}; };

  async function post(url, body) {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'Có lỗi xảy ra, vui lòng thử lại.');
    return data;
  }

  // ---------- Lớp dữ liệu: cùng một giao diện cho Supabase và demo ----------
  function applyQ(b, q = {}) {
    for (const [k, v] of Object.entries(q.eq || {})) b = b.eq(k, v);
    for (const [k, v] of Object.entries(q.neq || {})) b = b.neq(k, v);
    for (const [k, v] of Object.entries(q.in || {})) b = b.in(k, v);
    for (const [k, v] of Object.entries(q.gte || {})) b = b.gte(k, v);
    for (const [k, v] of Object.entries(q.ilike || {})) b = b.ilike(k, `%${v}%`);
    return b;
  }
  const unwrap = ({ data, error }) => {
    if (error) throw new Error(error.message);
    return data;
  };
  const API = {
    async select(table, q = {}) {
      if (!sb) return post('/api/demo', { op: 'select', table, q });
      let b = applyQ(sb.from(table).select(q.select || '*'), q);
      if (q.order) b = b.order(q.order.replace(/^-/, ''), { ascending: !q.order.startsWith('-') });
      if (q.limit) b = b.limit(q.limit);
      return unwrap(await b);
    },
    async one(table, q = {}) {
      return (await API.select(table, { ...q, limit: 1 }))[0] || null;
    },
    async insert(table, row) {
      if (!sb) return post('/api/demo', { op: 'insert', table, row });
      return unwrap(await sb.from(table).insert(row).select());
    },
    async update(table, q, patch) {
      if (!sb) return post('/api/demo', { op: 'update', table, q, patch });
      return unwrap(await applyQ(sb.from(table).update(patch), q).select());
    },
    async remove(table, q) {
      if (!sb) return post('/api/demo', { op: 'delete', table, q });
      return unwrap(await applyQ(sb.from(table).delete(), q));
    },
    async rpc(name, args = {}) {
      if (!sb) return post('/api/demo', { op: 'rpc', name, args });
      return unwrap(await sb.rpc(name, args));
    },
  };

  // ---------- Đăng nhập ----------
  const Auth = {
    user: null,
    async init() {
      if (!sb) {
        if (localStorage.getItem('demoOut')) return null;
        this.user = await post('/api/demo', { op: 'me' }).catch(() => null);
        return this.user;
      }
      const { data } = await sb.auth.getSession();
      const s = data.session;
      if (s) {
        const prof = await API.one('profiles', { eq: { id: s.user.id } }).catch(() => null);
        this.user = { id: s.user.id, email: s.user.email, role: 'user', ...(prof || {}) };
      }
      sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') location.href = '/'; });
      return this.user;
    },
    async signInEmail(email, next) {
      if (!sb) throw new Error('Chế độ demo không gửi email.');
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + (next || '/so-tay') } });
      if (error) throw new Error(error.message);
    },
    async signInPassword(email, password) {
      if (!sb) throw new Error('Chế độ demo không dùng mật khẩu.');
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(/invalid login/i.test(error.message) ? 'Email hoặc mật khẩu chưa đúng.' : error.message);
    },
    async signInGoogle(next) {
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + (next || '/so-tay') } });
      if (error) throw new Error(error.message);
    },
    async signOut() {
      if (!sb) { localStorage.setItem('demoOut', '1'); location.href = '/'; return; }
      await sb.auth.signOut();
      location.href = '/';
    },
    isEditor() { return this.user && ['editor', 'admin'].includes(this.user.role); },
    isAdmin() { return this.user && this.user.role === 'admin'; },
  };

  // ---------- Giao diện chung ----------
  function toast(msg, ms = 2800) {
    $$('.toast').forEach((t) => t.remove());
    const t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms);
  }

  /** Hộp thoại. buttons: [{label, value, primary, danger}] – trả về {value, form} */
  function dialog(title, bodyHtml, buttons = [{ label: 'Đóng', value: null }]) {
    return new Promise((resolve) => {
      const d = document.createElement('dialog');
      d.innerHTML = `<form method="dialog"><div class="dlg-head"><h3>${esc(title)}</h3><button class="icon-btn" value="__close" aria-label="Đóng">✕</button></div><div class="dlg-body">${bodyHtml}</div><div class="dlg-foot">${buttons.map((b, i) => `<button class="btn ${b.primary ? '' : b.danger ? 'danger' : 'quiet'}" value="${i}" ${b.primary ? 'data-primary' : ''}>${esc(b.label)}</button>`).join('')}</div></form>`;
      document.body.appendChild(d);
      const form = $('form', d);
      form.addEventListener('submit', (e) => {
        const btn = e.submitter;
        const idx = btn ? btn.value : null;
        if (idx !== '__close' && idx !== null && buttons[idx] && buttons[idx].primary && !form.checkValidity()) { e.preventDefault(); form.reportValidity(); return; }
        d._val = idx === '__close' || idx === null ? null : buttons[idx].value;
      });
      d.addEventListener('close', () => { resolve({ value: d._val ?? null, form }); setTimeout(() => d.remove(), 0); });
      d.showModal();
      const first = $('input,select,textarea', d);
      if (first) first.focus();
    });
  }
  const formData = (form) => Object.fromEntries(new FormData(form).entries());

  function loginPrompt(el, why) {
    el.innerHTML = `<div class="empty" style="margin:24px 0"><h3>Đăng nhập để tiếp tục</h3><p>${esc(why || 'Trang này chứa dữ liệu riêng của gia đình bạn.')}</p><a class="btn" href="/dang-nhap?next=${encodeURIComponent(location.pathname + location.search)}">Đăng nhập</a></div>`;
  }
  function errorBox(el, e) {
    el.innerHTML = `<div class="empty"><h3>Không tải được dữ liệu</h3><p>${esc(e.message || e)}</p><button class="btn quiet" onclick="location.reload()">Thử lại</button></div>`;
  }

  // ---------- Ngày âm / sự kiện ----------
  /** Ngày dương kế tiếp của một sự kiện người dùng */
  function nextOfEvent(ev, from = today()) {
    const start = () => {
      if (!ev.year) return null;
      if (ev.date_type === 'solar') return new Date(ev.year, ev.month - 1, ev.day);
      const s = Lunar.lunarToSolar(ev.day, ev.month, ev.year, ev.is_leap);
      return s ? new Date(s.year, s.month - 1, s.day) : null;
    };
    if (ev.recurrence === 'once') { const d = start(); return d ? { date: d } : null; }
    if (ev.recurrence === 'weekly') {
      const s0 = start() || from;
      const base = s0 > from ? s0 : from;
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + ((s0.getDay() - base.getDay() + 7) % 7));
      return { date: d };
    }
    if (ev.recurrence === 'monthly') {
      for (let i = 0; i < 62; i++) {
        const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
        if (ev.date_type === 'solar') {
          const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
          if (d.getDate() === Math.min(ev.day, last)) return { date: d };
        } else {
          const l = Lunar.solarToLunar(d.getDate(), d.getMonth() + 1, d.getFullYear());
          const len = Lunar.lunarMonthLength(l.month, l.year, l.leap);
          if (l.day === Math.min(ev.day, len)) return { date: d };
        }
      }
      return null;
    }
    if (ev.date_type === 'solar') {
      let d = new Date(from.getFullYear(), ev.month - 1, ev.day);
      if (d < from) d = new Date(from.getFullYear() + 1, ev.month - 1, ev.day);
      return { date: d };
    }
    return Lunar.nextOccurrence(ev.day, ev.month, { from });
  }
  const RECURRENCE_TEXT = { once: 'Không lặp lại', weekly: 'Hằng tuần', monthly: 'Hằng tháng', yearly: 'Hằng năm' };
  const REMIND_OPTIONS = [0, 1, 3, 5, 7, 14];
  const remindLabel = (n) => (n === 0 ? 'Đúng ngày' : `${n} ngày`);

  /* Ngày nghỉ lễ do Nhà nước quy định (Điều 112 Bộ luật Lao động 2019; 24/11 theo Nghị quyết 28/2026/QH16).
     Ngày nghỉ Tết và ngày liền kề Quốc khánh cụ thể do Bộ Nội vụ công bố hằng năm – ở đây đánh dấu theo cách phổ biến. */
  function stateHolidays(d, l) {
    l = l || Lunar.solarToLunar(d.getDate(), d.getMonth() + 1, d.getFullYear());
    const dd = d.getDate(), mm = d.getMonth() + 1, yy = d.getFullYear(), out = [];
    if (dd === 1 && mm === 1) out.push('Tết Dương lịch');
    if (!l.leap && l.month === 1 && l.day <= 4) out.push(l.day === 1 ? 'Tết Nguyên đán' : `Nghỉ Tết (mùng ${l.day})`);
    if (!l.leap && l.month === 12 && l.day === Lunar.lunarMonthLength(12, l.year)) out.push('Nghỉ Tết (cuối năm)');
    if (!l.leap && l.month === 3 && l.day === 10) out.push('Giỗ Tổ Hùng Vương');
    if (dd === 30 && mm === 4) out.push('Ngày Thống nhất 30/4');
    if (dd === 1 && mm === 5) out.push('Quốc tế Lao động');
    if (dd === 2 && mm === 9) out.push('Quốc khánh');
    if (dd === 24 && mm === 11 && yy >= 2026) out.push('Ngày Văn hóa Việt Nam');
    return out;
  }
  /** Lễ theo phong tục (lặp hằng năm theo âm lịch) rơi vào ngày d */
  function customaryOn(d, rituals, l) {
    l = l || Lunar.solarToLunar(d.getDate(), d.getMonth() + 1, d.getFullYear());
    return rituals.filter((r) => r.recurrence === 'yearly' && r.month === l.month && !l.leap && (r.day === l.day || (r.day === 30 && l.day === 29 && Lunar.lunarMonthLength(l.month, l.year) === 29)));
  }

  function lunarText(d) {
    const l = Lunar.solarToLunar(d.getDate(), d.getMonth() + 1, d.getFullYear());
    return `${l.day}/${l.month}${l.leap ? ' nhuận' : ''} âm lịch`;
  }

  /** Hộp thoại tạo/sửa sự kiện (dùng ở lịch, trang nghi lễ, kết quả tìm kiếm) */
  async function eventDialog(ev = {}, rituals = []) {
    if (!Auth.user) { location.href = '/dang-nhap?next=' + encodeURIComponent(location.pathname + location.search); return null; }
    if (!rituals.length) rituals = await API.select('rituals', { order: 'id' }).catch(() => []);
    const lunarDays = Array.from({ length: 30 }, (_, i) => i + 1);
    const body = `
      <div class="field"><label for="ev-title">Tên sự kiện</label><input id="ev-title" name="title" required value="${esc(ev.title || '')}" placeholder="Ví dụ: Giỗ ông nội"></div>
      <div class="field"><label for="ev-ritual">Loại nghi lễ</label><select id="ev-ritual" name="ritual_id"><option value="">Không gắn</option>${rituals.map((r) => `<option value="${r.id}"${String(ev.ritual_id) === String(r.id) ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}</select></div>
      <div class="chips" role="radiogroup" style="margin-bottom:12px"><label class="chip"><input type="radio" name="date_type" value="lunar"${ev.date_type !== 'solar' ? ' checked' : ''}> Âm lịch</label><label class="chip"><input type="radio" name="date_type" value="solar"${ev.date_type === 'solar' ? ' checked' : ''}> Dương lịch</label></div>
      <div class="row">
        <div class="field"><label for="ev-day">Ngày</label><select id="ev-day" name="day">${Array.from({ length: 31 }, (_, i) => `<option${Number(ev.day) === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></div>
        <div class="field"><label for="ev-month">Tháng</label><select id="ev-month" name="month">${Array.from({ length: 12 }, (_, i) => `<option${Number(ev.month) === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></div>
        <div class="field"><label for="ev-rec">Lặp lại</label><select id="ev-rec" name="recurrence">${['yearly', 'monthly', 'weekly', 'once'].map((k) => `<option value="${k}"${(ev.recurrence || 'yearly') === k ? ' selected' : ''}>${RECURRENCE_TEXT[k]}</option>`).join('')}</select></div>
        <div class="field" data-year-field hidden><label for="ev-year">Năm</label><input id="ev-year" name="year" type="number" value="${ev.year || new Date().getFullYear()}"></div>
      </div>
      <label class="check"><input type="checkbox" name="is_leap"${ev.is_leap ? ' checked' : ''}> Người mất vào tháng nhuận</label>
      <fieldset class="field remind-set" style="margin-top:12px"><legend>Thông báo nhắc trước</legend><div class="chips">${REMIND_OPTIONS.map((n) => `<label class="chip"><input type="checkbox" name="remind_${n}"${(ev.remind_days || [3, 1]).includes(n) ? ' checked' : ''}> ${remindLabel(n)}</label>`).join('')}</div><p class="hint">Nhắc hiện ở biểu tượng chuông trên đầu trang. Chọn được nhiều mốc.</p></fieldset>
      <label class="check"><input type="checkbox" name="remind_tien_thuong"${ev.remind_tien_thuong ? ' checked' : ''}> Nhắc cả lễ tiên thường (hôm trước)</label>
      <div class="field" style="margin-top:12px"><label for="ev-note">Ghi chú</label><textarea id="ev-note" name="note" rows="2">${esc(ev.note || '')}</textarea></div>
      <p class="note" data-ev-preview></p>`;
    const p = dialog(ev.id ? 'Sửa sự kiện' : 'Thêm sự kiện', body, [{ label: 'Hủy', value: null }, ...(ev.id ? [{ label: 'Xóa', value: 'delete', danger: true }] : []), { label: 'Lưu sự kiện', value: 'save', primary: true }]);
    const dlg = $$('dialog').pop();
    const preview = () => {
      const f = formData($('form', dlg));
      $('[data-year-field]', dlg).hidden = !['once', 'weekly'].includes(f.recurrence);
      $('[data-year-field] label', dlg).textContent = f.recurrence === 'weekly' ? 'Năm bắt đầu' : 'Năm';
      $('#ev-month', dlg).closest('.field').hidden = f.recurrence === 'monthly';
      $('[name=is_leap]', dlg).closest('label').hidden = !(f.recurrence === 'yearly' && f.date_type === 'lunar');
      const e2 = { date_type: f.date_type, day: Number(f.day), month: Number(f.month), recurrence: f.recurrence, year: Number(f.year), is_leap: !!f.is_leap };
      const n = nextOfEvent(e2);
      let msg = n ? `Lần tới: <strong>${WEEKDAY[n.date.getDay()]}, ${dateVN(n.date)}</strong>${e2.date_type === 'lunar' ? '' : ` (${lunarText(n.date)})`}.` : 'Ngày này không tồn tại trong năm đã chọn.';
      if (n && e2.recurrence === 'weekly') msg += ` Lặp lại mỗi ${WEEKDAY[n.date.getDay()]}.`;
      if (n && e2.recurrence === 'monthly') msg += ` Lặp lại ngày ${e2.day} ${e2.date_type === 'lunar' ? 'âm lịch' : ''} mỗi tháng (tháng thiếu ngày sẽ lùi về ngày cuối tháng).`;
      if (n && n.adjusted === 'thang-thieu') msg += ' Tháng âm năm đó chỉ có 29 ngày nên chuyển về ngày 29 (bạn có thể đổi trong lịch).';
      if (n && n.adjusted === 'co-thang-nhuan') msg += ' Năm đó có tháng nhuận trùng tháng này; mặc định làm vào tháng thường.';
      if (e2.is_leap) msg += ' Người mất tháng nhuận: các năm không có tháng nhuận sẽ làm vào tháng thường cùng số.';
      $('[data-ev-preview]', dlg).innerHTML = msg;
    };
    $('form', dlg).addEventListener('change', preview);
    preview();
    const { value, form } = await p;
    if (!value) return null;
    if (value === 'delete') { await API.remove('events', { eq: { id: ev.id } }); toast('Đã xóa sự kiện'); return { deleted: true }; }
    const f = formData(form);
    const row = { title: f.title.trim(), ritual_id: f.ritual_id ? Number(f.ritual_id) : null, date_type: f.date_type, day: Number(f.day), month: Number(f.month), recurrence: f.recurrence, year: ['once', 'weekly'].includes(f.recurrence) ? Number(f.year) : null, is_leap: !!f.is_leap, remind_days: REMIND_OPTIONS.filter((n) => f['remind_' + n]), remind_tien_thuong: !!f.remind_tien_thuong, note: f.note || null };
    const saved = ev.id ? await API.update('events', { eq: { id: ev.id } }, row) : await API.insert('events', row);
    toast(ev.id ? 'Đã lưu thay đổi' : 'Đã thêm vào lịch');
    return saved[0];
  }

  /** Tạo kế hoạch từ dữ liệu gợi ý (trang tìm kiếm hoặc kế hoạch tạm của khách) */
  async function createPlanFrom(p) {
    const ev = p.event_date ? new Date(p.event_date) : null;
    const [plan] = await API.insert('plans', { title: p.title, ritual_id: p.ritual_id, variant_id: p.variant_id, region: p.region, diet: p.diet, level: p.level, people: p.people, budget: p.budget, event_date: ev ? isoDate(ev) : null, status: 'active' });
    const rows = p.items.map((i, k) => ({ plan_id: plan.id, item_id: i.item_id, name: i.name, group_name: i.group_name, qty: i.qty, unit: i.unit, unit_price: i.unit_price, necessity: i.necessity, status: i.owned ? 'da-co' : 'can-mua', sort: k }));
    if (rows.length) await API.insert('plan_items', rows);
    return plan;
  }

  // ---------- Hành vi chung trên mọi trang ----------
  function initCommon() {
    // Câu mẫu ở trang chủ
    $$('[data-example]').forEach((b) => b.addEventListener('click', () => { const t = $('#q'); t.value = b.textContent; t.focus(); }));
    // Ghi lượt liên hệ cửa hàng
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-lead]');
      if (a) navigator.sendBeacon ? navigator.sendBeacon('/api/lead', new Blob([JSON.stringify({ supplier_id: a.dataset.lead, channel: a.dataset.channel })], { type: 'application/json' })) : post('/api/lead', { supplier_id: a.dataset.lead, channel: a.dataset.channel });
    });
    // Báo thông tin chưa đúng
    $$('[data-report]').forEach((b) => b.addEventListener('click', async () => {
      const { value, form } = await dialog('Báo thông tin chưa đúng', `<div class="field"><label for="rp-reason">Vấn đề</label><select id="rp-reason" name="reason"><option>Thông tin chưa đúng</option><option>Thiếu khác biệt vùng miền / nếp nhà</option><option>Giá không còn đúng</option><option>Cửa hàng không còn hoạt động</option><option>Khác</option></select></div><div class="field"><label for="rp-detail">Chi tiết</label><textarea id="rp-detail" name="detail" rows="3" placeholder="Nhà bạn làm khác thế nào?"></textarea></div>`, [{ label: 'Hủy', value: null }, { label: 'Gửi báo cáo', value: 'send', primary: true }]);
      if (!value) return;
      await post('/api/report', { type: b.dataset.report, id: b.dataset.reportId, ...formData(form) });
      toast('Đã gửi. Biên tập viên sẽ xem lại.');
    }));
    // Thêm vào lịch
    $$('[data-add-event]').forEach((b) => b.addEventListener('click', async () => {
      const ev = await eventDialog({ title: b.dataset.title, ritual_id: b.dataset.ritual, day: b.dataset.lday || new Date().getDate(), month: b.dataset.lmonth || new Date().getMonth() + 1, date_type: b.dataset.lday ? 'lunar' : 'solar', recurrence: b.dataset.lday ? 'yearly' : 'once' });
      if (ev) setTimeout(() => (location.href = '/lich'), 600);
    }));
    // Lưu yêu thích
    $$('[data-fav]').forEach((b) => b.addEventListener('click', async () => {
      if (!Auth.user) return (location.href = '/dang-nhap?next=' + encodeURIComponent(location.pathname));
      const ex = await API.one('favorites', { eq: { user_id: Auth.user.id, kind: b.dataset.fav, ref_id: b.dataset.favId } });
      if (ex) { await API.remove('favorites', { eq: { id: ex.id } }); toast('Đã bỏ khỏi yêu thích'); } else { await API.insert('favorites', { kind: b.dataset.fav, ref_id: String(b.dataset.favId) }); toast('Đã lưu vào yêu thích'); }
    }));
  }


  // ---------- Thông báo (chuông) ----------
  const NOTICE_DAYS = 5; // lễ phong tục & ngày nghỉ: báo trước 5 ngày
  async function collectNotices() {
    const rituals = (await API.select('rituals', { order: 'id' }).catch(() => [])).filter((r) => r.lunar_day && r.status === 'published').map((r) => ({ ...r, day: r.lunar_day, month: r.lunar_month }));
    const events = Auth.user ? await API.select('events', { eq: { user_id: Auth.user.id } }).catch(() => []) : [];
    const t0 = today(), soon = [], later = [];
    for (let i = 0; i <= 45; i++) {
      const d = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + i);
      const l = Lunar.solarToLunar(d.getDate(), d.getMonth() + 1, d.getFullYear());
      const items = [
        ...stateHolidays(d, l).filter((n) => !n.startsWith('Nghỉ Tết')).map((name) => ({ kind: 'gov', name, href: '/lich', window: NOTICE_DAYS })),
        ...customaryOn(d, rituals, l).map((r) => ({ kind: 'sys', name: r.name, href: `/tim-kiem?loai=${r.slug}`, window: NOTICE_DAYS })),
        ...((l.day === 1 || l.day === 15) && i <= 2 ? [{ kind: 'sys', name: l.day === 1 ? 'Mùng Một' : 'Rằm', href: '/tim-kiem?loai=mung-mot-ram', window: 2 }] : []),
        ...events.filter((e) => { const n = nextOfEvent(e, d); return n && n.date.getTime() === d.getTime(); }).map((e) => ({ kind: 'fam', name: e.title, href: '/lich', window: Math.max(0, ...(e.remind_days?.length ? e.remind_days : [-1])), remind: e.remind_days || [] })),
      ];
      items.forEach((it) => {
        const n = { ...it, d, days: i, key: `${isoDate(d)}|${it.name}` };
        if (i <= it.window) soon.push(n); else if (later.length < 3) later.push(n);
      });
    }
    return { soon, later };
  }
  const whenText = (n) => (n === 0 ? 'Hôm nay' : n === 1 ? 'Ngày mai' : `Còn ${n} ngày`);
  async function initNotifications() {
    const box = $('[data-notif]');
    if (!box) return;
    const btn = $('button', box), panel = $('.notif-panel', box);
    let seen = []; try { seen = JSON.parse(localStorage.getItem('nlv-seen') || '[]'); } catch (e) {}
    const { soon, later } = await collectNotices();
    const unseen = soon.filter((n) => !seen.includes(n.key)).length;
    if (unseen) btn.insertAdjacentHTML('beforeend', `<span class="badge">${unseen}</span>`);
    btn.setAttribute('aria-label', unseen ? `Thông báo, ${unseen} mới` : 'Thông báo');
    const row = (n, isNew) => `<a class="notif-item ${n.kind}${isNew ? ' new' : ''}" href="${n.href}"><span class="notif-date"><strong>${n.d.getDate()}</strong>th ${n.d.getMonth() + 1}</span><span class="notif-body"><strong>${esc(n.name)}</strong><span>${WEEKDAY[n.d.getDay()]}, ${lunarText(n.d)}</span><span class="notif-kind">${n.kind === 'gov' ? 'Ngày nghỉ lễ' : n.kind === 'fam' ? 'Sự kiện gia đình' : 'Lễ theo phong tục'}</span></span><span class="notif-when">${whenText(n.days)}</span></a>`;
    panel.innerHTML = `<div class="notif-head"><strong>Thông báo</strong><a href="/lich" class="small">Mở lịch</a></div>
      ${soon.length ? `<div class="notif-list">${soon.map((n) => row(n, !seen.includes(n.key))).join('')}</div>` : `<p class="notif-empty">Không có lễ hay ngày nghỉ nào trong ${NOTICE_DAYS} ngày tới.</p>`}
      ${later.length ? `<div class="notif-sub">Sắp tới</div><div class="notif-list muted-list">${later.map((n) => row(n, false)).join('')}</div>` : ''}
      <p class="notif-foot">Lễ và ngày nghỉ được nhắc trước ${NOTICE_DAYS} ngày. Sự kiện gia đình nhắc theo mốc bạn chọn khi thêm vào lịch.${Auth.user ? '' : ' <a href="/dang-nhap">Đăng nhập</a> để thêm ngày giỗ của gia đình.'}</p>`;
    const close = () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = panel.hidden;
      panel.hidden = !open; btn.setAttribute('aria-expanded', String(open));
      if (open) { $('.badge', btn)?.remove(); try { localStorage.setItem('nlv-seen', JSON.stringify([...new Set([...seen, ...soon.map((n) => n.key)])].slice(-200))); } catch (er) {} }
    });
    document.addEventListener('click', (e) => { if (!panel.hidden && !e.target.closest('[data-notif]')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { close(); btn.focus(); } });
  }

  async function renderAccountSlot() {
    const slot = $('[data-account]');
    if (!slot) return;
    const u = Auth.user;
    if (u) {
      const name = u.display_name || u.email || 'Bạn';
      slot.innerHTML = `<a class="avatar" href="/so-tay" title="${esc(name)}" aria-label="Sổ tay của ${esc(name)}">${esc(name.trim().split(/\s+/).pop()[0] || 'B').toUpperCase()}</a>`;
      // Đếm lời nhắc trong 7 ngày và món còn thiếu của kế hoạch gần nhất
      try {
        const plans = await API.select('plans', { eq: { user_id: u.id, status: 'active' }, order: 'event_date', limit: 1 });
        if (plans[0]) {
          const items = await API.select('plan_items', { eq: { plan_id: plans[0].id, status: 'can-mua' } });
          const nc = $('[data-need-count]');
          nc.href = '/ke-hoach/' + plans[0].id;
          if (items.length) nc.insertAdjacentHTML('beforeend', `<span class="badge">${items.length}</span>`);
        }
      } catch (e) { /* bỏ qua */ }
    }
  }

  window.App = { CFG, sb, API, Auth, $, $$, esc, vnd, pad, isoDate, dateVN, WEEKDAY, LUNAR_MONTH, REGION, today, daysBetween, pageData, post, toast, dialog, formData, loginPrompt, errorBox, nextOfEvent, lunarText, eventDialog, createPlanFrom, stateHolidays, customaryOn, RECURRENCE_TEXT, remindLabel };

  document.addEventListener('DOMContentLoaded', async () => {
    await Auth.init().catch(() => null);
    initCommon();
    renderAccountSlot();
    initNotifications().catch(() => null);
    const page = document.body.dataset.page;
    if (window.Pages && window.Pages[page]) {
      try { await window.Pages[page](); } catch (e) { console.error(e); const el = $('#app'); if (el) errorBox(el, e); }
    }
  });
})();
