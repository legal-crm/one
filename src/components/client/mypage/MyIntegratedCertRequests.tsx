// 의뢰인 '내 사건' — 사무소가 보낸 통합 부채증명서 요청 (무료 조회 · 법원 제출용 발급) 안내와 올리기 (IC-2)
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, ExternalLink, FileText, Upload } from 'lucide-react';
import { loadClientIntegratedRequests, submitClientIntegratedCert, type ClientIntegratedRequest } from '../../../services/debt/integratedCertService';
import { uploadCaseFile } from '../../../services/files/caseFileService';
import type { DocumentFile } from '../../../types';

const PORTAL_URL = 'https://www.mydatacenter.or.kr:3441';
const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif';

const STEPS: Record<ClientIntegratedRequest['kind'], string[]> = {
  view: [
    '신용정보원 마이데이터 종합포털에 가입하고 로그인해 주세요.',
    "'통합 부채증명서'에서 동의하고 인증서(네이버·토스·KB국민·신한)로 서명해 주세요.",
    '부채정보를 조회해 주세요(최대 10분). 결제는 하지 마세요.',
    '조회 화면을 인쇄에서 PDF로 저장하거나 화면을 찍어 올려 주세요.',
  ],
  issue: [
    '신용정보원 마이데이터 종합포털에 로그인해 동의·서명 후 조회해 주세요.',
    "'미응답 및 오류기관'이 0인지 확인해 주세요. 아니면 다시 조회해 주세요.",
    '채권기관을 전부 선택해 주세요. 일부만 고르면 채권을 뺀 것으로 볼 수 있어요.',
    '조회한 뒤 30분 안에 5,000원을 결제해 주세요(환불되지 않아요).',
    'PDF로 내려받아 바로 여기에 올려 주세요. 조회한 지 24시간이 지나면 다시 받을 수 없어요.',
  ],
};

export default function MyIntegratedCertRequests() {
  const [requests, setRequests] = useState<ClientIntegratedRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await loadClientIntegratedRequests();
    if (r.ok === false) { setError(r.message); setRequests([]); return; }
    setError(null);
    setRequests(r.data);
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (error) return <p role="alert" className="text-xs text-rose-700">{error}</p>;
  if (!requests || requests.length === 0) return null;
  return (
    <section className="space-y-3" aria-label="통합 부채증명서 요청">
      {requests.map(r => <RequestCard key={r.id} request={r} onDone={() => void load()} />)}
    </section>
  );
}

function RequestCard({ request, onDone }: { request: ClientIntegratedRequest; onDone: () => void }) {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const issue = request.kind === 'issue';

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []).slice(0, 10);
    e.target.value = '';
    if (list.length === 0) return;
    setUploading(true);
    const ids: string[] = [];
    for (const f of list) {
      if (f.size > 20 * 1024 * 1024) { toast.error(`${f.name}: 20MB를 넘어요.`); continue; }
      const dataUrl = await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => rej(fr.error); fr.readAsDataURL(f); });
      const up = await uploadCaseFile({
        source: 'client', clientKey: request.caseKey, officeId: request.officeId,
        file: {
          id: '', name: f.name, category: 'debt_cert', uploadedAt: new Date().toISOString(), uploadedBy: '의뢰인', mimeType: f.type, dataUrl,
          uploadSource: 'client', reviewStatus: 'submitted', linkedDocId: 'integrated_debt_cert',
        } as DocumentFile,
      });
      if (up.ok && up.file) ids.push(up.file.id); else toast.error(`${f.name}: ${up.message}`);
    }
    if (ids.length > 0) {
      const s = await submitClientIntegratedCert(request.id, ids);
      if (s.ok === false) toast.error(s.message); else toast.success('담당 사무소에 보냈어요.');
    }
    setUploading(false);
    onDone();
  };

  return (
    <div className={`rounded-2xl border p-4 space-y-3 ${issue ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'}`}>
      <p className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
        <FileText className="w-4 h-4 text-slate-600" aria-hidden="true" />
        {issue ? '통합 부채증명서를 발급해 주세요' : '빚 내역을 무료로 조회해 올려 주세요'}
      </p>
      <p className="text-xs text-slate-600">{request.officeName}에서 요청했어요.</p>
      {issue ? (
        <p className="text-xs font-bold text-amber-900 flex items-start gap-1">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />발급하면 금융기관이 알게 돼요. 카드·계좌 이용이 멈출 수 있어요. 급여 계좌는 사무소 안내를 먼저 따라 주세요.
        </p>
      ) : (
        <p className="text-xs text-slate-700">조회만 하면 비용이 없고 금융기관에 알려지지 않아요.</p>
      )}
      {request.status === 'uploaded' ? (
        <p className="text-sm font-bold text-emerald-700">올렸어요. 사무소가 확인하고 있어요. 더 올릴 파일이 있으면 아래에서 올려 주세요.</p>
      ) : (
        <ol className="list-decimal pl-4 space-y-1 text-sm text-slate-800">
          {STEPS[request.kind].map(s => <li key={s} className="break-keep">{s}</li>)}
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer" className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap active:scale-[0.98]">
          <ExternalLink className="w-4 h-4" aria-hidden="true" />마이데이터 포털 열기
        </a>
        <button type="button" disabled={uploading} onClick={() => inputRef.current?.click()} className="min-h-[44px] px-3 rounded-xl bg-brand text-white text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 active:scale-[0.98]">
          <Upload className="w-4 h-4" aria-hidden="true" />{uploading ? '올리는 중…' : '파일 올리기'}
        </button>
        <input ref={inputRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={onPick} />
      </div>
      <p className="text-[11px] text-slate-600">인증서나 비밀번호는 사무소에 알려 주지 마세요. 휴대전화로 어려우면 신용회복위원회(☎1375)에 방문 발급을 예약할 수 있어요.</p>
    </div>
  );
}
