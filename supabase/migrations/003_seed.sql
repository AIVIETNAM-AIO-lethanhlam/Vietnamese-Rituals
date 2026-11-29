-- Sinh tự động bởi scripts/gen-seed-sql.js – DỮ LIỆU MẪU, cần biên tập viên kiểm duyệt
-- Tắt trigger kiểm soát người bán trong lúc nạp dữ liệu mẫu
alter table public.suppliers disable trigger suppliers_guard;
alter table public.supplier_products disable trigger supplier_products_guard;

-- offering_items (31)
insert into public.offering_items (id, slug, name, group_name, unit, meaning) values
(1, 'huong', 'Hương (nhang)', 'Hương đèn', 'bó', 'Làn khói hương được xem là cầu nối giữa người sống và người đã khuất.'),
(2, 'nen', 'Nến hoặc đèn dầu', 'Hương đèn', 'cặp', 'Ánh sáng tượng trưng cho sự ấm áp, soi đường.'),
(3, 'hoa-cuc', 'Hoa cúc vàng', 'Hoa', 'bó', 'Hoa cúc vàng mang ý nghĩa trường thọ, phổ biến trên bàn thờ gia tiên.'),
(4, 'hoa-hue', 'Hoa huệ trắng', 'Hoa', 'bó', 'Hoa huệ thanh khiết, thường dùng trong lễ giỗ và rằm.'),
(5, 'hoa-sen', 'Hoa sen', 'Hoa', 'bó', 'Hoa sen gắn với sự thanh tịnh, hay dùng trong lễ Vu Lan.'),
(6, 'hoa-lay-on', 'Hoa lay ơn', 'Hoa', 'bó', 'Hoa lay ơn tượng trưng cho sự thăng tiến, hay dùng dịp Tết, khai trương.'),
(7, 'ngu-qua-bac', 'Mâm ngũ quả (kiểu Bắc)', 'Trái cây', 'mâm', 'Thường gồm chuối, bưởi, cam/quýt, hồng, phật thủ – thể hiện mong ước đủ đầy.'),
(8, 'ngu-qua-nam', 'Mâm ngũ quả (kiểu Nam)', 'Trái cây', 'mâm', 'Thường gồm mãng cầu, dừa, đu đủ, xoài, sung – đọc chệch thành “cầu vừa đủ xài”.'),
(9, 'ngu-qua-trung', 'Mâm ngũ quả (kiểu Trung)', 'Trái cây', 'mâm', 'Không quá câu nệ, thường có chuối, thanh long, cam, dưa hấu tùy mùa.'),
(10, 'trau-cau', 'Trầu cau', 'Đồ cúng khô', 'đĩa', '“Miếng trầu là đầu câu chuyện” – lễ vật truyền thống trong nhiều dịp.'),
(11, 'ruou', 'Rượu trắng', 'Đồ cúng khô', 'chai nhỏ', 'Chén rượu mời người đã khuất.'),
(12, 'nuoc-sach', 'Nước sạch', 'Đồ cúng khô', 'chén', 'Chén nước trong, tượng trưng cho sự tinh khiết.'),
(13, 'gao-muoi', 'Gạo, muối', 'Đồ cúng khô', 'đĩa', 'Tượng trưng cho sự no đủ, thường có trong lễ nhập trạch, khai trương.'),
(14, 'tra', 'Trà (chè)', 'Đồ cúng khô', 'gói', 'Chén trà mời, thể hiện lòng hiếu khách.'),
(15, 'banh-keo', 'Bánh kẹo', 'Đồ cúng khô', 'gói', 'Đồ ngọt cúng, sau đó chia lộc cho con cháu.'),
(16, 'vang-ma', 'Giấy tiền vàng mã', 'Đồ cúng khô', 'bộ', 'Tùy quan niệm từng gia đình; nhiều nơi khuyến khích dùng ít để tiết kiệm và bảo vệ môi trường.'),
(17, 'xoi', 'Xôi (xôi gấc / xôi đậu)', 'Món mặn', 'đĩa', 'Xôi gấc đỏ tượng trưng cho may mắn.'),
(18, 'ga-luoc', 'Gà luộc', 'Món mặn', 'con', 'Món chính của mâm cỗ miền Bắc, thể hiện sự trọn vẹn.'),
(19, 'gio-lua', 'Giò lụa', 'Món mặn', 'khoanh 0,5 kg', 'Món truyền thống trên mâm cỗ.'),
(20, 'nem-ran', 'Nem rán / chả giò', 'Món mặn', 'đĩa', 'Món chiên quen thuộc của mâm cỗ.'),
(21, 'canh', 'Canh (măng, bóng, khổ qua…)', 'Món mặn', 'nồi nhỏ', 'Món canh khác nhau theo vùng: Bắc hay canh măng/bóng, Nam hay canh khổ qua.'),
(22, 'thit-kho', 'Thịt kho (hột vịt)', 'Món mặn', 'nồi nhỏ', 'Món quen thuộc trên mâm cúng miền Nam.'),
(23, 'banh-chung', 'Bánh chưng / bánh tét', 'Món mặn', 'cái', 'Bánh chưng (Bắc) hay bánh tét (Trung, Nam) – món không thể thiếu ngày Tết.'),
(24, 'ca-chep', 'Cá chép sống', 'Lễ vật đặc biệt', 'con', 'Phương tiện đưa ông Táo về trời theo tín ngưỡng dân gian; sau lễ thả ra ao hồ.'),
(25, 'mu-ao-tao', 'Mũ áo ông Công ông Táo', 'Lễ vật đặc biệt', 'bộ', 'Bộ mũ áo dâng ông Táo trước khi lên chầu trời.'),
(26, 'che', 'Chè (chè trôi nước, chè đậu)', 'Món ngọt', 'chén', 'Món ngọt cúng, mong sự ngọt ngào, êm ấm.'),
(27, 'mon-chay', 'Bộ món chay (đậu hũ, rau củ, nấm)', 'Món chay', 'mâm', 'Mâm cúng chay thanh đạm, hợp với rằm, Vu Lan hoặc gia đình ăn chay.'),
(28, 'banh-bao-chay', 'Xôi chè, bánh chay', 'Món chay', 'đĩa', 'Món chay đơn giản thay cho món mặn.'),
(29, 'heo-quay', 'Heo quay', 'Món mặn', 'phần nhỏ', 'Thường có trong lễ khai trương, nhập trạch ở miền Nam – mong “hồng phát”.'),
(30, 'xoi-che-day-thang', 'Xôi chè đầy tháng (12 bà mụ)', 'Lễ vật đặc biệt', 'bộ', 'Lễ cúng 12 bà mụ và Đức Ông, cảm tạ đã nặn hình, che chở cho bé.'),
(31, 'nuoc-ngot', 'Nước ngọt, bia', 'Đồ cúng khô', 'lốc', 'Tùy nếp nhà, hay gặp ở mâm cúng khai trương.');
select setval(pg_get_serial_sequence('public.offering_items', 'id'), (select max(id) from public.offering_items));

