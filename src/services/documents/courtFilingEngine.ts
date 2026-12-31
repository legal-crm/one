/**
 * courtFilingEngine.ts
 * 대법원 전자소송 개인회생 표준 서식 데이터 바인딩 및 법적 인가요건/비용 산정 엔진
 * (실무 분할형 및 대법원/대전/강릉/청주 4대 관할법원 제출목록 전수 분석 기반)
 */

import type { ConsultRequest, CrmClientExtension, FinancialProfile } from '../../types';
import type { RepaymentCreditor } from '../repayment/repaymentTypes';
import { normalizeAnnexType } from '../repayment/repaymentTypes';
import { MEDIAN_INCOME_100_2026, MIN_LIVING_EXPENSE_60_2026 } from '../repayment/repaymentConstants2026';
import { calcCourtFees, DELIVERY_UNIT_FEE_KRW, INJUNCTION_STAMP_FEE_KRW, ELECTRONIC_STAMP_DISCOUNT } from '../court/courtFees';
import { getOfficeProfile } from '../lawyer/officeProfile';
import { applyDocRules, deriveDocFacts } from './docRules';
import { assetsFromPropertyList, debtorFromCase, lawyerFromCase, statementFromCase } from './courtFilingSources';
export { fullCaseNo } from '../court/caseNo';

// 법원 송달료 1회분 — 퀵독·전자계약과 같은 단일 상수 사용 (이전: 5,500원으로 불일치)
export const COURT_SERVICE_FEE_UNIT = DELIVERY_UNIT_FEE_KRW;

// 4대 관할법원 구분
export type CourtJurisdiction = 'NATIONWIDE' | 'GANGNEUNG' | 'DAEJEON' | 'CHEONGJU';

// 관할 법원 메타데이터
export interface CourtJurisdictionMeta {
  id: CourtJurisdiction;
  title: string;
  subTitle: string;
  appliedDate: string;
  courtNames: string[];
  hwpFileName: string;
  downloadUrl: string;
  specialNotice: string;
  accountStatementsPeriodYears: number; // 계좌거래내역 기간 (1년 or 2년)
  hasSpecialFamilyReq: boolean; // 가족서류(배우자/부모/자녀) 필수 여부
  hasCreditEducationReq: boolean; // 신용교육 이수증 필수 여부
}

export const COURT_JURISDICTIONS: Record<CourtJurisdiction, CourtJurisdictionMeta> = {
  NATIONWIDE: {
    id: 'NATIONWIDE',
    title: '서울·수원 등 전국 공통 (12개 법원)',
    subTitle: '개인회생 및 면책신청사건의 처리에 관한 예규(재민 2005-1) 일부개정예규 (2022.9.1. 시행)',
    appliedDate: '2022. 9. 1. 시행',
    courtNames: ['서울회생법원', '의정부지방법원', '인천지방법원', '수원회생법원', '춘천지방법원', '대구지방법원', '부산회생법원', '울산지방법원', '창원지방법원', '광주지방법원', '전주지방법원', '제주지방법원'],
    hwpFileName: '개인회생_자료제출목록_개정.hwp',
    downloadUrl: '/templates/court/court_submission_nationwide.hwp',
    specialNotice: '가족관계증명서, 혼인관계증명서, 주민등록등본은 신청인 외 제3자의 주민등록번호 뒷자리가 표기되지 않은 것을 제출합니다. (본인은 전체 표기)',
    accountStatementsPeriodYears: 1,
    hasSpecialFamilyReq: false,
    hasCreditEducationReq: false
  },
  GANGNEUNG: {
    id: 'GANGNEUNG',
    title: '춘천지방법원 강릉지원',
    subTitle: '춘천지방법원 강릉지원 개인회생 전용 자료제출목록 (별지 서식)',
    appliedDate: '강릉지원 시행',
    courtNames: ['춘천지방법원 강릉지원'],
    hwpFileName: '[개인회생]_춘천지방법원 강릉지원_자료제출목록.hwp',
    downloadUrl: '/templates/court/court_submission_gangneung.hwp',
    specialNotice: '※ 주의: 채무자 등본상 배우자 미등재 시 배우자의 주민등록초본[주소변동내역 전체 및 개명 포함]을 필수 추가제출해야 합니다. 무상거주 시 소유자 확인 서류 필수.',
    accountStatementsPeriodYears: 1,
    hasSpecialFamilyReq: true,
    hasCreditEducationReq: false
  },
  DAEJEON: {
    id: 'DAEJEON',
    title: '대전지방법원 (2023.10.16 시행)',
    subTitle: '대전지방법원 개인회생사건 필수제출목록 (2023년 10월 16일 시행 개정본)',
    appliedDate: '2023. 10. 16. 시행',
    courtNames: ['대전지방법원'],
    hwpFileName: '개인회생사건_필수제출목록(2023년10월16일_시행)_대전지방법원.hwp',
    downloadUrl: '/templates/court/court_submission_daejeon.hwp',
    specialNotice: '※ 필수 요건: ① 과거 2년간 전 금융기관 계좌거래내역 제출 ② 11번 가족 관련 서류(배우자·전배우자·부모·자녀 초본 및 5년치 세목별과세증명서 전국단위) 필수 ③ 신용교육원 온라인 수료 이수증 제출 필수.',
    accountStatementsPeriodYears: 2,
    hasSpecialFamilyReq: true,
    hasCreditEducationReq: true
  },
  CHEONGJU: {
    id: 'CHEONGJU',
    title: '청주지방법원 (2022.8.30 시행)',
    subTitle: '청주지방법원 개인회생 자료제출목록 (2022년 8월 30일부터 시행 개정본)',
    appliedDate: '2022. 8. 30. 시행',
    courtNames: ['청주지방법원'],
    hwpFileName: '개인회생_자료제출목록_개정_2022년8월30일부터_청주.hwp',
    downloadUrl: '/templates/court/court_submission_cheongju.hwp',
    specialNotice: '청주지방법원 개인회생 전담재판부 개정 지침 준용. 소득 및 주거 소명자료 완비 필수.',
    accountStatementsPeriodYears: 1,
    hasSpecialFamilyReq: false,
    hasCreditEducationReq: false
  }
};

