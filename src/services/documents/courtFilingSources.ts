// ============================================================
// 저장해 둔 사건 자료 → 법원 서식 데이터 (화면 서식기 · 묶음 PDF · HWPX 공용)
//  * 재산목록(propertyListD5102) · 진술서(courtStatement) · 신청서 정보(petitionInfo) · 수입지출(incomeExpenseD5103)
//  * 저장된 값만 옮긴다. 없으면 비워 둔다(지어낸 값 없음).
//  * 주민등록번호는 옮기지 않는다 (저장하지 않는 원칙 — 출력할 때 입력)
// ============================================================
import type { CourtFilingMasterData } from './courtFilingEngine';
import { normalizeDebtCauses, debtCausesFromKeywords } from '../court/statementDebtCauses';

type Assets = CourtFilingMasterData['assets'];
type Statement = CourtFilingMasterData['statement'];

const n = (v: unknown): number => (Number.isFinite(Number(v)) ? Number(v) : 0);
const pos = (v: number): number => Math.max(0, v);
const sum = <T,>(list: T[], pick: (x: T) => number): number => list.reduce((s, x) => s + pick(x), 0);
const join = (list: unknown[]): string => list.map(x => String(x ?? '').trim()).filter(Boolean).join(', ');

/** 비어 있지 않은 값만 남긴다 (덮어쓰기용) */
export function filled<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0))) as Partial<T>;
}

export const emptyAssets = (): Assets => ({
  cash: 0,
  bankAccounts: [],
  bankDeduction: 0,
  insurance: [],
  insuranceDeduction: 0,
  vehicle: { modelYear: '', estimatedValue: 0, securedLoan: 0, netValue: 0 },
  leaseDeposit: { address: '', deposit: 0, monthlyRent: 0, exemptDeposit: 0, netValue: 0 },
  realEstate: { address: '', area: '', marketValue: 0, mortgage: 0, netValue: 0 },
  severancePay: { company: '', amount: 0, exemptAmount: 0, netValue: 0 },
  business: [],
  others: [],
  otherExempt: 0,
});

/** 재산목록(D5102) → 서식 재산. 항목 금액은 담보·연체를 뺀 값, 압류금지·면제는 따로 둬 '합계 − 면제 = 청산가치' */
export function assetsFromPropertyList(list: any, residence?: any): Assets {
  if (!list) return emptyAssets();
  const fin: any[] = list.financialAssets || [];
  const cashItems = fin.filter(a => a.category === 'cash');
  const deposits = fin.filter(a => a.category === 'deposit');
  const receivables = fin.filter(a => a.category === 'receivable');
  const otherFin = fin.filter(a => !['cash', 'deposit', 'receivable'].includes(a.category));
  const insurances: any[] = list.insurances || [];
  const vehicles: any[] = list.vehicles || [];
  const leases: any[] = list.leaseDeposits || [];
  const estates: any[] = list.realEstates || [];
  const severances: any[] = list.severances || [];

  const insRefund = (i: any) => pos(n(i.surrenderValue) - n(i.policyLoanBalance));
  const leaseReturnable = (l: any) => pos(n(l.depositAmount) - n(l.unpaidRent) - n(l.pledgeLoanAmount));

  return {
    cash: sum(cashItems, a => n(a.marketValue)),
    bankAccounts: deposits.map(a => ({ bankName: a.institutionName || '', accountNumber: a.description || '', balance: n(a.marketValue) })),
    bankDeduction: sum([...cashItems, ...deposits], a => pos(n(a.marketValue) - n(a.liquidationValue))),
    insurance: insurances.map(i => ({ companyName: i.companyName || '', policyNumber: i.policyNumber || '', refundAmount: insRefund(i) })),
    insuranceDeduction: sum(insurances, i => pos(insRefund(i) - n(i.liquidationValue))),
    vehicle: {
      modelYear: join(vehicles.map(v => [v.modelName, v.year].filter(Boolean).join(' '))),
      estimatedValue: sum(vehicles, v => n(v.marketValue)),
      securedLoan: sum(vehicles, v => n(v.loanBalance)),
      netValue: sum(vehicles, v => n(v.liquidationValue)),
    },
    leaseDeposit: {
      address: join(leases.map(l => l.address)),
      deposit: sum(leases, l => n(l.depositAmount)),
      monthlyRent: leases.length ? n(residence?.monthlyRent) : 0,
      netValue: sum(leases, leaseReturnable),
      exemptDeposit: sum(leases, l => pos(leaseReturnable(l) - n(l.liquidationValue))),
    },
    realEstate: {
      address: join(estates.map(e => [e.address, e.detailAddress].filter(Boolean).join(' '))),
      area: join(estates.map(e => (e.areaSquareMeter ? `${e.areaSquareMeter}㎡` : ''))),
      marketValue: sum(estates, e => n(e.marketValue)),
      mortgage: sum(estates, e => n(e.mortgageBalance)),
      netValue: sum(estates, e => n(e.liquidationValue)),
    },
    severancePay: {
      company: join(severances.map(s => s.workplaceName)),
      amount: sum(severances, s => n(s.expectedAmount)),
      exemptAmount: sum(severances, s => pos(n(s.expectedAmount) - n(s.liquidationValue))),
      netValue: sum(severances, s => n(s.liquidationValue)),
    },
    business: [
      ...receivables.map(a => ({ kind: 'loan_receivable' as const, name: join([a.institutionName, a.description]), amount: n(a.liquidationValue) })),
      ...(list.businessAssets || []).map((b: any) => ({ kind: b.type, name: b.name || '', amount: n(b.liquidationValue) })),
    ],
    others: otherFin.map(a => ({ label: [a.institutionName, a.description].filter(Boolean).join(' '), amount: n(a.liquidationValue) })),
    otherExempt: sum(list.exemptProperties || [], (e: any) => n(e.approvedAmount ?? e.appliedAmount)),
  };
}