-- price_reference (93)
insert into public.price_reference (id, item_id, region, price_low, price_mid, price_high, note, updated_at) values
(1, 1, 'bac', 15000, 25000, 45000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(2, 1, 'trung', 14000, 24000, 43000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(3, 1, 'nam', 15000, 25000, 45000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(4, 2, 'bac', 20000, 40000, 80000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(5, 2, 'trung', 19000, 38000, 76000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(6, 2, 'nam', 20000, 40000, 80000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(7, 3, 'bac', 40000, 70000, 120000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(8, 3, 'trung', 38000, 67000, 114000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(9, 3, 'nam', 40000, 70000, 120000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(10, 4, 'bac', 50000, 80000, 130000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(11, 4, 'trung', 48000, 76000, 124000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(12, 4, 'nam', 50000, 80000, 130000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(13, 5, 'bac', 60000, 100000, 160000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(14, 5, 'trung', 57000, 95000, 152000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(15, 5, 'nam', 60000, 100000, 160000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(16, 6, 'bac', 60000, 100000, 180000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(17, 6, 'trung', 57000, 95000, 171000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(18, 6, 'nam', 60000, 100000, 180000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(19, 7, 'bac', 120000, 200000, 350000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(20, 7, 'trung', 114000, 190000, 333000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(21, 7, 'nam', 120000, 200000, 350000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(22, 8, 'bac', 120000, 200000, 350000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(23, 8, 'trung', 114000, 190000, 333000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(24, 8, 'nam', 120000, 200000, 350000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(25, 9, 'bac', 100000, 180000, 300000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(26, 9, 'trung', 95000, 171000, 285000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(27, 9, 'nam', 100000, 180000, 300000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(28, 10, 'bac', 20000, 30000, 50000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(29, 10, 'trung', 19000, 29000, 48000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(30, 10, 'nam', 20000, 30000, 50000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(31, 11, 'bac', 30000, 60000, 120000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(32, 11, 'trung', 29000, 57000, 114000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(33, 11, 'nam', 30000, 60000, 120000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(34, 12, 'bac', 0, 0, 0, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(35, 12, 'trung', 0, 0, 0, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(36, 12, 'nam', 0, 0, 0, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(37, 13, 'bac', 10000, 15000, 25000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(38, 13, 'trung', 10000, 14000, 24000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(39, 13, 'nam', 10000, 15000, 25000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(40, 14, 'bac', 20000, 40000, 80000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(41, 14, 'trung', 19000, 38000, 76000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(42, 14, 'nam', 20000, 40000, 80000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(43, 15, 'bac', 30000, 60000, 120000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(44, 15, 'trung', 29000, 57000, 114000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(45, 15, 'nam', 30000, 60000, 120000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(46, 16, 'bac', 20000, 40000, 80000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(47, 16, 'trung', 19000, 38000, 76000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(48, 16, 'nam', 20000, 40000, 80000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(49, 17, 'bac', 40000, 60000, 90000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(50, 17, 'trung', 38000, 57000, 86000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(51, 17, 'nam', 40000, 60000, 90000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(52, 18, 'bac', 180000, 250000, 350000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(53, 18, 'trung', 171000, 238000, 333000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(54, 18, 'nam', 180000, 250000, 350000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(55, 19, 'bac', 90000, 120000, 160000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(56, 19, 'trung', 86000, 114000, 152000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(57, 19, 'nam', 90000, 120000, 160000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(58, 20, 'bac', 60000, 90000, 140000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(59, 20, 'trung', 57000, 86000, 133000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(60, 20, 'nam', 60000, 90000, 140000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(61, 21, 'bac', 40000, 70000, 120000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(62, 21, 'trung', 38000, 67000, 114000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(63, 21, 'nam', 40000, 70000, 120000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(64, 22, 'bac', 80000, 120000, 180000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(65, 22, 'trung', 76000, 114000, 171000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(66, 22, 'nam', 80000, 120000, 180000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(67, 23, 'bac', 60000, 100000, 150000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(68, 23, 'trung', 57000, 95000, 143000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(69, 23, 'nam', 60000, 100000, 150000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(70, 24, 'bac', 20000, 30000, 50000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(71, 24, 'trung', 19000, 29000, 48000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(72, 24, 'nam', 20000, 30000, 50000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(73, 25, 'bac', 30000, 50000, 90000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(74, 25, 'trung', 29000, 48000, 86000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(75, 25, 'nam', 30000, 50000, 90000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(76, 26, 'bac', 20000, 40000, 60000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(77, 26, 'trung', 19000, 38000, 57000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(78, 26, 'nam', 20000, 40000, 60000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(79, 27, 'bac', 150000, 250000, 400000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(80, 27, 'trung', 143000, 238000, 380000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(81, 27, 'nam', 150000, 250000, 400000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(82, 28, 'bac', 40000, 60000, 90000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(83, 28, 'trung', 38000, 57000, 86000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(84, 28, 'nam', 40000, 60000, 90000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(85, 29, 'bac', 200000, 350000, 600000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(86, 29, 'trung', 190000, 333000, 570000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(87, 29, 'nam', 200000, 350000, 600000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(88, 30, 'bac', 150000, 250000, 400000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(89, 30, 'trung', 143000, 238000, 380000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(90, 30, 'nam', 150000, 250000, 400000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(91, 31, 'bac', 40000, 60000, 100000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(92, 31, 'trung', 38000, 57000, 95000, 'Giá mẫu', '2026-11-15T08:00:00+07:00'),
(93, 31, 'nam', 40000, 60000, 100000, 'Giá mẫu', '2026-11-15T08:00:00+07:00');
select setval(pg_get_serial_sequence('public.price_reference', 'id'), (select max(id) from public.price_reference));

-- prayers (7)
insert into public.prayers (id, slug, title, occasion, region, content, source, status, updated_at) values
(1, 'van-khan-ngay-gio', 'Văn khấn ngày giỗ', 'Ngày giỗ', null, 'Nam mô A Di Đà Phật! (3 lần)

Con kính lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.
Con kính lạy các cụ Tổ khảo, Tổ tỷ, Hiển khảo, Hiển tỷ và chư vị Hương linh gia tiên nội ngoại.

Hôm nay là ngày {ngày} tháng {tháng} năm {năm}, nhân dịp ngày giỗ của {người được giỗ},
tín chủ con là {họ tên}, ngụ tại {địa chỉ},
thành tâm sửa biện hương hoa lễ vật, kính dâng trước án.

Cúi xin chư vị chứng giám lòng thành, phù hộ độ trì cho toàn gia an khang, mọi sự bình an.

Nam mô A Di Đà Phật! (3 lần)', 'Bản mẫu để minh họa cấu trúc – cần thay bằng bản văn khấn có nguồn đã được biên tập viên kiểm duyệt.', 'published', '2026-11-15T08:00:00+07:00'),
(2, 'van-khan-mung-mot-ram', 'Văn khấn mùng Một và ngày Rằm', 'Mùng Một & Rằm', null, 'Nam mô A Di Đà Phật! (3 lần)

Con kính lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.
Con kính lạy các cụ Tổ khảo, Tổ tỷ, Hiển khảo, Hiển tỷ và chư vị Hương linh gia tiên nội ngoại.

Hôm nay là ngày {ngày} tháng {tháng} năm {năm}, nhân dịp ngày {mùng Một / Rằm},
tín chủ con là {họ tên}, ngụ tại {địa chỉ},
thành tâm sửa biện hương hoa lễ vật, kính dâng trước án.

Cúi xin chư vị chứng giám lòng thành, phù hộ độ trì cho toàn gia an khang, mọi sự bình an.

Nam mô A Di Đà Phật! (3 lần)', 'Bản mẫu để minh họa cấu trúc – cần thay bằng bản văn khấn có nguồn đã được biên tập viên kiểm duyệt.', 'published', '2026-11-15T08:00:00+07:00'),
(3, 'van-khan-ong-tao', 'Văn khấn ông Công ông Táo', 'Lễ Tết truyền thống', null, 'Nam mô A Di Đà Phật! (3 lần)

Con kính lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.
Con kính lạy các cụ Tổ khảo, Tổ tỷ, Hiển khảo, Hiển tỷ và chư vị Hương linh gia tiên nội ngoại.

Hôm nay là ngày {ngày} tháng {tháng} năm {năm}, nhân dịp lễ tiễn ông Công ông Táo về trời,
tín chủ con là {họ tên}, ngụ tại {địa chỉ},
thành tâm sửa biện hương hoa lễ vật, kính dâng trước án.

Cúi xin chư vị chứng giám lòng thành, phù hộ độ trì cho toàn gia an khang, mọi sự bình an.

Nam mô A Di Đà Phật! (3 lần)', 'Bản mẫu để minh họa cấu trúc – cần thay bằng bản văn khấn có nguồn đã được biên tập viên kiểm duyệt.', 'published', '2026-11-15T08:00:00+07:00'),
(4, 'van-khan-giao-thua', 'Văn khấn Giao thừa', 'Lễ Tết truyền thống', null, 'Nam mô A Di Đà Phật! (3 lần)

Con kính lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.
Con kính lạy các cụ Tổ khảo, Tổ tỷ, Hiển khảo, Hiển tỷ và chư vị Hương linh gia tiên nội ngoại.

Hôm nay là ngày {ngày} tháng {tháng} năm {năm}, nhân dịp thời khắc Giao thừa năm mới,
tín chủ con là {họ tên}, ngụ tại {địa chỉ},
thành tâm sửa biện hương hoa lễ vật, kính dâng trước án.

Cúi xin chư vị chứng giám lòng thành, phù hộ độ trì cho toàn gia an khang, mọi sự bình an.

Nam mô A Di Đà Phật! (3 lần)', 'Bản mẫu để minh họa cấu trúc – cần thay bằng bản văn khấn có nguồn đã được biên tập viên kiểm duyệt.', 'published', '2026-11-15T08:00:00+07:00'),
(5, 'van-khan-nhap-trach', 'Văn khấn nhập trạch', 'Nhập trạch', null, 'Nam mô A Di Đà Phật! (3 lần)

Con kính lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.
Con kính lạy các cụ Tổ khảo, Tổ tỷ, Hiển khảo, Hiển tỷ và chư vị Hương linh gia tiên nội ngoại.

Hôm nay là ngày {ngày} tháng {tháng} năm {năm}, nhân dịp gia đình chuyển về nhà mới,
tín chủ con là {họ tên}, ngụ tại {địa chỉ},
thành tâm sửa biện hương hoa lễ vật, kính dâng trước án.

Cúi xin chư vị chứng giám lòng thành, phù hộ độ trì cho toàn gia an khang, mọi sự bình an.

Nam mô A Di Đà Phật! (3 lần)', 'Bản mẫu để minh họa cấu trúc – cần thay bằng bản văn khấn có nguồn đã được biên tập viên kiểm duyệt.', 'published', '2026-11-15T08:00:00+07:00'),
(6, 'van-khan-khai-truong', 'Văn khấn khai trương', 'Khai trương', null, 'Nam mô A Di Đà Phật! (3 lần)

Con kính lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.
Con kính lạy các cụ Tổ khảo, Tổ tỷ, Hiển khảo, Hiển tỷ và chư vị Hương linh gia tiên nội ngoại.

Hôm nay là ngày {ngày} tháng {tháng} năm {năm}, nhân dịp khai trương cửa hàng {tên cửa hàng},
tín chủ con là {họ tên}, ngụ tại {địa chỉ},
thành tâm sửa biện hương hoa lễ vật, kính dâng trước án.

Cúi xin chư vị chứng giám lòng thành, phù hộ độ trì cho toàn gia an khang, mọi sự bình an.

Nam mô A Di Đà Phật! (3 lần)', 'Bản mẫu để minh họa cấu trúc – cần thay bằng bản văn khấn có nguồn đã được biên tập viên kiểm duyệt.', 'published', '2026-11-15T08:00:00+07:00'),
(7, 'van-khan-day-thang', 'Văn khấn đầy tháng', 'Gia đình', null, 'Nam mô A Di Đà Phật! (3 lần)

Con kính lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.
Con kính lạy các cụ Tổ khảo, Tổ tỷ, Hiển khảo, Hiển tỷ và chư vị Hương linh gia tiên nội ngoại.

Hôm nay là ngày {ngày} tháng {tháng} năm {năm}, nhân dịp lễ đầy tháng của cháu {tên bé},
tín chủ con là {họ tên}, ngụ tại {địa chỉ},
thành tâm sửa biện hương hoa lễ vật, kính dâng trước án.

Cúi xin chư vị chứng giám lòng thành, phù hộ độ trì cho toàn gia an khang, mọi sự bình an.

Nam mô A Di Đà Phật! (3 lần)', 'Bản mẫu để minh họa cấu trúc – cần thay bằng bản văn khấn có nguồn đã được biên tập viên kiểm duyệt.', 'published', '2026-11-15T08:00:00+07:00');
select setval(pg_get_serial_sequence('public.prayers', 'id'), (select max(id) from public.prayers));

-- rituals (10)
insert into public.rituals (id, slug, name, category, recurrence, lunar_day, lunar_month, summary, meaning, time_note, faq, tray_layout, prayer_id, status, sources, updated_at) values
(1, 'cung-gio', 'Cúng giỗ (kỵ nhật)', 'Ngày giỗ', 'yearly', null, null, 'Lễ tưởng nhớ người thân đã khuất vào ngày mất theo âm lịch, dịp con cháu sum họp.', 'Giỗ là dịp con cháu tưởng nhớ công ơn người đã khuất, thường làm vào ngày mất theo âm lịch. Nhiều gia đình làm thêm lễ tiên thường vào chiều hôm trước để “mời” người đã khuất về dự giỗ. Quy mô mâm cỗ tùy điều kiện từng nhà; điều quan trọng là lòng thành.', 'Ngày mất theo âm lịch; thường cúng buổi trưa. Lễ tiên thường (nếu có) vào chiều hôm trước.', '[{"q":"Giỗ có bắt buộc làm đúng ngày không?","a":"Nhiều gia đình làm sớm hơn một vài ngày để con cháu về đông đủ; thường tránh làm muộn hơn ngày mất."},{"q":"Người mất vào tháng nhuận thì giỗ tháng nào?","a":"Phổ biến là giỗ vào tháng thường cùng số; ứng dụng sẽ hỏi bạn xác nhận."}]'::jsonb, 'Bát hương ở giữa, mâm ngũ quả bên trái nhìn từ ngoài vào, bình hoa bên phải; mâm cỗ đặt phía trước bát hương, đũa bát theo số người được mời.', 1, 'published', '[{"title":"Nội dung mẫu – chờ biên tập viên bổ sung nguồn","url":null}]'::jsonb, '2026-11-15T08:00:00+07:00'),
(2, 'mung-mot-ram', 'Cúng Mùng Một và ngày Rằm', 'Mùng Một & Rằm', 'monthly', 1, null, 'Lễ cúng gia tiên và thần linh đầu tháng (mùng 1) và giữa tháng (ngày 15) âm lịch.', 'Theo nếp nhiều gia đình, mùng Một và ngày Rằm là dịp thắp hương gia tiên, thần linh cầu bình an. Lễ thường đơn giản: hương, hoa, trái cây; nhiều nhà cúng chay.', 'Sáng sớm hoặc tối hôm trước ngày mùng 1 và ngày 15 âm lịch.', '[{"q":"Cúng Rằm nên chay hay mặn?","a":"Tùy nếp nhà; nhiều gia đình cúng chay hoặc chỉ hương hoa, trái cây."}]'::jsonb, 'Hoa và trái cây đặt hai bên bát hương; nếu có lễ mặn đặt phía trước.', 2, 'published', '[{"title":"Nội dung mẫu – chờ biên tập viên bổ sung nguồn","url":null}]'::jsonb, '2026-11-15T08:00:00+07:00'),
(3, 'ong-cong-ong-tao', 'Cúng ông Công ông Táo', 'Lễ Tết truyền thống', 'yearly', 23, 12, 'Lễ tiễn ông Táo về trời ngày 23 tháng Chạp, mở đầu chuỗi lễ đón Tết.', 'Theo tín ngưỡng dân gian, ông Công ông Táo coi sóc việc bếp núc, gia đạo và về trời báo cáo việc trong năm vào ngày 23 tháng Chạp. Gia đình cúng tiễn, thường kèm cá chép làm “phương tiện”, sau lễ thả cá ra ao hồ.', 'Ngày 23 tháng Chạp, thường trước 12 giờ trưa.', '[{"q":"Thả cá chép ở đâu?","a":"Ở ao, hồ sạch gần nhà; tránh thả cả túi ni lông xuống nước."}]'::jsonb, 'Mâm lễ đặt ở bàn thờ ông Táo hoặc gian bếp tùy nếp nhà; chậu cá đặt cạnh mâm.', 3, 'published', '[{"title":"Nội dung mẫu – chờ biên tập viên bổ sung nguồn","url":null}]'::jsonb, '2026-11-15T08:00:00+07:00'),
(4, 'cung-giao-thua', 'Cúng Giao thừa', 'Lễ Tết truyền thống', 'yearly', 30, 12, 'Lễ cúng thời khắc chuyển giao năm cũ sang năm mới, ngoài trời và trong nhà.', 'Giao thừa là thời khắc tiễn năm cũ, đón năm mới. Nhiều gia đình cúng hai lễ: ngoài trời (tiễn quan hành khiển năm cũ, đón quan năm mới) và trong nhà (gia tiên).', 'Đêm 30 (hoặc 29 nếu tháng Chạp thiếu) tháng Chạp, quanh 0 giờ.', '[{"q":"Tháng Chạp không có ngày 30 thì sao?","a":"Cúng vào đêm ngày cuối tháng (29)."}]'::jsonb, 'Mâm ngoài trời đặt trên bàn hướng ra ngoài; mâm trong nhà bày như cúng gia tiên.', 4, 'published', '[{"title":"Nội dung mẫu – chờ biên tập viên bổ sung nguồn","url":null}]'::jsonb, '2026-11-15T08:00:00+07:00'),
(5, 'ram-thang-gieng', 'Rằm tháng Giêng (Tết Nguyên tiêu)', 'Lễ Tết truyền thống', 'yearly', 15, 1, 'Ngày Rằm đầu tiên của năm mới, nhiều gia đình đi chùa và cúng tại nhà.', 'Dân gian có câu “Lễ Phật quanh năm không bằng Rằm tháng Giêng”. Gia đình thường cúng gia tiên, nhiều nhà cúng chay.', 'Ngày 15 tháng Giêng âm lịch (hoặc tối 14).', '[]'::jsonb, 'Bày như cúng Rằm thường, có thể thêm mâm cơm chay.', 2, 'published', '[{"title":"Nội dung mẫu – chờ biên tập viên bổ sung nguồn","url":null}]'::jsonb, '2026-11-15T08:00:00+07:00'),
(6, 'vu-lan', 'Lễ Vu Lan (Rằm tháng Bảy)', 'Lễ Tết truyền thống', 'yearly', 15, 7, 'Mùa báo hiếu cha mẹ, ông bà; dân gian còn cúng chúng sinh.', 'Vu Lan gắn với tích Mục Kiền Liên cứu mẹ, là dịp con cháu báo hiếu. Nhiều gia đình cúng gia tiên (thường chay) và cúng chúng sinh ngoài trời.', 'Ngày 15 tháng 7 âm lịch; cúng chúng sinh thường vào buổi chiều.', '[]'::jsonb, 'Mâm chay trong nhà; mâm chúng sinh ngoài cửa.', 2, 'published', '[{"title":"Nội dung mẫu – chờ biên tập viên bổ sung nguồn","url":null}]'::jsonb, '2026-11-15T08:00:00+07:00'),
(7, 'tet-doan-ngo', 'Tết Đoan Ngọ (mùng 5 tháng 5)', 'Lễ Tết truyền thống', 'yearly', 5, 5, 'Còn gọi là “Tết diệt sâu bọ”, ăn trái cây, rượu nếp.', 'Theo dân gian, giữa năm là lúc giao mùa, dễ sinh bệnh; ăn rượu nếp, trái cây chua để “diệt sâu bọ”. Gia đình thắp hương gia tiên.', 'Sáng mùng 5 tháng 5 âm lịch.', '[]'::jsonb, 'Đặt trái cây và rượu nếp trước bát hương.', 2, 'published', '[{"title":"Nội dung mẫu – chờ biên tập viên bổ sung nguồn","url":null}]'::jsonb, '2026-11-15T08:00:00+07:00'),
(8, 'nhap-trach', 'Lễ nhập trạch (về nhà mới)', 'Nhập trạch', 'once', null, null, 'Lễ cáo yết thần linh, gia tiên khi chuyển về nhà mới.', 'Lễ nhập trạch là lời “xin phép” thần linh nơi ở mới và mời gia tiên về cùng. Nhiều gia đình mang theo bếp lửa, gạo, muối, nước khi vào nhà mới như biểu tượng no đủ.', 'Ngày gia đình chọn để chuyển vào ở, thường buổi sáng.', '[{"q":"Ở nhà thuê có cần làm lễ không?","a":"Tùy gia đình; nhiều người làm lễ đơn giản với hương, hoa, trái cây."}]'::jsonb, 'Mâm lễ đặt giữa nhà, hướng ra cửa chính.', 5, 'published', '[{"title":"Nội dung mẫu – chờ biên tập viên bổ sung nguồn","url":null}]'::jsonb, '2026-11-15T08:00:00+07:00'),
(9, 'khai-truong', 'Lễ khai trương', 'Khai trương', 'once', null, null, 'Lễ cúng ngày đầu mở cửa hàng, công ty, mong buôn bán thuận lợi.', 'Lễ khai trương thường gồm cúng thần linh, thổ địa nơi kinh doanh. Mâm lễ miền Nam hay có heo quay với mong muốn làm ăn “hồng phát”.', 'Ngày khai trương, thường buổi sáng.', '[]'::jsonb, 'Mâm lễ đặt trang trọng gần lối vào, hướng ra ngoài.', 6, 'published', '[{"title":"Nội dung mẫu – chờ biên tập viên bổ sung nguồn","url":null}]'::jsonb, '2026-11-15T08:00:00+07:00'),
(10, 'day-thang', 'Cúng đầy tháng cho bé', 'Gia đình', 'once', null, null, 'Lễ cảm tạ 12 bà mụ và Đức Ông khi bé tròn một tháng tuổi.', 'Theo tín ngưỡng dân gian, 12 bà mụ dạy trẻ các kỹ năng đầu đời. Lễ đầy tháng là lời cảm tạ và cầu cho bé khỏe mạnh.', 'Khi bé tròn 1 tháng âm lịch (nhiều nơi bé gái làm sớm 2 ngày, bé trai sớm 1 ngày).', '[]'::jsonb, 'Mâm 12 bà mụ chia 12 phần nhỏ; mâm Đức Ông đặt riêng.', 7, 'published', '[{"title":"Nội dung mẫu – chờ biên tập viên bổ sung nguồn","url":null}]'::jsonb, '2026-11-15T08:00:00+07:00');
select setval(pg_get_serial_sequence('public.rituals', 'id'), (select max(id) from public.rituals));

-- ritual_variants (35)
insert into public.ritual_variants (id, ritual_id, region, diet, steps, notes) values
(1, 1, 'bac', 'man', '["Dọn dẹp, lau bàn thờ, thay nước, thay hoa.","Bày mâm ngũ quả, hoa và mâm cỗ lên bàn thờ.","Thắp nến và thắp hương (thường số lẻ: 1, 3 nén).","Người chủ lễ đọc văn khấn giỗ.","Chờ hết tuần hương, có thể rót thêm rượu, trà.","Hóa vàng (nếu gia đình có dùng), hạ lễ và cùng thụ lộc."]'::jsonb, null),
(2, 1, 'trung', 'man', '["Dọn dẹp, lau bàn thờ, thay nước, thay hoa.","Bày mâm ngũ quả, hoa và mâm cỗ lên bàn thờ.","Thắp nến và thắp hương (thường số lẻ: 1, 3 nén).","Người chủ lễ đọc văn khấn giỗ.","Chờ hết tuần hương, có thể rót thêm rượu, trà.","Hóa vàng (nếu gia đình có dùng), hạ lễ và cùng thụ lộc."]'::jsonb, null),
(3, 1, 'nam', 'man', '["Dọn dẹp, lau bàn thờ, thay nước, thay hoa.","Bày mâm ngũ quả, hoa và mâm cỗ lên bàn thờ.","Thắp nến và thắp hương (thường số lẻ: 1, 3 nén).","Người chủ lễ đọc văn khấn giỗ.","Chờ hết tuần hương, có thể rót thêm rượu, trà.","Hóa vàng (nếu gia đình có dùng), hạ lễ và cùng thụ lộc."]'::jsonb, null),
(4, 1, 'nam', 'chay', '["Dọn dẹp, lau bàn thờ, thay nước, thay hoa.","Bày mâm ngũ quả, hoa và mâm cỗ lên bàn thờ.","Thắp nến và thắp hương (thường số lẻ: 1, 3 nén).","Người chủ lễ đọc văn khấn giỗ.","Chờ hết tuần hương, có thể rót thêm rượu, trà.","Hóa vàng (nếu gia đình có dùng), hạ lễ và cùng thụ lộc."]'::jsonb, null),
(5, 2, 'bac', 'chay', '["Lau dọn bàn thờ, thay nước.","Bày hoa, trái cây, lễ vật.","Thắp nến, thắp hương.","Đọc văn khấn mùng Một / Rằm.","Chờ hết tuần hương rồi hạ lễ."]'::jsonb, null),
(6, 2, 'bac', 'man', '["Lau dọn bàn thờ, thay nước.","Bày hoa, trái cây, lễ vật.","Thắp nến, thắp hương.","Đọc văn khấn mùng Một / Rằm.","Chờ hết tuần hương rồi hạ lễ."]'::jsonb, null),
(7, 2, 'trung', 'chay', '["Lau dọn bàn thờ, thay nước.","Bày hoa, trái cây, lễ vật.","Thắp nến, thắp hương.","Đọc văn khấn mùng Một / Rằm.","Chờ hết tuần hương rồi hạ lễ."]'::jsonb, null),
(8, 2, 'nam', 'chay', '["Lau dọn bàn thờ, thay nước.","Bày hoa, trái cây, lễ vật.","Thắp nến, thắp hương.","Đọc văn khấn mùng Một / Rằm.","Chờ hết tuần hương rồi hạ lễ."]'::jsonb, null),
(9, 2, 'nam', 'man', '["Lau dọn bàn thờ, thay nước.","Bày hoa, trái cây, lễ vật.","Thắp nến, thắp hương.","Đọc văn khấn mùng Một / Rằm.","Chờ hết tuần hương rồi hạ lễ."]'::jsonb, null),
(10, 3, 'bac', 'man', '["Dọn dẹp gian bếp và bàn thờ.","Bày mũ áo, cá chép (để trong chậu nước), lễ vật.","Thắp hương, đọc văn khấn ông Công ông Táo.","Chờ hết tuần hương, hóa vàng và mũ áo (nếu dùng).","Thả cá chép ra ao hồ sạch."]'::jsonb, null),
(11, 3, 'bac', 'chay', '["Dọn dẹp gian bếp và bàn thờ.","Bày mũ áo, cá chép (để trong chậu nước), lễ vật.","Thắp hương, đọc văn khấn ông Công ông Táo.","Chờ hết tuần hương, hóa vàng và mũ áo (nếu dùng).","Thả cá chép ra ao hồ sạch."]'::jsonb, null),
(12, 3, 'trung', 'man', '["Dọn dẹp gian bếp và bàn thờ.","Bày mũ áo, cá chép (để trong chậu nước), lễ vật.","Thắp hương, đọc văn khấn ông Công ông Táo.","Chờ hết tuần hương, hóa vàng và mũ áo (nếu dùng).","Thả cá chép ra ao hồ sạch."]'::jsonb, null),
(13, 3, 'nam', 'man', '["Dọn dẹp gian bếp và bàn thờ.","Bày mũ áo, cá chép (để trong chậu nước), lễ vật.","Thắp hương, đọc văn khấn ông Công ông Táo.","Chờ hết tuần hương, hóa vàng và mũ áo (nếu dùng).","Thả cá chép ra ao hồ sạch."]'::jsonb, null),
(14, 4, 'bac', 'man', '["Chuẩn bị mâm lễ ngoài trời (sân, ban công) và mâm trong nhà.","Trước 0 giờ, thắp hương mâm ngoài trời, đọc văn khấn Giao thừa ngoài trời.","Sau đó thắp hương bàn thờ gia tiên, đọc văn khấn trong nhà.","Hóa vàng (nếu dùng), hạ lễ."]'::jsonb, null),
(15, 4, 'trung', 'man', '["Chuẩn bị mâm lễ ngoài trời (sân, ban công) và mâm trong nhà.","Trước 0 giờ, thắp hương mâm ngoài trời, đọc văn khấn Giao thừa ngoài trời.","Sau đó thắp hương bàn thờ gia tiên, đọc văn khấn trong nhà.","Hóa vàng (nếu dùng), hạ lễ."]'::jsonb, null),
(16, 4, 'nam', 'man', '["Chuẩn bị mâm lễ ngoài trời (sân, ban công) và mâm trong nhà.","Trước 0 giờ, thắp hương mâm ngoài trời, đọc văn khấn Giao thừa ngoài trời.","Sau đó thắp hương bàn thờ gia tiên, đọc văn khấn trong nhà.","Hóa vàng (nếu dùng), hạ lễ."]'::jsonb, null),
(17, 5, 'bac', 'chay', '["Dọn dẹp bàn thờ.","Bày lễ vật.","Thắp hương, đọc văn khấn Rằm tháng Giêng.","Hạ lễ."]'::jsonb, null),
(18, 5, 'bac', 'man', '["Dọn dẹp bàn thờ.","Bày lễ vật.","Thắp hương, đọc văn khấn Rằm tháng Giêng.","Hạ lễ."]'::jsonb, null),
(19, 5, 'trung', 'chay', '["Dọn dẹp bàn thờ.","Bày lễ vật.","Thắp hương, đọc văn khấn Rằm tháng Giêng.","Hạ lễ."]'::jsonb, null),
(20, 5, 'nam', 'chay', '["Dọn dẹp bàn thờ.","Bày lễ vật.","Thắp hương, đọc văn khấn Rằm tháng Giêng.","Hạ lễ."]'::jsonb, null),
(21, 6, 'bac', 'chay', '["Cúng gia tiên trong nhà (thường chay).","Buổi chiều cúng chúng sinh ngoài trời với cháo, bỏng, bánh kẹo (tùy nếp).","Hạ lễ, chia bánh kẹo."]'::jsonb, null),
(22, 6, 'trung', 'chay', '["Cúng gia tiên trong nhà (thường chay).","Buổi chiều cúng chúng sinh ngoài trời với cháo, bỏng, bánh kẹo (tùy nếp).","Hạ lễ, chia bánh kẹo."]'::jsonb, null),
(23, 6, 'nam', 'chay', '["Cúng gia tiên trong nhà (thường chay).","Buổi chiều cúng chúng sinh ngoài trời với cháo, bỏng, bánh kẹo (tùy nếp).","Hạ lễ, chia bánh kẹo."]'::jsonb, null),
(24, 7, 'bac', 'man', '["Bày trái cây, rượu nếp, bánh.","Thắp hương gia tiên.","Cả nhà dùng rượu nếp, trái cây."]'::jsonb, null),
(25, 7, 'trung', 'man', '["Bày trái cây, rượu nếp, bánh.","Thắp hương gia tiên.","Cả nhà dùng rượu nếp, trái cây."]'::jsonb, null),
(26, 7, 'nam', 'man', '["Bày trái cây, rượu nếp, bánh.","Thắp hương gia tiên.","Cả nhà dùng rượu nếp, trái cây."]'::jsonb, null),
(27, 8, 'bac', 'man', '["Mang theo bếp/lửa, gạo, muối, nước vào nhà trước.","Bày mâm lễ ở giữa nhà hoặc phòng khách.","Thắp hương, đọc văn khấn nhập trạch.","Đun nước pha trà, nấu nồi cơm đầu tiên (theo nếp nhiều nhà)."]'::jsonb, null),
(28, 8, 'trung', 'man', '["Mang theo bếp/lửa, gạo, muối, nước vào nhà trước.","Bày mâm lễ ở giữa nhà hoặc phòng khách.","Thắp hương, đọc văn khấn nhập trạch.","Đun nước pha trà, nấu nồi cơm đầu tiên (theo nếp nhiều nhà)."]'::jsonb, null),
(29, 8, 'nam', 'man', '["Mang theo bếp/lửa, gạo, muối, nước vào nhà trước.","Bày mâm lễ ở giữa nhà hoặc phòng khách.","Thắp hương, đọc văn khấn nhập trạch.","Đun nước pha trà, nấu nồi cơm đầu tiên (theo nếp nhiều nhà)."]'::jsonb, null),
(30, 9, 'bac', 'man', '["Bày mâm lễ trước cửa hoặc trong cửa hàng.","Thắp hương, đọc văn khấn khai trương.","Hóa vàng (nếu dùng), hạ lễ, mở cửa đón khách."]'::jsonb, null),
(31, 9, 'trung', 'man', '["Bày mâm lễ trước cửa hoặc trong cửa hàng.","Thắp hương, đọc văn khấn khai trương.","Hóa vàng (nếu dùng), hạ lễ, mở cửa đón khách."]'::jsonb, null),
(32, 9, 'nam', 'man', '["Bày mâm lễ trước cửa hoặc trong cửa hàng.","Thắp hương, đọc văn khấn khai trương.","Hóa vàng (nếu dùng), hạ lễ, mở cửa đón khách."]'::jsonb, null),
(33, 10, 'bac', 'man', '["Bày mâm lễ 12 bà mụ và mâm Đức Ông.","Thắp hương, đọc văn khấn đầy tháng.","Bế bé ra làm lễ, chia lộc cho khách."]'::jsonb, null),
(34, 10, 'trung', 'man', '["Bày mâm lễ 12 bà mụ và mâm Đức Ông.","Thắp hương, đọc văn khấn đầy tháng.","Bế bé ra làm lễ, chia lộc cho khách."]'::jsonb, null),
(35, 10, 'nam', 'man', '["Bày mâm lễ 12 bà mụ và mâm Đức Ông.","Thắp hương, đọc văn khấn đầy tháng.","Bế bé ra làm lễ, chia lộc cho khách."]'::jsonb, null);
select setval(pg_get_serial_sequence('public.ritual_variants', 'id'), (select max(id) from public.ritual_variants));

-- variant_items (323)
insert into public.variant_items (id, variant_id, item_id, necessity, qty, qty_mode, priority, substitute_item_id) values
(1, 1, 1, 'bat-buoc', 1, 'fixed', 1, null),
(2, 1, 2, 'bat-buoc', 1, 'fixed', 2, null),
(3, 1, 12, 'bat-buoc', 3, 'fixed', 3, null),
(4, 1, 3, 'bat-buoc', 1, 'fixed', 4, null),
(5, 1, 7, 'bat-buoc', 1, 'fixed', 5, null),
(6, 1, 18, 'bat-buoc', 1, 'per_tray', 6, 22),
(7, 1, 17, 'bat-buoc', 1, 'per_tray', 7, null),
(8, 1, 19, 'nen-co', 1, 'per_tray', 8, 20),
(9, 1, 20, 'nen-co', 1, 'per_tray', 9, null),
(10, 1, 21, 'nen-co', 1, 'per_tray', 10, null),
(11, 1, 11, 'nen-co', 1, 'fixed', 11, null),
(12, 1, 10, 'tuy-chon', 1, 'fixed', 12, null),
(13, 1, 16, 'tuy-chon', 1, 'fixed', 13, null),
(14, 2, 1, 'bat-buoc', 1, 'fixed', 1, null),
(15, 2, 2, 'bat-buoc', 1, 'fixed', 2, null),
(16, 2, 12, 'bat-buoc', 3, 'fixed', 3, null),
(17, 2, 3, 'bat-buoc', 1, 'fixed', 4, null),
(18, 2, 9, 'bat-buoc', 1, 'fixed', 5, null),
(19, 2, 18, 'bat-buoc', 1, 'per_tray', 6, 22),
(20, 2, 17, 'bat-buoc', 1, 'per_tray', 7, null),
(21, 2, 20, 'nen-co', 1, 'per_tray', 8, null),
(22, 2, 21, 'nen-co', 1, 'per_tray', 9, null),
(23, 2, 11, 'nen-co', 1, 'fixed', 10, null),
(24, 2, 10, 'tuy-chon', 1, 'fixed', 11, null),
(25, 2, 16, 'tuy-chon', 1, 'fixed', 12, null),
(26, 3, 1, 'bat-buoc', 1, 'fixed', 1, null),
(27, 3, 2, 'bat-buoc', 1, 'fixed', 2, null),
(28, 3, 12, 'bat-buoc', 3, 'fixed', 3, null),
(29, 3, 3, 'bat-buoc', 1, 'fixed', 4, null),
(30, 3, 8, 'bat-buoc', 1, 'fixed', 5, null),
(31, 3, 22, 'bat-buoc', 1, 'per_tray', 6, 18),
(32, 3, 17, 'bat-buoc', 1, 'per_tray', 7, null),
(33, 3, 20, 'nen-co', 1, 'per_tray', 8, null),
(34, 3, 21, 'nen-co', 1, 'per_tray', 9, null),
(35, 3, 26, 'tuy-chon', 1, 'per_tray', 10, null),
(36, 3, 11, 'nen-co', 1, 'fixed', 11, null),
(37, 3, 10, 'tuy-chon', 1, 'fixed', 12, null),
(38, 3, 16, 'tuy-chon', 1, 'fixed', 13, null),
(39, 4, 1, 'bat-buoc', 1, 'fixed', 1, null),
(40, 4, 2, 'bat-buoc', 1, 'fixed', 2, null),
(41, 4, 12, 'bat-buoc', 3, 'fixed', 3, null),
(42, 4, 4, 'bat-buoc', 1, 'fixed', 4, 3),
(43, 4, 8, 'bat-buoc', 1, 'fixed', 5, null),
(44, 4, 27, 'bat-buoc', 1, 'per_tray', 6, null),
(45, 4, 28, 'tuy-chon', 1, 'fixed', 7, null),
(46, 4, 26, 'tuy-chon', 1, 'per_tray', 8, null),
(47, 4, 14, 'nen-co', 1, 'fixed', 9, null),
(48, 4, 16, 'tuy-chon', 1, 'fixed', 10, null),
(49, 5, 1, 'bat-buoc', 1, 'fixed', 1, null),
(50, 5, 2, 'bat-buoc', 1, 'fixed', 2, null),
(51, 5, 12, 'bat-buoc', 3, 'fixed', 3, null),
(52, 5, 3, 'bat-buoc', 1, 'fixed', 4, null),
(53, 5, 7, 'bat-buoc', 1, 'fixed', 5, null),
(54, 5, 10, 'tuy-chon', 1, 'fixed', 6, null),
(55, 5, 15, 'tuy-chon', 1, 'fixed', 7, null),
(56, 6, 1, 'bat-buoc', 1, 'fixed', 1, null),
(57, 6, 2, 'bat-buoc', 1, 'fixed', 2, null),
(58, 6, 12, 'bat-buoc', 3, 'fixed', 3, null),
(59, 6, 3, 'bat-buoc', 1, 'fixed', 4, null),
(60, 6, 7, 'bat-buoc', 1, 'fixed', 5, null),
(61, 6, 17, 'nen-co', 1, 'per_tray', 6, null),
(62, 6, 18, 'nen-co', 1, 'per_tray', 7, 22),
(63, 6, 11, 'tuy-chon', 1, 'fixed', 8, null),
(64, 7, 1, 'bat-buoc', 1, 'fixed', 1, null),
(65, 7, 2, 'bat-buoc', 1, 'fixed', 2, null),
(66, 7, 12, 'bat-buoc', 3, 'fixed', 3, null),
(67, 7, 3, 'bat-buoc', 1, 'fixed', 4, null),
(68, 7, 9, 'bat-buoc', 1, 'fixed', 5, null),
(69, 7, 15, 'tuy-chon', 1, 'fixed', 6, null),
(70, 8, 1, 'bat-buoc', 1, 'fixed', 1, null),
(71, 8, 2, 'bat-buoc', 1, 'fixed', 2, null),
(72, 8, 12, 'bat-buoc', 3, 'fixed', 3, null),
(73, 8, 3, 'bat-buoc', 1, 'fixed', 4, null),
(74, 8, 8, 'bat-buoc', 1, 'fixed', 5, null),
(75, 8, 26, 'nen-co', 1, 'fixed', 6, null),
(76, 8, 15, 'tuy-chon', 1, 'fixed', 7, null),
(77, 9, 1, 'bat-buoc', 1, 'fixed', 1, null),
(78, 9, 2, 'bat-buoc', 1, 'fixed', 2, null),
(79, 9, 12, 'bat-buoc', 3, 'fixed', 3, null),
(80, 9, 3, 'bat-buoc', 1, 'fixed', 4, null),
(81, 9, 8, 'bat-buoc', 1, 'fixed', 5, null),
(82, 9, 17, 'nen-co', 1, 'per_tray', 6, null),
(83, 9, 22, 'nen-co', 1, 'per_tray', 7, 18),
(84, 9, 11, 'tuy-chon', 1, 'fixed', 8, null),
(85, 10, 1, 'bat-buoc', 1, 'fixed', 1, null),
(86, 10, 2, 'bat-buoc', 1, 'fixed', 2, null),
(87, 10, 12, 'bat-buoc', 3, 'fixed', 3, null),
(88, 10, 25, 'bat-buoc', 1, 'fixed', 4, null),
(89, 10, 24, 'bat-buoc', 3, 'fixed', 5, null),
(90, 10, 3, 'bat-buoc', 1, 'fixed', 6, null),
(91, 10, 7, 'nen-co', 1, 'fixed', 7, null),
(92, 10, 17, 'nen-co', 1, 'fixed', 8, null),
(93, 10, 18, 'nen-co', 1, 'fixed', 9, 22),
(94, 10, 11, 'tuy-chon', 1, 'fixed', 10, null),
(95, 10, 16, 'tuy-chon', 1, 'fixed', 11, null),
(96, 11, 1, 'bat-buoc', 1, 'fixed', 1, null),
(97, 11, 2, 'bat-buoc', 1, 'fixed', 2, null),
(98, 11, 12, 'bat-buoc', 3, 'fixed', 3, null),
(99, 11, 25, 'bat-buoc', 1, 'fixed', 4, null),
(100, 11, 24, 'bat-buoc', 3, 'fixed', 5, null),
(101, 11, 3, 'bat-buoc', 1, 'fixed', 6, null),
(102, 11, 7, 'nen-co', 1, 'fixed', 7, null),
(103, 11, 27, 'nen-co', 1, 'fixed', 8, null),
(104, 11, 16, 'tuy-chon', 1, 'fixed', 9, null),
(105, 12, 1, 'bat-buoc', 1, 'fixed', 1, null),
(106, 12, 2, 'bat-buoc', 1, 'fixed', 2, null),
(107, 12, 12, 'bat-buoc', 3, 'fixed', 3, null),
(108, 12, 25, 'bat-buoc', 1, 'fixed', 4, null),
(109, 12, 24, 'bat-buoc', 3, 'fixed', 5, null),
(110, 12, 3, 'bat-buoc', 1, 'fixed', 6, null),
(111, 12, 9, 'nen-co', 1, 'fixed', 7, null),
(112, 12, 17, 'nen-co', 1, 'fixed', 8, null),
(113, 12, 18, 'nen-co', 1, 'fixed', 9, 22),
(114, 12, 16, 'tuy-chon', 1, 'fixed', 10, null),
(115, 13, 1, 'bat-buoc', 1, 'fixed', 1, null),
(116, 13, 2, 'bat-buoc', 1, 'fixed', 2, null),
(117, 13, 12, 'bat-buoc', 3, 'fixed', 3, null),
(118, 13, 25, 'bat-buoc', 1, 'fixed', 4, null),
(119, 13, 24, 'bat-buoc', 3, 'fixed', 5, null),
(120, 13, 3, 'bat-buoc', 1, 'fixed', 6, null),
(121, 13, 8, 'nen-co', 1, 'fixed', 7, null),
(122, 13, 17, 'nen-co', 1, 'fixed', 8, null),
(123, 13, 22, 'nen-co', 1, 'fixed', 9, 18),
(124, 13, 26, 'tuy-chon', 1, 'fixed', 10, null),
(125, 13, 16, 'tuy-chon', 1, 'fixed', 11, null),
(126, 14, 1, 'bat-buoc', 1, 'fixed', 1, null),
(127, 14, 2, 'bat-buoc', 1, 'fixed', 2, null),
(128, 14, 12, 'bat-buoc', 3, 'fixed', 3, null),
(129, 14, 6, 'nen-co', 1, 'fixed', 4, 3),
(130, 14, 7, 'bat-buoc', 1, 'fixed', 5, null),
(131, 14, 23, 'bat-buoc', 1, 'fixed', 6, null),
(132, 14, 18, 'nen-co', 1, 'per_tray', 7, 22),
(133, 14, 17, 'nen-co', 1, 'per_tray', 8, null),
(134, 14, 19, 'nen-co', 1, 'per_tray', 9, 20),
(135, 14, 11, 'nen-co', 1, 'fixed', 10, null),
(136, 14, 10, 'tuy-chon', 1, 'fixed', 11, null),
(137, 14, 15, 'tuy-chon', 1, 'fixed', 12, null),
(138, 14, 16, 'tuy-chon', 1, 'fixed', 13, null),
(139, 15, 1, 'bat-buoc', 1, 'fixed', 1, null),
(140, 15, 2, 'bat-buoc', 1, 'fixed', 2, null),
(141, 15, 12, 'bat-buoc', 3, 'fixed', 3, null),
(142, 15, 3, 'nen-co', 1, 'fixed', 4, null),
(143, 15, 9, 'bat-buoc', 1, 'fixed', 5, null),
(144, 15, 23, 'bat-buoc', 1, 'fixed', 6, null),
(145, 15, 18, 'nen-co', 1, 'per_tray', 7, 22),
(146, 15, 17, 'nen-co', 1, 'per_tray', 8, null),
(147, 15, 11, 'nen-co', 1, 'fixed', 9, null),
(148, 15, 15, 'tuy-chon', 1, 'fixed', 10, null),
(149, 15, 16, 'tuy-chon', 1, 'fixed', 11, null),
(150, 16, 1, 'bat-buoc', 1, 'fixed', 1, null),
(151, 16, 2, 'bat-buoc', 1, 'fixed', 2, null),
(152, 16, 12, 'bat-buoc', 3, 'fixed', 3, null),
(153, 16, 3, 'nen-co', 1, 'fixed', 4, null),
(154, 16, 8, 'bat-buoc', 1, 'fixed', 5, null),
(155, 16, 23, 'bat-buoc', 1, 'fixed', 6, null),
(156, 16, 22, 'nen-co', 1, 'per_tray', 7, 18),
(157, 16, 17, 'nen-co', 1, 'per_tray', 8, null),
(158, 16, 11, 'nen-co', 1, 'fixed', 9, null),
(159, 16, 15, 'tuy-chon', 1, 'fixed', 10, null),
(160, 16, 16, 'tuy-chon', 1, 'fixed', 11, null),
(161, 17, 1, 'bat-buoc', 1, 'fixed', 1, null),
(162, 17, 2, 'bat-buoc', 1, 'fixed', 2, null),
(163, 17, 12, 'bat-buoc', 3, 'fixed', 3, null),
(164, 17, 5, 'nen-co', 1, 'fixed', 4, 3),
(165, 17, 7, 'bat-buoc', 1, 'fixed', 5, null),
(166, 17, 27, 'bat-buoc', 1, 'per_tray', 6, null),
(167, 17, 26, 'tuy-chon', 1, 'fixed', 7, null),
(168, 18, 1, 'bat-buoc', 1, 'fixed', 1, null),
(169, 18, 2, 'bat-buoc', 1, 'fixed', 2, null),
(170, 18, 12, 'bat-buoc', 3, 'fixed', 3, null),
(171, 18, 3, 'nen-co', 1, 'fixed', 4, null),
(172, 18, 7, 'bat-buoc', 1, 'fixed', 5, null),
(173, 18, 18, 'bat-buoc', 1, 'per_tray', 6, 22),
(174, 18, 17, 'nen-co', 1, 'per_tray', 7, null),
(175, 18, 19, 'nen-co', 1, 'per_tray', 8, 20),
(176, 18, 21, 'nen-co', 1, 'per_tray', 9, null),
(177, 19, 1, 'bat-buoc', 1, 'fixed', 1, null),
(178, 19, 2, 'bat-buoc', 1, 'fixed', 2, null),
(179, 19, 12, 'bat-buoc', 3, 'fixed', 3, null),
(180, 19, 3, 'nen-co', 1, 'fixed', 4, null),
(181, 19, 9, 'bat-buoc', 1, 'fixed', 5, null),
(182, 19, 27, 'bat-buoc', 1, 'per_tray', 6, null),
(183, 19, 26, 'tuy-chon', 1, 'fixed', 7, null),
(184, 20, 1, 'bat-buoc', 1, 'fixed', 1, null),
(185, 20, 2, 'bat-buoc', 1, 'fixed', 2, null),
(186, 20, 12, 'bat-buoc', 3, 'fixed', 3, null),
(187, 20, 5, 'nen-co', 1, 'fixed', 4, 3),
(188, 20, 8, 'bat-buoc', 1, 'fixed', 5, null),
(189, 20, 27, 'bat-buoc', 1, 'per_tray', 6, null),
(190, 20, 26, 'tuy-chon', 1, 'fixed', 7, null),
(191, 21, 1, 'bat-buoc', 1, 'fixed', 1, null),
(192, 21, 2, 'bat-buoc', 1, 'fixed', 2, null),
(193, 21, 12, 'bat-buoc', 3, 'fixed', 3, null),
(194, 21, 5, 'bat-buoc', 1, 'fixed', 4, 3),
(195, 21, 7, 'nen-co', 1, 'fixed', 5, null),
(196, 21, 27, 'bat-buoc', 1, 'per_tray', 6, null),
(197, 21, 26, 'nen-co', 1, 'fixed', 7, null),
(198, 21, 15, 'tuy-chon', 1, 'fixed', 8, null),
(199, 22, 1, 'bat-buoc', 1, 'fixed', 1, null),
(200, 22, 2, 'bat-buoc', 1, 'fixed', 2, null),
(201, 22, 12, 'bat-buoc', 3, 'fixed', 3, null),
(202, 22, 5, 'bat-buoc', 1, 'fixed', 4, 3),
(203, 22, 9, 'nen-co', 1, 'fixed', 5, null),
(204, 22, 27, 'bat-buoc', 1, 'per_tray', 6, null),
(205, 22, 26, 'nen-co', 1, 'fixed', 7, null),
(206, 22, 15, 'tuy-chon', 1, 'fixed', 8, null),
(207, 23, 1, 'bat-buoc', 1, 'fixed', 1, null),
(208, 23, 2, 'bat-buoc', 1, 'fixed', 2, null),
(209, 23, 12, 'bat-buoc', 3, 'fixed', 3, null),
(210, 23, 5, 'bat-buoc', 1, 'fixed', 4, 3),
(211, 23, 8, 'nen-co', 1, 'fixed', 5, null),
(212, 23, 27, 'bat-buoc', 1, 'per_tray', 6, null),
(213, 23, 26, 'nen-co', 1, 'fixed', 7, null),
(214, 23, 15, 'tuy-chon', 1, 'fixed', 8, null),
(215, 24, 1, 'bat-buoc', 1, 'fixed', 1, null),
(216, 24, 2, 'bat-buoc', 1, 'fixed', 2, null),
(217, 24, 12, 'bat-buoc', 3, 'fixed', 3, null),
(218, 24, 3, 'nen-co', 1, 'fixed', 4, null),
(219, 24, 7, 'bat-buoc', 1, 'fixed', 5, null),
(220, 24, 17, 'tuy-chon', 1, 'fixed', 6, null),
(221, 24, 26, 'nen-co', 1, 'fixed', 7, null),
(222, 24, 15, 'tuy-chon', 1, 'fixed', 8, null),
(223, 25, 1, 'bat-buoc', 1, 'fixed', 1, null),
(224, 25, 2, 'bat-buoc', 1, 'fixed', 2, null),
(225, 25, 12, 'bat-buoc', 3, 'fixed', 3, null),
(226, 25, 3, 'nen-co', 1, 'fixed', 4, null),
(227, 25, 9, 'bat-buoc', 1, 'fixed', 5, null),
(228, 25, 26, 'nen-co', 1, 'fixed', 6, null),
(229, 25, 15, 'tuy-chon', 1, 'fixed', 7, null),
(230, 26, 1, 'bat-buoc', 1, 'fixed', 1, null),
(231, 26, 2, 'bat-buoc', 1, 'fixed', 2, null),
(232, 26, 12, 'bat-buoc', 3, 'fixed', 3, null),
(233, 26, 3, 'nen-co', 1, 'fixed', 4, null),
(234, 26, 8, 'bat-buoc', 1, 'fixed', 5, null),
(235, 26, 26, 'nen-co', 1, 'fixed', 6, null),
(236, 26, 15, 'tuy-chon', 1, 'fixed', 7, null),
(237, 27, 1, 'bat-buoc', 1, 'fixed', 1, null),
(238, 27, 2, 'bat-buoc', 1, 'fixed', 2, null),
(239, 27, 12, 'bat-buoc', 3, 'fixed', 3, null),
(240, 27, 3, 'bat-buoc', 1, 'fixed', 4, null),
(241, 27, 7, 'bat-buoc', 1, 'fixed', 5, null),
(242, 27, 13, 'bat-buoc', 1, 'fixed', 6, null),
(243, 27, 17, 'nen-co', 1, 'fixed', 7, null),
(244, 27, 18, 'nen-co', 1, 'fixed', 8, 22),
(245, 27, 11, 'nen-co', 1, 'fixed', 9, null),
(246, 27, 10, 'tuy-chon', 1, 'fixed', 10, null),
(247, 27, 16, 'tuy-chon', 1, 'fixed', 11, null),
(248, 28, 1, 'bat-buoc', 1, 'fixed', 1, null),
(249, 28, 2, 'bat-buoc', 1, 'fixed', 2, null),
(250, 28, 12, 'bat-buoc', 3, 'fixed', 3, null),
(251, 28, 3, 'bat-buoc', 1, 'fixed', 4, null),
(252, 28, 9, 'bat-buoc', 1, 'fixed', 5, null),
(253, 28, 13, 'bat-buoc', 1, 'fixed', 6, null),
(254, 28, 17, 'nen-co', 1, 'fixed', 7, null),
(255, 28, 18, 'nen-co', 1, 'fixed', 8, 22),
(256, 28, 11, 'nen-co', 1, 'fixed', 9, null),
(257, 28, 16, 'tuy-chon', 1, 'fixed', 10, null),
(258, 29, 1, 'bat-buoc', 1, 'fixed', 1, null),
(259, 29, 2, 'bat-buoc', 1, 'fixed', 2, null),
(260, 29, 12, 'bat-buoc', 3, 'fixed', 3, null),
(261, 29, 3, 'bat-buoc', 1, 'fixed', 4, null),
(262, 29, 8, 'bat-buoc', 1, 'fixed', 5, null),
(263, 29, 13, 'bat-buoc', 1, 'fixed', 6, null),
(264, 29, 17, 'nen-co', 1, 'fixed', 7, null),
(265, 29, 29, 'tuy-chon', 1, 'fixed', 8, 18),
(266, 29, 11, 'nen-co', 1, 'fixed', 9, null),
(267, 29, 16, 'tuy-chon', 1, 'fixed', 10, null),
(268, 30, 1, 'bat-buoc', 1, 'fixed', 1, null),
(269, 30, 2, 'bat-buoc', 1, 'fixed', 2, null),
(270, 30, 12, 'bat-buoc', 3, 'fixed', 3, null),
(271, 30, 6, 'bat-buoc', 1, 'fixed', 4, 3),
(272, 30, 7, 'bat-buoc', 1, 'fixed', 5, null),
(273, 30, 13, 'bat-buoc', 1, 'fixed', 6, null),
(274, 30, 17, 'nen-co', 1, 'fixed', 7, null),
(275, 30, 18, 'nen-co', 1, 'fixed', 8, 22),
(276, 30, 11, 'nen-co', 1, 'fixed', 9, null),
(277, 30, 10, 'tuy-chon', 1, 'fixed', 10, null),
(278, 30, 31, 'tuy-chon', 1, 'fixed', 11, null),
(279, 30, 16, 'tuy-chon', 1, 'fixed', 12, null),
(280, 31, 1, 'bat-buoc', 1, 'fixed', 1, null),
(281, 31, 2, 'bat-buoc', 1, 'fixed', 2, null),
(282, 31, 12, 'bat-buoc', 3, 'fixed', 3, null),
(283, 31, 6, 'bat-buoc', 1, 'fixed', 4, 3),
(284, 31, 9, 'bat-buoc', 1, 'fixed', 5, null),
(285, 31, 13, 'bat-buoc', 1, 'fixed', 6, null),
(286, 31, 17, 'nen-co', 1, 'fixed', 7, null),
(287, 31, 18, 'nen-co', 1, 'fixed', 8, 22),
(288, 31, 11, 'nen-co', 1, 'fixed', 9, null),
(289, 31, 16, 'tuy-chon', 1, 'fixed', 10, null),
(290, 32, 1, 'bat-buoc', 1, 'fixed', 1, null),
(291, 32, 2, 'bat-buoc', 1, 'fixed', 2, null),
(292, 32, 12, 'bat-buoc', 3, 'fixed', 3, null),
(293, 32, 6, 'bat-buoc', 1, 'fixed', 4, 3),
(294, 32, 8, 'bat-buoc', 1, 'fixed', 5, null),
(295, 32, 13, 'bat-buoc', 1, 'fixed', 6, null),
(296, 32, 17, 'nen-co', 1, 'fixed', 7, null),
(297, 32, 29, 'nen-co', 1, 'fixed', 8, 18),
(298, 32, 11, 'nen-co', 1, 'fixed', 9, null),
(299, 32, 31, 'tuy-chon', 1, 'fixed', 10, null),
(300, 32, 16, 'tuy-chon', 1, 'fixed', 11, null),
(301, 33, 1, 'bat-buoc', 1, 'fixed', 1, null),
(302, 33, 2, 'bat-buoc', 1, 'fixed', 2, null),
(303, 33, 12, 'bat-buoc', 3, 'fixed', 3, null),
(304, 33, 30, 'bat-buoc', 1, 'fixed', 4, null),
(305, 33, 3, 'bat-buoc', 1, 'fixed', 5, null),
(306, 33, 7, 'nen-co', 1, 'fixed', 6, null),
(307, 33, 18, 'nen-co', 1, 'fixed', 7, 22),
(308, 33, 10, 'tuy-chon', 1, 'fixed', 8, null),
(309, 34, 1, 'bat-buoc', 1, 'fixed', 1, null),
(310, 34, 2, 'bat-buoc', 1, 'fixed', 2, null),
(311, 34, 12, 'bat-buoc', 3, 'fixed', 3, null),
(312, 34, 30, 'bat-buoc', 1, 'fixed', 4, null),
(313, 34, 3, 'bat-buoc', 1, 'fixed', 5, null),
(314, 34, 9, 'nen-co', 1, 'fixed', 6, null),
(315, 34, 18, 'nen-co', 1, 'fixed', 7, 22),
(316, 35, 1, 'bat-buoc', 1, 'fixed', 1, null),
(317, 35, 2, 'bat-buoc', 1, 'fixed', 2, null),
(318, 35, 12, 'bat-buoc', 3, 'fixed', 3, null),
(319, 35, 30, 'bat-buoc', 1, 'fixed', 4, null),
(320, 35, 3, 'bat-buoc', 1, 'fixed', 5, null),
(321, 35, 8, 'nen-co', 1, 'fixed', 6, null),
(322, 35, 29, 'tuy-chon', 1, 'fixed', 7, 18),
(323, 35, 15, 'tuy-chon', 1, 'fixed', 8, null);
select setval(pg_get_serial_sequence('public.variant_items', 'id'), (select max(id) from public.variant_items));

-- articles (4)
insert into public.articles (id, slug, title, category, excerpt, body, author, sources, status, sponsored, published_at, updated_at) values
(1, 'mam-ngu-qua-ba-mien', 'Mâm ngũ quả ba miền khác nhau thế nào?', 'Phong tục vùng miền', 'Cùng là mâm ngũ quả nhưng mỗi miền chọn loại quả khác nhau, gửi gắm những mong ước riêng.', 'Mâm ngũ quả là lễ vật quen thuộc trên bàn thờ ngày Tết và các dịp lễ. “Ngũ” gắn với ngũ hành, nhưng trên thực tế số loại quả không nhất thiết đúng năm.

Miền Bắc thường bày nải chuối xanh đỡ lấy bưởi, cam, quýt, hồng, phật thủ – hình ảnh đôi bàn tay nâng đỡ.

Miền Nam chuộng mãng cầu, dừa, đu đủ, xoài, sung, đọc chệch thành “cầu vừa đủ xài”, và thường kiêng chuối vì “chúi”.

Miền Trung không quá câu nệ, chọn quả theo mùa và sẵn có tại địa phương.

Điều quan trọng nhất vẫn là trái cây tươi, sạch và lòng thành của gia đình.', 'Ban biên tập (mẫu)', '[]'::jsonb, 'published', false, '2026-11-15T08:00:00+07:00', '2026-11-15T08:00:00+07:00'),
(2, 'vi-sao-gio-theo-am-lich', 'Vì sao ngày giỗ tính theo âm lịch?', 'Ý nghĩa nghi lễ', 'Ngày giỗ hầu như luôn tính theo âm lịch, nên mỗi năm rơi vào một ngày dương khác nhau.', 'Phần lớn nghi lễ truyền thống của người Việt gắn với lịch âm, vốn theo chu kỳ trăng và gắn với nông lịch.

Vì một năm âm lịch ngắn hơn năm dương khoảng 11 ngày, ngày giỗ mỗi năm rơi vào một ngày dương khác nhau – đây là lý do nhiều người hay quên.

Một số năm có tháng nhuận (13 tháng). Khi đó gia đình cần thống nhất giỗ vào tháng nào; cách phổ biến là giỗ vào tháng thường.

Lịch nghi lễ trong ứng dụng tự tính ngày dương hằng năm và nhắc trước để bạn kịp chuẩn bị.', 'Ban biên tập (mẫu)', '[]'::jsonb, 'published', false, '2026-11-15T08:00:00+07:00', '2026-11-15T08:00:00+07:00'),
(3, 'thang-nhuan-va-ngay-gio', 'Tháng nhuận và ngày giỗ: những điều nên biết', 'Ý nghĩa nghi lễ', 'Năm có tháng nhuận khiến nhiều gia đình bối rối khi chọn ngày giỗ. Dưới đây là các cách làm phổ biến.', 'Âm lịch Việt Nam thêm một tháng nhuận khoảng 7 lần trong 19 năm để khớp với mùa.

Nếu người thân mất vào tháng thường, giỗ hằng năm vẫn theo tháng đó, kể cả năm có tháng nhuận trùng số.

Nếu người thân mất vào tháng nhuận, nhiều gia đình giỗ vào tháng thường cùng số ở các năm sau.

Mỗi gia đình có thể có nếp riêng; ứng dụng sẽ hỏi bạn xác nhận và ghi nhớ lựa chọn.', 'Ban biên tập (mẫu)', '[]'::jsonb, 'published', false, '2026-11-15T08:00:00+07:00', '2026-11-15T08:00:00+07:00'),
(4, 'nhap-trach-gon-nhe', 'Chuẩn bị lễ nhập trạch gọn nhẹ cho người trẻ', 'Câu chuyện gia đình', 'Chuyển nhà đã mệt, lễ nhập trạch có thể đơn giản mà vẫn đủ ý nghĩa.', 'Nhiều bạn trẻ thuê nhà hoặc mua căn hộ đầu tiên và băn khoăn có cần làm lễ nhập trạch.

Một mâm lễ đơn giản gồm hương, hoa, trái cây, gạo, muối và nước sạch đã đủ thể hiện lòng thành.

Theo nếp nhiều nhà, khi vào nhà mới nên đun nước pha trà và nấu nồi cơm đầu tiên – mong cuộc sống ấm no.

Hãy dùng công cụ lập kế hoạch để có danh sách lễ vật vừa với ngân sách của bạn.', 'Ban biên tập (mẫu)', '[]'::jsonb, 'published', false, '2026-11-15T08:00:00+07:00', '2026-11-15T08:00:00+07:00');
select setval(pg_get_serial_sequence('public.articles', 'id'), (select max(id) from public.articles));

-- suppliers (8)
insert into public.suppliers (id, slug, name, type, province, district, address, lat, lng, phone, zalo, website, opening_hours, delivery_area, product_groups, verified, verified_at, status, description) values
(1, 'tiem-hoa-sen-hong', 'Tiệm hoa Sen Hồng (mẫu)', 'Tiệm hoa', 'TP. Hồ Chí Minh', 'Quận 3', '12 đường Mẫu, Quận 3', 10.7829, 106.6869, '0900000001', '0900000001', null, '{"mon_sat":"06:30–20:00","sun":"07:00–18:00","holiday":"Mở sớm từ 5:30 ngày Rằm, mùng Một"}'::jsonb, 'Quận 1, 3, 10, Phú Nhuận', array['Hoa']::text[], true, '2026-11-15T08:00:00+07:00', 'approved', 'Cửa hàng mẫu để minh họa – không phải cửa hàng thật.'),
(2, 'mam-cung-an-binh', 'Mâm cúng An Bình (mẫu)', 'Mâm cúng trọn gói', 'TP. Hồ Chí Minh', 'Bình Thạnh', '45 đường Mẫu, Bình Thạnh', 10.8106, 106.7091, '0900000002', '0900000002', null, '{"mon_sat":"06:30–20:00","sun":"07:00–18:00","holiday":"Mở sớm từ 5:30 ngày Rằm, mùng Một"}'::jsonb, 'Toàn TP. Hồ Chí Minh (phí theo khoảng cách)', array['Mâm cúng','Món mặn','Món chay']::text[], true, '2026-11-15T08:00:00+07:00', 'approved', 'Cửa hàng mẫu để minh họa – không phải cửa hàng thật.'),
(3, 'trai-cay-mien-tay', 'Trái cây Miền Tây (mẫu)', 'Trái cây', 'TP. Hồ Chí Minh', 'Quận 10', '8 đường Mẫu, Quận 10', 10.7731, 106.6676, '0900000003', '0900000003', null, '{"mon_sat":"06:30–20:00","sun":"07:00–18:00","holiday":"Mở sớm từ 5:30 ngày Rằm, mùng Một"}'::jsonb, 'Quận 10, 11, Tân Bình', array['Trái cây']::text[], true, '2026-11-15T08:00:00+07:00', 'approved', 'Cửa hàng mẫu để minh họa – không phải cửa hàng thật.'),
(4, 'do-tho-phuc-loc', 'Đồ thờ Phúc Lộc (mẫu)', 'Đồ thờ, hương nến', 'TP. Hồ Chí Minh', 'Quận 5', '101 đường Mẫu, Quận 5', 10.7546, 106.6631, '0900000004', '0900000004', null, '{"mon_sat":"06:30–20:00","sun":"07:00–18:00","holiday":"Mở sớm từ 5:30 ngày Rằm, mùng Một"}'::jsonb, 'Không giao hàng', array['Hương đèn','Đồ cúng khô']::text[], false, null, 'approved', 'Cửa hàng mẫu để minh họa – không phải cửa hàng thật.'),
(5, 'hoa-tuoi-hang-ma', 'Hoa tươi Hàng Mã (mẫu)', 'Tiệm hoa', 'Hà Nội', 'Hoàn Kiếm', '20 phố Mẫu, Hoàn Kiếm', 21.0365, 105.8489, '0900000005', '0900000005', null, '{"mon_sat":"06:30–20:00","sun":"07:00–18:00","holiday":"Mở sớm từ 5:30 ngày Rằm, mùng Một"}'::jsonb, 'Hoàn Kiếm, Ba Đình, Đống Đa', array['Hoa']::text[], true, '2026-11-15T08:00:00+07:00', 'approved', 'Cửa hàng mẫu để minh họa – không phải cửa hàng thật.'),
(6, 'co-ba-cau-giay', 'Cỗ cúng Cầu Giấy (mẫu)', 'Mâm cúng trọn gói', 'Hà Nội', 'Cầu Giấy', '7 ngõ Mẫu, Cầu Giấy', 21.0333, 105.7942, '0900000006', '0900000006', null, '{"mon_sat":"06:30–20:00","sun":"07:00–18:00","holiday":"Mở sớm từ 5:30 ngày Rằm, mùng Một"}'::jsonb, 'Nội thành Hà Nội', array['Mâm cúng','Món mặn']::text[], true, '2026-11-15T08:00:00+07:00', 'approved', 'Cửa hàng mẫu để minh họa – không phải cửa hàng thật.'),
(7, 'cho-que-dong-da', 'Chợ quê Đống Đa (mẫu)', 'Trái cây', 'Hà Nội', 'Đống Đa', '55 phố Mẫu, Đống Đa', 21.0181, 105.8292, '0900000007', '0900000007', null, '{"mon_sat":"06:30–20:00","sun":"07:00–18:00","holiday":"Mở sớm từ 5:30 ngày Rằm, mùng Một"}'::jsonb, 'Đống Đa, Hai Bà Trưng', array['Trái cây','Đồ cúng khô']::text[], false, null, 'approved', 'Cửa hàng mẫu để minh họa – không phải cửa hàng thật.'),
(8, 'le-vat-song-han', 'Lễ vật Sông Hàn (mẫu)', 'Mâm cúng trọn gói', 'Đà Nẵng', 'Hải Châu', '3 đường Mẫu, Hải Châu', 16.0678, 108.2208, '0900000008', '0900000008', null, '{"mon_sat":"06:30–20:00","sun":"07:00–18:00","holiday":"Mở sớm từ 5:30 ngày Rằm, mùng Một"}'::jsonb, 'Hải Châu, Thanh Khê', array['Mâm cúng','Trái cây','Hoa']::text[], true, '2026-11-15T08:00:00+07:00', 'approved', 'Cửa hàng mẫu để minh họa – không phải cửa hàng thật.');
select setval(pg_get_serial_sequence('public.suppliers', 'id'), (select max(id) from public.suppliers));

-- supplier_products (34)
insert into public.supplier_products (id, supplier_id, item_id, name, kind, price_low, price_high, unit, components, serves, diet, in_stock, status) values
(1, 1, 3, 'Hoa cúc vàng', 'item', 65000, null, 'bó', null, null, null, true, 'approved'),
(2, 1, 4, 'Hoa huệ trắng', 'item', 75000, null, 'bó', null, null, null, true, 'approved'),
(3, 1, 5, 'Hoa sen', 'item', 95000, null, 'bó', null, null, null, true, 'approved'),
(4, 1, 6, 'Hoa lay ơn', 'item', 90000, null, 'bó', null, null, null, true, 'approved'),
(5, 2, 17, 'Xôi (xôi gấc / xôi đậu)', 'item', 55000, null, 'đĩa', null, null, null, true, 'approved'),
(6, 2, 22, 'Thịt kho (hột vịt)', 'item', 110000, null, 'nồi nhỏ', null, null, null, true, 'approved'),
(7, 2, 26, 'Chè (chè trôi nước, chè đậu)', 'item', 35000, null, 'chén', null, null, null, true, 'approved'),
(8, 2, 27, 'Bộ món chay (đậu hũ, rau củ, nấm)', 'item', 230000, null, 'mâm', null, null, null, true, 'approved'),
(9, 2, 29, 'Heo quay', 'item', 320000, null, 'phần nhỏ', null, null, null, true, 'approved'),
(10, 2, null, 'Mâm cúng giỗ miền Nam 6 người', 'tray', 650000, null, 'mâm', 'Xôi, thịt kho hột vịt, chả giò, canh khổ qua, chè, mâm ngũ quả', 6, 'man', true, 'approved'),
(11, 2, null, 'Mâm cúng chay Rằm', 'tray', 380000, null, 'mâm', 'Đậu hũ, nấm xào, canh rau củ, xôi, chè', 4, 'chay', true, 'approved'),
(12, 3, 8, 'Mâm ngũ quả (kiểu Nam)', 'item', 190000, null, 'mâm', null, null, null, true, 'approved'),
(13, 3, 10, 'Trầu cau', 'item', 25000, null, 'đĩa', null, null, null, true, 'approved'),
(14, 4, 1, 'Hương (nhang)', 'item', 25000, null, 'bó', null, null, null, true, 'approved'),
(15, 4, 2, 'Nến hoặc đèn dầu', 'item', 35000, null, 'cặp', null, null, null, true, 'approved'),
(16, 4, 16, 'Giấy tiền vàng mã', 'item', 35000, null, 'bộ', null, null, null, true, 'approved'),
(17, 4, 25, 'Mũ áo ông Công ông Táo', 'item', 45000, null, 'bộ', null, null, null, true, 'approved'),
(18, 4, 14, 'Trà (chè)', 'item', 40000, null, 'gói', null, null, null, true, 'approved'),
(19, 5, 3, 'Hoa cúc vàng', 'item', 70000, null, 'bó', null, null, null, true, 'approved'),
(20, 5, 6, 'Hoa lay ơn', 'item', 100000, null, 'bó', null, null, null, true, 'approved'),
(21, 5, 4, 'Hoa huệ trắng', 'item', 85000, null, 'bó', null, null, null, true, 'approved'),
(22, 6, 18, 'Gà luộc', 'item', 260000, null, 'con', null, null, null, true, 'approved'),
(23, 6, 17, 'Xôi (xôi gấc / xôi đậu)', 'item', 60000, null, 'đĩa', null, null, null, true, 'approved'),
(24, 6, 19, 'Giò lụa', 'item', 125000, null, 'khoanh 0,5 kg', null, null, null, true, 'approved'),
(25, 6, 20, 'Nem rán / chả giò', 'item', 90000, null, 'đĩa', null, null, null, true, 'approved'),
(26, 6, 23, 'Bánh chưng / bánh tét', 'item', 100000, null, 'cái', null, null, null, true, 'approved'),
(27, 6, null, 'Mâm cỗ giỗ miền Bắc 6 người', 'tray', 900000, null, 'mâm', 'Gà luộc, xôi gấc, giò lụa, nem rán, canh măng, mâm ngũ quả', 6, 'man', true, 'approved'),
(28, 7, 7, 'Mâm ngũ quả (kiểu Bắc)', 'item', 210000, null, 'mâm', null, null, null, true, 'approved'),
(29, 7, 10, 'Trầu cau', 'item', 30000, null, 'đĩa', null, null, null, true, 'approved'),
(30, 7, 24, 'Cá chép sống', 'item', 30000, null, 'con', null, null, null, true, 'approved'),
(31, 8, 9, 'Mâm ngũ quả (kiểu Trung)', 'item', 170000, null, 'mâm', null, null, null, true, 'approved'),
(32, 8, 3, 'Hoa cúc vàng', 'item', 60000, null, 'bó', null, null, null, true, 'approved'),
(33, 8, 17, 'Xôi (xôi gấc / xôi đậu)', 'item', 50000, null, 'đĩa', null, null, null, true, 'approved'),
(34, 8, 18, 'Gà luộc', 'item', 230000, null, 'con', null, null, null, true, 'approved');
select setval(pg_get_serial_sequence('public.supplier_products', 'id'), (select max(id) from public.supplier_products));

-- ai_answers (3)
insert into public.ai_answers (id, question, normalized_question, cache_key, intent, answer, answer_text, sources, source_versions, no_source, status, provider, hit_count, not_helpful) values
(1, 'cúng tất niên khác cúng giao thừa thế nào?', 'cung tat nien khac cung giao thua the nao', 'cung-giao-thua|-|-', '{"ritual":"cung-giao-thua"}'::jsonb, '{"blocks":[{"type":"text","text":"Chưa có thông tin đã kiểm duyệt cho câu hỏi này. Biên tập viên cần bổ sung nội dung."}]}'::jsonb, 'Chưa có thông tin đã kiểm duyệt cho câu hỏi này.', '[]'::jsonb, '{}'::jsonb, true, 'pending', 'retrieval', 7, 1),
(2, 'nhà thuê có cần lập bàn thờ ông địa không', 'nha thue co can lap ban tho ong dia khong', '-|-|-', '{}'::jsonb, '{"blocks":[{"type":"text","text":"Chưa có thông tin đã kiểm duyệt cho câu hỏi này. Biên tập viên cần bổ sung nội dung."}]}'::jsonb, 'Chưa có thông tin đã kiểm duyệt cho câu hỏi này.', '[]'::jsonb, '{}'::jsonb, true, 'pending', 'retrieval', 3, 0),
(3, 'cúng đầy tháng bé gái làm sớm mấy ngày', 'cung day thang be gai lam som may ngay', 'day-thang|-|-', '{"ritual":"day-thang"}'::jsonb, '{"blocks":[{"type":"text","text":"Chưa có thông tin đã kiểm duyệt cho câu hỏi này. Biên tập viên cần bổ sung nội dung."}]}'::jsonb, 'Chưa có thông tin đã kiểm duyệt cho câu hỏi này.', '[]'::jsonb, '{}'::jsonb, true, 'pending', 'retrieval', 5, 2);
select setval(pg_get_serial_sequence('public.ai_answers', 'id'), (select max(id) from public.ai_answers));

-- ai_eval_cases (5)
insert into public.ai_eval_cases (id, question, expected_keywords) values
(1, 'Cúng ông Táo ngày nào?', array['23','tháng Chạp']::text[]),
(2, 'Mâm ngũ quả miền Nam gồm những gì?', array['mãng cầu','dừa','đu đủ','xoài']::text[]),
(3, 'Người mất tháng nhuận thì giỗ tháng nào?', array['tháng thường']::text[]),
(4, 'Lễ nhập trạch cần chuẩn bị gì?', array['gạo','muối']::text[]),
(5, 'Thả cá chép ở đâu?', array['ao','hồ']::text[]);
select setval(pg_get_serial_sequence('public.ai_eval_cases', 'id'), (select max(id) from public.ai_eval_cases));

-- Sinh đoạn kiến thức cho trợ lý AI từ nội dung vừa nạp
select public.rebuild_knowledge();

alter table public.suppliers enable trigger suppliers_guard;
alter table public.supplier_products enable trigger supplier_products_guard;
