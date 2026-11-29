// Tầng 0: đọc câu mô tả bằng quy tắc (không tốn AI)
const { normalize } = require('./text');

const RITUAL_RULES = [
  ['ram-thang-gieng', [/ram thang (gieng|1)\b/, /nguyen tieu/]],
  ['vu-lan', [/vu lan/, /ram thang (bay|7)\b/, /xa toi/]],
  ['tet-doan-ngo', [/doan ngo/, /diet sau bo/, /mung 5 thang 5/]],
  ['ong-cong-ong-tao', [/ong tao/, /ong cong/, /tao quan/, /23 thang chap/]],
  ['cung-giao-thua', [/giao thua/]],
  ['nhap-trach', [/nhap trach/, /nha moi/, /tan gia/, /chuyen nha/, /ve nha/]],
  ['khai-truong', [/khai truong/, /mo cua hang/, /mo quan/]],
  ['day-thang', [/day thang/, /ba mu/, /day cu/]],
  ['cung-gio', [/\b(lam|cung|dam|ngay|an|le) gio\b/, /\bgio (ong|ba|cha|me|bo|chu|bac|co|di|cu|to|anh|chi)/, /ky nhat/, /tien thuong/]],
  ['mung-mot-ram', [/mung (mot|1)\b/, /\b(ngay|cung|le) ram\b/, /^ram\b/, /\bram (nay|thang)\b/]],
];
const REGION_RULES = [
  ['bac', [/mien bac/, /ha noi/, /bac bo/, /ngoai bac/, /hai phong/, /nam dinh/, /thai binh/]],
  ['trung', [/mien trung/, /\bhue\b/, /da nang/, /quang (nam|ngai|binh|tri)/, /nghe an/, /ha tinh/, /binh dinh/]],
  ['nam', [/mien nam/, /sai gon/, /\bhcm\b/, /ho chi minh/, /mien tay/, /nam bo/, /can tho/, /dong nai/, /binh duong/]],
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
