// 3단계 부채증명 장부 안의 '통합 부채증명서' — 의뢰인에게 무료 조회·발급 요청, 올린 파일 확인 (IC-2)
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, FileText, Send } from 'lucide-react';
import type { DebtCertificate } from '../../../services/debt/debtLedgerRules';
import { updateDebtCertificate } from '../../../services/debt/debtLedgerService';
import { integratedAttachPatches } from '../../../services/debt/integratedCert';
import {
  PRECHECK_ITEMS, createIntegratedRequest, loadIntegratedRequests, updateIntegratedRequest,
  type IntegratedRequest, type RequestKind,
} from '../../../services/debt/integratedCertService';
import { loadCaseFilesByIds } from '../../../services/corrections/correctionService';
import { getCaseFileUrl } from '../../../services/files/caseFileService';
import { notifyCaseClient } from '../../../services/notifications/caseClientNotice';
import { localYmd } from '../../../utils/localDate';

const btn = 'min-h-[44px] px-3 rounded-xl text-xs font-bold whitespace-nowrap active:scale-[0.98] cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5';
const input = 'w-full min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-sm bg-white';
const KIND_LABEL: Record<RequestKind, string> = { view: '무료 조회', issue: '법원 제출용 발급' };
const STATUS_TEXT: Record<IntegratedRequest['status'], string> = { requested: '의뢰인에게 요청함', uploaded: '의뢰인이 올림', checked: '확인 끝', cancelled: '취소함' };
const NOTICE: Record<RequestKind, { title: string; body: string }> = {
  view: { title: '부채 조회 화면을 올려 주세요', body: '내 사건의 안내대로 마이데이터에서 무료로 조회해 올려 주세요. 결제는 하지 마세요.' },
  issue: { title: '통합 부채증명서를 발급해 주세요', body: '내 사건의 순서대로 발급하고 바로 올려 주세요. 발급하면 카드·계좌가 멈출 수 있어요.' },
};

interface Props {
  officeId: string;
  caseKey: string;
  canEdit: boolean;
  rows: DebtCertificate[];
  onChanged: () => void;
}

