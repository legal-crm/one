-- ════════════════════════════════════════════════════════════════════════════
-- M-10 2차: 마케팅 AI 사용 한도·비용 상한 + SNS 채널 토큰 만료 알림
--  * marketing_ai_usage: 날짜 × 종류(text/image/tts/search) 호출 수·토큰·추정 비용(원). 개인정보 없음, 400일 보관
--  * platform_config 'marketing_budget': 하루 호출 한도(dailyCallLimit, 기본 300) · 이번 달 추정 비용 상한(monthlyCostCapWon, 기본 100,000원)
--      한도·상한에 닿으면 서버가 마케팅 AI 호출을 거절한다(오토파일럿·프리셋 스튜디오·AI 인용 점검). 0이면 그 한도 끔
--  * platform_config 'marketing_channel_tokens': 채널별 토큰 만료일(관리자 입력)·마지막 점검 결과(서버 기록)
--  * 관리자 '오늘 처리할 일': 14일 안에 만료되는 토큰, 점검 실패 토큰, 비용 80% 넘음, 오늘 호출 80% 넘음
--  * 매일 09:10 KST 토큰 점검(pg_cron → pg_net → /api/generate-statement {mode:'mk-token-check'})
-- ════════════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS public.marketing_ai_usage (
  day date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('text', 'image', 'tts', 'search')),
  calls integer NOT NULL DEFAULT 0 CHECK (calls >= 0),
  input_tokens bigint NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens bigint NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  est_cost_won numeric(12, 2) NOT NULL DEFAULT 0 CHECK (est_cost_won >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, kind)
);
ALTER TABLE public.marketing_ai_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.marketing_ai_usage FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.marketing_budget_config()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'dailyCallLimit', coalesce((c.data ->> 'dailyCallLimit')::int, 300),
    'monthlyCostCapWon', coalesce((c.data ->> 'monthlyCostCapWon')::int, 100000),
    'updatedAt', c.data ->> 'updatedAt')
  FROM (SELECT (SELECT data FROM platform_config WHERE id = 'marketing_budget') AS data) c;
$$;
REVOKE ALL ON FUNCTION public.marketing_budget_config() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.marketing_budget_config() TO service_role;

