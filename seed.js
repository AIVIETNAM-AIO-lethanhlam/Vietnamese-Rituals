/*
 * DỮ LIỆU MẪU – dùng để chạy thử và minh họa.
 * Nội dung văn hóa, văn khấn, giá và nhà cung cấp ở đây là BẢN MẪU,
 * cần biên tập viên thay bằng nội dung có nguồn đã kiểm duyệt trước khi ra mắt.
 * File này là nguồn duy nhất: chế độ demo đọc trực tiếp, còn scripts/gen-seed-sql.js sinh ra SQL cho Supabase.
 */

const REGIONS = { bac: 'Miền Bắc', trung: 'Miền Trung', nam: 'Miền Nam' };
const SAMPLE_UPDATED = '2026-11-15';

// ---------- Lễ vật chuẩn ----------
// [slug, tên, nhóm, đơn vị, ý nghĩa, [giá tiết kiệm, phổ biến, chu đáo] (VNĐ, miền Bắc)]
const ITEMS = [
  ['huong', 'Hương (nhang)', 'Hương đèn', 'bó', 'Làn khói hương được xem là cầu nối giữa người sống và người đã khuất.', [15000, 25000, 45000]],
  ['nen', 'Nến hoặc đèn dầu', 'Hương đèn', 'cặp', 'Ánh sáng tượng trưng cho sự ấm áp, soi đường.', [20000, 40000, 80000]],
  ['hoa-cuc', 'Hoa cúc vàng', 'Hoa', 'bó', 'Hoa cúc vàng mang ý nghĩa trường thọ, phổ biến trên bàn thờ gia tiên.', [40000, 70000, 120000]],
  ['hoa-hue', 'Hoa huệ trắng', 'Hoa', 'bó', 'Hoa huệ thanh khiết, thường dùng trong lễ giỗ và rằm.', [50000, 80000, 130000]],
  ['hoa-sen', 'Hoa sen', 'Hoa', 'bó', 'Hoa sen gắn với sự thanh tịnh, hay dùng trong lễ Vu Lan.', [60000, 100000, 160000]],
  ['hoa-lay-on', 'Hoa lay ơn', 'Hoa', 'bó', 'Hoa lay ơn tượng trưng cho sự thăng tiến, hay dùng dịp Tết, khai trương.', [60000, 100000, 180000]],
  ['ngu-qua-bac', 'Mâm ngũ quả (kiểu Bắc)', 'Trái cây', 'mâm', 'Thường gồm chuối, bưởi, cam/quýt, hồng, phật thủ – thể hiện mong ước đủ đầy.', [120000, 200000, 350000]],
  ['ngu-qua-nam', 'Mâm ngũ quả (kiểu Nam)', 'Trái cây', 'mâm', 'Thường gồm mãng cầu, dừa, đu đủ, xoài, sung – đọc chệch thành “cầu vừa đủ xài”.', [120000, 200000, 350000]],
  ['ngu-qua-trung', 'Mâm ngũ quả (kiểu Trung)', 'Trái cây', 'mâm', 'Không quá câu nệ, thường có chuối, thanh long, cam, dưa hấu tùy mùa.', [100000, 180000, 300000]],
  ['trau-cau', 'Trầu cau', 'Đồ cúng khô', 'đĩa', '“Miếng trầu là đầu câu chuyện” – lễ vật truyền thống trong nhiều dịp.', [20000, 30000, 50000]],
  ['ruou', 'Rượu trắng', 'Đồ cúng khô', 'chai nhỏ', 'Chén rượu mời người đã khuất.', [30000, 60000, 120000]],
  ['nuoc-sach', 'Nước sạch', 'Đồ cúng khô', 'chén', 'Chén nước trong, tượng trưng cho sự tinh khiết.', [0, 0, 0]],
  ['gao-muoi', 'Gạo, muối', 'Đồ cúng khô', 'đĩa', 'Tượng trưng cho sự no đủ, thường có trong lễ nhập trạch, khai trương.', [10000, 15000, 25000]],
  ['tra', 'Trà (chè)', 'Đồ cúng khô', 'gói', 'Chén trà mời, thể hiện lòng hiếu khách.', [20000, 40000, 80000]],
  ['banh-keo', 'Bánh kẹo', 'Đồ cúng khô', 'gói', 'Đồ ngọt cúng, sau đó chia lộc cho con cháu.', [30000, 60000, 120000]],
  ['vang-ma', 'Giấy tiền vàng mã', 'Đồ cúng khô', 'bộ', 'Tùy quan niệm từng gia đình; nhiều nơi khuyến khích dùng ít để tiết kiệm và bảo vệ môi trường.', [20000, 40000, 80000]],
  ['xoi', 'Xôi (xôi gấc / xôi đậu)', 'Món mặn', 'đĩa', 'Xôi gấc đỏ tượng trưng cho may mắn.', [40000, 60000, 90000]],
  ['ga-luoc', 'Gà luộc', 'Món mặn', 'con', 'Món chính của mâm cỗ miền Bắc, thể hiện sự trọn vẹn.', [180000, 250000, 350000]],
  ['gio-lua', 'Giò lụa', 'Món mặn', 'khoanh 0,5 kg', 'Món truyền thống trên mâm cỗ.', [90000, 120000, 160000]],
  ['nem-ran', 'Nem rán / chả giò', 'Món mặn', 'đĩa', 'Món chiên quen thuộc của mâm cỗ.', [60000, 90000, 140000]],
  ['canh', 'Canh (măng, bóng, khổ qua…)', 'Món mặn', 'nồi nhỏ', 'Món canh khác nhau theo vùng: Bắc hay canh măng/bóng, Nam hay canh khổ qua.', [40000, 70000, 120000]],
  ['thit-kho', 'Thịt kho (hột vịt)', 'Món mặn', 'nồi nhỏ', 'Món quen thuộc trên mâm cúng miền Nam.', [80000, 120000, 180000]],
  ['banh-chung', 'Bánh chưng / bánh tét', 'Món mặn', 'cái', 'Bánh chưng (Bắc) hay bánh tét (Trung, Nam) – món không thể thiếu ngày Tết.', [60000, 100000, 150000]],
  ['ca-chep', 'Cá chép sống', 'Lễ vật đặc biệt', 'con', 'Phương tiện đưa ông Táo về trời theo tín ngưỡng dân gian; sau lễ thả ra ao hồ.', [20000, 30000, 50000]],
  ['mu-ao-tao', 'Mũ áo ông Công ông Táo', 'Lễ vật đặc biệt', 'bộ', 'Bộ mũ áo dâng ông Táo trước khi lên chầu trời.', [30000, 50000, 90000]],
  ['che', 'Chè (chè trôi nước, chè đậu)', 'Món ngọt', 'chén', 'Món ngọt cúng, mong sự ngọt ngào, êm ấm.', [20000, 40000, 60000]],
  ['mon-chay', 'Bộ món chay (đậu hũ, rau củ, nấm)', 'Món chay', 'mâm', 'Mâm cúng chay thanh đạm, hợp với rằm, Vu Lan hoặc gia đình ăn chay.', [150000, 250000, 400000]],
  ['banh-bao-chay', 'Xôi chè, bánh chay', 'Món chay', 'đĩa', 'Món chay đơn giản thay cho món mặn.', [40000, 60000, 90000]],
  ['heo-quay', 'Heo quay', 'Món mặn', 'phần nhỏ', 'Thường có trong lễ khai trương, nhập trạch ở miền Nam – mong “hồng phát”.', [200000, 350000, 600000]],
  ['xoi-che-day-thang', 'Xôi chè đầy tháng (12 bà mụ)', 'Lễ vật đặc biệt', 'bộ', 'Lễ cúng 12 bà mụ và Đức Ông, cảm tạ đã nặn hình, che chở cho bé.', [150000, 250000, 400000]],
  ['nuoc-ngot', 'Nước ngọt, bia', 'Đồ cúng khô', 'lốc', 'Tùy nếp nhà, hay gặp ở mâm cúng khai trương.', [40000, 60000, 100000]],
];
const REGION_PRICE = { bac: 1.0, trung: 0.95, nam: 1.0 };

