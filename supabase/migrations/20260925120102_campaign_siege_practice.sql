CREATE OR REPLACE FUNCTION public.collect_learning_reward(p_user_id uuid, p_question_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE k public.kingdom_state%ROWTYPE; e public.learning_reward_events%ROWTYPE; line jsonb; topic text;
BEGIN
  SELECT * INTO STRICT k FROM public.kingdom_state WHERE user_id=p_user_id FOR UPDATE;
  SELECT * INTO e FROM public.learning_reward_events WHERE user_id=p_user_id AND question_id=p_question_id FOR UPDATE;
  IF NOT FOUND OR e.generation<>k.generation THEN RAISE EXCEPTION 'Reward not found or progress was reset.'; END IF;
  IF e.collected_at IS NULL THEN
    FOR line IN SELECT value FROM jsonb_array_elements(e.reward->'lines') LOOP
      SELECT r.topic INTO STRICT topic FROM public.resource_topics() r WHERE r.key=line->>'key';
      k.state:=jsonb_set(k.state,ARRAY['tokens',topic],
        to_jsonb((k.state->'tokens'->>topic)::bigint+(line->>'amount')::integer));
    END LOOP;
    IF (k.state->>'cleared')::integer BETWEEN 3 AND 9
       AND NOT (k.state->'discovered' ? 'catapult')
       AND EXISTS (SELECT 1 FROM public.questions q WHERE q.id=p_question_id AND q.user_id=p_user_id
           AND q.generation=k.generation AND q.trusted_issuance
           AND q.graph_dimension='application' AND q.is_correct) THEN
      k.state:=jsonb_set(k.state,ARRAY['units','campaign-catapult'],
        '{"unitId":"catapult","investedXP":0,"locked":false}'::jsonb);
      k.state:=jsonb_set(k.state,ARRAY['discovered'],(k.state->'discovered')||'["catapult"]'::jsonb);
    END IF;
    UPDATE public.kingdom_state SET state=k.state,revision=revision+1 WHERE user_id=p_user_id;
    UPDATE public.learning_reward_events SET collected_at=now() WHERE user_id=p_user_id AND question_id=p_question_id;
  END IF;
  RETURN public.kingdom_snapshot(p_user_id)||jsonb_build_object('reward',e.reward);
END $$;
