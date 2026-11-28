-- Function and view definitions: the exact SQL production runs.
--
-- Read-only. Run it in the Supabase SQL Editor and copy the single JSON
-- result. Pairs with schema-audit.sql (which lists tables, policies and
-- grants but leaves bodies out to stay small). Use it to check that
-- db/schema/ matches production, or to compare dev with prod.

select jsonb_pretty(jsonb_build_object(
  'functions', (
    select coalesce(jsonb_object_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', pg_get_functiondef(p.oid)), '{}')
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
  ),
  'views', (
    select coalesce(jsonb_object_agg(c.relname, jsonb_build_object(
      'definition', pg_get_viewdef(c.oid, true),
      'grants', (
        select coalesce(jsonb_agg(distinct grantee || ':' || privilege_type), '[]')
        from information_schema.role_table_grants g
        where g.table_schema = 'public' and g.table_name = c.relname and g.grantee in ('anon', 'authenticated', 'service_role')
      )
    )), '{}')
    from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('v', 'm')
  )
)) as definitions;