// 법원 이름으로부터 관할 권역 감지
export function detectCourtJurisdiction(courtName: string): CourtJurisdiction {
  if (courtName.includes('강릉')) return 'GANGNEUNG';
  if (courtName.includes('대전')) return 'DAEJEON';
  if (courtName.includes('청주')) return 'CHEONGJU';
  return 'NATIONWIDE';
}

// 5대 변제계획안 필수 특약문구 인터페이스
export interface SpecialClauseItem {
  id: string;
  title: string;
  content: string;
  isSelected: boolean;
}

// 기본 5대 특약 문구
export const DEFAULT_SPECIAL_CLAUSES: SpecialClauseItem[] = [
  {
    id: 'clause-job',
    title: '이직 등 신고의무',
    content: '채무자는 변제기간 중 이직, 전직, 퇴직, 급여의 변동 또는 기타 수입에 중대한 변동이 발생한 때에는 지체 없이 회생위원에게 그 사실을 서면으로 신고하고 관련 소득 증빙자료를 제출하여야 한다.',
    isSelected: true
  },
  {
    id: 'clause-asset',
    title: '재산목록 제출 의무',
    content: '채무자는 변제계획인가결정일로부터 변제계획 수행이 완료될 때까지 매년 정기적으로(또는 회생위원의 요구가 있을 때) 재산상태 및 소득 변동내역에 관한 자료를 회생위원에게 제출하여야 한다.',
    isSelected: true
  },
  {
    id: 'clause-mod',
    title: '변제계획안의 수정허가신청 등',
    content: '채무자는 예측하지 못한 소득의 감소, 질병 또는 불가피한 재해 등으로 인하여 변제계획을 수행할 수 없는 중대한 사유가 발생한 때에는 법원에 변제계획의 변경허가를 신청할 수 있다.',
    isSelected: true
  },
  {
    id: 'clause-audit',
    title: '수시자료 제출 의무',
    content: '회생위원이 채무자의 변제계획 수행상황을 감독하기 위하여 필요하다고 인정하는 경우, 채무자는 금융거래내역서 및 신용정보조회서 등 관련 자료를 지체 없이 제출하여야 한다.',
    isSelected: false
  },
  {
    id: 'clause-stay',
    title: '강제집행 등의 효력',
    content: '변제계획인가결정이 있는 때에는 개인회생채권에 기하여 개인회생재단에 속하는 재산에 대하여 행하여진 강제집행·가압류 또는 가처분은 그 효력을 잃는다.',
    isSelected: true
  }
];

// 대법원/법원별 자료제출목록 항목 정의
export interface EvidenceSubmissionItem {
  id: string;
  categoryNumber: number;
  categoryTitle: string;
  name: string;
  isSubmitted: boolean;
  unsubmittedReason: string;
  isCreditRehabSubmission?: boolean;
  noticeText?: string;
  isRequired?: boolean;
}

// 12개월 급여/공제 내역 인터페이스
export interface MonthlyIncomeLedgerRow {
  monthLabel: string;
  baseSalary: number;
  bonus: number;
  incomeTax: number;
  localTax: number;
  healthInsurance: number;
  nationalPension: number;
  employmentInsurance: number;
  longTermCare: number;
}

// 집행/중지명령 대상 사건
export interface StayExecutionCase {
  id: string;
  creditorName: string;
  courtName: string;
  caseType: '채권압류및추심' | '채권압류및전부' | '가압류' | '부동산경매' | '유체동산압류' | '기타';
  caseNumber: string;
  thirdPartyDebtor: string;
  seizureTarget: string;
  servedDate?: string;
  isConfirmed?: boolean;
}

// 종합 전자소송 서식 바인딩 데이터 모델
export interface CourtFilingMasterData {
  courtJurisdiction: CourtJurisdiction;

  // 1. 기본 인적사항 및 대리인
  debtor: {
    name: string;
    residentNumber: string;
    residentAddress: string;
    currentAddress: string;
    serviceAddress: string;
    serviceRecipient: string;
    phone: string;
    homePhone: string;
    refundBank: string;
    refundAccount: string;
    applicationType: '주채무자' | '보증채무자' | '연대채무자' | '배우자';
    employmentType: '급여소득자' | '영업소득자';
    hasAdditionalIncome: boolean;
    workplaceName: string;
    workplaceAddress: string;
    workplacePhone: string;
    workplaceCeo: string;
    jobTitle: string;
    tenureYearsMonths: string;
    sealImageUrl?: string;
  };
  lawyer: {
    firmName: string;
    lawyerName: string;
    address: string;
    phone: string;
    fax: string;
    email: string;
    sealImageUrl?: string;
  };
  court: {
    courtName: string;
    caseYear: string;
    caseType: string;
    caseNumber: string;
    applicationDate: string;
    firstRepaymentDate: string;
  };
  
  // 2. 비용 계산
  fees: {
    mainStamp: number;
    prohibitionStamp: number;
    stayStamp: number;
    totalStamp: number;
    mainServiceFee: number;
    prohibitionServiceFee: number;
    stayServiceFee: number;
    totalServiceFee: number;
    trusteeFee: number;
    totalCost: number;
    formulaText: string;
  };

