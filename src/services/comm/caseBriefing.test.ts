import { describe, expect, it, vi } from 'vitest';

vi.mock('../../supabaseClient', () => ({ supabase: {}, isSupabaseConfigured: false, getAuthHeaders: async () => ({}) }));
import { buildBriefingPrompt, sanitizeBriefing, briefingIsEmpty } from '../../../api/_lib/case-briefing.js';
import { briefingText, type CaseBriefing } from './caseBriefingService';

describe('sanitizeBriefing (CL-9)', () => {
  it('근거 없는 문장·범위 밖 번호·판단 문구는 버린다', () => {
    const out = sanitizeBriefing({
      situation: [{ text: '급여 소득자이고 채무가 늘었다고 함', sources: [1, 2, 2] }],
      facts: [
        { text: '카드 채무가 가장 많다고 함', sources: [9] },
        { text: '월 변제금은 약 50만 원으로 예상됨', sources: [1] },
        { text: '회생 인가 가능성이 높아 보임', sources: [2] },
        { text: '보증금 500만 원 월세 거주', sources: ['2'] },
      ],
      to_check: 'x',
    }, 2);
    expect(out.situation).toEqual([{ text: '급여 소득자이고 채무가 늘었다고 함', sources: [1, 2] }]);
    expect(out.facts).toEqual([{ text: '보증금 500만 원 월세 거주', sources: [2] }]);
    expect(out.to_check).toEqual([]);
    expect(Object.keys(out)).toEqual(['situation', 'facts', 'to_check', 'next', 'notes']);
  });
  it('가리기 함수와 칸당 8개 한도', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ text: `할 일 ${i} 010-1111-2222`, sources: [1] }));
    const out = sanitizeBriefing({ next: many }, 1, s => s.replace(/010-\d{4}-\d{4}/g, '«전화»'));
    expect(out.next).toHaveLength(8);
    expect(out.next[0].text).toBe('할 일 0 «전화»');
  });
  it('비었는지 판단', () => {
    expect(briefingIsEmpty(sanitizeBriefing(null, 3))).toBe(true);
  });
  it('프롬프트는 통화 번호와 날짜를 붙이고 판단 금지 규칙을 담는다', () => {
    const p = buildBriefingPrompt([{ at: '2026-11-01T01:00:00Z', summary: '요약 A', facts: { next_contact: '내일 오후' } }, { at: '2026-11-02T01:00:00Z', summary: '요약 B' }]);
    expect(p).toContain('[통화 1] 2026-11-01\n요약 A\n(다음 연락: 내일 오후)');
    expect(p).toContain('[통화 2] 2026-11-02');
    expect(p).toContain('변제금·감면·가능성');
  });
});

describe('briefingText', () => {
  it('칸 제목과 근거 통화 날짜를 붙인다', () => {
    const b: CaseBriefing = {
      id: 'b', version: 2, createdAt: '', confirmedAt: null, model: null,
      sections: { situation: [{ text: '상황', sources: [1] }], facts: [], to_check: [{ text: '확인', sources: [1, 2] }], next: [], notes: [],
        sources: [{ id: 't1', at: '2026-11-01T00:00:00Z' }, { id: 't2', at: '2026-11-03T00:00:00Z' }] },
    };
    const t = briefingText(b);
    expect(t).toContain('버전 2');
    expect(t).toContain('■ 상황 요약\n- 상황 (근거: 통화 1 2026-11-01)');
    expect(t).toContain('- 확인 (근거: 통화 1 2026-11-01, 통화 2 2026-11-03)');
    expect(t).not.toContain('확인된 사실');
  });
});
