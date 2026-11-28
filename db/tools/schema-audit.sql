-- Schema audit: what the database actually has.
--
-- Read-only. Run it in the Supabase SQL Editor and copy the single JSON
-- result. Use it to check db/DESIGN.md against production, or to compare
-- two environments (dev vs prod) for drift.
--
-- Covers the public schema: tables, columns, constraints, indexes, RLS,
-- policies, grants, functions, triggers, Realtime publication and rough
-- row counts. Function bodies are left out to keep the output small.

with
tbls as (
  select c.oid, c.relname, c.relrowsecurity, c.relforcerowsecurity, greatest(c.reltuples, 0)::bigint as est_rows
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p')
),
cols as (
  select table_name, jsonb_agg(
    jsonb_build_object(
      'name', column_name,
      'type', case when data_type = 'USER-DEFINED' then udt_name when data_type = 'ARRAY' then udt_name else data_type end,
      'null', is_nullable = 'YES',
      'default', column_default
    ) order by ordinal_position
  ) as j
  from information_schema.columns
  where table_schema = 'public'
  group by table_name
),
cons as (
  select conrelid, jsonb_agg(jsonb_build_object('name', conname, 'def', pg_get_constraintdef(oid)) order by contype, conname) as j
  from pg_constraint
  where connamespace = 'public'::regnamespace
  group by conrelid
),
idx as (
  select tablename, jsonb_agg(indexdef order by indexname) as j
  from pg_indexes
  where schemaname = 'public'
  group by tablename
),
pols as (
  select tablename, jsonb_agg(
    jsonb_build_object('name', policyname, 'cmd', cmd, 'roles', roles, 'using', qual, 'check', with_check)
    order by policyname
  ) as j
  from pg_policies
  where schemaname = 'public'
  group by tablename
),
grants as (
  select table_name, jsonb_object_agg(grantee, privs) as j
  from (
    select table_name, grantee, jsonb_agg(privilege_type order by privilege_type) as privs
    from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon', 'authenticated')
    group by table_name, grantee
  ) g
  group by table_name
),
colgrants as (
  select table_name, jsonb_agg(distinct grantee || ':' || privilege_type || ':' || column_name) as j
  from information_schema.column_privileges
  where table_schema = 'public' and grantee in ('anon', 'authenticated') and privilege_type in ('UPDATE', 'INSERT')
  group by table_name
),
trigs as (
  select tgrelid, jsonb_agg(pg_get_triggerdef(oid) order by tgname) as j
  from pg_trigger
  where not tgisinternal
  group by tgrelid
),
pub as (
  select coalesce(jsonb_agg(tablename order by tablename), '[]') as j
  from pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public'
),
funcs as (
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'name', p.proname,
      'args', pg_get_function_identity_arguments(p.oid),
      'returns', pg_get_function_result(p.oid),
      'definer', p.prosecdef,
      'config', p.proconfig,
      -- Who may call it. 'public' means everyone, including signed-out visitors.
      'exec', array(
        select case when a.grantee = 0 then 'public' else a.grantee::regrole::text end
        from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
        where a.privilege_type = 'EXECUTE'
        order by 1
      )
    ) order by p.proname
  ), '[]') as j
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
),
auth_trigs as (
  select coalesce(jsonb_agg(pg_get_triggerdef(t.oid)), '[]') as j
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'auth' and not t.tgisinternal
)
select jsonb_pretty(jsonb_build_object(
  'audited_at', now(),
  'tables', (
    select jsonb_object_agg(t.relname, jsonb_strip_nulls(jsonb_build_object(
      'rls', t.relrowsecurity,
      'est_rows', t.est_rows,
      'columns', cols.j,
      'constraints', cons.j,
      'indexes', idx.j,
      'policies', pols.j,
      'grants', grants.j,
      'column_grants', colgrants.j,
      'triggers', trigs.j
    )))
    from tbls t
    left join cols on cols.table_name = t.relname
    left join cons on cons.conrelid = t.oid
    left join idx on idx.tablename = t.relname
    left join pols on pols.tablename = t.relname
    left join grants on grants.table_name = t.relname
    left join colgrants on colgrants.table_name = t.relname
    left join trigs on trigs.tgrelid = t.oid
  ),
  'functions', (select j from funcs),
  'realtime', (select j from pub),
  'auth_triggers', (select j from auth_trigs)
)) as audit;
