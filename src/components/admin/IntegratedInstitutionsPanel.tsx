// 통합어드민 › 공용 채권자 정보 아래: 통합 부채증명서 참여 기관 보정 (IC-1)
// 발표 당시 목록(integratedCertInstitutions)은 코드에 두고, 그 뒤 바뀐 것만 platform_config 'integrated_cert'에 둔다.
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { INSTITUTION_LIST_DATE } from '../../services/debt/integratedCertInstitutions';
import { INTEGRATED_INSTITUTIONS } from '../../services/debt/integratedCert';
import { loadIntegratedOverride, saveIntegratedOverride } from '../../services/debt/integratedCertService';

export default function IntegratedInstitutionsPanel() {
  const scheduled = useMemo(() => Array.from(new Set(INTEGRATED_INSTITUTIONS.filter(i => i.status === 'scheduled').map(i => i.name))), []);
  const [started, setStarted] = useState<string[] | null>(null);
  const [addedText, setAddedText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void loadIntegratedOverride().then(o => { setStarted(o.started || []); setAddedText((o.added || []).join(', ')); });
  }, []);

  const save = async () => {
    setSaving(true);
    const ok = await saveIntegratedOverride({ started: started || [], added: addedText.split(',') });
    setSaving(false);
    if (ok) toast.success('참여 기관을 저장했어요. 사무소 화면은 새로 열 때 반영돼요.');
    else toast.error('저장하지 못했어요. 관리자 로그인 상태를 확인해 주세요.');
  };

  return (
    <section className="bg-[#111622] rounded-2xl border border-[#1E293B]/60 p-5 space-y-3 text-left">
      <h3 className="text-sm font-extrabold text-white">통합 부채증명서 참여 기관</h3>
      <p className="text-xs text-slate-400">기본 목록은 금융위원회 {INSTITUTION_LIST_DATE} 발표 기준이에요. 그 뒤 참여를 시작했거나 새로 들어온 곳만 여기에 표시하면 장부의 발급 방법 판정에 쓰여요.</p>
      {started === null ? <div className="h-16 rounded-xl bg-slate-800/60 animate-pulse" aria-busy="true" /> : (
        <>
          <fieldset className="space-y-1">
            <legend className="text-xs font-bold text-slate-300 mb-1">참여 예정이었다가 시작한 곳</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {scheduled.map(name => (
                <label key={name} className="flex items-center gap-1.5 text-xs text-slate-200">
                  <input type="checkbox" checked={started.includes(name)} onChange={e => setStarted(s => (e.target.checked ? [...(s || []), name] : (s || []).filter(x => x !== name)))} />
                  {name}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block text-xs text-slate-400">새로 참여한 기관 이름 (쉼표로 구분)
            <input value={addedText} onChange={e => setAddedText(e.target.value)} className="mt-1 w-full rounded-xl bg-[#0B0F19] border border-[#1E293B] px-3 py-2 text-sm text-white focus:border-indigo-500 outline-none" />
          </label>
          <button type="button" disabled={saving} onClick={() => void save()} className="min-h-10 px-4 rounded-xl bg-indigo-600 text-white text-sm font-bold whitespace-nowrap disabled:opacity-60 active:scale-[0.98]">{saving ? '저장 중…' : '저장'}</button>
        </>
      )}
    </section>
  );
}
