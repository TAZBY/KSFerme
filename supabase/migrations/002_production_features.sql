-- KSavicoGest 1.1 : bootstrap ferme, audit, stocks et stockage documentaire
-- À exécuter après 001_initial_schema.sql dans Supabase SQL Editor.

-- Profils : chaque utilisateur ne lit/modifie que son propre profil.
alter table public.profiles enable row level security;
create policy "users read own profile" on public.profiles for select using (id = auth.uid());
create policy "users update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- Création atomique de la première ferme et attribution du rôle propriétaire.
create or replace function public.create_farm_with_owner(
  p_name text, p_code text default null, p_country text default null
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare new_farm uuid;
begin
  if auth.uid() is null then raise exception 'Authentification requise'; end if;
  if nullif(trim(p_name),'') is null then raise exception 'Le nom de la ferme est obligatoire'; end if;
  insert into public.farms(name,code,country,created_by)
  values(trim(p_name),nullif(trim(p_code),''),nullif(trim(p_country),''),auth.uid())
  returning id into new_farm;
  insert into public.farm_memberships(farm_id,user_id,role)
  values(new_farm,auth.uid(),'owner');
  return new_farm;
end; $$;
revoke all on function public.create_farm_with_owner(text,text,text) from public;
grant execute on function public.create_farm_with_owner(text,text,text) to authenticated;

-- Journal d'audit automatique des changements sur les tables métier.
create or replace function public.write_audit_log() returns trigger
language plpgsql security definer set search_path=public
as $$
declare old_json jsonb; new_json jsonb; target_farm uuid; target_id text;
begin
  if TG_OP <> 'INSERT' then old_json := to_jsonb(OLD); end if;
  if TG_OP <> 'DELETE' then new_json := to_jsonb(NEW); end if;
  target_farm := coalesce((new_json->>'farm_id')::uuid,(old_json->>'farm_id')::uuid);
  target_id := coalesce(new_json->>'id',old_json->>'id');
  if TG_TABLE_NAME='farms' then target_farm:=case when TG_OP='DELETE' then null else (new_json->>'id')::uuid end; end if;
  if target_farm is not null and not exists(select 1 from public.farms where id=target_farm) then target_farm:=null; end if;
  insert into public.audit_logs(farm_id,user_id,action,table_name,record_id,old_data,new_data)
  values(target_farm,auth.uid(),TG_OP,TG_TABLE_NAME,target_id,old_json,new_json);
  if TG_OP='DELETE' then return OLD; else return NEW; end if;
end; $$;

do $$ declare t text; begin
  foreach t in array array['farms','buildings','cycles','daily_records','feed_types','suppliers','feed_movements','health_events','egg_records','customers','sales','cash_accounts','cash_transactions','assets','farm_memberships'] loop
    execute format('drop trigger if exists audit_%I on public.%I',t,t);
    execute format('create trigger audit_%I after insert or update or delete on public.%I for each row execute function public.write_audit_log()',t,t);
  end loop;
end $$;

-- Vue de stock calculé : réceptions positives, sorties négatives.
create or replace view public.feed_stock_balances with (security_invoker=true) as
select ft.farm_id, ft.id as feed_type_id, ft.name, ft.unit, ft.reorder_level,
       coalesce(sum(case when fm.movement_type='receipt' then fm.quantity
                         when fm.movement_type='issue' then -fm.quantity
                         else fm.quantity end),0) as current_stock
from public.feed_types ft left join public.feed_movements fm on fm.feed_type_id=ft.id
group by ft.farm_id,ft.id,ft.name,ft.unit,ft.reorder_level;

-- Vue de synthèse par cycle : ventes et charges de trésorerie directement affectées au cycle.
create or replace view public.cycle_financial_summary with (security_invoker=true) as
select c.farm_id,c.id as cycle_id,c.name,c.start_date,c.status,c.initial_count,c.current_count,
 coalesce((select sum(s.quantity*s.unit_price) from public.sales s where s.cycle_id=c.id),0) as sales_amount,
 coalesce((select sum(s.amount_paid) from public.sales s where s.cycle_id=c.id),0) as sales_collected,
 coalesce((select sum(ct.amount) from public.cash_transactions ct where ct.cycle_id=c.id and ct.kind='expense'),0) as cash_expenses,
 coalesce((select sum(ct.amount) from public.cash_transactions ct where ct.cycle_id=c.id and ct.kind='income'),0) as cash_income
from public.cycles c;

create index if not exists idx_health_events_due on public.health_events(farm_id,planned_date) where status='planned';
create index if not exists idx_cycles_farm_status on public.cycles(farm_id,status);
create index if not exists idx_sales_cycle on public.sales(cycle_id);
create index if not exists idx_cash_cycle on public.cash_transactions(cycle_id);

-- Bucket privé pour factures, reçus et pièces justificatives.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('farm-documents','farm-documents',false,10485760,array['image/jpeg','image/png','application/pdf','text/csv','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;
create policy "farm members read own documents" on storage.objects for select to authenticated
using (bucket_id='farm-documents' and public.is_farm_member((storage.foldername(name))[1]::uuid));
create policy "farm members upload own documents" on storage.objects for insert to authenticated
with check (bucket_id='farm-documents' and public.has_farm_role((storage.foldername(name))[1]::uuid,array['owner','farm_manager','agent','accountant']::public.member_role[]));
create policy "farm managers delete own documents" on storage.objects for delete to authenticated
using (bucket_id='farm-documents' and public.has_farm_role((storage.foldername(name))[1]::uuid,array['owner','farm_manager']::public.member_role[]));

-- Permissions différenciées : agent = opérations terrain ; comptable = ventes/finances ; manager/owner = administration.
do $$ declare t text; roles text; begin
  foreach t in array array['buildings','cycles','feed_types','daily_records','feed_movements','health_events','egg_records','suppliers','customers','sales','cash_accounts','cash_transactions','assets'] loop
    execute format('drop policy if exists %I on public.%I', 'authorized write '||t, t);
    roles := case
      when t in ('daily_records','feed_movements','health_events','egg_records') then '''owner'',''farm_manager'',''agent'''
      when t in ('suppliers','customers','sales','cash_accounts','cash_transactions','assets') then '''owner'',''farm_manager'',''accountant'''
      else '''owner'',''farm_manager'''
    end;
    execute format('create policy %I on public.%I for all using (public.has_farm_role(farm_id,array[%s]::public.member_role[])) with check (public.has_farm_role(farm_id,array[%s]::public.member_role[]))', 'authorized write '||t, t, roles, roles);
  end loop;
end $$;
