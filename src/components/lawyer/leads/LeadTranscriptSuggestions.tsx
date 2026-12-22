// 영업 리드 상세 › '통화에서 찾은 값' (SL-14)
// 이 리드에 붙은 녹음의 최신 대화록에서 문의자가 말한 값을 찾아 지금 칸과 다를 때만 보여 준다.
// 칸마다 직원이 '반영'을 눌러야 저장된다. 대화록은 AI가 받아 적은 참고 자료라 원본 녹음이 기준이다.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Check, MessageSquareQuote, RefreshCw, X } from 'lucide-react';
import type { SalesLead } from '../../../types/leadTypes';
import { listRecordings } from '../../../services/comm/commService';
import { listLatestTranscripts, type CallTranscript } from '../../../services/comm/callTranscriptService';
import { buildLeadSuggestions, type LeadCheckFacts, type LeadSuggestion } from '../../../services/sales/leadTranscriptSuggest';

interface Props {
  lead: SalesLead;
  officeId: string;
  onApply: (patch: Partial<SalesLead>, label: string) => void;
}

/** 최신 대화록부터 보며 칸마다 처음 나온 값만 쓴다 */
function mergeFacts(transcripts: CallTranscript[]): { facts: LeadCheckFacts; at: string | null } {
  const facts: LeadCheckFacts = {};
  let at: string | null = null;
  const sorted = [...transcripts].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  for (const t of sorted) {
    const lc = (t.facts as { lead_check?: LeadCheckFacts } | undefined)?.lead_check;
    if (!lc || typeof lc !== 'object') continue;
    if (!at) at = t.createdAt;
    for (const [k, v] of Object.entries(lc)) {
      const key = k as keyof LeadCheckFacts;
      if (v && facts[key] === undefined) facts[key] = v;
    }
  }
  return { facts, at };
}

export default function LeadTranscriptSuggestions({ lead, officeId, onApply }: Props) {
  const [facts, setFacts] = useState<LeadCheckFacts | null>(null);
  const [at, setAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    const r = await listRecordings(officeId, { salesLeadId: lead.id });
    const ids = (r.ok ? r.data : []).filter(x => x.status === 'verified' || x.status === 'mismatch').map(x => x.id);
    const map = await listLatestTranscripts(ids);
    const merged = mergeFacts([...map.values()]);
    setFacts(merged.facts);
    setAt(merged.at);
    setLoading(false);
  }, [officeId, lead.id]);

  useEffect(() => { void load(); }, [load]);

  const suggestions = useMemo(
    () => buildLeadSuggestions(lead, facts).filter(s => !dismissed.has(`${s.key}:${s.suggested}`)),
    [lead, facts, dismissed],
  );

  if (!facts || suggestions.length === 0) return null;

  const apply = (s: LeadSuggestion) => {
    onApply(s.patch, s.label);
    toast.success(`'${s.label}' 칸에 반영했어요.`);
  };
  const dismiss = (s: LeadSuggestion) => setDismissed(prev => new Set(prev).add(`${s.key}:${s.suggested}`));

  return (
    <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3" aria-label="통화에서 찾은 값">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-indigo-900 flex items-center gap-1.5">
            <MessageSquareQuote className="w-4 h-4" aria-hidden="true" />통화에서 찾은 값 {suggestions.length}개
          </h3>
          <p className="text-xs text-indigo-800/80 mt-0.5">
            AI가 통화 대화록에서 찾은 값이에요{at ? ` (${new Date(at).toLocaleDateString('ko-KR')} 대화록)` : ''}. 맞는지 확인하고 칸마다 반영해 주세요.
          </p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading}
          className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl border border-indigo-200 bg-white text-xs font-bold text-indigo-800 hover:bg-indigo-50 disabled:opacity-60 active:scale-[0.98] whitespace-nowrap">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />다시 보기
        </button>
      </div>
      <ul className="space-y-2">
        {suggestions.map(s => (
          <li key={s.key} className="rounded-xl bg-white border border-indigo-100 p-3 flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-900">
                <span className="font-bold">{s.label}</span>
                <span className="text-slate-500 ml-2">{s.current}</span>
                <span className="mx-1.5 text-slate-400" aria-hidden="true">→</span>
                <span className="font-bold text-indigo-800">{s.suggested}</span>
              </p>
              {s.quote && <p className="text-xs text-slate-600 mt-0.5">“{s.quote}”</p>}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => apply(s)}
                className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-500 active:scale-[0.98] whitespace-nowrap">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />반영
              </button>
              <button type="button" onClick={() => dismiss(s)}
                className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 active:scale-[0.98] whitespace-nowrap">
                <X className="w-3.5 h-3.5" aria-hidden="true" />아니에요
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
