// Sinh migration cập nhật nội dung nghi lễ (lễ vật, giá tham khảo, văn khấn, nghi lễ, mâm cúng 3 miền) từ data/seed.js.
// Ghép theo slug (không phụ thuộc id) nên chạy lại nhiều lần vẫn an toàn: thêm mới hoặc cập nhật, mâm cúng được thay bằng bản mới.
// Dùng: node scripts/gen-content-sql.js supabase/migrations/019_ritual_content_3_mien.sql
const fs = require('fs');
const { build } = require('../data/build');
const t = build();
const q = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const j = (v) => `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
const itemSlug = Object.fromEntries(t.offering_items.map((i) => [i.id, i.slug]));
const prayerSlug = Object.fromEntries(t.prayers.map((p) => [p.id, p.slug]));
const ritual = Object.fromEntries(t.rituals.map((r) => [r.id, r]));
const variant = Object.fromEntries(t.ritual_variants.map((v) => [v.id, v]));

let sql = '-- Sinh tự động bởi scripts/gen-content-sql.js – nội dung nghi lễ 3 miền (DỮ LIỆU MẪU, cần biên tập viên kiểm duyệt)\n';
sql += `\ninsert into public.offering_items (slug, name, group_name, unit, meaning) values\n${t.offering_items.map((i) => `(${[i.slug, i.name, i.group_name, i.unit, i.meaning].map(q).join(', ')})`).join(',\n')}\non conflict (slug) do update set name = excluded.name, group_name = excluded.group_name, unit = excluded.unit, meaning = excluded.meaning, updated_at = now();\n`;
const S = require('../data/seed');
sql += `\ninsert into public.price_reference (item_id, region, price_low, price_mid, price_high, note, updated_at)\nselect i.id, g.region, round(x.lo * g.k / 1000) * 1000, round(x.mid * g.k / 1000) * 1000, round(x.hi * g.k / 1000) * 1000, 'Giá mẫu', now()\nfrom (values\n${S.ITEMS.map(([slug, , , , , pr]) => `(${q(slug)}, ${pr.join(', ')})`).join(',\n')}\n) x(slug, lo, mid, hi)\ncross join (values ${Object.entries(S.REGION_PRICE).map(([r, k]) => `(${q(r)}, ${k})`).join(', ')}) g(region, k)\njoin public.offering_items i on i.slug = x.slug\non conflict (item_id, region) do nothing;\n`;
// Văn khấn mẫu dùng chung một khung, chỉ khác câu nêu dịp lễ: ghép bằng replace() trong SQL cho gọn
const TPL = S.PRAYERS[0].content.replace('ngày giỗ của {người được giỗ}', '%DIP%');
const dipOf = (p) => { const m = p.content.match(/nhân dịp (.*),\n/); return m ? m[1] : ''; };
sql += `\ninsert into public.prayers (slug, title, occasion, content, source, status)\nselect x.slug, x.title, x.occasion, replace(${q(TPL)}, '%DIP%', x.dip), ${q(S.PRAYERS[0].source)}, 'published' from (values\n${t.prayers.map((p) => `(${[p.slug, p.title, p.occasion, dipOf(p)].map(q).join(', ')})`).join(',\n')}\n) x(slug, title, occasion, dip)\non conflict (slug) do nothing;\n`;
sql += `\ninsert into public.rituals (slug, name, category, recurrence, lunar_day, lunar_month, summary, meaning, time_note, faq, tray_layout, prayer_id, status, sources)\nselect x.slug, x.name, x.category, x.recurrence, x.lunar_day::smallint, x.lunar_month::smallint, x.summary, x.meaning, x.time_note, x.faq, x.tray_layout, p.id, 'published', x.sources from (values\n${t.rituals.map((r) => `(${[r.slug, r.name, r.category, r.recurrence, r.lunar_day, r.lunar_month, r.summary, r.meaning, r.time_note].map(q).join(', ')}, ${j(r.faq)}, ${q(r.tray_layout)}, ${q(prayerSlug[r.prayer_id])}, ${j(r.sources)})`).join(',\n')}\n) x(slug, name, category, recurrence, lunar_day, lunar_month, summary, meaning, time_note, faq, tray_layout, prayer_slug, sources)\nleft join public.prayers p on p.slug = x.prayer_slug\non conflict (slug) do update set name = excluded.name, category = excluded.category, summary = excluded.summary, meaning = excluded.meaning, time_note = excluded.time_note, faq = excluded.faq, tray_layout = excluded.tray_layout, prayer_id = excluded.prayer_id, updated_at = now();\n`;
// Các bước cúng giống nhau cho mọi mâm của cùng nghi lễ: ghi một lần mỗi nghi lễ
const stepsOf = Object.fromEntries(S.RITUALS.map((r) => [r.slug, r.steps]));
sql += `\ninsert into public.ritual_variants (ritual_id, region, diet, steps, notes)\nselect r.id, x.region, x.diet, st.steps, x.notes from (values\n${t.ritual_variants.map((v) => `(${[ritual[v.ritual_id].slug, v.region, v.diet, v.notes].map(q).join(', ')})`).join(',\n')}\n) x(slug, region, diet, notes)\njoin public.rituals r on r.slug = x.slug\njoin (values\n${Object.entries(stepsOf).map(([k, v]) => `(${q(k)}, ${j(v)})`).join(',\n')}\n) st(slug, steps) on st.slug = x.slug\non conflict (ritual_id, region, diet) do update set steps = excluded.steps, notes = excluded.notes;\n`;
sql += `\n-- Thay toàn bộ danh sách lễ vật của các mâm cúng mẫu bằng bản mới\ndelete from public.variant_items vi using public.ritual_variants v, public.rituals r\nwhere vi.variant_id = v.id and v.ritual_id = r.id and r.slug in (${t.rituals.map((r) => q(r.slug)).join(', ')});\n`;
// Mỗi mâm một dòng 'món:mức:cách tính[:số lượng][:món thay thế]' (mức b/n/t, cách tính f = cố định, p = theo mâm; bỏ trống số lượng = 1).
// Hương, nến, nước (chung mọi mâm) được thêm sẵn ở đầu; thứ tự ưu tiên = thứ tự trong dòng.
const NEC = { 'bat-buoc': 'b', 'nen-co': 'n', 'tuy-chon': 't' };
const COMMON = S.COMMON_ALTAR.map((c) => c[0]);
const enc = (vi) => [itemSlug[vi.item_id], NEC[vi.necessity], vi.qty_mode === 'per_tray' ? 'p' : 'f', vi.qty === 1 ? '' : vi.qty, vi.substitute_item_id ? itemSlug[vi.substitute_item_id] : ''].join(':').replace(/:+$/, '');
const byVariant = {};
t.variant_items.forEach((vi) => { if (!COMMON.includes(itemSlug[vi.item_id])) (byVariant[vi.variant_id] = byVariant[vi.variant_id] || []).push(enc(vi)); });
const commonPart = t.variant_items.filter((vi) => vi.variant_id === 1 && COMMON.includes(itemSlug[vi.item_id])).map(enc).join(',');
sql += `\ninsert into public.variant_items (variant_id, item_id, necessity, qty, qty_mode, priority, substitute_item_id)\nselect v.id, i.id, case split_part(e, ':', 2) when 'b' then 'bat-buoc' when 't' then 'tuy-chon' else 'nen-co' end,\n  coalesce(nullif(split_part(e, ':', 4), '')::numeric, 1), case split_part(e, ':', 3) when 'p' then 'per_tray' else 'fixed' end, k::int, s.id\nfrom (values\n${t.ritual_variants.map((v) => `(${[ritual[v.ritual_id].slug, v.region, v.diet, byVariant[v.id].join(',')].map(q).join(', ')})`).join(',\n')}\n) x(ritual_slug, region, diet, items)\ncross join lateral unnest(string_to_array(${q(commonPart)} || ',' || x.items, ',')) with ordinality u(e, k)\njoin public.rituals r on r.slug = x.ritual_slug\njoin public.ritual_variants v on v.ritual_id = r.id and v.region = x.region and v.diet = x.diet\njoin public.offering_items i on i.slug = split_part(e, ':', 1)\nleft join public.offering_items s on s.slug = nullif(split_part(e, ':', 5), '');\n`;
const out = process.argv[2] || 'supabase/migrations/019_ritual_content_3_mien.sql';
fs.writeFileSync(out, sql);
console.log('Đã ghi', out, (sql.length / 1024).toFixed(1) + ' KB');
