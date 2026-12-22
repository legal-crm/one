-- 지역 수요 보고서 (NF-15, 25 기획서 4장)
-- 시·도별 '변호사 찾기'에서 지역을 골라 목록을 본 수·그 지역 변호사 프로필을 연 수와 공개 변호사 수를 집계로만 본다.
--   개인정보·검색어·기기 정보는 남기지 않는다 (날짜 × 지역 칸의 숫자만)
--   상담 요청 수는 넣지 않는다 (상담 요청 수를 광고 가치로 쓰지 않는다는 AD 결정)
-- 지역 칸은 고객 화면 '사무소 지역' 칩(lawyerDirectory.ts LAWYER_REGIONS)과 같다
-- ============================================================

CREATE OR REPLACE FUNCTION public.directory_region_keys()
RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
  SELECT ARRAY['서울', '경기', '인천/부천', '춘천/강원', '대전/충남/세종', '청주/충북', '대구/경북', '부산/울산/경남', '광주/전남', '전주/전북', '제주']::text[];
$$;

CREATE TABLE IF NOT EXISTS public.directory_region_daily_stats (
  day date NOT NULL,
  region text NOT NULL CHECK (region = ANY (public.directory_region_keys())),
  region_views integer NOT NULL DEFAULT 0 CHECK (region_views >= 0),
  profile_opens integer NOT NULL DEFAULT 0 CHECK (profile_opens >= 0),
  PRIMARY KEY (day, region)
);
ALTER TABLE public.directory_region_daily_stats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.directory_region_daily_stats FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.directory_region_daily_stats TO service_role;

-- 변호사 사무소 지역 문자열 → 지역 칸 (고객 화면 필터와 같은 '포함' 규칙, 첫 번째로 맞는 칸)
CREATE OR REPLACE FUNCTION public.directory_region_of(p_region text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT k FROM unnest(public.directory_region_keys()) WITH ORDINALITY AS t(k, i)
  WHERE coalesce(p_region, '') <> '' AND position(k IN p_region) > 0
  ORDER BY i LIMIT 1;
$$;

-- 화면이 모아 보낸다 [{kind:'region_view'|'profile_open', region}] (최대 20개, 익명 가능)
--   region_view   : 지역 칩을 골라 목록을 봤을 때 (같은 화면에서 같은 지역은 한 번)
--   profile_open  : 프로필을 열었을 때 그 변호사의 지역 (lawyer_id를 주면 서버가 지역을 찾는다)
CREATE OR REPLACE FUNCTION public.record_directory_events(p_events jsonb)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  e jsonb;
  n integer := 0;
  v_day date := public.seoul_today();
  v_kind text;
  v_region text;
BEGIN
  IF jsonb_typeof(p_events) <> 'array' THEN RETURN 0; END IF;
  FOR e IN SELECT * FROM jsonb_array_elements(p_events) LIMIT 20 LOOP
    IF jsonb_typeof(e) <> 'object' THEN CONTINUE; END IF;
    v_kind := e ->> 'kind';
    IF v_kind = 'profile_open' AND coalesce(e ->> 'lawyer_id', '') <> '' THEN
      SELECT public.directory_region_of(l.region) INTO v_region FROM lawyers l
      WHERE l.id = e ->> 'lawyer_id' AND public.lawyer_is_public(l);
    ELSIF v_kind = 'region_view' THEN
      v_region := e ->> 'region';
    ELSE
      CONTINUE;
    END IF;
    IF v_region IS NULL OR NOT (v_region = ANY (public.directory_region_keys())) THEN CONTINUE; END IF;
    INSERT INTO directory_region_daily_stats (day, region, region_views, profile_opens)
    VALUES (v_day, v_region, CASE WHEN v_kind = 'region_view' THEN 1 ELSE 0 END, CASE WHEN v_kind = 'profile_open' THEN 1 ELSE 0 END)
    ON CONFLICT (day, region) DO UPDATE SET
      region_views = directory_region_daily_stats.region_views + EXCLUDED.region_views,
      profile_opens = directory_region_daily_stats.profile_opens + EXCLUDED.profile_opens;
    n := n + 1;
  END LOOP;
  RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.record_directory_events(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_directory_events(jsonb) TO anon, authenticated;

-- 관리자 보고서: 기간(최대 366일) 지역별 합계 + 지금 공개 변호사 수 + 지금 노출 중인 광고 변호사 수
CREATE OR REPLACE FUNCTION public.admin_region_demand(p_from date, p_to date)
RETURNS TABLE (region text, region_views bigint, profile_opens bigint, public_lawyers bigint, ad_lawyers bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'admin only' USING ERRCODE = '42501'; END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR p_to - p_from > 366 THEN
    RAISE EXCEPTION 'invalid period' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  WITH keys AS (SELECT k AS region, i FROM unnest(public.directory_region_keys()) WITH ORDINALITY AS t(k, i)),
  stats AS (
    SELECT s.region, sum(s.region_views)::bigint AS views, sum(s.profile_opens)::bigint AS opens
    FROM directory_region_daily_stats s WHERE s.day BETWEEN p_from AND p_to GROUP BY s.region
  ),
  pub AS (
    SELECT public.directory_region_of(l.region) AS region, l.id
    FROM lawyers l WHERE public.lawyer_is_public(l)
  ),
  ads AS (
    SELECT DISTINCT p.region, p.id FROM pub p
    JOIN ad_orders o ON o.lawyer_id = p.id
    WHERE o.status = 'active' AND o.starts_on <= public.seoul_today() AND o.ends_on > public.seoul_today()
  )
  SELECT k.region,
         coalesce(st.views, 0), coalesce(st.opens, 0),
         (SELECT count(*) FROM pub WHERE pub.region = k.region),
         (SELECT count(*) FROM ads WHERE ads.region = k.region)
  FROM keys k LEFT JOIN stats st ON st.region = k.region
  ORDER BY k.i;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_region_demand(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_region_demand(date, date) TO authenticated;

-- 보관: 2년 지난 날짜 칸 정리 (숫자뿐이지만 오래 둘 이유가 없다)
CREATE OR REPLACE FUNCTION public.purge_directory_region_stats()
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH d AS (DELETE FROM directory_region_daily_stats WHERE day < public.seoul_today() - 730 RETURNING 1)
  SELECT count(*)::int FROM d;
$$;
REVOKE ALL ON FUNCTION public.purge_directory_region_stats() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'mykim_purge_directory_region_stats';
  -- 03:48 KST = 18:48 UTC 전날
  PERFORM cron.schedule('mykim_purge_directory_region_stats', '48 18 * * *', 'SELECT public.purge_directory_region_stats()');
END;
$$;
