/*
 * Dữ liệu mẫu Marketplace: sản phẩm do QUẢN TRỊ VIÊN đăng, mỗi sản phẩm gắn với một nhà cung cấp (supplier_id ẩn).
 * Ảnh nằm trong /public/img – thay file cùng tên để cập nhật ảnh thật.
 * Tất cả là dữ liệu MINH HỌA, không phải cửa hàng / giá thật.
 */
const CATEGORIES = [
  ['hoa-tuoi', 'Hoa tươi'],
  ['trai-cay', 'Trái cây'],
  ['nhang-den-nen', 'Nhang, đèn và nến'],
  ['vat-pham-tho-cung', 'Vật phẩm thờ cúng'],
  ['thuc-pham', 'Thực phẩm'],
  ['mam-cung-chay', 'Mâm cúng chay'],
  ['mam-cung-man', 'Mâm cúng mặn'],
  ['mam-cung-tron-goi', 'Mâm cúng trọn gói'],
  ['dich-vu', 'Dịch vụ chuẩn bị lễ vật'],
];

// Thông tin bổ sung cho nhà cung cấp mẫu (theo slug trong seed.js)
const SUPPLIER_EXTRA = {
  'tiem-hoa-sen-hong': { email: 'senhong@example.com', contact_name: 'Chị Hồng', branches: [{ name: 'Cơ sở chính', address: '12 đường Mẫu, Quận 3, TP. Hồ Chí Minh', phone: '0900000001' }, { name: 'Chi nhánh Phú Nhuận', address: '88 đường Mẫu, Phú Nhuận, TP. Hồ Chí Minh', phone: '0900000011' }] },
  'mam-cung-an-binh': { email: 'anbinh@example.com', contact_name: 'Anh Bình', branches: [{ name: 'Bếp chính', address: '45 đường Mẫu, Bình Thạnh, TP. Hồ Chí Minh', phone: '0900000002' }] },
  'trai-cay-mien-tay': { email: 'mientay@example.com', contact_name: 'Cô Tư', branches: [{ name: 'Sạp chính', address: '8 đường Mẫu, Quận 10, TP. Hồ Chí Minh', phone: '0900000003' }] },
  'do-tho-phuc-loc': { email: 'phucloc@example.com', contact_name: 'Chú Lộc', branches: [{ name: 'Cửa hàng', address: '101 đường Mẫu, Quận 5, TP. Hồ Chí Minh', phone: '0900000004' }] },
  'hoa-tuoi-hang-ma': { email: 'hangma@example.com', contact_name: 'Chị Mai', branches: [{ name: 'Cửa hàng', address: '20 phố Mẫu, Hoàn Kiếm, Hà Nội', phone: '0900000005' }] },
  'co-ba-cau-giay': { email: 'caugiay@example.com', contact_name: 'Bà Ba', branches: [{ name: 'Bếp chính', address: '7 ngõ Mẫu, Cầu Giấy, Hà Nội', phone: '0900000006' }, { name: 'Điểm nhận Đống Đa', address: '30 phố Mẫu, Đống Đa, Hà Nội', phone: '0900000016' }] },
  'cho-que-dong-da': { email: 'choque@example.com', contact_name: 'Anh Quế', branches: [{ name: 'Sạp chính', address: '55 phố Mẫu, Đống Đa, Hà Nội', phone: '0900000007' }] },
  'le-vat-song-han': { email: 'songhan@example.com', contact_name: 'Chị Hàn', branches: [{ name: 'Cửa hàng', address: '3 đường Mẫu, Hải Châu, Đà Nẵng', phone: '0900000008' }] },
};

const opt = (...rows) => rows.map(([name, price]) => ({ name, price }));
const spec = (...rows) => rows.map(([label, value]) => ({ label, value }));

