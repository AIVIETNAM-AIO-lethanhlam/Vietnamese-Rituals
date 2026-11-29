/*
 * Phân bổ ngân sách – logic thuần, không dùng AI (xem mục 4.1 tài liệu đặc tả).
 * Đầu vào: danh sách món của biến thể nghi lễ (kèm giá tham khảo theo vùng), số người, ngân sách, mức độ, món đã có.
 */
const PEOPLE_PER_TRAY = 6;
const TIERS = ['price_low', 'price_mid', 'price_high'];
const TIER_LABEL = { price_low: 'tiết kiệm', price_mid: 'phổ biến', price_high: 'chu đáo' };

/**
 * @param {Array} rows  [{item:{id,slug,name,unit,group_name}, necessity, qty, qty_mode, priority, price:{price_low,price_mid,price_high,updated_at}, substitute}]
 * @param {Object} o    {people, budget, level:'don-gian'|'day-du', owned:Set<slug>}
 */
function allocate(rows, o = {}) {
  const people = Math.max(1, Number(o.people) || 4);
  const trays = Math.max(1, Math.ceil(people / PEOPLE_PER_TRAY));
  const budget = o.budget ? Number(o.budget) : null;
  const level = o.level || 'day-du';
  const owned = o.owned || new Set();

  const lines = rows
    .slice()
    .sort((a, b) => a.priority - b.priority)
    .map((r) => {
      const qty = r.qty_mode === 'per_tray' ? r.qty * trays : r.qty;
      return { ...r, qtyFinal: qty, owned: owned.has(r.item.slug), include: false, tier: 0 };
    });
  const cost = (l) => (l.owned || !l.include ? 0 : (l.price?.[TIERS[l.tier]] || 0) * l.qtyFinal);
  const total = () => lines.reduce((s, l) => s + cost(l), 0);

  const must = lines.filter((l) => l.necessity === 'bat-buoc');
  const should = lines.filter((l) => l.necessity === 'nen-co');
  const optional = lines.filter((l) => l.necessity === 'tuy-chon');

  must.forEach((l) => (l.include = true));
  const minCost = total();
  let status = 'ok';

  if (budget == null) {
    should.forEach((l) => (l.include = true));
    const tier = level === 'don-gian' ? 0 : 1;
    [...must, ...should].forEach((l) => (l.tier = tier));
  } else if (budget < minCost) {
    status = 'duoi-muc-toi-thieu';
  } else {
    // 1) thêm món "nên có" theo thứ tự ưu tiên
    for (const l of should) {
      l.include = true;
      if (total() > budget) l.include = false;
    }
    // 2) nâng mức giá: tiết kiệm -> phổ biến, (đầy đủ) phổ biến -> chu đáo
    const maxTier = level === 'don-gian' ? 1 : 2;
    for (let target = 1; target <= maxTier; target++) {
      for (const l of [...must, ...should]) {
        if (!l.include || l.tier >= target) continue;
        const prev = l.tier;
        l.tier = target;
        if (total() > budget) l.tier = prev;
      }
    }
  }

  const items = lines
    .filter((l) => l.include)
    .map((l) => ({
      item_id: l.item.id, slug: l.item.slug, name: l.item.name, group_name: l.item.group_name, unit: l.item.unit,
      necessity: l.necessity, qty: l.qtyFinal, tier: TIER_LABEL[TIERS[l.tier]], unit_price: l.price?.[TIERS[l.tier]] || 0,
      total: cost(l), owned: l.owned, substitute: l.substitute || null, price_updated_at: l.price?.updated_at || null,
    }));
  const skipped = lines.filter((l) => !l.include && l.necessity === 'nen-co').map((l) => ({ name: l.item.name, slug: l.item.slug, price: (l.price?.price_low || 0) * l.qtyFinal }));
  const groups = {};
  items.forEach((i) => (groups[i.group_name] = (groups[i.group_name] || 0) + i.total));
  const sumTotal = items.reduce((s, i) => s + i.total, 0);
  const low = items.reduce((s, i) => s + (i.owned ? 0 : (rows.find((r) => r.item.slug === i.slug)?.price?.price_low || 0) * i.qty), 0);
  return {
    people, trays, budget, level, status, min_cost: minCost, total: sumTotal, range_low: low,
    shortfall: status === 'duoi-muc-toi-thieu' ? minCost - budget : 0,
    items, skipped, suggestions: optional.map((l) => ({ name: l.item.name, slug: l.item.slug, price: (l.price?.price_low || 0) * l.qtyFinal })),
    by_group: Object.entries(groups).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
  };
}

module.exports = { allocate, PEOPLE_PER_TRAY };
