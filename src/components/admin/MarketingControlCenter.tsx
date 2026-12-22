// 통합어드민 › 마케팅·검색 관제센터 (M-10)
// 예전 메뉴 두 개(마케팅 자동화 · SEO·GEO 최적화)를 메뉴 하나로 합친다.
// 위쪽에서 '마케팅'과 '검색(SEO·GEO)'을 고르고, 각 영역의 기존 탭은 그대로 쓴다.
// 고른 영역은 같은 탭 안에서만 기억한다(sessionStorage, 화면 설정).
import { useState } from 'react';
import { Globe, Megaphone } from 'lucide-react';
import MarketingAutopilotHub from './MarketingAutopilotHub';
import SeoGeoManager from './SeoGeoManager';

export type ControlSection = 'marketing' | 'search';
const KEY = 'mykim_admin_control_section';

function initialSection(fallback: ControlSection): ControlSection {
  try {
    const v = sessionStorage.getItem(KEY);
    if (v === 'marketing' || v === 'search') return v;
  } catch { /* 무시 */ }
  return fallback;
}

export default function MarketingControlCenter({ defaultSection = 'marketing' }: { defaultSection?: ControlSection }) {
  const [section, setSection] = useState<ControlSection>(() => initialSection(defaultSection));
  const pick = (s: ControlSection) => {
    setSection(s);
    try { sessionStorage.setItem(KEY, s); } catch { /* 무시 */ }
  };
  const items: Array<{ id: ControlSection; label: string; desc: string; Icon: typeof Globe }> = [
    { id: 'marketing', label: '마케팅', desc: '오토파일럿·자동화 설정·캘린더·운영 현황', Icon: Megaphone },
    { id: 'search', label: '검색 (SEO·GEO)', desc: '사이트 점검·색인·키워드·AI 인용·SNS 유입', Icon: Globe },
  ];
  return (
    <div className="space-y-0">
      <div className="bg-[#0B0F19] px-4 md:px-6 lg:px-8 pt-4 md:pt-6">
        <h1 className="text-2xl font-bold text-white">마케팅·검색 관제센터</h1>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3" role="tablist" aria-label="관제센터 영역">
          {items.map(({ id, label, desc, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={section === id}
              onClick={() => pick(id)}
              className={`min-h-[44px] text-left px-4 py-3 rounded-2xl border transition-colors cursor-pointer active:scale-[0.98] ${
                section === id ? 'bg-indigo-600/20 border-indigo-500 text-white' : 'bg-[#111622] border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <span className="flex items-center gap-2 font-bold whitespace-nowrap"><Icon className="w-4 h-4" aria-hidden="true" />{label}</span>
              <span className="block text-xs text-slate-400 mt-1">{desc}</span>
            </button>
          ))}
        </div>
      </div>
      {section === 'marketing' ? <MarketingAutopilotHub /> : <SeoGeoManager />}
    </div>
  );
}
