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
        // Hồ sơ (tên, vai trò) lưu tạm trong phiên trình duyệt: chuyển trang không phải chờ truy vấn lại,
        // vẫn làm mới ngầm mỗi lần để cập nhật khi admin đổi vai trò.
        const KEY = 'nlv-prof-' + s.user.id;
        let prof = null;
        try { prof = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { prof = null; }
        const fetchProf = API.one('profiles', { eq: { id: s.user.id } }).then((p) => { try { sessionStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* bỏ qua */ } return p; }).catch(() => null);
        if (!prof) prof = await fetchProf;
        this.user = { id: s.user.id, email: s.user.email, role: 'user', ...(prof || {}) };
      }
      sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') location.href = '/'; });
      return this.user;
    },
    async signInEmail(email, next) {
      if (!sb) throw new Error('Chế độ demo không gửi email.');
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + (next || '/cua-toi') } });
      if (error) throw new Error(error.message);
    },
    async signInPassword(email, password) {
      if (!sb) throw new Error('Chế độ demo không dùng mật khẩu.');
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(/invalid login/i.test(error.message) ? 'Email hoặc mật khẩu chưa đúng.' : error.message);
    },
    async signUp({ email, password, full_name, phone }, next) {
      if (!sb) throw new Error('Chế độ demo không tạo tài khoản mới.');
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name, phone, consent: true }, emailRedirectTo: location.origin + (next || '/cua-toi') } });
      if (error) throw new Error(/already registered|already been registered/i.test(error.message) ? 'Email này đã có tài khoản. Hãy đăng nhập.' : /password/i.test(error.message) ? 'Mật khẩu chưa đủ mạnh: ' + error.message : error.message);
      if (data.user && !data.session && data.user.identities && data.user.identities.length === 0) throw new Error('Email này đã có tài khoản. Hãy đăng nhập.');
      return data;
    },
    async signInGoogle(next) {
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + (next || '/cua-toi') } });
      if (error) throw new Error(error.message);
    },
    /** Tài khoản có mật khẩu riêng không (đăng nhập bằng Google thì chưa có) */
    async hasPassword() {
      if (!sb) return true;
      const { data } = await sb.auth.getSession();
      const m = (data.session && data.session.user.app_metadata) || {};
      return [...(m.providers || []), m.provider].includes('email');
    },
    /** Đổi mật khẩu: kiểm tra mật khẩu hiện tại (nếu có) rồi đặt mật khẩu mới */
    async changePassword(current, next) {
      if (!sb) throw new Error('Bản chạy thử dùng tài khoản demo nên không đổi được mật khẩu.');
      const { data } = await sb.auth.getSession();
      if (!data.session) throw new Error('Phiên đăng nhập đã hết, vui lòng đăng nhập lại.');
      const email = data.session.user.email;
      if (await this.hasPassword()) {
        const { error } = await sb.auth.signInWithPassword({ email, password: current });
        if (error) throw new Error(/invalid login/i.test(error.message) ? 'Mật khẩu hiện tại chưa đúng.' : error.message);
      }
      const { error } = await sb.auth.updateUser({ password: next });
      if (error) {
        if (/different|same/i.test(error.message)) throw new Error('Mật khẩu mới phải khác mật khẩu hiện tại.');
        if (/weak|least|characters|short/i.test(error.message)) throw new Error('Mật khẩu mới chưa đủ mạnh: cần ít nhất 6 ký tự.');
        if (/reauthenticat|nonce/i.test(error.message)) throw new Error('Vì lý do an toàn, hãy đăng xuất, đăng nhập lại rồi đổi mật khẩu.');
        throw new Error(error.message);
      }
    },
    /** Email mới đang chờ xác nhận (nếu có) */
    async pendingEmail() {
      if (!sb) return null;
      const { data } = await sb.auth.getUser().catch(() => ({ data: {} }));
      return (data && data.user && data.user.new_email) || null;
    },
    /** Đổi email đăng nhập: hệ thống gửi thư xác nhận, bấm link trong thư thì email mới mới có hiệu lực */
    async changeEmail(email) {
      if (!sb) throw new Error('Bản chạy thử dùng tài khoản demo nên không đổi được email.');
      const { data, error } = await sb.auth.updateUser({ email }, { emailRedirectTo: location.origin + '/tai-khoan?doi-email=1' });
      if (!error) return { changed: !!(data && data.user && data.user.email === email) };
      if (/already|registered|exists/i.test(error.message)) throw new Error('Email này đã được một tài khoản khác sử dụng.');
      if (/rate|limit|seconds|too many/i.test(error.message)) throw new Error('Hệ thống vừa gửi nhiều email, vui lòng thử lại sau ít phút.');
      if (/invalid|format/i.test(error.message)) throw new Error('Email chưa đúng định dạng.');
      if (/reauthenticat|nonce/i.test(error.message)) throw new Error('Vì lý do an toàn, hãy đăng xuất, đăng nhập lại rồi đổi email.');
      throw new Error(error.message);
    },
    /** Cập nhật hồ sơ đang lưu tạm trên trình duyệt (tên hiển thị ở đầu trang đổi ngay) */
    rememberProfile(patch) {
      if (!this.user) return;
      Object.assign(this.user, patch);
      try { sessionStorage.removeItem('nlv-prof-' + this.user.id); } catch (e) { /* bỏ qua */ }
    },
    async signOut() {
      try { Object.keys(sessionStorage).filter((k) => k.startsWith('nlv-prof-')).forEach((k) => sessionStorage.removeItem(k)); } catch (e) { /* bỏ qua */ }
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
      d.innerHTML = `<form method="dialog" novalidate><div class="dlg-head"><h3>${esc(title)}</h3><button class="icon-btn" value="__close" aria-label="Đóng">✕</button></div><div class="dlg-body">${bodyHtml}</div><div class="dlg-foot">${buttons.map((b, i) => `<button class="btn ${b.primary ? '' : b.danger ? 'danger' : 'quiet'}" value="${i}" ${b.primary ? 'data-primary' : ''}>${esc(b.label)}</button>`).join('')}</div></form>`;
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
    const [plan] = await API.insert('plans', { title: p.title, ritual_id: p.ritual_id, variant_id: p.variant_id, region: p.region, diet: p.diet, level: p.level, people: p.people, budget: p.budget, event_date: ev ? isoDate(ev) : null, notes: p.notes || null, status: 'active' });
    const rows = p.items.map((i, k) => ({ plan_id: plan.id, item_id: i.item_id, name: i.name, group_name: i.group_name, qty: i.qty, unit: i.unit, unit_price: i.unit_price, necessity: i.necessity, status: i.owned ? 'da-co' : 'can-mua', sort: k }));
    if (rows.length) await API.insert('plan_items', rows);
    return plan;
  }

  // ---------- Hành vi chung trên mọi trang ----------
  // ---------- Giỏ hàng (lưu trên máy, đặt hàng mới gửi lên hệ thống) ----------
  const CART_KEY = 'nlv-cart';
  const CART_OWNER = 'nlv-cart-owner';
  const cartKey = (x) => `${x.product_id}|${x.option || ''}`;
  const Cart = {
    get() { try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (e) { return []; } },
    save(list) { try { localStorage.setItem(CART_KEY, JSON.stringify(list)); } catch (e) { /* bộ nhớ trình duyệt bị chặn */ } Cart.badge(); },
    // Ghi một dòng giỏ lên tài khoản (khi đã đăng nhập)
    async _db(item, qty) {
      if (!Auth.user) return;
      const where = { eq: { user_id: Auth.user.id, product_id: item.product_id, option: item.option || '' } };
      try {
        if (!qty) { await API.remove('cart_items', where); return; }
        const ex = await API.one('cart_items', where);
        if (ex) await API.update('cart_items', { eq: { id: ex.id } }, { qty });
        else await API.insert('cart_items', { product_id: item.product_id, option: item.option || '', qty });
      } catch (e) { console.warn('[giỏ hàng]', e.message); }
    },
    add(item) {
      const list = Cart.get();
      const ex = list.find((x) => cartKey(x) === cartKey(item));
      if (ex) ex.qty = Math.min(99, ex.qty + item.qty); else list.push(item);
      Cart.save(list);
      return Cart._db(item, (ex || item).qty);
    },
    setQty(i, qty) { const list = Cart.get(); if (!list[i]) return; list[i].qty = Math.max(1, Math.min(99, qty)); Cart.save(list); return Cart._db(list[i], list[i].qty); },
    remove(i) { const list = Cart.get(); const [it] = list.splice(i, 1); Cart.save(list); return it && Cart._db(it, 0); },
    // Bỏ nhiều dòng một lúc (ví dụ các món vừa đặt hàng xong)
    async removeKeys(keys) {
      const set = new Set(keys);
      const list = Cart.get();
      const gone = list.filter((x) => set.has(cartKey(x)));
      Cart.save(list.filter((x) => !set.has(cartKey(x))));
      await Promise.all(gone.map((x) => Cart._db(x, 0)));
    },
    clear() { const list = Cart.get(); Cart.save([]); return Promise.all(list.map((x) => Cart._db(x, 0))); },
    count() { return Cart.get().reduce((s, x) => s + x.qty, 0); },
    key: cartKey,
    badge() {
      const a = $('[data-cart-count]');
      if (!a) return;
      $('.badge', a)?.remove();
      const n = Cart.count();
      if (n) a.insertAdjacentHTML('beforeend', `<span class="badge">${n > 99 ? '99+' : n}</span>`);
      a.setAttribute('aria-label', n ? `Giỏ hàng, ${n} sản phẩm` : 'Giỏ hàng');
    },
    // Đồng bộ với tài khoản: giỏ tạm (chưa đăng nhập) được gộp vào tài khoản, rồi lấy giỏ đầy đủ từ tài khoản về
    async sync() {
      let owner = null;
      try { owner = localStorage.getItem(CART_OWNER); } catch (e) { owner = null; }
      if (!Auth.user) {
        if (owner) { Cart.save([]); try { localStorage.removeItem(CART_OWNER); } catch (e) { /* bỏ qua */ } } // đã đăng xuất: không để lộ giỏ của tài khoản cũ
        return;
      }
      const uid = Auth.user.id;
      try {
        if (owner !== uid) {
          const guest = owner ? [] : Cart.get();
          for (const it of guest) {
            const ex = await API.one('cart_items', { eq: { user_id: uid, product_id: it.product_id, option: it.option || '' } }).catch(() => null);
            if (ex) await API.update('cart_items', { eq: { id: ex.id } }, { qty: Math.min(99, ex.qty + it.qty) });
            else await API.insert('cart_items', { product_id: it.product_id, option: it.option || '', qty: it.qty });
          }
        }
        const rows = await API.select('cart_items', { eq: { user_id: uid }, order: 'created_at' });
        const ids = [...new Set(rows.map((r) => r.product_id))];
        const prods = ids.length ? await API.select('supplier_products', { in: { id: ids } }) : [];
        const supIds = [...new Set(prods.map((p) => p.supplier_id))];
        const sups = supIds.length ? await API.select('suppliers', { in: { id: supIds } }) : [];
        const P = Object.fromEntries(prods.map((p) => [p.id, p]));
        const S = Object.fromEntries(sups.map((x) => [x.id, x]));
        const list = rows.filter((r) => P[r.product_id]).map((r) => {
          const p = P[r.product_id];
          const opt = (p.options || []).find((o) => o.name === r.option);
          return { product_id: p.id, slug: p.slug, name: p.name, option: r.option, price: opt ? opt.price : p.price_low, qty: r.qty, image: (p.images || [])[0] || null, supplier_id: p.supplier_id, supplier_name: S[p.supplier_id]?.name || 'Nhà cung cấp', unit: p.unit, available: p.status === 'approved' && p.in_stock !== false };
        });
        Cart.save(list);
        try { localStorage.setItem(CART_OWNER, uid); } catch (e) { /* bỏ qua */ }
      } catch (e) { console.warn('[giỏ hàng]', e.message); }
    },
  };
  async function accessToken() {
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data.session ? data.session.access_token : null;
  }
  async function toggleFav(kind, ref) {
    if (!Auth.user) { location.href = '/dang-nhap?next=' + encodeURIComponent(location.pathname + location.search); return; }
    const ex = await API.one('favorites', { eq: { user_id: Auth.user.id, kind, ref_id: String(ref) } });
    if (ex) { await API.remove('favorites', { eq: { id: ex.id } }); toast('Đã bỏ khỏi mục đã lưu'); return false; }
    await API.insert('favorites', { kind, ref_id: String(ref) });
    toast('Đã lưu – xem trong Của tôi');
    return true;
  }


  // ---------- Dropdown đẹp: thay phần danh sách mặc định của trình duyệt bằng danh sách theo màu web ----------
  // Ô <select> gốc vẫn nằm trong form (ẩn) nên gửi form, lọc tự động… giữ nguyên.
  let psSeq = 0;
  function prettySelect(sel) {
    if (sel.dataset.pretty === 'on' || sel.multiple) return;
    sel.dataset.pretty = 'on';
    const id = 'ps' + ++psSeq;
    const wrap = document.createElement('div');
    wrap.className = 'pselect';
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.classList.add('pselect-native');
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');
    const lab = sel.id ? document.querySelector(`label[for="${sel.id}"]`) : null;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pselect-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', id);
    if (lab) { lab.id = lab.id || id + '-l'; btn.setAttribute('aria-labelledby', lab.id + ' ' + id + '-v'); lab.addEventListener('click', (e) => { e.preventDefault(); btn.focus(); }); }
    btn.innerHTML = `<span class="pselect-val" id="${id}-v"></span><svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const list = document.createElement('ul');
    list.className = 'pselect-list';
    list.id = id;
    list.setAttribute('role', 'listbox');
    list.tabIndex = -1;
    list.hidden = true;
    wrap.append(btn, list);
    let active = -1;
    const opts = () => [...sel.options];
    const sync = () => {
      const o = sel.options[sel.selectedIndex];
      $('.pselect-val', btn).textContent = o ? o.textContent : '';
      btn.classList.toggle('is-empty', !sel.value);
    };
    const build = () => {
      list.innerHTML = opts().map((o, i) => `<li role="option" id="${id}-${i}" data-i="${i}" aria-selected="${o.selected}"${o.disabled ? ' aria-disabled="true"' : ''}>${esc(o.textContent)}</li>`).join('');
    };
    const setActive = (i) => {
      const items = $$('li', list);
      if (!items.length) return;
      active = Math.max(0, Math.min(items.length - 1, i));
      items.forEach((li, k) => li.classList.toggle('active', k === active));
      list.setAttribute('aria-activedescendant', `${id}-${active}`);
      items[active].scrollIntoView({ block: 'nearest' });
    };
    const open = () => {
      document.querySelectorAll('.pselect.open').forEach((w) => w !== wrap && w._close && w._close());
      build();
      list.hidden = false;
      wrap.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
      // Mở lên trên nếu phía dưới không đủ chỗ
      const r = btn.getBoundingClientRect();
      wrap.classList.toggle('up', window.innerHeight - r.bottom < Math.min(320, list.scrollHeight + 16) && r.top > window.innerHeight - r.bottom);
      setActive(sel.selectedIndex);
      list.focus();
    };
    const close = (focus = true) => {
      if (list.hidden) return;
      list.hidden = true;
      wrap.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
      if (focus) btn.focus();
    };
    wrap._close = () => close(false);
    const choose = (i) => {
      const o = sel.options[i];
      if (!o || o.disabled) return;
      const changed = sel.selectedIndex !== i;
      sel.selectedIndex = i;
      sync();
      close();
      if (changed) sel.dispatchEvent(new Event('change', { bubbles: true }));
    };
    btn.addEventListener('click', () => (list.hidden ? open() : close()));
    btn.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(); }
    });
    list.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) choose(Number(li.dataset.i)); });
    list.addEventListener('mousemove', (e) => { const li = e.target.closest('li[data-i]'); if (li && Number(li.dataset.i) !== active) setActive(Number(li.dataset.i)); });
    let typed = '', typedAt = 0;
    list.addEventListener('keydown', (e) => {
      const n = sel.options.length;
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
      else if (e.key === 'End') { e.preventDefault(); setActive(n - 1); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') close(false);
      else if (e.key.length === 1) {
        // Gõ chữ cái đầu để nhảy tới lựa chọn
        typed = Date.now() - typedAt > 700 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
        typedAt = Date.now();
        const k = opts().findIndex((o) => o.textContent.trim().toLowerCase().startsWith(typed));
        if (k >= 0) setActive(k);
      }
    });
    document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) close(false); });
    sel.addEventListener('change', sync);
    sync();
  }
  function enhanceSelects(root = document) {
    $$('.search-band select, .sort-box select, .market-search select, select[data-pretty-select]', root).forEach(prettySelect);
  }


  // ---------- Ô chọn ngày hiển thị dd/mm/yyyy (ô ngày gốc của trình duyệt theo ngôn ngữ máy, thường là mm/dd/yyyy) ----------
  // Ô gốc vẫn giữ name + giá trị yyyy-mm-dd để gửi form; người dùng gõ hoặc chọn trên lịch.
  const CAL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
  const toVN = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.split('-').reverse().join('/') : '');
  function prettyDate(inp) {
    if (inp.dataset.prettyDate === 'on') return;
    inp.dataset.prettyDate = 'on';
    const wrap = document.createElement('div');
    wrap.className = 'pdate';
    inp.parentNode.insertBefore(wrap, inp);
    const txt = document.createElement('input');
    txt.type = 'text';
    txt.inputMode = 'numeric';
    txt.autocomplete = 'off';
    txt.placeholder = 'dd/mm/yyyy';
    txt.maxLength = 10;
    txt.className = 'pdate-text';
    // Nhãn <label for> trỏ sang ô gõ chữ
    if (inp.id) { txt.id = inp.id; inp.id = inp.id + '-iso'; }
    if (inp.required) txt.required = true;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pdate-btn';
    btn.setAttribute('aria-label', 'Mở lịch chọn ngày');
    btn.innerHTML = CAL_SVG;
    wrap.append(txt, inp, btn);
    inp.classList.add('pdate-native');
    inp.tabIndex = -1;
    inp.setAttribute('aria-hidden', 'true');
    const fire = () => { inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); };
    const fromNative = () => { txt.value = toVN(inp.value); txt.setCustomValidity(''); };
    fromNative();
    inp.addEventListener('change', fromNative);
    txt.addEventListener('input', (e) => {
      // Tự thêm dấu "/" khi gõ: 25122026 → 25/12/2026
      let d = txt.value.replace(/\D/g, '').slice(0, 8);
      if (e.inputType && e.inputType.startsWith('delete')) d = txt.value.replace(/[^\d/]/g, '');
      else d = d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
      txt.value = d;
      const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(txt.value);
      if (!txt.value) { if (inp.value) { inp.value = ''; fire(); } txt.setCustomValidity(''); return; }
      if (!m) return;
      const iso = `${m[3]}-${m[2]}-${m[1]}`;
      const dt = new Date(iso + 'T00:00:00');
      const valid = !isNaN(dt) && dt.getDate() === Number(m[1]) && dt.getMonth() + 1 === Number(m[2]);
      const tooEarly = inp.min && iso < inp.min, tooLate = inp.max && iso > inp.max;
      txt.setCustomValidity(!valid ? 'Ngày không hợp lệ' : tooEarly ? `Chọn từ ngày ${toVN(inp.min)} trở đi` : tooLate ? `Chọn trước ngày ${toVN(inp.max)}` : '');
      if (valid && !tooEarly && !tooLate && inp.value !== iso) { inp.value = iso; fire(); }
    });
    txt.addEventListener('blur', () => { if (txt.validationMessage) txt.reportValidity(); });
    btn.addEventListener('click', () => {
      try { inp.showPicker(); } catch (e) { txt.focus(); }
    });
  }
  function enhanceDates(root = document) {
    $$('input[type=date]', root).forEach(prettyDate);
  }

  // ---------- Hành vi chung trên mọi trang ----------
  function initCommon() {
    enhanceDates();
    // Ô ngày trong hộp thoại / nội dung vẽ sau cũng được đổi sang dd/mm/yyyy
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.matches('input[type=date]')) prettyDate(n); else if (n.querySelector('input[type=date]')) enhanceDates(n); } }))).observe(document.body, { childList: true, subtree: true });
    enhanceSelects();
    Cart.badge();
    // Trợ lý hỏi đáp chỉ dành cho người đã đăng nhập: chưa đăng nhập thì dẫn qua trang đăng nhập / tạo tài khoản
    if (!Auth.user) $$('[data-ask-link]').forEach((a) => { a.href = '/dang-nhap?next=' + encodeURIComponent('/hoi-dap'); });
    // Báo thông tin chưa đúng
    $$('[data-report]').forEach((b) => b.addEventListener('click', async () => {
      const { value, form } = await dialog('Báo thông tin chưa đúng', `<div class="field"><label for="rp-reason">Vấn đề</label><select id="rp-reason" name="reason"><option>Thông tin chưa đúng</option><option>Thiếu khác biệt vùng miền / nếp nhà</option><option>Giá hoặc thông tin cửa hàng sai</option><option>Khác</option></select></div><div class="field"><label for="rp-detail">Chi tiết</label><textarea id="rp-detail" name="detail" rows="3"></textarea></div>`, [{ label: 'Hủy', value: null }, { label: 'Gửi', value: 'ok', primary: true }]);
      if (!value) return;
      await post('/api/report', { type: b.dataset.report, id: b.dataset.reportId, ...formData(form) });
      toast('Đã gửi. Biên tập viên sẽ xem lại.');
    }));
    // Thêm vào lịch
    $$('[data-add-event]').forEach((b) => b.addEventListener('click', async () => {
      const ev = await eventDialog({ title: b.dataset.title, ritual_id: b.dataset.ritual, day: b.dataset.lday || new Date().getDate(), month: b.dataset.lmonth || new Date().getMonth() + 1, date_type: b.dataset.lday ? 'lunar' : 'solar', recurrence: b.dataset.lday ? 'yearly' : 'once', year: new Date().getFullYear() });
      if (ev) setTimeout(() => (location.href = '/lich'), 600);
    }));
    // Lưu nghi lễ / sản phẩm / nhà cung cấp
    document.addEventListener('click', async (e) => {
      const r = e.target.closest('[data-save-ritual]');
      if (r) return toggleFav('ritual', r.dataset.saveRitual);
      const p = e.target.closest('[data-fav-product]');
      if (p) { const on = await toggleFav('product', p.dataset.favProduct); if (on !== undefined) p.setAttribute('aria-pressed', String(on)); return; }
      const s = e.target.closest('[data-fav-supplier]');
      if (s) return toggleFav('supplier', s.dataset.favSupplier);
      const pf = e.target.closest('[data-plan-from]');
      if (pf) location.href = `/tim-kiem?loai=${pf.dataset.planFrom}&vung=${pf.dataset.vung || 'nam'}&an=${pf.dataset.an || 'man'}`;
    });
    // Ô chọn tự gửi form (ví dụ "Sắp xếp")
    $$('[data-autosubmit]').forEach((s) => s.addEventListener('change', () => (s.form || document.getElementById(s.getAttribute('form')))?.requestSubmit()));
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
  // Đơn hàng cần chú ý: nhà cung cấp thấy đơn mới của cửa hàng mình, quản trị viên thấy đơn chuyển khoản chờ xác nhận tiền
  async function collectOrderNotices() {
    const u = Auth.user;
    if (!u) return [];
    const out = [];
    if (u.role === 'seller' || Auth.isAdmin()) {
      const shops = u.role === 'seller' ? await API.select('suppliers', { eq: { owner_id: u.id }, select: 'id' }).catch(() => []) : [];
      for (const sh of shops) {
        const rows = await API.select('orders', { eq: { supplier_id: sh.id, status: 'moi' }, order: '-created_at', limit: 20 }).catch(() => []);
        rows.forEach((o) => out.push({ key: 'o-new|' + o.id, code: o.code, title: 'Đơn mới cần xác nhận', sub: `${o.customer_name || ''} · ${vnd(o.total)}`, href: '/ban-hang', at: o.created_at }));
      }
    }
    if (Auth.isAdmin()) {
      const rows = (await API.select('orders', { eq: { payment_status: 'chuyen_khoan' }, order: '-created_at', limit: 30 }).catch(() => [])).filter((o) => o.status !== 'da_huy');
      // Các đơn cùng mã thanh toán (khách đặt nhiều cửa hàng một lần) gộp thành một thông báo
      const groups = new Map();
      rows.forEach((o) => { const k = o.checkout_code || o.id; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o); });
      groups.forEach((g, k) => out.push({ key: 'o-pay|' + k, code: g.length > 1 ? `${k} · ${g.length} đơn` : g[0].code, title: 'Chờ xác nhận tiền chuyển khoản', sub: `${g[0].customer_name || ''} · ${vnd(g.reduce((a, o) => a + o.total, 0))}`, href: '/admin/don-hang?tt=pay:chuyen_khoan', at: g[0].created_at }));
    }
    return out.sort((x, y) => (x.at < y.at ? 1 : -1));
  }
  const agoText = (iso) => {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    return m < 1 ? 'Vừa xong' : m < 60 ? `${m} phút trước` : m < 1440 ? `${Math.floor(m / 60)} giờ trước` : `${Math.floor(m / 1440)} ngày trước`;
  };
  async function initNotifications() {
    const box = $('[data-notif]');
    if (!box) return;
    const btn = $('button', box), panel = $('.notif-panel', box);
    let seen = []; try { seen = JSON.parse(localStorage.getItem('nlv-seen') || '[]'); } catch (e) {}
    const { soon, later } = await collectNotices();
    let orders = await collectOrderNotices();
    const row = (n, isNew) => `<a class="notif-item ${n.kind}${isNew ? ' new' : ''}" href="${n.href}"><span class="notif-date"><strong>${n.d.getDate()}</strong>th ${n.d.getMonth() + 1}</span><span class="notif-body"><strong>${esc(n.name)}</strong><span>${WEEKDAY[n.d.getDay()]}, ${lunarText(n.d)}</span><span class="notif-kind">${n.kind === 'gov' ? 'Ngày nghỉ lễ' : n.kind === 'fam' ? 'Sự kiện gia đình' : 'Lễ theo phong tục'}</span></span><span class="notif-when">${whenText(n.days)}</span></a>`;
    const orow = (n, isNew) => `<a class="notif-item order${isNew ? ' new' : ''}" href="${n.href}"><span class="notif-date notif-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 8h14l-1.4 11.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg></span><span class="notif-body"><strong>${esc(n.title)}</strong><span>${esc(n.code)}</span><span class="notif-kind">${esc(n.sub)}</span></span><span class="notif-when">${agoText(n.at)}</span></a>`;
    const paint = () => {
      const unseen = soon.filter((n) => !seen.includes(n.key)).length + orders.filter((n) => !seen.includes(n.key)).length;
      $('.badge', btn)?.remove();
      if (unseen) btn.insertAdjacentHTML('beforeend', `<span class="badge">${unseen > 99 ? '99+' : unseen}</span>`);
      btn.setAttribute('aria-label', unseen ? `Thông báo, ${unseen} mới` : 'Thông báo');
      panel.innerHTML = `${orders.length ? `<div class="notif-head"><strong>Đơn hàng</strong><a href="${orders[0].href.split('?')[0]}" class="small">Xem đơn</a></div><div class="notif-list">${orders.slice(0, 8).map((n) => orow(n, !seen.includes(n.key))).join('')}</div>${orders.length > 8 ? `<p class="notif-foot" style="margin-top:0">Còn ${orders.length - 8} đơn khác.</p>` : ''}` : ''}
      <div class="notif-head"><strong>${orders.length ? 'Lễ sắp tới' : 'Thông báo'}</strong><a href="/lich" class="small">Mở lịch</a></div>
      ${soon.length ? `<div class="notif-list">${soon.map((n) => row(n, !seen.includes(n.key))).join('')}</div>` : `<p class="notif-empty">Không có lễ hay ngày nghỉ nào trong ${NOTICE_DAYS} ngày tới.</p>`}
      ${later.length ? `<div class="notif-sub">Sắp tới</div><div class="notif-list muted-list">${later.map((n) => row(n, false)).join('')}</div>` : ''}
      <p class="notif-foot">Lễ và ngày nghỉ được nhắc trước ${NOTICE_DAYS} ngày. Sự kiện gia đình nhắc theo mốc bạn chọn khi thêm vào lịch.${Auth.user ? '' : ' <a href="/dang-nhap">Đăng nhập</a> để thêm ngày giỗ của gia đình.'}</p>`;
    };
    paint();
    const close = () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = panel.hidden;
      panel.hidden = !open; btn.setAttribute('aria-expanded', String(open));
      if (open) {
        $('.badge', btn)?.remove();
        seen = [...new Set([...seen, ...soon.map((n) => n.key), ...orders.map((n) => n.key)])].slice(-400);
        try { localStorage.setItem('nlv-seen', JSON.stringify(seen)); } catch (er) {}
      }
    });
    document.addEventListener('click', (e) => { if (!panel.hidden && !e.target.closest('[data-notif]')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { close(); btn.focus(); } });
    // Nhà cung cấp và quản trị viên: kiểm tra đơn mới mỗi phút khi đang mở trang
    if (Auth.user && (Auth.user.role === 'seller' || Auth.isAdmin())) {
      setInterval(async () => {
        if (document.visibilityState !== 'visible' || !panel.hidden) return;
        orders = await collectOrderNotices();
        paint();
      }, 60000);
    }
  }

  async function renderAccountSlot() {
    const slot = $('[data-account]');
    if (!slot) return;
    const u = Auth.user;
    if (!u) return;
    const name = u.display_name || u.email || 'Bạn';
    slot.innerHTML = `<div class="acct"><button type="button" class="avatar-btn" aria-haspopup="true" aria-expanded="false" aria-label="Tài khoản của ${esc(name)}">${esc(name.trim().split(/\s+/).pop()[0] || 'B').toUpperCase()}</button>
      <div class="acct-menu" hidden><div class="who"><strong>${esc(name)}</strong>${esc(u.email || '')}</div>
        <a href="/cua-toi">Của tôi</a><a href="/ke-hoach">Kế hoạch của tôi</a><a href="/cua-toi#don-hang">Đơn hàng của tôi</a>
        ${u.role === 'seller' ? '<a href="/ban-hang">Trung tâm người bán</a>' : ''}${Auth.isEditor() ? '<a href="/admin">Trang quản trị</a>' : ''}
        <a href="/tai-khoan">Tài khoản</a><button type="button" data-signout>Đăng xuất</button></div></div>`;
    const btn = $('.avatar-btn', slot), menu = $('.acct-menu', slot);
    btn.addEventListener('click', (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); });
    document.addEventListener('click', (e) => { if (!e.target.closest('.acct')) { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { menu.hidden = true; btn.focus(); } });
    $('[data-signout]', slot).addEventListener('click', () => Auth.signOut());
  }

  window.App = { enhanceDates, prettyDate, enhanceSelects, prettySelect, Cart, accessToken, toggleFav, CFG, sb, API, Auth, $, $$, esc, vnd, pad, isoDate, dateVN, WEEKDAY, LUNAR_MONTH, REGION, today, daysBetween, pageData, post, toast, dialog, formData, loginPrompt, errorBox, nextOfEvent, lunarText, eventDialog, createPlanFrom, stateHolidays, customaryOn, RECURRENCE_TEXT, remindLabel };

  document.addEventListener('DOMContentLoaded', async () => {
    await Auth.init().catch(() => null);
    Cart.ready = Cart.sync();
    initCommon();
    renderAccountSlot();
    initNotifications().catch(() => null);
    const page = document.body.dataset.page;
    if (window.Pages && window.Pages[page]) {
      try { await window.Pages[page](); } catch (e) { console.error(e); const el = $('#app'); if (el) errorBox(el, e); }
    }
  });
})();