// ---------- Nghi lễ ----------
// Mỗi item: [slug lễ vật, mức cần thiết, số lượng, chế độ (fixed | per_tray), ưu tiên, slug thay thế]
const COMMON_ALTAR = [
  ['huong', 'bat-buoc', 1, 'fixed', 1],
  ['nen', 'bat-buoc', 1, 'fixed', 2],
  ['nuoc-sach', 'bat-buoc', 3, 'fixed', 3],
];

const RITUALS = [
  {
    slug: 'cung-gio', name: 'Cúng giỗ (kỵ nhật)', category: 'Ngày giỗ', recurrence: 'yearly', lunar: null,
    summary: 'Lễ tưởng nhớ người thân đã khuất vào ngày mất theo âm lịch, dịp con cháu sum họp.',
    meaning: 'Giỗ là dịp con cháu tưởng nhớ công ơn người đã khuất, thường làm vào ngày mất theo âm lịch. Nhiều gia đình làm thêm lễ tiên thường vào chiều hôm trước để “mời” người đã khuất về dự giỗ. Quy mô mâm cỗ tùy điều kiện từng nhà; điều quan trọng là lòng thành.',
    time: 'Ngày mất theo âm lịch; thường cúng buổi trưa. Lễ tiên thường (nếu có) vào chiều hôm trước.',
    faq: [['Giỗ có bắt buộc làm đúng ngày không?', 'Nhiều gia đình làm sớm hơn một vài ngày để con cháu về đông đủ; thường tránh làm muộn hơn ngày mất.'], ['Người mất vào tháng nhuận thì giỗ tháng nào?', 'Phổ biến là giỗ vào tháng thường cùng số; ứng dụng sẽ hỏi bạn xác nhận.']],
    variants: {
      bac: { man: ['hoa-cuc', 'ngu-qua-bac', 'ga-luoc', 'xoi', 'gio-lua', 'nem-ran', 'canh', 'ruou', 'trau-cau', 'vang-ma'] },
      trung: { man: ['hoa-cuc', 'ngu-qua-trung', 'ga-luoc', 'xoi', 'nem-ran', 'canh', 'ruou', 'trau-cau', 'vang-ma'] },
      nam: { man: ['hoa-cuc', 'ngu-qua-nam', 'thit-kho', 'xoi', 'nem-ran', 'canh', 'che', 'ruou', 'trau-cau', 'vang-ma'], chay: ['hoa-hue', 'ngu-qua-nam', 'mon-chay', 'banh-bao-chay', 'che', 'tra', 'vang-ma'] },
    },
    perTray: ['ga-luoc', 'xoi', 'gio-lua', 'nem-ran', 'canh', 'thit-kho', 'mon-chay', 'che'],
    must: ['hoa-cuc', 'hoa-hue', 'xoi', 'ga-luoc', 'thit-kho', 'mon-chay', 'ngu-qua-bac', 'ngu-qua-nam', 'ngu-qua-trung'],
    optional: ['vang-ma', 'trau-cau', 'che', 'banh-bao-chay'],
    steps: ['Dọn dẹp, lau bàn thờ, thay nước, thay hoa.', 'Bày mâm ngũ quả, hoa và mâm cỗ lên bàn thờ.', 'Thắp nến và thắp hương (thường số lẻ: 1, 3 nén).', 'Người chủ lễ đọc văn khấn giỗ.', 'Chờ hết tuần hương, có thể rót thêm rượu, trà.', 'Hóa vàng (nếu gia đình có dùng), hạ lễ và cùng thụ lộc.'],
    layout: 'Bát hương ở giữa, mâm ngũ quả bên trái nhìn từ ngoài vào, bình hoa bên phải; mâm cỗ đặt phía trước bát hương, đũa bát theo số người được mời.',
    prayer: 'van-khan-ngay-gio',
  },
  {
    slug: 'mung-mot-ram', name: 'Cúng Mùng Một và ngày Rằm', category: 'Mùng Một & Rằm', recurrence: 'monthly', lunar: [1, null],
    summary: 'Lễ cúng gia tiên và thần linh đầu tháng (mùng 1) và giữa tháng (ngày 15) âm lịch.',
    meaning: 'Theo nếp nhiều gia đình, mùng Một và ngày Rằm là dịp thắp hương gia tiên, thần linh cầu bình an. Lễ thường đơn giản: hương, hoa, trái cây; nhiều nhà cúng chay.',
    time: 'Sáng sớm hoặc tối hôm trước ngày mùng 1 và ngày 15 âm lịch.',
    faq: [['Cúng Rằm nên chay hay mặn?', 'Tùy nếp nhà; nhiều gia đình cúng chay hoặc chỉ hương hoa, trái cây.']],
    variants: {
      bac: { chay: ['hoa-cuc', 'ngu-qua-bac', 'trau-cau', 'banh-keo'], man: ['hoa-cuc', 'ngu-qua-bac', 'xoi', 'ga-luoc', 'ruou'] },
      trung: { chay: ['hoa-cuc', 'ngu-qua-trung', 'banh-keo'] },
      nam: { chay: ['hoa-cuc', 'ngu-qua-nam', 'che', 'banh-keo'], man: ['hoa-cuc', 'ngu-qua-nam', 'xoi', 'thit-kho', 'ruou'] },
    },
    perTray: ['xoi', 'ga-luoc', 'thit-kho'],
    must: ['hoa-cuc', 'ngu-qua-bac', 'ngu-qua-nam', 'ngu-qua-trung'],
    optional: ['trau-cau', 'banh-keo', 'ruou'],
    steps: ['Lau dọn bàn thờ, thay nước.', 'Bày hoa, trái cây, lễ vật.', 'Thắp nến, thắp hương.', 'Đọc văn khấn mùng Một / Rằm.', 'Chờ hết tuần hương rồi hạ lễ.'],
    layout: 'Hoa và trái cây đặt hai bên bát hương; nếu có lễ mặn đặt phía trước.',
    prayer: 'van-khan-mung-mot-ram',
  },
  {
    slug: 'ong-cong-ong-tao', name: 'Cúng ông Công ông Táo', category: 'Lễ Tết truyền thống', recurrence: 'yearly', lunar: [23, 12],
    summary: 'Lễ tiễn ông Táo về trời ngày 23 tháng Chạp, mở đầu chuỗi lễ đón Tết.',
    meaning: 'Theo tín ngưỡng dân gian, ông Công ông Táo coi sóc việc bếp núc, gia đạo và về trời báo cáo việc trong năm vào ngày 23 tháng Chạp. Gia đình cúng tiễn, thường kèm cá chép làm “phương tiện”, sau lễ thả cá ra ao hồ.',
    time: 'Ngày 23 tháng Chạp, thường trước 12 giờ trưa.',
    faq: [['Thả cá chép ở đâu?', 'Ở ao, hồ sạch gần nhà; tránh thả cả túi ni lông xuống nước.']],
    variants: {
      bac: { man: ['mu-ao-tao', 'ca-chep', 'hoa-cuc', 'ngu-qua-bac', 'xoi', 'ga-luoc', 'ruou', 'vang-ma'], chay: ['mu-ao-tao', 'ca-chep', 'hoa-cuc', 'ngu-qua-bac', 'mon-chay', 'vang-ma'] },
      trung: { man: ['mu-ao-tao', 'ca-chep', 'hoa-cuc', 'ngu-qua-trung', 'xoi', 'ga-luoc', 'vang-ma'] },
      nam: { man: ['mu-ao-tao', 'ca-chep', 'hoa-cuc', 'ngu-qua-nam', 'xoi', 'thit-kho', 'che', 'vang-ma'] },
    },
    perTray: [],
    must: ['mu-ao-tao', 'ca-chep', 'hoa-cuc'],
    optional: ['vang-ma', 'ruou', 'che'],
    qty: { 'ca-chep': 3 },
    steps: ['Dọn dẹp gian bếp và bàn thờ.', 'Bày mũ áo, cá chép (để trong chậu nước), lễ vật.', 'Thắp hương, đọc văn khấn ông Công ông Táo.', 'Chờ hết tuần hương, hóa vàng và mũ áo (nếu dùng).', 'Thả cá chép ra ao hồ sạch.'],
    layout: 'Mâm lễ đặt ở bàn thờ ông Táo hoặc gian bếp tùy nếp nhà; chậu cá đặt cạnh mâm.',
    prayer: 'van-khan-ong-tao',
  },
  {
    slug: 'cung-giao-thua', name: 'Cúng Giao thừa', category: 'Lễ Tết truyền thống', recurrence: 'yearly', lunar: [30, 12],
    summary: 'Lễ cúng thời khắc chuyển giao năm cũ sang năm mới, ngoài trời và trong nhà.',
    meaning: 'Giao thừa là thời khắc tiễn năm cũ, đón năm mới. Nhiều gia đình cúng hai lễ: ngoài trời (tiễn quan hành khiển năm cũ, đón quan năm mới) và trong nhà (gia tiên).',
    time: 'Đêm 30 (hoặc 29 nếu tháng Chạp thiếu) tháng Chạp, quanh 0 giờ.',
    faq: [['Tháng Chạp không có ngày 30 thì sao?', 'Cúng vào đêm ngày cuối tháng (29).']],
    variants: {
      bac: { man: ['hoa-lay-on', 'ngu-qua-bac', 'banh-chung', 'ga-luoc', 'xoi', 'gio-lua', 'ruou', 'trau-cau', 'banh-keo', 'vang-ma'] },
      trung: { man: ['hoa-cuc', 'ngu-qua-trung', 'banh-chung', 'ga-luoc', 'xoi', 'ruou', 'banh-keo', 'vang-ma'] },
      nam: { man: ['hoa-cuc', 'ngu-qua-nam', 'banh-chung', 'thit-kho', 'xoi', 'ruou', 'banh-keo', 'vang-ma'] },
    },
    perTray: ['ga-luoc', 'xoi', 'gio-lua', 'thit-kho'],
    must: ['ngu-qua-bac', 'ngu-qua-nam', 'ngu-qua-trung', 'banh-chung'],
    optional: ['vang-ma', 'trau-cau', 'banh-keo'],
    steps: ['Chuẩn bị mâm lễ ngoài trời (sân, ban công) và mâm trong nhà.', 'Trước 0 giờ, thắp hương mâm ngoài trời, đọc văn khấn Giao thừa ngoài trời.', 'Sau đó thắp hương bàn thờ gia tiên, đọc văn khấn trong nhà.', 'Hóa vàng (nếu dùng), hạ lễ.'],
    layout: 'Mâm ngoài trời đặt trên bàn hướng ra ngoài; mâm trong nhà bày như cúng gia tiên.',
    prayer: 'van-khan-giao-thua',
  },
  {
    slug: 'ram-thang-gieng', name: 'Rằm tháng Giêng (Tết Nguyên tiêu)', category: 'Lễ Tết truyền thống', recurrence: 'yearly', lunar: [15, 1],
    summary: 'Ngày Rằm đầu tiên của năm mới, nhiều gia đình đi chùa và cúng tại nhà.',
    meaning: 'Dân gian có câu “Lễ Phật quanh năm không bằng Rằm tháng Giêng”. Gia đình thường cúng gia tiên, nhiều nhà cúng chay.',
    time: 'Ngày 15 tháng Giêng âm lịch (hoặc tối 14).',
    faq: [],
    variants: {
      bac: { chay: ['hoa-sen', 'ngu-qua-bac', 'mon-chay', 'che'], man: ['hoa-cuc', 'ngu-qua-bac', 'ga-luoc', 'xoi', 'gio-lua', 'canh'] },
      trung: { chay: ['hoa-cuc', 'ngu-qua-trung', 'mon-chay', 'che'] },
      nam: { chay: ['hoa-sen', 'ngu-qua-nam', 'mon-chay', 'che'] },
    },
    perTray: ['ga-luoc', 'xoi', 'gio-lua', 'canh', 'mon-chay'],
    must: ['ngu-qua-bac', 'ngu-qua-nam', 'ngu-qua-trung', 'mon-chay', 'ga-luoc'],
    optional: ['che'],
    steps: ['Dọn dẹp bàn thờ.', 'Bày lễ vật.', 'Thắp hương, đọc văn khấn Rằm tháng Giêng.', 'Hạ lễ.'],
    layout: 'Bày như cúng Rằm thường, có thể thêm mâm cơm chay.',
    prayer: 'van-khan-mung-mot-ram',
  },
  {
    slug: 'vu-lan', name: 'Lễ Vu Lan (Rằm tháng Bảy)', category: 'Lễ Tết truyền thống', recurrence: 'yearly', lunar: [15, 7],
    summary: 'Mùa báo hiếu cha mẹ, ông bà; dân gian còn cúng chúng sinh.',
    meaning: 'Vu Lan gắn với tích Mục Kiền Liên cứu mẹ, là dịp con cháu báo hiếu. Nhiều gia đình cúng gia tiên (thường chay) và cúng chúng sinh ngoài trời.',
    time: 'Ngày 15 tháng 7 âm lịch; cúng chúng sinh thường vào buổi chiều.',
    faq: [],
    variants: {
      bac: { chay: ['hoa-sen', 'ngu-qua-bac', 'mon-chay', 'che', 'banh-keo'] },
      trung: { chay: ['hoa-sen', 'ngu-qua-trung', 'mon-chay', 'che', 'banh-keo'] },
      nam: { chay: ['hoa-sen', 'ngu-qua-nam', 'mon-chay', 'che', 'banh-keo'] },
    },
    perTray: ['mon-chay'],
    must: ['hoa-sen', 'mon-chay'],
    optional: ['banh-keo'],
    steps: ['Cúng gia tiên trong nhà (thường chay).', 'Buổi chiều cúng chúng sinh ngoài trời với cháo, bỏng, bánh kẹo (tùy nếp).', 'Hạ lễ, chia bánh kẹo.'],
    layout: 'Mâm chay trong nhà; mâm chúng sinh ngoài cửa.',
    prayer: 'van-khan-mung-mot-ram',
  },
  {
    slug: 'tet-doan-ngo', name: 'Tết Đoan Ngọ (mùng 5 tháng 5)', category: 'Lễ Tết truyền thống', recurrence: 'yearly', lunar: [5, 5],
    summary: 'Còn gọi là “Tết diệt sâu bọ”, ăn trái cây, rượu nếp.',
    meaning: 'Theo dân gian, giữa năm là lúc giao mùa, dễ sinh bệnh; ăn rượu nếp, trái cây chua để “diệt sâu bọ”. Gia đình thắp hương gia tiên.',
    time: 'Sáng mùng 5 tháng 5 âm lịch.',
    faq: [],
    variants: {
      bac: { man: ['hoa-cuc', 'ngu-qua-bac', 'xoi', 'che', 'banh-keo'] },
      trung: { man: ['hoa-cuc', 'ngu-qua-trung', 'che', 'banh-keo'] },
      nam: { man: ['hoa-cuc', 'ngu-qua-nam', 'che', 'banh-keo'] },
    },
    perTray: [],
    must: ['ngu-qua-bac', 'ngu-qua-nam', 'ngu-qua-trung'],
    optional: ['banh-keo', 'xoi'],
    steps: ['Bày trái cây, rượu nếp, bánh.', 'Thắp hương gia tiên.', 'Cả nhà dùng rượu nếp, trái cây.'],
    layout: 'Đặt trái cây và rượu nếp trước bát hương.',
    prayer: 'van-khan-mung-mot-ram',
  },
  {
    slug: 'nhap-trach', name: 'Lễ nhập trạch (về nhà mới)', category: 'Nhập trạch', recurrence: 'once', lunar: null,
    summary: 'Lễ cáo yết thần linh, gia tiên khi chuyển về nhà mới.',
    meaning: 'Lễ nhập trạch là lời “xin phép” thần linh nơi ở mới và mời gia tiên về cùng. Nhiều gia đình mang theo bếp lửa, gạo, muối, nước khi vào nhà mới như biểu tượng no đủ.',
    time: 'Ngày gia đình chọn để chuyển vào ở, thường buổi sáng.',
    faq: [['Ở nhà thuê có cần làm lễ không?', 'Tùy gia đình; nhiều người làm lễ đơn giản với hương, hoa, trái cây.']],
    variants: {
      bac: { man: ['hoa-cuc', 'ngu-qua-bac', 'gao-muoi', 'xoi', 'ga-luoc', 'ruou', 'trau-cau', 'vang-ma'] },
      trung: { man: ['hoa-cuc', 'ngu-qua-trung', 'gao-muoi', 'xoi', 'ga-luoc', 'ruou', 'vang-ma'] },
      nam: { man: ['hoa-cuc', 'ngu-qua-nam', 'gao-muoi', 'xoi', 'heo-quay', 'ruou', 'vang-ma'] },
    },
    perTray: [],
    must: ['gao-muoi', 'hoa-cuc', 'ngu-qua-bac', 'ngu-qua-nam', 'ngu-qua-trung'],
    optional: ['vang-ma', 'trau-cau', 'heo-quay'],
    steps: ['Mang theo bếp/lửa, gạo, muối, nước vào nhà trước.', 'Bày mâm lễ ở giữa nhà hoặc phòng khách.', 'Thắp hương, đọc văn khấn nhập trạch.', 'Đun nước pha trà, nấu nồi cơm đầu tiên (theo nếp nhiều nhà).'],
    layout: 'Mâm lễ đặt giữa nhà, hướng ra cửa chính.',
    prayer: 'van-khan-nhap-trach',
  },
  {
    slug: 'khai-truong', name: 'Lễ khai trương', category: 'Khai trương', recurrence: 'once', lunar: null,
    summary: 'Lễ cúng ngày đầu mở cửa hàng, công ty, mong buôn bán thuận lợi.',
    meaning: 'Lễ khai trương thường gồm cúng thần linh, thổ địa nơi kinh doanh. Mâm lễ miền Nam hay có heo quay với mong muốn làm ăn “hồng phát”.',
    time: 'Ngày khai trương, thường buổi sáng.',
    faq: [],
    variants: {
      bac: { man: ['hoa-lay-on', 'ngu-qua-bac', 'gao-muoi', 'xoi', 'ga-luoc', 'ruou', 'trau-cau', 'nuoc-ngot', 'vang-ma'] },
      trung: { man: ['hoa-lay-on', 'ngu-qua-trung', 'gao-muoi', 'xoi', 'ga-luoc', 'ruou', 'vang-ma'] },
      nam: { man: ['hoa-lay-on', 'ngu-qua-nam', 'gao-muoi', 'xoi', 'heo-quay', 'ruou', 'nuoc-ngot', 'vang-ma'] },
    },
    perTray: [],
    must: ['hoa-lay-on', 'ngu-qua-bac', 'ngu-qua-nam', 'ngu-qua-trung', 'gao-muoi'],
    optional: ['vang-ma', 'trau-cau', 'nuoc-ngot'],
    steps: ['Bày mâm lễ trước cửa hoặc trong cửa hàng.', 'Thắp hương, đọc văn khấn khai trương.', 'Hóa vàng (nếu dùng), hạ lễ, mở cửa đón khách.'],
    layout: 'Mâm lễ đặt trang trọng gần lối vào, hướng ra ngoài.',
    prayer: 'van-khan-khai-truong',
  },
  {
    slug: 'day-thang', name: 'Cúng đầy tháng cho bé', category: 'Gia đình', recurrence: 'once', lunar: null,
    summary: 'Lễ cảm tạ 12 bà mụ và Đức Ông khi bé tròn một tháng tuổi.',
    meaning: 'Theo tín ngưỡng dân gian, 12 bà mụ dạy trẻ các kỹ năng đầu đời. Lễ đầy tháng là lời cảm tạ và cầu cho bé khỏe mạnh.',
    time: 'Khi bé tròn 1 tháng âm lịch (nhiều nơi bé gái làm sớm 2 ngày, bé trai sớm 1 ngày).',
    faq: [],
    variants: {
      bac: { man: ['xoi-che-day-thang', 'hoa-cuc', 'ngu-qua-bac', 'ga-luoc', 'trau-cau'] },
      trung: { man: ['xoi-che-day-thang', 'hoa-cuc', 'ngu-qua-trung', 'ga-luoc'] },
      nam: { man: ['xoi-che-day-thang', 'hoa-cuc', 'ngu-qua-nam', 'heo-quay', 'banh-keo'] },
    },
    perTray: [],
    must: ['xoi-che-day-thang', 'hoa-cuc'],
    optional: ['trau-cau', 'banh-keo', 'heo-quay'],
    steps: ['Bày mâm lễ 12 bà mụ và mâm Đức Ông.', 'Thắp hương, đọc văn khấn đầy tháng.', 'Bế bé ra làm lễ, chia lộc cho khách.'],
    layout: 'Mâm 12 bà mụ chia 12 phần nhỏ; mâm Đức Ông đặt riêng.',
    prayer: 'van-khan-day-thang',
  },
];

