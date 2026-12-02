/*
 * Trợ lý hỏi đáp lên kế hoạch nghi lễ.
 *
 * Cách làm "có căn cứ": câu hỏi được đọc bằng quy tắc (lib/intent.js) để lấy dịp lễ, vùng miền, số người,
 * ngân sách…; danh sách lễ vật và giá lấy từ dữ liệu của web (lib/content.js → buildPlan). Mô hình AI chỉ
 * viết lời giải thích dựa trên số liệu đó, không tự bịa giá.
 *
 * Mô hình miễn phí dùng được (đặt khóa trong biến môi trường, có cái nào dùng cái đó, lỗi thì chuyển cái sau):
 *   1. Google Gemini  – GEMINI_API_KEY (lấy miễn phí ở https://aistudio.google.com/apikey), GEMINI_MODEL tùy chọn
 *   2. Groq           – GROQ_API_KEY   (lấy miễn phí ở https://console.groq.com/keys),     GROQ_MODEL tùy chọn
 * Không có khóa nào, hoặc cả hai đều lỗi → trả lời theo mẫu soạn sẵn từ cùng dữ liệu (web vẫn chạy được).
 */
const C = require('./content');
const { extract } = require('./intent');

const LEVEL_NAME = { 'don-gian': 'đơn giản', 'day-du': 'đầy đủ' };
const DIET_NAME = { man: 'cúng mặn', chay: 'cúng chay' };
const NEED_NAME = { 'bat-buoc': 'bắt buộc', 'nen-co': 'nên có', 'tuy-chon': 'tùy chọn' };
const vnd = (n) => Math.round(Number(n) || 0).toLocaleString('vi-VN') + 'đ';
const dmy = (d) => { const x = new Date(d); return `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}/${x.getFullYear()}`; };

const TIMEOUT_MS = 25000;
async function fetchJson(url, opts) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal });
    const text = await res.text();
    let body = null;
    try { body = JSON.parse(text); } catch (e) { body = { raw: text.slice(0, 300) }; }
    return { status: res.status, ok: res.ok, body };
  } finally {
    clearTimeout(t);
  }
}

// ---------- Hiểu yêu cầu qua cả cuộc trò chuyện ----------
/** Gộp thông tin từ các câu của người dùng; câu sau ghi đè câu trước (ví dụ "đổi thành 8 người"). */
function readIntent(messages) {
  const merged = {};
  let lastOut = false;
  for (const m of messages) {
    if (m.role !== 'user') continue;
    const it = extract(m.content);
    lastOut = !!it.out_of_scope;
    for (const k of ['ritual', 'region', 'people', 'budget', 'diet', 'level']) if (it[k] != null) merged[k] = it[k];
    if (it.topic) merged.topic = it.topic;
  }
  merged.out_of_scope = lastOut;
  return merged;
}

async function planFor(intent) {
  if (!intent.ritual) return null;
  const assumed = [];
  // Dịp lễ chủ yếu của một vùng thì tạm tính theo vùng đó khi người dùng chưa nói
  const defRegion = { 'han-thuc': 'bac', 'than-tai': 'nam' }[intent.ritual] || 'nam';
  if (!intent.region) assumed.push(`vùng miền (tạm tính ${{ bac: 'miền Bắc', trung: 'miền Trung', nam: 'miền Nam' }[defRegion]})`);
  if (!intent.people) assumed.push('số người (tạm tính 4 người)');
  const o = { ritual: intent.ritual, region: intent.region || defRegion, diet: intent.diet || 'man', people: intent.people || 4, budget: intent.budget || null, level: intent.level || 'day-du' };
  const plan = await C.buildPlan(o);
  if (!plan) return null;
  if (!intent.budget) assumed.push('ngân sách (chưa có, tính theo mức giá phổ biến)');
  return { plan, o, assumed };
}

