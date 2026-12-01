/*
 * Chuyển data/seed.js thành các bảng (mảng dòng) đúng với schema Supabase.
 * Dùng cho: chế độ demo (lib/db.js) và sinh SQL (scripts/gen-seed-sql.js).
 */
const S = require('./seed');

const SUBS = { 'hoa-hue': 'hoa-cuc', 'hoa-sen': 'hoa-cuc', 'hoa-lay-on': 'hoa-cuc', 'hoa-van-tho': 'hoa-cuc', 'hoa-mai': 'hoa-cuc', 'hoa-dao': 'hoa-lay-on', 'heo-quay': 'ga-luoc', 'gio-lua': 'nem-ran', 'ga-luoc': 'thit-kho', 'thit-kho': 'ga-luoc', 'thit-heo-luoc': 'thit-kho', 'ca-chep': 'ca-chep-giay', 'ca-chep-giay': 'ca-chep', 'banh-chung': 'banh-tet', 'banh-tet': 'banh-chung', 'ruou-nep': 'che', 'banh-u': 'che', 'banh-troi-chay': 'che', 'tam-sen': 'thit-heo-luoc', 'ca-kho': 'thit-kho' };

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
        t.ritual_variants.push({ id: vid, ritual_id: id, region, diet, steps: r.steps, notes: (r.notes && r.notes[region]) || null });
        const all = [...S.COMMON_ALTAR.map((c) => c[0]), ...items];
        all.forEach((slug, k) => {
          let necessity = 'nen-co';
          if (S.COMMON_ALTAR.some((c) => c[0] === slug) || r.must.includes(slug) || S.FRUITS.includes(slug) || (S.FLOWERS.includes(slug) && items.find((x) => S.FLOWERS.includes(x)) === slug)) necessity = 'bat-buoc';
          else if (r.optional.includes(slug)) necessity = 'tuy-chon';
          t.variant_items.push({
            id: t.variant_items.length + 1, variant_id: vid, item_id: itemId[slug], necessity,
            qty: (r.qty && r.qty[slug]) || (slug === 'nuoc-sach' ? 3 : 1),
            qty_mode: (r.perTray || S.PER_TRAY).includes(slug) ? 'per_tray' : 'fixed', priority: k + 1,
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

  const C = require('./catalog');
  t.suppliers = S.SUPPLIERS.map((s, i) => {
    const x = C.SUPPLIER_EXTRA[s.slug] || {};
    return {
      id: i + 1, slug: s.slug, name: s.name, type: s.type, province: s.province, district: s.district, address: s.address,
      lat: s.lat, lng: s.lng, phone: s.phone, zalo: s.zalo, website: null, email: x.email || null, contact_name: x.contact_name || null,
      branches: x.branches || [], logo_url: null, cover_url: null,
      opening_hours: { mon_sat: '06:30–20:00', sun: '07:00–18:00', holiday: 'Mở sớm từ 5:30 ngày Rằm, mùng Một' },
      delivery_area: s.delivery, product_groups: s.groups, verified: s.verified, verified_at: s.verified ? now : null,
      verify_checklist: {}, status: 'approved', description: 'Nhà cung cấp mẫu để minh họa – không phải cửa hàng thật.', owner_id: null, created_at: now,
    };
  });
  // Sản phẩm Marketplace: do quản trị viên đăng, gắn với nhà cung cấp
  t.supplier_products = C.catalogRows(Object.fromEntries(t.suppliers.map((s) => [s.slug, s.id])), now);
  return t;
}

module.exports = { build };
