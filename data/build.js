/*
 * Chuyển data/seed.js thành các bảng (mảng dòng) đúng với schema Supabase.
 * Dùng cho: chế độ demo (lib/db.js) và sinh SQL (scripts/gen-seed-sql.js).
 */
const S = require('./seed');
const { normalize } = require('../lib/text');

const SUBS = { 'hoa-hue': 'hoa-cuc', 'hoa-sen': 'hoa-cuc', 'hoa-lay-on': 'hoa-cuc', 'heo-quay': 'ga-luoc', 'gio-lua': 'nem-ran', 'ga-luoc': 'thit-kho', 'thit-kho': 'ga-luoc' };

function build() {
  const t = {};
  const now = S.SAMPLE_UPDATED + 'T08:00:00+07:00';

  t.offering_items = S.ITEMS.map(([slug, name, group_name, unit, meaning], i) => ({ id: i + 1, slug, name, group_name, unit, meaning, image_url: null }));
  const itemId = Object.fromEntries(t.offering_items.map((r) => [r.slug, r.id]));

  t.price_reference = [];
  S.ITEMS.forEach(([slug, , , , , p]) => {
    for (const [region, k] of Object.entries(S.REGION_PRICE)) {
      const r = (v) => Math.round((v * k) / 1000) * 1000;
      t.price_reference.push({ id: t.price_reference.length + 1, item_id: itemId[slug], region, price_low: r(p[0]), price_mid: r(p[1]), price_high: r(p[2]), updated_at: now, note: 'Giá mẫu' });
    }
  });

  t.prayers = S.PRAYERS.map((p, i) => ({ id: i + 1, slug: p.slug, title: p.title, occasion: p.occasion, region: null, content: p.content, source: p.source, status: 'published', updated_at: now }));
  const prayerId = Object.fromEntries(t.prayers.map((r) => [r.slug, r.id]));

  t.rituals = [];
  t.ritual_variants = [];
  t.variant_items = [];
  S.RITUALS.forEach((r, i) => {
    const id = i + 1;
    t.rituals.push({
      id, slug: r.slug, name: r.name, category: r.category, recurrence: r.recurrence,
      lunar_day: r.lunar ? r.lunar[0] : null, lunar_month: r.lunar ? r.lunar[1] : null,
      summary: r.summary, meaning: r.meaning, time_note: r.time, faq: r.faq.map(([q, a]) => ({ q, a })),
      tray_layout: r.layout, prayer_id: prayerId[r.prayer] || null, status: 'published',
      sources: [{ title: 'Nội dung mẫu – chờ biên tập viên bổ sung nguồn', url: null }], updated_at: now,
    });
    for (const [region, diets] of Object.entries(r.variants)) {
      for (const [diet, items] of Object.entries(diets)) {
        const vid = t.ritual_variants.length + 1;
        t.ritual_variants.push({ id: vid, ritual_id: id, region, diet, steps: r.steps, notes: null });
        const all = [...S.COMMON_ALTAR.map((c) => c[0]), ...items];
        all.forEach((slug, k) => {
          let necessity = 'nen-co';
          if (S.COMMON_ALTAR.some((c) => c[0] === slug) || r.must.includes(slug)) necessity = 'bat-buoc';
          else if (r.optional.includes(slug)) necessity = 'tuy-chon';
          t.variant_items.push({
            id: t.variant_items.length + 1, variant_id: vid, item_id: itemId[slug], necessity,
            qty: (r.qty && r.qty[slug]) || (slug === 'nuoc-sach' ? 3 : 1),
            qty_mode: r.perTray.includes(slug) ? 'per_tray' : 'fixed', priority: k + 1,
            substitute_item_id: SUBS[slug] ? itemId[SUBS[slug]] : null,
          });
        });
      }
    }
  });

  t.articles = S.ARTICLES.map((a, i) => ({
    id: i + 1, slug: a.slug, title: a.title, category: a.category, excerpt: a.excerpt, body: a.body.join('\n\n'),
    author: 'Ban biên tập (mẫu)', sources: [], status: 'published', sponsored: false, published_at: now, updated_at: now,
  }));

  t.suppliers = [];
  t.supplier_products = [];
  S.SUPPLIERS.forEach((s, i) => {
    const id = i + 1;
    t.suppliers.push({
      id, slug: s.slug, name: s.name, type: s.type, province: s.province, district: s.district, address: s.address,
      lat: s.lat, lng: s.lng, phone: s.phone, zalo: s.zalo, website: null,
      opening_hours: { mon_sat: '06:30–20:00', sun: '07:00–18:00', holiday: 'Mở sớm từ 5:30 ngày Rằm, mùng Một' },
      delivery_area: s.delivery, product_groups: s.groups, verified: s.verified, verified_at: s.verified ? now : null,
      status: 'approved', description: 'Cửa hàng mẫu để minh họa – không phải cửa hàng thật.', owner_id: null, created_at: now,
    });
    for (const [slug, price, unit] of s.products) {
      const it = t.offering_items.find((x) => x.slug === slug);
      t.supplier_products.push({ id: t.supplier_products.length + 1, supplier_id: id, item_id: it.id, name: it.name, kind: 'item', price_low: price, price_high: null, unit, components: null, serves: null, diet: null, in_stock: true, status: 'approved', updated_at: now });
    }
    for (const [name, price, components, serves, diet] of s.trays || []) {
      t.supplier_products.push({ id: t.supplier_products.length + 1, supplier_id: id, item_id: null, name, kind: 'tray', price_low: price, price_high: null, unit: 'mâm', components, serves, diet, in_stock: true, status: 'approved', updated_at: now });
    }
  });

  t.knowledge_chunks = buildChunks(t);

  // Hàng chờ duyệt AI và bộ câu hỏi kiểm thử (mẫu)
  t.ai_answers = S.DEMO.aiPending.map((a, i) => ({
    id: i + 1, question: a.question, normalized_question: normalize(a.question), cache_key: `${a.intent.ritual || '-'}|-|-`,
    intent: a.intent, answer: { blocks: [{ type: 'text', text: 'Chưa có thông tin đã kiểm duyệt cho câu hỏi này. Biên tập viên cần bổ sung nội dung.' }] },
    answer_text: 'Chưa có thông tin đã kiểm duyệt cho câu hỏi này.', sources: [], source_versions: {}, no_source: true,
    status: 'pending', provider: 'retrieval', tokens_in: 0, tokens_out: 0, hit_count: [7, 3, 5][i], helpful: 0, not_helpful: [1, 0, 2][i], created_at: now,
  }));
  t.ai_eval_cases = S.DEMO.evalCases.map(([question, expected], i) => ({ id: i + 1, question, expected_keywords: expected, last_result: null, last_run_at: null }));
  return t;
}

