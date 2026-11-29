-- =====================================================================
-- Hàm tiện ích, trigger, phân quyền (RLS) và các hàm RPC
-- =====================================================================

-- ---------- Hàm vai trò ----------
create or replace function public.current_role_name()
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'anon');
$$;
create or replace function public.is_editor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('editor', 'admin'));
$$;
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- Chuẩn hóa tiếng Việt (bỏ dấu) – giống lib/text.js ----------
create or replace function public.vn_normalize(t text)
returns text language sql stable set search_path = public, extensions as $$
  select trim(regexp_replace(regexp_replace(replace(lower(extensions.unaccent(coalesce(t, ''))), 'đ', 'd'), '[^a-z0-9\s]', ' ', 'g'), '\s+', ' ', 'g'));
$$;

-- ---------- Trigger ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end; $$;

do $$ declare t text; begin
  foreach t in array array['offering_items','price_reference','prayers','rituals','articles','suppliers','supplier_products','family_profiles','plans'] loop
    execute format('create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

create or replace function public.chunk_norm()
returns trigger language plpgsql set search_path = public as $$
begin new.norm := public.vn_normalize(new.title || ' ' || new.content); new.updated_at := now(); return new; end; $$;
create trigger knowledge_chunks_norm before insert or update on public.knowledge_chunks for each row execute function public.chunk_norm();

-- Tạo hồ sơ khi có người dùng mới
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Không cho người dùng tự nâng quyền
create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Không có quyền đổi vai trò';
  end if;
  return new;
end; $$;
create trigger profiles_guard_role before update on public.profiles for each row execute function public.guard_profile_role();

-- Người bán không tự duyệt / tự xác minh gian hàng
create or replace function public.guard_supplier()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.verified := false; new.verified_at := null; new.owner_id := auth.uid();
  else
    new.status := case when new.name is distinct from old.name or new.address is distinct from old.address then 'pending' else old.status end;
    new.verified := old.verified; new.verified_at := old.verified_at; new.owner_id := old.owner_id; new.verify_checklist := old.verify_checklist;
  end if;
  return new;
end; $$;
create trigger suppliers_guard before insert or update on public.suppliers for each row execute function public.guard_supplier();

create or replace function public.guard_supplier_product()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then new.status := 'pending';
  elsif new.name is distinct from old.name or new.components is distinct from old.components or new.kind is distinct from old.kind then new.status := 'pending';
  else new.status := old.status; end if;
  return new;
end; $$;
create trigger supplier_products_guard before insert or update on public.supplier_products for each row execute function public.guard_supplier_product();

-- Nhật ký duyệt
create or replace function public.audit_status_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    insert into public.audit_log (actor, action, target, detail)
    values (auth.uid(), tg_table_name || '.status', tg_table_name || ':' || new.id, jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  return new;
end; $$;
create trigger audit_ai_answers after update on public.ai_answers for each row execute function public.audit_status_change();
create trigger audit_suppliers after update on public.suppliers for each row execute function public.audit_status_change();
create trigger audit_rituals after update on public.rituals for each row execute function public.audit_status_change();

-- ---------- Bật RLS cho mọi bảng ----------
do $$ declare t text; begin
  foreach t in array array['profiles','offering_items','price_reference','prayers','rituals','ritual_variants','variant_items','articles','knowledge_chunks','suppliers','supplier_products','lead_clicks','family_profiles','events','family_members','event_overrides','reminders','plans','plan_items','share_links','favorites','ai_answers','ai_queries','ai_eval_cases','content_reports','audit_log'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Hồ sơ
create policy profiles_select on public.profiles for select using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_update on public.profiles for update using (id = (select auth.uid()) or (select public.is_admin()));

-- Nội dung công khai: ai cũng đọc bản đã xuất bản, biên tập viên đọc/ghi tất cả
create policy rituals_read on public.rituals for select using (status = 'published' or (select public.is_editor()));
create policy rituals_write on public.rituals for all using ((select public.is_editor())) with check ((select public.is_editor()));
create policy prayers_read on public.prayers for select using (status = 'published' or (select public.is_editor()));
create policy prayers_write on public.prayers for all using ((select public.is_editor())) with check ((select public.is_editor()));
create policy articles_read on public.articles for select using (status = 'published' or (select public.is_editor()));
create policy articles_write on public.articles for all using ((select public.is_editor())) with check ((select public.is_editor()));

do $$ declare t text; begin
  foreach t in array array['offering_items','price_reference','ritual_variants','variant_items','knowledge_chunks'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (true)', t);
    execute format('create policy %1$s_write on public.%1$s for all using ((select public.is_editor())) with check ((select public.is_editor()))', t);
  end loop;
end $$;

-- Nhà cung cấp
create policy suppliers_read on public.suppliers for select using (status = 'approved' or owner_id = (select auth.uid()) or (select public.is_admin()));
create policy suppliers_insert on public.suppliers for insert to authenticated with check (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy suppliers_update on public.suppliers for update using (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy suppliers_delete on public.suppliers for delete using ((select public.is_admin()));

create policy products_read on public.supplier_products for select using (
  (status = 'approved' and exists (select 1 from public.suppliers s where s.id = supplier_id and s.status = 'approved'))
  or exists (select 1 from public.suppliers s where s.id = supplier_id and s.owner_id = (select auth.uid()))
  or (select public.is_admin()));
create policy products_write on public.supplier_products for all using (
  exists (select 1 from public.suppliers s where s.id = supplier_id and s.owner_id = (select auth.uid())) or (select public.is_admin()))
  with check (exists (select 1 from public.suppliers s where s.id = supplier_id and s.owner_id = (select auth.uid())) or (select public.is_admin()));

create policy lead_clicks_admin on public.lead_clicks for select using ((select public.is_admin()));

-- Dữ liệu riêng của người dùng: chỉ chủ tài khoản
create policy family_profiles_own on public.family_profiles for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy events_own on public.events for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy family_members_own on public.family_members for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy plans_own on public.plans for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy favorites_own on public.favorites for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reminders_own on public.reminders for select using (user_id = (select auth.uid()));
create policy event_overrides_own on public.event_overrides for all
  using (exists (select 1 from public.events e where e.id = event_id and e.user_id = (select auth.uid())))
  with check (exists (select 1 from public.events e where e.id = event_id and e.user_id = (select auth.uid())));
create policy plan_items_own on public.plan_items for all
  using (exists (select 1 from public.plans p where p.id = plan_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.plans p where p.id = plan_id and p.user_id = (select auth.uid())));
create policy share_links_own on public.share_links for all
  using (exists (select 1 from public.plans p where p.id = plan_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.plans p where p.id = plan_id and p.user_id = (select auth.uid())));

-- AI, báo cáo, nhật ký: chỉ biên tập viên xem/sửa trực tiếp; khách đi qua hàm RPC
create policy ai_answers_editor on public.ai_answers for all using ((select public.is_editor())) with check ((select public.is_editor()));
create policy ai_queries_editor on public.ai_queries for select using ((select public.is_editor()));
create policy ai_eval_editor on public.ai_eval_cases for all using ((select public.is_editor())) with check ((select public.is_editor()));
create policy reports_editor on public.content_reports for select using ((select public.is_editor()));
create policy reports_editor_update on public.content_reports for update using ((select public.is_editor()));
create policy audit_editor on public.audit_log for select using ((select public.is_editor()));

-- =====================================================================
-- RPC (gọi từ máy chủ bằng anon key hoặc từ trình duyệt)
-- =====================================================================

-- Tìm đoạn kiến thức theo từ khóa (đã bỏ dấu)
create or replace function public.search_knowledge(p_tokens text[], p_limit integer default 5)
returns table (id bigint, ckey text, title text, content text, url text, source_type text, source_slug text, version integer, score real)
language sql stable security definer set search_path = public, extensions as $$
  select c.id, c.ckey, c.title, c.content, c.url, c.source_type, c.source_slug, c.version,
         (select count(*) from unnest(p_tokens) t where c.norm like '%' || t || '%')::real
       + 0.5 * (select count(*) from unnest(p_tokens) t where public.vn_normalize(c.title) like '%' || t || '%')::real as score
  from public.knowledge_chunks c
  where exists (select 1 from unnest(p_tokens) t where c.norm like '%' || t || '%')
  order by score desc, c.id
  limit least(coalesce(p_limit, 5), 20);
$$;

-- Tầng 2: tìm câu trả lời đã lưu, cùng khóa (loại lễ|vùng|chay-mặn) và câu chữ gần giống
create or replace function public.ai_find_cached(p_key text, p_q text)
returns table (id bigint, question text, answer jsonb, answer_text text, sources jsonb, status text, sim real)
language sql stable security definer set search_path = public, extensions as $$
  select a.id, a.question, a.answer, a.answer_text, a.sources, a.status, extensions.similarity(a.normalized_question, p_q) as sim
  from public.ai_answers a
  where a.cache_key = p_key and a.status in ('approved', 'pending') and not a.no_source
    and extensions.similarity(a.normalized_question, p_q) >= 0.5
  order by (a.status = 'approved') desc, sim desc
  limit 1;
$$;

-- Tầng 3: lưu câu trả lời mới với trạng thái chờ duyệt
create or replace function public.ai_store_answer(p jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare new_id bigint;
begin
  if length(coalesce(p ->> 'question', '')) not between 2 and 500 then raise exception 'Câu hỏi không hợp lệ'; end if;
  insert into public.ai_answers (question, normalized_question, cache_key, intent, answer, answer_text, sources, source_versions, no_source, provider, tokens_in, tokens_out)
  values (p ->> 'question', left(p ->> 'normalized_question', 500), left(p ->> 'cache_key', 200), coalesce(p -> 'intent', '{}'),
          coalesce(p -> 'answer', '{}'), left(p ->> 'answer_text', 8000), coalesce(p -> 'sources', '[]'), coalesce(p -> 'source_versions', '{}'),
          coalesce((p ->> 'no_source')::boolean, false), left(p ->> 'provider', 40), coalesce((p ->> 'tokens_in')::int, 0), coalesce((p ->> 'tokens_out')::int, 0))
  returning id into new_id;
  return new_id;
end; $$;

create or replace function public.ai_register_hit(p_id bigint)
returns void language sql security definer set search_path = public as $$
  update public.ai_answers set hit_count = hit_count + 1 where id = p_id;
$$;

create or replace function public.ai_feedback(p_id bigint, p_helpful boolean)
returns void language sql security definer set search_path = public as $$
  update public.ai_answers set helpful = helpful + (case when p_helpful then 1 else 0 end), not_helpful = not_helpful + (case when p_helpful then 0 else 1 end) where id = p_id;
$$;

create or replace function public.log_ai_query(p_question text, p_tier integer, p_answer_id bigint default null)
returns void language sql security definer set search_path = public as $$
  insert into public.ai_queries (question, tier, answer_id, user_id) values (left(p_question, 500), p_tier, p_answer_id, auth.uid());
$$;

-- Checklist chia sẻ qua link (không cần đăng nhập)
create or replace function public.get_shared_plan(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l public.share_links; pl public.plans;
begin
  select * into l from public.share_links where token = p_token and not revoked;
  if not found then return null; end if;
  select * into pl from public.plans where id = l.plan_id;
  return jsonb_build_object(
    'plan', jsonb_build_object('id', pl.id, 'title', pl.title, 'event_date', pl.event_date, 'region', pl.region, 'people', pl.people,
                               'budget', case when l.show_budget then pl.budget end, 'deceased_name', case when l.hide_names then null else pl.deceased_name end, 'notes', pl.notes),
    'can_check', l.can_check, 'show_budget', l.show_budget,
    'items', coalesce((select jsonb_agg(to_jsonb(i) - 'plan_id' order by i.sort) from public.plan_items i where i.plan_id = pl.id), '[]'));
end; $$;

create or replace function public.set_shared_item_status(p_token text, p_item_id uuid, p_status text, p_by text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare l public.share_links;
begin
  if p_status not in ('can-mua', 'da-mua', 'da-co') then return false; end if;
  select * into l from public.share_links where token = p_token and not revoked and can_check;
  if not found then return false; end if;
  update public.plan_items set status = p_status, checked_by = left(p_by, 60) where id = p_item_id and plan_id = l.plan_id;
  return found;
end; $$;

-- Ghi lượt liên hệ nhà cung cấp (lead)
create or replace function public.log_lead(p_supplier_id bigint, p_channel text, p_plan_id uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into public.lead_clicks (supplier_id, channel, plan_id, user_id)
  select p_supplier_id, p_channel, p_plan_id, auth.uid() where p_channel in ('zalo', 'phone', 'website', 'map');
$$;

-- Báo thông tin chưa đúng
create or replace function public.report_content(p_target_type text, p_target_id text, p_reason text, p_detail text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.content_reports (target_type, target_id, reason, detail, user_id)
  values (left(p_target_type, 40), left(p_target_id, 120), left(p_reason, 200), left(p_detail, 2000), auth.uid());
$$;

-- Thống kê cho người bán (chỉ chủ gian hàng hoặc admin)
create or replace function public.seller_stats(p_supplier_id bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.suppliers where id = p_supplier_id and (owner_id = auth.uid() or public.is_admin())) then
    raise exception 'Không có quyền';
  end if;
  return jsonb_build_object(
    'leads_30d', (select count(*) from public.lead_clicks where supplier_id = p_supplier_id and created_at > now() - interval '30 days'),
    'by_channel', (select coalesce(jsonb_object_agg(channel, n), '{}') from (select channel, count(*) n from public.lead_clicks where supplier_id = p_supplier_id and created_at > now() - interval '30 days' group by channel) x),
    'by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'n', n) order by d), '[]') from (select created_at::date d, count(*) n from public.lead_clicks where supplier_id = p_supplier_id and created_at > now() - interval '30 days' group by 1) y));
end; $$;

-- Tổng quan cho admin
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_editor() then raise exception 'Không có quyền'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'plans', (select count(*) from public.plans),
    'plans_with_date', (select count(*) from public.plans where event_date is not null or event_id is not null),
    'events', (select count(*) from public.events),
    'queries_30d', (select count(*) from public.ai_queries where created_at > now() - interval '30 days'),
    'queries_by_tier', (select coalesce(jsonb_object_agg(tier, n), '{}') from (select tier, count(*) n from public.ai_queries where created_at > now() - interval '30 days' group by tier) t),
    'tokens_30d', (select coalesce(sum(tokens_in + tokens_out), 0) from public.ai_answers where created_at > now() - interval '30 days'),
    'leads_30d', (select count(*) from public.lead_clicks where created_at > now() - interval '30 days'),
    'pending_suppliers', (select count(*) from public.suppliers where status = 'pending'),
    'pending_ai', (select count(*) from public.ai_answers where status in ('pending', 'stale')),
    'open_reports', (select count(*) from public.content_reports where status = 'open'));
end; $$;

-- Dựng lại kho đoạn kiến thức từ nội dung đã xuất bản; câu trả lời AI dựa trên đoạn đã đổi -> 'stale'
create or replace function public.rebuild_knowledge()
returns jsonb language plpgsql security definer set search_path = public as $$
declare n_changed int; n_stale int;
begin
  -- Gọi qua API (PostgREST) thì phải là biên tập viên; chạy trong migration (postgres) thì được phép
  if session_user = 'authenticator' and not public.is_editor() then raise exception 'Không có quyền'; end if;
  create temp table _c (ckey text, source_type text, source_slug text, title text, content text, url text) on commit drop;

  insert into _c select 'ritual:' || slug || ':meaning', 'ritual', slug, name || ' – ý nghĩa', meaning, '/nghi-le/' || slug from public.rituals where status = 'published' and meaning is not null;
  insert into _c select 'ritual:' || slug || ':time', 'ritual', slug, name || ' – thời gian', time_note, '/nghi-le/' || slug from public.rituals where status = 'published' and time_note is not null;
  insert into _c select 'ritual:' || slug || ':layout', 'ritual', slug, name || ' – cách bày mâm', tray_layout, '/nghi-le/' || slug from public.rituals where status = 'published' and tray_layout is not null;
  insert into _c select 'ritual:' || r.slug || ':steps', 'ritual', r.slug, r.name || ' – trình tự',
      (select string_agg(s, ' ') from jsonb_array_elements_text(v.steps) s), '/nghi-le/' || r.slug
    from public.rituals r join lateral (select steps from public.ritual_variants where ritual_id = r.id order by id limit 1) v on true where r.status = 'published';
  insert into _c select 'ritual:' || r.slug || ':faq' || (f.ord - 1), 'ritual', r.slug, r.name || ' – ' || (f.val ->> 'q'), f.val ->> 'a', '/nghi-le/' || r.slug
    from public.rituals r, jsonb_array_elements(r.faq) with ordinality f(val, ord) where r.status = 'published';
  insert into _c select 'ritual:' || r.slug || ':items:' || v.region || ':' || v.diet, 'ritual', r.slug,
      r.name || ' – lễ vật ' || case v.region when 'bac' then 'miền Bắc' when 'trung' then 'miền Trung' else 'miền Nam' end || ' (' || case v.diet when 'chay' then 'chay' else 'mặn' end || ')',
      'Lễ vật ' || lower(r.name) || ' ' || case v.region when 'bac' then 'miền Bắc' when 'trung' then 'miền Trung' else 'miền Nam' end || ' thường gồm: '
        || (select string_agg(lower(oi.name), ', ' order by vi.priority) from public.variant_items vi join public.offering_items oi on oi.id = vi.item_id where vi.variant_id = v.id) || '.',
      '/nghi-le/' || r.slug || '?vung=' || v.region
    from public.rituals r join public.ritual_variants v on v.ritual_id = r.id where r.status = 'published';
  insert into _c select 'article:' || a.slug || ':' || (p.ord - 1), 'article', a.slug, a.title, p.val, '/bai-viet/' || a.slug
    from public.articles a, regexp_split_to_table(a.body, E'\n\n') with ordinality p(val, ord) where a.status = 'published' and length(trim(p.val)) > 0;
  insert into _c select 'item:' || slug, 'item', slug, name, meaning, '/le-vat/' || slug from public.offering_items where meaning is not null;

  with up as (
    insert into public.knowledge_chunks as k (ckey, source_type, source_slug, title, content, url)
    select ckey, source_type, source_slug, title, content, url from _c
    on conflict (ckey) do update set title = excluded.title, content = excluded.content, url = excluded.url, version = k.version + 1
      where k.content is distinct from excluded.content or k.title is distinct from excluded.title
    returning 1)
  select count(*) into n_changed from up;

  delete from public.knowledge_chunks k where not exists (select 1 from _c where _c.ckey = k.ckey);

  update public.ai_answers a set status = 'stale'
  where a.status in ('pending', 'approved') and exists (
    select 1 from jsonb_each_text(a.source_versions) sv
    where not exists (select 1 from public.knowledge_chunks k where k.ckey = sv.key and k.version = sv.value::int));
  get diagnostics n_stale = row_count;
  return jsonb_build_object('changed', n_changed, 'stale', n_stale);
end; $$;

-- Quyền gọi hàm
revoke execute on all functions in schema public from public;
grant execute on function public.search_knowledge(text[], integer), public.ai_find_cached(text, text), public.ai_store_answer(jsonb),
  public.ai_register_hit(bigint), public.ai_feedback(bigint, boolean), public.log_ai_query(text, integer, bigint),
  public.get_shared_plan(text), public.set_shared_item_status(text, uuid, text, text), public.log_lead(bigint, text, uuid),
  public.report_content(text, text, text, text), public.vn_normalize(text) to anon, authenticated;
grant execute on function public.seller_stats(bigint), public.admin_overview(), public.rebuild_knowledge(),
  public.is_editor(), public.is_admin(), public.current_role_name() to authenticated;
-- Hàm dùng trong RLS cũng cần anon gọi được khi đánh giá policy
grant execute on function public.is_editor(), public.is_admin() to anon;
