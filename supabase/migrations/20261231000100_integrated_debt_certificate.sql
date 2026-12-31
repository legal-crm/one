-- ============================================================
-- 통합 부채증명서 (IC-1·IC-2, docs/launch_plan/32)
--  * 부채증명 장부: 발급 방법 '통합', 출처 '마이데이터', 판정 이유, 받은 요청 연결
--  * integrated_cert_requests: 사무소가 의뢰인에게 보낸 요청(무료 조회 'view' · 법원 제출용 발급 'issue')과 올린 파일
--    발급 요청은 발급 전 확인 4가지를 모두 해야 만들 수 있다(발급하면 카드·계좌가 멈출 수 있다).
--    의뢰인이 파일을 올리는 사무소(client_request_office)가 아닌 사무소는 요청을 만들 수 없다.
--  * 의뢰인: 내 요청 보기·올리기 함수만. 알림은 case_files 올리기 알림(client_document)을 그대로 쓴다.
--  * 사건 파기·사무소 데이터 내보내기에 포함
-- ============================================================

CREATE TABLE IF NOT EXISTS public.integrated_cert_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id text NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  case_key text NOT NULL CHECK (char_length(case_key) BETWEEN 1 AND 120),
  kind text NOT NULL CHECK (kind IN ('view', 'issue')),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'uploaded', 'checked', 'cancelled')),
  requested_on date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Seoul')::date),
  precheck jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(precheck) = 'object' AND pg_column_size(precheck) <= 2000),
  file_ids text[] NOT NULL DEFAULT '{}' CHECK (cardinality(file_ids) <= 10),
  uploaded_at timestamptz,
  issue_no text CHECK (issue_no IS NULL OR issue_no ~ '^\d{8}-\d{3,10}$'),
  issued_on date,
  institution_total integer CHECK (institution_total IS NULL OR institution_total BETWEEN 0 AND 500),
  institution_selected integer CHECK (institution_selected IS NULL OR institution_selected BETWEEN 0 AND 500),
  note text CHECK (note IS NULL OR char_length(note) <= 1000),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS integrated_cert_requests_case_idx ON public.integrated_cert_requests (office_id, case_key, created_at DESC);
CREATE INDEX IF NOT EXISTS integrated_cert_requests_key_idx ON public.integrated_cert_requests (case_key);
CREATE UNIQUE INDEX IF NOT EXISTS integrated_cert_requests_open_idx ON public.integrated_cert_requests (office_id, case_key, kind) WHERE status = 'requested';

ALTER TABLE public.integrated_cert_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.integrated_cert_requests FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.integrated_cert_requests TO authenticated;

DROP POLICY IF EXISTS integrated_cert_requests_read ON public.integrated_cert_requests;
CREATE POLICY integrated_cert_requests_read ON public.integrated_cert_requests FOR SELECT TO authenticated
  USING (public.correction_can(office_id, case_key, 'case.view'));
DROP POLICY IF EXISTS integrated_cert_requests_insert ON public.integrated_cert_requests;
CREATE POLICY integrated_cert_requests_insert ON public.integrated_cert_requests FOR INSERT TO authenticated
  WITH CHECK (public.correction_can(office_id, case_key, 'documents.manage'));
DROP POLICY IF EXISTS integrated_cert_requests_update ON public.integrated_cert_requests;
CREATE POLICY integrated_cert_requests_update ON public.integrated_cert_requests FOR UPDATE TO authenticated
  USING (public.correction_can(office_id, case_key, 'documents.manage'))
  WITH CHECK (public.correction_can(office_id, case_key, 'documents.manage'));
DROP POLICY IF EXISTS account_active_only ON public.integrated_cert_requests;
CREATE POLICY account_active_only ON public.integrated_cert_requests AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.is_account_active()) OR (SELECT public.is_platform_admin()))
  WITH CHECK ((SELECT public.is_account_active()) OR (SELECT public.is_platform_admin()));

