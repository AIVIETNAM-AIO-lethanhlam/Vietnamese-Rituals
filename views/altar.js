/*
 * Minh họa "Cách bày mâm": vẽ bàn thờ nhìn từ phía người đứng khấn (SVG thuần, không cần ảnh).
 * Mỗi nghi lễ có cấu hình 3 hàng: trong cùng (sát tường) – giữa – ngoài cùng (gần người khấn).
 * Mỗi món có số thứ tự trên hình, khớp với phần chú thích bên dưới.
 */
const { esc } = require('./ui');

// ---------- Hình vẽ từng món (gốc tọa độ: tâm đáy món đồ) ----------
const C = { copper: '#a54b18', dark: '#823919', ink: '#3f1809', ochre: '#e8aa37', sand: '#f3d994', paper: '#fdf9ed', leaf: '#6f8f3e', leafD: '#4d6630', red: '#c0392b', water: '#bfd9e6' };

const DRAW = {
  'bat-huong': (x, y) => `
    <path d="M${x - 15} ${y - 60}c4-8-4-12 0-22M${x} ${y - 66}c4-8-4-12 0-24M${x + 15} ${y - 60}c4-8-4-12 0-22" stroke="#b9a89a" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/>
    <path d="M${x - 15} ${y - 26}V${y - 58}M${x} ${y - 26}V${y - 64}M${x + 15} ${y - 26}V${y - 58}" stroke="${C.dark}" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="${x - 15}" cy="${y - 58}" r="2.4" fill="${C.red}"/><circle cx="${x}" cy="${y - 64}" r="2.4" fill="${C.red}"/><circle cx="${x + 15}" cy="${y - 58}" r="2.4" fill="${C.red}"/>
    <path d="M${x - 32} ${y - 30}h64l-7 24h-50Z" fill="${C.copper}"/>
    <ellipse cx="${x}" cy="${y - 30}" rx="32" ry="6" fill="${C.ochre}"/>
    <path d="M${x - 22} ${y - 6}h44l3 6h-50Z" fill="${C.dark}"/>
    <path d="M${x - 14} ${y - 18}h28" stroke="${C.sand}" stroke-width="2"/>`,
  'binh-hoa': (x, y, o = {}) => `
    <path d="M${x} ${y - 44}C${x - 6} ${y - 70} ${x - 20} ${y - 82} ${x - 26} ${y - 92}M${x} ${y - 44}V${y - 98}M${x} ${y - 44}C${x + 6} ${y - 70} ${x + 20} ${y - 82} ${x + 26} ${y - 92}" stroke="${C.leafD}" stroke-width="2" fill="none"/>
    <path d="M${x - 4} ${y - 60}c-14-2-20-10-20-16 10 0 18 6 20 16ZM${x + 4} ${y - 66}c14-2 20-10 20-16-10 0-18 6-20 16Z" fill="${C.leaf}"/>
    ${[[-26, -94], [0, -102], [26, -94], [-12, -84], [12, -86]].map(([dx, dy]) => `<g transform="translate(${x + dx} ${y + dy})"><circle r="8" fill="${o.color || C.ochre}"/><circle r="3.2" fill="${C.copper}"/></g>`).join('')}
    <path d="M${x - 10} ${y - 44}h20c0 10 12 16 12 28 0 10-8 16-22 16s-22-6-22-16c0-12 12-18 12-28Z" fill="#5d7f9c"/>
    <path d="M${x - 14} ${y - 22}h28" stroke="${C.paper}" stroke-width="2" opacity=".7"/>`,
  'mam-qua': (x, y) => `
    <path d="M${x - 14} ${y}h28l-4-10h-20Z" fill="${C.dark}"/><rect x="${x - 4}" y="${y - 18}" width="8" height="10" fill="${C.dark}"/>
    <ellipse cx="${x}" cy="${y - 20}" rx="38" ry="6" fill="${C.copper}"/>
    <path d="M${x - 36} ${y - 26}c8-14 20-18 30-16M${x + 36} ${y - 26}c-8-14-20-18-30-16" stroke="${C.leafD}" stroke-width="3" fill="none"/>
    <circle cx="${x - 22}" cy="${y - 32}" r="11" fill="${C.ochre}"/><circle cx="${x + 22}" cy="${y - 32}" r="11" fill="#d9822b"/>
    <circle cx="${x - 9}" cy="${y - 36}" r="12" fill="${C.red}"/><circle cx="${x + 10}" cy="${y - 37}" r="12" fill="${C.leaf}"/>
    <circle cx="${x}" cy="${y - 54}" r="13" fill="#f0c419"/><path d="M${x} ${y - 67}c2-5 6-7 10-7" stroke="${C.leafD}" stroke-width="2" fill="none"/>`,
  nen: (x, y) => `
    <path d="M${x - 14} ${y}h28l-6-8h-16Z" fill="${C.ochre}"/><rect x="${x - 3}" y="${y - 22}" width="6" height="14" fill="${C.ochre}"/><ellipse cx="${x}" cy="${y - 22}" rx="11" ry="3" fill="${C.ochre}"/>
    <rect x="${x - 6}" y="${y - 54}" width="12" height="32" rx="2" fill="${C.red}"/>
    <path d="M${x} ${y - 70}c6 6 5 12 0 14-5-2-6-8 0-14Z" fill="#f5b041"/><path d="M${x} ${y - 64}c2 3 2 5 0 7-2-2-2-4 0-7Z" fill="#fff4c2"/>`,
  'chen-nuoc': (x, y) => [-26, 0, 26].map((dx) => `<path d="M${x + dx - 9} ${y - 14}h18l-3 14h-12Z" fill="${C.paper}" stroke="${C.dark}" stroke-width="1.5"/><ellipse cx="${x + dx}" cy="${y - 14}" rx="9" ry="2.5" fill="${C.water}" stroke="${C.dark}" stroke-width="1.2"/>`).join(''),
  ruou: (x, y) => `
    <path d="M${x - 22} ${y}h18v-30c0-6-4-8-4-14v-8h-10v8c0 6-4 8-4 14Z" fill="#e9e1cf" stroke="${C.dark}" stroke-width="1.5"/><rect x="${x - 17}" y="${y - 56}" width="8" height="6" fill="${C.copper}"/>
    <path d="M${x + 6} ${y - 14}h18l-3 14h-12Z" fill="${C.paper}" stroke="${C.dark}" stroke-width="1.5"/>`,
  'trau-cau': (x, y) => `
    <ellipse cx="${x}" cy="${y - 4}" rx="30" ry="6" fill="${C.paper}" stroke="${C.dark}" stroke-width="1.5"/>
    <path d="M${x - 20} ${y - 8}c4-14 14-18 20-16-2 10-10 16-20 16ZM${x + 20} ${y - 8}c-4-14-14-18-20-16 2 10 10 16 20 16Z" fill="${C.leaf}"/>
    <circle cx="${x}" cy="${y - 14}" r="7" fill="#c49a5b"/>`,
  'mam-co': (x, y, o = {}) => `
    <ellipse cx="${x}" cy="${y - 6}" rx="78" ry="12" fill="${C.dark}"/><ellipse cx="${x}" cy="${y - 10}" rx="78" ry="12" fill="${C.copper}"/>
    ${(o.chay
      ? [[-48, '#8fb35a'], [-18, '#f3d994'], [14, '#6f8f3e'], [44, '#e9e1cf']]
      : [[-48, '#f0c419'], [-18, '#e07b39'], [14, '#f3d994'], [44, '#c0392b']]).map(([dx, f]) => `<ellipse cx="${x + dx}" cy="${y - 16}" rx="15" ry="5" fill="${C.paper}" stroke="${C.dark}" stroke-width="1"/><ellipse cx="${x + dx}" cy="${y - 19}" rx="10" ry="5" fill="${f}"/>`).join('')}
    <path d="M${x - 66} ${y - 14}h10M${x + 58} ${y - 14}h10" stroke="${C.ink}" stroke-width="2"/>`,
  'mu-ao': (x, y) => `
    <rect x="${x - 34}" y="${y - 8}" width="68" height="8" rx="2" fill="${C.ochre}"/>
    <path d="M${x - 20} ${y - 8}c0-24 6-32 20-32s20 8 20 32Z" fill="#1f5f8b"/><path d="M${x - 20} ${y - 22}h40" stroke="${C.ochre}" stroke-width="3"/>
    <path d="M${x - 20} ${y - 30}l-22-6 2 8 20 4ZM${x + 20} ${y - 30}l22-6-2 8-20 4Z" fill="#1f5f8b"/>
    <circle cx="${x}" cy="${y - 34}" r="4" fill="${C.ochre}"/>`,
  'ca-chep': (x, y) => `
    <path d="M${x - 34} ${y - 30}h68c0 18-14 30-34 30s-34-12-34-30Z" fill="${C.water}" stroke="${C.dark}" stroke-width="1.5"/>
    <ellipse cx="${x}" cy="${y - 30}" rx="34" ry="5" fill="#d6e9f2" stroke="${C.dark}" stroke-width="1.2"/>
    <path d="M${x - 14} ${y - 16}c6-8 18-8 24 0-6 8-18 8-24 0ZM${x + 10} ${y - 16}l8-6v12Z" fill="#e8742f"/><circle cx="${x - 9}" cy="${y - 17}" r="1.5" fill="${C.ink}"/>`,
  'mam-12': (x, y) => `
    <ellipse cx="${x}" cy="${y - 6}" rx="80" ry="12" fill="${C.dark}"/><ellipse cx="${x}" cy="${y - 10}" rx="80" ry="12" fill="${C.copper}"/>
    ${Array.from({ length: 12 }, (_, i) => { const dx = -60 + (i % 6) * 24, dy = i < 6 ? -16 : -8; return `<ellipse cx="${x + dx}" cy="${y + dy}" rx="8" ry="3.5" fill="${C.paper}" stroke="${C.dark}" stroke-width="1"/><ellipse cx="${x + dx}" cy="${y + dy - 2}" rx="5" ry="2.5" fill="${i % 2 ? '#f0c419' : '#e07b39'}"/>`; }).join('')}`,
  'mam-duc-ong': (x, y) => `
    <ellipse cx="${x}" cy="${y - 6}" rx="40" ry="8" fill="${C.dark}"/><ellipse cx="${x}" cy="${y - 9}" rx="40" ry="8" fill="${C.copper}"/>
    <ellipse cx="${x - 12}" cy="${y - 14}" rx="12" ry="5" fill="${C.paper}" stroke="${C.dark}"/><ellipse cx="${x - 12}" cy="${y - 17}" rx="8" ry="4" fill="#e07b39"/>
    <ellipse cx="${x + 14}" cy="${y - 14}" rx="12" ry="5" fill="${C.paper}" stroke="${C.dark}"/><ellipse cx="${x + 14}" cy="${y - 17}" rx="8" ry="4" fill="#f0c419"/>`,
};