// ---------- Văn khấn (BẢN MẪU) ----------
const PRAYER_NOTE = 'Bản mẫu để minh họa cấu trúc – cần thay bằng bản văn khấn có nguồn đã được biên tập viên kiểm duyệt.';
const prayerBody = (occasion) => `Nam mô A Di Đà Phật! (3 lần)\n\nCon kính lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.\nCon kính lạy các cụ Tổ khảo, Tổ tỷ, Hiển khảo, Hiển tỷ và chư vị Hương linh gia tiên nội ngoại.\n\nHôm nay là ngày {ngày} tháng {tháng} năm {năm}, nhân dịp ${occasion},\ntín chủ con là {họ tên}, ngụ tại {địa chỉ},\nthành tâm sửa biện hương hoa lễ vật, kính dâng trước án.\n\nCúi xin chư vị chứng giám lòng thành, phù hộ độ trì cho toàn gia an khang, mọi sự bình an.\n\nNam mô A Di Đà Phật! (3 lần)`;
const PRAYERS = [
  ['van-khan-ngay-gio', 'Văn khấn ngày giỗ', 'Ngày giỗ', 'ngày giỗ của {người được giỗ}'],
  ['van-khan-mung-mot-ram', 'Văn khấn mùng Một và ngày Rằm', 'Mùng Một & Rằm', 'ngày {mùng Một / Rằm}'],
  ['van-khan-ong-tao', 'Văn khấn ông Công ông Táo', 'Lễ Tết truyền thống', 'lễ tiễn ông Công ông Táo về trời'],
  ['van-khan-giao-thua', 'Văn khấn Giao thừa', 'Lễ Tết truyền thống', 'thời khắc Giao thừa năm mới'],
  ['van-khan-nhap-trach', 'Văn khấn nhập trạch', 'Nhập trạch', 'gia đình chuyển về nhà mới'],
  ['van-khan-khai-truong', 'Văn khấn khai trương', 'Khai trương', 'khai trương cửa hàng {tên cửa hàng}'],
  ['van-khan-day-thang', 'Văn khấn đầy tháng', 'Gia đình', 'lễ đầy tháng của cháu {tên bé}'],
].map(([slug, title, occasion, phrase]) => ({ slug, title, occasion, content: prayerBody(phrase), source: PRAYER_NOTE }));