// [slug, tên, danh mục, slug NCC, giá, đơn vị, ảnh[], mô tả, quy cách (options), thông số (specs), phục vụ, chay/mặn, nổi bật]
const PRODUCTS = [
  ['hoa-sen-hong-10-bong', 'Hoa sen hồng (10 bông)', 'hoa-tuoi', 'tiem-hoa-sen-hong', 95000, 'bó', ['bv-hoa-sen', 'sp-hoa-tuoi'], 'Sen hồng búp tươi trong ngày, hợp cúng Rằm, Vu Lan và lễ chùa. Cắt cuống, bóc lá ngoài sẵn.', opt(['10 bông', 95000], ['20 bông', 180000]), spec(['Độ tươi', 'Hái trong ngày'], ['Giao hàng', 'Quận 1, 3, 10, Phú Nhuận'], ['Bảo quản', 'Cắm nước sạch, thay nước mỗi ngày']), null, null, true],
  ['binh-hoa-cung-tong-hong', 'Bình hoa cúng tông hồng', 'hoa-tuoi', 'tiem-hoa-sen-hong', 180000, 'bình', ['sp-hoa-tuoi', 'bv-hoa-sen'], 'Bình hoa cắm sẵn tông hồng nhẹ, vừa bàn thờ gia tiên. Bình gốm men lam đi kèm.', opt(['Bình nhỏ (cao 35 cm)', 180000], ['Bình lớn (cao 50 cm)', 260000]), spec(['Kích thước', '35–50 cm'], ['Kèm bình', 'Có, gốm men lam'], ['Độ bền', '4–6 ngày']), null, null, true],
  ['hoa-cuc-vang', 'Hoa cúc vàng cúng', 'hoa-tuoi', 'hoa-tuoi-hang-ma', 65000, 'bó', ['dip-khai-truong', 'sp-hoa-tuoi'], 'Cúc vàng đại đóa – loài hoa phổ biến nhất trên bàn thờ miền Bắc, giữ được lâu.', opt(['Bó 10 cành', 65000], ['Bó 20 cành', 120000]), spec(['Độ bền', '7–10 ngày'], ['Giao hàng', 'Hoàn Kiếm, Ba Đình, Đống Đa']), null, null, false],
  ['mam-ngu-qua-mien-nam', 'Mâm ngũ quả miền Nam', 'trai-cay', 'trai-cay-mien-tay', 190000, 'mâm', ['sp-trai-cay', 'dip-mung-mot-ram'], 'Mãng cầu, dừa, đu đủ, xoài, sung – “cầu vừa đủ xài” theo cách gọi miền Nam. Xếp sẵn trên đĩa.', opt(['Mâm nhỏ', 190000], ['Mâm vừa', 260000], ['Mâm lớn', 350000]), spec(['Thành phần', 'Mãng cầu, dừa, đu đủ, xoài, sung'], ['Xếp sẵn', 'Có'], ['Giao hàng', 'Quận 10, 11, Tân Bình']), null, null, true],
  ['mam-ngu-qua-mien-bac', 'Mâm ngũ quả miền Bắc', 'trai-cay', 'cho-que-dong-da', 220000, 'mâm', ['dip-mung-mot-ram', 'sp-trai-cay'], 'Nải chuối xanh đỡ bưởi, phật thủ, quýt, hồng – bày theo kiểu truyền thống miền Bắc.', opt(['Mâm vừa', 220000], ['Mâm lớn', 320000]), spec(['Thành phần', 'Chuối, bưởi, quýt, hồng, phật thủ (theo mùa)'], ['Giao hàng', 'Nội thành Hà Nội']), null, null, false],
  ['gio-trai-cay-theo-mua', 'Giỏ trái cây theo mùa', 'trai-cay', 'cho-que-dong-da', 250000, 'giỏ', ['sp-trai-cay'], 'Giỏ quà trái cây tươi theo mùa, hợp làm lễ biếu hoặc cúng đầy tháng.', opt(['Giỏ 3 kg', 250000], ['Giỏ 5 kg', 390000]), spec(['Trọng lượng', '3–5 kg'], ['Gói quà', 'Có thiệp và nơ']), null, null, false],
  ['bo-nhang-tram-nen', 'Bộ nhang trầm và cặp nến', 'nhang-den-nen', 'do-tho-phuc-loc', 85000, 'bộ', ['sp-nhang-den'], 'Nhang trầm ít khói và một cặp nến đỏ cao 25 cm, đủ dùng cho một lễ.', opt(['Bộ tiêu chuẩn', 85000], ['Bộ cao cấp (trầm nguyên chất)', 160000]), spec(['Nhang', 'Trầm, ít khói, 30 cm'], ['Nến', 'Cặp đỏ 25 cm']), null, null, true],
  ['den-dau-tho-dong', 'Đèn dầu thờ bằng đồng', 'nhang-den-nen', 'do-tho-phuc-loc', 160000, 'cái', ['sp-nhang-den'], 'Đèn dầu đồng vàng đúc, giữ lửa ổn định suốt buổi lễ.', opt(['Cao 20 cm', 160000], ['Cao 30 cm', 240000]), spec(['Chất liệu', 'Đồng vàng'], ['Bảo hành', '12 tháng']), null, null, false],
  ['bo-binh-gom-men-lam', 'Bộ đồ thờ gốm men lam', 'vat-pham-tho-cung', 'do-tho-phuc-loc', 650000, 'bộ', ['sp-binh-gom'], 'Bộ bình hoa, bát hương, đĩa quả gốm men lam vẽ tay – hợp bàn thờ gia tiên.', opt(['Bộ 5 món', 650000], ['Bộ 7 món', 890000]), spec(['Chất liệu', 'Gốm men lam'], ['Xuất xứ', 'Làng gốm (mẫu)']), null, null, true],
  ['bat-huong-gom', 'Bát hương gốm men lam', 'vat-pham-tho-cung', 'do-tho-phuc-loc', 320000, 'cái', ['sp-binh-gom', 'sp-nhang-den'], 'Bát hương men lam vẽ rồng, đường kính 16 cm.', opt(['Phi 14 cm', 260000], ['Phi 16 cm', 320000], ['Phi 18 cm', 420000]), spec(['Chất liệu', 'Gốm men lam'], ['Lưu ý', 'Nên nhờ người có kinh nghiệm bốc bát hương']), null, null, false],
  ['bo-mu-ao-ong-tao', 'Bộ mũ áo ông Công ông Táo', 'vat-pham-tho-cung', 'do-tho-phuc-loc', 45000, 'bộ', ['dip-tho-cung'], 'Hai mũ ông, một mũ bà kèm áo, hia – dùng cho lễ 23 tháng Chạp.', opt(['Bộ thường', 45000], ['Bộ lớn', 70000]), spec(['Dùng cho', 'Cúng ông Công ông Táo']), null, null, false],
  ['xoi-gac', 'Xôi gấc', 'thuc-pham', 'mam-cung-an-binh', 55000, 'đĩa', ['dip-le-tet'], 'Xôi gấc đỏ dẻo, nấu trong ngày, có thể in khuôn hình hoa.', opt(['Đĩa nhỏ', 55000], ['Đĩa lớn', 90000]), spec(['Nấu', 'Trong ngày'], ['Bảo quản', 'Dùng trong 24 giờ']), 2, 'chay', false],
  ['banh-chung', 'Bánh chưng gói lá dong', 'thuc-pham', 'co-ba-cau-giay', 120000, 'cái', ['dip-le-tet'], 'Bánh chưng nếp cái hoa vàng, nhân đậu xanh thịt ba chỉ, luộc 10 tiếng.', opt(['Cái 1 kg', 120000], ['Cặp 2 cái', 230000]), spec(['Trọng lượng', '1 kg/cái'], ['Bảo quản', '5–7 ngày nơi thoáng mát']), 4, 'man', false],
  ['ga-luoc-nguyen-con', 'Gà luộc nguyên con', 'thuc-pham', 'co-ba-cau-giay', 380000, 'con', ['sp-mam-man'], 'Gà ta luộc vàng óng, tạo dáng sẵn để đặt mâm cúng.', opt(['1,2–1,5 kg', 380000], ['1,6–2 kg', 480000]), spec(['Loại gà', 'Gà ta'], ['Tạo dáng', 'Có, ngậm hoa hồng']), 6, 'man', false],
  ['mam-chay-ram-4-nguoi', 'Mâm cúng chay Rằm 4 người', 'mam-cung-chay', 'mam-cung-an-binh', 380000, 'mâm', ['sp-mam-chay', 'nl-mam-cung'], 'Đậu hũ sốt cà, nấm xào, canh rau củ, xôi, chè – thanh đạm cho ngày Rằm, mùng Một.', opt(['4 người', 380000], ['6 người', 520000]), spec(['Thành phần', 'Đậu hũ, nấm xào, canh rau củ, xôi, chè'], ['Giao', 'Trước giờ cúng 1 tiếng']), 4, 'chay', true],
  ['mam-chay-vu-lan', 'Mâm chay Vu Lan 6 người', 'mam-cung-chay', 'le-vat-song-han', 520000, 'mâm', ['nl-mam-cung', 'sp-mam-chay'], 'Mâm chay báo hiếu cho Rằm tháng Bảy, gồm 7 món và chè.', opt(['6 người', 520000], ['8 người', 680000]), spec(['Số món', '7 món + chè'], ['Giao hàng', 'Hải Châu, Thanh Khê, Sơn Trà']), 6, 'chay', false],
  ['mam-gio-mien-nam-6-nguoi', 'Mâm cúng giỗ miền Nam 6 người', 'mam-cung-man', 'mam-cung-an-binh', 650000, 'mâm', ['sp-mam-man', 'dip-ngay-gio'], 'Xôi, thịt kho hột vịt, chả giò, canh khổ qua, chè và mâm ngũ quả – đủ một mâm giỗ miền Nam.', opt(['6 người', 650000], ['8 người', 850000], ['10 người', 1050000]), spec(['Thành phần', 'Xôi, thịt kho hột vịt, chả giò, canh khổ qua, chè, ngũ quả'], ['Giao', 'Trước giờ cúng 1 tiếng']), 6, 'man', true],
  ['mam-co-gio-mien-bac', 'Mâm cỗ giỗ miền Bắc 6 người', 'mam-cung-man', 'co-ba-cau-giay', 720000, 'mâm', ['dip-ngay-gio', 'sp-mam-man'], 'Gà luộc, xôi gấc, giò lụa, nem rán, canh măng, miến xào – bốn bát sáu đĩa truyền thống.', opt(['6 người', 720000], ['10 người', 1150000]), spec(['Thành phần', 'Gà luộc, xôi gấc, giò lụa, nem rán, canh măng, miến xào'], ['Giao hàng', 'Nội thành Hà Nội']), 6, 'man', false],
  ['mam-tat-nien-8-nguoi', 'Mâm cúng Tất niên 8 người', 'mam-cung-man', 'mam-cung-an-binh', 950000, 'mâm', ['dip-le-tet', 'sp-mam-man'], 'Mâm cúng cuối năm: gà luộc, xôi gấc, thịt kho, chả giò, canh khổ qua, bánh tét.', opt(['8 người', 950000], ['12 người', 1350000]), spec(['Thành phần', 'Gà luộc, xôi gấc, thịt kho, chả giò, canh khổ qua, bánh tét']), 8, 'man', false],
  ['tron-goi-nhap-trach', 'Trọn gói lễ nhập trạch', 'mam-cung-tron-goi', 'le-vat-song-han', 1250000, 'gói', ['dip-nhap-trach', 'nl-ban-tho'], 'Đủ lễ vật nhập trạch: bếp than hồng, mâm ngũ quả, hoa, gà luộc, xôi, nhang đèn – kèm hướng dẫn trình tự.', opt(['Gói cơ bản', 1250000], ['Gói đầy đủ', 1850000]), spec(['Gồm', 'Lễ vật + hướng dẫn trình tự'], ['Đặt trước', 'Ít nhất 2 ngày']), 6, 'man', true],
  ['tron-goi-khai-truong', 'Trọn gói lễ khai trương', 'mam-cung-tron-goi', 'mam-cung-an-binh', 1450000, 'gói', ['dip-khai-truong', 'sp-trai-cay'], 'Lễ vật khai trương cửa hàng, công ty: heo quay, mâm ngũ quả, hoa, gạo muối, vàng mã.', opt(['Gói cơ bản', 1450000], ['Gói có heo quay nguyên con', 3200000]), spec(['Gồm', 'Lễ vật + bày tại chỗ'], ['Đặt trước', 'Ít nhất 3 ngày']), 10, 'man', false],
  ['tron-goi-day-thang', 'Mâm cúng đầy tháng trọn gói', 'mam-cung-tron-goi', 'co-ba-cau-giay', 990000, 'gói', ['dip-tho-cung', 'sp-mam-man'], 'Mâm 12 bà mụ và mâm Đức Ông: 12 phần chè, xôi, bánh; gà luộc; hoa; giấy tiền.', opt(['Bé trai', 990000], ['Bé gái', 990000]), spec(['Gồm', 'Mâm 12 bà mụ + mâm Đức Ông']), 8, 'man', false],
  ['dv-bay-mam-tai-nha', 'Dịch vụ bày mâm tại nhà', 'dich-vu', 'le-vat-song-han', 300000, 'lần', ['nl-ban-tho', 'dip-tho-cung'], 'Người có kinh nghiệm đến nhà bày mâm, sắp xếp bàn thờ đúng thứ tự trước giờ cúng.', opt(['Trong 1 giờ', 300000], ['Trọn buổi lễ', 550000]), spec(['Khu vực', 'Đà Nẵng'], ['Đặt trước', 'Ít nhất 1 ngày']), null, null, false],
  ['dv-lau-don-ban-tho', 'Dịch vụ lau dọn bàn thờ', 'dich-vu', 'do-tho-phuc-loc', 350000, 'lần', ['nl-ban-tho'], 'Lau dọn, bao sái đồ thờ, sắp xếp lại bàn thờ vào dịp cuối năm.', opt(['Bàn thờ nhỏ', 350000], ['Bàn thờ lớn', 550000]), spec(['Khu vực', 'Quận 5, 6, 10, 11'], ['Thời gian', '1–2 giờ']), null, null, false],
  ['tra-cung-thai-nguyen', 'Trà Thái Nguyên dâng cúng', 'thuc-pham', 'do-tho-phuc-loc', 40000, 'gói', ['dip-mung-mot-ram'], 'Trà búp Thái Nguyên gói 100 g, dâng cúng hoặc pha mời khách.', opt(['Gói 100 g', 40000], ['Hộp 250 g', 95000]), spec(['Trọng lượng', '100–250 g']), null, 'chay', false],
];

function catalogRows(supplierIdBySlug, now = new Date().toISOString()) {
  return PRODUCTS.map((p, i) => {
    const [slug, name, category, sup, price, unit, imgs, description, options, specs, serves, diet, featured] = p;
    return {
      id: i + 1, slug, name, category, supplier_id: supplierIdBySlug[sup], item_id: null,
      kind: category.startsWith('mam-cung') ? 'tray' : category === 'dich-vu' ? 'service' : 'item',
      price_low: price, price_high: null, unit, components: null, serves, diet,
      description, images: imgs.map((x) => `/img/${x}.jpg`), options, specs, featured,
      in_stock: true, status: 'approved', created_at: now, updated_at: now,
    };
  });
}
const CATEGORY_NAME = Object.fromEntries(CATEGORIES);

module.exports = { CATEGORIES, CATEGORY_NAME, SUPPLIER_EXTRA, PRODUCTS, catalogRows };
