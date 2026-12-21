-- Update Postgres unit validation helpers for the revised 5x5 unit roster.
CREATE OR REPLACE FUNCTION public.recruitment_class(id text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
SELECT CASE
    WHEN id IN ('militia','spearman','swordsman','royal-guard','champion') THEN 'melee'
    WHEN id IN ('slinger','archer','ranger','crossbowman','marksman') THEN 'ranged'
    WHEN id IN ('hatchling','forager','hive-guard','stinger','ravager') THEN 'swarm'
    WHEN id IN ('herbalist','medic','acolyte','priest','luminary') THEN 'healer'
    WHEN id IN ('mangonel','catapult','trebuchet','bombard','siege-mortar') THEN 'siege'
END;
$$;

CREATE OR REPLACE FUNCTION public.roster_unit_id(p_id text) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
SELECT COALESCE(p_id IN (
    'militia','spearman','swordsman','royal-guard','champion',
    'slinger','archer','ranger','crossbowman','marksman',
    'hatchling','forager','hive-guard','stinger','ravager',
    'herbalist','medic','acolyte','priest','luminary',
    'mangonel','catapult','trebuchet','bombard','siege-mortar'
), false);
$$;