export default function IntegratedCertSection({ officeId, caseKey, canEdit, rows, onChanged }: Props) {
  const [requests, setRequests] = useState<IntegratedRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const targets = rows.filter(r => r.method === 'integrated').length;

  const load = useCallback(async () => {
    const r = await loadIntegratedRequests(officeId, caseKey);
    if (r.ok === false) { setError(r.message); setRequests([]); return; }
    setError(null);
    setRequests(r.data);
  }, [officeId, caseKey]);
  // 장부를 새로 읽을 때 요청도 함께 새로 읽는다 (의뢰인이 올린 파일 반영)
  useEffect(() => { void load(); }, [load, rows]);

  const open = (kind: RequestKind) => (requests || []).some(q => q.kind === kind && q.status === 'requested');

  const send = async (kind: RequestKind, precheck: Record<string, boolean> = {}) => {
    setBusy(true);
    const r = await createIntegratedRequest(officeId, caseKey, kind, precheck);
    if (r.ok === false) { setBusy(false); toast.error(r.message); return; }
    const notice = await notifyCaseClient({ caseKey, kind: 'office_document', ...NOTICE[kind] });
    setBusy(false);
    setChecking(false);
    setChecks({});
    if (notice.ok) toast.success(`${KIND_LABEL[kind]}을 요청했어요. 의뢰인 '내 사건'에 안내가 떠요.`);
    else toast.warning(`요청은 저장했지만 알림을 보내지 못했어요: ${notice.message}`);
    void load();
  };

  const patch = async (q: IntegratedRequest, p: Parameters<typeof updateIntegratedRequest>[1], done?: string) => {
    setBusy(true);
    const r = await updateIntegratedRequest(q.id, p);
    setBusy(false);
    if (r.ok === false) { toast.error(r.message); return; }
    if (done) toast.success(done);
    void load();
  };

  const attach = async (q: IntegratedRequest) => {
    const list = integratedAttachPatches(rows, q, localYmd());
    if (list.length === 0) return;
    setBusy(true);
    let failed = 0;
    for (const item of list) {
      const r = await updateDebtCertificate(item.id, item.patch);
      if (r.ok === false) failed += 1;
    }
    setBusy(false);
    if (failed) toast.error(`${failed}곳에 붙이지 못했어요. 다시 눌러 주세요.`);
    else toast.success(`${list.length}곳에 붙였어요. 줄마다 값을 옮겨 적고 '값 확인'을 눌러 주세요. 증명서에 없는 곳은 '대행으로 바꾸기'를 눌러 주세요.`);
    onChanged();
  };

  return (
    <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-sm font-black text-slate-900">통합 부채증명서 <span className="text-slate-500 font-bold">대상 {targets}곳</span></h4>
          <p className="text-xs text-slate-500">무료 조회는 금융기관에 알려지지 않고, 법원 제출용 발급(5,000원, 의뢰인 결제)은 알려져요.</p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || open('view')} onClick={() => void send('view')} className={`${btn} border border-slate-200 text-slate-700`}><Send className="w-3.5 h-3.5" aria-hidden="true" /> 무료 조회 요청</button>
            <button type="button" disabled={busy || open('issue')} onClick={() => setChecking(v => !v)} aria-expanded={checking} className={`${btn} bg-[#1E3A5F] text-white`}><Send className="w-3.5 h-3.5" aria-hidden="true" /> 발급 안내 보내기</button>
          </div>
        )}
      </div>

      {checking && (
        <fieldset className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2">
          <legend className="text-xs font-black text-amber-900 px-1">발급하면 카드·계좌가 멈출 수 있어요. 먼저 확인해 주세요.</legend>
          {PRECHECK_ITEMS.map(([k, label]) => (
            <label key={k} className="flex items-start gap-2 text-xs text-slate-800 min-h-[28px]">
              <input type="checkbox" className="mt-0.5" checked={!!checks[k]} onChange={e => setChecks(c => ({ ...c, [k]: e.target.checked }))} />
              {label}
            </label>
          ))}
          <button type="button" disabled={busy || !PRECHECK_ITEMS.every(([k]) => checks[k])} onClick={() => void send('issue', checks)} className={`${btn} bg-amber-600 text-white`}>확인했고 안내 보내기</button>
        </fieldset>
      )}

      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
      {requests === null && <div className="h-10 rounded-xl bg-slate-100 animate-pulse" aria-busy="true" />}
      {requests && requests.length === 0 && !error && <p className="text-xs text-slate-500">아직 보낸 요청이 없어요.</p>}
      {requests && requests.length > 0 && (
        <ul className="space-y-2">
          {requests.map(q => (
            <RequestItem key={q.id} q={q} canEdit={canEdit} busy={busy} attachCount={q.kind === 'issue' ? integratedAttachPatches(rows, q, localYmd()).length : 0}
              onAttach={() => void attach(q)} onPatch={(p, done) => void patch(q, p, done)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function RequestItem({ q, canEdit, busy, attachCount, onAttach, onPatch }: {
  q: IntegratedRequest; canEdit: boolean; busy: boolean; attachCount: number; onAttach: () => void;
  onPatch: (p: Parameters<typeof updateIntegratedRequest>[1], done?: string) => void;
}) {
  const [files, setFiles] = useState<Array<{ id: string; name: string; storagePath: string }>>([]);
  const [d, setD] = useState(q);
  useEffect(() => { setD(q); }, [q]);
  useEffect(() => {
    let cancelled = false;
    if (q.fileIds.length) void loadCaseFilesByIds(q.fileIds).then(f => { if (!cancelled) setFiles(f); });
    return () => { cancelled = true; };
  }, [q.fileIds]);

  const openFile = async (f: { storagePath: string }) => {
    const url = await getCaseFileUrl({ storagePath: f.storagePath });
    if (url) window.open(url, '_blank', 'noopener'); else toast.error('파일을 열지 못했어요.');
  };
  const partial = d.institutionTotal !== undefined && d.institutionSelected !== undefined && d.institutionSelected < d.institutionTotal;
  const num = (v: string) => (v.trim() === '' ? undefined : Math.max(0, Math.round(Number(v.replace(/[^0-9]/g, '')) || 0)));

  return (
    <li className="rounded-xl border border-slate-200 p-3 space-y-2">
      <p className="text-xs font-bold text-slate-900">
        {KIND_LABEL[q.kind]} · {q.requestedOn} · <span className={q.status === 'uploaded' ? 'text-emerald-700' : 'text-slate-600'}>{STATUS_TEXT[q.status]}</span>
      </p>
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map(f => <button key={f.id} type="button" onClick={() => void openFile(f)} className={`${btn} border border-blue-200 text-blue-800`}><FileText className="w-3.5 h-3.5" aria-hidden="true" />{f.name}</button>)}
        </div>
      )}
      {q.kind === 'view' && q.status === 'uploaded' && <p className="text-xs text-slate-600">조회 화면을 보고 장부에 없는 채권자를 '채권자 추가'로 넣어 주세요. 이 파일은 법원에 낼 수 없어요.</p>}
      {q.kind === 'issue' && q.status !== 'requested' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <label className="text-xs font-bold text-slate-600 space-y-0.5">발급번호<input className={input} disabled={!canEdit} value={d.issueNo || ''} maxLength={20} placeholder="20261104-001427" onChange={e => setD(x => ({ ...x, issueNo: e.target.value.trim() || undefined }))} /></label>
          <label className="text-xs font-bold text-slate-600 space-y-0.5">발급일<input type="date" className={input} disabled={!canEdit} value={d.issuedOn || ''} onChange={e => setD(x => ({ ...x, issuedOn: e.target.value || undefined }))} /></label>
          <label className="text-xs font-bold text-slate-600 space-y-0.5">전체 채권기관 수<input className={input} inputMode="numeric" disabled={!canEdit} value={d.institutionTotal ?? ''} onChange={e => setD(x => ({ ...x, institutionTotal: num(e.target.value) }))} /></label>
          <label className="text-xs font-bold text-slate-600 space-y-0.5">선택 채권기관 수<input className={input} inputMode="numeric" disabled={!canEdit} value={d.institutionSelected ?? ''} onChange={e => setD(x => ({ ...x, institutionSelected: num(e.target.value) }))} /></label>
        </div>
      )}
      {partial && (
        <p role="alert" className="text-xs font-bold text-rose-700 flex items-start gap-1">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />일부 기관만 골라 발급했어요. 채권을 뺀 것으로 볼 수 있어 전체 선택으로 다시 발급받아 주세요.
        </p>
      )}
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          {attachCount > 0 && <button type="button" disabled={busy} onClick={onAttach} className={`${btn} bg-emerald-600 text-white`}>받은 증명서를 통합 줄 {attachCount}곳에 붙이기</button>}
          {q.kind === 'issue' && q.status !== 'requested' && <button type="button" disabled={busy} onClick={() => onPatch({ issueNo: d.issueNo, issuedOn: d.issuedOn, institutionTotal: d.institutionTotal, institutionSelected: d.institutionSelected }, '저장했어요.')} className={`${btn} border border-slate-200 text-slate-700`}>발급 정보 저장</button>}
          {q.status === 'uploaded' && <button type="button" disabled={busy} onClick={() => onPatch({ status: 'checked' }, '확인 끝으로 표시했어요.')} className={`${btn} border border-slate-200 text-slate-700`}>확인 끝</button>}
          {q.status === 'requested' && <button type="button" disabled={busy} onClick={() => onPatch({ status: 'cancelled' }, '요청을 취소했어요.')} className={`${btn} border border-rose-200 text-rose-700`}>요청 취소</button>}
        </div>
      )}
    </li>
  );
}
