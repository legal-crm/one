import type { DebtCertificateOrder, RepaymentPlanData } from './services/repayment/repaymentTypes';
import type { BankruptcyFullCaseData } from './types/bankruptcyTypes';
import type { FamilyMemberItem } from './types/incomeExpenseTypes';

export interface Client {
  id: string;
  name: string;
  phone: string;
  createdAt: string;
  consentFlag: boolean;
}

export interface FinancialProfile {
  clientId?: string;
  name?: string;
  selectedCourt?: string;
  workplaceCourt?: string;
  otherDependents?: number;
  income: number;      // Monthly income in ten thousand KRW (만 원)
  debtTotal: number;   // Total debt in ten thousand KRW (만 원)
  assetsTotal: number; // Total assets in ten thousand KRW (만 원)
  dependents: number;  // Number of dependents (명)
  maritalStatus: 'SINGLE' | 'MARRIED' | 'DIVORCED' | 'single' | 'married' | 'divorced' | 'divorced_receiving' | 'divorced_sending' | string;
  debtTypes: {
    banks: number;
    cards: number;
    personals: number;
    recentLoans: number; // Recent high-risk loans (최근 대출)
    coinCrypto: number;  // Cod/Coin/Stock losses (코인/주식 손실)
  };
  riskFlags: string[]; // ['최근 1년 이내 대출 과다', '사행성 채무(코인/토토)', '소득 대비 과다 채무']
  
  // New Individual Rehabilitation Fields
  jobType?: 'SALARIED' | 'BUSINESS' | 'DAILY' | 'FREELANCER' | string;
  companyName?: string;
  companyNameMasked?: string;
  employmentDate?: string;
  residenceRegion?: string;
  spouseAsset?: number;
  spouseIncome?: number;
  hasRecentJobChange?: boolean;
  rentalDeposit?: number;
  debtCause?: 'LIVING' | 'BUSINESS' | 'INVESTMENT' | 'GUARANTEE' | 'GAMBLING' | 'OTHER' | string;
  harassmentLevel?: 'CALL' | 'LETTER' | 'LAWSUIT' | 'SEIZURE' | 'NONE';
  creditorCount?: number;
  speculativeLoss?: number; // 1년 이내 투자 손실 (만 원 단위)
  gamblingLoss?: number;    // 1년 이내 도박 채무 (만 원 단위)
  legalActions?: string[];
  retirementPensionType?: 'pension' | 'none' | 'unknown';
  retirementPay?: number;   // 예상 퇴직금 (만 원 단위)
  priorityDebt?: number;    // 우선변제채무 (만 원 단위)

  // ── 챗봇 수집 항목 완전 동기화 필드 ──
  age?: number;             // 나이 (3년 미만 단축 검토 확인용)
  gender?: 'male' | 'female'; // 성별
  employmentType?: 'salary' | 'business' | 'freelancer' | 'both' | 'none' | 'daily'; // 고용 형태
  minorChildren?: number;   // 미성년 자녀 수
  childSupportReceived?: number; // 양육비 수령액 (이혼 시)
  childSupportPaid?: number;     // 양육비 지급액 (이혼 시)
  rentCost?: number;        // 월세 (만 원)
  depositLoan?: number;     // 보증금 대출 (만 원)
  medicalCost?: number;     // 월 의료비 (만 원)
  educationCost?: number;   // 월 교육비 (만 원)
  specialEducationCost?: number; // 월 특수교육비 (만 원)
  myAssets?: number;        // 본인 재산 총액 (만 원)
  specialCondition?: 'none' | 'basic_recipient' | 'severe_disability' | 'elderly' | 'single_parent' | 'rent_fraud'; // 3년 미만 단축 검토
  /** '중증 장애' 답을 변호사에게 보내는 별도 동의 시각 (민감정보) */
  sensitiveConsentAt?: string;
  monthlyFixedExpenses?: number; // 월 고정지출 (통신비, 보험료 등)
  address?: string;         // 거주지 주소
  workLocation?: string;    // 근무지/사업장 주소
  clientName?: string;      // 고객명
  clientPhone?: string;     // 연락처
  housingContractHolder?: 'self' | 'spouse' | 'others'; // 주택 계약 명의자
  housingType?: 'rent' | 'jeonse' | 'owned' | 'free' | 'dormitory'; // 거주 형태
  clientNote?: string;     // 의뢰인 추가 메모/특이사항 (변호사에게만 표시)
  clientNotes?: string[];   // 의뢰인 전달 사항 다중 메모 리스트
  debts?: Array<{ creditor: string; amount: number; type: string }>; // 개별 채무 내역 리스트
  assets?: Array<any>; // 개별 자산 목록
  childSupportCost?: number; // 양육비 비용 (만 원 단위)
  monthlyIncome?: number;    // 월 소득 별칭 (호환성)
  totalDebt?: number;        // 총 채무 별칭 (호환성)
  phone?: string;            // 연락처 별칭 (호환성)
  incomeType?: string;       // 소득 유형 별칭 (호환성)
  
  // ── 가족관계 정밀 분석 & 추가생계비 확장 필드 (매뉴얼 3-5 실무 반영) ──
  familyMembers?: FamilyMemberItem[]; // 개별 가족 구성원 리스트 (자녀, 부모 등)
  isSeparated?: boolean;              // 기혼 시 별거 여부
  spouseIsWorking?: boolean;          // 배우자 경제활동 여부
  nonCohabitingMinorChildren?: number;// 비동거 중인 미성년 자녀 수
  cohabitingFather?: boolean;         // 부(아버지) 동거 여부
  cohabitingMother?: boolean;         // 모(어머니) 동거 여부
  cohabitingSpouse?: boolean;         // 배우자 동거 여부
  supportParents?: boolean;           // 부모 실질 부양 여부
  extraExpensesList?: Array<{         // 추가생계비 5종 사유별 상세 항목
    id: string;
    category: 'living' | 'housing' | 'medical' | 'education' | 'other';
    categoryLabel: string;
    amount: number;                   // 만 원 단위
    reason: string;                   // 추가지출 사유
  }>;
}

export type RequestType = 'direct' | 'open' | 'direct_multi';
export type ConsultStatus = 
  | 'requested' | 'responding' | 'comparing' | 'counseling' | 'closed' | 'cancelled'
  | 'contracted' | 'document' | 'filed' | 'commenced' | 'repaying' | 'discharged';

// ── CRM 업그레이드 타입 ──

// 8단계 진행 파이프라인
export type CrmStatus = 
  | 'requested'    // 📋 상담 신청
  | 'consulting'   // 📞 초기 상담
  | 'contracted'   // 📝 수임 계약
  | 'document'     // 📂 서류 수집
  | 'filed'        // ⚖️ 법원 접수
  | 'commenced'    // 🔍 개시 결정
  | 'repaying'     // 💰 변제 진행
  | 'discharged'   // ✅ 면책/종결
  | 'cancelled';   // 🚫 의뢰인 취소

export const CRM_STATUS_CONFIG: Record<CrmStatus, { label: string; emoji: string; color: string; bgColor: string; borderColor: string }> = {
  requested:   { label: '상담 신청', emoji: '📋', color: 'text-blue-400',    bgColor: 'bg-blue-500/10',    borderColor: 'border-blue-500/20' },
  consulting:  { label: '초기 상담', emoji: '📞', color: 'text-yellow-400',  bgColor: 'bg-yellow-500/10',  borderColor: 'border-yellow-500/20' },
  contracted:  { label: '수임 계약', emoji: '📝', color: 'text-orange-400',  bgColor: 'bg-orange-500/10',  borderColor: 'border-orange-500/20' },
  document:    { label: '서류 수집', emoji: '📂', color: 'text-purple-400',  bgColor: 'bg-purple-500/10',  borderColor: 'border-purple-500/20' },
  filed:       { label: '법원 접수', emoji: '⚖️', color: 'text-red-400',     bgColor: 'bg-red-500/10',     borderColor: 'border-red-500/20' },
  commenced:   { label: '개시 결정', emoji: '🔍', color: 'text-amber-400',   bgColor: 'bg-amber-500/10',   borderColor: 'border-amber-500/20' },
  repaying:    { label: '변제 진행', emoji: '💰', color: 'text-emerald-400', bgColor: 'bg-emerald-500/10', borderColor: 'border-emerald-500/20' },
  discharged:  { label: '면책/종결', emoji: '✅', color: 'text-slate-500',   bgColor: 'bg-slate-500/10',   borderColor: 'border-slate-500/20' },
  cancelled:   { label: '의뢰인 취소', emoji: '🚫', color: 'text-red-500',    bgColor: 'bg-red-500/10',     borderColor: 'border-red-500/20' },
};

// ── 이탈 사유 (Drop-off Reason) ──

export const DROP_OFF_REASONS = [
  '비용 부담',
  '타 사무소 선택',
  '연락 두절',
  '자격 미달 (면책불허가 사유)',
  '본인 의사 취소',
  '시기 미정',
  '기타',
] as const;

export type DropOffReason = typeof DROP_OFF_REASONS[number];

// ── 사건 유형 (Case Type) ──

export const CASE_TYPES = ['개인회생', '파산', '새출발기금', '신용회복'] as const;
export type CaseType = typeof CASE_TYPES[number] | 'individual_rehab' | 'rehab' | 'bankruptcy' | 'individual_bankruptcy' | 'workout' | 'reset';

// ── 직업 유형 ──

export const JOB_TYPES = ['직장인', '개인사업자', '법인사업자', '프리랜서', '무직'] as const;

// ── 주거 형태 ──

export const HOUSING_TYPES = ['자가', '전세', '월세', '무상거주'] as const;
export const HOUSING_DETAILS = ['아파트', '빌라', '단독주택', '오피스텔', '기타'] as const;

// ── 자산 유형 ──

export const ASSET_TYPES = ['자동차', '부동산', '토지', '예금/적금', '주식/가상화폐', '보험', '기타'] as const;
export const ASSET_OWNERS = ['본인', '배우자', '배우자 공동명의'] as const;

// ── 유입 채널 (Intake Channel) ──

export type IntakeChannel =
  | 'mykim'       // 마이김변 플랫폼
  | 'naver_ad'    // 네이버 검색광고
  | 'blog'        // 블로그/콘텐츠
  | 'youtube'     // 유튜브
  | 'lawtalk'     // 로톡
  | 'referral'    // 지인 소개
  | 'phone'       // 전화 문의
  | 'visit'       // 방문 상담
  | 'repeat'      // 기존 의뢰인 재의뢰
  | 'portal_search' // 포털 검색
  | 'db_purchase' // DB 구매/제휴
  | 'landing_cpa' // 랜딩/CPA 제휴
  | 'other';      // 기타

export const INTAKE_CHANNEL_CONFIG: Record<IntakeChannel, { label: string; emoji: string; color: string; bgColor: string }> = {
  mykim:         { label: '마이김변',     emoji: '🏠', color: 'text-brand',       bgColor: 'bg-brand/10' },
  naver_ad:      { label: '네이버 광고',  emoji: '🔍', color: 'text-emerald-500', bgColor: 'bg-emerald-500/10' },
  blog:          { label: '블로그',       emoji: '📝', color: 'text-sky-500',     bgColor: 'bg-sky-500/10' },
  youtube:       { label: '유튜브',       emoji: '▶️', color: 'text-red-500',     bgColor: 'bg-red-500/10' },
  lawtalk:       { label: '로톡',         emoji: '⚖️', color: 'text-indigo-500',  bgColor: 'bg-indigo-500/10' },
  referral:      { label: '지인 소개',    emoji: '🤝', color: 'text-amber-500',   bgColor: 'bg-amber-500/10' },
  phone:         { label: '전화 문의',    emoji: '📞', color: 'text-teal-500',    bgColor: 'bg-teal-500/10' },
  visit:         { label: '방문 상담',    emoji: '🚶', color: 'text-purple-500',  bgColor: 'bg-purple-500/10' },
  repeat:        { label: '재의뢰',       emoji: '🔄', color: 'text-orange-500',  bgColor: 'bg-orange-500/10' },
  portal_search: { label: '포털 검색',    emoji: '🌐', color: 'text-blue-500',    bgColor: 'bg-blue-500/10' },
  db_purchase:   { label: 'DB 구매/제휴', emoji: '📥', color: 'text-violet-500',  bgColor: 'bg-violet-500/10' },
  landing_cpa:   { label: '랜딩/CPA',     emoji: '🎯', color: 'text-fuchsia-500', bgColor: 'bg-fuchsia-500/10' },
  other:         { label: '기타',         emoji: '📌', color: 'text-slate-500',   bgColor: 'bg-slate-500/10' },
};

// ── 수임료 분납 관리 ──

export interface FeeInstallment {
  id: string;
  round: number;
  /** 금액. 단위는 amountUnit (없으면 과거 데이터 — feeAmountWon()이 10,000 미만을 만원으로 간주) */
  amount: number;
  amountUnit?: 'won' | 'manwon';
  dueDate: string;
  paidDate?: string;
  status: 'pending' | 'paid' | 'overdue';
  memo?: string;
  // ── 리걸플로 호환 납부 항목 커스터마이징 ──
  itemType?: 'court_cost' | 'down_payment' | 'installment' | 'success_fee' | 'misc';
  itemTitle?: string;
  successFeeOption?: {
    type: 'fixed' | 'reduction_rate' | 'custom';
    amount?: number;
    ratePercent?: number;
    description?: string;
  };
  paymentMethod?: string;     // 납부 방법 ('계좌이체' | '신용카드' | '가상계좌' | '현금')
  rescheduledCount?: number;  // 납부 약속 연기/유예 횟수
  originalDueDate?: string;   // 당초 약정 납부일
  deferralReason?: string;    // 연기/유예 사유
  // ── 알림 발송 이력 추적 ──
  lastNotifiedAt?: string;
  lastNotifiedType?: AlimtokMilestone;
  autoNotifiedHistory?: Array<{
    milestone: AlimtokMilestone;
    sentAt: string;
    channel: 'kakao' | 'sms';
    status: 'sent' | 'failed';
  }>;
}

// ── 수임료 분납 종합 정산 요약 타입 ──
export interface FeeSettlementSummary {
  clientId: string;
  clientName: string;
  realClientName?: string;
  phone: string;
  caseType?: string;
  caseNumber?: string;
  courtName?: string;
  contractDate?: string;
  filingDate?: string;
  totalFee: number;
  totalPaid: number;
  remainingFee: number;
  totalInstallments: number;
  completedInstallments: number;
  remainingInstallments: number;
  nextDueDate?: string;
  nextDueAmount?: number;
  nextDueRound?: number;
  isOverdue: boolean;
  overdueDays: number;
  overdueRoundsCount: number;
  rescheduledCount: number;
  isHighRiskTarget: boolean; // 2회 이상 연기 또는 2회차 이상 연체 (🚨 집중 관리 대상)
  status: 'completed' | 'overdue' | 'due_today' | 'upcoming' | 'normal' | 'no_schedule';
  feeSchedule: FeeInstallment[];
}

// ── 수임료 스마트 자동 알림 규칙 및 설정 ──

export interface FeeAutoNotificationRule {
  id: string;
  enabled: boolean;
  type: 'upcoming' | 'due' | 'overdue' | 'final_warning';
  milestone: AlimtokMilestone;
  daysOffset: number;         // -3 (D-3), 0 (D-Day), 1 (D+1), 3 (D+3)
  sendTime: string;           // "10:00", "09:30", "11:00"
  label: string;              // "D-3 사전 안내", "납부 당일 안내", "1차 연체 안내"
}

export interface FeeNotificationSettings {
  autoTriggerEnabled: boolean;
  rules: FeeAutoNotificationRule[];
  bankInfo: {
    bankName: string;
    accountNumber: string;
    accountHolder: string;
  };
  sendReceiptOnPaid: boolean;
}

// ── 카카오 알림톡 마일스톤 ──

export type AlimtokMilestone =
  | 'consult_booked'      // 상담 접수
  | 'contract_signed'     // 수임계약 체결
  | 'document_request'    // 서류 제출 요청 (공통)
  // ── 1차 / 2차 세분화 서류 마일스톤 ──
  | 'doc_request_phase1'  // [1차] 개인회생 착수 기본서류 빠른등기 발송 안내
  | 'doc_request_phase2'  // [2차] 1차 서류 수령 및 부채증명서 발급 착수 (2차 간편제출 안내)
  | 'doc_phase2_reminder' // [2차] 부채증명서 발급 완료 임박 미제출 2차 서류 리마인더
  | 'court_filed'         // 법원 접수 완료
  | 'injunction_granted'  // 금지명령 결정
  | 'correction_order'    // 보정명령 안내
  | 'commenced'           // 개시결정
  | 'hearing_notice'      // 채권자집회 안내
  | 'discharged'          // 면책 완료
  // ── 수임료 전용 마일스톤 ──
  | 'fee_upcoming'        // 수임료 분납 예정 안내 (D-3)
  | 'fee_due'             // 수임료 납부 당일 안내 (D-Day)
  | 'fee_overdue'         // 수임료 연체/미납 안내 (D+)
  | 'fee_receipt';        // 수임료 입금 확인 영수증