/** 재산목록 금액 칸 · 합계 · 면제 · 청산가치 (화면과 HWPX가 같은 계산을 쓴다) */
export function assetRows(a: Assets, planLiquidationValue: number) {
  const business = a.business || [];
  const others = a.others || [];
  const rows = {
    cash: a.cash || 0,
    deposit: sum(a.bankAccounts, b => b.balance || 0),
    insurance: sum(a.insurance, i => i.refundAmount || 0),
    vehicle: a.vehicle.netValue || 0,
    lease: a.leaseDeposit.netValue || 0,
    realEstate: a.realEstate.netValue || 0,
    equipment: sum(business.filter(b => b.kind === 'equipment'), b => b.amount),
    loan: sum(business.filter(b => b.kind === 'loan_receivable'), b => b.amount),
    sales: sum(business.filter(b => b.kind === 'sales_receivable'), b => b.amount),
    severance: a.severancePay.netValue || 0,
    other: sum(others, o => o.amount),
  };
  const exempt = (a.bankDeduction || 0) + (a.insuranceDeduction || 0) + (a.leaseDeposit.exemptDeposit || 0) + (a.otherExempt || 0);
  const listed = Object.values(rows).reduce((s, v) => s + v, 0);
  // 재산목록이 없으면 항목 칸은 비고, 청산가치는 변제계획에 저장된 값
  const hasList = listed > 0 || exempt > 0;
  const liquidation = hasList ? pos(listed - exempt) : planLiquidationValue || 0;
  const gross = hasList ? listed : liquidation;
  return { ...rows, gross, exempt, liquidation };
}

const HOUSING: Record<string, Statement['housingType']> = {
  OWNED: '신청인 소유',
  RENT_LEASE: '임차(전월세) 주택',
  DORMITORY: '사택 또는 기숙사',
  RELATIVE_FREE: '친족 소유 무상거주',
  NON_RELATIVE_FREE: '친족 이외 무상거주',
  OTHER: '기타',
};

/** 진술서 저장 자료 → 서식 진술서 */
export function statementFromCase(stmt: any, debtGrowthReasons: unknown, hasSeizure: boolean): Statement {
  const story = stmt?.story;
  const parts = [story?.initialCauseDetail, story?.growthProcessDetail, story?.insolvencyTriggerDetail, story?.resolutionAndApology]
    .map((s: unknown) => String(s || '').trim()).filter(Boolean);
  const r = stmt?.residence;
  const causes = new Set<string>(normalizeDebtCauses(debtGrowthReasons as any));
  debtCausesFromKeywords(story?.initialCauseKeywords).forEach(c => causes.add(c));
  return {
    education: stmt?.finalEducation || '',
    maritalHistory: '',
    housingType: (HOUSING[r?.residenceType] || '') as Statement['housingType'],
    housingDetail: String(r?.freeStayReason || '').trim(),
    housingStartDate: '',
    hasLitigationOrSeizure: hasSeizure,
    debtCauses: Array.from(causes),
    detailedReasonEssay: parts.length ? parts.join('\n\n') : String(story?.aiDraftStatement || '').trim(),
    jobs: (stmt?.jobHistories || [])
      .map((j: any) => ({ period: j.period || '', company: j.companyName || '', position: j.position || '' }))
      .filter((j: { period: string; company: string }) => j.period || j.company),
    residence: r ? { deposit: n(r.deposit), monthlyRent: n(r.monthlyRent), ownerName: r.ownerName || '', ownerRelation: r.ownerRelation || '' } : undefined,
  };
}

/** 신청서 정보·수입지출 조사표에서 채무자 칸에 덮어쓸 값 */
export function debtorFromCase(petition: any, income: any, courtCase: any) {
  const business = petition?.incomeType === 'business' || income?.incomeType === 'BUSINESS';
  const start = String(income?.salary?.employmentStartDate || '').trim();
  return filled({
    name: petition?.clientName,
    residentAddress: petition?.residentAddress,
    currentAddress: petition?.currentAddress,
    serviceAddress: courtCase?.serviceAddress || petition?.servicePlaceAddress,
    serviceRecipient: courtCase?.serviceRecipient || petition?.serviceRecipient,
    homePhone: petition?.tel,
    phone: petition?.phone && !String(petition.phone).includes('*') ? petition.phone : undefined,
    refundBank: courtCase?.refundBank || petition?.refundBank,
    refundAccount: courtCase?.refundAccount || petition?.refundAccount,
    employmentType: business ? ('영업소득자' as const) : undefined,
    workplaceName: petition?.companyName || income?.salary?.employerName || income?.business?.businessName,
    workplaceAddress: petition?.companyAddress,
    jobTitle: income?.salary?.jobTitle,
    tenureYearsMonths: start ? `${start} ~ 현재` : undefined,
  });
}

/** 신청서 정보에 저장된 대리인 정보 */
export function lawyerFromCase(petition: any) {
  return filled({
    firmName: petition?.firmName,
    lawyerName: petition?.lawyerName,
    address: petition?.firmAddress,
    phone: petition?.firmPhone,
    fax: petition?.firmFax,
    email: petition?.firmEmail,
  });
}