function buildChunks(t) {
  const chunks = [];
  const add = (ckey, source_type, source_slug, title, content, url) => chunks.push({ id: chunks.length + 1, ckey, source_type, source_slug, title, content, url, version: 1, norm: normalize(title + ' ' + content) });
  const itemById = Object.fromEntries(t.offering_items.map((r) => [r.id, r]));
  const REG = { bac: 'miền Bắc', trung: 'miền Trung', nam: 'miền Nam' };
  for (const r of t.rituals) {
    const url = `/nghi-le/${r.slug}`;
    add(`ritual:${r.slug}:meaning`, 'ritual', r.slug, `${r.name} – ý nghĩa`, r.meaning, url);
    add(`ritual:${r.slug}:time`, 'ritual', r.slug, `${r.name} – thời gian`, r.time_note, url);
    add(`ritual:${r.slug}:steps`, 'ritual', r.slug, `${r.name} – trình tự`, (t.ritual_variants.find((v) => v.ritual_id === r.id)?.steps || []).join(' '), url);
    add(`ritual:${r.slug}:layout`, 'ritual', r.slug, `${r.name} – cách bày mâm`, r.tray_layout, url);
    r.faq.forEach((f, i) => add(`ritual:${r.slug}:faq${i}`, 'ritual', r.slug, `${r.name} – ${f.q}`, f.a, url));
    for (const v of t.ritual_variants.filter((x) => x.ritual_id === r.id)) {
      const names = t.variant_items.filter((x) => x.variant_id === v.id).map((x) => itemById[x.item_id].name.toLowerCase());
      add(`ritual:${r.slug}:items:${v.region}:${v.diet}`, 'ritual', r.slug, `${r.name} – lễ vật ${REG[v.region]} (${v.diet === 'chay' ? 'chay' : 'mặn'})`, `Lễ vật ${r.name.toLowerCase()} ${REG[v.region]} thường gồm: ${names.join(', ')}.`, url + `?vung=${v.region}`);
    }
  }
  for (const a of t.articles) {
    a.body.split('\n\n').forEach((p, i) => add(`article:${a.slug}:${i}`, 'article', a.slug, a.title, p, `/bai-viet/${a.slug}`));
  }
  for (const it of t.offering_items) add(`item:${it.slug}`, 'item', it.slug, it.name, it.meaning, `/le-vat/${it.slug}`);
  return chunks;
}

module.exports = { build, buildChunks };
