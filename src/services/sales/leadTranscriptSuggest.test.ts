import { describe, expect, it } from 'vitest';
import { sanitizeLeadCheck } from '../../../api/_lib/lead-check-facts.js';
import { buildLeadSuggestions } from './leadTranscriptSuggest';
import type { SalesLead } from '../../types/leadTypes';

const baseLead = {
  id: 'lead-1', customerName: '가명', phone: '01000000000', status: 'counseling', birth: '', gender: '남', region: '',
  jobTypes: [], insurance4: '미가입', maritalStatus: '미혼', incomeNet: 0, loanMonthlyPay: 0, housingType: '월세',
  deposit: 0, rent: 0, assets: [], debtTotal: 0,
} as unknown as SalesLead;

describe('sanitizeLeadCheck (SL-14 서버 정리)', () => {
  it('허용 값·범위만 남기고 숫자 문자열은 바꾼다', () => {
    const out = sanitizeLeadCheck({
      debt_total_manwon: { value: '3,500', quote: '빚이 3천5백 정도' },
      income_net_manwon: { value: -5 },
      housing: { value: '오피스텔' },
      marital: { value: '기혼', quote: '결혼했어요' },
      children: 40,
      wish: '회생',
      unknown_key: { value: 1 },
    });
    expect(out).toEqual({
      debt_total_manwon: { value: 3500, quote: '빚이 3천5백 정도' },
      marital: { value: '기혼', quote: '결혼했어요' },
      wish: { value: '회생', quote: '' },
    });
  });
  it('근거 문장은 가리기 함수를 거친다', () => {
    const out = sanitizeLeadCheck({ rent_manwon: { value: 50, quote: '010-1234-5678 월세 50' } }, s => s.replace(/010-\d{4}-\d{4}/, '«전화»'));
    expect(out.rent_manwon).toEqual({ value: 50, quote: '«전화» 월세 50' });
  });
  it('객체가 아니면 빈 결과', () => {
    expect(sanitizeLeadCheck(null)).toEqual({});
    expect(sanitizeLeadCheck([1, 2])).toEqual({});
  });
});

describe('buildLeadSuggestions (SL-14 화면 제안)', () => {
  it('지금 값과 다른 칸만 제안하고, 패치는 해당 칸만 바꾼다', () => {
    const s = buildLeadSuggestions(baseLead, {
      debt_total_manwon: { value: 4200, quote: '4천2백' },
      insurance4: { value: '미가입' },
      history: { value: '신복위', quote: '예전에 신복위' },
      wish: { value: '파산' },
    });
    expect(s.map(x => x.key)).toEqual(['debt_total_manwon', 'history', 'wish']);
    expect(s[0]).toMatchObject({ current: '비어 있음', suggested: '4,200만 원', patch: { debtTotal: 4200 } });
    expect(s[1].patch).toEqual({ historyType: '신용회복', intakeCheck: { history: '신복위' } });
    expect(s[2].patch).toEqual({ caseType: '개인파산' });
  });
  it('기존 확인 항목은 보존한다', () => {
    const lead = { ...baseLead, intakeCheck: { wish: '회생' as const } };
    const s = buildLeadSuggestions(lead, { collection: { value: '압류' } });
    expect(s[0].patch).toEqual({ intakeCheck: { wish: '회생', collection: '압류' } });
  });
  it('사실이 없으면 빈 목록', () => {
    expect(buildLeadSuggestions(baseLead, null)).toEqual([]);
    expect(buildLeadSuggestions(baseLead, {})).toEqual([]);
  });
});
