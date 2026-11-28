CREATE OR REPLACE FUNCTION public.commit_kingdom_command(p_user_id uuid, p_generation bigint, p_revision bigint, p_request_id uuid, p_command jsonb, p_state jsonb, p_battle_clock timestamp with time zone) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE k public.kingdom_state%ROWTYPE; previous public.kingdom_commands%ROWTYPE;
BEGIN
  SELECT * INTO STRICT k FROM public.kingdom_state WHERE user_id=p_user_id FOR UPDATE;
  IF k.generation <> p_generation THEN RAISE EXCEPTION 'Progress was reset; refresh your Castle.'; END IF;
  SELECT * INTO previous FROM public.kingdom_commands WHERE user_id=p_user_id AND request_id=p_request_id;
  IF FOUND THEN
    IF previous.command <> p_command OR previous.generation <> p_generation THEN RAISE EXCEPTION 'Command ID was already used.'; END IF;
    RETURN public.kingdom_snapshot(p_user_id) || jsonb_build_object('result',previous.result);
  END IF;
  IF k.revision <> p_revision THEN RETURN NULL; END IF;
  IF p_request_id IS NULL OR COALESCE(p_command->>'type','') NOT IN ('castle','building','army','start','tick','retreat','collect-battle','collect-production','trade','recruit','forge','resolve-forge','merge','lock','doctrine')
    OR (p_command->>'type'='building' AND COALESCE(p_command->>'id','') NOT IN ('barracks','academy','watchtower','forge','farm','smelter','market'))
    OR NOT public.valid_recruitment_state(p_state) OR NOT public.valid_economy_state(p_state)
    OR p_state IS NULL OR p_state->'rewarded' IS DISTINCT FROM '[]'::jsonb
    OR p_state->'towers' IS DISTINCT FROM k.state->'towers'
    OR NOT public.valid_forge_state(p_state)
    OR (p_command->>'type'<>'collect-production' AND p_state->'tribute' IS DISTINCT FROM (public.apply_territory_tribute(k.state,now(),(p_state->>'cleared')::bigint,false)->'tribute'))
    OR COALESCE(p_state->>'doctrine','') NOT IN ('balanced','shield-wall','rapid-reserves')
    OR (p_state->>'lifetimeGold')::numeric < (p_state->>'gold')::numeric
    THEN RAISE EXCEPTION 'Invalid Castle command.'; END IF;
  UPDATE public.kingdom_state SET state=p_state, battle_clock=p_battle_clock, revision=revision+1 WHERE user_id=p_user_id;
  IF p_command->>'type' <> 'tick' THEN
    INSERT INTO public.kingdom_commands(user_id,request_id,generation,command,result) VALUES(p_user_id,p_request_id,p_generation,p_command,CASE WHEN p_command->>'type' ='recruit' THEN p_state->'lastResult' ELSE NULL END);
  END IF;
  RETURN public.kingdom_snapshot(p_user_id) || jsonb_build_object('result',CASE WHEN p_command->>'type' ='recruit' THEN p_state->'lastResult' ELSE NULL END);
END $$;

CREATE OR REPLACE FUNCTION public.valid_progression_goal(p_goal jsonb) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
SELECT p_goal IS NULL OR COALESCE(jsonb_typeof(p_goal)='object' AND CASE p_goal->>'type'
 WHEN 'recruit' THEN p_goal->>'id'='barracks' AND jsonb_typeof(p_goal->'count')='number'
  AND (p_goal->>'count')::numeric BETWEEN 1 AND 9007199254740991 AND trunc((p_goal->>'count')::numeric)=(p_goal->>'count')::numeric AND p_goal-ARRAY['type','id','count']='{}'::jsonb
 WHEN 'castle' THEN p_goal->>'level' IN ('2','3','4','5') AND jsonb_typeof(p_goal->'level')='number' AND p_goal-ARRAY['type','level']='{}'::jsonb
 WHEN 'building' THEN jsonb_typeof(p_goal->'level')='number' AND p_goal->>'id' IN ('barracks','academy','watchtower','forge')
  AND p_goal->>'level' IN ('1','2','3','4','5') AND (p_goal->>'id'='watchtower' OR p_goal->>'id'='academy' AND p_goal->>'level' IN ('1','2') OR p_goal->>'level'='1') AND p_goal-ARRAY['type','id','level']='{}'::jsonb
 ELSE false END,false);
$$;

UPDATE public.kingdom_state
SET progression_goal = jsonb_set(progression_goal, '{id}', '"watchtower"'),
    goal_revision = goal_revision + 1
WHERE progression_goal->>'type' = 'building' AND progression_goal->>'id' = 'treasury';