  // 3. 변제계획 요약 및 인가요건 검증
  repaymentSummary: {
    monthlyNetIncome: number;
    householdSize: number;
    medianIncomeAmount: number;
    medianIncomeRatio: number;
    monthlyLivingCost: number;
    additionalLivingCost: number;
    monthlyDisposableIncome: number;
    repaymentMonths: number;
    totalRepaymentAmount: number;
    liquidationValue: number;
    repaymentRatio: number;
    repaymentType: '원금변제' | '원리금변제';
    isExternalTrustee: boolean;
    hasGarnishment: boolean;
    
    // 제614조 제2항 제3호 최저변제액 요건
    statutoryMinimumAmount: number;
    meetsStatutoryMinimum: boolean;
    statutoryWarningMessage: string | null;

    // H-10: 변제계획 편집기(repaymentCalculationEngine) 결과를 그대로 쓴다
    /** true면 월 변제금·총 변제예정액·청산가치·현재가치가 저장된 변제계획안 값 (작성기에서 다시 계산하지 않음) */
    fromPlan?: boolean;
    /** 변제예정액의 현재가치 (라이프니츠, 엔진 계산값) */
    presentValue?: number;
    /** 총 채무액 (채권자목록 합계) */
    totalDebtAmount?: number;
    /** 우선권 채권 2단계 분할 변제 여부 */
    isTwoStage?: boolean;
  };

  // 4. 회생위원 계좌 및 5대 특약
  trusteeAccount: {
    bank: string;
    accountNumber: string;
  };
  specialClauses: SpecialClauseItem[];

  // 5. 채권자 및 부속서류 대상
  creditors: RepaymentCreditor[];
  annexFlags: {
    hasSecured: boolean;
    hasDisputed: boolean;
    hasAssignment: boolean;
    hasGuaranty: boolean;
  };
  disputedCreditors: RepaymentCreditor[];
  assignmentCreditors: RepaymentCreditor[];
  guarantyCreditors: RepaymentCreditor[];

  // 6. 재산 상세 (7종)
  assets: {
    cash: number;
    bankAccounts: { bankName: string; accountNumber: string; balance: number }[];
    bankDeduction: number;
    insurance: { companyName: string; policyNumber: string; refundAmount: number }[];
    insuranceDeduction: number;
    vehicle: { modelYear: string; estimatedValue: number; securedLoan: number; netValue: number };
    leaseDeposit: { address: string; deposit: number; monthlyRent: number; exemptDeposit: number; netValue: number };
    realEstate: { address: string; area: string; marketValue: number; mortgage: number; netValue: number };
    severancePay: { company: string; amount: number; exemptAmount: number; netValue: number };
    /** 사업용 설비·대여금·매출금 (청산가치 반영액) */
    business: { kind: 'equipment' | 'loan_receivable' | 'sales_receivable'; name: string; amount: number }[];
    /** 주식·가상자산 등 기타 금융자산 */
    others: { label: string; amount: number }[];
    /** 제383조 제2항 면제재산 신청액 */
    otherExempt: number;
  };

  // 7. 중지명령 사건 목록 (N건)
  stayCases: StayExecutionCase[];

  // 8. 12개월 급여 명세표
  monthlyLedger: MonthlyIncomeLedgerRow[];
  ledgerTotals: {
    annualTotalIncome: number;
    annualTotalDeductions: number;
    annualNetIncome: number;
    monthlyAverageIncome: number;
  };

  // 9. 진술서 및 사유
  statement: {
    education: string;
    maritalHistory: string;
    housingType: '신청인 소유' | '사택 또는 기숙사' | '임차(전월세) 주택' | '친족 소유 무상거주' | '친족 이외 무상거주' | '기타';
    housingDetail: string;
    housingStartDate: string;
    hasLitigationOrSeizure: boolean;
    debtCauses: string[];
    detailedReasonEssay: string;
    /** 과거 경력 (최근부터) */
    jobs?: { period: string; company: string; position: string }[];
    /** 현재 주거의 보증금·월세·소유자 */
    residence?: { deposit: number; monthlyRent: number; ownerName: string; ownerRelation: string };
  };

  // 10. 법원별 자료제출목록
  evidenceList: EvidenceSubmissionItem[];
}

/**
 * 4대 관할법원별 자료제출목록 생성
 */
