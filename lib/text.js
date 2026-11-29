// Tiện ích văn bản tiếng Việt dùng chung (máy chủ)

/** Bỏ dấu, chữ thường, bỏ dấu câu – dùng để so khớp câu hỏi và tìm kiếm */
function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Từ dừng tiếng Việt (đã bỏ dấu) – không mang nghĩa khi tìm kiếm
const STOP = new Set('la gi the nao co khong cua va cho toi minh nha ban can nhung cac mot nhu vay thi de duoc nen hay o tai voi khi nao bao nhieu sao ve ra vao di den tu cung lam phai neu ma roi chua da se dang rat qua lai con em anh chi a a oi nhe nha a vay ha ah e uh'.split(' '));

function tokens(s) {
  return [...new Set(normalize(s).split(' ').filter((w) => w.length > 1 && !STOP.has(w)))];
}

/** Độ giống nhau theo trigram (giống pg_trgm.similarity) */
function trigrams(s) {
  const set = new Set();
  for (const w of normalize(s).split(' ')) {
    if (!w) continue;
    const p = `  ${w} `;
    for (let i = 0; i < p.length - 2; i++) set.add(p.slice(i, i + 3));
  }
  return set;
}
function similarity(a, b) {
  const A = trigrams(a);
  const B = trigrams(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function vnd(n) {
  if (n == null) return '';
  return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + 'đ';
}

module.exports = { normalize, tokens, similarity, esc, vnd };