-- 의뢰인이 파일을 올리게 되는 사무소 (client_request_office와 같은 고르기, 본인 확인 없음 — 내부용)
CREATE OR REPLACE FUNCTION public.case_key_upload_office(p_key text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_req public.consult_requests%ROWTYPE;
  v_lawyer text;
  v_office text;
BEGIN
  IF p_key ~ '^case-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    SELECT c.office_id INTO v_office FROM public.cases c WHERE c.id = substr(p_key, 6)::uuid AND c.deleted_at IS NULL;
    RETURN v_office;
  END IF;
  SELECT * INTO v_req FROM public.consult_requests WHERE id = p_key;
  IF NOT FOUND THEN RETURN NULL; END IF;
  v_lawyer := coalesce(
    CASE WHEN jsonb_typeof(to_jsonb(v_req.accepted_lawyer_ids)) = 'array' THEN to_jsonb(v_req.accepted_lawyer_ids) ->> 0 END,
    v_req.selected_lawyer_id,
    CASE WHEN jsonb_typeof(to_jsonb(v_req.selected_lawyer_ids)) = 'array' THEN to_jsonb(v_req.selected_lawyer_ids) ->> 0 END
  );
  IF v_lawyer IS NULL THEN RETURN NULL; END IF;
  SELECT m.office_id INTO v_office FROM public.office_members m
  WHERE m.lawyer_id = v_lawyer AND m.status = 'active'
  ORDER BY (m.role = 'owner') DESC LIMIT 1;
  RETURN v_office;
END;
$$;
REVOKE ALL ON FUNCTION public.case_key_upload_office(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.integrated_cert_requests_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_office text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'requested';
    NEW.file_ids := '{}';
    NEW.uploaded_at := NULL;
    NEW.created_by := auth.uid();
    NEW.created_at := now();
    NEW.requested_on := (now() AT TIME ZONE 'Asia/Seoul')::date;
    IF NEW.kind = 'issue' AND NOT (
      coalesce(NEW.precheck ->> 'salaryAccount', '') = 'true' AND coalesce(NEW.precheck ->> 'autoPayments', '') = 'true'
      AND coalesce(NEW.precheck ->> 'livingCost', '') = 'true' AND coalesce(NEW.precheck ->> 'timing', '') = 'true') THEN
      RAISE EXCEPTION 'precheck required' USING ERRCODE = '22023';
    END IF;
    v_office := public.case_key_upload_office(NEW.case_key);
    IF v_office IS NOT NULL AND v_office <> NEW.office_id THEN
      RAISE EXCEPTION 'client files go to another office' USING ERRCODE = '22023';
    END IF;
  ELSE
    NEW.id := OLD.id; NEW.office_id := OLD.office_id; NEW.case_key := OLD.case_key; NEW.kind := OLD.kind;
    NEW.created_by := OLD.created_by; NEW.created_at := OLD.created_at; NEW.requested_on := OLD.requested_on; NEW.precheck := OLD.precheck;
    IF OLD.status = 'cancelled' THEN RAISE EXCEPTION 'cancelled request' USING ERRCODE = '22023'; END IF;
    IF NEW.status = 'requested' AND OLD.status <> 'requested' THEN RAISE EXCEPTION 'cannot reopen request' USING ERRCODE = '22023'; END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS integrated_cert_requests_guard ON public.integrated_cert_requests;
CREATE TRIGGER integrated_cert_requests_guard BEFORE INSERT OR UPDATE ON public.integrated_cert_requests
  FOR EACH ROW EXECUTE FUNCTION public.integrated_cert_requests_guard();

-- ── 부채증명 장부 ──
ALTER TABLE public.debt_certificates DROP CONSTRAINT IF EXISTS debt_certificates_method_check;
ALTER TABLE public.debt_certificates ADD CONSTRAINT debt_certificates_method_check
  CHECK (method IN ('agency', 'office', 'client', 'other', 'integrated'));
ALTER TABLE public.debt_certificates DROP CONSTRAINT IF EXISTS debt_certificates_source_check;
ALTER TABLE public.debt_certificates ADD CONSTRAINT debt_certificates_source_check
  CHECK (source IN ('client', 'credit_report', 'agency', 'bank', 'office', 'mydata'));
ALTER TABLE public.debt_certificates ADD COLUMN IF NOT EXISTS track_reason text;
ALTER TABLE public.debt_certificates DROP CONSTRAINT IF EXISTS debt_certificates_track_reason_check;
ALTER TABLE public.debt_certificates ADD CONSTRAINT debt_certificates_track_reason_check
  CHECK (track_reason IS NULL OR track_reason IN ('listed', 'scheduled', 'not_listed', 'excluded_claim', 'public_charge', 'missing_in_integrated', 'manual'));
ALTER TABLE public.debt_certificates ADD COLUMN IF NOT EXISTS integrated_request_id uuid REFERENCES public.integrated_cert_requests(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.debt_certificates_integrated_check()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.integrated_request_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.integrated_cert_requests q
    WHERE q.id = NEW.integrated_request_id AND q.office_id = NEW.office_id AND q.case_key = NEW.case_key) THEN
    RAISE EXCEPTION 'integrated request of another case' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS debt_certificates_integrated_check ON public.debt_certificates;
CREATE TRIGGER debt_certificates_integrated_check BEFORE INSERT OR UPDATE OF integrated_request_id ON public.debt_certificates
  FOR EACH ROW EXECUTE FUNCTION public.debt_certificates_integrated_check();

-- ── 의뢰인 ──
CREATE OR REPLACE FUNCTION public.client_integrated_cert_requests()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'caseKey', r.case_key, 'kind', r.kind, 'status', r.status, 'requestedOn', r.requested_on,
      'officeId', r.office_id, 'officeName', o.name, 'uploadedAt', r.uploaded_at
    ) ORDER BY r.created_at DESC), '[]'::jsonb)
  FROM integrated_cert_requests r
  JOIN offices o ON o.id = r.office_id
  WHERE auth.uid() IS NOT NULL
    AND r.status IN ('requested', 'uploaded')
    AND r.case_key IN (
      SELECT q.id FROM consult_requests q WHERE q.client_id = auth.uid()::text
      UNION
      SELECT 'case-' || c.id::text FROM cases c JOIN office_clients oc ON oc.id = c.office_client_id
       WHERE oc.client_user_id = auth.uid() AND c.deleted_at IS NULL)
    AND public.client_request_office(r.case_key) = r.office_id;