// ---------- Bài viết (BẢN MẪU) ----------
const ARTICLES = [
  {
    slug: 'mam-ngu-qua-ba-mien', title: 'Mâm ngũ quả ba miền khác nhau thế nào?', category: 'Phong tục vùng miền',
    excerpt: 'Cùng là mâm ngũ quả nhưng mỗi miền chọn loại quả khác nhau, gửi gắm những mong ước riêng.',
    body: ['Mâm ngũ quả là lễ vật quen thuộc trên bàn thờ ngày Tết và các dịp lễ. “Ngũ” gắn với ngũ hành, nhưng trên thực tế số loại quả không nhất thiết đúng năm.', 'Miền Bắc thường bày nải chuối xanh đỡ lấy bưởi, cam, quýt, hồng, phật thủ – hình ảnh đôi bàn tay nâng đỡ.', 'Miền Nam chuộng mãng cầu, dừa, đu đủ, xoài, sung, đọc chệch thành “cầu vừa đủ xài”, và thường kiêng chuối vì “chúi”.', 'Miền Trung không quá câu nệ, chọn quả theo mùa và sẵn có tại địa phương.', 'Điều quan trọng nhất vẫn là trái cây tươi, sạch và lòng thành của gia đình.'],
  },
  {
    slug: 'vi-sao-gio-theo-am-lich', title: 'Vì sao ngày giỗ tính theo âm lịch?', category: 'Ý nghĩa nghi lễ',
    excerpt: 'Ngày giỗ hầu như luôn tính theo âm lịch, nên mỗi năm rơi vào một ngày dương khác nhau.',
    body: ['Phần lớn nghi lễ truyền thống của người Việt gắn với lịch âm, vốn theo chu kỳ trăng và gắn với nông lịch.', 'Vì một năm âm lịch ngắn hơn năm dương khoảng 11 ngày, ngày giỗ mỗi năm rơi vào một ngày dương khác nhau – đây là lý do nhiều người hay quên.', 'Một số năm có tháng nhuận (13 tháng). Khi đó gia đình cần thống nhất giỗ vào tháng nào; cách phổ biến là giỗ vào tháng thường.', 'Lịch nghi lễ trong ứng dụng tự tính ngày dương hằng năm và nhắc trước để bạn kịp chuẩn bị.'],
  },
  {
    slug: 'thang-nhuan-va-ngay-gio', title: 'Tháng nhuận và ngày giỗ: những điều nên biết', category: 'Ý nghĩa nghi lễ',
    excerpt: 'Năm có tháng nhuận khiến nhiều gia đình bối rối khi chọn ngày giỗ. Dưới đây là các cách làm phổ biến.',
    body: ['Âm lịch Việt Nam thêm một tháng nhuận khoảng 7 lần trong 19 năm để khớp với mùa.', 'Nếu người thân mất vào tháng thường, giỗ hằng năm vẫn theo tháng đó, kể cả năm có tháng nhuận trùng số.', 'Nếu người thân mất vào tháng nhuận, nhiều gia đình giỗ vào tháng thường cùng số ở các năm sau.', 'Mỗi gia đình có thể có nếp riêng; ứng dụng sẽ hỏi bạn xác nhận và ghi nhớ lựa chọn.'],
  },
  {
    slug: 'nhap-trach-gon-nhe', title: 'Chuẩn bị lễ nhập trạch gọn nhẹ cho người trẻ', category: 'Câu chuyện gia đình',
    excerpt: 'Chuyển nhà đã mệt, lễ nhập trạch có thể đơn giản mà vẫn đủ ý nghĩa.',
    body: ['Nhiều bạn trẻ thuê nhà hoặc mua căn hộ đầu tiên và băn khoăn có cần làm lễ nhập trạch.', 'Một mâm lễ đơn giản gồm hương, hoa, trái cây, gạo, muối và nước sạch đã đủ thể hiện lòng thành.', 'Theo nếp nhiều nhà, khi vào nhà mới nên đun nước pha trà và nấu nồi cơm đầu tiên – mong cuộc sống ấm no.', 'Hãy dùng công cụ lập kế hoạch để có danh sách lễ vật vừa với ngân sách của bạn.'],
  },
];