// ---------- Mô tả chi tiết từng món ----------
const DESC = {
  'bat-huong': ['Bát hương', 'Đặt chính giữa, ở hàng trong cùng và cao nhất – là trung tâm của bàn thờ. Các lễ vật khác bày cân đối hai bên bát hương, không đặt món nào che khuất.'],
  'mam-qua': ['Mâm ngũ quả', 'Bên trái bát hương (nhìn từ ngoài vào). Chọn quả tươi, lành lặn; quả to xếp dưới làm đế, quả nhỏ xếp lên trên, cao dần vào giữa.'],
  'binh-hoa': ['Bình hoa', 'Bên phải bát hương (nhìn từ ngoài vào) – nhiều nơi gọi là “Đông bình, Tây quả”. Cắm hoa tươi vừa tầm, không cao che bát hương; tránh hoa giả, hoa có gai.'],
  'chen-nuoc': ['Chén nước sạch', 'Ba chén (hoặc một chén) nước sạch đặt hàng giữa, ngay trước bát hương. Thay nước mới mỗi lần cúng.'],
  ruou: ['Rượu', 'Chai rượu và chén rượu đặt hàng giữa, cạnh chén nước. Rót rượu sau khi thắp hương.'],
  'trau-cau': ['Đĩa trầu cau', 'Đặt hàng giữa, trước bát hương. Trầu cau tượng trưng cho sự gắn kết, là lễ vật mở đầu trong nhiều nghi lễ.'],
  nen: ['Cặp nến (hoặc đèn)', 'Một cặp đặt đối xứng hai bên, ở phía ngoài. Thắp nến trước khi thắp hương; để nến cách xa hoa, giấy tiền để an toàn.'],
  'mam-co': ['Mâm cỗ', 'Đặt phía trước, gần người khấn nhất, ngay trục giữa bát hương. Bày bát, đũa theo số người được mời; món chính (gà, xôi…) để giữa mâm.'],
  'mu-ao': ['Mũ áo ông Công ông Táo', 'Bộ mũ áo (hai mũ ông, một mũ bà) đặt hàng giữa, trước bát hương. Sau lễ hóa cùng vàng mã.'],
  'ca-chep': ['Chậu cá chép', 'Đặt cạnh mũ áo, trước bát hương; cá còn sống, để trong chậu nước. Sau lễ thả cá ra ao hồ sạch.'],
  'mam-12': ['Mâm 12 bà mụ', 'Chia 12 phần nhỏ giống nhau (chè, xôi, bánh…) đặt trên một mâm, ở giữa phía ngoài.'],
  'mam-duc-ong': ['Mâm Đức Ông', 'Mâm nhỏ riêng, đặt bên cạnh mâm 12 bà mụ.'],
};