export const ALIMTOK_MILESTONE_CONFIG: Record<AlimtokMilestone, { label: string; emoji: string; template: string }> = {
  consult_booked:     { label: '상담 접수',     emoji: '📋', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님의 상담 요청이 접수되었습니다.\n\n📌 접수 일시: {{date}}\n📌 다음 단계: 담당 변호사가 확인 후 연락드리겠습니다.\n\n▶ 진행상황 확인: {{trackingUrl}}' },
  contract_signed:    { label: '수임계약 체결', emoji: '📝', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님의 수임계약이 체결되었습니다.\n\n📌 다음 단계: 필요 서류를 안내해 드리겠습니다.\n\n▶ 진행상황 확인: {{trackingUrl}}' },
  document_request:   { label: '서류 요청(공통)', emoji: '📂', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님, 아래 서류 제출을 부탁드립니다.\n\n{{documentList}}\n\n📌 제출 기한: {{deadline}}\n\n▶ 진행상황 확인: {{trackingUrl}}' },
  // 1차/2차 세분화 템플릿
  doc_request_phase1: { 
    label: '1차 등기서류 요청', 
    emoji: '📮', 
    template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님, 개인회생 신속 착수를 위한 [1차 기본서류] 안내드립니다.\n부채증명서 발급 대행(약 7일 소요)을 위해 아래 서류를 사무소로 빠른 등기 발송해 주세요.\n\n■ 1차 준비 서류 목록\n1. 주민등록등본 1부 (전체 포함)\n2. 주민등록초본 1부 (주소이력 포함)\n3. 가족관계증명서 1부 (상세)\n4. 혼인관계증명서 1부 (상세)\n5. 신분증 사본 (앞/뒤)\n6. 인감도장 (서명대체 불가)\n7. 인감증명서 {{creditorCount}}부 (채권사 {{creditorNum}}곳 + 5부)\n8. 세목별과세증명서 1부 (최근 5년, 본인/배우자)\n9. 자동차등록원부 갑/을 (차량 소유 시)\n\n📮 등기 발송 주소: {{firmAddress}}\n수신: {{firmName}} 개인회생팀 앞\n\n▶ 상세 발급가이드: {{trackingUrl}}' 
  },
  doc_request_phase2: { 
    label: '2차 서류 간편제출', 
    emoji: '📲', 
    template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님, 1차 서류(인감 등)가 안전하게 도착했습니다.\n오늘부터 각 금융기관 부채증명서 발급(약 7일 소요)에 착수합니다.\n\n발급 기간 동안 아래 [2차 서류]를 모바일로 간편하게 촬영하여 업로드해 주세요.\n\n■ 2차 서류 (모바일 사진/파일 업로드 가능)\n- 주거래 통장 1년 입출금 거래내역\n- 보험가입내역 및 예상 해약환급금 확인서\n- 건강보험 자격득실확인서 & 납부확인서\n- 지적전산자료(내토지찾기 무소유증명)\n- 재직증명서 & 최근 6개월 급여명세서\n- 개인회생 진술서 및 임대차계약서 사본\n\n▶ 모바일 간편 제출: {{trackingUrl}}' 
  },
  doc_phase2_reminder: { 
    label: '2차 서류 마감안내', 
    emoji: '⏰', 
    template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님, 금융기관 부채증명서 발급이 이번 주 중 완료될 예정입니다!\n완료 즉시 법원에 회생신청서 및 금지명령을 접수할 수 있도록 미제출 2차 서류({{unsubmittedCount}}건)의 업로드를 부탁드립니다.\n\n■ 미제출 서류: {{unsubmittedDocNames}}\n■ 제출 기한: {{deadline}}\n\n▶ 모바일 즉시 업로드: {{trackingUrl}}' 
  },
  court_filed:        { label: '법원 접수',     emoji: '⚖️', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님의 {{caseType}} 사건이 법원에 접수되었습니다.\n\n📌 사건번호: {{caseNumber}}\n📌 다음 단계: 금지명령 결정 대기 (약 1~2주)\n\n▶ 진행상황 확인: {{trackingUrl}}' },
  injunction_granted: { label: '금지명령 결정', emoji: '🛡️', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님의 금지명령이 결정되었습니다.\n\n📌 효력: 채권자의 추심행위가 중단됩니다.\n📌 주의: 독촉 연락이 오면 즉시 알려주세요.\n\n▶ 진행상황 확인: {{trackingUrl}}' },
  correction_order:   { label: '보정명령',     emoji: '📮', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님의 사건에 보정명령이 내려졌습니다.\n\n📌 보정 내용: {{correctionDetail}}\n📌 제출 기한: {{deadline}}\n📌 담당 변호사가 보정서 작성 중입니다.\n\n▶ 진행상황 확인: {{trackingUrl}}' },
  commenced:          { label: '개시결정',     emoji: '✨', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님의 개인회생이 개시 결정되었습니다.\n\n📌 월 변제금: {{monthlyPayment}}원\n📌 변제 기간: {{duration}}개월\n📌 다음 단계: 채권자집회 참석 안내 예정\n\n▶ 진행상황 확인: {{trackingUrl}}' },
  hearing_notice:     { label: '채권자집회',   emoji: '🏛️', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님의 채권자집회가 예정되어 있습니다.\n\n📌 일시: {{hearingDate}}\n📌 장소: {{courtName}}\n📌 참석 필수 여부: {{attendanceRequired}}\n\n▶ 진행상황 확인: {{trackingUrl}}' },
  discharged:         { label: '면책 완료',    emoji: '🎉', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님, 축하합니다!\n\n📌 {{caseType}} 면책이 확정되었습니다.\n📌 면책된 채무: 약 {{dischargedAmount}}\n\n그동안 수고 많으셨습니다. 궁금하신 점은 언제든 연락 주세요.' },
  // ── 수임료 전용 템플릿 ──
  fee_upcoming:       { label: '수임료 납부예정(D-3)', emoji: '💰', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님, 약정된 수임료 분납일이 {{daysLeft}}일 남았습니다.\n\n📌 납부 회차: {{feeRound}}\n📌 납부 금액: {{feeAmount}}원\n📌 납부 기한: {{dueDate}}\n📌 입금 계좌: {{bankAccount}}\n\n원활한 사건 진행을 위해 기한 내 입금 부탁드립니다.\n▶ 납부 현황 확인: {{trackingUrl}}' },
  fee_due:            { label: '수임료 납부당일(D-Day)', emoji: '🔔', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님, 오늘은 수임료({{feeRound}}) 납부일입니다.\n\n📌 입금 금액: {{feeAmount}}원\n📌 입금 계좌: {{bankAccount}}\n\n입금 후 마이페이지에서 납부 확인증을 조회하실 수 있습니다.\n▶ 납부 현황 확인: {{trackingUrl}}' },
  fee_overdue:        { label: '수임료 연체 안내', emoji: '⚠️', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님, 약정된 수임료 납부기한({{dueDate}})이 경과되어 안내드립니다.\n\n📌 미납 회차: {{feeRound}}\n📌 미납 금액: {{feeAmount}}원\n📌 입금 계좌: {{bankAccount}}\n\n납부 일정 조율이나 상담이 필요하신 경우 사무소로 연락 부탁드립니다.\n▶ 문의 및 납부: {{trackingUrl}}' },
  fee_receipt:        { label: '수임료 입금확인(영수)', emoji: '🧾', template: '{{firmName}} ({{lawyerName}} 변호사)\n\n{{clientName}}님의 수임료가 정상 입금 확인되었습니다.\n\n📌 입금 회차: {{feeRound}}\n📌 입금 금액: {{feeAmount}}원\n📌 입금 일시: {{paidDate}}\n📌 잔여 미수금: {{remainingFee}}원\n\n감사합니다. 신속하고 성실하게 사건을 진행하겠습니다.\n▶ 사건 진행상황 확인: {{trackingUrl}}' },
};

export const STATUS_TO_MILESTONE: Partial<Record<CrmStatus, AlimtokMilestone>> = {
  consulting:  'consult_booked',
  contracted:  'contract_signed',
  document:    'document_request',
  filed:       'court_filed',
  commenced:   'commenced',
  discharged:  'discharged',
};

// ── 보정명령 D-Day 관리 ──

export interface CorrectionOrder {
  id: string;
  title: string;
  issuedDate: string;
  deadline: string;
  submittedDate?: string;
  status: 'pending' | 'submitted' | 'extended' | 'overdue';
  detail?: string;
  templateType?: string;
  round?: number | string;
  dueDate?: string;
  content?: string;
}

// ── 문서 관리 시스템 (DMS) ──

// 서류 검토 상태 워크플로우
export type DocumentReviewStatus =
  | 'not_submitted'  // 미제출
  | 'submitted'      // 고객 제출 완료 (변호사 확인 대기)
  | 'under_review'   // 검토 중
  | 'approved'       // 승인 완료
  | 'rejected'       // 반려 (재제출 필요)
  | 'resubmitted';   // 재제출됨

export const DOC_REVIEW_STATUS_CONFIG: Record<DocumentReviewStatus, { label: string; emoji: string; color: string; bgColor: string; borderColor: string }> = {
  not_submitted: { label: '미제출',     emoji: '⬜', color: 'text-slate-500',  bgColor: 'bg-slate-50',   borderColor: 'border-slate-200' },
  submitted:     { label: '제출완료',   emoji: '📤', color: 'text-blue-600',   bgColor: 'bg-blue-50',    borderColor: 'border-blue-200' },
  under_review:  { label: '검토중',     emoji: '⏳', color: 'text-amber-600',  bgColor: 'bg-amber-50',   borderColor: 'border-amber-200' },
  approved:      { label: '승인',       emoji: '✅', color: 'text-emerald-600', bgColor: 'bg-emerald-50', borderColor: 'border-emerald-200' },
  rejected:      { label: '반려',       emoji: '❌', color: 'text-rose-600',   bgColor: 'bg-rose-50',    borderColor: 'border-rose-200' },
  resubmitted:   { label: '재제출',     emoji: '🔄', color: 'text-violet-600', bgColor: 'bg-violet-50',  borderColor: 'border-violet-200' },
};

export interface DocumentFile {
  id: string;
  name: string;
  category: 'debt_cert' | 'income' | 'asset' | 'bank_statement' | 'id_doc' | 'court_filing' | 'correction' | 'other';
  uploadedAt: string;
  uploadedBy: string;
  fileSize?: number;
  mimeType?: string;
  dataUrl?: string;
  /** 비공개 저장소 경로 (case-files). 있으면 본문은 서버에 있고 dataUrl은 화면 캐시일 뿐 */
  storagePath?: string;
  notes?: string;
  // ── 양방향 동기화 ──
  uploadSource?: 'lawyer' | 'client';    // 업로드 출처
  linkedDocId?: string;                  // 연결된 체크리스트 항목 ID (doc-01 ~ doc-15)
  reviewStatus?: DocumentReviewStatus;   // 파일 단위 검토 상태
}

export const DOC_CATEGORY_CONFIG: Record<DocumentFile['category'], { label: string; emoji: string }> = {
  debt_cert:      { label: '부채증명서',     emoji: '📄' },
  income:         { label: '소득증빙',       emoji: '💰' },
  asset:          { label: '재산증빙',       emoji: '🏠' },
  bank_statement: { label: '통장거래내역',   emoji: '🏦' },
  id_doc:         { label: '신분증/등본',    emoji: '🪪' },
  court_filing:   { label: '법원제출서류',   emoji: '⚖️' },
  correction:     { label: '보정서류',       emoji: '📮' },
  other:          { label: '기타',           emoji: '📎' },
};

// ── 대법원 전자소송 연동 ──

export interface CourtCaseLink {
  caseNumber: string;
  courtName: string;
  caseType: '개인회생' | '개인파산' | '면책' | '기타' | string;
  filedDate?: string;
  filingDate?: string; // 호환성 별칭
  commencementDate?: string; // 개시결정일
  creditorMeetingDate?: string; // 채권자집회일
  courtVirtualAccount?: string; // 법원 가상계좌
  prohibitionStatus?: 'applied' | 'granted' | 'rejected' | 'dismissed' | string;
  prohibitionGrantedDate?: string;
  dischargeDate?: string; // 면책일자
  dismissalDate?: string; // 기각/폐지일자
  lastSyncedAt?: string;
  events?: CourtEvent[];
  [key: string]: any;
}

export interface CourtEvent {
  id: string;
  date: string;
  type: 'filing' | 'injunction' | 'correction' | 'hearing' | 'decision' | 'discharge' | 'other';
  title: string;
  detail?: string;
  dDay?: number;
}

// ── 외부 캘린더 연동 ──

export interface CalendarSyncConfig {
  googleCalendar?: { enabled: boolean; calendarId: string; syncToken?: string };
  outlookCalendar?: { enabled: boolean; calendarId: string };
  appleCalendar?: { enabled: boolean; icsUrl: string };
}

// ── 알림톡 발송 이력 ──

export interface AlimtokLog {
  id: string;
  milestone: AlimtokMilestone;
  clientName: string;
  phone: string;
  sentAt: string;
  status: 'sent' | 'failed' | 'pending';
  errorMessage?: string;
}

export type StaffRole = 'OWNER' | 'LAWYER' | 'CONSULTANT' | 'STAFF' | 'ACCOUNTING' | string;

// 커스텀 역할 인터페이스
export interface CustomStaffRole {
  id: string;           // 역할 키 (예: 'INTERN')
  label: string;        // 표시 이름 (예: '인턴')
  color: string;        // 텍스트 컬러 클래스
  bgColor: string;      // 배경 컬러 클래스
  borderColor: string;  // 테두리 컬러 클래스
  basePermissions: StaffPermissions; // 기본 권한
  createdAt: string;
}

// 기본 역할 설정
const BUILTIN_ROLE_CONFIG: Record<string, { label: string; color: string; bgColor: string; borderColor: string }> = {
  OWNER:       { label: '대표 변호사', color: 'text-amber-900',   bgColor: 'bg-amber-50',   borderColor: 'border-amber-200' },
  LAWYER:      { label: '담당 변호사', color: 'text-[#1E3A5F]',   bgColor: 'bg-slate-100',  borderColor: 'border-slate-300' },
  CONSULTANT:  { label: '상담 직원',   color: 'text-emerald-800', bgColor: 'bg-emerald-50', borderColor: 'border-emerald-200' },
  STAFF:       { label: '사무 직원',   color: 'text-purple-900',  bgColor: 'bg-purple-50',  borderColor: 'border-purple-200' },
  ACCOUNTING:  { label: '경리 직원',   color: 'text-rose-900',    bgColor: 'bg-rose-50',    borderColor: 'border-rose-200' },
};

// 런타임 커스텀 역할 레지스트리
const _customRoles: Record<string, { label: string; color: string; bgColor: string; borderColor: string }> = {};

export function registerCustomRole(role: CustomStaffRole) {
  _customRoles[role.id] = { label: role.label, color: role.color, bgColor: role.bgColor, borderColor: role.borderColor };
  // localStorage 동기화
  const saved = loadCustomRoles();
  if (!saved.find(r => r.id === role.id)) {
    saved.push(role);
    localStorage.setItem('staff_custom_roles', JSON.stringify(saved));
  }
}

export function loadCustomRoles(): CustomStaffRole[] {
  try {
    return JSON.parse(localStorage.getItem('staff_custom_roles') || '[]');
  } catch { return []; }
}

export function deleteCustomRole(roleId: string) {
  delete _customRoles[roleId];
  const saved = loadCustomRoles().filter(r => r.id !== roleId);
  localStorage.setItem('staff_custom_roles', JSON.stringify(saved));
}

// 초기화: localStorage에서 커스텀 역할 로드
try {
  loadCustomRoles().forEach(r => {
    _customRoles[r.id] = { label: r.label, color: r.color, bgColor: r.bgColor, borderColor: r.borderColor };
  });
} catch {}

// 통합 역할 설정 조회 (빌트인 + 커스텀)
export const STAFF_ROLE_CONFIG: Record<string, { label: string; color: string; bgColor: string; borderColor: string }> = new Proxy(
  {} as Record<string, { label: string; color: string; bgColor: string; borderColor: string }>,
  {
    get(_, key: string) {
      return BUILTIN_ROLE_CONFIG[key] || _customRoles[key] || { label: key, color: 'text-slate-400', bgColor: 'bg-slate-500/10', borderColor: 'border-slate-500/20' };
    },
    has(_, key: string) {
      return key in BUILTIN_ROLE_CONFIG || key in _customRoles;
    },
    ownKeys() {
      return [...Object.keys(BUILTIN_ROLE_CONFIG), ...Object.keys(_customRoles)];
    },
    getOwnPropertyDescriptor(_, key: string) {
      if (key in BUILTIN_ROLE_CONFIG || key in _customRoles) {
        return { configurable: true, enumerable: true, value: BUILTIN_ROLE_CONFIG[key] || _customRoles[key] };
      }
      return undefined;
    }
  }
);

// 직원 상태
export type StaffMemberStatus = 'pending' | 'active' | 'suspended' | 'removed';

// 초대 토큰
export interface InviteToken {
  token: string;
  role: StaffRole;
  email?: string;              // 지정된 이메일 (선택)
  expiresAt: string;           // 만료 시각 (ISO)
  createdBy: string;           // 생성한 관리자 ID
  createdAt: string;
  usedBy?: string;             // 사용한 직원 ID
  usedAt?: string;             // 사용 시각
  isUsed: boolean;
}

// 인증 제공자 타입
export type AuthProvider = 'email' | 'google' | 'kakao';

// 법무법인 직원
export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  email?: string;
  phone?: string;
  avatar?: string;
  isActive: boolean;
  assignedCount: number;       // 현재 담당 건수
  createdAt: string;
  permissions: StaffPermissions;
  status: StaffMemberStatus;   // 직원 상태 (승인대기/활성/정지/강퇴)
  invitedBy?: string;          // 초대한 사람 ID
  approvedAt?: string;         // 승인 일시
  removedAt?: string;          // 강퇴 일시
  removalReason?: string;      // 강퇴 사유
  lastActiveAt?: string;       // 마지막 활동 일시
  // ── 인증 관련 필드 (Phase 1) ──
  authEmail?: string;          // 인증용 이메일 (로그인 ID)
  authProvider?: AuthProvider; // 인증 방식 (email / google)
  supabaseUserId?: string;     // Supabase Auth user.id
  linkedUserId?: string;       // 기존 User(변호사) 체계 연결 ID
  inviteToken?: string;        // 초대 시 사용된 토큰
  passwordLastChanged?: string;// 비밀번호 최종 변경 일시
  // ── 담당 변호사 지정 (제안서 컨펌 워크플로우) ──
  supervisingLawyerId?: string;  // 감독/담당 변호사 ID (제안서 컨펌 대상)
}

export interface StaffPermissions {
  viewAllClients: boolean;     // 전체 고객 조회
  editClientInfo: boolean;     // 고객 정보 수정
  changeStatus: boolean;       // 상태 변경
  assignCases: boolean;        // 사건 배정/이관
  manageStaff: boolean;        // 직원 관리
  writeNotes: boolean;         // 상담 메모 작성
  manageBilling: boolean;      // 수임료 관리
  deleteClients: boolean;      // 고객 삭제
  manageCalendar: boolean;     // 전체 공유 일정 관리
  canAssignTasks: boolean;     // 업무 지시 및 배정 권한 (대표, 담당변호사, 사무국장 등)
  canManageAllTasks: boolean;  // 사무소 전체 업무 관제/재배정 권한
  canApproveTasks: boolean;    // 완료된 업무 검토/승인(컨펌) 권한
}

const BUILTIN_DEFAULT_PERMISSIONS: Record<string, StaffPermissions> = {
  OWNER:       { viewAllClients: true,  editClientInfo: true,  changeStatus: true,  assignCases: true,  manageStaff: true,  writeNotes: true,  manageBilling: true,  deleteClients: true,  manageCalendar: true,  canAssignTasks: true,  canManageAllTasks: true,  canApproveTasks: true },
  LAWYER:      { viewAllClients: false, editClientInfo: true,  changeStatus: true,  assignCases: false, manageStaff: false, writeNotes: true,  manageBilling: false, deleteClients: false, manageCalendar: false, canAssignTasks: true,  canManageAllTasks: false, canApproveTasks: true },
  CONSULTANT:  { viewAllClients: false, editClientInfo: false, changeStatus: false, assignCases: false, manageStaff: false, writeNotes: true,  manageBilling: false, deleteClients: false, manageCalendar: false, canAssignTasks: false, canManageAllTasks: false, canApproveTasks: false },
  STAFF:       { viewAllClients: false, editClientInfo: false, changeStatus: false, assignCases: false, manageStaff: false, writeNotes: true,  manageBilling: false, deleteClients: false, manageCalendar: false, canAssignTasks: false, canManageAllTasks: false, canApproveTasks: false },
  ACCOUNTING:  { viewAllClients: false, editClientInfo: false, changeStatus: false, assignCases: false, manageStaff: false, writeNotes: false, manageBilling: true,  deleteClients: false, manageCalendar: false, canAssignTasks: false, canManageAllTasks: false, canApproveTasks: false },
};

export const DEFAULT_PERMISSIONS: Record<string, StaffPermissions> = new Proxy(
  {} as Record<string, StaffPermissions>,
  {
    get(_, key: string) {
      if (BUILTIN_DEFAULT_PERMISSIONS[key]) return BUILTIN_DEFAULT_PERMISSIONS[key];
      const custom = loadCustomRoles().find(r => r.id === key);
      if (custom) return custom.basePermissions;
      return BUILTIN_DEFAULT_PERMISSIONS['STAFF']; // fallback
    }
  }
);

// CRM 활동 로그
export type CrmActivityType = 
  | 'status_change' | 'assigned' | 'transferred' | 'note_added' 
  | 'document_checked' | 'contract_signed' | 'payment_received' | 'created'
  | 'communication' | 'message_sent';

export interface CrmActivityLog {
  id: string;
  clientId: string;
  actorId: string;
  actorName: string;
  actorRole: StaffRole;
  type: CrmActivityType;
  description: string;
  metadata?: Record<string, string>;
  createdAt: string;
  timestamp?: string; // 호환성 별칭
}

// 직원 관리 활동 로그
export type StaffActivityType = 
  | 'staff_invited' | 'staff_approved' | 'staff_rejected'
  | 'staff_suspended' | 'staff_removed' | 'staff_reactivated'
  | 'case_assigned' | 'case_transferred' | 'case_bulk_transferred'
  | 'permission_changed' | 'role_changed';

export interface StaffActivityLog {
  id: string;
  staffId: string;
  staffName: string;
  actorId: string;
  actorName: string;
  type: StaffActivityType;
  description: string;
  metadata?: Record<string, string>;
  createdAt: string;
  timestamp?: string; // 호환성 별칭
}

// CRM 메모 카테고리
export type CrmNoteCategory = 'call' | 'consult' | 'document' | 'court' | 'billing' | 'urgent' | 'assignment';

export const CRM_NOTE_CATEGORIES: Record<CrmNoteCategory, { label: string; emoji: string; color: string }> = {
  call:       { label: '통화',     emoji: '📞', color: 'text-blue-400' },
  consult:    { label: '상담',     emoji: '📝', color: 'text-emerald-400' },
  document:   { label: '서류',     emoji: '📂', color: 'text-purple-400' },
  court:      { label: '법원',     emoji: '⚖️', color: 'text-amber-400' },
  billing:    { label: '수임료',   emoji: '💰', color: 'text-pink-400' },
  urgent:     { label: '긴급',     emoji: '⚠️', color: 'text-red-400' },
  assignment: { label: '배정 지시', emoji: '📋', color: 'text-indigo-400' },
};

export interface CrmNote {
  id: string;
  category: CrmNoteCategory;
  content: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  outcome?: ConsultOutcome;
  reminder?: NoteReminder;
}

export type ConsultOutcome = 'positive' | 'neutral' | 'negative' | 'contracted' | 'cancelled';

export const OUTCOME_CONFIG: Record<ConsultOutcome, { label: string; emoji: string; color: string; bgColor: string; borderColor: string }> = {
  positive:   { label: '\uAE0D\uC815\uC801', emoji: '\u2705', color: 'text-emerald-600', bgColor: 'bg-emerald-50', borderColor: 'border-l-emerald-400' },
  neutral:    { label: '\uBCF4\uB958',     emoji: '\u2796', color: 'text-amber-600',   bgColor: 'bg-amber-50',   borderColor: 'border-l-amber-400' },
  negative:   { label: '\uBD80\uC815\uC801', emoji: '\u274C', color: 'text-red-600',     bgColor: 'bg-red-50',     borderColor: 'border-l-red-400' },
  contracted: { label: '\uC218\uC784 \uD655\uC815', emoji: '\uD83E\uDD1D', color: 'text-brand',      bgColor: 'bg-brand/5',    borderColor: 'border-l-brand' },
  cancelled:  { label: '\uC758\uB8B0\uC778 \uCDE8\uC18C', emoji: '\uD83D\uDEAB', color: 'text-slate-500',  bgColor: 'bg-slate-50',   borderColor: 'border-l-slate-400' },
};

export interface NoteReminder {
  date: string;
  time?: string;
  action: string;
  memo?: string;
  completed: boolean;
  completedAt?: string;
  calendarEventId?: string;
}

// 서류 체크리스트
export interface DocumentCheckItem {
  id: string;
  label: string;
  checked: boolean;
  checkedBy?: string;
  checkedAt?: string;
  phase?: 1 | 2;                        // 1차 서류 vs 2차 서류
  submissionMethod?: 'POST_MAIL' | 'DIGITAL_UPLOAD' | 'DIRECT_VISIT';
  validityNote?: string;                // 예: '신청일 기준 2개월 이내 발급 필수'
  linkedFormCode?: string;              // 'D5103_LEDGER', 'D5102', 'STATEMENT' 등
  folderCategory?: string;              // 16대 표준 폴더 (01_신분가족 ~ 16_보정명령)
  description?: string;                 // 세부 도움말
  isRequired?: boolean;
  // ── 양방향 동기화 ──
  reviewStatus?: DocumentReviewStatus;  // 검토 상태
  linkedFileId?: string;                // 연결된 uploadedFile의 ID
  rejectionReason?: string;             // 반려 사유
  rejectedAt?: string;                  // 반려 일시
  submittedAt?: string;                 // 고객 제출 일시
  reviewerNote?: string;                // 변호사 검토 메모
}

// ── 🏢 개인사업자(영업소득자) 21종 표준 서류 목록 (실무 체크리스트 원본 100% 일치) ──
export const DEFAULT_BUSINESS_REHAB_DOCUMENTS: Omit<DocumentCheckItem, 'checkedBy' | 'checkedAt'>[] = [
  { id: 'b-doc-01', label: '소득증빙자료 (최근 1년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '최근 1년치', folderCategory: '10_사업매출', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-02', label: '집 임대차계약서 또는 무상거주 확인서 (자가 소유자는 불필요)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '확정일자부 사본', folderCategory: '04_부동산및임대차', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-03', label: '주택 등기부등본 (본인명의 자가 있으신 분만 준비)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '말소사항 포함 전부', folderCategory: '04_부동산및임대차', isRequired: false, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-04', label: '사업자 주거래 통장 앞면 사본', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '03_은행계좌', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-05', label: '사업자 주거래 통장 입출금 거래내역 1년', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '최근 1년치 엑셀/PDF', folderCategory: '03_은행계좌', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-06', label: '진술서 (채무증대 경위 및 생활상황)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', linkedFormCode: 'STATEMENT', folderCategory: '14_진술서채무증대', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-07', label: '건강보험 자격득실확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-08', label: '국민연금 산정용 가입확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '06_보험퇴직금연금', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-09', label: '계좌정보통합관리 서비스 (어카운트인포 전 계좌/카드)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '03_은행계좌', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-10', label: '지적전산자료조회 서류 (내토지찾기 무소유증명 포함)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '04_부동산및임대차', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-11', label: '보험료납입사실 확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '유지 중인 전 보험', folderCategory: '06_보험퇴직금연금', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-12', label: '보험 예상 해지환급금 확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '전 보험사 기준일자', folderCategory: '06_보험퇴직금연금', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-13', label: '사업자등록증명원 (또는 사업자등록증 사본)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '09_사업자등록세금', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-14', label: '소득금액증명원 (최근 3년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '최근 3개년치', folderCategory: '09_사업자등록세금', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-15', label: '납세증명 및 체납사실증명 (최근 3년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '최근 3개년치', folderCategory: '09_사업자등록세금', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-16', label: '부가가치세과세표준증명 (최근 3년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '최근 3개년치 (면세는 수입금액증명)', folderCategory: '09_사업자등록세금', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-17', label: '종합소득세 확정신고서 (최근 2년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '부속서류 손익계산서 포함', folderCategory: '09_사업자등록세금', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-18', label: '영업 시설 및 비품의 청산가치 자료', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', linkedFormCode: 'D5102_ASSET', folderCategory: '11_사업비용', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-19', label: '사업장 임대차계약서 (사업장이 없으면 제외)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '보증금/월세 소명', folderCategory: '11_사업비용', isRequired: false, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-20', label: '현재 월 평균 수입액을 알 수 있는 자료 수입지출표 (수지표)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', linkedFormCode: 'D5103_LEDGER', folderCategory: '11_사업비용', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'b-doc-21', label: '차량소유 시 차량 시세를 알 수 있는 자료 (자동차원부 및 시세표)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '05_자동차', isRequired: false, checked: false, reviewStatus: 'not_submitted' },
];

// ── 💼 직장인(급여소득자) 17종 표준 서류 목록 ──
export const DEFAULT_SALARIED_REHAB_DOCUMENTS: Omit<DocumentCheckItem, 'checkedBy' | 'checkedAt'>[] = [
  { id: 's-doc-01', label: '주민등록등본 1부 (전체 포함)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-02', label: '주민등록초본 1부 (원초본·과거주소전체·개명)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-03', label: '가족관계증명서 1부 (상세)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-04', label: '혼인관계증명서 1부 (상세, 미혼·이혼 불문)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-05', label: '신분증 사본 및 인감도장', phase: 1, submissionMethod: 'POST_MAIL', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-06', label: '인감증명서 (채권사 수 + 5부)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '주민센터 본인발급', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-07', label: '지방세 세목별 과세증명서 (최근 5년간 전체세목)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-08', label: '재직증명서 (회사 직인 날인) 또는 근로계약서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-09', label: '최근 6~12개월분 급여명세서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-10', label: '급여 수령 통장 입출금 거래내역 (최근 1년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '최근 1년치', folderCategory: '03_은행계좌', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-11', label: '근로소득 원천징수영수증 (최근 1~2년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-12', label: '소득금액증명원 (최근 3년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-13', label: '예상퇴직금확인서 (또는 퇴직연금 가입증명)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '06_보험퇴직금연금', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-14', label: '건강보험 자격득실확인서 및 납부확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-15', label: '국민연금 산정용 가입확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '06_보험퇴직금연금', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-16', label: '주택 임대차계약서 또는 무상거주확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '04_부동산및임대차', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 's-doc-17', label: '전 계좌 어카운트인포 및 보험 해약환급금 확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '03_은행계좌', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
];

// ── 🛵 프리랜서(3.3% 인적용역 제공자) 18종 표준 서류 목록 ──
export const DEFAULT_FREELANCER_REHAB_DOCUMENTS: Omit<DocumentCheckItem, 'checkedBy' | 'checkedAt'>[] = [
  { id: 'f-doc-01', label: '주민등록등본 1부 (전체 포함)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-02', label: '주민등록초본 1부 (원초본)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-03', label: '가족관계증명서 (상세) & 혼인관계증명서 (상세)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-04', label: '인감증명서 (채권자수+5부) 및 신분증 사본', phase: 1, submissionMethod: 'POST_MAIL', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-05', label: '지방세 세목별 과세증명서 (최근 5년간)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-06', label: '3.3% 사업소득 원천징수영수증 또는 지급명세서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-07', label: '위촉계약서, 용역계약서 또는 거래처 계약서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-08', label: '수수료/플랫폼(배민, 쿠팡, 크몽 등) 월별 정산내역서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '최근 1년치', folderCategory: '10_사업매출', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-09', label: '용역비/수수료 입금 통장 거래내역서 (최근 1년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '최근 1년치', folderCategory: '03_은행계좌', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-10', label: '프리랜서 수입상황보고서 (수지표)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', linkedFormCode: 'D5103_LEDGER', folderCategory: '11_사업비용', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-11', label: '업무상 필수경비 지출 영수증 (유류비/통신비/구독료 등)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '11_사업비용', isRequired: false, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-12', label: '소득금액증명원 (최근 3년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-13', label: '종합소득세 확정신고서 (최근 2년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '09_사업자등록세금', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-14', label: '건강보험 자격득실확인서 및 납부확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-15', label: '국민연금 산정용 가입확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '06_보험퇴직금연금', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-16', label: '주택 임대차계약서 또는 무상거주확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '04_부동산및임대차', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-17', label: '어카운트인포 전 계좌 내역 및 보험 해약환급금 확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '03_은행계좌', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'f-doc-18', label: '영업용 차량/오토바이 등록원부 (보유 시)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '05_자동차', isRequired: false, checked: false, reviewStatus: 'not_submitted' },
];

// ── 🔨 일용직(건설·물류·일당) 16종 표준 서류 목록 ──
export const DEFAULT_DAY_LABORER_REHAB_DOCUMENTS: Omit<DocumentCheckItem, 'checkedBy' | 'checkedAt'>[] = [
  { id: 'd-doc-01', label: '주민등록등본 및 초본(원초본) 1부', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-02', label: '가족관계증명서 (상세) & 혼인관계증명서 (상세)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-03', label: '인감증명서 (채권자수+5부) 및 신분증 사본', phase: 1, submissionMethod: 'POST_MAIL', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-04', label: '지방세 세목별 과세증명서 (최근 5년간)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-05', label: '일용근로소득 지급명세서 또는 원천징수영수증', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-06', label: '고용·산재보험 일용근로내역 확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-07', label: '일당 입금 통장 거래내역서 (최근 1년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '최근 1년치', folderCategory: '03_은행계좌', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-08', label: '현장별 출근부, 근무일지 또는 고용주 소득확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-09', label: '일용직 근무일수·일당 산정표 (수지표)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', linkedFormCode: 'D5103_LEDGER', folderCategory: '11_사업비용', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-10', label: '현금수령확인서 (일당 현금 수령 시 해당)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '08_직장소득', isRequired: false, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-11', label: '건강보험 자격득실확인서 및 납부확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-12', label: '소득금액증명원 (최근 3년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-13', label: '주택 임대차계약서 또는 무상거주확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '04_부동산및임대차', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-14', label: '어카운트인포 전 계좌 내역 및 보험 해약환급금 확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '03_은행계좌', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-15', label: '지적전산자료조회결과서 (내토지찾기)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '04_부동산및임대차', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'd-doc-16', label: '진술서 (채무증대 경위서)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', linkedFormCode: 'STATEMENT', folderCategory: '14_진술서채무증대', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
];

// ── ⏱️ 아르바이트(시간제·파트타임) 15종 표준 서류 목록 ──
export const DEFAULT_PART_TIME_REHAB_DOCUMENTS: Omit<DocumentCheckItem, 'checkedBy' | 'checkedAt'>[] = [
  { id: 'p-doc-01', label: '주민등록등본 및 초본(원초본) 1부', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-02', label: '가족관계증명서 (상세) & 혼인관계증명서 (상세)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-03', label: '인감증명서 (채권자수+5부) 및 신분증 사본', phase: 1, submissionMethod: 'POST_MAIL', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-04', label: '지방세 세목별 과세증명서 (최근 5년간)', phase: 1, submissionMethod: 'POST_MAIL', validityNote: '2개월 이내 발급분', folderCategory: '01_신분가족', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-05', label: '아르바이트 근로계약서 (시급, 주당 근무시간 명시)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-06', label: '급여명세서 또는 급여대장 (최근 3~6개월)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-07', label: '급여 입금 통장 거래내역서 (최근 1년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '최근 1년치', folderCategory: '03_은행계좌', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-08', label: '사업주 재직/근무확인서 (또는 사업자등록증 사본)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-09', label: '근무시간표, 출근부 또는 알바 시급산정표', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', linkedFormCode: 'D5103_LEDGER', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-10', label: '건강보험 자격득실확인서 (피부양자/직장가입 확인)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-11', label: '소득금액증명원 (최근 3년)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '08_직장소득', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-12', label: '주택 임대차계약서 또는 무상거주확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', folderCategory: '04_부동산및임대차', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-13', label: '어카운트인포 전 계좌 내역 및 보험 해약환급금 확인서', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '03_은행계좌', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-14', label: '지적전산자료조회결과서 (내토지찾기)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', validityNote: '2개월 이내 발급분', folderCategory: '04_부동산및임대차', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
  { id: 'p-doc-15', label: '진술서 (채무증대 경위서)', phase: 2, submissionMethod: 'DIGITAL_UPLOAD', linkedFormCode: 'STATEMENT', folderCategory: '14_진술서채무증대', isRequired: true, checked: false, reviewStatus: 'not_submitted' },
];

// 기존 코드 호환용 별칭 (기본값: 직장인 17종)
export const DEFAULT_REHAB_DOCUMENTS = DEFAULT_SALARIED_REHAB_DOCUMENTS;

/** 🎯 고객의 사건 형태 및 직업/소득군에 부합하는 표준 서류 목록 자동 산출 헬퍼 */
export function getStandardDocumentsForClient(
  caseType?: 'individual_rehab' | 'bankruptcy' | string,
  incomeType?: string
): Omit<DocumentCheckItem, 'checkedBy' | 'checkedAt'>[] {
  if (caseType === 'bankruptcy' || caseType === '개인파산') {
    return DEFAULT_BANKRUPTCY_DOCUMENTS;
  }
  
  const norm = (incomeType || '').toLowerCase();
  if (norm.includes('business') || norm.includes('사업') || norm.includes('자영업')) {
    return DEFAULT_BUSINESS_REHAB_DOCUMENTS;
  }
  if (norm.includes('freelancer') || norm.includes('프리랜서') || norm.includes('3.3') || norm.includes('특고') || norm.includes('라이더')) {
    return DEFAULT_FREELANCER_REHAB_DOCUMENTS;
  }
  if (norm.includes('day') || norm.includes('일용') || norm.includes('일당')) {
    return DEFAULT_DAY_LABORER_REHAB_DOCUMENTS;
  }
  if (norm.includes('part') || norm.includes('알바') || norm.includes('아르바이트') || norm.includes('시간제')) {
    return DEFAULT_PART_TIME_REHAB_DOCUMENTS;
  }
  
  // 기본값: 급여소득자 (직장인)
  return DEFAULT_SALARIED_REHAB_DOCUMENTS;
}


export const DEFAULT_BANKRUPTCY_DOCUMENTS: Omit<DocumentCheckItem, 'checkedBy' | 'checkedAt'>[] = [
  { id: 'bdoc-01', label: '주민등록초본 (말소 및 10년 주소변동 포함)', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-02', label: '가족관계증명서 (상세) 및 혼인관계증명서', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-03', label: '소득금액증명원 (최근 3년 / 무소득 시 사실증명)', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-04', label: '건강보험료 납부확인서 및 자격득실확인서 (최근 3년)', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-05', label: '계좌정보통합관리(어카운트인포 전 계좌/카드 내역)', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-06', label: '전체 은행 입출금거래내역서 (최근 1~2년)', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-07', label: '지적전산자료조회결과 (전국 부동산 소유현황)', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-08', label: '자동차등록원부 (갑/을부)', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-09', label: '임대차계약서 사본 또는 무상거주사실확인서', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-10', label: '생명·손해보험협회 보험가입내역조회서', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-11', label: '보험 해약환급금 확인서 (전 보험사)', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-12', label: '부채증명서 (금융기관별 원금/이자 구분)', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-13', label: '신용정보원 본인신용정보조회서 (크레딧포유)', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-14', label: '소명자료 (진단서/장애인증명/폐업사실증명)', checked: false, reviewStatus: 'not_submitted' },
  { id: 'bdoc-15', label: '소송위임장 및 인감증명서', checked: false, reviewStatus: 'not_submitted' },
];

// ── 변호사 → 고객 서류 요청 ──

export interface DocumentRequest {
  id: string;
  requestedBy: string;       // 변호사/직원 이름
  requestedAt: string;       // 요청 일시
  documentLabel: string;     // 요청 서류명
  description?: string;      // 상세 설명
  linkedDocId?: string;      // 기존 15종 체크리스트 항목이면 해당 ID
  isCustom?: boolean;        // 15종 외 추가 요청 서류 여부
  fulfilled?: boolean;       // 고객 제출 완료 여부
  fulfilledAt?: string;      // 제출 완료 일시
  fulfilledFileId?: string;  // 제출된 파일 ID
}

// ── 배정 지시 (Assignment Directive) ──
export type DirectivePriority = 'urgent' | 'high' | 'normal' | 'low';

export const DIRECTIVE_PRIORITY_CONFIG: Record<DirectivePriority, { label: string; emoji: string; color: string; bgColor: string; borderColor: string }> = {
  urgent: { label: '긴급',  emoji: '🔴', color: 'text-rose-700',   bgColor: 'bg-rose-50',   borderColor: 'border-rose-300' },
  high:   { label: '높음',  emoji: '🟡', color: 'text-amber-700',  bgColor: 'bg-amber-50',  borderColor: 'border-amber-300' },
  normal: { label: '보통',  emoji: '🔵', color: 'text-blue-700',   bgColor: 'bg-blue-50',   borderColor: 'border-blue-200' },
  low:    { label: '낮음',  emoji: '⚪', color: 'text-slate-600',  bgColor: 'bg-slate-50',  borderColor: 'border-slate-200' },
};

export interface AssignmentDirective {
  id: string;
  clientId: string;                    // 고객 ID
  assigneeId: string;                  // 배정받은 사람 ID
  assigneeName: string;                // 배정받은 사람 이름
  assigneeRole: StaffRole;             // 배정받은 사람 역할
  assignedById: string;                // 배정한 사람 ID
  assignedByName: string;              // 배정한 사람 이름
  assignedByRole: StaffRole;           // 배정한 사람 역할
  memo?: string;                       // 지시사항 텍스트
  priority: DirectivePriority;         // 우선순위
  deadline?: string;                   // 회신 기한 (ISO)
  createdAt: string;                   // 생성 시각
  acknowledgedAt?: string;             // 배정받은 사람이 확인한 시각
  acknowledgedById?: string;           // 확인한 사람 ID
}

// CRM 확장된 고객 데이터 (ConsultRequest에 추가)
export interface CrmClientExtension {
  crmStatus: CrmStatus;
  /** 의뢰인이 마이페이지에서 면책신청서 제출을 요청한 시각 (변호사 CRM 확인용) */
  dischargeRequestedAt?: string;
  /** 의뢰인 회생동행 생활위기 SOS 기록 (최근 20건) */
  lifeCrisisReports?: LifeCrisisReport[];
  assigneeId?: string;               // 통합 담당자 ID (변호사/사무장/직원 무관)
  // ── 하위 호환 (마이그레이션 후 제거 예정) ──
  assignedLawyerId?: string;
  assignedConsultantId?: string;
  assignedStaffId?: string;
  documents: DocumentCheckItem[];
  notes: CrmNote[];
  activities: CrmActivityLog[];
  contractDate?: string;
  contractAmount?: number;
  contractMethod?: 'electronic' | 'in_person' | 'postal';
  paperContractInfo?: {
    method: 'in_person' | 'postal';
    signedDate: string;
    scannedFiles?: Array<{ id: string; name: string; url: string; size?: number; uploadedAt: string }>;
    postalInfo?: {
      recipientAddress: string;
      recipientDetailAddress?: string;
      postcode?: string;
      carrier?: string;
      trackingNumber?: string;
      sentDate?: string;
      returnedSignedDate?: string;
    };
    notes?: string;
  };
  lastActivityAt: string;
  // ── 다채널 CRM 확장 ──
  intakeChannel?: IntakeChannel;
  intakeChannelDetail?: string;
  isExternalClient?: boolean;
  // ── 수임료 분납 ──
  totalFee?: number;
  totalPaid?: number;
  feeSchedule?: FeeInstallment[];
  // ── 문서 관리 ──
  uploadedFiles?: DocumentFile[];
  documentRequests?: DocumentRequest[];  // 변호사 추가 서류 요청 목록
  // ── 보정명령 ──
  correctionOrders?: CorrectionOrder[];
  corrections?: CorrectionOrder[]; // correctionOrders 호환성 별칭
  // ── 대법원 연동 ──
  courtCase?: CourtCaseLink;
  // ── 알림톡 이력 ──
  alimtokLogs?: AlimtokLog[];
  // ── 변제금 납부 모니터링 ──
  repaymentSchedule?: RepaymentEntry[];
  // ── 케이스 관리 확장 ──
  isStarred?: boolean;           // 즐겨찾기
  deletedAt?: string;            // 소프트 삭제 일시 (ISO)
  dropOffReason?: DropOffReason; // 이탈 사유 카테고리
  dropOffDetail?: string;        // 이탈 사유 상세
  caseType?: CaseType;           // 사건 유형
  region?: string;               // 거주 지역
  preInfo?: string;              // 사전 수집 정보
  secondaryStatus?: string;      // 2차 세부 상태 (사무장 접수, 검토 등)
  tertiaryStatus?: string;       // 3차 세부 상태
  loanMonthlyPay?: number;       // 월 대출 상환액 (만원)
  creditCardUse?: '사용' | '미사용'; // 신용카드 사용 여부
  collateralLoanDesc?: string;   // 담보대출 상세
  historyDetail?: string;        // 과거 회생/파산/신복위 상세 이력
  inboundPath?: string;          // 유입 경로
  partnerId?: string;            // 연계 거래처/법률사무소 ID
  reminders?: import('./types/leadTypes').ReminderItem[]; // 리마인더 목록
  // ── 배정 지시 이력 ──
  assignmentDirectives?: AssignmentDirective[];
  // ── 부채증명서 발급 대행 및 1차 실물 등기 관리 ──
  debtCertificateOrders?: DebtCertificateOrder[];
  postalCarrier?: string;              // 1차 서류 배송사 (EPOST, GS25, CU, CJ 등)
  postalTrackingNumber?: string;       // 1차 서류 등기/운송장 번호
  postalDispatchedAt?: string;         // 고객 발송 등록 일시
  isSealKeptInSafe?: boolean;          // 인감도장 사무소 금고 보관 여부
  // ── 2026 변제계획안 (D5110/D5111) ──
  repaymentPlan?: RepaymentPlanData;
  // ── 2026 개인파산 및 면책 동시신청 종합 데이터 ──
  bankruptcyData?: BankruptcyFullCaseData;
  // ── 2026 법원 제출용 진술서 (개인회생/파산 고객 작성 및 AI 연동) ──
  courtStatement?: import('./types/statementTypes').CourtStatementData;
  // ── 대법원 전산양식 D5103 수입 및 지출에 관한 목록 ──
  incomeExpenseD5103?: import('./types/incomeExpenseTypes').IncomeExpenseD5103Data;
  // ── 대법원 전산양식 D5102 재산목록 (11대 자산 가치 평가) ──
  propertyListD5102?: import('./types/propertyTypes').PropertyListD5102Data;
  // ── 3단계 서류 허브 상태 스냅샷 (Stage3DocumentsHubView에서 저장) ──
  stage3DocsState?: Record<string, unknown>;
  // ── 의뢰인 제출: 통장 거래내역 소명표 / 부채증명서 발급용 채권기관 세부정보 ──
  bankStatementAudit?: import('./types/bankAuditTypes').BankStatementAuditData;
  debtIntake?: import('./services/repayment/debtIntakeRuleService').ClientDebtIntakePayload;
  // ── 리걸플로형 표준 13단계 파이프라인 & 개시결정 요약 ──
  thirteenStage?: LegalFlowRehabStage | LegalFlowBankruptcyStage | string;
  isDismissedRevoked?: boolean; // 기각 및 폐지 플래그 (선택/해제 가능)
  decisionSummary?: DecisionSummaryData; // 개시결정 요약본 데이터
  // ── 의뢰인 공동인증서(NPKI) 및 금융인증서 안전 금고 ──
  certificateVault?: CertificateVaultData;
  // ── 대법원 전산양식 D5101 개인회생절차 개시신청서 본안 편집 데이터 ──
  petitionInfo?: CourtPetitionData;
  // ── (옛 필드, 쓰지 않음) 통화 기록·녹음은 서버 client_comm_logs·call_recordings ──
  recordings?: import('./types/leadTypes').RecordingItem[];
  aiSummary?: string;
  communicationLogs?: import('./types/leadTypes').CommunicationLog[];
  googleDriveConfig?: import('./types/leadTypes').GoogleDriveConfig;
}

// ── 2026 대한민국 법원 개인회생절차 개시신청서 본안(D5101) 데이터 ──
export interface CourtPetitionData {
  courtName?: string;               // 관할법원 (예: 서울회생법원)
  clientName?: string;              // 신청인 성명
  rrnFront?: string;                // 주민등록번호 앞자리
  rrnBack?: string;                 // 주민등록번호 뒷자리
  phone?: string;                   // 휴대전화
  tel?: string;                     // 집/직장 유선전화
  residentAddress?: string;         // 주민등록상 주소
  residentPostcode?: string;        // 주민등록상 우편번호
  currentAddress?: string;          // 현주소(실거주지)
  currentPostcode?: string;         // 현주소 우편번호
  companyName?: string;             // 직장명
  companyAddress?: string;          // 직장 주소
  companyPostcode?: string;         // 직장 우편번호
  incomeType?: 'salary' | 'business'; // 소득 유형 (급여소득자 vs 영업소득자)
  servicePlaceType?: 'firm' | 'client'; // 송달장소 구분 (대리인 사무소 vs 채무자 주소지)
  servicePlaceAddress?: string;     // 송달장소 주소
  servicePlacePostcode?: string;    // 송달장소 우편번호
  serviceRecipient?: string;        // 송달영수인 성명 (예: 변호사 김변호)
  lawyerName?: string;              // 대리인 변호사 성명
  firmName?: string;                // 법무법인/법률사무소 명칭
  firmAddress?: string;             // 대리인 사무실 주소
  firmPhone?: string;               // 대리인 사무실 전화번호
  firmFax?: string;                 // 대리인 사무실 팩스
  firmEmail?: string;               // 대리인 이메일
  refundBank?: string;              // 환급계좌 은행명
  refundAccount?: string;           // 환급계좌 번호
  refundAccountHolder?: string;     // 환급계좌 예금주
  smsNotificationConsent?: boolean; // 휴대전화 정보수신 신청 여부
  smsNotificationPhone?: string;    // SMS 수신 휴대전화 번호
  petitionReasonDetail?: string;    // 파산원인 및 신청이유 상세 서술문
  updatedAt?: string;               // 최종 수정일시
}

export interface RepaymentEntry {
  id: string;
  round: number;
  amount: number;
  dueDate: string;
  paidDate?: string;
  status: 'pending' | 'paid' | 'missed';
}

// ── 전담 변호사 선임 ──
export interface LawyerAppointment {
  id: string;
  clientId: string;
  clientName: string;
  lawyerId: string;
  lawyerName: string;
  lawyerAvatar: string;
  lawyerRegion?: string;
  status: 'active' | 'cancelled';
  appointedAt: string;
  cancelledAt?: string;
  cancelReason?: string;
  cancelDetail?: string;
  consultRequestId: string;
}

export const APPOINTMENT_CANCEL_REASONS = [
  '다른 변호사님과 상담해보고 싶어요',
  '응답이 너무 느려요',
  '상담 내용이 만족스럽지 않아요',
  '비용이 부담되어요',
  '더 이상 법률 도움이 필요없어요',
  '기타',
] as const;


// ── 고객 연락처 공개 및 제안서 소통 게이팅 상태 ──
export type ContactDisclosureStatus = 
  | 'anonymous'        // Phase 1: 100% 스텔스 익명 (이름: 가명, 전화번호: 미공개)
  | 'proposal_sent'    // Phase 2: 제안서 발송됨, 고객 열람/연락처 제공 대기
  | 'contact_shared';  // Phase 3: 고객이 제안서 확인 후 연락처 제공 및 전화상담 요청

export interface ConsultRequest {
  id: string;
  clientId: string;
  clientName: string;
  stealthNickname?: string;               // 스텔스 가명 (예: "다시한번44", "은빛수달_59")
  realClientName?: string;                // 실제 고객 실명 (고객 동의 시 공개)
  contactDisclosureStatus?: ContactDisclosureStatus; // 연락처 공개 상태
  createdByLawyerId?: string;             // 변호사가 직접 등록한 외부 의뢰인 요청 (DB: created_by_lawyer_id)
  /** 변호사 화면 전용: 이 요청에서 내 자리 상태 (20261031001300) */
  mySeatStatus?: 'requested' | 'reviewing' | 'proposed' | 'chosen' | 'declined' | 'expired' | 'withdrawn' | 'released';
  /** 변호사 화면 전용: 응답 기한 (요청 다음 날부터 2영업일째 끝) */
  myRespondBy?: string;
  contactSharedAt?: string;               // 연락처 제공 동의 일시
  phoneMasked?: boolean;                  // 전화번호 마스킹 여부
  name?: string;
  court?: string;
  region?: string;
  caseType?: CaseType;
  category?: string;
  caseCategory?: 'individual_rehab' | 'individual_bankruptcy' | 'other';
  phone: string;
  requestType: RequestType;
  maxParticipants: number;
  status: ConsultStatus;
  assignedLawyerId?: string; // 배정된 변호사 ID
  assignedLawyerEmail?: string; // 배정된 변호사 이메일
  assigneeId?: string;       // 담당 직원/변호사 ID
  selectedLawyerId?: string; // If 'direct' — 채팅이 개시된 변호사 ID
  selectedLawyerIds?: string[]; // 의뢰인이 지정한 변호사 ID 목록 (최대 3명)
  selectedLawyerEmails?: string[]; // 의뢰인이 지정한 변호사 이메일 목록
  proposals?: ConsultProposal[]; // 변호사들이 제출한 솔루션/비용 제안서 목록
  acceptedLawyerIds?: string[];   // 제안서 수락 → 상담 활성화된 변호사 목록
  rejectionNotified?: boolean;    // 미매칭 알림 발송 완료 여부
  createdAt: string;
  title: string;
  content: string;
  financialProfile: FinancialProfile;
  /** 의뢰인 정리 자료 v2 (답한 그대로, 원 단위, I-4) */
  intake?: import('./services/intake/clientIntakeV2').ClientIntakeV2 | null;
  /** 의뢰인이 정리 자료를 마지막으로 고친 때 (처음 저장 뒤) */
  intakeUpdatedAt?: string;
  /** 관리자 스팸 숨김 (023, 원문은 보존) */
  adminHidden?: boolean;
  adminHiddenReason?: string;
  phoneConsultationRequested?: boolean;
  safeNumber?: string;
  safeNumberAssignedAt?: string;
  safeNumberExpiresAt?: string;
  // 의뢰인 진입 카테고리 (변호사 측에서만 표시)
  entryCategory?: {
    type: 'debt_type' | 'solution' | 'general';  // 채무유형 / 해결방법 / 일반
    id: string;       // remedyData key 또는 solutionType
    label: string;    // 표시 이름 (예: "카드론·리볼빙 연체", "개인회생")
  };
}

// ── 변호사 솔루션/비용 제안서 ──
export interface ConsultProposal {
  id: string;
  lawyerId: string;
  lawyerName: string;
  lawyerAvatar: string;
  firmName: string;
  feasibility: string;       // 진행 가능성/성공률 의견
  monthlyPayment: number;    // 예상 월 변제금 (만원)
  duration: number;          // 변제 기간 (개월)
  reductionRate: number;     // 예상 탕감률 (%)
  totalReduction: number;    // 총 탕감액 (만원)
  fee: number;               // 수임 비용 (만원)
  installment: string;       // 분납 조건
  remark: string;            // 변호사 솔루션 한줄 의견
  createdAt: string;
  // ── 제안서 컨펌 워크플로우 (변호사법 준수) ──
  approvalStatus?: 'approved' | 'pending' | 'rejected';  // 기본값 'approved' (변호사 직접 작성)
  createdByStaffId?: string;     // 직원이 작성한 경우 직원 ID
  createdByStaffName?: string;   // 직원명
  approvedByLawyerId?: string;   // 승인한 변호사 ID
  approvedByLawyerName?: string; // 승인한 변호사명
  approvedAt?: string;           // 승인 일시
  rejectionReason?: string;      // 반려 사유
  proposalData?: any;            // 원본 ProposalData (검토용 전체 데이터)
  /** 절차 (B-5d) — 'bankruptcy'면 월 변제금·기간 없음 */
  procedureType?: 'rehab' | 'bankruptcy';
  /** 유효기간 (일, 기본 30) */
  validDays?: number;
  expiresAt?: string;
  /** 발송 스냅샷 (입력 요약·확정값·기준 연도, services/proposal/clientProposalModel.ProposalSnapshot) */
  snapshot?: any;
  viewedAt?: string;             // 고객 제안서 열람 시각
  phoneConsultRequestedAt?: string; // 고객 전화상담 요청 시각
}

export interface ConsultParticipant {
  id: string;
  consultRequestId: string;
  lawyerId: string;
  joinedAt: string;
}

export interface ConsultMessage {
  id: string;
  consultRequestId: string;
  senderType: 'client' | 'lawyer' | 'system';
  senderId: string;
  senderName: string;
  message: string;
  content?: string; // 호환성 별칭
  createdAt: string;
  targetLawyerId?: string; // 비교 상담 모드에서 의뢰인 메시지의 대상 변호사 식별용
  /** 이 기기에서만 쓰는 전송 상태 (서버에 저장하지 않음). 없으면 전송 완료로 본다. */
  deliveryStatus?: 'sending' | 'failed';
}

export interface LawFirm {
  id: string;
  name: string;
  region: string;
}

export interface Team {
  id: string;
  lawFirmId: string;
  name: string;
}

export type UserRole = 'LAWYER' | 'STAFF' | 'ADMIN';

export type LawyerFirmType = 'INDIVIDUAL' | 'LAW_FIRM' | 'ASSOCIATE';

export const LAWYER_FIRM_TYPE_LABELS: Record<LawyerFirmType, { label: string; badge: string; color: string; bgColor: string; desc: string }> = {
  INDIVIDUAL: { label: '1인 개인 법률사무소', badge: '개인사무소', color: 'text-sky-400', bgColor: 'bg-sky-500/10', desc: '단독 개업 변호사 (본인 사업자등록증 + 신분증)' },
  LAW_FIRM:   { label: '법무법인 / 팀 대표',   badge: '법무법인 대표', color: 'text-purple-400', bgColor: 'bg-purple-500/10', desc: '법인 또는 여러 변호사가 함께 일하는 사무소 (대표/관리자)' },
  ASSOCIATE:  { label: '소속(어쏘) 변호사',     badge: '소속 변호사', color: 'text-emerald-400', bgColor: 'bg-emerald-500/10', desc: '이미 등록된 로펌의 소속 변호사 (초대 링크 또는 로펌 소속)' },
};

export interface User {
  id: string;
  lawFirmId: string;
  teamId: string;
  name: string;
  email?: string; // 이메일 주소
  firmName?: string; // 소속 법률사무소/법인 명칭 (직접 설정 가능)
  firm?: string;     // firmName 호환성 별칭
  firmType?: LawyerFirmType; // 1인 개인 | 법무법인 대표 | 소속 변호사
  businessNumber?: string; // 소속 사무소 사업자등록번호
  ntsStatus?: string; // 국세청 검증 상태 ('VALID' | 'INVALID' | 'UNCHECKED')
  role: UserRole;
  fields: string[];
  region: string;
  /** 상담 방식 (방문·전화·영상). 전화·영상이 있으면 '비대면 가능'으로 찾을 수 있다 (LD-6) */
  consultModes?: Array<'visit' | 'phone' | 'video'>;
  avatar: string;
  bio: string;
  recentActivity: string;
  matchedCount: number;
  // [SECURITY] 비밀번호 필드 없음 — 변호사 인증은 Supabase Auth(소셜) + lawyer_accounts 매핑으로만 판정
  approved?: boolean; // Admin approval status for lawyers (UI 표시용; DB 권한은 lawyer_accounts.approved)
  licenseImageData?: string; // (예전) 변호사 등록증 이미지 Base64 — 새로 쓰지 않음, 서버가 지움
  licenseImagePath?: string; // 변호사 등록증 비공개 저장소 경로 (lawyer-licenses, OP-8)
  licenseNumber?: string; // 변호사 등록번호
  licenseStatus?: 'pending' | 'verified' | 'rejected' | 'suspended'; // 자격 심사 상태
  avatarData?: string; // 프로필 사진 (Base64 Data URL, 파일 업로드 시)
  // ── 미니홈피 프로필 확장 필드 ──
  catchphrase?: string; // 한줄 캐치프레이즈
  career?: string[]; // 경력 사항
  education?: string; // 학력
  certYear?: string; // 변호사 자격 (자유 입력, 예: 제7회 변호사시험 합격)
  /** 변호사 자격 취득 연도 (선택). 'N년차'는 등록번호 대조가 끝난 변호사만 표시 (LD-4·LD-5) */
  admittedYear?: number;
  /** 대한변호사협회에 등록한 전문분야 (등록한 경우만). '전문' 표시는 이 칸이 있을 때만 (LD-4) */
  kbaSpecialty?: string;
  /** 이용 정보 (NF-12): 수임료 분할 납부 가능 여부 — 금액은 적지 않는다(견적 비교 방지) */
  feeInstallmentAvailable?: boolean;
  /** 이용 정보 (NF-12): 평일 저녁·주말 상담 가능 여부 */
  afterHoursConsult?: boolean;
  barAssociation?: string; // 소속 변호사회
  specialties?: string[]; // 주요 업무 키워드 (이전 이름: 상세 전문 분야)
  successRate?: number; // 인가 성공률 (%)
  totalCases?: number; // 누적 수임 건수
  avgRepaymentRate?: number; // 평균 변제율 (%)
  courtJurisdiction?: string; // 관할 법원
  adTier?: 'top' | 'regional' | 'banner' | 'basic' | null; // 광고 등급 (서버 sync_lawyer_ad_tiers가 노출 중인 주문으로 맞춤)
  adRegion?: string; // 지역 상단 노출 구매 지역
  // ── 공식 채널 링크 ──
  websiteUrl?: string; // 공식 홈페이지 URL
  youtubeUrl?: string; // 유튜브 채널 URL
  blogUrl?: string; // 네이버 블로그 URL
  // ── 사무소 정보 (변호사가 직접 등록한 경우에만 공개 프로필에 노출) ──
  officeAddress?: string;   // 사무소 도로명 주소
  officePhone?: string;     // 사무소 대표 전화
  officeHours?: string;     // 상담 가능 시간
  officeDirections?: string; // 대중교통·주차 안내
  consultationFee?: string; // 초기 상담 비용 안내 (예: "첫 상담 무료", "30분 5만원")
  // ── AI 유료 기능 (어드민 활성화) ──
  aiCaseAnalysisEnabled?: boolean;       // AI 사건 분석 활성화 여부 (어드민 제어)
  aiCaseAnalysisActivatedAt?: string;    // 활성화 일시
  aiCaseAnalysisDeactivatedAt?: string;  // 비활성화 일시
  aiCaseAnalysisNote?: string;           // 어드민 메모 (계약 조건, 기간 등)
  // ── 법무법인 직인/인장 및 서명 설정 (리걸플로 벤치마킹) ──
  sealInfo?: LawyerSealInfo;
}

// ═══════════════════════════════════════════════
// 리걸플로형 표준 13단계 파이프라인 & 개시결정 요약
// ═══════════════════════════════════════════════

export type LegalFlowRehabStage = 
  | 'consult_waiting'      // 상담대기
  | 'consult_completed'    // 상담완료
  | 'contract_done'        // 계약
  | 'doc_prep'             // 서류준비
  | 'petition_drafting'    // 신청서 작성 진행중
  | 'petition_submitted'   // 신청서 제출
  | 'prohibition_order'    // 금지명령
  | 'correction_period'    // 보정기간
  | 'commencement'         // 개시결정
  | 'creditor_meeting'     // 채권자 집회기일
  | 'confirmation'         // 인가결정
  | 'dismissed_revoked'    // 기각 및 폐지
  | 'completed';           // 종료

export type LegalFlowBankruptcyStage = 
  | 'consult_waiting'      // 상담대기
  | 'consult_completed'    // 상담완료
  | 'contract_done'        // 계약
  | 'doc_prep'             // 서류준비
  | 'petition_drafting'    // 신청서 작성 진행중
  | 'petition_submitted'   // 신청서 제출
  | 'bankruptcy_declared'  // 파산선고
  | 'hearing_date'         // 의견청취기일
  | 'asset_liquidation'    // 재산 환가 및 배당
  | 'bankruptcy_closed'    // 파산폐지
  | 'discharge_granted'    // 면책결정
  | 'discharge_denied'     // 면책 불허가
  | 'completed';           // 종료

export interface LegalFlowStageConfig {
  id: string;
  label: string;
  shortLabel: string;
  order: number;
  isCourtStage: boolean; // 법원 접수 이후 단계인지 여부
}

export const LEGALFLOW_REHAB_STAGES: LegalFlowStageConfig[] = [
  { id: 'consult_waiting', label: '상담대기', shortLabel: '대기', order: 1, isCourtStage: false },
  { id: 'consult_completed', label: '상담완료', shortLabel: '상담', order: 2, isCourtStage: false },
  { id: 'contract_done', label: '계약', shortLabel: '계약', order: 3, isCourtStage: false },
  { id: 'doc_prep', label: '서류준비', shortLabel: '서류', order: 4, isCourtStage: false },
  { id: 'petition_drafting', label: '신청서 작성 진행중', shortLabel: '작성중', order: 5, isCourtStage: false },
  { id: 'petition_submitted', label: '신청서 제출', shortLabel: '접수', order: 6, isCourtStage: true },
  { id: 'prohibition_order', label: '금지명령', shortLabel: '금지', order: 7, isCourtStage: true },
  { id: 'correction_period', label: '보정기간', shortLabel: '보정', order: 8, isCourtStage: true },
  { id: 'commencement', label: '개시결정', shortLabel: '개시', order: 9, isCourtStage: true },
  { id: 'creditor_meeting', label: '채권자 집회기일', shortLabel: '집회', order: 10, isCourtStage: true },
  { id: 'confirmation', label: '인가결정', shortLabel: '인가', order: 11, isCourtStage: true },
  { id: 'dismissed_revoked', label: '기각 및 폐지', shortLabel: '폐지', order: 12, isCourtStage: true },
  { id: 'completed', label: '종료', shortLabel: '종료', order: 13, isCourtStage: true },
];

export const LEGALFLOW_BANKRUPTCY_STAGES: LegalFlowStageConfig[] = [
  { id: 'consult_waiting', label: '상담대기', shortLabel: '대기', order: 1, isCourtStage: false },
  { id: 'consult_completed', label: '상담완료', shortLabel: '상담', order: 2, isCourtStage: false },
  { id: 'contract_done', label: '계약', shortLabel: '계약', order: 3, isCourtStage: false },
  { id: 'doc_prep', label: '서류준비', shortLabel: '서류', order: 4, isCourtStage: false },
  { id: 'petition_drafting', label: '신청서 작성 진행중', shortLabel: '작성중', order: 5, isCourtStage: false },
  { id: 'petition_submitted', label: '신청서 제출', shortLabel: '접수', order: 6, isCourtStage: true },
  { id: 'bankruptcy_declared', label: '파산선고', shortLabel: '선고', order: 7, isCourtStage: true },
  { id: 'hearing_date', label: '의견청취기일', shortLabel: '청취', order: 8, isCourtStage: true },
  { id: 'asset_liquidation', label: '재산 환가 및 배당', shortLabel: '배당', order: 9, isCourtStage: true },
  { id: 'bankruptcy_closed', label: '파산폐지', shortLabel: '폐지', order: 10, isCourtStage: true },
  { id: 'discharge_granted', label: '면책결정', shortLabel: '면책', order: 11, isCourtStage: true },
  { id: 'discharge_denied', label: '면책 불허가', shortLabel: '불허가', order: 12, isCourtStage: true },
  { id: 'completed', label: '종료', shortLabel: '종료', order: 13, isCourtStage: true },
];

export interface DecisionSummaryData {
  courtName?: string;
  caseNumber?: string;
  commencementDate?: string;     // 개시결정일
  totalDebt: number;             // 총 채무액 (만 원)
  totalRepayment: number;        // 총 변제액 (만 원)
  repaymentRate: number;         // 변제율 (%)
  totalDischarged: number;       // 면책 예상액 (만 원)
  dischargeRate: number;         // 면책율/탕감율 (%)
  monthlyPayment: number;        // 월 변제금 (만 원 또는 원)
  repaymentMonths: number;       // 변제 기간 (기본 36개월)
  virtualAccountBank?: string;   // 예: 신한은행
  virtualAccountNumber?: string; // 법원 납부 전용 가상계좌
  firstPaymentDate?: string;     // 첫 회차 납입일
  specialMemo?: string;          // 유의사항 메모
}

export interface LawyerSealInfo {
  firmLogoUrl?: string;          // 법무법인 로고 (Data URL)
  lawyerSealUrl?: string;        // 변호사 직인/인장 도장 (투명 PNG Data URL)
  signUrl?: string;              // 서명 이미지
  autoSealContract?: boolean;    // 전자계약서 자동 날인
  autoSealPetition?: boolean;    // 신청서 및 위임장 자동 날인
  autoSealCorrection?: boolean;  // 보정서 자동 날인
  updatedAt?: string;
}

export type Lawyer = User;

export type CaseStatus = 'document' | 'filing' | 'commencement' | 'approval' | 'discharge';

export interface Case {
  id: string;
  clientId: string;
  clientName: string;
  phone: string;
  status: CaseStatus;
  assignedLawyerId: string;
  assignedLawyerName: string;
  debtTotal: number;
  income: number;
  createdAt: string;
  updatedAt: string;
  notes: string[];
}

// --- Rehabilitation Consultation Intake & Calculation Types ---

export interface BaseInfo {
  disposable: number;
  living: number;
  debtTotal: number;       // 안분 변제 대상 채무 (무담보 + 담보부 부족액)
  liq: number;
  // ─── 법원 기준 채무 분류 (선택적 확장) ───
  grossDebtTotal?: number;          // 총 명목 채무 (원금 합계, 모든 유형)
  debtTotalWithInterest?: number;   // 채권현재액 (원금 + 이자, UI 표시용)
  unsecuredDebt?: number;           // 무담보 채권 원금
  securedDebt?: number;             // 담보부 채권 원금
  securedRecovery?: number;         // 별제권 행사 예상 변제액
  securedDeficit?: number;          // 별제권 행사 후 부족액 (일반채권 편입분)
  taxDebt?: number;                 // 세금/우선권 채권 원금
  priorityDebt?: number;            // 건강보험/연금 미납 등 우선 변제 채권
  totalInterest?: number;           // 이자 합계 (변제율 0%)
}

export interface ClientSummary {
  name: string;
  age: number;
  monthlyIncome: number;
  dependents: number;
  court: string;
  residence: string;
  caseNumber?: string;
}

export interface CalculationRow {
  m: number;
  monthly: number;
  total: number;
  needCutPct: number;
  mode: string;
}

export interface Top3Item {
  label?: string;
  m: number;
  monthly: number;
  total: number;
  needCutPct: number;
  mode: string;
  limits?: string;
  why?: string;
}

export interface Alert {
  type: string;
  message: string;
  severity: 'info' | 'warn' | 'error';
}

export interface PreferredPlan {
  m: number;
  monthly: number;
  total: number;
  mode: string;
  why?: string;
}

// ─── 계산 과정 상세 분석 (보고서용) ───
export interface BreakdownDependents {
  minorChildren: number;
  recognizedMinorChildren: number;
  spouseAsDependant: number;
  adultChildren: number;
  otherDependents: number;
  totalDependents: number;
  spouseIncomeRatio: number;
  childRecognitionRate: number;
  householdSize: number;
  rules: string[];
}

export interface BreakdownHousing {
  actualExpense: number;
  includedInMedian: number;
  additionalLimit: number;
  recognized: number;
  region: string;
  householdSizeUsed: number;
  rules: string[];
}

export interface BreakdownEducation {
  actualExpense: number;
  limitPerChild: number;
  childCount: number;
  recognized: number;
  rules: string[];
}

export interface BreakdownMedical {
  actualExpense: number;
  includedInMedian: number;
  recognized: number;
  rules: string[];
}

export interface BreakdownOtherLiving {
  actualExpense: number;
  recognized: number;
  eligible: boolean;
  eligibilityReason: string;
  rules: string[];
}

export interface BreakdownLivingCost {
  baseMedianIncome: number;
  basicLivingCost: number;
  householdSize: number;
  housing: BreakdownHousing;
  education: BreakdownEducation;
  specialEducation: BreakdownEducation;
  medical: BreakdownMedical;
  otherLiving: BreakdownOtherLiving;
  totalAdditional: number;
  totalLivingCost: number;
  rules: string[];
}

export interface BreakdownRepayment {
  disposableIncome: number;
  minTotalByDebtScale: number;
  minRepaymentRule: string;
  generalMinMonthly: number;
  liquidationValue: number;
  liquidationGuaranteeMonthly36: number;
  rules: string[];
}

export interface BreakdownLiquidation {
  items: { label: string; amount: number; rule: string }[];
  totalBeforeExemption: number;
  exemptions: { label: string; amount: number }[];
  spouseAssetContribution: number;
  spouseAssetRule: string;
  retirementPayContribution: number;
  retirementPayRule: string;
  totalLiquidationValue: number;
  rules: string[];
}

export interface CalculationBreakdown {
  dependents: BreakdownDependents;
  livingCost: BreakdownLivingCost;
  repayment: BreakdownRepayment;
  liquidation: BreakdownLiquidation;
}

export interface ComputeResponse {
  caseId: string;
  ownerId: string;
  status: string;
  client: ClientSummary;
  base: BaseInfo;
  allow2435: boolean;
  rows: CalculationRow[];
  top3: Top3Item[];
  preferred: PreferredPlan | null;
  alerts: Alert[];
  breakdown?: CalculationBreakdown;
  contractId?: string;
  rawIntake?: IntakeData | null;
  portalPassword?: string;
}

export interface CallLog {
  CallID: string;
  CaseID: string;
  ownerId?: string;
  ownerName?: string;
  PhoneNumber: string;
  FileName: string;
  Type: 'audio' | 'text' | 'other';
  UploadTime: string;
  TextLink: string;
  AudioLink: string;
  Summary: string;
  Status: 'READY' | 'TO_SUMMARIZE' | 'DONE';
}

export type AssetOwner = 'self' | 'spouse';
export type AssetType = 
  | 'deposit' 
  | 'realestate' 
  | 'realestate_general'
  | 'vehicle' 
  | 'land' 
  | 'savings' 
  | 'stock' 
  | 'business_vehicle'
  | 'license' 
  | 'insurance'
  | 'severance'
  | 'other'
  | 'business_deposit'
  | 'business_premium'
  | 'business_assets'
  | 'business_receivables';
export type DebtType = 'unsecured' | 'secured' | 'tax' | 'priority';
export type IncomeType = 'worker' | 'worker_no_ins' | 'freelancer' | 'business' | 'unemployed';
export type PayType = 'bank' | 'cash' | 'crypto';

export interface Creditor {
  id: string;
  name: string;
  postalCode: string;
  address: string;
  jurisdictionAddress?: string;
  phone: string;
  fax: string;
}

export interface DebtItem {
  id: string;
  creditor: string;
  principal: number;
  interest: number;
  type: DebtType;
  isGamblingOrLuxury: boolean;
  isRecent: boolean;
  address?: string;
  postalCode?: string;
  phone?: string;
  fax?: string;
  issuanceDate?: string;
}

export interface AssetDetail {
  id: string;
  owner: AssetOwner;
  type: AssetType;
  description: string;
  marketValue: number;
  loanBalance: number;
  hasPledge: boolean;
  isExempt: boolean;
}

export interface BusinessInfo {
  periodMonths: number;
  deposit: number;
  rent: number;
  facilityCost: number;
}

export interface IncomeSource {
  id: string;
  type: IncomeType;
  amount: number;
  tenureYears?: number;
  payType?: PayType;
  businessInfo?: BusinessInfo;
}

export interface SpecialCircumstances {
  singleParent: boolean;
  basicLivelihood: boolean;
  rentFraud: boolean;
  severeDisability: boolean;
}

export interface ExtraLivingCost {
  utilities: number;
  education: number;
  specialEducation: number;
  medical: number;
  other: number;
  highIncomeExtraLimit?: number;
}

export interface PrevHistory {
  exists: boolean;
  caseNumber?: string;
  dischargeYear?: string;
}

export interface FeeLoanInfo {
  useFeeLoan: boolean;
  amount: number;
  term: number;
  contractDate: string;
  firstRepaymentDate: string;
  interestRate: number;
}

export interface ConsultationLog {
  id: string;
  date: string;
  consultantId: string;
  consultantName: string;
  content: string;
}

export interface IntakeData {
  ownerId?: string;
  clientName: string;
  phoneNumber: string;
  birthDate: string;
  gender?: 'male' | 'female'; // 성별
  consultDate: string;
  applyYear?: number;
  dbVendor: string;
  portalPassword?: string;
  
  prevHistory: PrevHistory;

  caseNumber?: string;
  caseType: CaseType;
  residence: string;
  workplace: string;
  selectedCourt: string;
  
  maritalStatus: 'single' | 'married' | 'divorced' | 'divorced_sending' | 'divorced_receiving';
  spouseIncome?: number;
  childSupportCost?: number; 
  minorChildren: number;
  minorChildrenFullRecognition: boolean;
  
  adultChildrenCount?: number;
  adultChildrenDetails?: { birthDate: string }[];

  otherDependents: number;
  
  incomeSources: IncomeSource[];
  
  monthlyLivingCost: number;
  monthlyRent: number;
  monthlyInsurance: number;
  extraLivingCost: ExtraLivingCost;

  specialCircumstances: SpecialCircumstances;

  assets: AssetDetail[];
  debts: DebtItem[];
  consultationLogs: ConsultationLog[];
  notes?: string;
  clientNotes?: string[];
  speculativeLoss?: number; // 1년 이내 투자 손실 (원 단위)
  gamblingLoss?: number;    // 1년 이내 도박 채무 (원 단위)
  legalActions?: string[];
  retirementPensionType?: 'pension' | 'none' | 'unknown';
  retirementPay?: number;   // 예상 퇴직금 (원 단위)
  
  feeTotal?: number;
  feeInstallments?: number;
  feeStartDate?: string;
  feeLoanInfo?: FeeLoanInfo;
  housingType?: 'rent' | 'jeonse' | 'owned' | 'free' | 'dormitory'; // 거주 형태
  housingContractHolder?: 'self' | 'spouse' | 'others'; // 계약 명의자
  depositLoan?: number; // 보증금 대출금 (원 단위)
  age?: number;
  specialCondition?: 'none' | 'basic_recipient' | 'severe_disability' | 'elderly' | 'single_parent' | 'rent_fraud';
  monthlyFixedExpenses?: number;
  spouseAsset?: number;
}

export interface MedianIncomeTable {
  values: Record<number, number>; 
  incrementOver7: number;
}

export interface LeibnizTable {
  m24: number;
  m36: number;
  m48: number;
  m60: number;
}

export interface GlobalPolicy {
  pminThreshold: number; 
  pminRateBelow: number; 
  pminRateAbove: number; 
  pminFixedAbove: number; 
  overpaymentWarnRatio: number; 
  insuranceWarnRatio: number; 
  reduceMax36: number; 
  reduceMax60: number; 
  spouseIncomeRatioUnder: number;
  spouseIncomeRatioUnderRate: number;
  spouseIncomeRatioBetween: number;
  spouseIncomeRatioBetweenRate: number;
  spouseIncomeRatioOverRate: number;
}

export interface AiFeatureConfig {
  model: string;
  prompt: string;
}

export interface AiSettings {
  reportGenerator: AiFeatureConfig & {
    defaultTone: 'formal' | 'friendly' | 'analytical';
    defaultLength: 'short' | 'medium' | 'detailed';
  };
  statementGenerator: AiFeatureConfig;
  imageLeadExtractor: AiFeatureConfig;
  callSummarizer: AiFeatureConfig;
}

export type RegionKey = 'Seoul' | 'Overcrowded' | 'Metro' | 'Others';

export interface CourtRegionMapItem {
  keyword: string;
  court: string;
  /** 주거비 지역 구분 (생계비 추가 주거비 한도) */
  region: RegionKey;
  /** 소액임차보증금 지역 구분 (주택임대차보호법 시행령 제10·11조, LS-9). 없으면 법령 판정 */
  smallLeaseRegion?: RegionKey;
}

export interface DepositRule {
  limit: number;
  deduct: number;
}

export interface AssetExemptionRules {
  deposit: number;
  insurance: number;
  smallDeposit?: number;
  basicLivingCost?: number;
}

export interface EducationCostRules {
  additionalLimit: number;
  includedInMedian: number;
  totalLimit: number;
}

export interface MedicalCostInclusion {
  [householdSize: number]: number;
}

export interface AdultChildDependentCriteria {
  minAge: number;
  maxAge: number;
  incomeLimit: number;
  grossIncomeLimit: number;
}

export interface HousingCostRule {
  additionalLimit: number;
  includedInMedian: number;
  totalLimit: number;
}

export interface YearlyPolicy {
  medianIncome: MedianIncomeTable;
  depositRules: Record<RegionKey, DepositRule>;
  housingCostLimits: Record<RegionKey, Record<number, HousingCostRule>>;
  assetExemptions: AssetExemptionRules;
  educationCost: EducationCostRules;
  specialEducationCost: EducationCostRules;
  medicalCostIncludedInMedian: MedicalCostInclusion;
  highIncomeEarnerMultiplier: number;
  highIncomeRepaymentRateThreshold: number;
  adultChildDependentCriteria: AdultChildDependentCriteria;
}

export interface CourtConfig {
  description: string;
  includeSpouseProperty: boolean;
  includeCryptoStock: boolean;
  shortPlanRule: boolean;
  allowAdditionalLivingCost: boolean;
  allowOtherLivingCost: boolean;
}

export type PermissionKey = 
  | 'manage_users'
  | 'access_settings'
  | 'view_all_leads'
  | 'assign_leads'
  | 'delete_data'
  | 'export_data'
  | 'manage_contracts'
  | 'manage_fees';

export interface PermissionConfig {
  [role: string]: Record<PermissionKey, boolean>;
}

export interface StatusItem {
  key: string;
  label: string;
  color: string;
}

export interface StatusConfig {
  preContract: StatusItem[];
  postContract: StatusItem[];
}

export interface AppSettings {
  activeVersion: string; 
  leibniz: LeibnizTable;
  policy: GlobalPolicy;
  aiConfig: AiSettings;
  companyLogo?: string;
  dbVendors: string[];
  caseTypes: { key: string; label: string; }[];
  courtRegionMap: CourtRegionMapItem[]; 
  courtConfigs: Record<string, CourtConfig>;
  yearlyPolicies: Record<number, YearlyPolicy>;
  permissions: PermissionConfig;
  statusConfig: StatusConfig;
}

export interface NewsArticle {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  badge?: 'HOT' | 'NEW' | 'BEST' | string | null;
  authorId?: string;
  authorName: string;
  authorAvatar: string;
  views: number;
  date?: string;
  imageUrl: string;
  /** 외부 법률 검토 (R6·쟁점 33): 실제로 검토받은 글만. 표시는 '법률 검토: 소성록 변호사(검토일)' */
  legalReview?: { reviewer: string; reviewedOn: string };
}

export interface QAAnswer {
  lawyerName: string;
  lawyerAvatar: string;
  answer: string;
  badge?: string;
  createdAt?: string;
  lawyerId?: string;
}

export interface ClientQA {
  id: string;
  category: string;
  question: string;
  author: string;
  answer: string;
  lawyerName: string;
  lawyerAvatar: string;
  badge: string;
  additionalAnswers?: QAAnswer[];
  isSecret?: boolean;
  authorId?: string;
  createdAt?: string;
  content?: string;
  status?: 'waiting' | 'answered';
  /** 첫 답변 변호사 ID (동명이인 구분) */
  lawyerId?: string;
  answeredAt?: string;
  /** 금지 표현이 걸려 관리자 검토를 기다리는 변호사 답변 (공개 화면에 표시하지 않음) */
  pendingAnswers?: Array<QAAnswer & { flaggedTerms?: string[] }>;
}

export interface SuccessReview {
  id: string;
  title: string;
  category: string;
  author: string;
  /** @deprecated CT-9: 후기 금액 칸 삭제 (예전 데이터 호환용, 화면에 쓰지 않음) */
  originalDebt?: number;
  /** @deprecated CT-9 */
  remainingDebt?: number;
  /** 빈 값이면 변호사 표시 안 함 */
  lawyerId: string;
  lawyerName: string;
  lawyerAvatar: string;
  content: string;
  tags: string[];
  rating?: number;
  /** 실제 이용 후기가 아닌 가상 상담 절차 예시 (별점·이용 인증·변호사 연결 미표시) */
  isExample?: boolean;
  /** CT-9: 실제 후기의 이용자 게시 동의 기록 (관리자 화면에서만 씀, 공개 화면 미표시) */
  consent?: {
    method: ReviewConsentMethod;
    consentedOn: string;
    noPiiChecked?: boolean;
  };
}

export type ReviewConsentMethod = 'written' | 'electronic' | 'email' | 'message';
export const REVIEW_CONSENT_METHOD_LABEL: Record<ReviewConsentMethod, string> = {
  written: '서면 동의서',
  electronic: '전자 동의(화면)',
  email: '이메일 회신',
  message: '문자·카카오톡 회신',
};

export interface MainBanner {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  color: string;
  image: string;
}

export interface AdBanner {
  id: string;
  lawyerId: string;
  lawyerName: string;
  lawyerAvatar: string;
  title: string;
  subtitle: string;
  tagline: string;
  gradient: string;
  isActive: boolean;
}

export interface AdOrder {
  id: string;
  lawyerId: string;
  lawyerName: string;
  productId: string;
  productName: string;
  contractMonths: number;
  monthlyPrice: number;
  totalPrice: number;
  status: 'pending' | 'paid' | 'active' | 'expired' | 'cancelled';
  requestedAt: string;
  paidAt?: string;
  activatedAt?: string;
  expiresAt?: string;
  depositorName?: string;
  bankNote?: string;
  region?: string;
  // 세금계산서 관련
  taxInvoice?: {
    itemKey: string;
    ntsConfirmNum: string;
    issuedAt: string;
    supplyCost: number;
    tax: number;
    totalAmount: number;
    status: 'issued' | 'sent_nts' | 'failed' | 'modified';
  };
  // 수정세금계산서 관련 (광고 취소/환불 시)
  modifiedTaxInvoice?: {
    itemKey: string;
    ntsConfirmNum: string;
    modifyCode: number; // 4: 계약의 해제, 2: 공급가액 변동
    modifyReason: string;
    issuedAt: string;
    supplyCost: number; // 음수(-)
    tax: number;        // 음수(-)
    totalAmount: number;// 음수(-)
    status: 'issued' | 'sent_nts' | 'failed';
  };
  // 변호사 사업자 정보
  buyerCorpNum?: string;
  buyerCorpName?: string;
  buyerCEOName?: string;
  buyerEmail?: string;
  buyerTaxEmail2?: string;
  // 서버 주문 칸 (20261030000700_ad_billing)
  officeId?: string;
  placement?: 'main_banner' | 'top_exposure' | 'regional';
  supplyAmount?: number;
  vatAmount?: number;
  startsOn?: string;
  endsOn?: string;
  reservedUntil?: string;
  cancelledAt?: string;
  cancelReason?: string;
  refundAmount?: number;
  /** 연결된 광고 소재 (AD-5) */
  creativeId?: string;
  /** 연장 신청으로 만든 주문이면 원래 주문 번호 (AD-7) */
  renewedFrom?: string;
}

export interface Notice {
  id: string;
  title: string;
  content: string;
  date: string;
  isImportant: boolean;
  views: number;
  /** 보이는 곳 (CT-6). 없으면 모두 */
  audience?: 'all' | 'client' | 'lawyer';
}
export const noticeForClient = (n: Pick<Notice, 'audience'>) => (n.audience || 'all') !== 'lawyer';
export const noticeForLawyer = (n: Pick<Notice, 'audience'>) => (n.audience || 'all') !== 'client';

// --- Member & Activity Monitoring Types ---
export type MemberStatus = 'active' | 'suspended' | 'pending' | 'withdrawn' | 'dormant';
export type MemberRole = 'CLIENT' | 'LAWYER' | 'STAFF' | 'ADMIN';

export interface Member {
  id: string;
  email?: string;
  phone?: string;
  alias: string;
  role: MemberRole;
  firmType?: LawyerFirmType;
  createdAt: string;
  loginChannel: 'email' | 'google' | 'kakao' | 'naver' | 'sms';
  status: MemberStatus;
  lastActiveAt: string;
}

export interface ActivityLog {
  id: string;
  memberId: string;
  memberName: string;
  role: MemberRole;
  action: 'SIGNUP' | 'LOGIN' | 'CALCULATE' | 'CONSULT_REQUEST' | 'CHAT_SEND' | 'STATUS_CHANGE' | 'ADMIN_ACTION' | 'WITHDRAWAL' | 'QNA_BROWSE' | 'SETTINGS';
  details: string;
  ipAddress: string;
  createdAt: string;
}

// --- 1:1 Inquiries & Basic Config Types ---
export type ClientInquiryCategory = 
  | 'site_usage'
  | 'account'
  | 'diagnosis'
  | 'lawyer_matching'
  | 'other';

export type LawyerInquiryCategory = 
  | 'platform_usage'
  | 'feature_request'
  | 'billing_contract'
  | 'ad_marketing'
  | 'other';

export interface InquiryAttachment {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  /** 예전 첨부(base64). 새 첨부는 비어 있고 path만 (CT-8) */
  dataUrl: string;
  /** 비공개 저장소 inquiry-files 경로 */
  path?: string;
}

export interface ClientInquiry {
  id: string;
  clientId: string;
  clientName: string;
  category?: ClientInquiryCategory;
  contactInfo?: string;
  title: string;
  content: string;
  attachments?: InquiryAttachment[];
  source?: 'inquiry_page' | 'popup_modal';
  tempPassword?: string;  // for non-logged-in users to check inquiry status
  createdAt: string;
  replyContent?: string;
  repliedAt?: string;
  /** CT-8: 접수·확인 중·답변 완료·종결 */
  status: 'pending' | 'in_progress' | 'replied' | 'closed';
}

export interface LawyerInquiry {
  id: string;
  lawyerId: string;
  lawyerName: string;
  category: LawyerInquiryCategory;
  title: string;
  content: string;
  attachments: InquiryAttachment[];
  createdAt: string;
  replyContent?: string;
  repliedAt?: string;
  /** CT-8: 접수·확인 중·답변 완료·종결 */
  status: 'pending' | 'in_progress' | 'replied' | 'closed';
  /** 담당 관리자 (CT-8) */
  assignee?: string;
}

export interface PlatformConfig {
  siteTitle: string;
  companyName?: string;
  siteLogoText: string;
  siteLogoUrl?: string;
  companyAddress: string;
  companyBusinessNumber: string;
  companyRepresentative: string;
  termsOfService: string;
  privacyPolicy: string;
  showLegalNews: boolean;
}

// --- Diagnosis (진단) Types ---

export type StrategyType =
  | 'REHABILITATION'   // 개인회생
  | 'BANKRUPTCY'       // 파산·면책
  | 'NEGOTIATION'      // 채무조정/대리인
  | 'FRESH_START'      // 새출발기금
  | 'WAIT_AND_SEE';    // 대기·시간 확보

export type UrgencyLevel = 'immediate' | 'soon' | 'can_wait';

export interface DiagnosisOption {
  id: string;
  label: string;
  description?: string;
  icon?: string;
}

export interface DiagnosisQuestion {
  id: string;
  step: number;
  title: string;
  subtitle?: string;
  options: DiagnosisOption[];
}

export interface DiagnosisAnswers {
  q1_status: string;      // 현재 채무 상태
  q2_debtScale: string;   // 총 채무 규모
  q3_income: string;      // 소득 여부
  q4_urgentNeed: string;  // 가장 급한 문제
  q5_goal: string;        // 원하는 방향
}

export interface StrategyRecommendation {
  type: StrategyType;
  label: string;
  confidence: 'high' | 'medium' | 'low';
  description: string;
  pros: string[];
  cons: string[];
}

export interface DiagnosisResult {
  id: string;
  createdAt: string;
  answers: DiagnosisAnswers;
  primaryStrategy: StrategyRecommendation;
  secondaryStrategy?: StrategyRecommendation;
  allStrategies: StrategyRecommendation[];
  urgencyLevel: UrgencyLevel;
  urgencyMessage: string;
  estimatedSavingsAmount: number;      // 추정 탕감 금액 (만원)
  estimatedSavingsRate: number;        // 추정 탕감률 (0~1)
  estimatedMonthlyPayment: number;     // 추정 월 변제금 (만원)
  estimatedDebtTotal: number;          // 추정 총 채무 (만원)
  actionItems: string[];               // "지금 당장 해야 할 것"
  warnings: string[];                  // 주의사항
  rehabEngineUsed: boolean;            // rehabEngine 실제 사용 여부
  computeResponse?: ComputeResponse;   // rehabEngine 원본 결과 (있을 때)
}

export interface DiagnosisConfig {
  questions: DiagnosisQuestion[];
  isActive: boolean;
  lastUpdatedAt: string;
  lastUpdatedBy: string;
}

// --- Popup Types ---
export type PopupTargetAudience = 'all' | 'client' | 'lawyer';

export interface PopupItem {
  id: string;
  title?: string;
  imageUrl: string;
  linkUrl?: string;
  actionType?: 'link_url' | 'scroll_to_form' | 'open_rehab_chat';
  openInNewWindow: boolean;
  startDate: string;   // YYYY-MM-DD
  endDate: string;     // YYYY-MM-DD
  targetAudience?: PopupTargetAudience; // 'all' (default) | 'client' | 'lawyer'
}

export interface PopupStyleConfig {
  width: number;
  top: number;
  left: number;
  isCentered: boolean;
}

export interface PopupConfig {
  usePopup: boolean;
  items: PopupItem[];
  slideEffect?: boolean;
  autoPlay?: boolean;
  autoPlayInterval?: number; // seconds
  pcStyle: PopupStyleConfig;
  mobileStyle: PopupStyleConfig;
  showDoNotOpenToday: boolean;
  closeButtonColor?: string;
  disableOverlay: boolean;
}



// ═══════════════════════════════════════════════════════
// 알림 시스템 (Notification System)
// ═══════════════════════════════════════════════════════

export type NotificationChannelType = 'telegram' | 'email' | 'browser_push' | 'sms' | 'kakao';
export type NotificationChannelStatus = 'connected' | 'disconnected' | 'coming_soon';

export interface NotificationChannel {
  type: NotificationChannelType;
  enabled: boolean;
  status: NotificationChannelStatus;
  config: Record<string, string>;
}

export interface NotificationLog {
  id: string;
  channel: NotificationChannelType;
  type: 'new_consult' | 'remind' | 'escalation' | 'test';
  sentAt: string;
  status: 'sent' | 'failed';
  detail: string;
  errorMessage?: string;
}

export interface NotificationSettings {
  telegram: {
    botToken: string;
    chatId: string;
    connected: boolean;
  };
  email: {
    senderGmail: string;
    senderAppPassword: string;
    recipientEmails: string[];
    enabled: boolean;
  };
  browserPush: {
    enabled: boolean;
    permission: string;
  };
  sms: {
    enabled: false;
    status: 'coming_soon';
  };
  kakao: {
    enabled: boolean;
    status: 'connected' | 'disconnected' | 'coming_soon';
    firmName: string;
    lawyerName: string;
    autoTrigger: boolean;
    enabledMilestones: AlimtokMilestone[];
  };
}

// ═══════════════════════════════════════════════
// 전자 계약 (E-Contract) 시스템
// ═══════════════════════════════════════════════

export type ContractStatus = 'drafting' | 'pending_sign' | 'client_review' | 'signing' | 'completed' | 'cancelled' | 'signed';

export const CONTRACT_STATUS_CONFIG: Record<ContractStatus, { label: string; emoji: string; color: string; bgColor: string; borderColor?: string }> = {
  drafting: { label: '작성중', emoji: '✏️', color: 'text-purple-600', bgColor: 'bg-purple-100', borderColor: 'border-purple-200' },
  pending_sign: { label: '서명대기', emoji: '⏳', color: 'text-amber-600', bgColor: 'bg-amber-100', borderColor: 'border-amber-200' },
  client_review: { label: '고객확인', emoji: '👁️', color: 'text-blue-600', bgColor: 'bg-blue-100', borderColor: 'border-blue-200' },
  signing: { label: '서명진행', emoji: '✍️', color: 'text-indigo-600', bgColor: 'bg-indigo-100', borderColor: 'border-indigo-200' },
  completed: { label: '서명완료', emoji: '✅', color: 'text-emerald-600', bgColor: 'bg-emerald-100', borderColor: 'border-emerald-200' },
  signed: { label: '서명완료', emoji: '✅', color: 'text-emerald-600', bgColor: 'bg-emerald-100', borderColor: 'border-emerald-200' },
  cancelled: { label: '취소', emoji: '❌', color: 'text-slate-500', bgColor: 'bg-slate-100', borderColor: 'border-slate-200' },
};

export type ContractDocType = 'main_contract' | 'privacy_consent' | 'third_party_consent' | 'power_of_attorney' | 'installment_agreement' | 'procedure_consent' | 'id_confirmation' | 'spouse_consent' | 'custom';

export const CONTRACT_DOC_TYPES: Record<ContractDocType, { label: string; emoji: string; signatureRequired: 'client' | 'lawyer' | 'both'; description: string; required: boolean }> = {
  main_contract: { label: '위임 계약서', emoji: '📄', signatureRequired: 'both', description: '개인회생/파산 사건 수임 계약 본문', required: true },
  privacy_consent: { label: '개인정보 수집·이용 동의서', emoji: '🔒', signatureRequired: 'client', description: '개인정보보호법 필수 동의', required: true },
  third_party_consent: { label: '제3자 정보제공 동의서', emoji: '📋', signatureRequired: 'client', description: '법원/채권자 등 제3자 제공 동의', required: true },
  power_of_attorney: { label: '위임장', emoji: '📜', signatureRequired: 'client', description: '법원 제출용 대리인 위임장', required: true },
  installment_agreement: { label: '수임료 분할납부 약정서', emoji: '💰', signatureRequired: 'both', description: '분납 조건/연체 시 조항', required: false },
  procedure_consent: { label: '사건 진행 동의서', emoji: '📝', signatureRequired: 'client', description: '절차/기간/결과에 대한 이해 확인', required: true },
  id_confirmation: { label: '신분증 사본 제출 확인서', emoji: '🪪', signatureRequired: 'client', description: '본인확인 서류 수령 증빙', required: false },
  spouse_consent: { label: '배우자 동의서', emoji: '👫', signatureRequired: 'client', description: '기혼 의뢰인, 재산 관련 동의', required: false },
  custom: { label: '기타 문서', emoji: '📎', signatureRequired: 'both', description: '사무소별 자체 약정', required: false },
};

export interface ContractDocument {
  id: string;
  type: ContractDocType;
  title: string;
  content: string;
  signatureRequired: 'client' | 'lawyer' | 'both' | 'none';
  clientSignature?: string;
  lawyerSignature?: string;
  clientSignedAt?: string;
  lawyerSignedAt?: string;
  order: number;
  included: boolean;
  // ── 직접 자필 확약 문구 입력 (약관규제법 및 부인방지 고도화) ──
  requiredConfirmationText?: string; // 변호사가 지정한 필수 타이핑 문구 (예: "총 수임료 및 분납 일정을 확인하였습니다")
  clientConfirmationText?: string;   // 고객이 실제 타이핑한 확약 문구
  confirmedAt?: string;              // 확약 입력 일시
}

export interface BankAccountInfo {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface SuccessFeeAgreement {
  enabled: boolean;
  type: 'fixed' | 'reduction_rate' | 'custom';
  amount?: number;            // 고정 정액 (원)
  ratePercent?: number;       // 탕감액 대비 요율 (%)
  targetType?: 'principal' | 'total_debt'; // 원금 탕감액 vs 총 채무 감면액
  description?: string;       // 약정 상세 조건
  dueDateCondition?: string;  // 결제 시점 (예: 개시결정 시, 인가결정 시, 면책결정 시)
}

export interface CourtCosts {
  creditorCount: number;
  deliveryFee: number;
  stampFee: number;
  miscFee: number;
  debtCertFee?: number;        // 부채증명서 발급 대행비 (채권자수 * 단가)
  debtCertUnitFee?: number;    // 채권자 1곳당 발급 단가 (기본: 사무소 대행사 설정, 없으면 0원)
  debtCertCount?: number;      // 대행으로 발급할 곳 수 (통합 부채증명서 대상 제외). 없으면 채권자 수
  deliveryUnitFee?: number;    // 송달료 1회분 단가 (2026-07-01부터 5,640원) — 회차 = 10 + 채권자수×8
  provisionalDeposit?: number; // 법원 변제예납금
  isCustomized?: boolean;      // 사무실 수기 수정 여부
}

export interface ElectronicContract {
  id: string;
  clientId: string;
  clientRefId?: string;
  /** 스텔스 가명 의뢰인이 제안서에서 계약을 시작한 경우 — 본인인증 시 인증된 실명·연락처로 전환 */
  realNameConversionPending?: boolean;
  /** 계약을 시작한 상담 요청 ID (제안서 기반 계약) */
  consultRequestId?: string;
  /** 계약 조건의 근거가 된 제안서 ID */
  sourceProposalId?: string;
  clientName: string;
  clientPhone: string;
  clientAddress?: string;
  clientAddressDetail?: string; // 상세주소 (리걸플로 4-1)
  clientPostcode?: string;      // 우편번호
  clientResidentNumber?: string;// 주민등록번호 (리걸플로 4-1)
  clientEmail?: string;         // 이메일 주소 (리걸플로 4-1)
  lawyerName: string;
  lawFirmName: string;
  assignedLawyerId?: string;
  totalFee: number;
  courtCosts: CourtCosts;
  feeSchedule: FeeInstallment[];
  documents: ContractDocument[];
  status: ContractStatus;
  contractDate: string;
  contractNumber?: string;
  caseType?: string;
  caseCategory?: 'individual_rehab' | 'individual_bankruptcy' | 'other';
  caseStageList?: string[];     // 진행상태: 기초서류대체, 개시결정, 면책결정 (리걸플로 4-2)
  statementFees?: {             // 계산서 수임료 (리걸플로 4-2)
    baseFee: number;
    successFee: number;
    otherFee: number;
  };
  title?: string;
  signedAt?: string;
  contractUrl?: string;
  lawyerPhone?: string;         // 원격 서명 화면 '사무소 전화' 버튼용 담당 변호사 연락처
  lawFirmPhone?: string;        // 사무소 대표번호

  // ── 온·오프라인 하이브리드 체결 방식 (전자계약 / 방문 서면 / 우편 등기) ──
  contractMethod?: 'electronic' | 'in_person' | 'postal';
  paperContractInfo?: {
    method: 'in_person' | 'postal';
    signedDate: string;
    scannedFiles?: Array<{
      id: string;
      name: string;
      url: string; // base64 또는 스토리지 URL
      size?: number;
      uploadedAt: string;
    }>;
    postalInfo?: {
      recipientAddress: string;
      recipientDetailAddress?: string;
      postcode?: string;
      carrier?: string; // 예: '우체국 등기'
      trackingNumber?: string;
      sentDate?: string;
      returnedSignedDate?: string;
    };
    notes?: string;
  };

  // ── 실무 비용 및 계좌/성공보수 확장 ──
  vatIncluded?: boolean;
  feeAccount?: BankAccountInfo;
  courtCostAccount?: BankAccountInfo;
  sameAsFeeAccount?: boolean;
  successFee?: SuccessFeeAgreement;
  linkedDiagnosisId?: string;
  
  // ── 4대 법적 효력 고도화 필드 ──
  // 1. 사업자 및 권한성(Right)
  isBusiness?: boolean;
  businessInfo?: {
    businessNumber: string; // 10자리 사업자등록번호
    companyName: string; // 상호명
    representativeName: string; // 대표자 성명
    openingDate: string; // 개업일자 (YYYYMMDD)
    ntsStatus?: 'VALID' | 'INVALID' | 'CLOSED' | 'SUSPENDED'; // 국세청 계속사업자 검증 상태
    ntsCheckedAt?: string; // 국세청 검증 일시
    ntsTxId?: string; // 국세청 조회 거래번호
  };
  authorityStatus?: 'REPRESENTATIVE_VERIFIED' | 'DELEGATION_REQUIRED' | 'MANUAL_REVIEW' | 'UNVERIFIED';

  // 2. 당사자성(Who) 본인인증
  identityVerification?: { 
    method: string; 
    verifiedAt?: string; 
    provider?: 'pass' | 'kakao' | 'toss' | 'sms' | string; // 인증 제공자
    providerName?: string; // 인증 기관/방식 표시명 (예: 카카오페이 전자서명인증)
    name?: string; // 통신사 인증 실명
    birthDate?: string; // 생년월일 (YYYYMMDD)
    phoneMasked?: string;
    phoneNumber?: string;
    carrier?: string; // SKT, KT, LGU+, 알뜰폰, 카카오페이 등
    txId?: string; // 통신사 공인 거래번호
    certifiedAt?: string; // 통신사 공인 서버 시각
    ci?: string; 
    deviceInfo?: string; 
    ipAddress?: string; 
    [key: string]: any;
  };

  // 3. 의사성(Intent) 강제 스크롤 및 동의 기록
  intentVerification?: {
    scrollCompleted: boolean;
    scrollCompletedAt?: string;
    viewDurationSeconds?: number;
    agreedTerms: string[];
  };

  // 4. 무결성(Integrity) & 3중 타임스탬프
  documentHashes?: {
    originalHash: string; // 원본 SHA-256 해시
    finalHash: string; // 체결본 SHA-256 해시
    algorithm: 'SHA-256';
    /** 체결본 해시 산정에 쓴 서명 시각 (공개 검증 시 재계산용) */
    signedAt?: string;
  };
  timestampToken?: {
    token: string; // 암호학적 시점 봉인 토큰
    certifiedAt: string; // 통신사 공인 인증 시각
    kstServerTime: string; // 대한민국 표준시(KST) 서버 시각
    txId: string; // 공인 승인번호
  };

  // 5. 블록체인(Polygon) 분산원장 영구 앵커링 (사후 위·변조 원천 차단)
  blockchainAnchor?: BlockchainAnchorInfo;

  // 6. 원격 모바일 서명용 일회용 토큰
  remoteSignToken?: string;
  remoteSignExpiresAt?: string;

  auditTrail: Array<{ 
    action: string; 
    timestamp: string; 
    actor: 'lawyer' | 'client' | 'system'; 
    ip?: string; 
    userAgent?: string; 
    documentHash?: string;
    details?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface BlockchainAnchorInfo {
  network: string;          // 'Polygon PoS Mainnet' or 'Polygon Amoy Testnet'
  txHash: string;           // '0x7b4a...' (66자)
  blockNumber: number;      // 블록 번호
  anchoredAt: string;       // 앵커링 완료 시각 (KST / ISO)
  explorerUrl: string;      // PolygonScan 트랜잭션 조회 URL
  verifyUrl: string;        // my김변 자체 공공 진위검증 URL
  contractHash: string;     // 계약 체결본 SHA-256 해시
  smartContractAddress?: string; // 공인 앵커링 스마트 컨트랙트 주소
  isRealOnChain?: boolean;  // 실제 온체인 트랜잭션 브로드캐스팅 여부
  relayerAddress?: string;  // 앵커링 트랜잭션 발행 릴레이어 지갑 주소
}

// ═══════════════════════════════════════════════
// 마이김변 2.0 회생·파산 완주 동행 (Companion) 시스템
// ═══════════════════════════════════════════════

export type CompanionSourceType = 'mykim_lawyer' | 'external_office' | 'self_litigant';

export type RepaymentVerificationStatus = 
  | 'court_confirmed'      // 🟢 법원자료 기준
  | 'receipt_uploaded'     // 🔵 증빙 첨부
  | 'self_marked'          // 🟡 고객 확인
  | 'overdue_check_needed' // 🔴 확인 필요
  | 'pending';             // ⚪ 아직 도래하지 않음

export interface RepaymentRoundItem {
  round: number;
  dueDate: string; // YYYY-MM-DD
  scheduledAmount: number; // 원 단위
  actualPaidAmount?: number;
  paidDate?: string;
  status: RepaymentVerificationStatus;
  receiptName?: string;
  receiptDataUrl?: string;
  memo?: string;
}

export interface MonthlyCashflowProfile {
  monthlyIncome: number;      // 월 소득 (원)
  essentialLivingCost: number; // 법정 필수 생계비 (원)
  repaymentAmount: number;    // 월 변제금 (원)
  otherFixedExpenses: number; // 통신비/보험료 등 기타 고정지출 (원)
}

export type CaseStageType = 
  | 'preparing'     // 신청 준비 / 접수 전
  | 'submitted'     // 사건 접수 / 서류 검토
  | 'correction'    // 보정명령 진행 중
  | 'started'       // 개시결정 완료 / 채권자집회
  | 'approved'      // 변제계획인가 / 변제 수행 중
  | 'completed';    // 변제 완주 / 면책결정

export type SupportCategoryType = 
  | 'welfare_emergency'       // 1순위: 무상·긴급 복지
  | 'public_debt_credit'      // 2순위: 공적 채무·법률
  | 'diligent_repayment_loan' // 3순위: 성실상환 정책금융
  | 'cost_reduction'          // 4순위: 생활비·공과금 감면
  | 'housing_job';            // 5순위: 주거·취업 지원

export interface CaseOcrParseResult {
  isValidCourtDoc?: boolean;
  recognitionStatus?: 'success' | 'invalid_document' | 'unreadable';
  failureReason?: string;
  guidance?: string;
  courtName?: string;
  caseNumber?: string;
  caseStage?: CaseStageType;
  monthlyRepaymentAmount?: number;
  repaymentDay?: number;
  totalRounds?: number;
  startRepaymentDate?: string;
  courtVirtualAccount?: string;
  confidenceScore: number; // 0.0 ~ 1.0
  detectedDocType: 'decision_approval' | 'decision_start' | 'case_receipt' | 'unknown' | 'invalid_or_unrelated';
  extractedHighlights: string[];
}

export interface RehabCompanionCase {
  id: string;
  clientId?: string;
  alias: string;
  sourceType: CompanionSourceType; // mykim_lawyer, external_office, self_litigant
  externalOfficeName?: string;     // 타 사무소 명칭
  caseType: 'individual_rehab' | 'bankruptcy';
  caseStage?: CaseStageType;       // 사건 단계
  
  courtName: string;           // 관할 법원 (e.g. 서울회생법원)
  caseNumber: string;          // e.g. 2024개회101234
  caseNumberMasked: string;    // e.g. 2024개회10****
  
  // 회생 변제 조건
  monthlyRepaymentAmount: number; // 월 변제금 (원)
  repaymentDay: number;           // 매월 변제일 (1~31)
  totalRounds: number;            // 총 변제 회차 (36 or 60)
  completedRounds: number;        // 현재 완료 회차
  startRepaymentDate: string;     // 변제 개시년월 (YYYY-MM)
  courtVirtualAccount?: string;   // 법원 납부 전용 가상계좌 (마스킹)
  assignedLawyerName?: string;    // 담당 변호사명
  
  // 30일 생계 밸런서
  cashflow: MonthlyCashflowProfile;
  
  // 36~60개월 스케줄
  schedules: RepaymentRoundItem[];
  
  // 서류함
  documents: Array<{
    id: string;
    name: string;
    type: 'decision' | 'plan' | 'receipt' | 'discharge' | 'other';
    uploadedAt: string;
    fileSize?: number;
    dataUrl?: string;
  }>;
  
  notificationLevel: 'basic' | 'detailed' | 'inapp_only';
  createdAt: string;
  updatedAt: string;
}

export type CrisisReasonType = 
  | 'income_reduction'  // 소득 감소
  | 'job_loss'          // 실직 / 폐업
  | 'medical_expense'   // 질병 / 의료비 발생
  | 'housing_increase'  // 주거비 / 전세 피해
  | 'family_care'       // 가족 부양 / 돌봄
  | 'auto_transfer_fail'// 자동이체 계좌 오류
  | 'other';            // 기타

export interface LifeCrisisReport {
  id: string;
  caseId: string;
  reason: CrisisReasonType;
  reasonLabel: string;
  estimatedShortage: number; // 부족 예상액 (원)
  description: string;
  evidenceFiles?: Array<{ name: string; dataUrl: string }>;
  createdAt: string;
  status: 'submitted' | 'lawyer_reviewing' | 'consult_scheduled' | 'resolved';
  lawyerAdvice?: string;
}

export interface SupportProgram {
  id: string;
  priority: 1 | 2 | 3 | 4 | 5;
  category: SupportCategoryType;
  title: string;
  subtitle: string;
  organization: string;
  eligibility: string;
  benefit: string;
  officialUrl: string;
  contactNumber: string;
  badge: string;
  targetStages?: CaseStageType[];
  minCompletedRounds?: number;
  region?: string;
  criteriaTags?: string[];
  safetyNotice?: string;
}

export interface BankruptcyTimelineItem {
  id: string;
  stageName: string;
  status: 'completed' | 'in_progress' | 'pending';
  targetDate?: string;
  description: string;
  requiredDocuments?: string[];
  notes?: string;
}

export interface BankruptcyCompanionCase {
  id: string;
  alias: string;
  sourceType: CompanionSourceType;
  externalOfficeName?: string;
  courtName: string;
  /** 실제 사건번호 (대법원 조회용) — 마스킹 번호로 조회하던 문제 방지 */
  caseNumber?: string;
  caseNumberMasked: string;
  bankruptcyTrusteeName?: string; // 파산관재인
  timelines: BankruptcyTimelineItem[];
  documents: Array<{ id: string; name: string; uploadedAt: string; status: 'reviewed' | 'pending' }>;
  notificationLevel: 'basic' | 'detailed' | 'inapp_only';
  createdAt: string;
  /** 법원·관재인 안내문에서 옮겨 적은 주요 날짜 (BK-8) — 법정 기한 계산에만 쓴다 */
  keyDates?: {
    declaredOn?: string;
    creditorsMeetingOn?: string;
    dischargeDecidedOn?: string;
    dischargeResult?: 'granted' | 'denied' | 'partial';
  };
}

// ============================================================
// ── 의뢰인 공동인증서(NPKI) 및 금융인증서 안전 금고 타입 ──
// ============================================================
export type CertType = 'npki' | 'financial' | 'both';
export type CertVaultStatus = 'active' | 'expiring_soon' | 'expired' | 'revoked' | 'shredded';

export interface NpkiCertificateMeta {
  derFileName: string;
  derBase64: string;          // Base64 인코딩된 signCert.der
  keyFileName: string;
  keyBase64: string;          // (이전 방식) 평문 signPri.key — PIN 방식에서는 항상 빈 값, encryptedKey 사용
  encryptedPassword: string;  // 보관 PIN으로 AES-GCM 암호화한 인증서 비밀번호 (Base64)
  iv: string;                 // 비밀번호 암호문 IV (Base64)
  /** 'pin-v1': 의뢰인 보관 PIN(PBKDF2) 암호화 / 'legacy-cleared': 이전 방식 보관분을 지움(재등록 필요) / 없음: 이전 방식 */
  encVersion?: 'pin-v1' | 'legacy-cleared';
  pinSalt?: string;           // PBKDF2 salt (Base64)
  encryptedKey?: string;      // 보관 PIN으로 암호화한 signPri.key (Base64)
  keyIv?: string;             // 개인키 암호문 IV (Base64)
  subjectName: string;        // 의뢰인 성명 (CN)
  issuer: string;             // 발급기관 (yessign, CrossCert, SignKorea, TradeSign 등)
  serialNumber?: string;
  validFrom: string;          // ISO
  validTo: string;            // ISO
  isExpired: boolean;
  daysRemaining: number;
}

export interface FinancialCertMeta {
  registered: boolean;
  provider: 'yeskey' | 'bank' | 'other';
  relayPhone: string;
  cloudAccountId?: string;
  registeredAt: string;
  expiresAt: string;
  validMonths: number;        // 기본 36개월 (3년)
  lastRelayRequestAt?: string;
  relayStatus?: 'idle' | 'requested' | 'approved' | 'rejected' | 'timeout';
  lastRelayNumber?: string;   // 2자리 승인번호 (예: "48")
}

export interface CertificateAccessLog {
  id: string;
  timestamp: string;          // ISO 일시
  actorName: string;          // 담당자 (변호사/사무장/직원)
  actorRole: string;          // 직책
  targetItem: 'register' | 'password_view' | 'file_download' | 'relay_request' | 'auto_shred' | 'revocation';
  purpose: string;            // 열람 사유 (예: "국민은행 온라인 부채증명서 발급 대행")
  ipAddress?: string;
  device?: string;
}

export interface CertificatePurposeConsent {
  agreed: boolean;
  agreedAt: string;
  clientSignature: string;    // 전자 자필 서명 (DataURL / Text)
  allowedPurposes: string[];  // 허용된 업무 목적 리스트
  prohibitedPurposesNotice: boolean; // "타 목적(예금인출, 대출 등) 절대 사용 불가" 동의
}

export interface CertificateVaultData {
  id: string;
  clientId: string;
  clientName: string;
  status: CertVaultStatus;
  npki?: NpkiCertificateMeta;
  financial?: FinancialCertMeta;
  consent?: CertificatePurposeConsent;
  accessLogs: CertificateAccessLog[];
  createdAt: string;
  updatedAt: string;
  shreddedAt?: string;
  shreddedBy?: string;
}