// ---------- Nhà cung cấp (DỮ LIỆU MẪU, không phải cửa hàng thật) ----------
const SUPPLIERS = [
  { slug: 'tiem-hoa-sen-hong', name: 'Tiệm hoa Sen Hồng (mẫu)', type: 'Tiệm hoa', province: 'TP. Hồ Chí Minh', district: 'Quận 3', address: '12 đường Mẫu, Quận 3', lat: 10.7829, lng: 106.6869, phone: '0900000001', zalo: '0900000001', groups: ['Hoa'], delivery: 'Quận 1, 3, 10, Phú Nhuận', verified: true, products: [['hoa-cuc', 65000, 'bó'], ['hoa-hue', 75000, 'bó'], ['hoa-sen', 95000, 'bó'], ['hoa-lay-on', 90000, 'bó']] },
  { slug: 'mam-cung-an-binh', name: 'Mâm cúng An Bình (mẫu)', type: 'Mâm cúng trọn gói', province: 'TP. Hồ Chí Minh', district: 'Bình Thạnh', address: '45 đường Mẫu, Bình Thạnh', lat: 10.8106, lng: 106.7091, phone: '0900000002', zalo: '0900000002', groups: ['Mâm cúng', 'Món mặn', 'Món chay'], delivery: 'Toàn TP. Hồ Chí Minh (phí theo khoảng cách)', verified: true, products: [['xoi', 55000, 'đĩa'], ['thit-kho', 110000, 'nồi nhỏ'], ['che', 35000, 'chén'], ['mon-chay', 230000, 'mâm'], ['heo-quay', 320000, 'phần nhỏ']], trays: [['Mâm cúng giỗ miền Nam 6 người', 650000, 'Xôi, thịt kho hột vịt, chả giò, canh khổ qua, chè, mâm ngũ quả', 6, 'man'], ['Mâm cúng chay Rằm', 380000, 'Đậu hũ, nấm xào, canh rau củ, xôi, chè', 4, 'chay']] },
  { slug: 'trai-cay-mien-tay', name: 'Trái cây Miền Tây (mẫu)', type: 'Trái cây', province: 'TP. Hồ Chí Minh', district: 'Quận 10', address: '8 đường Mẫu, Quận 10', lat: 10.7731, lng: 106.6676, phone: '0900000003', zalo: '0900000003', groups: ['Trái cây'], delivery: 'Quận 10, 11, Tân Bình', verified: true, products: [['ngu-qua-nam', 190000, 'mâm'], ['trau-cau', 25000, 'đĩa']] },
  { slug: 'do-tho-phuc-loc', name: 'Đồ thờ Phúc Lộc (mẫu)', type: 'Đồ thờ, hương nến', province: 'TP. Hồ Chí Minh', district: 'Quận 5', address: '101 đường Mẫu, Quận 5', lat: 10.7546, lng: 106.6631, phone: '0900000004', zalo: '0900000004', groups: ['Hương đèn', 'Đồ cúng khô'], delivery: 'Không giao hàng', verified: false, products: [['huong', 25000, 'bó'], ['nen', 35000, 'cặp'], ['vang-ma', 35000, 'bộ'], ['mu-ao-tao', 45000, 'bộ'], ['tra', 40000, 'gói']] },
  { slug: 'hoa-tuoi-hang-ma', name: 'Hoa tươi Hàng Mã (mẫu)', type: 'Tiệm hoa', province: 'Hà Nội', district: 'Hoàn Kiếm', address: '20 phố Mẫu, Hoàn Kiếm', lat: 21.0365, lng: 105.8489, phone: '0900000005', zalo: '0900000005', groups: ['Hoa'], delivery: 'Hoàn Kiếm, Ba Đình, Đống Đa', verified: true, products: [['hoa-cuc', 70000, 'bó'], ['hoa-lay-on', 100000, 'bó'], ['hoa-hue', 85000, 'bó']] },
  { slug: 'co-ba-cau-giay', name: 'Cỗ cúng Cầu Giấy (mẫu)', type: 'Mâm cúng trọn gói', province: 'Hà Nội', district: 'Cầu Giấy', address: '7 ngõ Mẫu, Cầu Giấy', lat: 21.0333, lng: 105.7942, phone: '0900000006', zalo: '0900000006', groups: ['Mâm cúng', 'Món mặn'], delivery: 'Nội thành Hà Nội', verified: true, products: [['ga-luoc', 260000, 'con'], ['xoi', 60000, 'đĩa'], ['gio-lua', 125000, 'khoanh 0,5 kg'], ['nem-ran', 90000, 'đĩa'], ['banh-chung', 100000, 'cái']], trays: [['Mâm cỗ giỗ miền Bắc 6 người', 900000, 'Gà luộc, xôi gấc, giò lụa, nem rán, canh măng, mâm ngũ quả', 6, 'man']] },
  { slug: 'cho-que-dong-da', name: 'Chợ quê Đống Đa (mẫu)', type: 'Trái cây', province: 'Hà Nội', district: 'Đống Đa', address: '55 phố Mẫu, Đống Đa', lat: 21.0181, lng: 105.8292, phone: '0900000007', zalo: '0900000007', groups: ['Trái cây', 'Đồ cúng khô'], delivery: 'Đống Đa, Hai Bà Trưng', verified: false, products: [['ngu-qua-bac', 210000, 'mâm'], ['trau-cau', 30000, 'đĩa'], ['ca-chep', 30000, 'con']] },
  { slug: 'le-vat-song-han', name: 'Lễ vật Sông Hàn (mẫu)', type: 'Mâm cúng trọn gói', province: 'Đà Nẵng', district: 'Hải Châu', address: '3 đường Mẫu, Hải Châu', lat: 16.0678, lng: 108.2208, phone: '0900000008', zalo: '0900000008', groups: ['Mâm cúng', 'Trái cây', 'Hoa'], delivery: 'Hải Châu, Thanh Khê', verified: true, products: [['ngu-qua-trung', 170000, 'mâm'], ['hoa-cuc', 60000, 'bó'], ['xoi', 50000, 'đĩa'], ['ga-luoc', 230000, 'con']] },
];

