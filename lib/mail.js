/*
 * Gửi email báo đơn hàng cho nhà cung cấp.
 * Dùng dịch vụ Resend (https://resend.com) qua HTTPS – không cần thư viện.
 *   RESEND_API_KEY : khóa API của Resend
 *   MAIL_FROM      : địa chỉ gửi, ví dụ "Nghi Lễ Việt <don-hang@ten-mien-cua-ban.vn>" (tên miền đã xác minh trên Resend)
 *   MAIL_ADMIN     : (tùy chọn) email quản trị nhận bản sao mỗi đơn
 * Thiếu RESEND_API_KEY thì bỏ qua gửi email (đơn vẫn hiển thị trong trang người bán và quản trị).
 */
const { esc, vnd } = require('./text');

const KEY = process.env.RESEND_API_KEY || '';
const FROM = process.env.MAIL_FROM || 'Nghi Lễ Việt <onboarding@resend.dev>';
const ADMIN = process.env.MAIL_ADMIN || '';
const BRAND = process.env.BRAND_NAME || 'Nghi Lễ Việt';
const enabled = () => !!KEY;

const dateVN = (d) => (d ? new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');

/** Email HTML: một "phiếu đơn hàng" có ảnh sản phẩm – hiển thị như một tấm hình thông tin đơn */
function orderEmailHtml({ order: o, items, supplier }, base) {
  const abs = (u) => (u && u.startsWith('/') ? base + u : u || '');
  const rows = items.map((i) => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #f1dfb0;width:72px"><img src="${esc(abs(i.image_url))}" width="64" height="64" alt="" style="display:block;border-radius:8px;object-fit:cover"></td>
      <td style="padding:10px 12px;border-bottom:1px solid #f1dfb0;font-size:14px;color:#3f1809"><strong>${esc(i.name)}</strong><br><span style="color:#8a6a58;font-size:12px">${esc(i.option_name || '')}${i.unit ? ` · ${esc(i.unit)}` : ''}</span></td>
      <td style="padding:10px 0;border-bottom:1px solid #f1dfb0;font-size:14px;color:#3f1809;text-align:center">× ${i.qty}</td>
      <td style="padding:10px 0;border-bottom:1px solid #f1dfb0;font-size:14px;color:#a54b18;text-align:right;white-space:nowrap">${vnd(i.unit_price * i.qty)}</td>
    </tr>`).join('');
  return `<!doctype html><html lang="vi"><body style="margin:0;background:#f9edcc;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9edcc;padding:24px 12px"><tr><td align="center">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fdf9ed;border-radius:14px;overflow:hidden;border:1px solid #f1dfb0">
    <tr><td style="background:#6f3118;padding:18px 24px;color:#fdf9ed;font-size:18px;font-family:Georgia,serif">${esc(BRAND)}</td></tr>
    <tr><td style="background:#a54b18;padding:22px 24px;color:#fdf9ed">
      <div style="font-size:13px;opacity:.9">Đơn hàng mới cho ${esc(supplier.name)}</div>
      <div style="font-size:26px;font-family:Georgia,serif;margin-top:4px">Mã đơn ${esc(o.code)}</div>
      <div style="font-size:13px;opacity:.9;margin-top:4px">Đặt lúc ${new Date(o.created_at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</div>
    </td></tr>
    <tr><td style="padding:20px 24px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}
        <tr><td colspan="3" style="padding:14px 0 0;font-size:15px;color:#3f1809"><strong>Tổng cộng</strong> <span style="color:#8a6a58;font-size:12px">(thanh toán khi nhận hàng)</span></td><td style="padding:14px 0 0;font-size:20px;color:#a54b18;text-align:right;font-family:Georgia,serif"><strong>${vnd(o.total)}</strong></td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:0 24px 20px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9edcc;border-radius:10px">
        <tr><td style="padding:14px 16px;font-size:14px;color:#3f1809;line-height:1.6">
          <strong>Giao cho:</strong> ${esc(o.customer_name)} · ${esc(o.phone)}<br>
          <strong>Địa chỉ:</strong> ${esc(o.address)}<br>
          <strong>Thời gian nhận:</strong> ${o.deliver_on ? dateVN(o.deliver_on) : 'Khách chưa chọn'}${o.deliver_time ? `, ${esc(o.deliver_time)}` : ''}
          ${o.note ? `<br><strong>Ghi chú:</strong> ${esc(o.note)}` : ''}
        </td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:0 24px 24px" align="left">
      <a href="${base}/ban-hang" style="display:inline-block;background:#a54b18;color:#fdf9ed;text-decoration:none;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:bold">Xem đơn trong Trung tâm người bán</a>
      <p style="font-size:12px;color:#8a6a58;margin:14px 0 0">Vui lòng gọi xác nhận với khách trước khi giao. Email này được gửi tự động từ ${esc(BRAND)}.</p>
    </td></tr>
  </table></td></tr></table></body></html>`;
}

async function sendOrderEmail(info, base) {
  if (!enabled()) return { sent: false, reason: 'Chưa cấu hình RESEND_API_KEY' };
  const to = [info.supplier.email].filter(Boolean);
  if (!to.length) return { sent: false, reason: 'Nhà cung cấp chưa có email' };
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM, to, ...(ADMIN ? { bcc: [ADMIN] } : {}),
      subject: `[${BRAND}] Đơn hàng mới ${info.order.code} – ${vnd(info.order.total)}`,
      html: orderEmailHtml(info, base),
    }),
  });
  if (!res.ok) return { sent: false, reason: `Resend ${res.status}: ${(await res.text()).slice(0, 200)}` };
  return { sent: true };
}

module.exports = { enabled, sendOrderEmail, orderEmailHtml };
