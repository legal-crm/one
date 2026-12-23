// 마케팅·검색 관제센터 2차(M-10) 카드: AI 사용 한도·비용 상한 / 사용량 / SNS 토큰 만료 / 사이트 칼럼
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2, ExternalLink, Gauge, KeyRound, Newspaper, RefreshCw, Send } from 'lucide-react';
import {
  daysUntil, loadMarketingUsage, runTokenCheck, saveMarketingBudget, saveTokenExpiry, usageByDay,
  type MarketingUsage, type TokenChannel,
} from '../../../services/marketing/marketingBudgetService';
import { CONTENT_TABLES, fetchContent, fetchContentStatuses } from '../../../services/cms/contentService';
import { submitIndexNow } from '../../../services/indexNowService';
import type { NewsArticle } from '../../../types';

const card = 'bg-[#111622] rounded-2xl border border-slate-800 p-5 space-y-4';
const btn = 'inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-xs font-bold whitespace-nowrap active:scale-[0.98] cursor-pointer disabled:opacity-50';
const input = 'min-h-[44px] w-full rounded-xl bg-slate-900 border border-slate-700 px-3 text-sm text-white focus:border-indigo-500 outline-none';
const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;

function useUsage() {
  const [usage, setUsage] = useState<MarketingUsage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    const r = await loadMarketingUsage(30);
    if (r.ok === false) { setError(r.message); return; }
    setUsage(r.data);
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { usage, error, load };
}

function ErrorBox({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300 flex flex-wrap items-center justify-between gap-3">
      <span>{message}</span>
      <button type="button" onClick={onRetry} className={`${btn} bg-rose-600 text-white`}>다시 시도</button>
    </div>
  );
}
const Skeleton = () => <div className="space-y-2" aria-busy="true">{[0, 1, 2].map(i => <div key={i} className="h-10 rounded-xl bg-slate-800/60 animate-pulse" />)}</div>;

function Meter({ label, used, limit, fmt }: { label: string; used: number; limit: number; fmt: (n: number) => string }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const color = pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-indigo-500';
  return (
    <div>
      <div className="flex justify-between text-xs text-slate-400 mb-1">
        <span>{label}</span>
        <span className="font-bold text-slate-200">{fmt(used)}{limit > 0 ? ` / ${fmt(limit)} (${pct}%)` : ' (한도 없음)'}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-800 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** 설정 탭: 하루 호출 한도·월 추정 비용 상한 */
export function AiBudgetCard() {
  const { usage, error, load } = useUsage();
  const [daily, setDaily] = useState('');
  const [cap, setCap] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (usage) { setDaily(String(usage.config.dailyCallLimit)); setCap(String(usage.config.monthlyCostCapWon)); }
  }, [usage]);
  const save = async () => {
    const d = Number(daily), c = Number(cap);
    if (!/^\d+$/.test(daily) || !/^\d+$/.test(cap) || d > 5000 || c > 10000000) { toast.error('하루 한도는 0~5,000회, 월 상한은 0~10,000,000원으로 적어 주세요.'); return; }
    setBusy(true);
    const r = await saveMarketingBudget(d, c);
    setBusy(false);
    if (r.ok === false) { toast.error(r.message); return; }
    toast.success('마케팅 AI 한도를 저장했어요.');
    void load();
  };
  return (
    <section className={card} aria-label="마케팅 AI 사용 한도">
      <div>
        <h3 className="text-base font-black text-white flex items-center gap-2"><Gauge className="w-4 h-4 text-indigo-400" aria-hidden="true" />마케팅 AI 사용 한도</h3>
        <p className="text-xs text-slate-400 mt-1">오토파일럿·프리셋 스튜디오·AI 인용 점검이 쓰는 Gemini 호출에 적용돼요. 한도에 닿으면 서버가 호출하지 않아요. 0이면 그 한도를 끕니다. 사건·서류용 AI(OCR·대화록·진술서)에는 적용하지 않아요.</p>
      </div>
      {error ? <ErrorBox message={error} onRetry={() => void load()} /> : !usage ? <Skeleton /> : (
        <>
          <div className="space-y-3">
            <Meter label="오늘 호출" used={usage.todayCalls} limit={usage.config.dailyCallLimit} fmt={n => `${n.toLocaleString('ko-KR')}회`} />
            <Meter label="이번 달 추정 비용" used={usage.monthCostWon} limit={usage.config.monthlyCostCapWon} fmt={won} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs text-slate-300 font-bold space-y-1">
              <span>하루 호출 한도 (회)</span>
              <input className={input} inputMode="numeric" value={daily} onChange={e => setDaily(e.target.value.replace(/[^0-9]/g, ''))} />
            </label>
            <label className="text-xs text-slate-300 font-bold space-y-1">
              <span>월 추정 비용 상한 (원)</span>
              <input className={input} inputMode="numeric" value={cap} onChange={e => setCap(e.target.value.replace(/[^0-9]/g, ''))} />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">추정 비용은 공개 요금표 기준 대략값(1달러 = 1,450원)이라 실제 청구액과 다를 수 있어요. 실제 금액은 Google Cloud 결제 화면에서 확인해 주세요. 80%를 넘으면 대시보드 '오늘 처리할 일'에 표시돼요.</p>
            <button type="button" onClick={() => void save()} disabled={busy} className={`${btn} bg-indigo-600 text-white hover:bg-indigo-500`}>저장</button>
          </div>
        </>
      )}
    </section>
  );
}

