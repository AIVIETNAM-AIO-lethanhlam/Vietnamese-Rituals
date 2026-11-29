/*
 * Trợ lý hỏi đáp – luồng 4 tầng, rẻ trước đắt sau (xem tài liệu đặc tả mục 6 + trao đổi về tiết kiệm chi phí):
 *   Tầng 0: đọc câu bằng quy tắc (lib/intent.js) – chặn câu ngoài phạm vi
 *   Tầng 1: khớp mẫu nghi lễ đã kiểm duyệt -> trả lời từ dữ liệu, 0 AI
 *   Tầng 2: tìm câu trả lời đã lưu cùng khóa + câu chữ gần giống -> dùng lại, 0 AI
 *   Tầng 3: truy hồi kho kiến thức (RAG) -> soạn câu trả lời -> lưu trạng thái "chờ duyệt"
 * Mặc định MIỄN PHÍ: tầng 3 ghép câu trả lời từ các đoạn kiến thức (không gọi mô hình).
 * Nếu đặt GEMINI_API_KEY, tầng 3 nhờ Gemini viết lại câu trả lời cho tự nhiên (vẫn chỉ dựa trên đoạn trích).
 */
const db = require('./db');
const { normalize, tokens } = require('./text');
const { extract } = require('./intent');
const C = require('./content');

const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

const TOPIC_LABEL = { 'le-vat': 'Lễ vật', 'thoi-gian': 'Thời gian', 'y-nghia': 'Ý nghĩa', 'trinh-tu': 'Trình tự', 'van-khan': 'Văn khấn', 'bay-mam': 'Cách bày mâm' };

function cacheKey(intent) {
  return `${intent.ritual || '-'}|${intent.region || '-'}|${intent.diet || '-'}`;
}

// ---------- Tầng 1: trả lời từ mẫu nghi lễ ----------
async function answerFromTemplate(intent) {
  const r = await C.ritualBySlug(intent.ritual);
  if (!r) return null;
  const url = `/nghi-le/${r.slug}`;
  const blocks = [];
  const t = intent.topic;
  if (t === 'y-nghia') blocks.push({ type: 'text', text: r.meaning });
  else if (t === 'thoi-gian') {
    blocks.push({ type: 'text', text: r.time_note });
    const next = C.nextDateOf(r);
    if (next) blocks.push({ type: 'text', text: `Lần tới: ngày ${next.date.toLocaleDateString('vi-VN')} (dương lịch).` });
  } else if (t === 'bay-mam') blocks.push({ type: 'text', text: r.tray_layout });
  else if (t === 'van-khan') {
    const c = await C.catalog();
    const p = c.prayers.find((x) => x.id === r.prayer_id);
    blocks.push({ type: 'text', text: p ? `Bạn có thể xem bài “${p.title}” (bản mẫu, có chỗ trống để điền thông tin gia đình).` : 'Chưa có văn khấn đã kiểm duyệt cho dịp này.' });
    if (p) blocks.push({ type: 'link', text: 'Mở văn khấn', url: `/van-khan/${p.slug}` });
  } else {
    const variants = await C.variantsOf(r.id);
    const v = C.pickVariant(variants, intent.region || 'nam', intent.diet || 'man');
    const rows = await C.variantRows(v);
    if (t === 'trinh-tu') blocks.push({ type: 'list', items: v.steps });
    else {
      blocks.push({ type: 'text', text: `Lễ vật ${r.name.toLowerCase()} theo ${C.REGION_NAME[v.region].replace(/^Miền/, 'miền')} (${v.diet === 'chay' ? 'chay' : 'mặn'}) thường gồm:` });
      blocks.push({ type: 'list', items: rows.map((x) => `${x.item.name}${x.necessity === 'tuy-chon' ? ' (tùy chọn)' : ''}`) });
      if (!intent.region) blocks.push({ type: 'text', text: 'Mỗi miền có khác biệt – hãy cho biết vùng miền để có gợi ý sát hơn.' });
    }
  }
  blocks.push({ type: 'link', text: 'Lên kế hoạch có ngân sách cho dịp này', url: `/tim-kiem?loai=${r.slug}${intent.region ? `&vung=${intent.region}` : ''}` });
  return { blocks, sources: [{ title: `${r.name}${t ? ' – ' + (TOPIC_LABEL[t] || '') : ''}`, url }] };
}

