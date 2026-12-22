-- 고객 종합 브리핑 시험 (CL-9, 시험 DB 전용, ROLLBACK)
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users (id, email, aud, role) VALUES
  ('00000000-0000-4000-8000-0000000000f7', 'test_owner_f7@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000f8', 'test_clerk_f8@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000f9', 'test_other_f9@example.test', 'authenticated', 'authenticated');
INSERT INTO lawyers (id, name) VALUES ('test-lawyer-f7', 'TEST');
INSERT INTO lawyer_accounts (auth_user_id, lawyer_id, auth_email, approved) VALUES ('00000000-0000-4000-8000-0000000000f7', 'test-lawyer-f7', 'f7', true);
INSERT INTO office_members (id, office_id, user_id, role, display_name) VALUES
  ('00000000-0000-4000-8000-00000000f801', 'test-lawyer-f7', '00000000-0000-4000-8000-0000000000f8', 'clerk', 'C');
INSERT INTO sales_leads (id, office_id, data) VALUES ('test-lead-f7', 'test-lawyer-f7', '{"customerName":"TEST_LEAD","phone":"010-5555-0707","status":"counseling"}');
INSERT INTO call_recordings (id, office_id, sales_lead_id, storage_path, mime_type, size_bytes, uploaded_by, status) VALUES
  ('00000000-0000-4000-8000-0000000f7a01', 'test-lawyer-f7', 'test-lead-f7', 'test-lawyer-f7/rec/f1.m4a', 'audio/mp4', 1000, '00000000-0000-4000-8000-0000000000f7', 'verified'),
  ('00000000-0000-4000-8000-0000000f7a02', 'test-lawyer-f7', 'test-lead-f7', 'test-lawyer-f7/rec/f2.m4a', 'audio/mp4', 1000, '00000000-0000-4000-8000-0000000000f7', 'verified');
INSERT INTO call_transcripts (id, recording_id, office_id, version, summary, facts) VALUES
  ('00000000-0000-4000-8000-0000000f7b01', '00000000-0000-4000-8000-0000000f7a01', 'test-lawyer-f7', 1, 'old', '{}'),
  ('00000000-0000-4000-8000-0000000f7b02', '00000000-0000-4000-8000-0000000f7a01', 'test-lawyer-f7', 2, 'new', '{"lead_check":{"wish":{"value":"회생"}},"next_contact":"내일"}'),
  ('00000000-0000-4000-8000-0000000f7b03', '00000000-0000-4000-8000-0000000f7a02', 'test-lawyer-f7', 1, 'second', '{}');

DO $$ DECLARE r jsonb; BEGIN
  r := case_briefing_prepare('test-lawyer-f7', NULL, 'test-lead-f7', '00000000-0000-4000-8000-0000000000f7');
  IF NOT (r ->> 'ok')::boolean OR (r ->> 'next_version')::int <> 1 OR jsonb_array_length(r -> 'items') <> 2 THEN RAISE EXCEPTION 'FAIL owner prepare %', r; END IF;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(r -> 'items') e WHERE e ->> 'summary' = 'new') OR EXISTS (SELECT 1 FROM jsonb_array_elements(r -> 'items') e WHERE e ->> 'summary' = 'old') THEN
    RAISE EXCEPTION 'FAIL latest version only %', r;
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(r -> 'items') e WHERE e -> 'facts' ? 'lead_check') THEN RAISE EXCEPTION 'FAIL lead_check leaked'; END IF;
  IF (SELECT count(*) FROM evidence_access_logs WHERE office_id = 'test-lawyer-f7' AND action = 'view_transcript') <> 2 THEN RAISE EXCEPTION 'FAIL access log'; END IF;
  r := case_briefing_prepare('test-lawyer-f7', NULL, 'test-lead-f7', '00000000-0000-4000-8000-0000000000f9');
  IF (r ->> 'ok')::boolean THEN RAISE EXCEPTION 'FAIL outsider prepare'; END IF;
  r := case_briefing_prepare('test-lawyer-f7', NULL, 'test-lead-f7', '00000000-0000-4000-8000-0000000000f8');
  IF (r ->> 'ok')::boolean THEN RAISE EXCEPTION 'FAIL clerk not assigned %', r; END IF;
  r := case_briefing_prepare('test-lawyer-f7', 'x', 'test-lead-f7', '00000000-0000-4000-8000-0000000000f7');
  IF (r ->> 'error') <> 'bad_target' THEN RAISE EXCEPTION 'FAIL bad target %', r; END IF;
  INSERT INTO case_briefings (id, office_id, sales_lead_id, version, sections, source_transcript_ids) VALUES
    ('00000000-0000-4000-8000-0000000f7c01', 'test-lawyer-f7', 'test-lead-f7', 1, '{"situation":[{"text":"요약","sources":[1]}]}',
     ARRAY['00000000-0000-4000-8000-0000000f7b02', '00000000-0000-4000-8000-0000000f7b03']::uuid[]);
  r := case_briefing_prepare('test-lawyer-f7', NULL, 'test-lead-f7', '00000000-0000-4000-8000-0000000000f7');
  IF (r ->> 'next_version')::int <> 2 THEN RAISE EXCEPTION 'FAIL next version %', r; END IF;
  RAISE NOTICE 'PASS prepare: permissions, latest only, no lead_check, access log, versions';
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000f7","role":"authenticated","aal":"aal2"}', true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE r jsonb; BEGIN
  IF (SELECT count(*) FROM case_briefings) <> 1 THEN RAISE EXCEPTION 'FAIL owner cannot read'; END IF;
  BEGIN INSERT INTO case_briefings (office_id, sales_lead_id, version) VALUES ('test-lawyer-f7', 'test-lead-f7', 9);
    RAISE EXCEPTION 'FAIL user inserted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE case_briefings SET confirmed_at = now();
    RAISE EXCEPTION 'FAIL user updated directly';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  r := confirm_case_briefing('00000000-0000-4000-8000-0000000f7c01');
  IF r ->> 'confirmed_at' IS NULL THEN RAISE EXCEPTION 'FAIL confirm'; END IF;
  RAISE NOTICE 'PASS owner reads, cannot write, confirms';
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000f9","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM case_briefings) THEN RAISE EXCEPTION 'FAIL outsider reads'; END IF;
  BEGIN PERFORM confirm_case_briefing('00000000-0000-4000-8000-0000000f7c01'); RAISE EXCEPTION 'FAIL outsider confirmed';
  EXCEPTION WHEN no_data_found THEN NULL; END;
  RAISE NOTICE 'PASS outsider blocked';
END $$;
RESET ROLE;
DO $$ BEGIN
  BEGIN UPDATE case_briefings SET sections = '{}'; RAISE EXCEPTION 'FAIL sections changed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE case_briefings SET confirmed_at = now() + interval '1 day'; RAISE EXCEPTION 'FAIL reconfirm';
  EXCEPTION WHEN check_violation THEN NULL; END;
  PERFORM set_config('mykim.comm_purge', 'on', true);
  UPDATE call_recordings SET deleted_at = now() WHERE id = '00000000-0000-4000-8000-0000000f7a02';
  IF EXISTS (SELECT 1 FROM case_briefings) THEN RAISE EXCEPTION 'FAIL briefing kept after source deleted'; END IF;
  RAISE NOTICE 'PASS guard + dropped with source';
END $$;
ROLLBACK;
