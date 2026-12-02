// Tầng 0: đọc câu mô tả bằng quy tắc (không tốn AI)
const { normalize } = require('./text');

const RITUAL_RULES = [
  ['ram-thang-gieng', [/ram thang (gieng|1|mot)\b/, /nguyen tieu/, /thuong nguyen/]],
  ['vu-lan', [/vu lan/, /ram thang (bay|7)\b/, /xa toi/, /co hon/, /chung sinh/, /bao hieu/, /trung nguyen/]],
  ['trung-thu', [/trung thu/, /ram thang (tam|8)\b/, /pha co/, /trong trang/]],
  ['tet-doan-ngo', [/doan ngo/, /diet sau bo/, /giet sau bo/, /mung 5 thang 5/, /\b5\/5\b/]],
  ['han-thuc', [/han thuc/, /banh troi/, /mung 3 thang 3/, /\b3\/3\b/]],
  ['thanh-minh', [/thanh minh/, /tao mo/, /tam mo/, /\b(di|tham|sua|don) mo\b/, /chap ma/, /\bmo ma\b/]],
  ['than-tai', [/than tai/, /ong dia/, /tho dia/, /mung 10 thang (gieng|1)\b/]],
  ['ong-cong-ong-tao', [/ong tao/, /ong cong/, /tao quan/, /23 thang (chap|12)/, /\bdua tao\b/]],
  ['tat-nien', [/tat nien/, /cuoi nam/, /ruoc ong ba/]],
  ['cung-giao-thua', [/giao thua/, /dem 30/, /dem ba muoi/, /khoanh khac (sang|chuyen giao) nam/]],
  ['tet-nguyen-dan', [/tet nguyen dan/, /mung (1|mot) thang (gieng|1)\b/, /mung (1|mot|2|hai|3|ba|4|bon) tet/, /\b(ba ngay|ngay|an|don|cung|mam co|co) tet\b/, /hoa vang/, /tet am lich/, /nam moi/]],
  ['nhap-trach', [/nhap trach/, /nha moi/, /tan gia/, /chuyen nha/, /ve nha/, /don nha/, /dong tho/]],
  ['khai-truong', [/khai truong/, /mo cua hang/, /mo quan/, /mo shop/, /mo cong ty/, /khai ma/, /khai xuan/]],
  ['thoi-noi', [/thoi noi/, /(tron|dung|du) (1|mot) tuoi/, /sinh nhat (1|mot) tuoi/, /boc do/]],
  ['day-thang', [/day thang/, /\bba mu\b/, /day cu\b/, /cung mu\b/, /muoi hai ba mu/, /12 ba mu/]],
  ['cung-gio', [/\b(lam|cung|dam|ngay|an|le|co|mam) gio\b/, /\bgio (ong|ba|cha|me|bo|chu|bac|co|di|cu|to|anh|chi|dau|het|hai|ong ba|noi|ngoai)/, /ky nhat/, /tien thuong/]],
  ['mung-mot-ram', [/mung (mot|1)\b/, /\b(ngay|cung|le) ram\b/, /^ram\b/, /\bram (nay|thang)\b/, /\bram\b/]],
];
const REGION_RULES = [
  ['bac', [/mien bac/, /\b(nguoi|dan|kieu|phia|vung|que|o|ngoai|dat) bac\b(?! (lieu|trung bo))/, /bac bo/, /ha noi/, /hai phong/, /nam dinh/, /thai binh/, /hai duong/, /hung yen/, /bac ninh/, /bac giang/, /vinh phuc/, /phu tho/, /thai nguyen/, /quang ninh/, /ha long/, /\bha nam\b/, /ninh binh/, /thanh hoa/, /lao cai/, /sa pa/, /yen bai/, /son la/, /dien bien/, /lang son/, /cao bang/, /ha giang/, /tuyen quang/, /hoa binh/, /bac kan/, /lai chau/]],
  ['trung', [/mien trung/, /\b(nguoi|dan|kieu|phia|vung|que|o) trung\b(?! (thu|nguyen))/, /trung bo/, /tay nguyen/, /\bhue\b/, /thua thien/, /da nang/, /hoi an/, /quang (nam|ngai|binh|tri)/, /nghe an/, /\bvinh\b(?! (long|phuc))/, /ha tinh/, /binh dinh/, /quy nhon/, /phu yen/, /khanh hoa/, /nha trang/, /ninh thuan/, /binh thuan/, /phan thiet/, /kon tum/, /gia lai/, /dak lak/, /dak nong/, /buon ma thuot/, /lam dong/, /da lat/]],
  ['nam', [/mien nam/, /\b(dan|kieu|phia|vung|que) nam\b/, /nguoi (nam bo|mien tay|sai gon)/, /trong nam\b/, /sai gon/, /\bhcm\b/, /\btphcm\b/, /ho chi minh/, /thu duc/, /mien tay/, /nam bo/, /can tho/, /dong nai/, /bien hoa/, /binh duong/, /vung tau/, /ba ria/, /tay ninh/, /binh phuoc/, /long an/, /tien giang/, /my tho/, /ben tre/, /vinh long/, /tra vinh/, /dong thap/, /an giang/, /chau doc/, /kien giang/, /phu quoc/, /hau giang/, /soc trang/, /bac lieu/, /ca mau/]],
];
const TOPIC_RULES = [
  ['le-vat', [/le vat/, /chuan bi (gi|nhung gi)\b/, /\bgom (nhung )?gi\b/, /mam cung/, /\bcan (nhung )?gi\b/, /do cung/, /\bmua gi\b/, /\bcung gi\b/, /mam (co|ngu qua)/]],
  ['thoi-gian', [/ngay nao/, /khi nao/, /luc nao/, /may gio/, /thoi gian/, /hom nao/, /bao gio/]],
  ['y-nghia', [/y nghia/, /tai sao/, /vi sao/, /nguon goc/]],
  ['trinh-tu', [/trinh tu/, /cac buoc/, /lam the nao/, /cach cung/, /thu tu/, /nghi thuc/, /cung nhu the nao/]],
  ['van-khan', [/van khan/, /bai khan/, /khan (gi|the nao|nhu the nao)/, /loi khan/]],
  ['bay-mam', [/bay mam/, /sap xep/, /cach bay/, /dat o dau/, /bay (nhu the nao|the nao)/]],
];
const OUT_OF_SCOPE = [/xem boi/, /tu vi/, /boi toan/, /xem tuoi/, /phong thuy/, /\bbua\b/, /giai han/, /sao han/, /xem ngay tot/, /ngay tot xau/, /tuong so/, /len dong/];

