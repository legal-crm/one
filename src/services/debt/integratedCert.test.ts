import { describe, expect, it } from 'vitest';
import { INTEGRATED_INSTITUTIONS, decideTrack, dispatchKindsFor, findInstitution, integratedAttachPatches, switchableToIntegrated, trackGroups } from './integratedCert';

const track = (creditorName: string, more: Partial<Parameters<typeof decideTrack>[0]> = {}) => {
  const d = decideTrack({ creditorName, ...more });
  return `${d.method}/${d.reason}`;
};

describe('통합 부채증명서 참여 기관 (금융위 2026-12-18 붙임2)', () => {
  it('개시 243건과 이후 14건(업권별 합계 257)을 담는다', () => {
    expect(INTEGRATED_INSTITUTIONS.filter(i => i.status === 'listed')).toHaveLength(243);
    expect(INTEGRATED_INSTITUTIONS.filter(i => i.status === 'scheduled')).toHaveLength(14);
  });

  it('흔히 쓰는 이름으로도 찾는다', () => {
    for (const name of ['KB국민은행', '주식회사 신한은행', 'NH농협은행', 'IBK기업은행', 'SC제일은행', 'OK저축은행', 'SBI저축은행',
      'KB국민카드', 'BC카드', '삼성화재', '삼성생명', 'DB손해보험', '교보생명', '현대해상', 'JB우리캐피탈', 'MG캐피탈', '(주)리드코프', '캠코', '한국장학재단']) {
      expect(findInstitution(name)?.status, name).toBe('listed');
    }
  });

  it('이후 참여 기관은 예정, 목록에 없으면 null', () => {
    expect(findInstitution('삼성카드')?.status).toBe('scheduled');
    expect(findInstitution('미래에셋생명')?.status).toBe('scheduled');
    expect(findInstitution('러시앤캐시')).toBeNull();
    expect(findInstitution('홍길동')).toBeNull();
    expect(findInstitution('')).toBeNull();
  });

  it('지역 금고·조합은 중앙회 참여로 본다', () => {
    for (const name of ['TEST새마을금고', 'TEST신협', 'TEST농협', 'TEST수협', 'TEST산림조합']) {
      expect(findInstitution(name)?.status, name).toBe('listed');
    }
  });

  it('통합어드민이 더한 값이 우선한다', () => {
    const extra = { started: ['삼성카드'], added: ['TEST새기관'] };
    expect(findInstitution('삼성카드', extra)?.status).toBe('listed');
    expect(findInstitution('TEST새기관', extra)?.status).toBe('listed');
  });
});

describe('발급 트랙 판정 (채권 줄마다)', () => {
  it('참여 기관의 보통 채권은 통합', () => {
    expect(track('국민은행')).toBe('integrated/listed');
  });

  it('예정·미참여는 대행사', () => {
    expect(track('삼성카드')).toBe('agency/scheduled');
    expect(track('러시앤캐시')).toBe('agency/not_listed');
  });

  it('세금·4대보험은 의뢰인이 직접', () => {
    for (const name of ['국민건강보험공단', '국민연금공단', 'TEST세무서', 'TEST구청', '근로복지공단']) {
      expect(track(name), name).toBe('client/public_charge');
    }
    expect(track('TEST기관', { category: 'tax_priority' })).toBe('client/public_charge');
  });

  it('참여 기관이어도 제외 채권은 개별', () => {
    expect(track('삼성생명', { loanType: '보험계약대출' })).toBe('agency/excluded_claim');
    expect(track('국민은행', { category: 'guarantee' })).toBe('agency/excluded_claim');
    expect(track('국민은행', { category: 'future_indemnity' })).toBe('agency/excluded_claim');
    expect(track('국민은행', { category: 'undetermined' })).toBe('agency/excluded_claim');
    expect(track('TEST증권')).toBe('agency/excluded_claim');
    expect(track('SK텔레콤')).toBe('agency/excluded_claim');
    expect(track('TEST렌터카')).toBe('agency/excluded_claim');
  });

  it('이미 있는 대행 줄 중 통합으로 바꿀 수 있는 곳만 고른다 (요청 전만)', () => {
    const rows = [
      { id: 'a', creditorName: '국민은행', method: 'agency' as const, status: 'pending' as const, category: 'general' as const, values: {} },
      { id: 'b', creditorName: '국민은행', method: 'agency' as const, status: 'requested' as const, category: 'general' as const, values: {} },
      { id: 'c', creditorName: '러시앤캐시', method: 'agency' as const, status: 'pending' as const, category: 'general' as const, values: {} },
      { id: 'd', creditorName: '국민은행', method: 'office' as const, status: 'pending' as const, category: 'general' as const, values: {} },
      { id: 'e', creditorName: '삼성생명', method: 'agency' as const, status: 'pending' as const, category: 'general' as const, values: { loanType: '보험계약대출' } },
    ];
    expect(switchableToIntegrated(rows).map(r => r.id)).toEqual(['a']);
  });

  it('올린 통합 증명서는 아직 안 받은 통합 줄에만 붙이고 받음으로 바꾼다', () => {
    const rows = [
      { id: 'a', method: 'integrated' as const, status: 'pending' as const, fileIds: [] },
      { id: 'b', method: 'integrated' as const, status: 'requested' as const, fileIds: ['old'] },
      { id: 'c', method: 'integrated' as const, status: 'verified' as const, fileIds: [] },
      { id: 'd', method: 'agency' as const, status: 'requested' as const, fileIds: [] },
    ];
    expect(integratedAttachPatches(rows, { id: 'q1', fileIds: ['f1'] }, '2026-12-31')).toEqual([
      { id: 'a', patch: { fileIds: ['f1'], status: 'received', receivedOn: '2026-12-31', integratedId: 'q1', docType: '통합 부채증명서' } },
      { id: 'b', patch: { fileIds: ['old', 'f1'], status: 'received', receivedOn: '2026-12-31', integratedId: 'q1', docType: '통합 부채증명서' } },
    ]);
    expect(integratedAttachPatches(rows, { id: 'q1', fileIds: [] }, '2026-12-31')).toEqual([]);
  });

  it('통합 줄에는 발급 요청서를 만들지 않고 선임 통지서만', () => {
    expect(dispatchKindsFor('integrated', ['appointment_notice', 'debt_cert_request'])).toEqual(['appointment_notice']);
    expect(dispatchKindsFor('integrated', ['debt_cert_request'])).toEqual([]);
    expect(dispatchKindsFor('agency', ['appointment_notice', 'debt_cert_request'])).toEqual(['appointment_notice', 'debt_cert_request']);
  });

  it('묶음 요약: 통합·개별·직접', () => {
    expect(trackGroups([{ method: 'integrated' }, { method: 'agency' }, { method: 'office' }, { method: 'client' }, { method: 'other' }]))
      .toEqual({ integrated: 1, individual: 2, self: 2 });
  });
});