/** Dữ liệu gọn đưa cho mô hình AI và cho thẻ kế hoạch ở giao diện */
function planCard(p) {
  const { plan, o, assumed } = p;
  const a = plan.alloc;
  const q = new URLSearchParams({ loai: plan.ritual.slug, vung: plan.region, an: plan.diet, nguoi: String(a.people), mucdo: a.level });
  if (a.budget) q.set('ngansach', String(a.budget));
  return {
    ritual: { id: plan.ritual.id, slug: plan.ritual.slug, name: plan.ritual.name },
    variant_id: plan.variant.id, region: plan.region, region_name: plan.region_name, diet: plan.diet, level: a.level,
    people: a.people, trays: a.trays, budget: a.budget, total: a.total, min_cost: a.min_cost, status: a.status, shortfall: a.shortfall,
    items: a.items.map((i) => ({ item_id: i.item_id, name: i.name, group_name: i.group_name, unit: i.unit, qty: i.qty, unit_price: i.unit_price, total: i.total, necessity: i.necessity, tier: i.tier, owned: i.owned, substitute: i.substitute })),
    skipped: a.skipped, suggestions: a.suggestions.slice(0, 4),
    prayer: plan.prayer ? { slug: plan.prayer.slug, title: plan.prayer.title } : null,
    next: plan.next ? { date: plan.next.date, lunar: plan.next.lunar } : null,
    products: (plan.products || []).slice(0, 3).map((x) => ({ slug: x.slug, name: x.name, price: x.price_low, image: (x.images || [])[0] || null })),
    detail_url: '/tim-kiem?' + q.toString(), notes: plan.variant.notes || null, steps: plan.variant.steps || [],
    region_fallback: plan.region_fallback, diet_fallback: plan.diet_fallback, assumed, asked: o,
  };
}

function contextFor(card, plan) {
  if (!card) return null;
  return {
    nghi_le: card.ritual.name, tom_tat: plan.ritual.summary, y_nghia: plan.ritual.meaning, thoi_gian: plan.ritual.time_note,
    phong_tuc_vung_mien: plan.variant.notes || null, trinh_tu_cung: plan.variant.steps || [], cach_bay: plan.ritual.tray_layout || null,
    vung_mien: card.region_name, kieu_cung: DIET_NAME[card.diet], muc_do: LEVEL_NAME[card.level],
    so_nguoi: card.people, so_mam: card.trays, ngan_sach: card.budget ? vnd(card.budget) : 'chưa có',
    tong_chi_phi_du_kien: vnd(card.total), chi_phi_toi_thieu_cac_mon_bat_buoc: vnd(card.min_cost),
    trang_thai_ngan_sach: card.status === 'duoi-muc-toi-thieu' ? `THIẾU ${vnd(card.shortfall)} so với mức tối thiểu` : card.budget ? `đủ, còn dư ${vnd(card.budget - card.total)}` : 'chưa đặt ngân sách',
    le_vat: card.items.map((i) => ({ ten: i.name, nhom: i.group_name, so_luong: `${i.qty} ${i.unit}`, muc_gia: i.tier, thanh_tien: vnd(i.total), muc_can_thiet: NEED_NAME[i.necessity], thay_the: i.substitute || undefined })),
    mon_nen_co_da_bo_do_ngan_sach: card.skipped.map((s) => `${s.name} (~${vnd(s.price)})`),
    mon_tuy_chon_co_the_them: card.suggestions.map((s) => `${s.name} (~${vnd(s.price)})`),
    van_khan: card.prayer ? card.prayer.title : null,
    lan_toi: card.next ? `${dmy(card.next.date)} (âm lịch ${card.next.lunar.day}/${card.next.lunar.month})` : null,
    mam_dat_san_tren_marketplace: card.products.map((x) => `${x.name}: từ ${vnd(x.price)}`),
    thong_tin_tam_gia_dinh: card.assumed,
    ghi_chu: [card.region_fallback ? 'Chưa có dữ liệu riêng cho vùng đã chọn, đang dùng mâm miền Nam.' : null, card.diet_fallback ? 'Chưa có mâm chay cho dịp này, đang dùng mâm mặn.' : null].filter(Boolean),
  };
}