export function getEvidenceListForJurisdiction(jurisdiction: CourtJurisdiction): EvidenceSubmissionItem[] {
  const commonItems: EvidenceSubmissionItem[] = [
    { id: 'ev-1', categoryNumber: 1, categoryTitle: '1. 인적 사항 및 주거 관련 서류', name: '가족관계증명서 (상세증명서)', isSubmitted: false, unsubmittedReason: '', isRequired: true },
    { id: 'ev-2', categoryNumber: 1, categoryTitle: '1. 인적 사항 및 주거 관련 서류', name: '혼인관계증명서 (상세증명서)', isSubmitted: false, unsubmittedReason: '', isRequired: true },
    { id: 'ev-3', categoryNumber: 1, categoryTitle: '1. 인적 사항 및 주거 관련 서류', name: '주민등록초본 [주소변동내역 전체 및 개명사항 포함]', isSubmitted: false, unsubmittedReason: '', isRequired: true },
    { id: 'ev-4', categoryNumber: 1, categoryTitle: '1. 인적 사항 및 주거 관련 서류', name: '주민등록등본', isSubmitted: false, unsubmittedReason: '', isRequired: true },
    { id: 'ev-5', categoryNumber: 2, categoryTitle: '2. 재산 및 소득 관련 서류 - 주거지', name: '임대차계약서 사본 또는 무상거주사실확인서', isSubmitted: false, unsubmittedReason: '', isRequired: true },
    { id: 'ev-6', categoryNumber: 2, categoryTitle: '2. 재산 및 소득 관련 서류 - 주거지', name: '부동산등기사항전부증명서 (임차/소유 주택)', isSubmitted: false, unsubmittedReason: '' },
    { id: 'ev-7', categoryNumber: 3, categoryTitle: '3. 재산 및 소득 관련 서류 - 과세증명서', name: '지방세 세목별 과세증명서 (과거 5년치 전국단위)', isSubmitted: false, unsubmittedReason: '', isRequired: true },
    { id: 'ev-8', categoryNumber: 4, categoryTitle: '4. 재산 및 소득 관련 서류 - 자동차', name: '자동차등록원부 (갑/을구) 및 시가확인자료', isSubmitted: false, unsubmittedReason: '' },
    { id: 'ev-9', categoryNumber: 5, categoryTitle: '5. 재산 및 소득 관련 서류 - 재산처분', name: '과거 2년 내 처분한 부동산·자동차 등 매매계약서', isSubmitted: false, unsubmittedReason: '' },
    { id: 'ev-10', categoryNumber: 6, categoryTitle: '6. 재산 및 소득 관련 서류 - 보험', name: '한국신용정보원 보험가입내역조회서 및 예상해약환급금증명서', isSubmitted: false, unsubmittedReason: '', isRequired: true },
    { id: 'ev-11', categoryNumber: 7, categoryTitle: '7. 재산 및 소득 관련 서류 - 소득', name: '급여명세서(최근 1년), 근로소득원천징수영수증, 재직증명서', isSubmitted: false, unsubmittedReason: '', isRequired: true },
    { id: 'ev-12', categoryNumber: 8, categoryTitle: '8. 재산 및 소득 관련 서류 - 계좌 등', name: jurisdiction === 'DAEJEON' ? '과거 2년간 모든 은행계좌 거래내역서 (금융결제원 어카운트인포)' : '과거 1년간 모든 은행계좌 거래내역서 (금융결제원 어카운트인포)', isSubmitted: false, unsubmittedReason: '', isRequired: true },
    { id: 'ev-13', categoryNumber: 9, categoryTitle: '9. 재산 및 소득 관련 서류 - 이혼', name: '재판상 이혼 시 판결문·조정조서 및 확정증명원 (해당 시)', isSubmitted: false, unsubmittedReason: '' },
    { id: 'ev-14', categoryNumber: 10, categoryTitle: '10. 신용회복위원회, 한국자산관리공사 등 유관기관', name: '사적 채무조정(신복위/캠코) 열람서류 또는 신용상담보고서', isSubmitted: false, unsubmittedReason: '', isCreditRehabSubmission: false }
  ];

  if (jurisdiction === 'DAEJEON') {
    return [
      ...commonItems,
      {
        id: 'ev-daejeon-edu',
        categoryNumber: 10,
        categoryTitle: '10. 유관기관 서류 및 필수 신용교육',
        name: '★ 신용교육원(educredit.or.kr) 온라인 동영상 수료 이수증 (대전지법 필수)',
        isSubmitted: false,
        unsubmittedReason: '',
        isRequired: true,
        noticeText: '대전지방법원 지침: 교육 수료 후 이수증을 개인파산·회생 채권자집회기일 전까지 반드시 제출'
      },
      {
        id: 'ev-daejeon-family',
        categoryNumber: 11,
        categoryTitle: '11. 가족 관련 서류 (대전지방법원 필수)',
        name: '★ 배우자(2년 내 전배우자 포함), 부모, 자녀의 주민등록초본 (주소변동 전체 포함)',
        isSubmitted: false,
        unsubmittedReason: '',
        isRequired: true
      },
      {
        id: 'ev-daejeon-family-tax',
        categoryNumber: 11,
        categoryTitle: '11. 가족 관련 서류 (대전지방법원 필수)',
        name: '★ 배우자, 부모, 자녀의 지방세 세목별 과세증명서 (과거 5년치 전국단위)',
        isSubmitted: false,
        unsubmittedReason: '',
        isRequired: true
      }
    ];
  }

  if (jurisdiction === 'GANGNEUNG') {
    return commonItems.map(item => {
      if (item.id === 'ev-4') {
        return {
          ...item,
          name: '주민등록등본 ↳ (※채무자 등본상 배우자 미등재시 배우자 주민초본[주소변동 전체] 필수 추가)',
          noticeText: '춘천지법 강릉지원 별지 예규: 배우자 분리 세대 시 배우자 초본 의무 제출'
        };
      }
      return item;
    });
  }

  return commonItems;
}

/**
 * 자료제출목록 항목 ↔ 3단계 서류 체크리스트 항목 (DP-4)
 * 체크리스트에서 승인된 서류만 '제출'로 표시한다. 이전: 모든 항목이 '제출'로 미리 체크돼 있었다.
 */
