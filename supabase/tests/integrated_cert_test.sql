-- 통합 부채증명서 시험: 요청 가드·권한·의뢰인 올리기·장부 연결·내보내기 (시험 DB 전용, ROLLBACK)
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users (id, email, aud, role) VALUES
  ('00000000-0000-4000-8000-000000c1c001', 'test_owner_ic1@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-000000c1c002', 'test_client_ic2@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-000000c1c003', 'test_owner_ic3@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-000000c1c004', 'test_client_ic4@example.test', 'authenticated', 'authenticated');
INSERT INTO lawyers (id, name) VALUES ('test-lawyer-ic1', 'TEST_IC1'), ('test-lawyer-ic3', 'TEST_IC3');
INSERT INTO lawyer_accounts (auth_user_id, lawyer_id, auth_email, approved) VALUES
  ('00000000-0000-4000-8000-000000c1c001', 'test-lawyer-ic1', 'ic1', true),
  ('00000000-0000-4000-8000-000000c1c003', 'test-lawyer-ic3', 'ic3', true);
INSERT INTO consult_requests (id, client_id, client_name, status, selected_lawyer_id)
VALUES ('test-req-ic', '00000000-0000-4000-8000-000000c1c002', 'TEST가명IC', 'contracted', 'test-lawyer-ic1');
CREATE TEMP TABLE t_vars (k text PRIMARY KEY, v text) ON COMMIT DROP;
GRANT ALL ON t_vars TO authenticated;

-- 사무소: 조회 요청, 중복 차단, 발급은 확인 4가지 필요, 장부 통합 줄
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000c1c001","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE v_view uuid; v_issue uuid; v_row uuid; BEGIN
  INSERT INTO integrated_cert_requests (office_id, case_key, kind, status, file_ids)
  VALUES ('test-lawyer-ic1', 'test-req-ic', 'view', 'checked', ARRAY['x']) RETURNING id INTO v_view;
  IF (SELECT status || ':' || cardinality(file_ids) FROM integrated_cert_requests WHERE id = v_view) <> 'requested:0' THEN
    RAISE EXCEPTION 'FAIL insert forces requested'; END IF;
  BEGIN
    INSERT INTO integrated_cert_requests (office_id, case_key, kind) VALUES ('test-lawyer-ic1', 'test-req-ic', 'view');
    RAISE EXCEPTION 'FAIL duplicate open request';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO integrated_cert_requests (office_id, case_key, kind, precheck)
    VALUES ('test-lawyer-ic1', 'test-req-ic', 'issue', '{"salaryAccount":true,"autoPayments":true,"livingCost":true}');
    RAISE EXCEPTION 'FAIL issue without full precheck';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  INSERT INTO integrated_cert_requests (office_id, case_key, kind, precheck)
  VALUES ('test-lawyer-ic1', 'test-req-ic', 'issue', '{"salaryAccount":true,"autoPayments":true,"livingCost":true,"timing":true}') RETURNING id INTO v_issue;
  INSERT INTO debt_certificates (office_id, case_key, seq, creditor_name, method, source, track_reason, integrated_request_id)
  VALUES ('test-lawyer-ic1', 'test-req-ic', 1, 'TEST은행', 'integrated', 'mydata', 'listed', v_issue) RETURNING id INTO v_row;
  BEGIN
    UPDATE debt_certificates SET track_reason = 'bogus' WHERE id = v_row;
    RAISE EXCEPTION 'FAIL bad track reason';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO debt_certificates (office_id, case_key, creditor_name, integrated_request_id)
    VALUES ('test-lawyer-ic1', 'other-key', 'TEST', v_issue);
    RAISE EXCEPTION 'FAIL request of another case';
  EXCEPTION WHEN invalid_parameter_value OR insufficient_privilege THEN NULL;
  END;
  INSERT INTO t_vars VALUES ('view', v_view::text), ('issue', v_issue::text);
  RAISE NOTICE 'PASS office requests and ledger link';
END $$;
RESET ROLE;