// ---------- Lời nhắc cho mô hình ----------
function systemPrompt(ctx, rituals) {
  return `Bạn là "Trợ lý Nghi Lễ Việt", giúp người Việt lên kế hoạch cho các dịp cúng lễ gia đình (giỗ, Rằm, mùng Một, Tết, nhập trạch, khai trương, đầy tháng…).

QUY TẮC
- Luôn trả lời bằng tiếng Việt, giọng ấm áp, lễ phép, gọn gàng, xưng "mình" và gọi người dùng là "bạn".
- Chỉ dùng danh sách lễ vật, số lượng và giá trong DỮ LIỆU KẾ HOẠCH bên dưới. Không tự bịa giá hay thêm món có giá. Giá là giá tham khảo.
- Nếu ngân sách thiếu, nói rõ thiếu bao nhiêu và gợi ý cách giảm (bớt món nên có, chọn mức giá tiết kiệm, nhà tự nấu).
- Nếu có "thong_tin_tam_gia_dinh", nhắc ngắn rằng bạn đang tạm tính và mời người dùng cho biết thêm.
- Không xem bói, tử vi, phong thủy, giải hạn, chọn ngày tốt xấu. Lịch sự từ chối và gợi ý hỏi về chuẩn bị lễ.
- Phong tục mỗi nhà mỗi khác: khuyến khích giữ nếp nhà, không phán xét đúng sai.
- Nói đúng đặc trưng vùng miền theo "phong_tuc_vung_mien" và tên món trong danh sách (ví dụ miền Bắc: bánh chưng, gà luộc, giò; miền Trung: bánh tét, thịt heo luộc, bánh ít; miền Nam: bánh tét, thịt kho hột vịt, mâm ngũ quả "cầu vừa đủ xài"). Không gán món của miền này cho miền khác.
- "Các bước chuẩn bị" dựa theo "trinh_tu_cung" và "thoi_gian" của dịp lễ, không dùng bước của dịp khác.
- Câu hỏi ngoài chủ đề nghi lễ gia đình: trả lời một câu và mời quay lại chủ đề.

ĐỊNH DẠNG (văn bản thuần, không dùng bảng, không dùng HTML, tối đa khoảng 300 từ)
- Một câu mở đầu tóm tắt nhu cầu đã hiểu.
- "### Lễ vật cần chuẩn bị": gạch đầu dòng "- Tên món – số lượng – thành tiền", gom theo nhóm nếu dài.
- "### Chi phí": tổng dự kiến so với ngân sách.
- "### Các bước chuẩn bị": 3–5 gạch đầu dòng theo mốc thời gian (trước vài ngày, hôm trước, ngày cúng).
- "### Lưu ý": 1–3 gạch đầu dòng ngắn (văn khấn, món có thể thêm, đặt mâm sẵn trên Marketplace nếu bận).
- Dùng **chữ đậm** cho con số quan trọng.
- Khi chưa biết dịp lễ: không lập danh sách, hãy hỏi lại ngắn gọn (dịp gì, vùng miền, số người, ngân sách).

CÁC DỊP LỄ WEB HỖ TRỢ: ${rituals.join('; ')}.

DỮ LIỆU KẾ HOẠCH (JSON, do hệ thống tính từ bảng giá tham khảo):
${ctx ? JSON.stringify(ctx) : 'Chưa xác định được dịp lễ trong cuộc trò chuyện.'}`;
}

// ---------- Gọi mô hình ----------
const GEMINI_MODELS = () => [process.env.GEMINI_MODEL, 'gemini-flash-latest', 'gemini-flash-lite-latest'].filter((x, i, a) => x && a.indexOf(x) === i);
const GROQ_MODELS = () => [process.env.GROQ_MODEL, 'openai/gpt-oss-120b', 'llama-3.3-70b-versatile'].filter((x, i, a) => x && a.indexOf(x) === i);

async function askGemini(system, history) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const contents = history.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  for (const model of GEMINI_MODELS()) {
    const r = await fetchJson(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.4, maxOutputTokens: 4096 } }),
    }).catch((e) => ({ status: 0, body: { error: { message: e.message } } }));
    const text = r.ok && (r.body.candidates?.[0]?.content?.parts || []).map((p) => (p.thought ? '' : p.text || '')).join('').trim();
    if (text) return { text, model: `Gemini (${model})` };
    console.warn('[trợ lý] Gemini', model, r.status, r.body?.error?.message || r.body?.candidates?.[0]?.finishReason || '');
    if (r.status === 401 || r.status === 403) break; // sai khóa: thử các mẫu khác cũng vô ích
  }
  return null;
}

async function askGroq(system, history) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  for (const model of GROQ_MODELS()) {
    const body = { model, temperature: 0.4, max_tokens: 2048, messages: [{ role: 'system', content: system }, ...history.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }))] };
    if (/gpt-oss/.test(model)) body.reasoning_effort = 'low';
    const r = await fetchJson('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(body),
    }).catch((e) => ({ status: 0, body: { error: { message: e.message } } }));
    const text = r.ok && String(r.body.choices?.[0]?.message?.content || '').trim();
    if (text) return { text, model: `Groq (${model})` };
    console.warn('[trợ lý] Groq', model, r.status, r.body?.error?.message || '');
    if (r.status === 401 || r.status === 403) break;
  }
  return null;
}

