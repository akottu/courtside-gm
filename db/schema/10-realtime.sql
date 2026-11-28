-- 10 Realtime: the tables whose changes are pushed to browsers. Each
-- table's select policy still decides who receives which rows.

do $$
declare
  t text;
begin
  foreach t in array array['matches', 'group_matches', 'group_members', 'chat_messages', 'global_chat', 'franchise_lots'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception
      when duplicate_object then null;   -- already added
      when undefined_object then null;   -- no realtime publication (plain Postgres)
    end;
  end loop;
end $$;

notify pgrst, 'reload schema';
