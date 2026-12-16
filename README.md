# Nghi Lễ Việt

Website hướng dẫn nghi lễ Việt Nam cá nhân hóa: hướng dẫn theo vùng miền, lịch âm – dương có nhắc ngày giỗ, kế hoạch lễ vật theo ngân sách và Marketplace đặt lễ vật từ nhà cung cấp đối tác.

> **Bản tạm (prototype).** Dữ liệu văn hóa, văn khấn, giá và cửa hàng là **dữ liệu mẫu**, cần biên tập viên thay bằng nội dung có nguồn trước khi ra mắt.

## Chạy thử trên máy

Cần Node.js 20 trở lên. Không cần cài thư viện nào.

```bash
node server.js          # mở http://localhost:3000
```

Kiểm tra nhanh toàn bộ trang + API + lịch âm + ngân sách: `npm test`.

Không có biến môi trường Supabase → chạy **chế độ demo**: dữ liệu mẫu trong bộ nhớ, đăng nhập sẵn tài khoản demo có quyền quản trị, bấm thử được mọi chức năng (dữ liệu mất khi tắt máy chủ).

## Kết nối Supabase (dữ liệu thật)

Project Supabase `nghi-le-viet` (Singapore) đã được tạo, schema + RLS + hàm + dữ liệu mẫu đã nạp (thư mục `supabase/migrations`).

1. URL và khóa anon của project đã điền sẵn trong `.env.example` (khóa anon là khóa công khai, được RLS bảo vệ).
2. Đặt biến môi trường `SUPABASE_URL`, `SUPABASE_ANON_KEY` (xem `.env.example`).
3. Authentication → URL Configuration: đặt **Site URL** là địa chỉ web trên Render; thêm `https://<ten-web>.onrender.com/**` vào Redirect URLs. Bật Google provider nếu muốn đăng nhập Google.
4. Cấp quyền quản trị: chạy trong SQL Editor (trước hoặc sau khi đăng nhập lần đầu đều được):
   ```sql
   -- gán sẵn: lần đầu đăng nhập bằng email này sẽ thành admin
   insert into public.role_invites (email, role) values ('email-cua-ban@gmail.com', 'admin');
   -- nếu đã đăng nhập rồi thì đổi trực tiếp
   update public.profiles set role = 'admin' where email = 'email-cua-ban@gmail.com';
   ```
   Nhà cung cấp **không tự đăng ký**: họ gửi thông tin ở `/hop-tac`, admin tạo nhà cung cấp + tài khoản ở `/admin/hop-tac` hoặc `/admin/nha-cung-cap`.
5. Toàn bộ migration `001` → `023` **đã áp dụng** trên project hiện tại. Nếu tạo project Supabase mới, chạy lần lượt các file trong `supabase/migrations/` bằng SQL Editor (theo thứ tự số).

**Kiểm tra bảo mật (Supabase Advisors):** còn cảnh báo về các hàm RPC chạy quyền cao (SECURITY DEFINER) – đây là có chủ đích: hàm cho khách (gửi yêu cầu hợp tác, báo lỗi nội dung, danh sách chia sẻ bằng mã) tự kiểm tra đầu vào; hàm quản trị (tạo tài khoản, đổi trạng thái đơn, thống kê) tự kiểm tra quyền admin bên trong; đặt hàng lấy giá từ CSDL, không tin giá gửi lên. Nên bật thêm *Leaked password protection* trong Authentication → Settings.

## Marketplace và đơn hàng

