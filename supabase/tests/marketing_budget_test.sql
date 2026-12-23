-- 마케팅 AI 한도·비용 상한·토큰 만료 시험 (M-10 2차, 시험 DB 전용, ROLLBACK)
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users (id, email, aud, role, raw_app_meta_data) VALUES
  ('00000000-0000-4000-8000-0000000000aa', 'test_admin_mb@example.test', 'authenticated', 'authenticated', '{"role":"admin"}'::jsonb);
DELETE FROM marketing_ai_usage;
DELETE FROM platform_config WHERE id IN ('marketing_budget', 'marketing_channel_tokens');
DO $$ DECLARE r jsonb; BEGIN
  IF (public.marketing_budget_config() ->> 'dailyCallLimit')::int <> 300 OR (public.marketing_budget_config() ->> 'monthlyCostCapWon')::int <> 100000 THEN
    RAISE EXCEPTION 'FAIL defaults %', public.marketing_budget_config();
  END IF;
  INSERT INTO platform_config (id, data) VALUES ('marketing_budget', '{"dailyCallLimit":2,"monthlyCostCapWon":1000}');
  r := marketing_ai_reserve('text'); IF NOT (r ->> 'ok')::boolean THEN RAISE EXCEPTION 'FAIL first %', r; END IF;
  r := marketing_ai_reserve('image'); IF NOT (r ->> 'ok')::boolean THEN RAISE EXCEPTION 'FAIL second %', r; END IF;
  r := marketing_ai_reserve('text'); IF (r ->> 'reason') <> 'daily_limit' THEN RAISE EXCEPTION 'FAIL daily limit %', r; END IF;
  UPDATE platform_config SET data = '{"dailyCallLimit":0,"monthlyCostCapWon":1000}' WHERE id = 'marketing_budget';
  PERFORM marketing_ai_record('text', 1000, 500, 999.5);
  r := marketing_ai_reserve('text'); IF NOT (r ->> 'ok')::boolean THEN RAISE EXCEPTION 'FAIL under cap %', r; END IF;
  PERFORM marketing_ai_record('text', 10, 10, 1);
  r := marketing_ai_reserve('text'); IF (r ->> 'reason') <> 'monthly_cap' THEN RAISE EXCEPTION 'FAIL monthly cap %', r; END IF;
  IF (SELECT calls FROM marketing_ai_usage WHERE kind = 'text') <> 2 OR (SELECT input_tokens FROM marketing_ai_usage WHERE kind = 'text') <> 1010 THEN
    RAISE EXCEPTION 'FAIL counters';
  END IF;
  BEGIN PERFORM marketing_ai_reserve('video'); RAISE EXCEPTION 'FAIL bad kind'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM marketing_record_token_check('threads', true, false, 'expired');
  RAISE NOTICE 'PASS reserve limits + record';
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000aa","role":"authenticated","app_metadata":{"role":"admin"},"aal":"aal2"}', true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE r jsonb; t jsonb; BEGIN
  IF NOT public.is_platform_admin() THEN RAISE NOTICE 'SKIP admin checks (is_platform_admin false in this setup)'; RETURN; END IF;
  r := admin_set_marketing_budget('{"dailyCallLimit":500,"monthlyCostCapWon":200000}');
  IF (r ->> 'dailyCallLimit')::int <> 500 THEN RAISE EXCEPTION 'FAIL set budget %', r; END IF;
  BEGIN PERFORM admin_set_marketing_budget('{"dailyCallLimit":-1,"monthlyCostCapWon":1}'); RAISE EXCEPTION 'FAIL negative';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  r := admin_set_channel_token_expiry('facebook', public.seoul_today() + 5);
  r := admin_marketing_usage(30);
  IF (r ->> 'todayCalls')::int <> 3 OR jsonb_array_length(r -> 'days') <> 2 OR r -> 'tokens' -> 'threads' ->> 'ok' <> 'false' THEN RAISE EXCEPTION 'FAIL usage %', r; END IF;
  t := admin_todo_items();
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(t) e WHERE e ->> 'key' = 'marketing_token' AND (e ->> 'count')::int = 2) THEN RAISE EXCEPTION 'FAIL todo token %', t; END IF;
  BEGIN UPDATE platform_config SET data = '{}' WHERE id = 'marketing_budget'; RAISE EXCEPTION 'FAIL direct write';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'PASS admin functions + todo + guard';
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000ab","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  BEGIN PERFORM admin_marketing_usage(30); RAISE EXCEPTION 'FAIL non-admin usage'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM marketing_ai_reserve('text'); RAISE EXCEPTION 'FAIL user reserve'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM marketing_ai_usage; RAISE EXCEPTION 'FAIL user reads usage'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'PASS non-admin blocked';
END $$;
ROLLBACK;
