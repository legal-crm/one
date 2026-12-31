import { supabase, isSupabaseConfigured } from '../../supabaseClient';
import type { InstitutionOverride } from './integratedCert';

// ============================================================
// 통합 부채증명서 요청·올리기 (20261231000100)
// 사무소: 무료 조회·발급 안내 요청, 받은 파일 확인. 의뢰인: 내 요청 보기·파일 올리기.
// ============================================================

export type RequestKind = 'view' | 'issue';
export type RequestStatus = 'requested' | 'uploaded' | 'checked' | 'cancelled';

export interface IntegratedRequest {
  id: string;
  kind: RequestKind;
  status: RequestStatus;
  requestedOn: string;
  fileIds: string[];
  uploadedAt?: string;
  issueNo?: string;
  issuedOn?: string;
  institutionTotal?: number;
  institutionSelected?: number;
}

/** 발급 안내를 보내기 전에 모두 해야 하는 확인 (DB 가드와 같은 열쇠) */
export const PRECHECK_ITEMS: Array<[key: string, label: string]> = [
  ['salaryAccount', '급여 계좌가 채권 은행에 있으면 옮기도록 안내했어요'],
  ['autoPayments', '자동이체·카드 결제를 옮기도록 안내했어요'],
  ['livingCost', '카드가 멈춰도 쓸 생활비를 확인했어요'],
  ['timing', '신청·금지명령을 접수할 시점을 정했어요'],
];

type R<T> = { ok: true; data: T } | { ok: false; message: string };

function msg(error: any, fallback: string): string {
  const m = String(error?.message || '');
  if (m.includes('precheck required')) return '발급 전 확인 4가지를 모두 해 주세요.';
  if (m.includes('another office')) return '의뢰인이 서류를 보낼 사무소가 우리 사무소로 정해져 있지 않아요. 상담 수락·수임 뒤에 요청해 주세요.';
  if (m.includes('duplicate key')) return '같은 요청이 이미 있어요.';
  if (m.includes('row-level security') || m.includes('not allowed')) return '이 사건의 부채증명을 다룰 권한이 없어요.';
  if (m.includes('request closed') || m.includes('cancelled request')) return '끝났거나 취소한 요청이에요.';
  return fallback;
}

const mapRequest = (r: any): IntegratedRequest => ({
  id: r.id, kind: r.kind, status: r.status, requestedOn: r.requested_on, fileIds: r.file_ids || [], uploadedAt: r.uploaded_at || undefined,
  issueNo: r.issue_no || undefined, issuedOn: r.issued_on || undefined,
  institutionTotal: r.institution_total ?? undefined, institutionSelected: r.institution_selected ?? undefined,
});

export async function loadIntegratedRequests(officeId: string, caseKey: string): Promise<R<IntegratedRequest[]>> {
  if (!isSupabaseConfigured) return { ok: false, message: '서버가 설정되지 않았어요.' };
  const { data, error } = await supabase.from('integrated_cert_requests').select('*')
    .eq('office_id', officeId).eq('case_key', caseKey).neq('status', 'cancelled').order('created_at', { ascending: false });
  if (error) return { ok: false, message: msg(error, '통합 부채증명서 요청을 불러오지 못했어요.') };
  return { ok: true, data: (data || []).map(mapRequest) };
}

export async function createIntegratedRequest(officeId: string, caseKey: string, kind: RequestKind, precheck: Record<string, boolean> = {}): Promise<R<IntegratedRequest>> {
  const { data, error } = await supabase.from('integrated_cert_requests').insert({ office_id: officeId, case_key: caseKey, kind, precheck }).select('*').single();
  if (error) return { ok: false, message: msg(error, '요청을 만들지 못했어요.') };
  return { ok: true, data: mapRequest(data) };
}

export async function updateIntegratedRequest(
  id: string, patch: Partial<Pick<IntegratedRequest, 'status' | 'issueNo' | 'issuedOn' | 'institutionTotal' | 'institutionSelected'>>,
): Promise<R<IntegratedRequest>> {
  const row: Record<string, unknown> = {};
  if ('status' in patch) row.status = patch.status;
  if ('issueNo' in patch) row.issue_no = patch.issueNo || null;
  if ('issuedOn' in patch) row.issued_on = patch.issuedOn || null;
  if ('institutionTotal' in patch) row.institution_total = patch.institutionTotal ?? null;
  if ('institutionSelected' in patch) row.institution_selected = patch.institutionSelected ?? null;
  const { data, error } = await supabase.from('integrated_cert_requests').update(row).eq('id', id).select('*').single();
  if (error) return { ok: false, message: /issue_no/.test(error.message) ? '발급번호는 20261104-001427처럼 적어 주세요.' : msg(error, '저장하지 못했어요.') };
  return { ok: true, data: mapRequest(data) };
}

// ── 의뢰인 ──
export interface ClientIntegratedRequest {
  id: string; caseKey: string; kind: RequestKind; status: RequestStatus; requestedOn: string; officeId: string; officeName: string; uploadedAt?: string;
}

export async function loadClientIntegratedRequests(): Promise<R<ClientIntegratedRequest[]>> {
  if (!isSupabaseConfigured) return { ok: true, data: [] };
  const { data, error } = await supabase.rpc('client_integrated_cert_requests');
  if (error) return { ok: false, message: '통합 부채증명서 요청을 불러오지 못했어요.' };
  return { ok: true, data: Array.isArray(data) ? (data as ClientIntegratedRequest[]) : [] };
}

export async function submitClientIntegratedCert(requestId: string, fileIds: string[]): Promise<R<true>> {
  const { error } = await supabase.rpc('client_submit_integrated_cert', { p_request_id: requestId, p_file_ids: fileIds });
  if (error) return { ok: false, message: msg(error, '올린 파일을 사무소에 연결하지 못했어요.') };
  return { ok: true, data: true };
}

// ── 참여 기관 보정값 (통합어드민) ──
export const INTEGRATED_CONFIG_ID = 'integrated_cert';
const names = (v: unknown) => (Array.isArray(v) ? v.map(x => String(x).trim()).filter(Boolean).slice(0, 200) : []);

export async function loadIntegratedOverride(): Promise<InstitutionOverride> {
  if (!isSupabaseConfigured) return {};
  const { data } = await supabase.from('platform_config').select('data').eq('id', INTEGRATED_CONFIG_ID).maybeSingle();
  const d = (data as any)?.data || {};
  return { started: names(d.started), added: names(d.added) };
}

export async function saveIntegratedOverride(o: InstitutionOverride): Promise<boolean> {
  const { error } = await supabase.from('platform_config')
    .upsert({ id: INTEGRATED_CONFIG_ID, data: { started: names(o.started), added: names(o.added) } }, { onConflict: 'id' });
  return !error;
}
