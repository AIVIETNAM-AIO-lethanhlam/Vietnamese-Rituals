# Nghi Lễ Việt

Website hướng dẫn nghi lễ Việt Nam cá nhân hóa: tìm kiếm thông minh, lịch âm – dương, kế hoạch lễ vật theo ngân sách, danh bạ cửa hàng, trợ lý hỏi đáp có hàng chờ duyệt.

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
   Người bán không cần gán: đăng ký gian hàng ở `/ban-hang/dang-ky`, admin duyệt ở `/admin/nha-cung-cap` thì tài khoản tự lên vai trò người bán.
5. Toàn bộ migration `001` → `009` **đã áp dụng** trên project hiện tại. Nếu tạo project Supabase mới, chạy lần lượt các file trong `supabase/migrations/` bằng SQL Editor (theo thứ tự số).

**Kiểm tra bảo mật (Supabase Advisors):** chỉ còn cảnh báo về các hàm RPC *cố ý* mở cho khách (tìm kiến thức, bộ nhớ đệm trả lời AI, góp ý, báo lỗi nội dung, ghi lượt liên hệ, xem/cập nhật danh sách chia sẻ bằng mã) – mỗi hàm tự kiểm tra đầu vào. Các hàm trigger và hàm quản trị đã bị thu quyền gọi từ khách.

## Deploy lên Render

1. Đẩy thư mục này lên GitHub.
2. Render → New → Blueprint → chọn repo (dùng `render.yaml`), hoặc New → Web Service: Runtime Node, Build `echo ok`, Start `node server.js`.
3. Điền `SUPABASE_URL`, `SUPABASE_ANON_KEY` (và `GEMINI_API_KEY` nếu dùng).
4. Gói Free của Render "ngủ" sau 15 phút không có truy cập, lần mở đầu chậm ~30–60 giây.

## Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `server.js` | Máy chủ HTTP thuần Node, định tuyến 36 trang + API |
| `views/` | Trang render phía máy chủ (`public.js`) và khung trang có dữ liệu riêng (`app.js`) |
| `public/js/` | `lunar.js` (âm lịch Hồ Ngọc Đức), `app.js` (lõi: dữ liệu, đăng nhập, hộp thoại), `pages.js` (từng trang) |
| `lib/` | `budget.js` (phân bổ ngân sách), `intent.js` (đọc câu mô tả), `ai.js` (trợ lý 4 tầng), `content.js`, `db.js` |
| `data/seed.js` | Nguồn dữ liệu mẫu duy nhất (demo + sinh SQL) |
| `supabase/migrations/` | Schema, RLS, hàm RPC, dữ liệu mẫu |

## Trợ lý AI – 4 tầng, mặc định miễn phí

0. Đọc câu bằng quy tắc, chặn câu ngoài phạm vi (xem bói, tử vi…).
1. Câu hỏi khớp nghi lễ + chủ đề (lễ vật, ngày, ý nghĩa…) → trả lời từ dữ liệu đã duyệt, 0 AI.
2. Câu tương tự đã có → dùng lại câu trả lời đã lưu (so khớp trigram), 0 AI.
3. Còn lại → tìm trong kho kiến thức và ghép câu trả lời có trích nguồn; lưu vào `ai_answers` trạng thái **chờ duyệt**. Có `GEMINI_API_KEY` thì nhờ Gemini viết lại (vẫn chỉ dựa trên đoạn trích).

Biên tập viên duyệt ở `/admin/ai`; khi sửa nội dung nghi lễ, bấm "Cập nhật kho kiến thức" để câu trả lời cũ tự chuyển sang "cần duyệt lại".

## Việc còn lại trước khi ra mắt

- Thay toàn bộ dữ liệu mẫu bằng nội dung có nguồn, đã kiểm duyệt.
- Gửi nhắc nhở tự động (email / web push): bảng `reminders` đã có, cần thêm cron + dịch vụ gửi.
- Ảnh minh họa thật, kiểm tra độ tương phản WCAG, rà soát chính sách pháp lý.