// Cấu hình bố trí theo nghi lễ: [hàng trong, hàng giữa, hàng ngoài]
const BASE = { back: ['mam-qua', 'bat-huong', 'binh-hoa'], mid: ['chen-nuoc'], front: ['nen', 'mam-co', 'nen'] };
const LAYOUTS = {
  'cung-gio': BASE,
  'mung-mot-ram': { back: BASE.back, mid: ['chen-nuoc'], front: ['nen', 'trau-cau', 'nen'], extra: { 'trau-cau': 'Nếu có lễ mặn, đặt mâm mặn ở vị trí này thay cho đĩa trầu cau.' } },
  'ong-cong-ong-tao': { back: BASE.back, mid: ['mu-ao', 'ca-chep'], front: ['nen', 'mam-co', 'nen'] },
  'cung-giao-thua': { back: BASE.back, mid: ['ruou'], front: ['nen', 'mam-co', 'nen'] },
  'ram-thang-gieng': { back: BASE.back, mid: ['chen-nuoc'], front: ['nen', 'mam-co', 'nen'] },
  'vu-lan': { back: BASE.back, mid: ['chen-nuoc'], front: ['nen', 'mam-co', 'nen'], chay: true },
  'tet-doan-ngo': { back: BASE.back, mid: ['ruou'], front: ['nen', 'mam-co', 'nen'] },
  'nhap-trach': { back: BASE.back, mid: ['trau-cau'], front: ['nen', 'mam-co', 'nen'] },
  'khai-truong': { back: BASE.back, mid: ['trau-cau'], front: ['nen', 'mam-co', 'nen'] },
  'day-thang': { back: BASE.back, mid: ['chen-nuoc'], front: ['mam-12', 'mam-duc-ong'] },
  'thoi-noi': { back: BASE.back, mid: ['chen-nuoc'], front: ['mam-12', 'mam-duc-ong'] },
};
const PLACE = {
  'cung-giao-thua': 'Mâm ngoài trời bày trên bàn đặt trước cửa, hướng ra ngoài; mâm trong nhà bày như cúng gia tiên theo hình.',
  'ong-cong-ong-tao': 'Bày ở bàn thờ ông Táo hoặc gian bếp tùy nếp nhà.',
  'nhap-trach': 'Bàn lễ đặt giữa nhà, hướng ra cửa chính.',
  'khai-truong': 'Bàn lễ đặt trang trọng gần lối vào cửa hàng, hướng ra ngoài.',
  'vu-lan': 'Mâm chay bày trên bàn thờ trong nhà theo hình; mâm cúng chúng sinh bày riêng ở ngoài cửa.',
};

