-- KSavicoGest 1.2 : application de la matrice définitive des rôles
-- À exécuter après 001 et 002 dans Supabase → SQL Editor.
-- Rejouable : toutes les politiques sont supprimées puis recréées.
--
-- Fonctionnalité            Owner  Responsable  Agent    Comptable  Viewer
-- Consulter                 Oui    Oui          Oui      Oui        Oui
-- Ajouter / modifier        Oui    Oui          Oui*     Oui*       Non
-- Supprimer                 Oui    Non          Non      Non        Non
-- Gestion financière        Oui    Lecture      Non      Oui        Lecture
-- Gestion des utilisateurs  Oui    Non          Non      Non        Non
-- Exports et rapports       Oui    Oui          Limité   Oui        Oui
--
-- Domaines :
--   structure  = buildings, cycles, feed_types           → écriture owner, farm_manager
--   operations = daily_records, feed_movements,
--                health_events, egg_records              → écriture owner, farm_manager, agent (*)
--   partners   = suppliers, customers                    → écriture owner, farm_manager, accountant (*)
--   finance    = sales, cash_accounts,
--                cash_transactions, assets               → écriture owner, accountant
--                                                          lecture owner, farm_manager, accountant, viewer
--                                                          (agent : aucun accès)
--   suppression : owner uniquement, sur toutes les tables.

-- 1. Tables métier ------------------------------------------------------------
do $$
declare
  t text;
  read_roles text;
  write_roles text;
  finance_tables text[] := array['sales','cash_accounts','cash_transactions','assets'];
begin
  foreach t in array array['buildings','cycles','feed_types','daily_records','feed_movements','health_events','egg_records','suppliers','customers','sales','cash_accounts','cash_transactions','assets'] loop

    -- anciennes politiques (001 et 002)
    execute format('drop policy if exists %I on public.%I', 'members read '||t, t);
    execute format('drop policy if exists %I on public.%I', 'authorized write '||t, t);
    -- politiques de cette migration (rejouable)
    execute format('drop policy if exists %I on public.%I', 'role read '||t, t);
    execute format('drop policy if exists %I on public.%I', 'role insert '||t, t);
    execute format('drop policy if exists %I on public.%I', 'role update '||t, t);
    execute format('drop policy if exists %I on public.%I', 'owner delete '||t, t);

    if t = any(finance_tables) then
      read_roles  := '''owner'',''farm_manager'',''accountant'',''viewer''';
      write_roles := '''owner'',''accountant''';
    elsif t in ('daily_records','feed_movements','health_events','egg_records') then
      read_roles  := '''owner'',''farm_manager'',''agent'',''accountant'',''viewer''';
      write_roles := '''owner'',''farm_manager'',''agent''';
    elsif t in ('suppliers','customers') then
      read_roles  := '''owner'',''farm_manager'',''agent'',''accountant'',''viewer''';
      write_roles := '''owner'',''farm_manager'',''accountant''';
    else -- structure
      read_roles  := '''owner'',''farm_manager'',''agent'',''accountant'',''viewer''';
      write_roles := '''owner'',''farm_manager''';
    end if;

    execute format('create policy %I on public.%I for select using (public.has_farm_role(farm_id, array[%s]::public.member_role[]))',
      'role read '||t, t, read_roles);
    execute format('create policy %I on public.%I for insert with check (public.has_farm_role(farm_id, array[%s]::public.member_role[]))',
      'role insert '||t, t, write_roles);
    execute format('create policy %I on public.%I for update using (public.has_farm_role(farm_id, array[%s]::public.member_role[])) with check (public.has_farm_role(farm_id, array[%s]::public.member_role[]))',
      'role update '||t, t, write_roles, write_roles);
    execute format('create policy %I on public.%I for delete using (public.has_farm_role(farm_id, array[''owner'']::public.member_role[]))',
      'owner delete '||t, t);
  end loop;
end $$;

-- 2. Fermes -------------------------------------------------------------------
-- Inchangé : lecture membres, modification owner + responsable.
-- La suppression d'une ferme reste bloquée (aucune politique delete) pour
-- protéger l'historique : elle supprimerait en cascade toutes les données.

-- 3. Utilisateurs & rôles -----------------------------------------------------
-- Chaque membre ne voit que sa propre adhésion (nécessaire pour connaître son rôle) ;
-- seul le propriétaire voit et gère toutes les adhésions de sa ferme.
drop policy if exists "membership visible to members" on public.farm_memberships;
drop policy if exists "members read own membership" on public.farm_memberships;
create policy "members read own membership" on public.farm_memberships for select
  using (user_id = auth.uid() or public.has_farm_role(farm_id, array['owner']::public.member_role[]));
-- "owners manage memberships" (002/001) reste en place : owner uniquement.

-- 4. Journal d'audit ----------------------------------------------------------
-- Il contient une copie des données financières : réservé au propriétaire.
drop policy if exists "members read audit" on public.audit_logs;
drop policy if exists "owners read audit" on public.audit_logs;
create policy "owners read audit" on public.audit_logs for select
  using (farm_id is not null and public.has_farm_role(farm_id, array['owner']::public.member_role[]));

-- 5. Justificatifs (pièces de trésorerie) -------------------------------------
drop policy if exists "farm members read own documents" on storage.objects;
drop policy if exists "farm members upload own documents" on storage.objects;
drop policy if exists "farm managers delete own documents" on storage.objects;
drop policy if exists "finance readers read documents" on storage.objects;
drop policy if exists "finance writers upload documents" on storage.objects;
drop policy if exists "owners delete documents" on storage.objects;

create policy "finance readers read documents" on storage.objects for select to authenticated
  using (bucket_id = 'farm-documents'
         and public.has_farm_role((storage.foldername(name))[1]::uuid, array['owner','farm_manager','accountant','viewer']::public.member_role[]));
create policy "finance writers upload documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'farm-documents'
              and public.has_farm_role((storage.foldername(name))[1]::uuid, array['owner','accountant']::public.member_role[]));
create policy "owners delete documents" on storage.objects for delete to authenticated
  using (bucket_id = 'farm-documents'
         and public.has_farm_role((storage.foldername(name))[1]::uuid, array['owner']::public.member_role[]));

-- 6. Vérification rapide (facultatif) -----------------------------------------
-- select tablename, policyname, cmd from pg_policies where schemaname = 'public' order by tablename, cmd;
