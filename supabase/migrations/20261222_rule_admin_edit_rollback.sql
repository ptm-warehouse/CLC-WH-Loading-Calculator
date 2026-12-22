-- Rollback of 20261222_rule_admin_edit.sql: removes the write path and the history. Values already changed in rule_params stay
-- (set them back first with a data statement if needed; the old values are in rule_params_history before it is dropped).
do $$ begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rule_params') then
    alter publication supabase_realtime drop table public.rule_params;
  end if;
end $$;
drop function if exists public.rule_params_set(jsonb, text);
drop table if exists public.rule_params_history;