function first(rules, text) {
  for (const [key, pats] of rules) if (pats.some((p) => p.test(text))) return key;
  return null;
}

function parseBudget(raw) {
  const s = String(raw).toLowerCase().replace(/(\d)[.,](\d{3})(?!\d)/g, '$1$2').replace(/(\d)[.,](\d{3})(?!\d)/g, '$1$2');
  let m = s.match(/(\d+(?:[.,]\d+)?)\s*(triệu|trieu|tr)\b/);
  if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * 1e6);
  m = s.match(/(\d+)\s*(k|nghìn|nghin|ngàn|ngan)\b/);
  if (m) return Number(m[1]) * 1000;
  m = s.match(/(\d{5,})\s*(đ|đồng|dong|vnd|vnđ)?/);
  if (m) return Number(m[1]);
  return null;
}

function extract(question) {
  const n = normalize(question);
  const intent = {};
  if (OUT_OF_SCOPE.some((p) => p.test(n))) intent.out_of_scope = true;
  intent.ritual = first(RITUAL_RULES, n);
  intent.region = first(REGION_RULES, n);
  intent.topic = first(TOPIC_RULES, n);
  const people = n.match(/(\d+)\s*(nguoi|khach|thanh vien)/);
  if (people) intent.people = Number(people[1]);
  const trays = n.match(/(\d+)\s*mam\b/);
  if (!intent.people && trays) intent.people = Number(trays[1]) * 6;
  const budget = parseBudget(question);
  if (budget && budget >= 10000) intent.budget = budget;
  if (/\bchay\b/.test(n)) intent.diet = 'chay';
  else if (/\bman\b/.test(n)) intent.diet = 'man';
  if (/don gian|gon nhe|tiet kiem|so sai|it tien/.test(n)) intent.level = 'don-gian';
  else if (/day du|tuom tat|chu dao|linh dinh/.test(n)) intent.level = 'day-du';
  for (const k of Object.keys(intent)) if (intent[k] == null) delete intent[k];
  return intent;
}

module.exports = { extract, parseBudget };
