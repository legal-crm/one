-- ════════════════════════════════════════════════════════════════════════════
-- CL-9 고객 종합 브리핑 (여러 통화 대화록 요약 → 변호사용 정리, 근거 통화 표시)
--  * case_briefings: 사건(작업 공간 키) 또는 영업 리드마다 버전으로 추가만. 고칠 수 있는 것은 '확인함' 한 번뿐
--  * 재료는 이미 가린 대화록 요약·사실 칸뿐 (녹음 원본·전화번호·이름은 보내지 않음)
--  * 읽기 = 녹음 대화록을 볼 수 있는 사람 (comm_can 'comm.recording'), 만들기 = 서버(service_role)만
--  * 근거 대화록이 하나라도 지워지면(녹음 휴지통·파기) 그 브리핑도 지운다 (원본보다 오래 남지 않게)
--  * 판단 문구(변제금·감면율·가능성)는 서버 프롬프트에서 막고, 금지 표현은 서버가 한 번 더 걸러 낸다
-- ════════════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS public.case_briefings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id text NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  workspace_key text CHECK (workspace_key IS NULL OR char_length(workspace_key) <= 120),
  sales_lead_id text CHECK (sales_lead_id IS NULL OR char_length(sales_lead_id) <= 120),
  version integer NOT NULL CHECK (version >= 1),
  sections jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(sections) = 'object' AND pg_column_size(sections) <= 40000),
  source_transcript_ids uuid[] NOT NULL DEFAULT '{}',
  model text CHECK (model IS NULL OR char_length(model) <= 60),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_by uuid,
  confirmed_at timestamptz,
  CHECK ((workspace_key IS NULL) <> (sales_lead_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS case_briefings_key_version_uq ON public.case_briefings (office_id, coalesce(workspace_key, ''), coalesce(sales_lead_id, ''), version);
CREATE INDEX IF NOT EXISTS case_briefings_sources_idx ON public.case_briefings USING gin (source_transcript_ids);
CREATE INDEX IF NOT EXISTS case_briefings_office_idx ON public.case_briefings (office_id, created_at DESC);
ALTER TABLE public.case_briefings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.case_briefings FROM anon, authenticated;
GRANT SELECT ON public.case_briefings TO authenticated;
DROP POLICY IF EXISTS case_briefings_read ON public.case_briefings;
CREATE POLICY case_briefings_read ON public.case_briefings FOR SELECT TO authenticated
  USING (public.comm_can(office_id, 'comm.recording', workspace_key, sales_lead_id, NULL));

-- 확인함 한 번만 (그 밖의 칸은 바꿀 수 없음)
CREATE OR REPLACE FUNCTION public.case_briefings_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id <> OLD.id OR NEW.office_id <> OLD.office_id OR NEW.workspace_key IS DISTINCT FROM OLD.workspace_key
     OR NEW.sales_lead_id IS DISTINCT FROM OLD.sales_lead_id OR NEW.version <> OLD.version OR NEW.sections <> OLD.sections
     OR NEW.source_transcript_ids <> OLD.source_transcript_ids OR NEW.model IS DISTINCT FROM OLD.model
     OR NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'case_briefings is append-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.confirmed_at IS NOT NULL AND (NEW.confirmed_at IS DISTINCT FROM OLD.confirmed_at OR NEW.confirmed_by IS DISTINCT FROM OLD.confirmed_by) THEN
    RAISE EXCEPTION 'already confirmed' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS case_briefings_guard ON public.case_briefings;
CREATE TRIGGER case_briefings_guard BEFORE UPDATE ON public.case_briefings
  FOR EACH ROW EXECUTE FUNCTION public.case_briefings_guard();

-- 근거 대화록이 지워지면 그 대화록을 쓴 브리핑도 지운다
CREATE OR REPLACE FUNCTION public.trg_call_transcript_drop_briefings()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM case_briefings WHERE OLD.id = ANY (source_transcript_ids);
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS trg_call_transcript_drop_briefings ON public.call_transcripts;
CREATE TRIGGER trg_call_transcript_drop_briefings AFTER DELETE ON public.call_transcripts
  FOR EACH ROW EXECUTE FUNCTION public.trg_call_transcript_drop_briefings();

-- 확인함 (브리핑을 볼 수 있는 사람)
CREATE OR REPLACE FUNCTION public.confirm_case_briefing(p_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  b case_briefings%ROWTYPE;
BEGIN
  SELECT * INTO b FROM case_briefings WHERE id = p_id;
  IF b.id IS NULL OR NOT public.comm_can(b.office_id, 'comm.recording', b.workspace_key, b.sales_lead_id, NULL) THEN
    RAISE EXCEPTION 'not found' USING ERRCODE = 'no_data_found';
  END IF;
  IF b.confirmed_at IS NOT NULL THEN
    RETURN jsonb_build_object('confirmed_at', b.confirmed_at, 'confirmed_by', b.confirmed_by);
  END IF;
  UPDATE case_briefings SET confirmed_at = now(), confirmed_by = auth.uid() WHERE id = p_id;
  PERFORM public.office_log(b.office_id, 'comm.briefing_confirm', 'case_briefing', p_id::text, jsonb_build_object('version', b.version));
  RETURN jsonb_build_object('confirmed_at', now(), 'confirmed_by', auth.uid());
END;
$$;
REVOKE ALL ON FUNCTION public.confirm_case_briefing(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_case_briefing(uuid) TO authenticated;

-- 서버 함수 전용: 요청한 사람이 이 사건·리드의 대화록을 볼 수 있는지 확인하고, 볼 수 있는 최신 대화록 요약을 돌려준다
CREATE OR REPLACE FUNCTION public.case_briefing_prepare(p_office text, p_key text, p_lead text, p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m office_members%ROWTYPE;
  v_scope text;
  v_case uuid;
  v_ok boolean := false;
  v_next int;
  v_items jsonb;
BEGIN
  IF (p_key IS NULL) = (p_lead IS NULL) THEN RETURN jsonb_build_object('ok', false, 'error', 'bad_target'); END IF;
  IF EXISTS (SELECT 1 FROM account_status a WHERE a.user_id = p_actor AND a.status = 'suspended' AND (a.until IS NULL OR a.until > now())) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'forbidden');
  END IF;
  SELECT om.* INTO m FROM office_members om JOIN offices o ON o.id = om.office_id AND o.status = 'active'
   WHERE om.office_id = p_office AND om.user_id = p_actor AND om.status = 'active' LIMIT 1;
  IF m.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'forbidden'); END IF;
  IF p_key IS NOT NULL AND NOT public.comm_key_in_office(p_office, p_key) THEN RETURN jsonb_build_object('ok', false, 'error', 'not_found'); END IF;
  IF p_lead IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sales_leads l WHERE l.id = p_lead AND l.office_id = p_office) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;
  v_scope := public.member_permission_scope(m, 'comm.recording');
  IF v_scope = 'all' THEN
    v_ok := true;
  ELSIF v_scope = 'assigned' THEN
    IF p_key IS NOT NULL THEN
      v_case := public.crm_client_case_id(p_office, p_key);
      IF v_case IS NOT NULL AND EXISTS (SELECT 1 FROM cases c WHERE c.id = v_case AND (c.lawyer_member_id = m.id OR c.staff_member_id = m.id)) THEN v_ok := true; END IF;
    ELSIF EXISTS (SELECT 1 FROM sales_leads l WHERE l.id = p_lead AND l.office_id = p_office AND (l.assignee_user_id = p_actor OR l.created_by = p_actor)) THEN
      v_ok := true;
    END IF;
  END IF;
  IF NOT v_ok THEN RETURN jsonb_build_object('ok', false, 'error', 'forbidden'); END IF;
  IF (SELECT count(*) FROM case_briefings b WHERE b.office_id = p_office AND b.created_at > now() - interval '1 day') >= 50 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'daily_limit');
  END IF;
  -- 녹음마다 최신 대화록 1건, 최근 녹음 20개 (이름·번호 없는 가린 요약과 사실 칸만)
  WITH latest AS (
    SELECT DISTINCT ON (t.recording_id) t.id, t.recording_id, coalesce(r.recorded_at, r.created_at) AS at,
           left(coalesce(t.summary, ''), 1500) AS summary, t.facts - 'lead_check' AS facts
      FROM call_transcripts t JOIN call_recordings r ON r.id = t.recording_id
     WHERE r.office_id = p_office AND r.deleted_at IS NULL
       AND ((p_key IS NOT NULL AND r.workspace_key = p_key) OR (p_lead IS NOT NULL AND r.sales_lead_id = p_lead))
     ORDER BY t.recording_id, t.version DESC
  ), pick AS (SELECT * FROM latest ORDER BY at DESC LIMIT 20)
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'rid', recording_id, 'at', at, 'summary', summary, 'facts', facts) ORDER BY at), '[]'::jsonb)
    INTO v_items FROM pick;
  IF jsonb_array_length(v_items) = 0 THEN RETURN jsonb_build_object('ok', false, 'error', 'no_transcripts'); END IF;
  SELECT coalesce(max(version), 0) + 1 INTO v_next FROM case_briefings
   WHERE office_id = p_office AND workspace_key IS NOT DISTINCT FROM p_key AND sales_lead_id IS NOT DISTINCT FROM p_lead;
  INSERT INTO evidence_access_logs (office_id, user_id, member_id, target_type, target_id, action, ip_address)
  SELECT p_office, p_actor, m.id, 'recording', e->>'rid', 'view_transcript', NULL FROM jsonb_array_elements(v_items) e;
  RETURN jsonb_build_object('ok', true, 'items', v_items, 'next_version', v_next);
END;
$$;
REVOKE ALL ON FUNCTION public.case_briefing_prepare(text, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.case_briefing_prepare(text, text, text, uuid) TO service_role;
