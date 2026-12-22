// 통합어드민 › 과금 › 개요 › 지역 수요 보고서 (NF-15)
// '변호사 찾기'에서 지역을 고른 수·프로필을 연 수와 그 지역 공개 변호사·광고 변호사 수를 나란히 보여 준다.
// 상담 요청 수는 넣지 않는다(건당 과금·광고 효과로 오해될 수 있어서). 개인정보 없음, 날짜 × 지역 숫자만.
import { useCallback, useEffect, useState } from 'react';
import { MapPin, RefreshCw } from 'lucide-react';
import { loadRegionDemand, opensPerLawyer, type RegionDemandRow } from '../../services/lawyers/directoryStatsService';

const PERIODS = [30, 90, 365] as const;
const btn = 'min-h-[44px] px-3 rounded-xl text-xs font-bold whitespace-nowrap active:scale-[0.98] cursor-pointer disabled:opacity-50';

function kstDate(offsetDays: number): string {
  const d = new Date(Date.now() + 9 * 3600 * 1000 + offsetDays * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

export default function RegionDemandPanel() {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const [rows, setRows] = useState<RegionDemandRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const r = await loadRegionDemand(kstDate(-(days - 1)), kstDate(0));
    setLoading(false);
    if (r.ok === false) { setError(r.message); return; }
    setRows(r.rows);
  }, [days]);

  useEffect(() => { void load(); }, [load]);

  const maxOpens = Math.max(1, ...(rows || []).map(r => r.profileOpens));

  return (
    <section className="bg-[#111622] p-5 rounded-2xl border border-slate-800 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2"><MapPin className="w-4 h-4 text-indigo-400" aria-hidden="true" />지역 수요 보고서</h3>
          <p className="text-xs text-slate-400 mt-1">변호사 찾기에서 지역을 고른 수와 프로필을 연 수예요. 상담 요청 수는 넣지 않아요.</p>
        </div>
        <div className="flex items-center gap-2">
          {PERIODS.map(p => (
            <button key={p} type="button" onClick={() => setDays(p)} className={`${btn} ${days === p ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
              {p === 365 ? '1년' : `${p}일`}
            </button>
          ))}
          <button type="button" onClick={() => void load()} disabled={loading} className={`${btn} bg-slate-800 text-slate-300 hover:bg-slate-700`} aria-label="다시 불러오기">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300 flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className={`${btn} bg-rose-600 text-white`}>다시 시도</button>
        </div>
      ) : rows === null ? (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-10 rounded-xl bg-slate-800/60 animate-pulse" />)}
        </div>
      ) : rows.every(r => r.regionViews === 0 && r.profileOpens === 0) ? (
        <div className="rounded-xl border border-slate-800 p-6 text-center text-sm text-slate-400">
          이 기간에는 아직 기록이 없어요. 의뢰인이 변호사 찾기에서 지역을 고르거나 프로필을 열면 쌓여요.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-slate-300">
            <thead>
              <tr className="text-xs text-slate-400 border-b border-slate-800">
                <th className="text-left py-2 pr-3 font-bold">지역</th>
                <th className="text-right py-2 px-3 font-bold">지역 고름</th>
                <th className="text-right py-2 px-3 font-bold">프로필 열기</th>
                <th className="text-right py-2 px-3 font-bold">공개 변호사</th>
                <th className="text-right py-2 px-3 font-bold">광고 중</th>
                <th className="text-right py-2 pl-3 font-bold">변호사 1명당 열기</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const per = opensPerLawyer(r);
                return (
                  <tr key={r.region} className="border-b border-slate-800/60">
                    <td className="py-2 pr-3 font-bold text-white whitespace-nowrap">{r.region}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{r.regionViews.toLocaleString('ko-KR')}</td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      <div className="flex items-center justify-end gap-2">
                        <span className="hidden sm:block h-1.5 rounded-full bg-indigo-500/70" style={{ width: `${Math.round((r.profileOpens / maxOpens) * 80)}px` }} aria-hidden="true" />
                        {r.profileOpens.toLocaleString('ko-KR')}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">{r.publicLawyers}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{r.adLawyers}</td>
                    <td className="py-2 pl-3 text-right tabular-nums">
                      {per === null ? (r.profileOpens > 0 ? <span className="text-amber-400 font-bold">변호사 없음</span> : '-') : per}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="text-xs text-slate-400 mt-3">공개 변호사·광고 중은 지금 기준이에요. 지역은 변호사 프로필의 지역 칸으로 나눠요.</p>
        </div>
      )}
    </section>
  );
}