/** 성과 탭: 최근 30일 AI 사용량 */
export function AiUsageCard() {
  const { usage, error, load } = useUsage();
  const rows = useMemo(() => (usage ? usageByDay(usage.days) : []), [usage]);
  return (
    <section className={card} aria-label="마케팅 AI 사용량">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-black text-white">마케팅 AI 사용량 (최근 30일)</h3>
        <button type="button" onClick={() => void load()} className={`${btn} bg-slate-800 text-slate-300 hover:bg-slate-700`} aria-label="다시 불러오기"><RefreshCw className="w-4 h-4" aria-hidden="true" /></button>
      </div>
      {error ? <ErrorBox message={error} onRetry={() => void load()} /> : !usage ? <Skeleton /> : rows.length === 0 ? (
        <p className="text-sm text-slate-400 rounded-xl border border-slate-800 p-5 text-center">아직 기록이 없어요. 오토파일럿이 원고를 만들면 쌓여요.</p>
      ) : (
        <>
          <p className="text-sm text-slate-300">이번 달 {usage.monthCalls.toLocaleString('ko-KR')}회 · 추정 {won(usage.monthCostWon)}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-slate-300">
              <thead><tr className="text-xs text-slate-400 border-b border-slate-800">
                <th className="text-left py-2 font-bold">날짜</th><th className="text-right py-2 font-bold">호출</th><th className="text-right py-2 font-bold">추정 비용</th>
              </tr></thead>
              <tbody>{rows.map(r => (
                <tr key={r.day} className="border-b border-slate-800/60">
                  <td className="py-2">{r.day}</td><td className="py-2 text-right tabular-nums">{r.calls}</td><td className="py-2 text-right tabular-nums">{won(r.costWon)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

const CHANNELS: Array<{ id: TokenChannel; label: string; hint: string }> = [
  { id: 'threads', label: '스레드', hint: '장기 토큰은 보통 60일이에요. 새로 받으면 만료일도 바꿔 주세요.' },
  { id: 'facebook', label: '페이스북 페이지', hint: '페이지 토큰을 장기 사용자 토큰으로 받았다면 만료일이 없을 수 있어요.' },
];

/** 채널·연동 탭: SNS 토큰 만료·점검 */
export function ChannelTokensCard() {
  const { usage, error, load } = useUsage();
  const [dates, setDates] = useState<Partial<Record<TokenChannel, string>>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (usage) setDates({ threads: usage.tokens.threads?.expiresOn || '', facebook: usage.tokens.facebook?.expiresOn || '' });
  }, [usage]);
  const check = async () => {
    setBusy(true);
    const r = await runTokenCheck();
    setBusy(false);
    if (r.ok === false) { toast.error(r.message); return; }
    toast.success('토큰을 점검했어요.');
    void load();
  };
  const saveDate = async (ch: TokenChannel) => {
    const v = dates[ch] || '';
    const r = await saveTokenExpiry(ch, v || null);
    if (r.ok === false) { toast.error(r.message); return; }
    toast.success(v ? '만료일을 저장했어요.' : '만료일을 지웠어요.');
    void load();
  };
  return (
    <section className={card} aria-label="SNS 토큰 만료">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2"><KeyRound className="w-4 h-4 text-indigo-400" aria-hidden="true" />SNS 토큰 만료·점검</h3>
          <p className="text-xs text-slate-400 mt-1">토큰 값은 서버 환경변수에만 있어요. 매일 09:10에 자동 점검하고, 만료 14일 전이나 점검 실패면 대시보드 '오늘 처리할 일'에 떠요.</p>
        </div>
        <button type="button" onClick={() => void check()} disabled={busy} className={`${btn} bg-indigo-600 text-white hover:bg-indigo-500`}>
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />지금 점검
        </button>
      </div>
      {error ? <ErrorBox message={error} onRetry={() => void load()} /> : !usage ? <Skeleton /> : (
        <ul className="space-y-3">
          {CHANNELS.map(c => {
            const t = usage.tokens[c.id] || {};
            const left = daysUntil(t.expiresOn);
            return (
              <li key={c.id} className="rounded-xl border border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-white">{c.label}</span>
                  {t.configured === false && <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-300">서버에 키 없음</span>}
                  {t.configured && t.ok === true && <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-300"><CheckCircle2 className="w-3 h-3" aria-hidden="true" />정상</span>}
                  {t.configured && t.ok === false && <span className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2 py-0.5 text-xs font-bold text-rose-300"><AlertTriangle className="w-3 h-3" aria-hidden="true" />{t.detail || '점검 실패'}</span>}
                  {left !== null && (
                    <span className={`rounded-lg px-2 py-0.5 text-xs font-bold ${left < 0 ? 'bg-rose-500/15 text-rose-300' : left <= 14 ? 'bg-amber-500/15 text-amber-300' : 'bg-slate-800 text-slate-300'}`}>
                      {left < 0 ? `만료됨 (${-left}일 지남)` : `만료까지 ${left}일`}
                    </span>
                  )}
                  {t.checkedAt && <span className="text-xs text-slate-400 ml-auto">마지막 점검 {new Date(t.checkedAt).toLocaleString('ko-KR')}</span>}
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <label className="text-xs text-slate-300 font-bold space-y-1">
                    <span>토큰 만료일</span>
                    <input type="date" className={input} value={dates[c.id] || ''} onChange={e => setDates(p => ({ ...p, [c.id]: e.target.value }))} />
                  </label>
                  <button type="button" onClick={() => void saveDate(c.id)} className={`${btn} bg-slate-800 text-slate-200 hover:bg-slate-700`}>만료일 저장</button>
                </div>
                <p className="text-xs text-slate-400">{c.hint}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const SITE = 'https://mykim.kr';
const STALE_DAYS = 180;

/** 사이트 칼럼 탭: 게시된 칼럼·정적 페이지·다시 색인 */
export function SiteColumnsPanel({ onOpenContents }: { onOpenContents?: () => void }) {
  const [rows, setRows] = useState<Array<NewsArticle & { status: string; isExample: boolean; updated: string }> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    const [items, st] = await Promise.all([fetchContent<NewsArticle>(CONTENT_TABLES.news), fetchContentStatuses(CONTENT_TABLES.news)]);
    if (items.ok === false) { setError('칼럼을 불러오지 못했어요.'); return; }
    const statuses = st.ok ? st.data : {};
    setRows(items.data.map(a => ({
      ...a,
      status: statuses[a.id]?.status || 'draft',
      isExample: !!statuses[a.id]?.isExample,
      updated: String((a as any).updatedAt || a.date || '').slice(0, 10),
    })).sort((x, y) => y.updated.localeCompare(x.updated)));
  }, []);
  useEffect(() => { void load(); }, [load]);
  const urlOf = (id: string) => `${SITE}/articles/c-${id}.html`;
  const reindex = async (ids: string[]) => {
    setSending(ids.length === 1 ? ids[0] : 'all');
    const r = await submitIndexNow(ids.map(urlOf));
    setSending(null);
    if (r.ok === false) { toast.error(r.error); return; }
    toast.success(`${ids.length}개 주소를 색인 요청했어요.`);
  };
  const today = Date.now();
  const published = (rows || []).filter(r => r.status === 'published' && !r.isExample);
  const stale = published.filter(r => r.updated && (today - Date.parse(r.updated)) / 86400000 > STALE_DAYS);
  return (
    <section className={card} aria-label="사이트 칼럼">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2"><Newspaper className="w-4 h-4 text-indigo-400" aria-hidden="true" />사이트 칼럼</h3>
          <p className="text-xs text-slate-400 mt-1">게시된 칼럼은 다음 사이트 빌드 때 정적 페이지가 돼요(예시 글은 제외). 글 쓰기·고치기는 '콘텐츠 제어 › 칼럼'에서 해요. {STALE_DAYS}일 넘게 안 고친 글은 '오래됨'으로 표시해요.</p>
        </div>
        <div className="flex gap-2">
          {onOpenContents && <button type="button" onClick={onOpenContents} className={`${btn} bg-slate-800 text-slate-200 hover:bg-slate-700`}>칼럼 쓰기·고치기</button>}
          <button type="button" disabled={!published.length || !!sending} onClick={() => void reindex(published.map(p => p.id))} className={`${btn} bg-indigo-600 text-white hover:bg-indigo-500`}>
            <Send className="w-3.5 h-3.5" aria-hidden="true" />게시 글 모두 색인 요청
          </button>
        </div>
      </div>
      {error ? <ErrorBox message={error} onRetry={() => void load()} /> : !rows ? <Skeleton /> : rows.length === 0 ? (
        <p className="text-sm text-slate-400 rounded-xl border border-slate-800 p-5 text-center">아직 칼럼이 없어요. '콘텐츠 제어 › 칼럼'에서 첫 글을 써 주세요.</p>
      ) : (
        <>
          <p className="text-sm text-slate-300">게시 {published.length}개 · 오래됨 {stale.length}개 · 전체 {rows.length}개</p>
          <ul className="divide-y divide-slate-800">
            {rows.map(r => {
              const isStale = stale.some(s => s.id === r.id);
              const live = r.status === 'published' && !r.isExample;
              return (
                <li key={r.id} className="py-3 flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white truncate">{r.title || '(제목 없음)'}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {r.updated || '날짜 없음'} · {r.status === 'published' ? '게시' : r.status === 'hidden' ? '내림' : '초안'}{r.isExample ? ' · 예시(정적 페이지 제외)' : ''}
                      {r.legalReview ? ` · 법률 검토 ${r.legalReview.reviewedOn}` : ''}
                    </p>
                  </div>
                  {isStale && <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-300">오래됨</span>}
                  {live && (
                    <>
                      <a href={urlOf(r.id)} target="_blank" rel="noreferrer" className={`${btn} bg-slate-800 text-slate-200 hover:bg-slate-700`}><ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />페이지</a>
                      <button type="button" disabled={!!sending} onClick={() => void reindex([r.id])} className={`${btn} bg-slate-800 text-slate-200 hover:bg-slate-700`}>색인 요청</button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
