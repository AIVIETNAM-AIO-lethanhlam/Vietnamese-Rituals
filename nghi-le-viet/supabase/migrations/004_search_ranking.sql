-- Cải thiện xếp hạng tìm kiếm kiến thức: khớp nguyên từ, cộng điểm cụm 2 từ, phạt đoạn dài và danh sách lễ vật, trả về độ phủ
drop function if exists public.search_knowledge(text[], integer);
create function public.search_knowledge(p_tokens text[], p_limit integer default 5)
returns table (id bigint, ckey text, title text, content text, url text, source_type text, source_slug text, version integer, raw real, score real, coverage real)
language sql stable security definer set search_path = public, extensions as $$
  with toks as (select t from unnest(p_tokens) t),
  bigrams as (select p_tokens[i] || ' ' || p_tokens[i + 1] b from generate_subscripts(p_tokens, 1) i where i < coalesce(array_length(p_tokens, 1), 0)),
  scored as (
    select c.*,
      (select count(*) from toks where ' ' || c.norm || ' ' like '% ' || t || ' %')::real as hits,
      (select count(*) from bigrams where ' ' || c.norm || ' ' like '% ' || b || ' %')::real as bi,
      (select count(*) from toks where ' ' || public.vn_normalize(c.title) || ' ' like '% ' || t || ' %')::real as th
    from public.knowledge_chunks c)
  select s.id, s.ckey, s.title, s.content, s.url, s.source_type, s.source_slug, s.version,
    (s.hits + 1.5 * s.bi + 0.5 * s.th)::real as raw,
    ((s.hits + 1.5 * s.bi + 0.5 * s.th) / (1 + ln(1 + length(s.norm) / 120.0)) * case when s.ckey like '%:items:%' then 0.5 else 1 end)::real as score,
    (s.hits / greatest(coalesce(array_length(p_tokens, 1), 1), 1))::real as coverage
  from scored s
  where s.hits + s.bi + s.th > 0
  order by score desc, s.id
  limit least(coalesce(p_limit, 5), 20);
$$;
grant execute on function public.search_knowledge(text[], integer) to anon, authenticated;