// ---------- Trả lời theo mẫu (khi không có AI) ----------
function templateReply(card, intent) {
  if (intent.out_of_scope) return 'Mình chỉ hỗ trợ chuẩn bị nghi lễ gia đình (lễ vật, ngân sách, các bước, văn khấn), không xem bói, tử vi hay phong thủy. Bạn cần chuẩn bị dịp lễ nào, mình lên kế hoạch giúp nhé?';
  if (!card) {
    return 'Bạn cho mình biết thêm một chút nhé:\n- Dịp lễ gì (giỗ, Rằm, mùng Một, nhập trạch, khai trương, đầy tháng…)?\n- Ở vùng nào (Bắc, Trung, Nam)?\n- Khoảng bao nhiêu người và ngân sách dự kiến?\n\nVí dụ: "Tôi sắp làm giỗ ông nội ở miền Nam, 5 người, ngân sách 700.000 đồng, mâm đơn giản."';
  }
  const L = [];
  L.push(`Mình đã lên kế hoạch **${card.ritual.name}** (${card.region_name}, ${DIET_NAME[card.diet]}), khoảng **${card.people} người** (${card.trays} mâm), mức ${LEVEL_NAME[card.level]}${card.budget ? `, ngân sách **${vnd(card.budget)}**` : ''}.`);
  if (card.assumed.length) L.push(`Mình đang tạm tính ${card.assumed.join(', ')}. Bạn bổ sung thêm để kế hoạch sát hơn nhé.`);
  L.push('', '### Lễ vật cần chuẩn bị');
  const groups = {};
  card.items.forEach((i) => (groups[i.group_name] = groups[i.group_name] || []).push(i));
  for (const [g, list] of Object.entries(groups)) L.push(`- **${g}:** ${list.map((i) => `${i.name} (${i.qty} ${i.unit}, ${vnd(i.total)})`).join('; ')}`);
  L.push('', '### Chi phí');
  if (card.status === 'duoi-muc-toi-thieu') {
    L.push(`- Các món bắt buộc cần tối thiểu **${vnd(card.min_cost)}**, ngân sách đang thiếu **${vnd(card.shortfall)}**.`);
    L.push('- Có thể tự nấu món mặn, chọn hoa quả theo mùa, hoặc tăng ngân sách một chút.');
  } else {
    L.push(`- Tổng dự kiến: **${vnd(card.total)}**${card.budget ? ` / ngân sách ${vnd(card.budget)} (còn dư ${vnd(card.budget - card.total)})` : ''}.`);
    if (card.skipped.length) L.push(`- Đã bỏ bớt để vừa ngân sách: ${card.skipped.map((s) => s.name).join(', ')}.`);
  }
  if (card.notes) L.push('', '### Phong tục ' + card.region_name.toLowerCase(), `- ${card.notes}`);
  L.push('', '### Các bước chuẩn bị');
  L.push('- Trước vài ngày: chốt số người, mua đồ khô, đặt mâm cỗ hoặc lễ vật làm sẵn nếu không tự nấu.');
  (card.steps || []).forEach((st) => L.push(`- ${st}`));
  L.push('', '### Lưu ý');
  if (card.prayer) L.push(`- Văn khấn: ${card.prayer.title} (có trên trang Văn khấn).`);
  if (card.suggestions.length) L.push(`- Có thể thêm nếu muốn: ${card.suggestions.map((s) => s.name).join(', ')}.`);
  if (card.products.length) L.push(`- Bận rộn thì đặt mâm làm sẵn trên Marketplace, ví dụ ${card.products[0].name} từ ${vnd(card.products[0].price)}.`);
  return L.join('\n');
}

// ---------- Hàm chính ----------
function cleanHistory(messages) {
  return (Array.isArray(messages) ? messages : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, m.role === 'user' ? 1000 : 3000) }));
}

async function chat(messages) {
  const history = cleanHistory(messages);
  if (!history.length || history[history.length - 1].role !== 'user') throw new Error('Thiếu câu hỏi');
  const intent = readIntent(history);
  const p = intent.out_of_scope ? null : await planFor(intent);
  const card = p ? planCard(p) : null;
  const c = await C.catalog();
  const system = systemPrompt(p ? contextFor(card, p.plan) : null, c.rituals.map((r) => r.name));
  let ai = null;
  if (!intent.out_of_scope) {
    ai = await askGemini(system, history).catch((e) => { console.warn('[trợ lý] Gemini', e.message); return null; });
    if (!ai) ai = await askGroq(system, history).catch((e) => { console.warn('[trợ lý] Groq', e.message); return null; });
  }
  return { reply: ai ? ai.text : templateReply(card, intent), plan: card, model: ai ? ai.model : 'mẫu soạn sẵn' };
}

const enabled = () => !!(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY);

module.exports = { chat, enabled, readIntent, templateReply };
