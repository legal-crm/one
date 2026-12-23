// 통합어드민 › 마케팅·검색 관제센터 (M-10)
// 1차(11-01): 메뉴 두 개(마케팅 자동화 · SEO·GEO 최적화)를 하나로 합침
// 2차(11-01): 탭을 기능별로 다시 묶음. 기존 화면(MarketingAutopilotHub·SeoGeoManager)은 `only`로 필요한 부분만 꺼내 쓴다
//   오늘·캘린더 / 채널·연동 / 원고 스튜디오 / 키워드·주제 / 사이트 칼럼 / SEO / GEO / 성과 / 설정
//   (기획서의 '자산 라이브러리'는 11-01 사용자 결정으로 뺌: 카드뉴스·영상 파일은 운영자 PC에 두고 직접 올림)
// 고른 탭은 같은 브라우저 탭 안에서만 기억한다(sessionStorage, 화면 설정).
import { useState } from 'react';
import { BarChart3, CalendarDays, Edit3, Globe, KeyRound, Newspaper, Plug, Search, Settings2, Sparkles } from 'lucide-react';
import MarketingAutopilotHub from './MarketingAutopilotHub';
import SeoGeoManager from './SeoGeoManager';
import ComplianceTermsPanel from './ComplianceTermsPanel';
import { AiBudgetCard, AiUsageCard, ChannelTokensCard, SiteColumnsPanel } from './marketing/ControlCenterCards';

export type ControlSection = 'marketing' | 'search';
type TabId = 'today' | 'channels' | 'studio' | 'keywords' | 'columns' | 'seo' | 'geo' | 'performance' | 'settings';
const KEY = 'mykim_admin_control_tab';
const TABS: Array<{ id: TabId; label: string; Icon: typeof Globe }> = [
  { id: 'today', label: '오늘·캘린더', Icon: CalendarDays },
  { id: 'channels', label: '채널·연동', Icon: Plug },
  { id: 'studio', label: '원고 스튜디오', Icon: Edit3 },
  { id: 'keywords', label: '키워드·주제', Icon: KeyRound },
  { id: 'columns', label: '사이트 칼럼', Icon: Newspaper },
  { id: 'seo', label: 'SEO', Icon: Search },
  { id: 'geo', label: 'GEO (AI 검색)', Icon: Sparkles },
  { id: 'performance', label: '성과', Icon: BarChart3 },
  { id: 'settings', label: '설정', Icon: Settings2 },
];

function initialTab(section: ControlSection): TabId {
  try {
    const v = sessionStorage.getItem(KEY) as TabId | null;
    if (v && TABS.some(t => t.id === v)) return v;
  } catch { /* 무시 */ }
  return section === 'search' ? 'seo' : 'today';
}

export default function MarketingControlCenter({ defaultSection = 'marketing', onOpenContents }: { defaultSection?: ControlSection; onOpenContents?: () => void }) {
  const [tab, setTab] = useState<TabId>(() => initialTab(defaultSection));
  const pick = (t: TabId) => {
    setTab(t);
    try { sessionStorage.setItem(KEY, t); } catch { /* 무시 */ }
  };
  return (
    <div className="bg-[#0B0F19] min-h-screen p-4 md:p-6 lg:p-8 space-y-6 text-white">
      <div>
        <h1 className="text-2xl font-bold text-white">마케팅·검색 관제센터</h1>
        <p className="text-sm text-slate-400 mt-1">매일 원고 생성 → 광고 규정 검사 → 승인 → 게시 → 색인, 검색·AI 인용 점검을 한곳에서 봐요. 카드뉴스·영상 파일은 PC에서 직접 올려요.</p>
      </div>
      <div className="flex overflow-x-auto gap-2 pb-2 border-b border-slate-800 scrollbar-hide" role="tablist" aria-label="관제센터 메뉴">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => pick(id)}
            className={`flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-sm font-bold whitespace-nowrap cursor-pointer active:scale-[0.98] transition-colors ${
              tab === id ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'}`}>
            <Icon className="w-4 h-4" aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      <div className="animate-fadeIn space-y-6" key={tab}>
        {tab === 'today' && <MarketingAutopilotHub only={['오늘의 오토파일럿', '365일 캘린더']} />}
        {tab === 'channels' && (
          <>
            <ChannelTokensCard />
            <MarketingAutopilotHub only={['AI 키·연동 상태']} />
            <SeoGeoManager only={['channels']} />
          </>
        )}
        {tab === 'studio' && <MarketingAutopilotHub only={['프리셋 스튜디오']} />}
        {tab === 'keywords' && <SeoGeoManager only={['keywords']} />}
        {tab === 'columns' && <SiteColumnsPanel onOpenContents={onOpenContents} />}
        {tab === 'seo' && <SeoGeoManager only={['health', 'portals', 'onpage', 'indexing']} />}
        {tab === 'geo' && <SeoGeoManager only={['geo']} />}
        {tab === 'performance' && (
          <>
            <MarketingAutopilotHub only={['운영 현황']} />
            <AiUsageCard />
          </>
        )}
        {tab === 'settings' && (
          <>
            <MarketingAutopilotHub only={['자동화 설정']} />
            <AiBudgetCard />
            <ComplianceTermsPanel />
          </>
        )}
      </div>
    </div>
  );
}