- **3 loại người dùng:** khách hàng, nhà cung cấp (đối tác), quản trị viên.
- **Sản phẩm do admin đăng** ở `/admin/san-pham`, chọn nhà cung cấp cho từng sản phẩm (lưu `supplier_id` ẩn).
- **Giỏ hàng** lưu theo tài khoản (bảng `cart_items`, migration `018`); khách chưa đăng nhập dùng giỏ tạm trên trình duyệt, đăng nhập thì tự gộp vào tài khoản. Trong giỏ, sản phẩm gom theo nhà cung cấp; mỗi lần đặt chỉ chọn được món của **một** nhà cung cấp (cả shop hoặc từng món), các món khác ở lại trong giỏ.
- **Khách đặt hàng** (cần đăng nhập, thanh toán khi nhận hàng). Giỏ hàng có hàng của nhiều nhà cung cấp sẽ tự **tách thành nhiều đơn**.
- **Email báo đơn** gửi tới email của nhà cung cấp (kèm hình sản phẩm, thông tin giao hàng) qua [Resend](https://resend.com). Đặt biến `RESEND_API_KEY`, `MAIL_FROM` (email đã xác minh tên miền trên Resend), tùy chọn `MAIL_ADMIN` (nhận bản sao) và `PUBLIC_URL`. Chưa đặt thì đơn vẫn lưu, chỉ không gửi email – admin bấm "Gửi email NCC" sau.
- **Nhà cung cấp** đăng nhập bằng tài khoản admin cấp → `/ban-hang` xem đơn của mình.
- Mỗi đơn có 2 trạng thái: **giao hàng** (Đang xử lý → Đã xác nhận → Đang giao hàng → Giao hàng thành công, hoặc Đã hủy) và **thanh toán** (Thanh toán khi nhận hàng / Chuyển khoản – chờ thanh toán / Đã thanh toán). Khách chọn cách thanh toán khi đặt.
- **Shop** (`/ban-hang`) và **admin** (`/admin/don-hang`) đổi cả hai trạng thái ngay trong bảng hoặc trong chi tiết đơn (hàm `update_order`, chỉ admin hoặc chủ shop của đơn đó). Mọi thay đổi ghi vào lịch sử đơn.
- Trang admin chỉ hiện **đơn đã giao dịch**: đang giao, giao thành công hoặc đã thanh toán.
- Khách xem ở **Của tôi → Đơn hàng của tôi** với 3 tab: Tất cả / Đang mua / Đã thanh toán.

## Tài khoản và mật khẩu

- Mọi tài khoản (khách, shop, admin) đổi được mật khẩu ở **Tài khoản → Đổi mật khẩu**: nhập mật khẩu hiện tại + mật khẩu mới (≥ 6 ký tự). Tài khoản đăng nhập bằng Google thấy mục **Đặt mật khẩu** (không cần mật khẩu cũ).
- **Hồ sơ:** sửa tên, số điện thoại (tự điền khi đặt hàng), vùng, tỉnh. **Đổi email:** Tài khoản → Email đăng nhập → *Đổi email*; nếu Supabase bật xác nhận email thì phải bấm link trong thư (link quay về `/tai-khoan`), email trong hồ sơ tự cập nhật theo (migration `020`). Thư xác nhận dùng dịch vụ gửi thư mặc định của Supabase (giới hạn rất ít thư/giờ, có thể chỉ gửi tới email thành viên dự án) – khi chạy thật nên cấu hình SMTP riêng (Resend/Brevo) trong Supabase → Authentication → SMTP.
- Shop quên mật khẩu: Admin vào Quản trị → Nhà cung cấp → *Đặt lại mật khẩu*.

## Nội dung nghi lễ 3 miền

- 17 dịp lễ: giỗ, mùng Một & Rằm, ông Công ông Táo, tất niên, Giao thừa, Tết Nguyên đán, vía Thần Tài, Rằm tháng Giêng, Hàn thực, Thanh minh (tảo mộ), Đoan Ngọ, Vu Lan, Trung thu, nhập trạch, khai trương, đầy tháng, thôi nôi.
- Mỗi dịp có **mâm riêng cho miền Bắc, Trung, Nam** (đa số có cả chay và mặn – 100 mâm), 54 lễ vật kèm giá tham khảo theo vùng, ghi chú phong tục từng miền (`ritual_variants.notes`).
- Nguồn duy nhất là `data/seed.js`. Sửa xong chạy `node scripts/gen-content-sql.js` để sinh migration cập nhật (ghép theo slug, chạy lại an toàn), rồi chạy file đó trong SQL Editor của Supabase.
- `npm test` kiểm tra mẫu câu hỏi theo từng miền (ví dụ ông Táo miền Bắc phải có cá chép sống, Tết miền Nam phải là bánh tét chứ không phải bánh chưng).

## Trợ lý hỏi đáp lên kế hoạch (`/hoi-dap`)

- Khung chat cho **người đã đăng nhập**. Chưa đăng nhập thì nút "Hỏi trợ lý" (nút nổi góc phải mọi trang, nút trên trang chủ) dẫn qua trang đăng nhập / tạo tài khoản, xong quay lại trợ lý.
- Ví dụ: *"Tôi sắp làm giỗ ông nội, ở miền Nam, khoảng 5 người, ngân sách 700.000 đồng và muốn chuẩn bị mâm cúng đơn giản."* → trợ lý trả lời danh sách lễ vật, chi phí so với ngân sách, các bước chuẩn bị, lưu ý; kèm **thẻ kế hoạch** (bấm *Lưu thành kế hoạch* để thành checklist trong Kế hoạch của tôi) và mâm đặt sẵn trên Marketplace. Hỏi tiếp được ("đổi thành 8 người", "nếu cúng chay thì sao?").
- **Có căn cứ, không bịa giá:** câu hỏi được đọc bằng quy tắc (`lib/intent.js`), danh sách lễ vật + giá lấy từ bảng giá tham khảo (`lib/content.js`, `lib/budget.js`); AI chỉ viết lời giải thích dựa trên số liệu đó (`lib/assistant.js`). Từ chối xem bói, tử vi, phong thủy.
- **Mô hình AI miễn phí** (chỉ cần một khóa; có cả hai thì Gemini lỗi/hết lượt sẽ tự chuyển sang Groq):
  - **Google Gemini** – tạo khóa miễn phí tại <https://aistudio.google.com/apikey>, đặt `GEMINI_API_KEY`. Mặc định dùng `gemini-flash-latest`, dự phòng `gemini-flash-lite-latest`; muốn chọn mẫu khác thì đặt `GEMINI_MODEL` (lấy đúng tên trong AI Studio).
  - **Groq** – tạo khóa miễn phí tại <https://console.groq.com/keys>, đặt `GROQ_API_KEY`. Mặc định `openai/gpt-oss-120b`, dự phòng `llama-3.3-70b-versatile`; đổi bằng `GROQ_MODEL`.
  - Chưa có khóa nào (hoặc AI lỗi) → trả lời theo **mẫu soạn sẵn** từ cùng dữ liệu, web vẫn dùng được.
- Giới hạn mặc định 40 câu hỏi/tài khoản/ngày (`CHAT_DAILY_LIMIT`). Lịch sử trò chuyện lưu trên trình duyệt theo từng tài khoản. Bản miễn phí của Gemini có thể dùng nội dung để cải thiện dịch vụ – không nhập thông tin nhạy cảm.

## Viết bài (Câu chuyện văn hóa)

- Trang quản trị → **Bài viết** (`/admin/bai-viet`): danh sách, lọc theo trạng thái, nút **Viết bài mới**.
- Trình soạn: tiêu đề, kiểu đoạn (đoạn văn / tiêu đề lớn / tiêu đề nhỏ / trích dẫn), đậm, nghiêng, gạch chân, màu chữ, danh sách, canh lề, liên kết, chèn ảnh (tải lên hoặc dán đường dẫn, có mô tả và chú thích), ảnh bìa, chủ đề, tác giả, tóm tắt, đường dẫn, nguồn tham khảo.
- **Lưu nháp → Gửi duyệt → Xuất bản**; bài đã đăng có **Gỡ xuống** và **Xóa**. Ctrl+S để lưu nhanh; bản đang viết được giữ tạm trên trình duyệt nếu lỡ đóng trang.
- Không đổi màu thì chữ, tiêu đề, trích dẫn tự theo màu giao diện web. HTML được lọc an toàn trước khi hiển thị (`lib/html.js`).
- Ảnh tải lên được thu nhỏ còn tối đa 1600px rồi lưu vào Supabase Storage, bucket `article-images` (migration `015`).

## Logo, hình ảnh, tên thương hiệu

- **Logo:** thay file `public/img/logo.svg` (giữ tên file; muốn dùng PNG thì đặt `logo.png` và sửa `LOGO` trong `views/ui.js`).
- **Ảnh:** thay file cùng tên trong `public/img/` (xem `public/img/README.md`). Ảnh sản phẩm mới: điền đường dẫn trong form sản phẩm của admin.
- **Tên thương hiệu:** biến môi trường `BRAND_NAME` (mặc định "Nghi Lễ Việt").

## Deploy lên Render

1. Đẩy thư mục này lên GitHub.
2. Render → New → Blueprint → chọn repo (dùng `render.yaml`), hoặc New → Web Service: Runtime Node, Build `echo ok`, Start `node server.js`.
3. Điền `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `PUBLIC_URL` (địa chỉ web), `GEMINI_API_KEY` (và/hoặc `GROQ_API_KEY`) cho trợ lý, và `RESEND_API_KEY`, `MAIL_FROM` để gửi email đơn hàng.
4. `render.yaml` đang đặt gói **starter** (0.5 CPU / 512 MB, 7 USD/tháng, không "ngủ"). Cần thêm thẻ ở Render → Billing trước khi deploy. Muốn quay về miễn phí thì đổi thành `plan: free` (gói Free "ngủ" sau 15 phút không có truy cập, lần mở đầu chậm ~30–60 giây).

## Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `server.js` | Máy chủ HTTP thuần Node, định tuyến các trang + API |
| `views/` | Trang render phía máy chủ (`public.js`) và khung trang có dữ liệu riêng (`app.js`) |
| `public/js/` | `lunar.js` (âm lịch Hồ Ngọc Đức), `app.js` (lõi: dữ liệu, đăng nhập, hộp thoại), `pages.js` (từng trang) |
| `lib/` | `budget.js` (phân bổ ngân sách), `market.js` (sản phẩm, lọc, gợi ý), `mail.js` (email đơn hàng), `assistant.js` + `intent.js` (trợ lý hỏi đáp), `content.js`, `db.js` |
| `data/seed.js`, `data/catalog.js` | Dữ liệu mẫu (nghi lễ, nhà cung cấp, sản phẩm) |
| `supabase/migrations/` | Schema, RLS, hàm RPC, dữ liệu mẫu |

## Việc còn lại trước khi ra mắt

- Thay toàn bộ dữ liệu mẫu bằng nội dung có nguồn, đã kiểm duyệt.
- Gửi nhắc nhở tự động (email / web push): bảng `reminders` đã có, cần thêm cron + dịch vụ gửi.
- Đổi mật khẩu / xóa 3 tài khoản thử nghiệm (admin123, banhang123, user1).
- Logo, ảnh minh họa thật, kiểm tra độ tương phản WCAG, rà soát chính sách pháp lý.

## Thanh toán cho nhà cung cấp (migration `021`)
- Khách trả tiền cho Nghi Lễ Việt; mỗi cửa hàng có **% phí trung gian** (mặc định 10%), phần còn lại chuyển cho cửa hàng.
- **Quản trị → Nhà cung cấp → Sửa:** tên chủ cửa hàng, email chủ cửa hàng, thêm nhiều số điện thoại, % phí, ngân hàng, số tài khoản, tên chủ tài khoản, ảnh QR. Nhà cung cấp tự sửa phần ngân hàng ở *Trung tâm người bán → Thông tin cửa hàng*.
- Thông tin ngân hàng nằm ở bảng riêng `supplier_private` (chỉ quản trị viên và chủ cửa hàng đọc được).
- **Quản trị → Chuyển tiền cho cửa hàng** (`/admin/doi-soat`): đơn đã thanh toán trong ngày theo từng cửa hàng, từng món, phí thu, tiền trả shop, QR và số tài khoản; tick *Đã chuyển tiền* để lưu vào `supplier_settlements`.
- **Khách chuyển khoản (migration `022`):** ở giỏ hàng chọn *Thanh toán khi nhận hàng* hoặc *Chuyển khoản* (miễn phí giao, tổng = tiền sản phẩm). Chọn chuyển khoản → trang `/don-hang?ma=…` hiện tài khoản Nghi Lễ Việt (QR, số tài khoản, nội dung = mã đơn), số tiền và hóa đơn từng món; nút *Chỉnh sửa đơn* (hủy đơn, đưa món về giỏ) và *Hủy đơn* khi chưa thanh toán. Tài khoản Nghi Lễ Việt nhập ở *Quản trị → Tài khoản nhận tiền* (`/admin/thanh-toan`); không tải ảnh QR thì web tự tạo mã VietQR có sẵn số tiền và mã đơn (bảng `app_settings`).
- **Đặt nhiều cửa hàng cùng lúc (migration `023`):** giỏ hàng chọn được món của nhiều shop, đặt một lần. Mỗi shop vẫn có đơn riêng, các đơn chung một `checkout_code` (TT…). Chuyển khoản: khách trả **một lần** tổng tiền với nội dung là mã thanh toán; admin đánh dấu "Đã thanh toán" một đơn sẽ được hỏi đánh dấu luôn các đơn cùng mã. Cuối ngày admin chuyển tiền cho từng shop ở *Chuyển tiền cho shop*.

