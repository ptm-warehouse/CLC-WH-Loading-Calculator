-- Rollback of 20261222_rule_solo_h.sql (v3.109). The app then uses MIX_SOLO_H = 150 from index.html.
delete from public.rule_params where key = 'MIX_SOLO_H';
