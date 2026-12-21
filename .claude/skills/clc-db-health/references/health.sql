-- CLC database health checks. READ-ONLY: every statement here is a SELECT.
-- Run each block with the Supabase execute_sql tool on project takwoycaniiaesepbmss.
-- Each query already limits its output (data reduction): do not widen it to select * on a big table.

-- [1] Tables: size, live / dead rows, scans, last (auto)vacuum and analyze
select relname tbl, n_live_tup live, n_dead_tup dead,
  round(100.0*n_dead_tup/nullif(n_live_tup+n_dead_tup,0),1) dead_pct,
  seq_scan, seq_tup_read, idx_scan, pg_total_relation_size(relid)/1024 total_kb,
  last_autovacuum::date av, last_autoanalyze::date aa
from pg_stat_user_tables where schemaname='public'
order by pg_total_relation_size(relid) desc limit 20;

-- [2] Indexes: invalid, never used (not PK / unique), and foreign keys with no covering index
select json_build_object(
 'invalid_indexes', (select json_agg(c.relname) from pg_index i join pg_class c on c.oid=i.indexrelid
    join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and not i.indisvalid),
 'unused_indexes', (select json_agg(json_build_object('idx',indexrelname,'tbl',relname,'kb',pg_relation_size(indexrelid)/1024))
    from pg_stat_user_indexes s join pg_index i using(indexrelid)
    where schemaname='public' and idx_scan=0 and not i.indisprimary and not i.indisunique),
 'fk_without_index', (select json_agg(conrelid::regclass||'.'||conname) from pg_constraint c
    where contype='f' and connamespace='public'::regnamespace and not exists (select 1 from pg_index i
    where i.indrelid=c.conrelid and (i.indkey::int2[])[0:array_length(c.conkey,1)-1] @> c.conkey)),
 'stats_since', (select stats_reset from pg_stat_database where datname=current_database())) r;

-- [3] What the app costs the database: top statements of the app roles (needs pg_stat_statements)
select calls, round(total_exec_time::numeric) total_ms, round(mean_exec_time::numeric,1) mean_ms,
  rows/greatest(calls,1) rows_per_call, left(regexp_replace(query,'\s+',' ','g'),140) q
from pg_stat_statements s join pg_roles r on r.oid=s.userid
where r.rolname in ('authenticated','anon','authenticator')
order by total_exec_time desc limit 12;

-- [4] Payload weight of the tables the app downloads whole on every refresh
select (select pg_size_pretty(sum(pg_column_size(p.*))) from part_master p) part_master_bytes,
       (select count(*) from part_master) part_master_rows,
       (select pg_size_pretty(sum(pg_column_size(s.*))) from shipment_plans s) shipment_plans_bytes,
       (select count(*) from shipment_plans) shipment_plans_rows;

-- [5] Locks / long transactions right now (only when someone reports the app hanging)
select pid, usename, state, now()-xact_start xact_age, wait_event_type, left(query,100) q
from pg_stat_activity where datname=current_database() and state<>'idle' and pid<>pg_backend_pid()
order by xact_start nulls last limit 10;
