// 저장해 둔 사건 자료가 서식 데이터로 들어오는지 (2027-01-01 점검에서 빈칸·중복·불일치가 확인된 항목)
import { describe, it, expect, vi } from 'vitest';
import { buildCourtFilingMasterData, fullCaseNo } from './courtFilingEngine';
import { extractCourtDraft, applyCourtDraft, buildCourtMaster } from './courtFilingDraft';
import { calcCourtFees } from '../court/courtFees';
import { appCase } from './__fixtures__/appCase';

// 사무소 설정은 서버를 부른다 → 시험에서는 빈 값
vi.mock('../lawyer/officeProfile', () => ({ getOfficeProfile: () => ({ firmName: '', lawyerName: '', address: '', phone: '', fax: '', email: '' }) }));

const build = (n = 3, longStory = false) => {
  const { clientRequest, crmExt } = appCase(n, longStory);
  return buildCourtFilingMasterData(clientRequest, crmExt as any, '김변호');
};

describe('재산목록(D5102) 저장 자료 → 서식', () => {
  it('현금·예금·보험·임차보증금·퇴직금·기타 금융자산을 읽는다', () => {
    const a = build().assets;
    expect(a.cash).toBe(100_000);
    expect(a.bankAccounts).toEqual([{ bankName: 'TEST은행', accountNumber: '111-222', balance: 500_000 }]);
    expect(a.insurance).toEqual([{ companyName: 'TEST생명', policyNumber: 'P-1', refundAmount: 3_000_000 }]);
    expect(a.leaseDeposit).toMatchObject({ address: '경기 시험시 1', deposit: 10_000_000, monthlyRent: 400_000, netValue: 9_000_000, exemptDeposit: 2_000_000 });
    expect(a.severancePay).toMatchObject({ company: '시험회사', netValue: 500_000, exemptAmount: 500_000 });
    expect(a.others).toEqual([{ label: 'TEST증권 주식', amount: 200_000 }]);
  });

  it('금액 칸 합계 − 면제 = 저장된 청산가치', () => {
    const a = build().assets;
    const rows = a.cash + 500_000 + a.insurance[0].refundAmount + a.leaseDeposit.netValue + a.severancePay.netValue + 200_000;
    const exempt = a.bankDeduction + a.insuranceDeduction + a.leaseDeposit.exemptDeposit;
    expect(rows - exempt).toBe(8_300_000);
  });
});

describe('진술서 저장 자료 → 서식', () => {
  it('학력·경력·주거·채무 사정·본문을 읽는다', () => {
    const s = build(3, true).statement;
    expect(s.education).toBe('2005. 2. TEST고등학교 졸업');
    expect(s.jobs).toHaveLength(2);
    expect(s.jobs![0]).toMatchObject({ company: '시험회사', position: '사원', period: '2018. 3. ~ 현재' });
    expect(s.housingType).toBe('임차(전월세) 주택');
    expect(s.residence).toMatchObject({ deposit: 10_000_000, monthlyRent: 400_000, ownerName: '박임대' });
    expect(s.debtCauses).toEqual(expect.arrayContaining(['생활비 부족', '사기 피해']));
    expect(s.detailedReasonEssay).toContain('ENDMARK');
    expect(s.detailedReasonEssay).toContain('TEST 진술 1단락');
  });
});

describe('신청서 저장 정보 → 서식', () => {
  it('현주소·직장·환급계좌·대리인 연락처를 읽는다', () => {
    const d = build();
    expect(d.debtor.currentAddress).toBe('경기 시험시 현주소 2');
    expect(d.debtor.residentAddress).toBe('경기 시험시 1');
    expect(d.debtor.workplaceName).toBe('시험회사');
    expect(d.debtor.homePhone).toBe('031-000-0000');
    expect(d.debtor.refundBank).toBe('국민');
    expect(d.debtor.refundAccount).toBe('123-456');
    expect(d.debtor.serviceAddress).toBe('서울 시험구 2');
    expect(d.lawyer).toMatchObject({ firmName: '시험법률사무소', address: '서울 시험구 2', phone: '02-111-2222', fax: '02-111-2223', email: 'test@example.test' });
  });

  it('주민등록번호는 저장 자료에서 가져오지 않는다', () => {
    const { clientRequest, crmExt } = appCase();
    (crmExt.petitionInfo as any).rrnFront = '900101';
    (crmExt.petitionInfo as any).rrnBack = '1234567';
    expect(buildCourtFilingMasterData(clientRequest, crmExt as any, '김변호').debtor.residentNumber).toBe('');
  });
});