// ---------- Tầng 3: truy hồi + soạn câu trả lời ----------
function splitSentences(text) {
  return String(text).split(/(?<=[.!?…])\s+/).map((s) => s.trim()).filter((s) => s.length > 8);
}

function extractive(question, chunks) {
  const toks = tokens(question);
  const scored = [];
  chunks.forEach((c, ci) => {
    splitSentences(c.content).forEach((s, si) => {
      const n = normalize(s);
      const score = toks.reduce((acc, t) => acc + (n.includes(t) ? 1 : 0), 0) + (ci === 0 ? 0.5 : 0) - si * 0.05;
      if (score > 0) scored.push({ s, score, ci });
    });
  });
  scored.sort((a, b) => b.score - a.score);
  const picked = [];
  const best = scored[0]?.score || 0;
  for (const x of scored) {
    if (picked.length >= 3 || x.score < best / 2) break;
    if (!picked.some((p) => p.s === x.s)) picked.push(x);
  }
  return picked;
}

async function geminiCompose(question, chunks) {
  const context = chunks.map((c, i) => `[${i + 1}] ${c.title}: ${c.content}`).join('\n');
  const prompt = `Bạn là trợ lý về phong tục, nghi lễ Việt Nam. Chỉ trả lời dựa trên các đoạn tài liệu dưới đây, ghi số nguồn [n] sau mỗi ý.
Nếu tài liệu không đủ để trả lời, nói rõ "Chưa có thông tin đã kiểm duyệt". Không tự đưa ra điều kiêng kỵ, không xem bói, không khẳng định chỉ có một cách đúng. Trả lời ngắn gọn bằng tiếng Việt, tối đa 5 câu.

TÀI LIỆU:
${context}

CÂU HỎI: ${question}`;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 400 } }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error('Gemini ' + res.status);
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  return { text: text.trim(), tokens_in: data.usageMetadata?.promptTokenCount || 0, tokens_out: data.usageMetadata?.candidatesTokenCount || 0 };
}

async function retrieveAndCompose(question) {
  const toks = tokens(question);
  const chunks = (toks.length ? await db.rpc('search_knowledge', { p_tokens: toks, p_limit: 5 }) : []).map((c) => ({
    ...c, raw: c.raw ?? c.score, coverage: c.coverage ?? 1, // tương thích hàm SQL phiên bản cũ
  }));
  if (!chunks.length || chunks[0].coverage < 0.5 || chunks[0].raw < 2) {
    return { no_source: true, blocks: [{ type: 'text', text: 'Hiện chưa có thông tin đã được kiểm duyệt cho câu hỏi này. Câu hỏi đã được gửi tới biên tập viên để bổ sung. Bạn có thể xem các nghi lễ phổ biến trong mục Khám phá.' }], sources: [], source_versions: {}, provider: 'retrieval', tokens_in: 0, tokens_out: 0 };
  }
  let used = chunks.filter((c) => c.coverage >= 0.34);
  // Ưu tiên đoạn kiến thức thật; danh sách lễ vật chỉ dùng khi không còn đoạn nào khác
  if (used.some((c) => !c.ckey.includes(':items:'))) used = used.filter((c) => !c.ckey.includes(':items:'));
  used = used.slice(0, 4);
  const sources = [];
  const srcIndex = (c) => {
    let i = sources.findIndex((s) => s.url === c.url);
    if (i < 0) {
      sources.push({ title: c.title.split(' – ')[0], url: c.url });
      i = sources.length - 1;
    }
    return i + 1;
  };
  let blocks;
  let provider = 'retrieval';
  let tin = 0;
  let tout = 0;
  if (GEMINI_KEY) {
    try {
      const g = await geminiCompose(question, used);
      used.forEach(srcIndex);
      blocks = [{ type: 'text', text: g.text }];
      provider = GEMINI_MODEL;
      tin = g.tokens_in;
      tout = g.tokens_out;
    } catch (e) {
      console.warn('[ai] Gemini lỗi, chuyển sang chế độ miễn phí:', e.message);
    }
  }
  if (!blocks) {
    const picked = extractive(question, used);
    const lines = picked.length ? picked.map((p) => `${p.s} [${srcIndex(used[p.ci])}]`) : [`${used[0].content} [${srcIndex(used[0])}]`];
    blocks = [{ type: 'text', text: lines.join(' ') }];
  }
  const source_versions = Object.fromEntries(used.map((c) => [c.ckey, c.version]));
  return { no_source: false, blocks, sources, source_versions, provider, tokens_in: tin, tokens_out: tout };
}

