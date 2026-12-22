// 사건·리드 '소통 기록' 위 '고객 종합 브리핑' (CL-9)
// 여러 통화 대화록 요약을 다섯 칸으로 정리한 변호사용 참고 자료. 문장마다 근거 통화, 버전, '확인함'.
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, ChevronDown, ChevronRight, Copy, RefreshCw, Sparkles } from 'lucide-react';
import type { CommTarget } from '../../../services/comm/commService';
import {
  BRIEFING_SECTION_LABELS, briefingText, confirmBriefing, createBriefing, loadLatestBriefing, type CaseBriefing,
} from '../../../services/comm/caseBriefingService';

interface Props {
  officeId: string;
  target: CommTarget;
  /** 대화록이 있는 통화 수 (0이면 만들기 버튼 대신 안내) */
  transcriptCount: number;
}

const btn = 'inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-xs font-bold whitespace-nowrap active:scale-[0.98] disabled:opacity-60';

export default function CaseBriefingCard({ officeId, target, transcriptCount }: Props) {
  const [briefing, setBriefing] = useState<CaseBriefing | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(true);
  const targetKey = target.workspaceKey || `lead:${target.salesLeadId || ''}`;

  const load = useCallback(async () => {
    const r = await loadLatestBriefing(officeId, target);
    setLoaded(true);
    if (r.ok) setBriefing(r.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [officeId, targetKey]);
  useEffect(() => { void load(); }, [load]);

  const make = async () => {
    setBusy(true);
    const t = toast.loading('통화 대화록을 모아 정리하는 중이에요 (최대 1분)…');
    const r = await createBriefing(officeId, target);
    toast.dismiss(t);
    setBusy(false);
    if (r.ok === false) { toast.error(r.message); return; }
    setBriefing(r.data);
    setOpen(true);
    toast.success(`브리핑 ${r.data.version}번째 버전을 만들었어요.`);
  };
  const confirm = async () => {
    if (!briefing) return;
    const r = await confirmBriefing(briefing.id);
    if (r.ok === false) { toast.error(r.message); return; }
    setBriefing({ ...briefing, confirmedAt: r.data });
    toast.success('확인함으로 표시했어요.');
  };
  const copy = async () => {
    if (!briefing) return;
    try { await navigator.clipboard.writeText(briefingText(briefing)); toast.success('브리핑을 복사했어요.'); }
    catch { toast.error('복사하지 못했어요.'); }
  };

  if (!loaded) return <div className="h-14 rounded-2xl bg-slate-100 animate-pulse" aria-busy="true" />;
  if (!briefing && transcriptCount === 0) return null;

  const dateOf = (n: number) => {
    const at = briefing?.sections.sources[n - 1]?.at;
    return at ? new Date(at).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' }) : '';
  };
  const stale = !!briefing && transcriptCount > briefing.sections.sources.length;

  return (
    <section className="rounded-2xl border border-violet-200 bg-violet-50/50 p-3 space-y-2" aria-label="고객 종합 브리핑">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} disabled={!briefing}
          className="inline-flex items-center gap-1 min-h-[44px] text-sm font-extrabold text-violet-900">
          {briefing && (open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />)}
          <Sparkles className="w-4 h-4" aria-hidden="true" />고객 종합 브리핑
          {briefing && <span className="text-xs font-bold text-violet-700 ml-1">버전 {briefing.version} · 근거 통화 {briefing.sections.sources.length}건</span>}
        </button>
        {briefing && (briefing.confirmedAt
          ? <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 text-emerald-800 px-2 py-0.5 text-xs font-bold"><CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />확인함</span>
          : <span className="rounded-lg bg-amber-100 text-amber-800 px-2 py-0.5 text-xs font-bold">확인 전</span>)}
        <div className="ml-auto flex flex-wrap gap-2">
          {briefing && <button type="button" onClick={() => void copy()} className={`${btn} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}><Copy className="w-3.5 h-3.5" aria-hidden="true" />복사</button>}
          {briefing && !briefing.confirmedAt && <button type="button" onClick={() => void confirm()} className={`${btn} border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50`}><CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />확인함</button>}
          <button type="button" disabled={busy || transcriptCount === 0} onClick={() => void make()} className={`${btn} bg-violet-600 text-white hover:bg-violet-500`}>
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />{briefing ? '다시 만들기' : '브리핑 만들기'}
          </button>
        </div>
      </div>
      <p className="text-xs text-slate-600">
        AI가 통화 대화록 요약을 모아 정리한 참고 자료예요. 정확한 내용은 원본 녹음으로 확인해 주세요.
        {stale && ' 브리핑을 만든 뒤 대화록이 더 생겼어요. 다시 만들면 반영돼요.'}
      </p>
      {briefing && open && (
        <div className="space-y-2">
          {BRIEFING_SECTION_LABELS.map(([key, label]) => {
            const items = briefing.sections[key];
            if (!items.length) return null;
            return (
              <div key={key} className="rounded-xl bg-white border border-violet-100 p-2.5">
                <h4 className={`text-xs font-extrabold mb-1 ${key === 'to_check' ? 'text-amber-800' : 'text-violet-900'}`}>{label}</h4>
                <ul className="space-y-1">
                  {items.map((it, i) => (
                    <li key={i} className="text-sm text-slate-800 leading-relaxed">
                      {it.text}
                      <span className="ml-1.5 text-xs text-slate-500 whitespace-nowrap">
                        {it.sources.map(n => `통화 ${n}${dateOf(n) ? `(${dateOf(n)})` : ''}`).join(' · ')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
