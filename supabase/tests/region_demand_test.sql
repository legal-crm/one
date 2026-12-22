-- 지역 수요 보고서 시험 (NF-15, 시험 DB 전용, ROLLBACK)
\set ON_ERROR_STOP on
BEGIN;
DELETE FROM directory_region_daily_stats WHERE day = seoul_today();
INSERT INTO auth.users (id, email, aud, role, raw_app_meta_data) VALUES
  ('00000000-0000-4000-8000-00000000d2a1', 'test_owner_d2a1@example.test', 'authenticated', 'authenticated', '{}'::jsonb),
  ('00000000-0000-4000-8000-00000000d2a9', 'test_admin_d2a9@example.test', 'authenticated', 'authenticated', '{"role":"admin"}'::jsonb);
INSERT INTO lawyers (id, name, firm_name, region, avatar, fields, bio) VALUES
  ('test-lawyer-d2a1', 'TEST_D2A1', 'TEST 사무소', '부산/울산/경남', 'https://example.test/a.webp', '["개인회생"]'::jsonb, repeat('개인회생과 파산 상담을 합니다. ', 4)),
  ('test-lawyer-d2a2', 'TEST_D2A2', NULL, '서울', '', '[]'::jsonb, '');
INSERT INTO lawyer_accounts (auth_user_id, lawyer_id, auth_email, approved) VALUES
  ('00000000-0000-4000-8000-00000000d2a1', 'test-lawyer-d2a1', 'd2a1', true);

-- 1) 익명 기록: 지역 보기 2번(서울)·잘못된 지역 무시·공개 변호사 프로필 열기(부산) 1번·비공개 변호사 무시
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SET LOCAL ROLE anon;
DO $$ DECLARE n int; BEGIN
  n := record_directory_events('[{"kind":"region_view","region":"서울"},{"kind":"region_view","region":"서울"},{"kind":"region_view","region":"화성"},{"kind":"profile_open","lawyer_id":"test-lawyer-d2a1"},{"kind":"profile_open","lawyer_id":"test-lawyer-d2a2"},{"kind":"search","region":"서울"}]'::jsonb);
  IF n <> 3 THEN RAISE EXCEPTION 'FAIL recorded % (expected 3)', n; END IF;
  BEGIN
    PERFORM 1 FROM directory_region_daily_stats LIMIT 1;
    RAISE EXCEPTION 'FAIL anon read stats table';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM * FROM admin_region_demand(seoul_today(), seoul_today());
    RAISE EXCEPTION 'FAIL anon read report';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RAISE NOTICE 'PASS anonymous events counted (invalid region, non-public lawyer, unknown kind ignored); table and report closed';
END $$;
RESET ROLE;

-- 2) 일반 로그인 사용자는 보고서를 못 본다
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000d2a1","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  BEGIN
    PERFORM * FROM admin_region_demand(seoul_today(), seoul_today());
    RAISE EXCEPTION 'FAIL non-admin report';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RAISE NOTICE 'PASS non-admin blocked';
END $$;
RESET ROLE;

-- 3) 관리자 보고서: 지역 11칸 모두, 서울 보기 2·부산 열기 1·부산 공개 변호사 1, 기간 검사
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000d2a9","role":"authenticated","aal":"aal2","app_metadata":{"role":"admin"}}', true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE r record; c int; BEGIN
  IF NOT public.is_platform_admin() THEN RAISE NOTICE 'SKIP admin claims not recognised in this DB'; RETURN; END IF;
  SELECT count(*) INTO c FROM admin_region_demand(seoul_today() - 30, seoul_today());
  IF c <> 11 THEN RAISE EXCEPTION 'FAIL rows %', c; END IF;
  SELECT * INTO r FROM admin_region_demand(seoul_today() - 30, seoul_today()) WHERE region = '서울';
  IF r.region_views < 2 THEN RAISE EXCEPTION 'FAIL seoul views %', r.region_views; END IF;
  SELECT * INTO r FROM admin_region_demand(seoul_today() - 30, seoul_today()) WHERE region = '부산/울산/경남';
  IF r.profile_opens < 1 OR r.public_lawyers < 1 THEN RAISE EXCEPTION 'FAIL busan %', r; END IF;
  BEGIN
    PERFORM * FROM admin_region_demand(seoul_today() - 400, seoul_today());
    RAISE EXCEPTION 'FAIL long period accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  IF directory_region_of('서울특별시 강남구') <> '서울' OR directory_region_of('전국') IS NOT NULL THEN RAISE EXCEPTION 'FAIL region mapping'; END IF;
  RAISE NOTICE 'PASS admin report: 11 regions, counts, public lawyers, period check, region mapping';
END $$;
RESET ROLE;
ROLLBACK;