CREATE OR REPLACE FUNCTION public.admin_set_marketing_budget(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_before jsonb;
  v_daily int;
  v_cap int;
  v_out jsonb;
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'admin only' USING ERRCODE = '42501'; END IF;
  IF coalesce(p ->> 'dailyCallLimit', '') !~ '^[0-9]{1,5}$' OR coalesce(p ->> 'monthlyCostCapWon', '') !~ '^[0-9]{1,8}$' THEN
    RAISE EXCEPTION 'invalid budget' USING ERRCODE = '22023';
  END IF;
  v_daily := (p ->> 'dailyCallLimit')::int;
  v_cap := (p ->> 'monthlyCostCapWon')::int;
  IF v_daily > 5000 OR v_cap > 10000000 THEN RAISE EXCEPTION 'invalid budget' USING ERRCODE = '22023'; END IF;
  SELECT data INTO v_before FROM platform_config WHERE id = 'marketing_budget';
  v_out := jsonb_build_object('dailyCallLimit', v_daily, 'monthlyCostCapWon', v_cap, 'updatedAt', now());
  INSERT INTO platform_config (id, data, updated_at) VALUES ('marketing_budget', v_out, now())
  ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now();
  PERFORM public.admin_record_action('platform.marketing_budget', 'platform_config', 'marketing_budget', v_before, v_out, NULL);
  RETURN v_out;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_marketing_budget(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_marketing_budget(jsonb) TO authenticated;

-- 서버 전용: 호출 전에 한도 확인 + 호출 수 1 더하기
CREATE OR REPLACE FUNCTION public.marketing_ai_reserve(p_kind text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_cfg jsonb := public.marketing_budget_config();
  v_today date := public.seoul_today();
  v_daily int := (v_cfg ->> 'dailyCallLimit')::int;
  v_cap int := (v_cfg ->> 'monthlyCostCapWon')::int;
  v_calls int;
  v_cost numeric;
BEGIN
  IF p_kind NOT IN ('text', 'image', 'tts', 'search') THEN RAISE EXCEPTION 'invalid kind' USING ERRCODE = '22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('marketing_ai_reserve'));
  SELECT coalesce(sum(calls), 0) INTO v_calls FROM marketing_ai_usage WHERE day = v_today;
  SELECT coalesce(sum(est_cost_won), 0) INTO v_cost FROM marketing_ai_usage WHERE day >= date_trunc('month', v_today)::date;
  IF v_daily > 0 AND v_calls >= v_daily THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'daily_limit', 'calls', v_calls, 'limit', v_daily);
  END IF;
  IF v_cap > 0 AND v_cost >= v_cap THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'monthly_cap', 'cost', v_cost, 'cap', v_cap);
  END IF;
  INSERT INTO marketing_ai_usage (day, kind, calls) VALUES (v_today, p_kind, 1)
  ON CONFLICT (day, kind) DO UPDATE SET calls = marketing_ai_usage.calls + 1, updated_at = now();
  RETURN jsonb_build_object('ok', true);
END;
$$;
REVOKE ALL ON FUNCTION public.marketing_ai_reserve(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.marketing_ai_reserve(text) TO service_role;

-- 서버 전용: 호출 뒤 토큰·추정 비용 더하기
CREATE OR REPLACE FUNCTION public.marketing_ai_record(p_kind text, p_input bigint, p_output bigint, p_cost numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_kind NOT IN ('text', 'image', 'tts', 'search') THEN RAISE EXCEPTION 'invalid kind' USING ERRCODE = '22023'; END IF;
  INSERT INTO marketing_ai_usage (day, kind, calls, input_tokens, output_tokens, est_cost_won)
  VALUES (public.seoul_today(), p_kind, 0, greatest(coalesce(p_input, 0), 0), greatest(coalesce(p_output, 0), 0), greatest(coalesce(p_cost, 0), 0))
  ON CONFLICT (day, kind) DO UPDATE SET
    input_tokens = marketing_ai_usage.input_tokens + EXCLUDED.input_tokens,
    output_tokens = marketing_ai_usage.output_tokens + EXCLUDED.output_tokens,
    est_cost_won = marketing_ai_usage.est_cost_won + EXCLUDED.est_cost_won,
    updated_at = now();
END;
$$;
REVOKE ALL ON FUNCTION public.marketing_ai_record(text, bigint, bigint, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.marketing_ai_record(text, bigint, bigint, numeric) TO service_role;

-- 관리자 화면: 설정 + 오늘·이번 달 합계 + 최근 n일
CREATE OR REPLACE FUNCTION public.admin_marketing_usage(p_days int DEFAULT 30)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_today date := public.seoul_today();
  v_days int := least(greatest(coalesce(p_days, 30), 1), 400);
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'admin only' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'config', public.marketing_budget_config(),
    'todayCalls', (SELECT coalesce(sum(calls), 0) FROM marketing_ai_usage WHERE day = v_today),
    'monthCostWon', (SELECT coalesce(round(sum(est_cost_won)), 0) FROM marketing_ai_usage WHERE day >= date_trunc('month', v_today)::date),
    'monthCalls', (SELECT coalesce(sum(calls), 0) FROM marketing_ai_usage WHERE day >= date_trunc('month', v_today)::date),
    'days', coalesce((SELECT jsonb_agg(jsonb_build_object('day', u.day, 'kind', u.kind, 'calls', u.calls, 'inputTokens', u.input_tokens,
                                                         'outputTokens', u.output_tokens, 'costWon', round(u.est_cost_won)) ORDER BY u.day DESC, u.kind)
                      FROM marketing_ai_usage u WHERE u.day > v_today - v_days), '[]'::jsonb),
    'tokens', coalesce((SELECT data FROM platform_config WHERE id = 'marketing_channel_tokens'), '{}'::jsonb));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_marketing_usage(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_marketing_usage(int) TO authenticated;

-- 채널 토큰 만료일 (관리자 입력, 비우면 지움). 토큰 값 자체는 서버 환경변수에만 있다
CREATE OR REPLACE FUNCTION public.admin_set_channel_token_expiry(p_channel text, p_expires_on date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_before jsonb;
  v_out jsonb;
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'admin only' USING ERRCODE = '42501'; END IF;
  IF p_channel NOT IN ('threads', 'facebook', 'instagram', 'youtube') THEN RAISE EXCEPTION 'invalid channel' USING ERRCODE = '22023'; END IF;
  IF p_expires_on IS NOT NULL AND (p_expires_on < public.seoul_today() - 30 OR p_expires_on > public.seoul_today() + 3650) THEN
    RAISE EXCEPTION 'invalid date' USING ERRCODE = '22023';
  END IF;
  SELECT coalesce(data, '{}'::jsonb) INTO v_before FROM platform_config WHERE id = 'marketing_channel_tokens';
  v_before := coalesce(v_before, '{}'::jsonb);
  v_out := v_before || jsonb_build_object(p_channel,
    coalesce(v_before -> p_channel, '{}'::jsonb) || jsonb_build_object('expiresOn', p_expires_on, 'setAt', now()));
  INSERT INTO platform_config (id, data, updated_at) VALUES ('marketing_channel_tokens', v_out, now())
  ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now();
  PERFORM public.admin_record_action('platform.channel_token_expiry', 'platform_config', 'marketing_channel_tokens',
    jsonb_build_object(p_channel, v_before -> p_channel), jsonb_build_object(p_channel, v_out -> p_channel), NULL);
  RETURN v_out;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_channel_token_expiry(text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_channel_token_expiry(text, date) TO authenticated;

-- 서버 전용: 토큰 점검 결과 (설정 안 된 채널은 configured=false)
CREATE OR REPLACE FUNCTION public.marketing_record_token_check(p_channel text, p_configured boolean, p_ok boolean, p_detail text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v jsonb;
BEGIN
  IF p_channel NOT IN ('threads', 'facebook', 'instagram', 'youtube') THEN RAISE EXCEPTION 'invalid channel' USING ERRCODE = '22023'; END IF;
  SELECT coalesce(data, '{}'::jsonb) INTO v FROM platform_config WHERE id = 'marketing_channel_tokens';
  v := coalesce(v, '{}'::jsonb);
  v := v || jsonb_build_object(p_channel, coalesce(v -> p_channel, '{}'::jsonb) || jsonb_build_object(
    'configured', p_configured, 'ok', CASE WHEN p_configured THEN p_ok ELSE NULL END,
    'detail', left(coalesce(p_detail, ''), 200), 'checkedAt', now()));
  INSERT INTO platform_config (id, data, updated_at) VALUES ('marketing_channel_tokens', v, now())
  ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now();
END;
$$;
REVOKE ALL ON FUNCTION public.marketing_record_token_check(text, boolean, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.marketing_record_token_check(text, boolean, boolean, text) TO service_role;

-- platform_config 직접 쓰기 차단에 두 칸 더하기
DO $$
DECLARE
  d text := pg_get_functiondef('public.platform_config_feature_guard()'::regprocedure);
  add text := $add$
  IF NEW.id IN ('marketing_budget', 'marketing_channel_tokens') AND current_user IN ('authenticated', 'anon') THEN
    RAISE EXCEPTION 'use admin functions for %', NEW.id USING ERRCODE = '42501';
  END IF;
  RETURN NEW;$add$;
  i integer;
BEGIN
  IF position('marketing_budget' IN d) > 0 THEN RETURN; END IF;
  i := length(d) - position(reverse('RETURN NEW;') IN reverse(d)) - length('RETURN NEW;') + 2;
  IF i <= 0 THEN RAISE EXCEPTION 'platform_config_feature_guard: RETURN not found'; END IF;
  EXECUTE substr(d, 1, i - 1) || add || substr(d, i + length('RETURN NEW;'));
END;
$$;

-- 관리자 '오늘 처리할 일'
DO $$
DECLARE
  d text := pg_get_functiondef('public.admin_todo_items()'::regprocedure);
  add text := $add$
  SELECT count(*) INTO n FROM jsonb_each(coalesce((SELECT data FROM platform_config WHERE id = 'marketing_channel_tokens'), '{}'::jsonb)) e
   WHERE ((e.value ->> 'expiresOn') IS NOT NULL AND (e.value ->> 'expiresOn')::date <= public.seoul_today() + 14)
      OR ((e.value ->> 'configured')::boolean IS TRUE AND (e.value ->> 'ok')::boolean IS FALSE);
  IF n > 0 THEN v := v || jsonb_build_object('key', 'marketing_token', 'label', 'SNS 토큰 만료 임박·점검 실패', 'count', n, 'oldest_at', now(),
    'overdue', false, 'tab', 'marketing'); END IF;
  DECLARE
    bc jsonb := public.marketing_budget_config();
    mc numeric := (SELECT coalesce(sum(est_cost_won), 0) FROM marketing_ai_usage WHERE day >= date_trunc('month', public.seoul_today())::date);
    tc int := (SELECT coalesce(sum(calls), 0) FROM marketing_ai_usage WHERE day = public.seoul_today());
  BEGIN
    IF ((bc ->> 'monthlyCostCapWon')::int > 0 AND mc >= (bc ->> 'monthlyCostCapWon')::int * 0.8)
       OR ((bc ->> 'dailyCallLimit')::int > 0 AND tc >= (bc ->> 'dailyCallLimit')::int * 0.8) THEN
      v := v || jsonb_build_object('key', 'marketing_budget', 'label', '마케팅 AI 한도 80% 넘음', 'count', 1, 'oldest_at', now(), 'overdue', false, 'tab', 'marketing');
    END IF;
  END;
  RETURN v;$add$;
  i integer;
BEGIN
  IF position('marketing_token' IN d) > 0 THEN RETURN; END IF;
  i := length(d) - position(reverse('RETURN v;') IN reverse(d)) - length('RETURN v;') + 2;
  IF i <= 0 THEN RAISE EXCEPTION 'admin_todo_items: RETURN not found'; END IF;
  EXECUTE substr(d, 1, i - 1) || add || substr(d, i + length('RETURN v;'));
END;
$$;

-- 매일 토큰 점검 호출
CREATE OR REPLACE FUNCTION public.dispatch_marketing_token_check()
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_token text;
  v_req bigint;
BEGIN
  SELECT decrypted_secret INTO v_token FROM vault.decrypted_secrets WHERE name = 'mykim_cron_token' LIMIT 1;
  IF v_token IS NULL THEN RETURN NULL; END IF;
  SELECT net.http_post(
    url := 'https://mykim.kr/api/generate-statement',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-mykim-cron', v_token),
    body := '{"mode":"mk-token-check"}'::jsonb,
    timeout_milliseconds := 30000
  ) INTO v_req;
  RETURN v_req;
END;
$$;
REVOKE ALL ON FUNCTION public.dispatch_marketing_token_check() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.purge_marketing_ai_usage()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  DELETE FROM marketing_ai_usage WHERE day < public.seoul_today() - 400;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.purge_marketing_ai_usage() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname IN ('mykim_marketing_token_check', 'mykim_purge_marketing_ai_usage');
  PERFORM cron.schedule('mykim_marketing_token_check', '10 0 * * *', 'SELECT public.dispatch_marketing_token_check()');
  PERFORM cron.schedule('mykim_purge_marketing_ai_usage', '50 18 * * *', 'SELECT public.purge_marketing_ai_usage()');
END;
$$;
