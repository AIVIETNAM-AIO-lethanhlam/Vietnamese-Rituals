-- 006: tách policy FOR ALL thành insert/update/delete (chỉ authenticated)
-- để hết cảnh báo 'multiple permissive policies' trên SELECT (hiệu năng).

drop policy if exists articles_write on public.articles;
create policy articles_ins on public.articles for insert to authenticated with check ((select public.is_editor()));
create policy articles_upd on public.articles for update to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy articles_del on public.articles for delete to authenticated using ((select public.is_editor()));

drop policy if exists knowledge_chunks_write on public.knowledge_chunks;
create policy knowledge_chunks_ins on public.knowledge_chunks for insert to authenticated with check ((select public.is_editor()));
create policy knowledge_chunks_upd on public.knowledge_chunks for update to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy knowledge_chunks_del on public.knowledge_chunks for delete to authenticated using ((select public.is_editor()));

drop policy if exists offering_items_write on public.offering_items;
create policy offering_items_ins on public.offering_items for insert to authenticated with check ((select public.is_editor()));
create policy offering_items_upd on public.offering_items for update to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy offering_items_del on public.offering_items for delete to authenticated using ((select public.is_editor()));

drop policy if exists prayers_write on public.prayers;
create policy prayers_ins on public.prayers for insert to authenticated with check ((select public.is_editor()));
create policy prayers_upd on public.prayers for update to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy prayers_del on public.prayers for delete to authenticated using ((select public.is_editor()));

drop policy if exists price_reference_write on public.price_reference;
create policy price_reference_ins on public.price_reference for insert to authenticated with check ((select public.is_editor()));
create policy price_reference_upd on public.price_reference for update to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy price_reference_del on public.price_reference for delete to authenticated using ((select public.is_editor()));

drop policy if exists ritual_variants_write on public.ritual_variants;
create policy ritual_variants_ins on public.ritual_variants for insert to authenticated with check ((select public.is_editor()));
create policy ritual_variants_upd on public.ritual_variants for update to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy ritual_variants_del on public.ritual_variants for delete to authenticated using ((select public.is_editor()));

drop policy if exists rituals_write on public.rituals;
create policy rituals_ins on public.rituals for insert to authenticated with check ((select public.is_editor()));
create policy rituals_upd on public.rituals for update to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy rituals_del on public.rituals for delete to authenticated using ((select public.is_editor()));

drop policy if exists variant_items_write on public.variant_items;
create policy variant_items_ins on public.variant_items for insert to authenticated with check ((select public.is_editor()));
create policy variant_items_upd on public.variant_items for update to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy variant_items_del on public.variant_items for delete to authenticated using ((select public.is_editor()));

drop policy if exists products_write on public.supplier_products;
create policy products_ins on public.supplier_products for insert to authenticated with check ((exists (select 1 from public.suppliers s where s.id = supplier_products.supplier_id and s.owner_id = (select auth.uid())) or (select public.is_admin())));
create policy products_upd on public.supplier_products for update to authenticated using ((exists (select 1 from public.suppliers s where s.id = supplier_products.supplier_id and s.owner_id = (select auth.uid())) or (select public.is_admin()))) with check ((exists (select 1 from public.suppliers s where s.id = supplier_products.supplier_id and s.owner_id = (select auth.uid())) or (select public.is_admin())));
create policy products_del on public.supplier_products for delete to authenticated using ((exists (select 1 from public.suppliers s where s.id = supplier_products.supplier_id and s.owner_id = (select auth.uid())) or (select public.is_admin())));
