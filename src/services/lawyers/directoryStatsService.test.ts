import { describe, expect, it, vi } from 'vitest';

vi.mock('../../supabaseClient', () => ({ supabase: { rpc: vi.fn() }, isSupabaseConfigured: false }));

import { opensPerLawyer } from './directoryStatsService';

describe('opensPerLawyer (NF-15)', () => {
  it('공개 변호사가 없으면 null', () => {
    expect(opensPerLawyer({ profileOpens: 12, publicLawyers: 0 })).toBeNull();
  });
  it('소수 첫째 자리로 반올림', () => {
    expect(opensPerLawyer({ profileOpens: 10, publicLawyers: 3 })).toBe(3.3);
    expect(opensPerLawyer({ profileOpens: 0, publicLawyers: 4 })).toBe(0);
  });
});