/**
 * Trả lời một câu hỏi. opts.dryRun = true: không lưu, không ghi log (dùng cho bộ kiểm thử).
 * Trả về { tier, status, answer:{blocks}, sources, answer_id, intent }
 */
async function ask(question, opts = {}) {
  const q = String(question || '').trim().slice(0, 500);
  if (q.length < 2) return { tier: 0, status: 'invalid', answer: { blocks: [{ type: 'text', text: 'Bạn hãy nhập câu hỏi cụ thể hơn nhé.' }] }, sources: [] };
  const intent = { ...extract(q), ...(opts.context || {}) };
  const log = (tier, id) => !opts.dryRun && db.rpc('log_ai_query', { p_question: q, p_tier: tier, p_answer_id: id || null }).catch(() => {});

  // Tầng 0
  if (intent.out_of_scope) {
    log(0);
    return { tier: 0, status: 'refused', intent, sources: [], answer: { blocks: [{ type: 'text', text: 'Trợ lý chỉ hỗ trợ tìm hiểu phong tục và chuẩn bị nghi lễ dựa trên tài liệu đã kiểm duyệt; không hỗ trợ xem bói, tử vi, phong thủy hay chọn ngày tốt xấu.' }] } };
  }
  // Tầng 1
  if (intent.ritual && intent.topic) {
    const a = await answerFromTemplate(intent);
    if (a) {
      log(1);
      return { tier: 1, status: 'verified', intent, answer: { blocks: a.blocks }, sources: a.sources };
    }
  }
  // Tầng 2
  const nq = normalize(q);
  const key = cacheKey(intent);
  const hit = (await db.rpc('ai_find_cached', { p_key: key, p_q: nq }))[0];
  if (hit) {
    if (!opts.dryRun) db.rpc('ai_register_hit', { p_id: hit.id }).catch(() => {});
    log(2, hit.id);
    return { tier: 2, status: hit.status === 'approved' ? 'verified' : 'pending', intent, answer: hit.answer, sources: hit.sources, answer_id: hit.id, similarity: hit.sim };
  }
  // Tầng 3
  const r = await retrieveAndCompose(q);
  let id = null;
  if (!opts.dryRun) {
    id = await db.rpc('ai_store_answer', {
      p: { question: q, normalized_question: nq, cache_key: key, intent, answer: { blocks: r.blocks }, answer_text: r.blocks.map((b) => b.text || '').join('\n'), sources: r.sources, source_versions: r.source_versions, no_source: r.no_source, provider: r.provider, tokens_in: r.tokens_in, tokens_out: r.tokens_out },
    });
    log(3, id);
  }
  return { tier: 3, status: r.no_source ? 'no-source' : 'pending', intent, answer: { blocks: r.blocks }, sources: r.sources, answer_id: id, provider: r.provider };
}

module.exports = { ask, cacheKey };