describe('사건번호', () => {
  it('앱에 저장된 전체 번호를 겹쳐 붙이지 않는다', () => {
    const d = build();
    expect(fullCaseNo(d.court)).toBe('2026개회10234');
    expect(d.court.caseYear).toBe('2026');
  });
  it('번호만 있으면 연도·부호를 붙이고, 없으면 빈 글', () => {
    expect(fullCaseNo({ caseYear: '2026', caseType: '개회', caseNumber: '1234' })).toBe('2026개회1234');
    expect(fullCaseNo({ caseYear: '2026', caseType: '개회', caseNumber: '' })).toBe('');
  });
});

describe('인지대·송달료는 공용 산식 하나', () => {
  it('courtFees.calcCourtFees 와 같은 금액', () => {
    const d = build();
    const f = calcCourtFees({ caseType: 'rehab', creditorCount: 3, withProhibition: true, withStay: true, electronic: true });
    expect(d.fees.totalStamp).toBe(f.stampFee);
    expect(d.fees.totalServiceFee).toBe(f.deliveryFee);
    expect(d.fees.formulaText).toContain('5,640원');
  });
});

describe('변제율', () => {
  it("변제계획 값(원금 대비)을 그대로 쓴다 — 원리금으로 다시 나누지 않는다", () => {
    const { clientRequest, crmExt } = appCase(3);
    (crmExt.repaymentPlan as any).totalRepaymentRate = 87.7;
    expect(buildCourtFilingMasterData(clientRequest, crmExt as any).repaymentSummary.repaymentRatio).toBe(87.7);
  });
  it('변제계획이 없으면 총변제액 ÷ 원금', () => {
    const { clientRequest, crmExt } = appCase(3);
    const plan = crmExt.repaymentPlan as any;
    delete plan.calculatedLiving;
    const d = buildCourtFilingMasterData(clientRequest, crmExt as any);
    const principal = plan.creditors.reduce((s: number, c: any) => s + c.principal, 0);
    expect(d.repaymentSummary.repaymentRatio).toBe(Math.round((d.repaymentSummary.totalRepaymentAmount / principal) * 100));
  });
});

describe('작성기 입력 초안', () => {
  it('주민등록번호는 초안에 넣지 않고, 예전 초안에 있어도 쓰지 않는다', () => {
    const d = build();
    d.debtor.residentNumber = '900101-1234567';
    expect(extractCourtDraft(d).debtor.residentNumber).toBe('');
    const restored = applyCourtDraft(build(), { debtor: { ...d.debtor } } as any);
    expect(restored.debtor.residentNumber).toBe('');
  });
  it('초안의 빈 값이 새로 연결한 저장 자료를 지우지 않는다', () => {
    const base = build();
    const restored = applyCourtDraft(base, { statement: { ...base.statement, education: '', detailedReasonEssay: '' }, debtor: { ...base.debtor, refundBank: '' } } as any);
    expect(restored.statement.education).toBe('2005. 2. TEST고등학교 졸업');
    expect(restored.debtor.refundBank).toBe('국민');
  });
  it('출력할 때 입력한 주민등록번호 13자리는 000000-0000000 모양으로', () => {
    const { clientRequest, crmExt } = appCase(1);
    const d = buildCourtMaster({ clientRequest, crmExt: crmExt as any, residentNumber: '9001011234567' });
    expect(d.debtor.residentNumber).toBe('900101-1234567');
  });
  it('buildCourtMaster 는 저장 초안과 호출자가 준 채권자·법원을 함께 반영한다', () => {
    const { clientRequest, crmExt } = appCase(3);
    (crmExt.courtCase as any).courtFilingDraft = { debtor: { phone: '010-9999-8888' } };
    const d = buildCourtMaster({ clientRequest, crmExt: crmExt as any, lawyerName: '김변호', creditors: appCase(17).crmExt.repaymentPlan.creditors, courtName: '서울회생법원', residentNumber: '900101-1234567' });
    expect(d.debtor.phone).toBe('010-9999-8888');
    expect(d.creditors).toHaveLength(17);
    expect(d.court.courtName).toBe('서울회생법원');
    expect(d.debtor.residentNumber).toBe('900101-1234567');
  });
});