-- 다른 사무소: 못 보고 못 만듦
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000c1c003","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM integrated_cert_requests) THEN RAISE EXCEPTION 'FAIL cross office read'; END IF;
  BEGIN
    INSERT INTO integrated_cert_requests (office_id, case_key, kind) VALUES ('test-lawyer-ic3', 'test-req-ic', 'view');
    RAISE EXCEPTION 'FAIL other office request';
  EXCEPTION WHEN invalid_parameter_value OR insufficient_privilege THEN NULL;
  END;
  RAISE NOTICE 'PASS other office blocked';
END $$;
RESET ROLE;

-- 의뢰인: 표는 못 보고, 함수로 내 요청 보기·올리기
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000c1c002","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE p jsonb; v_issue uuid := (SELECT v::uuid FROM t_vars WHERE k = 'issue'); BEGIN
  IF EXISTS (SELECT 1 FROM integrated_cert_requests) THEN RAISE EXCEPTION 'FAIL client reads table'; END IF;
  p := client_integrated_cert_requests();
  IF jsonb_array_length(p) <> 2 OR p -> 0 ->> 'officeId' <> 'test-lawyer-ic1' THEN RAISE EXCEPTION 'FAIL client list %', p; END IF;
  INSERT INTO case_files (id, office_id, client_key, storage_path, name, category, upload_source, review_status)
  VALUES ('doc-test-ic-1', 'test-lawyer-ic1', 'test-req-ic', 'test-lawyer-ic1/test-req-ic/client/doc-test-ic-1.pdf', 'TEST.pdf', 'debt_cert', 'client', 'submitted');
  BEGIN
    PERFORM client_submit_integrated_cert(v_issue, ARRAY['doc-not-mine']);
    RAISE EXCEPTION 'FAIL foreign file';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM client_submit_integrated_cert(v_issue, ARRAY['doc-test-ic-1']);
  p := client_integrated_cert_requests();
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p) e WHERE e ->> 'id' = v_issue::text AND e ->> 'status' = 'uploaded') THEN
    RAISE EXCEPTION 'FAIL uploaded status %', p; END IF;
  RAISE NOTICE 'PASS client list and upload';
END $$;
RESET ROLE;

SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000c1c004","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE v_view uuid := (SELECT v::uuid FROM t_vars WHERE k = 'view'); BEGIN
  IF client_integrated_cert_requests() <> '[]'::jsonb THEN RAISE EXCEPTION 'FAIL other client list'; END IF;
  BEGIN
    PERFORM client_submit_integrated_cert(v_view, ARRAY['doc-test-ic-1']);
    RAISE EXCEPTION 'FAIL other client submit';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RAISE NOTICE 'PASS other client blocked';
END $$;
RESET ROLE;

-- 사무소: 올린 파일 확인, 취소한 요청은 다시 못 씀, 내보내기에 포함
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000c1c001","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE v_view uuid := (SELECT v::uuid FROM t_vars WHERE k = 'view'); v_issue uuid := (SELECT v::uuid FROM t_vars WHERE k = 'issue'); x jsonb; BEGIN
  IF (SELECT file_ids FROM integrated_cert_requests WHERE id = v_issue) <> ARRAY['doc-test-ic-1'] THEN RAISE EXCEPTION 'FAIL office sees file'; END IF;
  UPDATE integrated_cert_requests SET status = 'checked', issue_no = '20261104-001427', institution_total = 10, institution_selected = 10 WHERE id = v_issue;
  UPDATE integrated_cert_requests SET status = 'cancelled' WHERE id = v_view;
  BEGIN
    UPDATE integrated_cert_requests SET status = 'requested' WHERE id = v_view;
    RAISE EXCEPTION 'FAIL reopen cancelled';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  x := office_data_export('test-lawyer-ic1', false);
  IF (x -> 'counts' ->> 'integrated_cert_requests')::int <> 2 THEN RAISE EXCEPTION 'FAIL export %', x -> 'counts'; END IF;
  RAISE NOTICE 'PASS office check, cancel, export';
END $$;
RESET ROLE;
ROLLBACK;
