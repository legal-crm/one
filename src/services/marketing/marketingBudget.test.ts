import { describe, expect, it, vi } from 'vitest';

vi.mock('../../supabaseClient', () => ({ supabase: {}, isSupabaseConfigured: false, getAuthHeaders: async () => ({}) }));
vi.mock('../../../api/_lib/auth-middleware.js', () => ({ supabase: {} }));

import { aiKindFor, estimateCostWon, budgetMessage, reserveAiCall } from '../../../api/_lib/marketing-ai-budget.js';
import { daysUntil, usageByDay } from './marketingBudgetService';

describe('marketing AI budget (M-10 2차)', () => {
  it('종류 판단: 모델 이름·검색 도구', () => {
    expect(aiKindFor(['gemini-3.1-flash-image'], {})).toBe('image');
    expect(aiKindFor(['gemini-3.8-flash-tts'], {})).toBe('tts');
    expect(aiKindFor(['gemini-3.5-flash'], { tools: [{ google_search: {} }] })).toBe('search');
    expect(aiKindFor(['gemini-3.5-flash'], {})).toBe('text');
  });
  it('추정 비용: 토큰 × 단가 + 1회분', () => {
    expect(estimateCostWon('text', { promptTokenCount: 1_000_000, candidatesTokenCount: 1_000_000 }).won).toBe(4150);
    expect(estimateCostWon('text', { promptTokenCount: 2000, candidatesTokenCount: 500, thoughtsTokenCount: 500 })).toEqual({ inTok: 2000, outTok: 1000, won: 4.6 });
    expect(estimateCostWon('image', {}).won).toBe(60);
    expect(estimateCostWon('search', undefined).won).toBe(50);
  });
  it('한도 문구', () => {
    expect(budgetMessage({ reason: 'daily_limit', limit: 300 })).toContain('300회');
    expect(budgetMessage({ reason: 'monthly_cap', cap: 100000 })).toContain('100,000원');
    expect(budgetMessage(null)).toContain('확인하지 못해');
  });
  it('예약: 거절·DB 오류면 호출하지 않는다', async () => {
    await expect(reserveAiCall('text', { rpc: async () => ({ data: { ok: true }, error: null }) } as any)).resolves.toBeUndefined();
    await expect(reserveAiCall('text', { rpc: async () => ({ data: { ok: false, reason: 'daily_limit', limit: 2 }, error: null }) } as any)).rejects.toThrow('2회');
    await expect(reserveAiCall('text', { rpc: async () => ({ data: null, error: { message: 'boom' } }) } as any)).rejects.toThrow('확인하지 못해');
  });
  it('남은 날·날짜별 합계', () => {
    expect(daysUntil('2026-11-15', '2026-11-01')).toBe(14);
    expect(daysUntil('2026-10-30', '2026-11-01')).toBe(-2);
    expect(daysUntil('', '2026-11-01')).toBeNull();
    expect(usageByDay([
      { day: '2026-11-01', kind: 'text', calls: 3, inputTokens: 0, outputTokens: 0, costWon: 10 },
      { day: '2026-11-01', kind: 'image', calls: 1, inputTokens: 0, outputTokens: 0, costWon: 60 },
      { day: '2026-10-31', kind: 'text', calls: 2, inputTokens: 0, outputTokens: 0, costWon: 5 },
    ])).toEqual([{ day: '2026-11-01', calls: 4, costWon: 70 }, { day: '2026-10-31', calls: 2, costWon: 5 }]);
  });
});