export const EVIDENCE_TO_CHECKLIST: Record<string, { ids: string[]; mode: 'all' | 'any' }> = {
  'ev-1': { ids: ['rs-p1-3'], mode: 'all' },
  'ev-2': { ids: ['rs-p1-4'], mode: 'all' },
  'ev-3': { ids: ['rs-p1-2'], mode: 'all' },
  'ev-4': { ids: ['rs-p1-1'], mode: 'all' },
  'ev-5': { ids: ['rs-p2-10', 'rs-p2-11'], mode: 'any' },
  'ev-6': { ids: ['rs-p2-12'], mode: 'all' },
  'ev-7': { ids: ['rs-p1-8'], mode: 'all' },
  'ev-8': { ids: ['rs-p1-9'], mode: 'all' },
  'ev-9': { ids: ['rs-p2-24'], mode: 'all' },
  'ev-10': { ids: ['rs-p2-2', 'rs-p2-3'], mode: 'all' },
  'ev-11': { ids: ['rs-p2-13', 'rs-p2-15', 'rs-p2-17', 'rb-p2-1', 'rb-p2-5'], mode: 'any' },
  'ev-12': { ids: ['rs-p2-1', 'rs-p2-7', 'rs-p2-28', 'rs-p2-29', 'rs-p2-30', 'rs-p2-31', 'rs-p2-32'], mode: 'all' },
  'ev-14': { ids: ['rs-p2-26'], mode: 'all' },
};

/** 관할을 바꿀 때 새 목록에 같은 항목의 제출 여부·사유를 옮긴다 (이전: 바꾸면 모두 초기값으로 돌아갔다) */
export function switchEvidenceJurisdiction(prev: EvidenceSubmissionItem[], jurisdiction: CourtJurisdiction): EvidenceSubmissionItem[] {
  const old = new Map(prev.map(i => [i.id, i]));
  return getEvidenceListForJurisdiction(jurisdiction).map(item => {
    const o = old.get(item.id);
    return o ? { ...item, isSubmitted: o.isSubmitted, unsubmittedReason: o.unsubmittedReason } : item;
  });
}

/**
 * 사건의 3단계 서류 상태로 자료제출목록 '제출' 여부를 채운다.
 * - 연결된 체크리스트 서류가 승인되면 제출 (any: 하나라도 / all: 해당되는 것 전부)
 * - 연결된 서류가 모두 '이 사건엔 해당 없음'이면 미제출 사유 '해당 없음'
 * - 그 밖에는 미제출·사유 빈칸 (변호사가 서식에서 직접 적는다)
 */
export function applyChecklistToEvidence(
  list: EvidenceSubmissionItem[],
  request: ConsultRequest,
  crmExt?: CrmClientExtension,
): EvidenceSubmissionItem[] {
  const st = ((crmExt as any)?.stage3DocsState || {}) as Record<string, { status?: string; override?: 'include' | 'exclude' }>;
  const docs = crmExt?.documents || [];
  const approved = (id: string) => st[id]?.status === 'APPROVED' || docs.some(d => d.id === id && (d.checked || d.reviewStatus === 'approved'));
  const overrides: Record<string, 'include' | 'exclude' | undefined> = {};
  Object.entries(st).forEach(([k, v]) => { if (v?.override) overrides[k] = v.override; });
  const allIds = Array.from(new Set(Object.values(EVIDENCE_TO_CHECKLIST).flatMap(m => m.ids)));
  const ruled = new Map(applyDocRules(allIds.map(id => ({ id, isRequired: true })), deriveDocFacts(request, crmExt), overrides).map(r => [r.item.id, r.applies]));

  return list.map(item => {
    const map = EVIDENCE_TO_CHECKLIST[item.id];
    if (!map) return item;
    const relevant = map.ids.filter(id => ruled.get(id) !== false);
    if (relevant.length === 0) return { ...item, isSubmitted: false, unsubmittedReason: '해당 없음' };
    const ok = map.mode === 'any' ? relevant.some(approved) : relevant.every(approved);
    return { ...item, isSubmitted: ok, unsubmittedReason: ok ? '' : item.unsubmittedReason };
  });
}

/**
 * 2026년 기준 가구원수별 기준중위소득표 (보건복지부 고시)
 */
// 단일 출처(repaymentConstants2026)에서 가져옴 — 이전 값(2인 421만, 3인 540만, 4인 650만 등)은 반올림된 오류값이었음
export const MEDIAN_INCOMES_2026: Record<number, number> = MEDIAN_INCOME_100_2026;
export const STATUTORY_LIVING_COST_60_2026: Record<number, number> = MIN_LIVING_EXPENSE_60_2026;

// ── 채권자(RepaymentCreditor) 실제 필드 기준 공통 헬퍼 ──
// (이전: 존재하지 않는 currentPrincipal/currentInterest/debtType/annexDocTypes 참조 →
//  금액이 0원으로 찍히거나 debtType.includes()에서 화면 오류 발생)
export const creditorPrincipal = (c: RepaymentCreditor): number => c.principal || 0;
export const creditorInterest = (c: RepaymentCreditor): number => c.interest || 0;
export const creditorTotal = (c: RepaymentCreditor): number => creditorPrincipal(c) + creditorInterest(c);
export const isCardDebt = (c: RepaymentCreditor): boolean => /카드|card/i.test(`${c.debtCauseDetail || ''} ${c.name || ''}`);
export const creditorDebtLabel = (c: RepaymentCreditor): string =>
  c.claimCause || c.debtCauseDetail || (isCardDebt(c) ? '신용카드 이용대금' : ''); // 모르면 빈칸 (이전: '대여금(신용대출)')
