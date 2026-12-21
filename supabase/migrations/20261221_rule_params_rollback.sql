-- Rollback of 20261221_rule_params.sql (v3.91). The app uses the values in index.html when the table cannot be read.
drop table if exists public.rule_params;
