// 영업 리드 통화 대화록 → 상담 확인 항목 '제안' (SL-14)
// 서버(api/_lib/lead-check-facts.js)가 정리한 facts.lead_check 를 리드 칸과 비교해
// 지금 값과 다른 칸만 제안으로 보여 준다. 저장은 직원이 칸마다 '반영'을 눌러야 된다.
import type { SalesLead, LeadIntakeCheck } from '../../types/leadTypes';

export interface LeadCheckFact { value: string | number; quote?: string }
export type LeadCheckFacts = Partial<Record<
  'debt_total_manwon' | 'income_net_manwon' | 'insurance4' | 'marital' | 'children' | 'housing'
  | 'deposit_manwon' | 'rent_manwon' | 'collection' | 'history' | 'wish', LeadCheckFact>>;

export interface LeadSuggestion {
  key: keyof LeadCheckFacts;
  label: string;
  current: string;
  suggested: string;
  quote: string;
  patch: Partial<SalesLead>;
}

const manwon = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? `${n.toLocaleString('ko-KR')}만 원` : '');
const HISTORY_TO_LEAD: Record<string, string> = { 없음: '없음', 회생: '개인회생', 파산: '개인파산', 신복위: '신용회복' };
const WISH_TO_CASE: Record<string, SalesLead['caseType']> = { 회생: '개인회생', 파산: '개인파산' };

function withCheck(lead: SalesLead, patch: Partial<LeadIntakeCheck>): Partial<SalesLead> {
  return { intakeCheck: { ...(lead.intakeCheck || {}), ...patch } };
}

/** 지금 리드 값과 다른 제안만 돌려준다 (같은 값·빈 값은 뺀다) */
export function buildLeadSuggestions(lead: SalesLead, facts: LeadCheckFacts | undefined | null): LeadSuggestion[] {
  if (!facts || typeof facts !== 'object') return [];
  const out: LeadSuggestion[] = [];
  const add = (key: keyof LeadCheckFacts, label: string, current: string, suggested: string, patch: Partial<SalesLead>) => {
    const f = facts[key];
    if (!f || suggested === '' || current === suggested) return;
    out.push({ key, label, current: current || '비어 있음', suggested, quote: String(f.quote || ''), patch });
  };
  const num = (k: keyof LeadCheckFacts) => (typeof facts[k]?.value === 'number' ? (facts[k]!.value as number) : null);
  const str = (k: keyof LeadCheckFacts) => (typeof facts[k]?.value === 'string' ? (facts[k]!.value as string) : '');

  const debt = num('debt_total_manwon');
  if (debt !== null) add('debt_total_manwon', '총 채무', manwon(lead.debtTotal), manwon(debt), { debtTotal: debt });
  const income = num('income_net_manwon');
  if (income !== null) add('income_net_manwon', '월 실수령 소득', lead.incomeNet ? manwon(lead.incomeNet) : '', income === 0 ? '0원' : manwon(income), { incomeNet: income });
  const ins = str('insurance4');
  if (ins) add('insurance4', '4대보험', lead.insurance4 || '', ins, { insurance4: ins as SalesLead['insurance4'] });
  const marital = str('marital');
  if (marital) add('marital', '혼인', lead.maritalStatus || '', marital, { maritalStatus: marital as SalesLead['maritalStatus'] });
  const children = num('children');
  if (children !== null) add('children', '미성년 자녀', typeof lead.childrenCount === 'number' ? `${lead.childrenCount}명` : '', `${children}명`, { childrenCount: children });
  const housing = str('housing');
  if (housing) add('housing', '주거 형태', lead.housingType || '', housing, { housingType: housing as SalesLead['housingType'] });
  const deposit = num('deposit_manwon');
  if (deposit !== null) add('deposit_manwon', '보증금', manwon(lead.deposit), deposit === 0 ? '0원' : manwon(deposit), { deposit });
  const rent = num('rent_manwon');
  if (rent !== null) add('rent_manwon', '월세', manwon(lead.rent), rent === 0 ? '0원' : manwon(rent), { rent });
  const collection = str('collection');
  if (collection) add('collection', '연체·추심', lead.intakeCheck?.collection || '', collection, withCheck(lead, { collection: collection as LeadIntakeCheck['collection'] }));
  const history = str('history');
  if (history && HISTORY_TO_LEAD[history]) {
    add('history', '과거 이력', lead.historyType || '', HISTORY_TO_LEAD[history], {
      historyType: HISTORY_TO_LEAD[history],
      ...withCheck(lead, { history: history as LeadIntakeCheck['history'] }),
    });
  }
  const wish = str('wish');
  if (wish && WISH_TO_CASE[wish]) add('wish', '희망 절차', lead.caseType && lead.caseType !== '미정' ? lead.caseType : '', WISH_TO_CASE[wish] as string, { caseType: WISH_TO_CASE[wish] });
  return out;
}