// ---------- Dữ liệu demo cho tài khoản thử ----------
const DEMO = {
  user: { id: '00000000-0000-0000-0000-000000000001', email: 'demo@nghile.vn', display_name: 'Bạn Demo', region: 'nam', role: 'admin' },
  family: { home_region: 'nam', default_diet: 'man', tien_thuong: true, always_items: ['Chè trôi nước'], avoid_items: ['Chuối (nhà kiêng “chúi”)'], notes: 'Giỗ bà nội cúng chay. Con cháu về đông nên thường làm vào cuối tuần gần ngày giỗ.' },
  members: [
    { display_name: 'Ông nội', relation: 'Ông nội', lunar_day: 3, lunar_month: 11, note: '' },
    { display_name: 'Bà nội', relation: 'Bà nội', lunar_day: 15, lunar_month: 2, note: 'Bà ăn chay – cúng mâm chay' },
  ],
  aiPending: [
    { question: 'cúng tất niên khác cúng giao thừa thế nào?', intent: { ritual: 'cung-giao-thua' } },
    { question: 'nhà thuê có cần lập bàn thờ ông địa không', intent: {} },
    { question: 'cúng đầy tháng bé gái làm sớm mấy ngày', intent: { ritual: 'day-thang' } },
  ],
  evalCases: [
    ['Cúng ông Táo ngày nào?', ['23', 'tháng Chạp']],
    ['Mâm ngũ quả miền Nam gồm những gì?', ['mãng cầu', 'dừa', 'đu đủ', 'xoài']],
    ['Người mất tháng nhuận thì giỗ tháng nào?', ['tháng thường']],
    ['Lễ nhập trạch cần chuẩn bị gì?', ['gạo', 'muối']],
    ['Thả cá chép ở đâu?', ['ao', 'hồ']],
  ],
};

module.exports = { REGIONS, SAMPLE_UPDATED, ITEMS, REGION_PRICE, COMMON_ALTAR, RITUALS, PRAYERS, ARTICLES, SUPPLIERS, DEMO };
