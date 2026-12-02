// Làm sạch HTML của bài viết (soạn trong trang quản trị) trước khi hiển thị công khai.
// Chỉ giữ các thẻ định dạng bài viết; bỏ script, sự kiện on*, style tùy ý, iframe…
// Màu chữ chỉ giữ khi người viết chủ động đổi màu; còn lại bài viết dùng màu của giao diện web.

const ALLOWED = new Set(['p', 'br', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'blockquote', 'hr', 'figure', 'figcaption', 'a', 'img', 'span']);
const VOID = new Set(['br', 'hr', 'img']);
const BLOCK = new Set(['p', 'h2', 'h3', 'h4', 'ul', 'ol', 'blockquote', 'figure', 'hr']);
const RENAME = { h1: 'h2', div: 'p', font: 'span', strike: 's', del: 's', ins: 'u' };
const DROP_WITH_CONTENT = /<(script|style|iframe|object|embed|noscript|template|svg|math|textarea|select|button|form)\b[\s\S]*?<\/\1\s*>/gi;

const escText = (s) => s.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/&(?!#?[a-zA-Z0-9]+;)/g, '&amp;');
const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const decode = (s) => String(s).replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function attrs(raw) {
  const out = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*("([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(raw))) out[m[1].toLowerCase()] = decode(m[3] ?? m[4] ?? m[5] ?? '');
  return out;
}
function safeUrl(u, { image } = {}) {
  const v = String(u || '').trim();
  if (/^(https?:)?\/\//i.test(v) || /^\/(?!\/)/.test(v) || /^#/.test(v)) return v;
  if (!image && /^(mailto:|tel:)/i.test(v)) return v;
  if (image && /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(v)) return v.replace(/\s/g, '');
  return null;
}
const COLOR = /^(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\))$/i;
function safeStyle(style, tag) {
  const keep = [];
  for (const decl of String(style || '').split(';')) {
    const i = decl.indexOf(':');
    if (i < 0) continue;
    const k = decl.slice(0, i).trim().toLowerCase();
    const v = decl.slice(i + 1).trim();
    if (k === 'color' && COLOR.test(v)) keep.push(`color:${v}`);
    if (k === 'background-color' && COLOR.test(v) && tag === 'span') keep.push(`background-color:${v}`);
    if (k === 'font-weight' && /^(bold|[6-9]00)$/i.test(v) && tag === 'span') keep.push('font-weight:700');
    if (k === 'font-style' && /^italic$/i.test(v) && tag === 'span') keep.push('font-style:italic');
    if (k === 'text-decoration' || k === 'text-decoration-line') { if (/underline/i.test(v) && tag === 'span') keep.push('text-decoration:underline'); if (/line-through/i.test(v) && tag === 'span') keep.push('text-decoration:line-through'); }
    if (k === 'text-align' && /^(left|center|right|justify)$/i.test(v) && /^(p|h2|h3|h4|li|blockquote|figcaption)$/.test(tag)) keep.push(`text-align:${v.toLowerCase()}`);
  }
  return keep.join(';');
}

function sanitize(html) {
  let s = String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(DROP_WITH_CONTENT, '');
  const out = [];
  const open = [];
  const re = /<\s*(\/)?\s*([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g;
  let last = 0;
  let m;
  while ((m = re.exec(s))) {
    out.push(escText(s.slice(last, m.index)));
    last = re.lastIndex;
    const closing = !!m[1];
    let tag = m[2].toLowerCase();
    const a = attrs(m[3] || '');
    if (tag === 'font' && a.color && COLOR.test(a.color)) a.style = `color:${a.color}`;
    tag = RENAME[tag] || tag;
    if (!ALLOWED.has(tag)) continue;
    if (closing) {
      const idx = tag === 'span' ? Math.max(open.lastIndexOf('span'), open.lastIndexOf('__span')) : open.lastIndexOf(tag);
      if (idx >= 0) { while (open.length > idx) out.push(`</${open.pop()}>`); }
      continue;
    }
    // <li> / <p> chưa đóng mà mở cái mới cùng loại → đóng cái trước
    if ((tag === 'li' || tag === 'p') && open[open.length - 1] === tag) out.push(`</${open.pop()}>`);
    // Khối lớn (danh sách, tiêu đề, ảnh…) không được nằm trong <p> → đóng <p> (và thẻ chữ bên trong) trước
    if (BLOCK.has(tag) && open.includes('p') && !open.slice(open.lastIndexOf('p')).some((t) => t === 'li' || t === 'blockquote' || t === 'figure')) {
      const idx = open.lastIndexOf('p');
      while (open.length > idx) { const t = open.pop(); if (t !== '__span') out.push(`</${t}>`); }
    }
    let attr = '';
    if (tag === 'a') {
      const href = safeUrl(a.href);
      if (!href) continue;
      attr += ` href="${escAttr(href)}"`;
      if (/^(https?:)?\/\//i.test(href)) attr += ' target="_blank" rel="noopener nofollow"';
    }
    if (tag === 'img') {
      const src = safeUrl(a.src, { image: true });
      if (!src) continue;
      attr += ` src="${escAttr(src)}" alt="${escAttr(a.alt || '')}" loading="lazy"`;
    }
    const st = safeStyle(a.style, tag);
    if (st) attr += ` style="${escAttr(st)}"`;
    if (tag === 'span' && !st) { open.push('__span'); continue; } // thẻ span trống: bỏ, giữ chữ bên trong
    out.push(`<${tag}${attr}>`);
    if (!VOID.has(tag)) open.push(tag);
  }
  out.push(escText(s.slice(last)));
  while (open.length) out.push(`</${open.pop()}>`);
  return out.join('').replace(/<\/__span>/g, '').replace(/<p>\s*(<br>)?\s*<\/p>/g, '').replace(/<figure>\s*<\/figure>/g, '').replace(/<(blockquote|h2|h3|h4|p)>\s*(<span[^>]*>\s*)?(<br>)?\s*(<\/span>)?\s*<\/\1>/g, '');
}

// Bài cũ dạng chữ thường (đoạn cách nhau bằng dòng trống) → HTML đoạn văn
const isHtml = (body) => /^\s*</.test(body || '');
function articleHtml(body) {
  if (isHtml(body)) return sanitize(body);
  return String(body || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${escText(p).replace(/\n/g, '<br>')}</p>`).join('');
}
const plainText = (body) => decode(String(body || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

module.exports = { sanitize, articleHtml, plainText, isHtml };