function altarSection(r, variant = {}) {
  const L = LAYOUTS[r.slug] || BASE;
  const chay = L.chay || variant.diet === 'chay';
  const W = 640, H = 380;
  const rows = [
    { keys: L.back, y: 176, xs: [196, 320, 444] },
    { keys: L.mid, y: 240, xs: L.mid.length === 2 ? [250, 410] : [320] },
    { keys: L.front, y: 300, xs: L.front.length === 2 ? [250, 430] : [150, 320, 490] },
  ];
  let n = 0;
  const legend = [];
  const seen = {};
  const parts = rows.map((row) => row.keys.map((k, i) => {
    const x = row.xs[i] ?? 320, y = row.y;
    let num = seen[k];
    if (!num) { num = seen[k] = ++n; legend.push(k); }
    const art = DRAW[k](x, y, { chay, color: r.slug === 'vu-lan' ? '#f4a6b8' : undefined });
    const top = { 'bat-huong': 92, 'binh-hoa': 112, 'mam-qua': 70, nen: 74, 'mam-co': 30, 'chen-nuoc': 20, ruou: 58, 'trau-cau': 24, 'mu-ao': 44, 'ca-chep': 36, 'mam-12': 30, 'mam-duc-ong': 26 }[k] || 40;
    const bx = x + ({ 'mam-co': 70, 'mam-12': 72, 'mam-duc-ong': 34, 'chen-nuoc': 40 }[k] || 26);
    return `<g>${art}<g class="num"><circle cx="${bx}" cy="${y - top}" r="11" fill="${C.ink}"/><text x="${bx}" y="${y - top + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff" font-family="system-ui, sans-serif">${num}</text></g></g>`;
  }).join('')).join('');

  const svg = `<svg class="altar-svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="altar-t altar-d">
    <title id="altar-t">Sơ đồ cách bày mâm ${esc(r.name.toLowerCase())}</title>
    <desc id="altar-d">${legend.map((k, i) => `${i + 1}. ${DESC[k][0]}`).join('; ')}</desc>
    <rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="#f9edcc"/>
    <rect x="70" y="18" width="500" height="120" rx="6" fill="#f3e2b4"/>
    <text x="320" y="40" text-anchor="middle" font-size="12" fill="#823919" font-family="system-ui, sans-serif" letter-spacing=".5">Phía trong (sát tường)</text>
    <path d="M110 150h420l-30 22H140Z" fill="#c98a4b"/>
    <path d="M60 188h520l40 132H20Z" fill="#b8733a"/>
    <path d="M60 188h520" stroke="#8a4b22" stroke-width="2"/>
    <rect x="20" y="320" width="600" height="14" fill="#8a4b22"/>
    <rect x="44" y="334" width="16" height="30" fill="#8a4b22"/><rect x="580" y="334" width="16" height="30" fill="#8a4b22"/>
    ${parts}
    <text x="320" y="372" text-anchor="middle" font-size="12" fill="#823919" font-family="system-ui, sans-serif">Phía ngoài – người khấn đứng ở đây, nhìn vào</text>
    <text x="32" y="182" font-size="12" fill="#823919" font-family="system-ui, sans-serif">Trái</text><text x="608" y="182" text-anchor="end" font-size="12" fill="#823919" font-family="system-ui, sans-serif">Phải</text>
  </svg>`;

  const items = legend.map((k, i) => {
    const [name, d] = DESC[k];
    const label = k === 'mam-co' && chay ? 'Mâm cỗ chay' : name;
    const extra = (L.extra || {})[k];
    return `<li><span class="altar-num">${i + 1}</span><div><strong>${esc(label)}</strong><p>${esc(d)}${extra ? ` ${esc(extra)}` : ''}</p></div></li>`;
  }).join('');

  return `<figure class="altar">${svg}<figcaption class="small muted">Hình minh họa nhìn từ phía người đứng khấn: trên cùng là phía trong sát tường, dưới cùng là phía ngoài. “Trái/phải” tính theo hướng nhìn của người khấn.</figcaption></figure>
    <ol class="altar-legend">${items}</ol>
    ${PLACE[r.slug] || r.tray_layout ? `<div class="note"><strong>Lưu ý cho lễ này.</strong> ${esc(PLACE[r.slug] || r.tray_layout)}</div>` : ''}`;
}

module.exports = { altarSection };