$$;
REVOKE ALL ON FUNCTION public.client_integrated_cert_requests() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.client_integrated_cert_requests() TO authenticated;

CREATE OR REPLACE FUNCTION public.client_submit_integrated_cert(p_request_id uuid, p_file_ids text[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r public.integrated_cert_requests;
BEGIN
  SELECT * INTO r FROM public.integrated_cert_requests WHERE id = p_request_id FOR UPDATE;
  IF r.id IS NULL OR NOT public.client_owns_case_key(r.case_key) OR NOT public.is_account_active() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF r.status NOT IN ('requested', 'uploaded') THEN RAISE EXCEPTION 'request closed' USING ERRCODE = '22023'; END IF;
  IF coalesce(cardinality(p_file_ids), 0) = 0 THEN RAISE EXCEPTION 'no files' USING ERRCODE = '22023'; END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(p_file_ids) x WHERE NOT EXISTS (
      SELECT 1 FROM public.case_files f WHERE f.id = x AND f.office_id = r.office_id AND f.client_key = r.case_key
        AND f.upload_source = 'client' AND f.uploaded_by = auth.uid() AND f.deleted_at IS NULL)) THEN
    RAISE EXCEPTION 'file not yours' USING ERRCODE = '42501';
  END IF;
  UPDATE public.integrated_cert_requests
     SET status = 'uploaded', uploaded_at = now(), file_ids = ARRAY(SELECT DISTINCT y FROM unnest(r.file_ids || p_file_ids) y)
   WHERE id = r.id;
END;
$$;
REVOKE ALL ON FUNCTION public.client_submit_integrated_cert(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.client_submit_integrated_cert(uuid, text[]) TO authenticated;

-- 사건 파기 때 함께 지운다
CREATE OR REPLACE FUNCTION public.integrated_cert_requests_purge_with_case()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.purged_at IS NOT NULL AND OLD.purged_at IS NULL THEN
    DELETE FROM public.integrated_cert_requests q
     WHERE q.office_id = NEW.office_id
       AND (q.case_key = 'case-' || NEW.id::text OR (NEW.consult_request_id IS NOT NULL AND q.case_key = NEW.consult_request_id));
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS integrated_cert_requests_purge_with_case ON public.cases;
CREATE TRIGGER integrated_cert_requests_purge_with_case AFTER UPDATE OF purged_at ON public.cases
  FOR EACH ROW EXECUTE FUNCTION public.integrated_cert_requests_purge_with_case();

-- 사무소 데이터 내보내기에 추가
DO $mig$
DECLARE
  v_def text := pg_get_functiondef('public.office_data_export(text, boolean)'::regprocedure);
  v_new text := replace(v_def, '''debt_certificates'', ''debt_agency_orders'',', '''debt_certificates'', ''debt_agency_orders'', ''integrated_cert_requests'',');
BEGIN
  IF v_new = v_def THEN
    IF position('integrated_cert_requests' IN v_def) = 0 THEN RAISE EXCEPTION 'office_data_export table list not found'; END IF;
  ELSE
    EXECUTE v_new;
  END IF;
END;
$mig$;