export const isDisputedCreditor = (c: RepaymentCreditor): boolean => Boolean(c.isDisputed) || normalizeAnnexType(c.annexDocType) === 'ANNEX_2_DISPUTED';
export const isAssignmentCreditor = (c: RepaymentCreditor): boolean => Boolean(c.isGarnished) || normalizeAnnexType(c.annexDocType) === 'ANNEX_3_ASSIGNMENT_ORDER';
/** 부속서류 4(기타): 신청인이 보증인인 채무 등. 장래구상권(보증기관)은 가지번호(4-1 등)로 적고 부속서류 4가 아니다 */
export const isGuarantyCreditor = (c: RepaymentCreditor): boolean => Boolean(c.isGuaranteedDebt) || normalizeAnnexType(c.annexDocType) === 'ANNEX_4_OTHER';
/** 채권자목록 '부속서류' 칸 표기용 번호 목록 (1 별제권부 · 2 다툼 · 3 전부명령 · 4 기타) */
export const creditorAnnexNumbers = (c: RepaymentCreditor): string[] => {
  const nums: string[] = [];
  if (c.isSecured || normalizeAnnexType(c.annexDocType) === 'ANNEX_1_SECURED') nums.push('1');
  if (isDisputedCreditor(c)) nums.push('2');
  if (isAssignmentCreditor(c)) nums.push('3');
  if (isGuarantyCreditor(c)) nums.push('4');
  return nums;
};

/**
 * 마스터 데이터 전체 재계산 함수
 */
export function recalculateMasterData(prev: CourtFilingMasterData): CourtFilingMasterData {
  const creditorCount = Math.max(1, prev.creditors.length);
  const stayCaseCount = prev.stayCases.length;

  // 1. 비용 — 퀵툴·전자계약·묶음 PDF와 같은 공용 산식 (이전: 작성기만 감액 없이 따로 계산해 금액이 달랐다)
  const fee = calcCourtFees({ caseType: 'rehab', creditorCount, withProhibition: true, withStay: stayCaseCount > 0, electronic: true });
  const discounted = (won: number) => Math.floor(won * (1 - ELECTRONIC_STAMP_DISCOUNT));
  const prohibitionStamp = discounted(INJUNCTION_STAMP_FEE_KRW);
  const stayStamp = stayCaseCount > 0 ? discounted(INJUNCTION_STAMP_FEE_KRW) : 0;
  const totalStamp = fee.stampFee;
  const mainStamp = totalStamp - prohibitionStamp - stayStamp;

  const mainServiceFee = (10 + creditorCount * 8) * COURT_SERVICE_FEE_UNIT;
  const prohibitionServiceFee = creditorCount * 2 * COURT_SERVICE_FEE_UNIT;
  const stayServiceFee = stayCaseCount > 0 ? creditorCount * 2 * COURT_SERVICE_FEE_UNIT : 0;
  const totalServiceFee = fee.deliveryFee;
  const trusteeFee = 150000;
  const totalCost = totalStamp + totalServiceFee + trusteeFee;

  const formulaText = `{${COURT_SERVICE_FEE_UNIT.toLocaleString('ko-KR')}원 × (10회 + 채권자 ${creditorCount}명 × 8회 + 금지명령 ${creditorCount}명 × 2회${stayCaseCount > 0 ? ` + 중지명령 ${creditorCount}명 × 2회` : ''})}`;

  // 2. 가용소득 및 변제액
  // 변제계획안이 있으면 그 값(엔진: 현재가치·우선권 2단계·유보 반영)을 그대로 쓴다 (H-10).
  // 이전: 작성기가 '소득 − 생계비 × 개월'로 따로 계산해 변제계획안과 금액이 달랐다.
  const rs = prev.repaymentSummary;
  const months = rs.repaymentMonths || 36;
  const monthlyDisposableIncome = rs.fromPlan
    ? rs.monthlyDisposableIncome
    : Math.max(0, rs.monthlyNetIncome - (rs.monthlyLivingCost + (rs.additionalLivingCost || 0)));
  const totalRepaymentAmount = rs.fromPlan ? rs.totalRepaymentAmount : monthlyDisposableIncome * months;

  const creditorDebt = prev.creditors.reduce((sum, c) => sum + creditorTotal(c), 0);
  const totalDebtAmount = creditorDebt || 1;
  // 변제율은 원금 대비(법원 서식 '원금의 ( )% 상당액'). 변제계획이 있으면 엔진 값 (이전: 원금+이자로 나눠 낮게 나왔다)
  const principalSum = prev.creditors.reduce((sum, c) => sum + creditorPrincipal(c), 0);
  const repaymentRatio = rs.fromPlan && rs.repaymentRatio ? rs.repaymentRatio : Math.round((totalRepaymentAmount / (principalSum || 1)) * 100);

  // 3. 제614조 제2항 제3호 인가요건 검증
  let statutoryMinimumAmount = 0;
  let meetsStatutoryMinimum = true;
  let statutoryWarningMessage: string | null = null;

  if (totalDebtAmount < 50000000) {
    statutoryMinimumAmount = Math.round(totalDebtAmount * 0.05);
    meetsStatutoryMinimum = totalRepaymentAmount > statutoryMinimumAmount;
  } else {
    statutoryMinimumAmount = Math.round((totalDebtAmount * 0.03) + 1000000);
    meetsStatutoryMinimum = totalRepaymentAmount > statutoryMinimumAmount;
  }

  if (!meetsStatutoryMinimum) {
    statutoryWarningMessage = `총변제예정액(${totalRepaymentAmount.toLocaleString()}원)이 법 제614조 제2항 제3호의 최저변제액(${statutoryMinimumAmount.toLocaleString()}원)보다 적습니다. 변제계획 편집기에서 소득·생계비·변제기간을 다시 확인해 주세요.`;
  }

  return {
    ...prev,
    fees: {
      mainStamp,
      prohibitionStamp,
      stayStamp,
      totalStamp,
      mainServiceFee,
      prohibitionServiceFee,
      stayServiceFee,
      totalServiceFee,
      trusteeFee,
      totalCost,
      formulaText
    },
    repaymentSummary: {
      ...prev.repaymentSummary,
      monthlyDisposableIncome,
      totalRepaymentAmount,
      repaymentRatio,
      statutoryMinimumAmount,
      meetsStatutoryMinimum,
      statutoryWarningMessage,
      totalDebtAmount: creditorDebt,
      // 변제계획안이 없으면 현재가치를 만들지 않는다 (이전 서식 표는 총액 × 0.92로 지어 냈음)
      presentValue: rs.fromPlan ? rs.presentValue : undefined
    }
  };
}

/**
 * CRM 데이터로부터 법원 표준 13종 서식 마스터 데이터 초기 생성
 */
export function buildCourtFilingMasterData(
  request: ConsultRequest,
  crmExt?: CrmClientExtension,
  activeLawyerName: string = ''
): CourtFilingMasterData {
  const profile: Partial<FinancialProfile> = request.financialProfile || {};
  const courtInfo = crmExt?.courtCase;
  const repaymentPlan = crmExt?.repaymentPlan;

  const debtorName = request.clientName || '신청인';
  // 미입력 항목은 빈 값으로 둔다 (이전: 가짜 주민번호·주소·전화번호로 채움)
  const residentNumber = ''; // 주민번호는 저장하지 않는다 — 출력할 때 직접 입력
  const address = crmExt?.courtStatement?.applicantAddress || '';
  const phone = request.phone && !request.phone.includes('*') ? request.phone : '';
  const office = getOfficeProfile(activeLawyerName);
  const petition: any = crmExt?.petitionInfo;
  const incomeSheet: any = (crmExt as any)?.incomeExpenseD5103;

  // 관할 법원은 기록된 값만 (이전: 없으면 '서울회생법원'을 넣어 다른 법원 사건 서식에 잘못 들어갔다). 비면 출력 전 검사가 막는다
  const courtName = courtInfo?.courtName || request.court || '';
  const courtJurisdiction = detectCourtJurisdiction(courtName);
  // 사건번호는 접수 후 부여되므로 없으면 비워둔다 (이전: 무작위 가짜 사건번호 생성)
  const caseNumber = courtInfo?.caseNumber || '';

  const today = new Date();
  const applicationDateStr = `${today.getFullYear()}. ${String(today.getMonth() + 1).padStart(2, '0')}. ${String(today.getDate()).padStart(2, '0')}`;
  
  // 제1회 납입일은 법원 개시결정·변호사가 정한 값만 (이전: 오늘+90일의 25일을 지어 넣었다)
  const firstRepayDateStr: string = (courtInfo as any)?.firstRepaymentDate || (crmExt as any)?.repaymentPlan?.firstRepaymentDate || '';

  const rawCreditors = repaymentPlan?.creditors || [];
  // 채권자는 변제계획안(부채증명서 동기화)에 입력된 것만 사용 — 없으면 빈 목록 (이전: 국민은행·신한카드 샘플)
  const creditors: RepaymentCreditor[] = rawCreditors;

  // 중지명령 대상 강제집행 사건은 CRM에 등록된 것만 (이전: 무작위 타채 번호·가상 제3채무자 '주식회사 위노스'를 확정 사건으로 생성)
  const stayCases: StayExecutionCase[] = Array.isArray((crmExt as any)?.stayCases) ? (crmExt as any).stayCases : [];

  const monthlyNetIncome = (profile.income || 0) * 10000;
  const householdSize = (profile.dependents || 0) + 1;
  const baseMedian = MEDIAN_INCOMES_2026[householdSize] || MEDIAN_INCOMES_2026[Math.min(8, Math.max(1, householdSize))] || 0;
  const monthlyLivingCost = STATUTORY_LIVING_COST_60_2026[householdSize] || Math.round(baseMedian * 0.6);

  // 12개월 급여 명세표: 실제 급여명세서 입력 전에는 빈 표 (이전: 월소득에 고정 비율을 곱한 가공 명세 12개월 생성)
  const monthlyLedger: MonthlyIncomeLedgerRow[] = Array.isArray((crmExt as any)?.monthlyIncomeLedger) ? (crmExt as any).monthlyIncomeLedger : [];
  const annualTotalIncome = monthlyLedger.reduce((sum, r) => sum + (r.baseSalary || 0) + (r.bonus || 0), 0);
  const annualTotalDeductions = monthlyLedger.reduce((sum, r) => sum + (r.incomeTax || 0) + (r.localTax || 0) + (r.healthInsurance || 0) + (r.nationalPension || 0) + (r.employmentInsurance || 0) + (r.longTermCare || 0), 0);
  const annualNetIncome = annualTotalIncome - annualTotalDeductions;
  const monthlyAverageIncome = monthlyLedger.length > 0 ? Math.round(annualNetIncome / monthlyLedger.length) : 0;

  // H-10: 변제계획 편집기에서 계산·저장한 계획안이 있으면 그 결과를 서식 요약의 원본으로 쓴다
  const plan: any = repaymentPlan;
  const planSummary: CourtFilingMasterData['repaymentSummary'] | null = plan && plan.months && plan.calculatedLiving && plan.incomeExpense
    ? {
        monthlyNetIncome: plan.incomeExpense.monthlyNetIncome || 0,
        householdSize: plan.incomeExpense.householdSize || householdSize,
        medianIncomeAmount: baseMedian,
        medianIncomeRatio: 60,
        monthlyLivingCost: plan.calculatedLiving.baseLivingExpense || 0,
        additionalLivingCost: plan.calculatedLiving.totalAdditionalExpense || 0,
        monthlyDisposableIncome: plan.monthlyRepaymentTotal || plan.calculatedLiving.actualDisposableIncome || 0,
        repaymentMonths: plan.months,
        totalRepaymentAmount: plan.totalRepaymentAmount || 0,
        liquidationValue: plan.totalLiquidationValue || 0,
        repaymentRatio: plan.totalRepaymentRate || 0,
        repaymentType: plan.interestRepaymentMode && plan.interestRepaymentMode !== 'principal_only' ? '원리금변제' : '원금변제',
        isExternalTrustee: plan.incomeExpense.trusteeType ? plan.incomeExpense.trusteeType === 'EXTERNAL' : true,
        hasGarnishment: stayCases.length > 0,
        statutoryMinimumAmount: plan.minimumRepaymentThreshold || 0,
        meetsStatutoryMinimum: plan.satisfiesMinimumRepayment !== false,
        statutoryWarningMessage: null,
        fromPlan: true,
        presentValue: plan.presentValue || 0,
        totalDebtAmount: plan.totalDebt || 0,
        isTwoStage: !!plan.isTwoStageRepayment,
      }
    : null;

  const initialData: CourtFilingMasterData = {
    courtJurisdiction,
    debtor: {
      name: debtorName,
      residentNumber,
      residentAddress: address,
      currentAddress: address,
      serviceAddress: address,
      serviceRecipient: debtorName,
      phone,
      homePhone: '',
      refundBank: '',
      refundAccount: '',
      applicationType: '주채무자',
      employmentType: '급여소득자',
      hasAdditionalIncome: false,
      workplaceName: (profile as any).companyName || '',
      workplaceAddress: '',
      workplacePhone: '',
      workplaceCeo: '',
      jobTitle: '',
      tenureYearsMonths: '',
      ...debtorFromCase(petition, incomeSheet, courtInfo)
    },
    lawyer: {
      firmName: office.firmName,
      lawyerName: activeLawyerName.replace('담당 ', ''),
      address: office.address,
      phone: office.phone,
      fax: office.fax,
      email: office.email,
      ...lawyerFromCase(petition)
    },
    court: {
      courtName,
      caseYear: caseNumber.match(/^\s*(\d{4})/)?.[1] || `${today.getFullYear()}`,
      caseType: '개회',
      caseNumber,
      applicationDate: applicationDateStr,
      firstRepaymentDate: firstRepayDateStr
    },
    fees: {
      mainStamp: 30000,
      prohibitionStamp: 2000,
      stayStamp: 2000,
      totalStamp: 34000,
      mainServiceFee: (10 * COURT_SERVICE_FEE_UNIT) + (creditors.length * 8 * COURT_SERVICE_FEE_UNIT),
      prohibitionServiceFee: creditors.length * 2 * COURT_SERVICE_FEE_UNIT,
      stayServiceFee: stayCases.length * 2 * COURT_SERVICE_FEE_UNIT,
      totalServiceFee: 0,
      trusteeFee: 150000,
      totalCost: 0,
      formulaText: ''
    },
    repaymentSummary: planSummary ?? {
      monthlyNetIncome,
      householdSize,
      medianIncomeAmount: baseMedian,
      medianIncomeRatio: 60,
      monthlyLivingCost,
      additionalLivingCost: 0,
      monthlyDisposableIncome: Math.max(0, monthlyNetIncome - monthlyLivingCost),
      repaymentMonths: (repaymentPlan as any)?.months || 36,
      totalRepaymentAmount: 0,
      liquidationValue: (profile.assetsTotal || 0) * 10000,
      repaymentRatio: 0,
      repaymentType: '원금변제',
      isExternalTrustee: true,
      hasGarnishment: stayCases.length > 0,
      statutoryMinimumAmount: 0,
      meetsStatutoryMinimum: true,
      statutoryWarningMessage: null
    },
    // 회생위원 계좌는 개시결정 후 사건별로 부여 — 임의 계좌 기재 금지
    trusteeAccount: {
      bank: '',
      accountNumber: ''
    },
    specialClauses: DEFAULT_SPECIAL_CLAUSES,
    creditors,
    annexFlags: {
      hasSecured: creditors.some(c => c.isSecured),
      hasDisputed: creditors.some(isDisputedCreditor),
      hasAssignment: creditors.some(isAssignmentCreditor) || stayCases.length > 0,
      hasGuaranty: creditors.some(isGuarantyCreditor)
    },
    disputedCreditors: creditors.filter(isDisputedCreditor),
    assignmentCreditors: creditors.filter(isAssignmentCreditor),
    guarantyCreditors: creditors.filter(isGuarantyCreditor),
    // 재산목록(D5102) 저장 자료. 없으면 0원·빈 항목 (이전: 아반떼 차량·삼성생명 보험·임차보증금·퇴직금 등 가공 재산)
    assets: assetsFromPropertyList((crmExt as any)?.propertyListD5102, crmExt?.courtStatement?.residence),
    stayCases,
    monthlyLedger,
    ledgerTotals: {
      annualTotalIncome,
      annualTotalDeductions,
      annualNetIncome,
      monthlyAverageIncome
    },
    // 진술서는 의뢰인·변호사가 작성한 내용만 (이전: 학력·주거·채무경위 문장을 가공해 채움)
    statement: statementFromCase(crmExt?.courtStatement, repaymentPlan?.debtGrowthReasons, stayCases.length > 0),
    evidenceList: applyChecklistToEvidence(getEvidenceListForJurisdiction(courtJurisdiction), request, crmExt)
  };

  return recalculateMasterData(initialData);
}
