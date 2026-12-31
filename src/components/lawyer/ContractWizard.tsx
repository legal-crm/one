import { feeStoreValue, feeTotalWon } from '../../utils/feeUnits';
import { getDefaultDebtCertUnitFee } from '../../services/debt/debtAgencyDefaults';
import { DELIVERY_UNIT_FEE_KRW } from '../../services/court/courtFees';
import React, { useState, useRef } from 'react';
import { 
  ArrowLeft, ArrowRight, User, CreditCard, FileText, Shield, 
  PenTool, Eye, Plus, Trash2, GripVertical, Check, X, AlertTriangle, 
  Download, Loader2, Building2, Smartphone, Lock, CheckCircle2, 
  Share2, ShieldCheck, RefreshCw, Clock, ChevronDown, ChevronUp, ExternalLink,
  FolderKanban, Edit3, RotateCcw, Highlighter, ShieldAlert,
  Sparkles, Printer, EyeOff, Landmark, CheckSquare, Square, Percent, Coins, HelpCircle,
  Settings2, Minus, Calendar
} from 'lucide-react';
import { toast } from 'sonner';
import { useDialog } from '../common/DialogProvider';
import type { ElectronicContract, ContractDocument, ContractDocType, FeeInstallment, CourtCosts, BankAccountInfo, SuccessFeeAgreement } from '../../types';
import { CONTRACT_DOC_TYPES } from '../../types';
import { calculateCourtCosts, generateFeeSchedule, saveContract, getContract, addAuditLog, updateContractStatus, finalizeContractWithIntegrity } from '../../services/contractService';
import { syncContractToCrm } from '../../services/crmService';
import { localYmd, parseLocalYmd, addMonthsClamped } from '../../utils/localDate';
import { validateBusinessRegistration } from '../../services/ntsService';
import { 
  STANDARD_LEGAL_TEMPLATES, 
  templateToContractDocument, 
  LawyerContractTemplate 
} from '../../services/contractTemplateService';
import SignatureCanvas from './SignatureCanvas';
import AuditTrailCertificate from './AuditTrailCertificate';
import ClientSignShareModal from './ClientSignShareModal';
import LegalContractTermsModal, { TermKey, LEGAL_TERMS_DATA } from '../common/LegalContractTermsModal';
import { ContractDocEditModal } from './ContractDocEditModal';
import { ContractDocLibraryModal } from './ContractDocLibraryModal';
import { HighlightedDocumentViewer } from '../common/HighlightedDocumentViewer';
import { generateCourtSubmissionPdf } from '../../services/contractPdfService';
import ContractPublicVerifierModal from '../common/ContractPublicVerifierModal';

export const MAJOR_BANKS = [
  '신한은행', '국민은행', '우리은행', '하나은행', 'NH농협은행',
  'IBK기업은행', '카카오뱅크', '토스뱅크', '케이뱅크', 'SC제일은행',
  '우체국', '새마을금고', '신협', '수협은행', '직접입력'
];

interface Props {
  contract: ElectronicContract;
  onClose: () => void;
  onSave: (contract: ElectronicContract) => void;
}

const STEPS = [
  { key: 'client', label: '① 위임인', icon: User },
  { key: 'fee', label: '② 수임료·납부일정', icon: CreditCard },
  { key: 'terms', label: '③ 약관', icon: Shield },
  { key: 'signature', label: '④ 서명', icon: PenTool },
  { key: 'finalize', label: '⑤ 미리보기·발송', icon: Eye },
];

export default function ContractWizard({ contract: initialContract, onClose, onSave }: Props) {
  const dialog = useDialog();
  const [step, setStep] = useState(0);
  const [hideStamps, setHideStamps] = useState(false); // 도장 숨기기 (오프라인 종이 출력 모드)

  const [c, setC] = useState<ElectronicContract>(() => {
    const creditorCount = initialContract.courtCosts?.creditorCount ?? 5;
    const debtCertUnitFee = initialContract.courtCosts?.debtCertUnitFee ?? getDefaultDebtCertUnitFee();
    const deliveryUnitFee = initialContract.courtCosts?.deliveryUnitFee ?? DELIVERY_UNIT_FEE_KRW;
    const isBk = (initialContract.caseType || '').includes('파산') || initialContract.caseCategory === 'individual_bankruptcy';
    const initialCosts = calculateCourtCosts(creditorCount, debtCertUnitFee, deliveryUnitFee, initialContract.courtCosts?.stampFee, {
      caseType: isBk ? 'bankruptcy' : 'rehab',
      withProhibition: !isBk,
      electronic: true,
    });

    return {
      ...initialContract,
      clientResidentNumber: initialContract.clientResidentNumber || '',
      clientEmail: initialContract.clientEmail || '',
      clientAddressDetail: initialContract.clientAddressDetail || '',
      clientPostcode: initialContract.clientPostcode || '',
      caseStageList: initialContract.caseStageList || ['개시결정'],
      statementFees: initialContract.statementFees || {
        baseFee: feeTotalWon(initialContract.totalFee), // 수임료 기본값 없음 (변호사가 입력, 이전: 180만 원 가정)
        successFee: initialContract.successFee?.amount || 0,
        otherFee: 0,
      },
      caseCategory: initialContract.caseCategory || (initialContract.caseType?.includes('파산') ? 'individual_bankruptcy' : 'individual_rehab'),
      courtCosts: {
        creditorCount,
        deliveryFee: initialContract.courtCosts?.deliveryFee ?? initialCosts.deliveryFee,
        stampFee: initialContract.courtCosts?.stampFee ?? initialCosts.stampFee,
        miscFee: initialContract.courtCosts?.miscFee ?? 0,
        debtCertUnitFee,
        deliveryUnitFee,
        debtCertFee: initialContract.courtCosts?.debtCertFee ?? initialCosts.debtCertFee,
        provisionalDeposit: initialContract.courtCosts?.provisionalDeposit ?? 0,
        isCustomized: initialContract.courtCosts?.isCustomized ?? false,
      },
      vatIncluded: initialContract.vatIncluded ?? false,
      // 입금계좌는 변호사가 직접 입력 (이전: 가짜 계좌 '신한은행 110-384-918234 / 법무법인 리걸케어'가 기본값 → 의뢰인이 가짜 계좌로 송금할 위험)
      feeAccount: initialContract.feeAccount || {
        bankName: '',
        accountNumber: '',
        accountHolder: initialContract.lawFirmName || ''
      },
      courtCostAccount: initialContract.courtCostAccount || {
        bankName: '',
        accountNumber: '',
        accountHolder: initialContract.lawFirmName || ''
      },
      sameAsFeeAccount: initialContract.sameAsFeeAccount ?? true,
      successFee: initialContract.successFee || {
        enabled: false,
        type: 'fixed',
        amount: 500000,
        ratePercent: 5,
        targetType: 'principal',
        dueDateCondition: '면책 또는 인가결정 확정 시',
        description: ''
      },
      feeSchedule: (initialContract.feeSchedule || []).map((item) => ({
        ...item,
        amountUnit: item.amountUnit || (item.amount >= 10000 ? 'won' : 'manwon'),
        itemType: item.itemType || (item.round === 0 ? 'down_payment' : 'installment'),
        itemTitle: item.itemTitle || item.memo || (item.round === 0 ? '착수금(계약금)' : `${item.round}차 분할납부`),
      })),
      documents: initialContract.documents || [],
      auditTrail: initialContract.auditTrail || [],
    };
  });

  // 문서 편집 및 문서함 모달 상태
  const [editingDoc, setEditingDoc] = useState<ContractDocument | null>(null);
  const [libraryModalOpen, setLibraryModalOpen] = useState(false);
  const [expandedDocPreviews, setExpandedDocPreviews] = useState<Record<string, boolean>>({});

  // 사업자 검증 상태
  const [isBusiness, setIsBusiness] = useState<boolean>(c.isBusiness ?? false);
  const [bizCompany, setBizCompany] = useState(c.businessInfo?.companyName || '');
  const [bizNumber, setBizNumber] = useState(c.businessInfo?.businessNumber || '');
  const [bizRepName, setBizRepName] = useState(c.businessInfo?.representativeName || c.clientName || '');
  const [bizOpenDate, setBizOpenDate] = useState(c.businessInfo?.openingDate || '');
  const [checkingNts, setCheckingNts] = useState(false);
  const [ntsStatus, setNtsStatus] = useState<'VALID' | 'INVALID' | 'CLOSED' | 'SUSPENDED' | 'PENDING'>(
    c.businessInfo?.ntsStatus || 'PENDING'
  );

  // 강제 스크롤 열람 검증
  const [isScrolledToEnd, setIsScrolledToEnd] = useState(false);
  const previewScrollRef = useRef<HTMLDivElement>(null);

  // 원격 서명 링크 모달 및 상태 갱신
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [refreshingSign, setRefreshingSign] = useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // 분납 생성기 상태
  const [downPayment, setDownPayment] = useState(50);
  const [installments, setInstallments] = useState(3);
  const [downDate, setDownDate] = useState(c.contractDate || localYmd());
  const [firstDate, setFirstDate] = useState(c.contractDate || localYmd());

  // 법원 실비 단가 설정 패널 상태
  const [showRateSettings, setShowRateSettings] = useState(false);
  // 주민번호 마스킹 토글 상태 (리걸플로 4-1)
  const [showResidentNumber, setShowResidentNumber] = useState(false);
  // 분납 스케줄 일괄 생성 패널 상태
  const [showAutoSchedulePanel, setShowAutoSchedulePanel] = useState(false);

  // 약관 동의 항목 — 동의는 직접 체크해야 한다 (이전: 모두 체크된 상태로 시작)
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [agreeThirdParty, setAgreeThirdParty] = useState(false);
  const [agreeProcedure, setAgreeProcedure] = useState(false);
  const [agreeLegalEffect, setAgreeLegalEffect] = useState(false);
  const [selectedTermKey, setSelectedTermKey] = useState<TermKey | null>(null);
  const [expandedTerms, setExpandedTerms] = useState<Record<string, boolean>>({});
  // 3단계(확인·서명) 내부 서브탭 → 5탭 위저드로 승격하여 더 이상 사용하지 않음
  // const [finalizeSubTab, ...] 는 제거됨 — step 2,3,4가 직접 약관/서명/미리보기를 렌더링
  const [isSaving, setIsSaving] = useState(false);

  const update = (patch: Partial<ElectronicContract>) => setC(prev => ({ ...prev, ...patch, updatedAt: new Date().toISOString() }));

  // 1회화된 계약 저장 핸들러 (이전: ContractWizard 내부 saveContract/sync와 부모 onSave 콜백의 saveContract/sync가 이중 실행되어 2회 중복 기록됨)
  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const updated = addAuditLog(c, '계약서 임시 저장', 'lawyer');
      await Promise.resolve(onSave(updated));
      toast.success('계약서가 저장되었습니다.');
    } catch (err) {
      console.error('계약서 저장 오류:', err);
      toast.error('계약서 저장 중 오류가 발생했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  // 국세청 사업자 진위확인 실행
  const handleCheckNts = async () => {
    if (!bizNumber.replace(/\D/g, '')) {
      toast.error('사업자등록번호 10자리를 입력해주세요');
      return;
    }
    setCheckingNts(true);
    const res = await validateBusinessRegistration({
      businessNumber: bizNumber,
      openingDate: bizOpenDate,
      representativeName: bizRepName,
    });
    setCheckingNts(false);

    if (res.success && res.isValid && res.status === 'VALID') {
      setNtsStatus('VALID');
      update({
        isBusiness: true,
        businessInfo: {
          businessNumber: bizNumber.replace(/\D/g, ''),
          companyName: bizCompany || '',
          representativeName: bizRepName,
          openingDate: bizOpenDate.replace(/\D/g, ''),
          ntsStatus: 'VALID',
          ntsCheckedAt: res.checkedAt,
          ntsTxId: res.txId,
        },
        authorityStatus: 'REPRESENTATIVE_VERIFIED',
      });
      toast.success(`[국세청 확인 완료] ${res.statusName} (${res.taxType})`);
    } else {
      setNtsStatus(res.status);
      toast.error(res.error || `국세청 확인 결과: ${res.statusName}`);
    }
  };

  // ── AI 상담 및 자가진단 내역 원클릭 가져오기 ──
  const handleImportConsultationData = () => {
    try {
      let foundCreditorCount: number | null = null;
      let foundCaseType: 'individual_rehab' | 'individual_bankruptcy' | 'other' | null = null;
      let foundFee: number | null = null;
      let foundAddress: string | null = null;
      let foundPhone: string | null = null;
      let foundName: string | null = null;

      // 1. CRM 클라이언트 데이터 확인
      const rawCrm = sessionStorage.getItem('legal_crm_data') || localStorage.getItem('legal_crm_data');
      if (rawCrm) {
        const crmStore = JSON.parse(rawCrm);
        const clientExt = crmStore[c.clientId] || (c.clientRefId ? crmStore[c.clientRefId] : null);
        if (clientExt) {
          if (clientExt.financialProfile?.creditorCount) foundCreditorCount = clientExt.financialProfile.creditorCount;
          if (clientExt.totalFee) foundFee = clientExt.totalFee;
          if (clientExt.financialProfile?.residenceRegion) foundAddress = clientExt.financialProfile.residenceRegion;
        }
      }

      // 2. 최근 자가진단 계산기 결과 확인
      const rawCalc = localStorage.getItem('rehab_last_calculation') || localStorage.getItem('rehab_diagnosis_history');
      if (rawCalc) {
        try {
          const calcData = JSON.parse(rawCalc);
          const item = Array.isArray(calcData) ? calcData[0] : calcData;
          if (item?.creditorCount && !foundCreditorCount) foundCreditorCount = item.creditorCount;
          if (item?.type) {
            foundCaseType = item.type === 'bankruptcy' ? 'individual_bankruptcy' : 'individual_rehab';
          }
          if (item?.userName && !foundName) foundName = item.userName;
          if (item?.userPhone && !foundPhone) foundPhone = item.userPhone;
        } catch {}
      }

      // 3. 상담 요청 목록 확인
      const rawRequests = localStorage.getItem('consult_requests');
      if (rawRequests) {
        try {
          const requests = JSON.parse(rawRequests);
          const req = requests.find((r: any) => r.id === c.clientId || r.clientName === c.clientName || r.phone === c.clientPhone);
          if (req) {
            if (req.financialProfile?.creditorCount && !foundCreditorCount) foundCreditorCount = req.financialProfile.creditorCount;
            if (req.title?.includes('파산')) foundCaseType = 'individual_bankruptcy';
            if (req.financialProfile?.residenceRegion && !foundAddress) foundAddress = req.financialProfile.residenceRegion;
            if (req.clientName && !foundName) foundName = req.clientName;
            if (req.phone && !foundPhone) foundPhone = req.phone;
          }
        } catch {}
      }

      const finalCreditors = foundCreditorCount || c.courtCosts.creditorCount || 6;
      const unitFee = c.courtCosts.debtCertUnitFee || getDefaultDebtCertUnitFee();
      const deliveryUnitFee = c.courtCosts.deliveryUnitFee || DELIVERY_UNIT_FEE_KRW;
      const caseCat = foundCaseType || c.caseCategory || 'individual_rehab';
      const isBk = caseCat === 'individual_bankruptcy';
      const computed = calculateCourtCosts(finalCreditors, unitFee, deliveryUnitFee, c.courtCosts.stampFee, {
        caseType: isBk ? 'bankruptcy' : 'rehab',
        withProhibition: !isBk,
        electronic: true,
      });

      update({
        clientName: foundName || c.clientName,
        clientPhone: foundPhone || c.clientPhone,
        clientAddress: foundAddress || c.clientAddress || '',
        caseCategory: caseCat,
        caseType: isBk ? '개인파산 및 면책사건' : '개인회생사건',
        totalFee: foundFee || c.totalFee || 0,
        courtCosts: {
          ...c.courtCosts,
          creditorCount: finalCreditors,
          deliveryFee: computed.deliveryFee,
          stampFee: computed.stampFee,
          debtCertFee: computed.debtCertFee,
          debtCertCount: undefined,
          debtCertUnitFee: unitFee,
          deliveryUnitFee: deliveryUnitFee,
        },
      });

      toast.success(`[AI 상담 데이터 연동 완료] 채권자 ${finalCreditors}곳, ${isBk ? '개인파산' : '개인회생'} 비용 및 정보가 자동 반영되었습니다.`);
    } catch (err) {
      toast.error('상담 데이터를 불러오는 중 오류가 발생했습니다.');
    }
  };

  // ── 납부 금액 개별 항목 조작 핸들러 (리걸플로 4-3 호환) ──
  const handleAddCourtCostItem = () => {
    const credCount = c.courtCosts?.creditorCount || 0;
    const unitFee = c.courtCosts?.debtCertUnitFee || getDefaultDebtCertUnitFee();
    const delUnitFee = c.courtCosts?.deliveryUnitFee || DELIVERY_UNIT_FEE_KRW;
    const isBk = c.caseCategory === 'individual_bankruptcy' || (c.caseType || '').includes('파산');
    const costs = calculateCourtCosts(credCount, unitFee, delUnitFee, c.courtCosts?.stampFee, {
      caseType: isBk ? 'bankruptcy' : 'rehab',
      withProhibition: !isBk,
      electronic: true,
    });
    const calculatedCourt = (c.courtCosts?.deliveryFee ?? costs.deliveryFee) + (c.courtCosts?.stampFee ?? costs.stampFee) + (c.courtCosts?.debtCertFee ?? costs.debtCertFee) + (c.courtCosts?.miscFee ?? 0) + (c.courtCosts?.provisionalDeposit ?? 0);

    const today = c.contractDate || localYmd();
    const newItem: FeeInstallment = {
      id: `fee-court-${Date.now()}`,
      round: 0,
      itemType: 'court_cost',
      itemTitle: '송달료 및 부대비용',
      dueDate: today,
      amount: calculatedCourt > 0 ? calculatedCourt : 0,
      amountUnit: 'won',
      status: 'pending',
      memo: '송달료, 인지대, 부채증명서 발급 대행비 일체',
    };
    update({ feeSchedule: [...(c.feeSchedule || []), newItem] });
    toast.success('송달료 및 부대비용 납부 항목이 추가되었습니다.');
  };

  const handleAddDownPaymentItem = () => {
    const today = c.contractDate || localYmd();
    const newItem: FeeInstallment = {
      id: `fee-down-${Date.now()}`,
      round: 0,
      itemType: 'down_payment',
      itemTitle: '착수금(계약금)',
      dueDate: today,
      amount: (downPayment || 50) * 10000,
      amountUnit: 'won',
      status: 'pending',
      memo: '계약 체결 시 착수금',
    };
    update({ feeSchedule: [...(c.feeSchedule || []), newItem] });
    toast.success('착수금(계약금) 납부 항목이 추가되었습니다.');
  };

  const handleAddInstallmentItem = () => {
    const existing = (c.feeSchedule || []).filter(f => f.itemType === 'installment' || f.round > 0);
    const nextRound = existing.length + 1;
    // 로컬 날짜 + 말일 보정 (이전: UTC 파싱 + setMonth → 1/31 다음이 3/3, 한국 오전엔 하루 전 날짜)
    let nextDateStr = localYmd();
    if (c.feeSchedule && c.feeSchedule.length > 0) {
      const lastItem = c.feeSchedule[c.feeSchedule.length - 1];
      const last = parseLocalYmd(lastItem.dueDate || '');
      if (last) nextDateStr = localYmd(addMonthsClamped(last, 1));
    }

    const newItem: FeeInstallment = {
      id: `fee-inst-${Date.now()}`,
      round: nextRound,
      itemType: 'installment',
      itemTitle: `${nextRound}차 분할납부`,
      dueDate: nextDateStr,
      amount: 0,
      amountUnit: 'won',
      status: 'pending',
      memo: `${nextRound}차 분납 수임료`,
    };
    update({ feeSchedule: [...(c.feeSchedule || []), newItem] });
    toast.success(`${nextRound}차 분할납부 항목이 추가되었습니다.`);
  };

  const handleAddSuccessFeeItem = () => {
    const newItem: FeeInstallment = {
      id: `fee-succ-${Date.now()}`,
      round: 0,
      itemType: 'success_fee',
      itemTitle: '성공보수',
      dueDate: '개시신청 즉시',
      amount: 500000,
      amountUnit: 'won',
      status: 'pending',
      memo: '면책/인가결정 확정 시 성공보수',
      successFeeOption: {
        type: 'fixed',
        amount: 500000,
        ratePercent: 5,
        description: '',
      }
    };
    update({ 
      feeSchedule: [...(c.feeSchedule || []), newItem],
      successFee: {
        ...(c.successFee || { enabled: true, type: 'fixed', amount: 500000 }),
        enabled: true,
      }
    });
    toast.success('성공보수 약정 항목이 추가되었습니다.');
  };

  const handleAddNewCustomItem = () => {
    const today = c.contractDate || localYmd();
    const newItem: FeeInstallment = {
      id: `fee-custom-${Date.now()}`,
      round: (c.feeSchedule?.length || 0) + 1,
      itemType: 'misc',
      itemTitle: '기타 약정 납부금',
      dueDate: today,
      amount: 100000,
      amountUnit: 'won',
      status: 'pending',
      memo: '사무실 별도 약정 비용',
    };
    update({ feeSchedule: [...(c.feeSchedule || []), newItem] });
    toast.success('기타 납부 항목이 추가되었습니다.');
  };

  const handleDeleteScheduleItem = (id: string) => {
    const nextList = (c.feeSchedule || []).filter(f => f.id !== id);
    update({ feeSchedule: nextList });
    toast.info('납부 항목이 삭제되었습니다.');
  };

  const handleUpdateScheduleItem = (id: string, patch: Partial<FeeInstallment>) => {
    const nextList = (c.feeSchedule || []).map(f => {
      if (f.id === id) {
        return { ...f, ...patch };
      }
      return f;
    });
    update({ feeSchedule: nextList });
  };

  const handleToggleStage = (stageName: string) => {
    const currentList = c.caseStageList || ['개시결정'];
    let nextList: string[];
    if (currentList.includes(stageName)) {
      nextList = currentList.filter(s => s !== stageName);
    } else {
      nextList = [...currentList, stageName];
    }
    update({ caseStageList: nextList });
  };

  // ─── Step 1: 위임인 및 사건 정보 ───
  const renderClientInfo = () => (
    <div className="space-y-6">
      
      {/* AI 상담 및 진단 데이터 원클릭 가져오기 배너 (리걸플로 벤치마킹) */}
      <div className="p-4 bg-gradient-to-r from-blue-900/10 via-brand/10 to-indigo-900/10 border border-brand/20 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <span>상담 자료 가져오기</span>
              
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              의뢰인이 '내 상황 체크하기'로 정리한 내용과 CRM 상담 데이터(채권자 수, 채무액, 예상비용)를 1초 만에 프리필합니다.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleImportConsultationData}
          className="px-3.5 py-2 bg-[#1E3A5F] hover:bg-[#162d4a] text-white font-bold text-xs rounded-xl cursor-pointer transition-colors shadow-xs whitespace-nowrap flex items-center justify-center gap-1.5 self-start sm:self-center"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>⚡ 상담 데이터 불러오기</span>
        </button>
      </div>

      {/* 사건 구분 선택기 */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
        <label className="text-xs font-bold text-slate-600 block">사건 구분 (수임 대상 사건)</label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { key: 'individual_rehab', label: '개인회생사건', desc: '급여·영업소득자 변제계획인가' },
            { key: 'individual_bankruptcy', label: '개인파산 및 면책사건', desc: '지급불능 파산선고 및 면책' },
            { key: 'other', label: '일반·기타사건', desc: '워크아웃/회생위원 이의신청 등' },
          ].map((item) => {
            const isSelected = (c.caseCategory || 'individual_rehab') === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => update({ 
                  caseCategory: item.key as any,
                  caseType: item.label
                })}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  isSelected 
                    ? 'bg-white border-[#1E3A5F] shadow-xs ring-2 ring-[#1E3A5F]/20' 
                    : 'bg-white/60 border-slate-200 hover:bg-white text-slate-600'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${isSelected ? 'border-[#1E3A5F] bg-[#1E3A5F]' : 'border-slate-300'}`}>
                    {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>
                  <span className={`text-xs font-bold ${isSelected ? 'text-[#1E3A5F]' : 'text-slate-700'}`}>{item.label}</span>
                </div>
                <p className="text-[10.5px] text-slate-400 mt-1 pl-5.5">{item.desc}</p>
              </button>
            );
          })}
        </div>
      </div>
      
      {/* 개인 vs 사업자 전환 탭 */}
      <div className="bg-slate-100 p-1 rounded-xl flex max-w-sm">
        <button
          type="button"
          onClick={() => { setIsBusiness(false); update({ isBusiness: false }); }}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            !isBusiness ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <User className="w-3.5 h-3.5" /> 개인 의뢰인
        </button>
        <button
          type="button"
          onClick={() => { setIsBusiness(true); update({ isBusiness: true }); }}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            isBusiness ? 'bg-[#1E3A5F] text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" /> 사업자 (개인·법인)
        </button>
      </div>

      {/* 사업자등록증 국세청 검증 영역 (사업자 선택 시 노출) */}
      {isBusiness && (
        <div className="bg-slate-50 border-2 border-brand/20 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-800 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-brand" />
              <span>국세청 사업자등록 진위확인 (권한성 검증)</span>
            </h4>
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
              ntsStatus === 'VALID' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
            }`}>
              {ntsStatus === 'VALID' ? '✅ 정상 계속사업자 확인' : '⏳ 국세청 진위확인 필요'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">상호명 (법인/개인)</label>
              <input 
                value={bizCompany} 
                onChange={e => setBizCompany(e.target.value)} 
                placeholder="(주)로앤컴퍼니 / 스타트업" 
                className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900" 
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">대표자 성명 (사업자등록증 기준)</label>
              <input 
                value={bizRepName} 
                onChange={e => {
                  setBizRepName(e.target.value);
                  update({ clientName: e.target.value });
                }} 
                placeholder="홍길동" 
                className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 font-bold" 
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">사업자등록번호 (10자리)</label>
              <input 
                value={bizNumber} 
                onChange={e => setBizNumber(e.target.value)} 
                placeholder="123-45-67890" 
                className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs font-mono text-slate-900" 
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">개업일자 (YYYYMMDD)</label>
              <div className="flex gap-2">
                <input 
                  value={bizOpenDate} 
                  onChange={e => setBizOpenDate(e.target.value)} 
                  placeholder="20200501" 
                  className="flex-1 bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs font-mono text-slate-900" 
                />
                <button
                  type="button"
                  onClick={handleCheckNts}
                  disabled={checkingNts}
                  className="px-4 py-2 bg-brand text-white font-bold rounded-xl text-xs hover:bg-brand/90 cursor-pointer disabled:opacity-50 whitespace-nowrap flex items-center gap-1 shadow-xs"
                >
                  {checkingNts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>국세청 검증</span>
                </button>
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-500 leading-normal">
            ※ 국세청 공공데이터 API를 통해 폐업·휴업 여부 및 대표자 성명 일치를 실시간 대조하여 계약서 위조를 방지합니다.
          </p>
        </div>
      )}

      {/* 기본 의뢰인 인적사항 (리걸플로 4-1 반영) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-slate-800">👤 위임인 인적사항</h3>
          <span className="text-xs text-slate-400">※ 입력한 정보는 개인회생 개시신청서 및 소송위임장에 자동 반영됩니다.</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-500 mb-1.5 block">의뢰인 성명</label>
            <input value={c.clientName} onChange={e => update({ clientName: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 text-slate-900 font-bold" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500 mb-1.5 block">연락처 (스마트폰 번호)</label>
            <input value={c.clientPhone} onChange={e => update({ clientPhone: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 text-slate-900 placeholder-slate-400 font-mono" placeholder="010-0000-0000" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-500">주민등록번호 (개시신청 필수)</label>
              <button 
                type="button" 
                onClick={() => setShowResidentNumber(!showResidentNumber)} 
                className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
              >
                {showResidentNumber ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showResidentNumber ? '마스킹' : '표시'}</span>
              </button>
            </div>
            <input 
              type={showResidentNumber ? 'text' : 'password'}
              value={c.clientResidentNumber || ''} 
              onChange={e => update({ clientResidentNumber: e.target.value })} 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 text-slate-900 font-mono" 
              placeholder="예: 880512-1234567" 
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500 mb-1.5 block">이메일 주소</label>
            <input 
              type="email"
              value={c.clientEmail || ''} 
              onChange={e => update({ clientEmail: e.target.value })} 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 text-slate-900" 
              placeholder="client@example.com" 
            />
          </div>
          <div className="md:col-span-2 space-y-2">
            <label className="text-xs font-bold text-slate-500 block">주소 (등본상 주민등록지)</label>
            <div className="flex gap-2">
              <input 
                value={c.clientPostcode || ''} 
                onChange={e => update({ clientPostcode: e.target.value })} 
                placeholder="우편번호" 
                className="w-28 bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-xs font-mono text-slate-900" 
              />
              <button
                type="button"
                onClick={() => {
                  // 주소 검색 API가 연결되어 있지 않다 → 도로명주소 안내 사이트를 연다 (이전: '서초대로 250' 가짜 주소를 자동 입력)
                  window.open('https://www.juso.go.kr/openIndexPage.do', '_blank', 'noopener,noreferrer');
                  toast.info('도로명주소 안내시스템을 새 창으로 열었습니다. 검색한 주소를 아래 칸에 입력해 주세요.');
                }}
                className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-colors"
              >
                주소 찾기(새 창)
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <input 
                value={c.clientAddress || ''} 
                onChange={e => update({ clientAddress: e.target.value })} 
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-xs text-slate-900" 
                placeholder="기본주소 (도로명 / 지번 주소)" 
              />
              <input 
                value={c.clientAddressDetail || ''} 
                onChange={e => update({ clientAddressDetail: e.target.value })} 
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-xs text-slate-900" 
                placeholder="상세주소 (동·호수 등)" 
              />
            </div>
            <p className="text-xs text-slate-400 mt-1">※ 여기서 입력한 주민등록번호와 주소는 법원 개시신청 서류 및 위임장에 자동으로 연동됩니다.</p>
          </div>
        </div>
      </div>

      {/* 수임인 (담당 변호사) 정보 및 계약일자 (리걸플로 4-1 완벽 일치) */}
      <div className="border-t border-slate-100 pt-4">
        <h4 className="text-sm font-bold text-slate-700 mb-3">수임인 (담당 변호사) 정보 및 계약일자</h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-500 mb-1.5 block">법무법인(사무소)명</label>
            <input value={c.lawFirmName} onChange={e => update({ lawFirmName: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 text-slate-900 font-bold" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500 mb-1.5 block">담당 변호사</label>
            <input value={c.lawyerName} onChange={e => update({ lawyerName: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 text-slate-900 font-bold" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500 mb-1.5 block">계약체결 일자</label>
            <input type="date" value={c.contractDate} onChange={e => update({ contractDate: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 text-slate-900 font-bold" />
          </div>
        </div>
      </div>
    </div>
  );

  // ─── Step 2: 수임료·실비·성공보수 설정 (리걸플로 4-2, 4-3, 4-4 완벽 구현) ───
  const renderFeeSchedule = () => {
    const credCount = c.courtCosts?.creditorCount || 0;
    const unitFee = c.courtCosts?.debtCertUnitFee || getDefaultDebtCertUnitFee();
    const delUnitFee = c.courtCosts?.deliveryUnitFee || DELIVERY_UNIT_FEE_KRW;
    const isBk = c.caseCategory === 'individual_bankruptcy' || (c.caseType || '').includes('파산');
    const costs = calculateCourtCosts(credCount, unitFee, delUnitFee, c.courtCosts?.stampFee, {
      caseType: isBk ? 'bankruptcy' : 'rehab',
      withProhibition: !isBk,
      electronic: true,
    });

    const deliveryFee = c.courtCosts?.deliveryFee ?? costs.deliveryFee;
    const stampFee = c.courtCosts?.stampFee ?? costs.stampFee;
    const debtCertFee = c.courtCosts?.debtCertFee ?? costs.debtCertFee;
    const miscFee = c.courtCosts?.miscFee ?? 0;
    const provisionalDeposit = c.courtCosts?.provisionalDeposit ?? 0;

    const totalCourt = deliveryFee + stampFee + debtCertFee + miscFee + provisionalDeposit;

    // 계산서 수임료 (그림 4-2 좌측)
    const statementBaseFee = c.statementFees?.baseFee ?? feeTotalWon(c.totalFee);
    const statementSuccessFee = c.statementFees?.successFee ?? (c.successFee?.enabled ? (c.successFee.amount || 0) : 0);
    const statementOtherFee = c.statementFees?.otherFee ?? 0;
    const statementSubtotal = statementBaseFee + statementSuccessFee + statementOtherFee;

    const vatAmount = c.vatIncluded ? Math.round(statementBaseFee * 0.1) : 0;
    const totalFeeWithVat = statementBaseFee + vatAmount;
    const grandTotal = totalFeeWithVat + statementSuccessFee + statementOtherFee + totalCourt;

    const scheduleTotal = (c.feeSchedule || []).reduce((s, f) => s + (f.amount || 0), 0);
    const scheduleDiff = grandTotal - scheduleTotal;

    return (
      <div className="space-y-6">
        {/* 상단 1: 사건 구분 및 진행단계, AI상담 데이터 가져오기 (리걸플로 4-2) */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h4 className="text-sm font-black text-slate-800 flex items-center gap-2">
                <span>📋 사건 형태 및 진행 단계</span>
                <span className="text-xs bg-brand text-white px-2 py-0.5 rounded-full font-bold">리걸플로 4-2 표준</span>
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                계약하고자 하는 사건의 형태와 진행단계를 선택하고 법률상담 시의 납부내역을 불러옵니다.
              </p>
            </div>
            <button
              type="button"
              onClick={handleImportConsultationData}
              className="px-3.5 py-2 bg-[#1E3A5F] hover:bg-[#162d4a] text-white font-bold text-xs rounded-xl cursor-pointer transition-colors shadow-xs whitespace-nowrap flex items-center justify-center gap-1.5 self-start sm:self-center"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>AI상담 납부내역 가져오기 &gt;</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 사건형태 선택 */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-600 block">사건 형태</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: 'individual_rehab', label: '개인회생' },
                  { key: 'individual_bankruptcy', label: '개인파산' },
                  { key: 'other', label: '기타사건' },
                ].map((item) => {
                  const isSelected = (c.caseCategory || 'individual_rehab') === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => update({ 
                        caseCategory: item.key as any,
                        caseType: item.key === 'individual_bankruptcy' ? '개인파산 및 면책사건' : item.key === 'individual_rehab' ? '개인회생사건' : '일반·기타사건'
                      })}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        isSelected 
                          ? 'bg-[#1E3A5F] text-white border-[#1E3A5F] shadow-xs' 
                          : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-amber-300' : 'bg-slate-300'}`} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 진행상태 다중 선택 (리걸플로 4-2) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-600 block">진행 상태 (다중 선택 가능)</label>
              <div className="grid grid-cols-3 gap-2">
                {['기초서류대체', '개시결정', '면책결정'].map((stage) => {
                  const checked = (c.caseStageList || ['개시결정']).includes(stage);
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => handleToggleStage(stage)}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        checked 
                          ? 'bg-blue-50 border-blue-400 text-blue-900 shadow-2xs' 
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-600'
                      }`}
                    >
                      {checked ? <CheckSquare className="w-3.5 h-3.5 text-blue-600" /> : <Square className="w-3.5 h-3.5 text-slate-400" />}
                      <span>{stage}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 상단 2: 리걸플로 그림 4-2 수임료 계산서 (좌측: 수임료/보수/기타 vs 우측: 송달료/인지대/부채증명서 발급비용) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* 좌측 카드: 계산서 수임료 */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <h4 className="text-sm font-black text-slate-800 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-brand" />
                  <span>계산서 수임료</span>
                </h4>
                <span className="text-xs font-black text-brand">
                  소계 {statementSubtotal.toLocaleString()}원
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1.5 mb-3">
                사무실 기본 수임료와 보수(성공금), 기타 비용을 입력합니다.
              </p>

              <div className="space-y-3">
                {/* 1. 수임료 */}
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">기본 수임료</label>
                    <span className="text-xs text-slate-400 font-mono">
                      {Math.round(statementBaseFee / 10000)}만 원
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <input 
                      type="number"
                      min={0}
                      step={10000}
                      value={statementBaseFee}
                      onChange={e => {
                        const val = Math.max(0, +e.target.value);
                        update({
                          statementFees: { ...c.statementFees, baseFee: val, successFee: statementSuccessFee, otherFee: statementOtherFee },
                          totalFee: feeStoreValue(val),
                        });
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand/30 font-mono"
                    />
                    <span className="text-xs text-slate-600 font-bold shrink-0">원</span>
                  </div>
                </div>

                {/* 2. 보수(성공보수) */}
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">보수 (성공보수)</label>
                    <span className="text-xs text-amber-600 font-bold">
                      {statementSuccessFee > 0 ? `${Math.round(statementSuccessFee / 10000)}만 원` : '약정 시 입력'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <input 
                      type="number"
                      min={0}
                      step={50000}
                      value={statementSuccessFee}
                      onChange={e => {
                        const val = Math.max(0, +e.target.value);
                        update({
                          statementFees: { ...c.statementFees, baseFee: statementBaseFee, successFee: val, otherFee: statementOtherFee },
                          successFee: { ...(c.successFee || { enabled: true, type: 'fixed', amount: val }), amount: val, enabled: val > 0 }
                        });
                      }}
                      placeholder="0"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand/30 font-mono"
                    />
                    <span className="text-xs text-slate-600 font-bold shrink-0">원</span>
                  </div>
                </div>

                {/* 3. 기타비용 */}
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">기타비용 (번역·열람·추가서류)</label>
                    <span className="text-xs text-slate-400">사무실별 특수비용</span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <input 
                      type="number"
                      min={0}
                      step={10000}
                      value={statementOtherFee}
                      onChange={e => {
                        const val = Math.max(0, +e.target.value);
                        update({
                          statementFees: { ...c.statementFees, baseFee: statementBaseFee, successFee: statementSuccessFee, otherFee: val }
                        });
                      }}
                      placeholder="0"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand/30 font-mono"
                    />
                    <span className="text-xs text-slate-600 font-bold shrink-0">원</span>
                  </div>
                </div>
              </div>
            </div>

            {/* VAT 별도 토글 */}
            <label className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-200 cursor-pointer shadow-2xs">
              <div className="flex items-center gap-2">
                <input 
                  type="checkbox" 
                  checked={c.vatIncluded ?? false} 
                  onChange={e => update({ vatIncluded: e.target.checked })} 
                  className="w-4 h-4 rounded accent-brand cursor-pointer"
                />
                <span className="text-xs font-bold text-slate-700">부가세(VAT 10%) 별도 청구</span>
              </div>
              {c.vatIncluded && (
                <span className="text-xs font-black text-indigo-700 font-mono">
                  + {vatAmount.toLocaleString()}원
                </span>
              )}
            </label>
          </div>

          {/* 우측 카드: 송달료 / 인지대 / 부채증명서 발급비용 (리걸플로 4-2 우측) */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div>
                  <h4 className="text-sm font-black text-slate-800 flex items-center gap-2">
                    <span>송달료 / 인지대 / 부채증명서 발급비용</span>
                  </h4>
                  <span className="text-xs text-slate-400">채권자 수 {credCount}곳 기준 자동 합산</span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-black text-indigo-900">
                    합계 {totalCourt.toLocaleString()}원
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 mt-2 mb-3">
                <p className="text-xs text-slate-500">
                  송달료와 인지대, 부채증명서 발급비용은 자동으로 계산되며 직접 수정 가능합니다.
                </p>
                <button
                  type="button"
                  onClick={() => setShowRateSettings(!showRateSettings)}
                  className="text-xs font-bold px-2 py-1 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-600 flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-2xs"
                >
                  <Settings2 className="w-3 h-3" />
                  <span>단가설정</span>
                </button>
              </div>

              {/* 단가 설정 접이식 패널 */}
              {showRateSettings && (
                <div className="mb-3 bg-indigo-50/70 border border-indigo-200 rounded-xl p-3 space-y-2 text-xs animate-fadeIn">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-indigo-950">사무실 기준 단가 설정</span>
                    <button
                      type="button"
                      onClick={() => {
                        const auto = calculateCourtCosts(credCount, getDefaultDebtCertUnitFee(), DELIVERY_UNIT_FEE_KRW, 30000);
                        update({
                          courtCosts: {
                            ...c.courtCosts,
                            deliveryFee: auto.deliveryFee,
                            stampFee: auto.stampFee,
                            debtCertFee: auto.debtCertFee,
                            debtCertCount: undefined,
                            deliveryUnitFee: DELIVERY_UNIT_FEE_KRW,
                            debtCertUnitFee: getDefaultDebtCertUnitFee(),
                            isCustomized: false,
                          }
                        });
                        toast.success('2026년 법원 표준 단가로 재산출되었습니다.');
                      }}
                      className="text-xs text-indigo-700 hover:underline flex items-center gap-1 font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> 2026 기본값 복원
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-xs text-slate-500 block">송달료 1회분 단가</span>
                      <input 
                        type="number"
                        value={c.courtCosts.deliveryUnitFee || DELIVERY_UNIT_FEE_KRW}
                        onChange={e => {
                          const unit = Math.max(0, +e.target.value);
                          update({
                            courtCosts: { ...c.courtCosts, deliveryUnitFee: unit, deliveryFee: calculateCourtCosts(credCount, getDefaultDebtCertUnitFee(), unit).deliveryFee, isCustomized: true }
                          });
                        }}
                        className="w-full px-2 py-1 bg-white border rounded text-xs font-bold"
                      />
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 block">부채발급 1곳당 단가</span>
                      <input 
                        type="number"
                        value={c.courtCosts.debtCertUnitFee || getDefaultDebtCertUnitFee()}
                        onChange={e => {
                          const unit = Math.max(0, +e.target.value);
                          update({
                            courtCosts: { ...c.courtCosts, debtCertUnitFee: unit, debtCertFee: (c.courtCosts.debtCertCount ?? credCount) * unit, isCustomized: true }
                          });
                        }}
                        className="w-full px-2 py-1 bg-white border rounded text-xs font-bold"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {/* 1. 송달료 */}
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">송달료</label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400 font-mono">
                        채권자 수:
                      </span>
                      <input 
                        type="number"
                        min={0}
                        value={c.courtCosts.creditorCount}
                        onChange={e => {
                          const num = Math.max(0, +e.target.value);
                          const unitDel = c.courtCosts.deliveryUnitFee || DELIVERY_UNIT_FEE_KRW;
                          const unitDebt = c.courtCosts.debtCertUnitFee || getDefaultDebtCertUnitFee();
                          update({
                            courtCosts: {
                              ...c.courtCosts,
                              creditorCount: num,
                              deliveryFee: calculateCourtCosts(num, unitDebt, unitDel).deliveryFee,
                              debtCertFee: (c.courtCosts.debtCertCount ?? num) * unitDebt,
                            }
                          });
                        }}
                        className="w-12 px-1.5 py-0.5 border border-slate-200 rounded text-center text-xs font-bold"
                      />
                      <span className="text-xs text-slate-500 font-bold">곳</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <input 
                      type="number"
                      min={0}
                      step={100}
                      value={deliveryFee}
                      onChange={e => update({ courtCosts: { ...c.courtCosts, deliveryFee: Math.max(0, +e.target.value), isCustomized: true } })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand/30 font-mono"
                    />
                    <span className="text-xs text-slate-600 font-bold shrink-0">원</span>
                  </div>
                </div>

                {/* 2. 인지대 */}
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">인지대</label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => update({ courtCosts: { ...c.courtCosts, stampFee: 30000, isCustomized: true } })}
                        className={`px-1.5 py-0.5 rounded text-xs font-bold cursor-pointer ${stampFee === 30000 ? 'bg-[#1E3A5F] text-white' : 'bg-slate-100 text-slate-600'}`}
                      >
                        표준 3만
                      </button>
                      <button
                        type="button"
                        onClick={() => update({ courtCosts: { ...c.courtCosts, stampFee: 27000, isCustomized: true } })}
                        className={`px-1.5 py-0.5 rounded text-xs font-bold cursor-pointer ${stampFee === 27000 ? 'bg-[#1E3A5F] text-white' : 'bg-slate-100 text-slate-600'}`}
                      >
                        전자 2.7만
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <input 
                      type="number"
                      min={0}
                      step={1000}
                      value={stampFee}
                      onChange={e => update({ courtCosts: { ...c.courtCosts, stampFee: Math.max(0, +e.target.value), isCustomized: true } })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand/30 font-mono"
                    />
                    <span className="text-xs text-slate-600 font-bold shrink-0">원</span>
                  </div>
                </div>

                {/* 3. 부채증명서 발급 비용 */}
                <div className="bg-white p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">부채증명서 발급 비용</label>
                    <span className="text-xs text-slate-500 font-mono flex items-center gap-1">
                      대행
                      <input
                        type="number"
                        min={0}
                        aria-label="대행으로 발급할 곳 수"
                        value={c.courtCosts.debtCertCount ?? credCount}
                        onChange={e => {
                          const n = Math.max(0, +e.target.value);
                          const unit = c.courtCosts.debtCertUnitFee || getDefaultDebtCertUnitFee();
                          update({ courtCosts: { ...c.courtCosts, debtCertCount: n, debtCertFee: n * unit, isCustomized: true } });
                        }}
                        className="w-12 px-1.5 py-0.5 border border-slate-200 rounded text-center text-xs font-bold"
                      />
                      곳 × {(c.courtCosts.debtCertUnitFee || getDefaultDebtCertUnitFee()).toLocaleString()}원
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <input 
                      type="number"
                      min={0}
                      step={5000}
                      value={debtCertFee}
                      onChange={e => update({ courtCosts: { ...c.courtCosts, debtCertFee: Math.max(0, +e.target.value), isCustomized: true } })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand/30 font-mono"
                    />
                    <span className="text-xs text-slate-600 font-bold shrink-0">원</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">통합 부채증명서로 받는 곳은 대행비가 들지 않아요. 통합 발급 5,000원은 의뢰인이 직접 결제해요.</p>
                </div>
              </div>
            </div>

            {/* 총액 안내 배너 */}
            <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100 flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-950">수임료 + 실비 총 청구 합계</span>
              <span className="text-base font-black text-[#1E3A5F] font-mono">{grandTotal.toLocaleString()}원</span>
            </div>
          </div>
        </div>

        {/* ─── 그림 4-3 납부 금액 (★ 변호사 사무실별 수정·삭제·추가 핵심 영역) ─── */}
        <div className="bg-slate-50 border-2 border-brand/20 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h4 className="text-base font-black text-slate-900 flex items-center gap-2">
                <span>💳 납부 금액 및 결제 스케줄 (항목 추가·수정·삭제)</span>
                <span className="text-xs bg-emerald-600 text-white font-bold px-2 py-0.5 rounded-full">
                  사무실 계약별 자유 커스텀
                </span>
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                계약금(착수금), 분할납부(1~N차), 송달료 및 성공보수 항목을 자유롭게 추가하고 각 행을 개별 수정하거나 삭제할 수 있습니다.
              </p>
            </div>

            {/* 스케줄 일괄 자동 생성기 접이식 토글 */}
            <button
              type="button"
              onClick={() => setShowAutoSchedulePanel(!showAutoSchedulePanel)}
              className="text-xs font-bold px-3 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs self-start sm:self-center"
            >
              <RefreshCw className="w-3.5 h-3.5 text-brand" />
              <span>⚡ 분납 스케줄 일괄 채우기</span>
            </button>
          </div>

          {/* 일괄 채우기 접이식 패널 */}
          {showAutoSchedulePanel && (
            <div className="p-4 bg-white border border-brand/20 rounded-xl space-y-3 animate-fadeIn shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#1E3A5F] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-brand" />
                  <span>착수금 + N회 분할납부 일괄 생성기</span>
                </span>
                <span className="text-xs text-slate-400">생성 후에도 언제든지 개별 수정 및 삭제 가능합니다.</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-500">착수금 (계약금)</label>
                  <div className="flex items-center gap-1 mt-1">
                    <input 
                      type="number" 
                      value={downPayment} 
                      onChange={e => setDownPayment(+e.target.value)} 
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-bold" 
                    />
                    <span className="text-xs text-slate-500 font-bold shrink-0">만원</span>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500">착수금 납부일</label>
                  <input 
                    type="date" 
                    value={downDate} 
                    onChange={e => setDownDate(e.target.value)} 
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs mt-1 font-mono font-bold" 
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500">잔금 분할 횟수</label>
                  <select 
                    value={installments} 
                    onChange={e => setInstallments(+e.target.value)} 
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs mt-1 font-bold"
                  >
                    {[2, 3, 4, 5, 6, 8, 10, 12].map(n => <option key={n} value={n}>{n}회 분납</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500">1회차 분납 시작일</label>
                  <input 
                    type="date" 
                    value={firstDate} 
                    onChange={e => setFirstDate(e.target.value)} 
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs mt-1 font-mono font-bold" 
                  />
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const targetBase = c.vatIncluded ? totalFeeWithVat : feeTotalWon(c.totalFee);
                    const rawSchedule = generateFeeSchedule(targetBase, downPayment * 10000, installments, downDate, firstDate);
                    let preservedPaidCount = 0;
                    const converted: FeeInstallment[] = rawSchedule.map(s => {
                      // 기존 분납 스케줄 중 동일 회차 매칭 (이전: 재계산 시 기존 paid 상태와 납부일이 무조건 지워짐)
                      const prevMatch = (c.feeSchedule || []).find(p => p.round === s.round);
                      const isPaid = prevMatch?.status === 'paid';
                      if (isPaid) preservedPaidCount++;
                      return {
                        ...s,
                        amountUnit: 'won' as const,
                        itemType: s.round === 0 ? 'down_payment' as const : 'installment' as const,
                        itemTitle: s.round === 0 ? '착수금(계약금)' : `${s.round}차 분할납부`,
                        memo: prevMatch?.memo || s.memo || (s.round === 0 ? '착수금(계약금)' : `${s.round}차 분할납부`),
                        status: isPaid ? 'paid' : s.status,
                        paidDate: prevMatch?.paidDate ?? s.paidDate,
                        paymentMethod: prevMatch?.paymentMethod ?? s.paymentMethod,
                        rescheduledCount: prevMatch?.rescheduledCount ?? s.rescheduledCount,
                        deferralReason: prevMatch?.deferralReason ?? s.deferralReason,
                        originalDueDate: prevMatch?.originalDueDate ?? s.originalDueDate,
                        lastNotifiedAt: prevMatch?.lastNotifiedAt ?? s.lastNotifiedAt,
                        lastNotifiedType: prevMatch?.lastNotifiedType ?? s.lastNotifiedType,
                      };
                    });
                    // 기존 송달료나 성공보수 항목이 있었다면 유지
                    const preserved = (c.feeSchedule || []).filter(f => f.itemType === 'court_cost' || f.itemType === 'success_fee');
                    update({ feeSchedule: [...preserved, ...converted] });
                    const desc = preservedPaidCount > 0 ? ` (기존 완납 ${preservedPaidCount}건 보존됨)` : '';
                    toast.success(`총 ${converted.length}개의 분납 항목이 스케줄에 반영되었습니다.${desc}`);
                    setShowAutoSchedulePanel(false);
                  }}
                  className="px-4 py-2 bg-brand hover:bg-brand/90 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>스케줄 일괄 적용하기</span>
                </button>
              </div>
            </div>
          )}

          {/* 리걸플로 4-3 상단 항목 추가 액션 버튼 4+1종 */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleAddCourtCostItem}
              className="px-3 py-2 bg-white hover:bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-98"
            >
              <Plus className="w-3.5 h-3.5 text-blue-600" />
              <span>+ 송달료 및 부대비용</span>
            </button>
            <button
              type="button"
              onClick={handleAddDownPaymentItem}
              className="px-3 py-2 bg-white hover:bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-98"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-600" />
              <span>+ 착수금(계약금)</span>
            </button>
            <button
              type="button"
              onClick={handleAddInstallmentItem}
              className="px-3 py-2 bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-98"
            >
              <Plus className="w-3.5 h-3.5 text-indigo-600" />
              <span>+ 분할 납부</span>
            </button>
            <button
              type="button"
              onClick={handleAddSuccessFeeItem}
              className="px-3 py-2 bg-white hover:bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-98"
            >
              <Plus className="w-3.5 h-3.5 text-amber-600" />
              <span>+ 성공보수</span>
            </button>
            <button
              type="button"
              onClick={handleAddNewCustomItem}
              className="px-3 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-98"
            >
              <Plus className="w-3.5 h-3.5 text-slate-500" />
              <span>+ 기타 납부항목 직접 추가</span>
            </button>
          </div>

          {/* 리걸플로 그림 4-3: 등록된 납부 항목 카드 리스트 (각 항목별 [-] 삭제 및 인라인 수정) */}
          <div className="space-y-3 pt-2">
            {(!c.feeSchedule || c.feeSchedule.length === 0) ? (
              <div className="p-8 text-center bg-white border border-dashed border-slate-300 rounded-2xl space-y-2">
                <CreditCard className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-600">등록된 납부 항목이 없습니다.</p>
                <p className="text-xs text-slate-400">
                  상단의 [+ 착수금], [+ 분할 납부], [+ 송달료] 버튼을 눌러 개별 항목을 추가하거나,<br />
                  [⚡ 분납 스케줄 일괄 채우기]로 한 번에 스케줄을 생성하세요.
                </p>
              </div>
            ) : (
              c.feeSchedule.map((item, index) => {
                const isSuccessFeeItem = item.itemType === 'success_fee';
                return (
                  <div 
                    key={item.id}
                    className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-4 shadow-2xs transition-all space-y-3"
                  >
                    {/* 카드 헤더: 타입 뱃지 + 항목명 인라인 수정 + 삭제 [-] 버튼 */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        {/* 삭제 버튼 [-] (리걸플로 4-3 핵심) */}
                        <button
                          type="button"
                          onClick={() => handleDeleteScheduleItem(item.id)}
                          className="w-7 h-7 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 flex items-center justify-center cursor-pointer transition-colors shrink-0 shadow-2xs active:scale-95"
                          title="이 납부 항목 삭제"
                        >
                          <Minus className="w-4 h-4" />
                        </button>

                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          item.itemType === 'court_cost' ? 'bg-blue-100 text-blue-800' :
                          item.itemType === 'down_payment' ? 'bg-emerald-100 text-emerald-800' :
                          item.itemType === 'success_fee' ? 'bg-amber-100 text-amber-800' :
                          'bg-slate-100 text-slate-800'
                        }`}>
                          {item.itemType === 'court_cost' ? '송달료·실비' :
                           item.itemType === 'down_payment' ? '계약금' :
                           item.itemType === 'success_fee' ? '성공보수' :
                           `${item.round || index + 1}차 분납`}
                        </span>

                        {/* 항목 명칭 직접 수정 */}
                        <input
                          type="text"
                          value={item.itemTitle || item.memo || ''}
                          onChange={e => handleUpdateScheduleItem(item.id, { itemTitle: e.target.value, memo: e.target.value })}
                          placeholder="항목 명칭 (예: 착수금, 1차 분할납부 등)"
                          className="font-bold text-xs text-slate-800 border-b border-transparent hover:border-slate-300 focus:border-brand focus:outline-none px-1.5 py-0.5 rounded bg-transparent flex-1"
                        />
                      </div>

                      <span className="text-xs text-slate-400 font-mono">
                        # {index + 1}
                      </span>
                    </div>

                    {/* 카드 본문: 결제일자 & 결제금액 */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {/* 결제일자 */}
                      <div>
                        <label className="text-xs font-bold text-slate-500 mb-1 block">
                          {isSuccessFeeItem ? '결제 시점 (조건 또는 일자)' : '결제일자'}
                        </label>
                        {isSuccessFeeItem ? (
                          <input
                            type="text"
                            value={item.dueDate || '개시신청 즉시'}
                            onChange={e => handleUpdateScheduleItem(item.id, { dueDate: e.target.value })}
                            placeholder="예: 개시신청 즉시, 면책결정 시"
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand/30"
                          />
                        ) : (
                          <input
                            type="date"
                            value={item.dueDate || ''}
                            onChange={e => handleUpdateScheduleItem(item.id, { dueDate: e.target.value })}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand/30"
                          />
                        )}
                      </div>

                      {/* 결제금액 */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-bold text-slate-500">결제금액 (원)</label>
                          <span className="text-xs text-slate-400 font-mono">
                            {item.amount >= 10000 ? `${(item.amount / 10000).toLocaleString()}만 원` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            step={10000}
                            value={item.amount || 0}
                            onChange={e => handleUpdateScheduleItem(item.id, { amount: Math.max(0, +e.target.value) })}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand/30"
                          />
                          <span className="text-xs font-bold text-slate-600 shrink-0">원</span>
                        </div>
                      </div>
                    </div>

                    {/* 성공보수 항목 전용 옵션 3종 (리걸플로 4-3 성공보수 옵션 선택 완벽 재현) */}
                    {isSuccessFeeItem && (
                      <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-xl space-y-2.5 text-xs">
                        <span className="font-bold text-amber-950 block text-xs">성공보수 산정 옵션</span>
                        <div className="space-y-2">
                          {/* 옵션 1: 정액 */}
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name={`succ-type-${item.id}`}
                              checked={item.successFeeOption?.type === 'fixed' || !item.successFeeOption?.type}
                              onChange={() => handleUpdateScheduleItem(item.id, {
                                successFeeOption: { ...(item.successFeeOption || {}), type: 'fixed', amount: item.amount }
                              })}
                              className="w-3.5 h-3.5 accent-amber-600"
                            />
                            <span className="font-bold text-slate-700">정액제:</span>
                            <span className="font-mono text-amber-900 font-bold">{(item.amount || 0).toLocaleString()}원</span>
                          </label>

                          {/* 옵션 2: 경제적 이익 대비 요율 % */}
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="radio"
                                name={`succ-type-${item.id}`}
                                checked={item.successFeeOption?.type === 'reduction_rate'}
                                onChange={() => handleUpdateScheduleItem(item.id, {
                                  successFeeOption: { ...(item.successFeeOption || {}), type: 'reduction_rate', ratePercent: 5 }
                                })}
                                className="w-3.5 h-3.5 accent-amber-600"
                              />
                              <span className="text-slate-700">개인회생채권자에 제공하여 얻은 경제적 이익 가액의</span>
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={item.successFeeOption?.ratePercent || 5}
                              onChange={e => handleUpdateScheduleItem(item.id, {
                                successFeeOption: { ...(item.successFeeOption || {}), type: 'reduction_rate', ratePercent: +e.target.value }
                              })}
                              className="w-14 px-2 py-0.5 bg-white border border-slate-200 rounded text-center text-xs font-bold"
                            />
                            <span className="text-slate-700">%에 해당하는 금액 (부가세 별도)</span>
                          </div>

                          {/* 옵션 3: 기타약정 */}
                          <div className="space-y-1">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="radio"
                                name={`succ-type-${item.id}`}
                                checked={item.successFeeOption?.type === 'custom'}
                                onChange={() => handleUpdateScheduleItem(item.id, {
                                  successFeeOption: { ...(item.successFeeOption || {}), type: 'custom' }
                                })}
                                className="w-3.5 h-3.5 accent-amber-600"
                              />
                              <span className="text-slate-700">기타약정:</span>
                            </label>
                            {item.successFeeOption?.type === 'custom' && (
                              <input
                                type="text"
                                value={item.successFeeOption?.description || ''}
                                onChange={e => handleUpdateScheduleItem(item.id, {
                                  successFeeOption: { ...(item.successFeeOption || {}), type: 'custom', description: e.target.value }
                                })}
                                placeholder="기타 성공보수 약정 내용을 직접 입력하세요"
                                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* 스케줄 합계 검증 배너 */}
          <div className="p-3.5 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-bold text-slate-700">등록된 스케줄:</span>
              <span className="font-black text-[#1E3A5F]">{c.feeSchedule.length}개 항목</span>
              <span className="text-slate-300">|</span>
              <span className="font-bold text-slate-700">스케줄 총합:</span>
              <span className="font-black text-brand font-mono text-sm">{scheduleTotal.toLocaleString()}원</span>
            </div>

            <div className="text-right">
              {scheduleDiff === 0 ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>계산서 총액과 납부 스케줄이 완벽하게 일치합니다.</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>계산서({grandTotal.toLocaleString()}원)와 {Math.abs(scheduleDiff).toLocaleString()}원 차이 (자유 조정 가능)</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ─── 그림 4-4: 수임료 및 송달료 입금계좌 ─── */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-black text-slate-800 flex items-center gap-2">
                <Landmark className="w-4 h-4 text-brand" />
                <span>수임료 및 송달료 입금계좌 (리걸플로 4-4)</span>
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                수임료와 송달료 등 부대비용을 입금받을 계좌를 지정합니다. 기본 계좌와 동일하거나 분리하여 관리할 수 있습니다.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {/* 1. 수임료 입금계좌 */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
              <span className="text-xs font-black text-[#1E3A5F] block">💳 1. 수임료 입금계좌</span>
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1 block">은행</label>
                    <select
                      value={c.feeAccount?.bankName || ''}
                      onChange={e => update({ feeAccount: { ...(c.feeAccount || { bankName: '', accountNumber: '', accountHolder: '' }), bankName: e.target.value } })}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs font-bold"
                    >
                      <option value="">은행 선택</option>
                      {MAJOR_BANKS.map(bank => <option key={bank} value={bank}>{bank}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1 block">예금주</label>
                    <input 
                      value={c.feeAccount?.accountHolder || ''} 
                      onChange={e => update({ feeAccount: { ...(c.feeAccount || { bankName: '', accountNumber: '', accountHolder: '' }), accountHolder: e.target.value } })}
                      placeholder="예금주 성명" 
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs font-bold" 
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1 block">계좌번호</label>
                  <input 
                    value={c.feeAccount?.accountNumber || ''} 
                    onChange={e => update({ feeAccount: { ...(c.feeAccount || { bankName: '', accountNumber: '', accountHolder: '' }), accountNumber: e.target.value } })}
                    placeholder="계좌번호 (하이픈 포함)" 
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs font-mono font-bold" 
                  />
                </div>
              </div>
            </div>

            {/* 2. 송달료 등 입금계좌 */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 block">⚖️ 2. 송달료 등 입금계좌</span>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={c.sameAsFeeAccount ?? true} 
                    onChange={e => {
                      const same = e.target.checked;
                      update({ 
                        sameAsFeeAccount: same,
                        courtCostAccount: same ? c.feeAccount : c.courtCostAccount 
                      });
                    }}
                    className="w-3.5 h-3.5 rounded accent-brand cursor-pointer"
                  />
                  <span>위와 동일</span>
                </label>
              </div>

              {c.sameAsFeeAccount ? (
                <div className="p-4 bg-slate-50 rounded-xl text-xs text-slate-600 border border-slate-100 space-y-1">
                  <p className="font-bold text-slate-700">수임료 입금계좌로 동일하게 입금받습니다.</p>
                  <p className="font-mono text-brand font-bold">{c.feeAccount?.bankName} {c.feeAccount?.accountNumber} ({c.feeAccount?.accountHolder})</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-bold text-slate-500 mb-1 block">은행</label>
                      <select
                        value={c.courtCostAccount?.bankName || ''}
                        onChange={e => update({ courtCostAccount: { ...(c.courtCostAccount || { bankName: '', accountNumber: '', accountHolder: '' }), bankName: e.target.value } })}
                        className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs font-bold"
                      >
                        <option value="">은행 선택</option>
                        {MAJOR_BANKS.map(bank => <option key={bank} value={bank}>{bank}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 mb-1 block">예금주</label>
                      <input 
                        value={c.courtCostAccount?.accountHolder || ''} 
                        onChange={e => update({ courtCostAccount: { ...(c.courtCostAccount || { bankName: '', accountNumber: '', accountHolder: '' }), accountHolder: e.target.value } })}
                        placeholder="예금주 성명" 
                        className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs font-bold" 
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1 block">계좌번호</label>
                    <input 
                      value={c.courtCostAccount?.accountNumber || ''} 
                      onChange={e => update({ courtCostAccount: { ...(c.courtCostAccount || { bankName: '', accountNumber: '', accountHolder: '' }), accountNumber: e.target.value } })}
                      placeholder="송달료 전용 계좌번호" 
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs font-mono font-bold" 
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

      </div>
    );
  };

  // ─── Step 3: 계약 문서 관리 ───
  const handleRestoreStandard7Docs = async () => {
    const confirmed = await dialog.confirm({
      title: '기본 문서 세트로 되돌리기',
      message: '현재 편집한 문서 목록을 기본 계약 문서 세트(위임계약서·동의서·위임장·분납약정서 등)로 되돌릴까요? (현재 입력된 의뢰인/변호사 정보가 자동 반영됩니다)',
      confirmText: '복원하기',
      variant: 'warning',
    });
    if (!confirmed) return;

    const std7Types: ContractDocType[] = [
      'main_contract', 'privacy_consent', 'third_party_consent', 
      'power_of_attorney', 'installment_agreement', 'procedure_consent', 'id_confirmation'
    ];

    const newDocs: ContractDocument[] = std7Types.map((type, i) => {
      const stdTpl = STANDARD_LEGAL_TEMPLATES.find(t => t.type === type) || STANDARD_LEGAL_TEMPLATES[0];
      return templateToContractDocument(stdTpl, {
        clientName: c.clientName,
        clientPhone: c.clientPhone,
        clientAddress: c.clientAddress,
        lawyerName: c.lawyerName,
        lawFirmName: c.lawFirmName,
        totalFee: c.totalFee,
        contractDate: c.contractDate,
      }, i);
    });

    update({ documents: newDocs });
    toast.success('기본 계약 문서 세트로 되돌렸어요.');
  };

  const handleDeleteDoc = async (doc: ContractDocument) => {
    const isRequiredDoc = ['main_contract', 'privacy_consent', 'third_party_consent', 'power_of_attorney'].includes(doc.type);
    const message = isRequiredDoc
      ? `"${doc.title}" 문서는 회생·파산 사건의 법정 필수 서식입니다. 삭제 시 전자계약 체결 및 법원 접수에 중대한 결함이 발생할 수 있습니다. 정말 삭제하시겠습니까?`
      : `"${doc.title}" 문서를 계약서에서 완전히 삭제하시겠습니까?`;

    const confirmed = await dialog.confirm({
      title: isRequiredDoc ? '⚠️ 필수 법률 문서 삭제 경고' : '계약 문서 삭제',
      message,
      confirmText: '삭제',
      variant: 'danger',
    });
    if (!confirmed) return;

    update({ documents: c.documents.filter(d => d.id !== doc.id) });
    toast.success(`"${doc.title}" 문서가 삭제되었습니다.`);
  };

  const renderDocuments = () => {
    const sortedDocs = [...c.documents].sort((a, b) => a.order - b.order);

    return (
      <div className="space-y-6">
        {/* 상단 툴바 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-slate-800 flex items-center gap-2">
              <FileText className="w-5 h-5 text-brand" />
              <span>계약 문서 관리 & 사무소 문서함</span>
              <span className="text-xs font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                총 {c.documents.length}종 (선택 {c.documents.filter(d => d.included).length}종)
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              각 문서별 본문 내용, 특약사항, 형광펜 강조 및 고객 직접 확약 타이핑 문구를 자유롭게 편집할 수 있습니다.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* 1. 문서함에서 서식 불러오기 */}
            <button
              type="button"
              onClick={() => setLibraryModalOpen(true)}
              className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3.5 py-2 rounded-xl transition-colors cursor-pointer border border-indigo-200 whitespace-nowrap shadow-2xs"
            >
              <FolderKanban className="w-4 h-4 text-indigo-600" />
              <span>📂 문서함에서 불러오기</span>
            </button>

            {/* 2. 새 빈 문서 작성 */}
            <button
              type="button"
              onClick={() => {
                const newDoc: ContractDocument = {
                  id: `doc-${Date.now()}`,
                  type: 'custom',
                  title: '새 문서',
                  content: `새 문서 제목\n\n위임인: ${c.clientName || '의뢰인'}\n수임인: ${c.lawFirmName} ${c.lawyerName}\n\n제 1 조 (목적)\n본 조항의 내용을 입력하세요.`,
                  signatureRequired: 'both',
                  order: c.documents.length,
                  included: true,
                };
                update({ documents: [...c.documents, newDoc] });
                setEditingDoc(newDoc);
              }}
              className="flex items-center gap-1.5 text-xs font-bold text-brand bg-brand/10 hover:bg-brand/20 px-3.5 py-2 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>새 문서 작성</span>
            </button>

            {/* 3. 기본 7대 표준문서 복원 */}
            <button
              type="button"
              onClick={handleRestoreStandard7Docs}
              className="flex items-center gap-1 px-3 py-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              title="기본 계약 문서 세트로 되돌립니다"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>표준양식 복원</span>
            </button>
          </div>
        </div>

        {/* 문서 목록 카드들 */}
        <div className="space-y-3">
          {sortedDocs.length === 0 ? (
            <div className="p-12 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300 space-y-3">
              <p className="text-sm font-bold text-slate-600">포함된 계약 문서가 없습니다.</p>
              <p className="text-xs text-slate-400">우측 상단의 [문서함에서 불러오기] 또는 [표준양식 복원] 버튼을 눌러 문서를 추가해 주세요.</p>
              <button
                type="button"
                onClick={handleRestoreStandard7Docs}
                className="px-4 py-2 bg-[#1E3A5F] text-white font-bold text-xs rounded-xl shadow-xs"
              >
                기본 문서 세트 추가
              </button>
            </div>
          ) : (
            sortedDocs.map((doc, i) => {
              const hasHighlight = doc.content?.includes('==');
              const hasConfirmation = Boolean(doc.requiredConfirmationText);
              const isExpanded = expandedDocPreviews[doc.id] ?? false;

              return (
                <div
                  key={doc.id}
                  className={`rounded-2xl border transition-all overflow-hidden ${
                    doc.included ? 'border-brand/30 bg-white shadow-xs' : 'border-slate-200 bg-slate-50/60 opacity-60'
                  }`}
                >
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    
                    {/* 체크박스 & 타이틀 영역 */}
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <GripVertical className="w-4 h-4 text-slate-300 shrink-0 hidden sm:block" />
                      
                      <input
                        type="checkbox"
                        checked={doc.included}
                        onChange={e => {
                          const docs = [...c.documents];
                          const idx = docs.findIndex(d => d.id === doc.id);
                          if (idx >= 0) docs[idx] = { ...docs[idx], included: e.target.checked };
                          update({ documents: docs });
                        }}
                        className="w-4 h-4 rounded accent-brand cursor-pointer shrink-0"
                      />

                      <span className="text-xl shrink-0">
                        {CONTRACT_DOC_TYPES[doc.type]?.emoji || '📎'}
                      </span>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {doc.title}
                          </span>

                          {/* 서명 주체 뱃지 */}
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-md shrink-0 ${
                            doc.signatureRequired === 'both' ? 'bg-indigo-50 text-indigo-700' :
                            doc.signatureRequired === 'client' ? 'bg-amber-50 text-amber-700' :
                            doc.signatureRequired === 'lawyer' ? 'bg-emerald-50 text-emerald-700' :
                            'bg-slate-100 text-slate-600'
                          }`}>
                            {doc.signatureRequired === 'both' ? '양측 서명' :
                             doc.signatureRequired === 'client' ? '의뢰인 서명' :
                             doc.signatureRequired === 'lawyer' ? '변호사 서명' : '서명 불필요'}
                          </span>

                          {/* 형광펜 배지 */}
                          {hasHighlight && (
                            <span className="text-xs font-bold text-amber-800 bg-yellow-100 px-1.5 py-0.5 rounded border border-yellow-300 flex items-center gap-1">
                              <Highlighter className="w-3 h-3 text-amber-600" />
                              <span>형광펜 강조 조항 있음</span>
                            </span>
                          )}

                          {/* 필수 확약 문구 배지 */}
                          {hasConfirmation && (
                            <span className="text-xs font-bold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3 text-amber-700" />
                              <span>직접확약: "{doc.requiredConfirmationText}"</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                          <span>{CONTRACT_DOC_TYPES[doc.type]?.description || '사무소 자체 약정 서식'}</span>
                          <span>•</span>
                          <span>약 {(doc.content || '').length.toLocaleString()}자</span>
                        </div>
                      </div>
                    </div>

                    {/* 액션 버튼들 */}
                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      {/* 미리보기 아코디언 토글 */}
                      <button
                        type="button"
                        onClick={() => setExpandedDocPreviews(prev => ({ ...prev, [doc.id]: !prev[doc.id] }))}
                        className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{isExpanded ? '닫기' : '미리보기'}</span>
                      </button>

                      {/* 본문 상세 편집 */}
                      <button
                        type="button"
                        onClick={() => setEditingDoc(doc)}
                        className="flex items-center gap-1 px-3 py-1.5 bg-[#1E3A5F] hover:bg-[#162d4a] text-white font-bold rounded-lg text-xs transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>내용 상세 편집</span>
                      </button>

                      {/* 삭제 버튼 */}
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc)}
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
                        title="문서 삭제"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                  </div>

                  {/* 인라인 미리보기 영역 (형광펜 마킹 렌더링) */}
                  {isExpanded && (
                    <div className="p-4 bg-slate-50 border-t border-slate-100 space-y-2">
                      <div className="p-4 bg-white border border-slate-200 rounded-xl max-h-56 overflow-y-auto">
                        <HighlightedDocumentViewer
                          content={doc.content}
                          requiredConfirmationText={doc.requiredConfirmationText}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                        <span>실제 의뢰인 스마트폰 및 계약서 전문에 이와 동일하게 렌더링됩니다.</span>
                        <button
                          type="button"
                          onClick={() => setEditingDoc(doc)}
                          className="text-brand font-bold underline cursor-pointer"
                        >
                          조항 문구 및 형광펜 수정하기
                        </button>
                      </div>
                    </div>
                  )}

                </div>
              );
            })
          )}
        </div>

        {/* 문서 상세 편집 모달 */}
        <ContractDocEditModal
          isOpen={!!editingDoc}
          doc={editingDoc}
          contractContext={{
            clientName: c.clientName,
            clientPhone: c.clientPhone,
            clientAddress: c.clientAddress,
            lawyerName: c.lawyerName,
            lawFirmName: c.lawFirmName,
            totalFee: c.totalFee,
            contractDate: c.contractDate,
          }}
          onClose={() => setEditingDoc(null)}
          onSave={(updatedDoc) => {
            const docs = [...c.documents];
            const idx = docs.findIndex(d => d.id === updatedDoc.id);
            if (idx >= 0) {
              docs[idx] = updatedDoc;
            } else {
              docs.push(updatedDoc);
            }
            update({ documents: docs });
          }}
        />

        {/* 사무소 문서함 (서식 보관함) 모달 */}
        <ContractDocLibraryModal
          isOpen={libraryModalOpen}
          onClose={() => setLibraryModalOpen(false)}
          contractContext={{
            clientName: c.clientName,
            clientPhone: c.clientPhone,
            clientAddress: c.clientAddress,
            lawyerName: c.lawyerName,
            lawFirmName: c.lawFirmName,
            totalFee: c.totalFee,
            contractDate: c.contractDate,
          }}
          lawyerName={c.lawyerName}
          lawFirmName={c.lawFirmName}
          onSelectTemplate={(tpl: LawyerContractTemplate) => {
            const newDoc = templateToContractDocument(tpl, {
              clientName: c.clientName,
              clientPhone: c.clientPhone,
              clientAddress: c.clientAddress,
              lawyerName: c.lawyerName,
              lawFirmName: c.lawFirmName,
              totalFee: c.totalFee,
              contractDate: c.contractDate,
            }, c.documents.length);

            update({ documents: [...c.documents, newDoc] });
          }}
        />
      </div>
    );
  };

  // ─── Step 4: 약관 동의 (전자서명법 4대 요건 & 상세 전문 확인) ───
  const renderTerms = () => {
    const allChecked = agreePrivacy && agreeThirdParty && agreeProcedure && agreeLegalEffect;

    const termsList: Array<{
      key: TermKey;
      checked: boolean;
      set: (val: boolean) => void;
      title: string;
      desc: string;
      badge: string;
    }> = [
      { 
        key: 'privacy', 
        checked: agreePrivacy, 
        set: setAgreePrivacy, 
        title: '개인정보 수집·이용 동의 (필수)', 
        desc: '성명, 연락처, 주민번호, 채무/소득/재산 정보 수집에 동의합니다.',
        badge: '개인정보보호법 제15조·제22조'
      },
      { 
        key: 'thirdParty', 
        checked: agreeThirdParty, 
        set: setAgreeThirdParty, 
        title: '제3자 정보제공 동의 (필수)', 
        desc: '법원, 채권 금융기관, 신용정보원 등에 정보 제공에 동의합니다.',
        badge: '개인정보보호법 제17조·제18조'
      },
      { 
        key: 'procedure', 
        checked: agreeProcedure, 
        set: setAgreeProcedure, 
        title: '사건 진행 절차 안내 확인 (필수)', 
        desc: '절차, 기간, 면책 불허가 사유 등을 충분히 이해하였습니다.',
        badge: '변호사법 광고규정 준수'
      },
      { 
        key: 'legalEffect', 
        checked: agreeLegalEffect, 
        set: setAgreeLegalEffect, 
        title: '전자서명법 제3조 법적 효력 합의 (필수)', 
        desc: '본 전자서명은 종이 계약서 자필 서명과 동일한 법적 효력을 가짐에 당사자 간 합의합니다.',
        badge: '전자서명법 제3조'
      },
    ];

    const toggleAll = (checked: boolean) => {
      setAgreePrivacy(checked);
      setAgreeThirdParty(checked);
      setAgreeProcedure(checked);
      setAgreeLegalEffect(checked);
    };

    const toggleAccordion = (key: string, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setExpandedTerms(prev => ({ ...prev, [key]: !prev[key] }));
    };

    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-base font-black text-slate-800">📜 약관·동의 안내</h3>
          <p className="text-xs text-slate-500 mt-1">
            필수 조항의 상세 내용을 확인하고 항목별로 동의해야 합니다. 동의 기록은 분쟁 시 계약 체결 경위를 확인하는 자료가 됩니다.
          </p>
        </div>

        {/* 전체 동의 바 */}
        <label className={`flex items-center justify-between p-4 rounded-2xl border-2 cursor-pointer transition-all ${
          allChecked ? 'border-brand bg-brand/5' : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100/70'
        }`}>
          <div className="flex items-center gap-3">
            <input 
              type="checkbox" 
              checked={allChecked} 
              onChange={e => toggleAll(e.target.checked)} 
              className="w-5 h-5 rounded accent-brand cursor-pointer shrink-0" 
            />
            <div>
              <span className="text-sm font-black text-slate-900 flex items-center gap-2">
                <span>모든 필수 약관 및 법적 효력 안내에 전체 동의합니다</span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                  필수 조항
                </span>
              </span>
              <p className="text-xs text-slate-500 mt-0.5">
                개인정보 수집이용, 제3자 제공, 사건 진행 절차, 전자서명법 효력 합의에 일괄 동의합니다.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-slate-400 hidden sm:inline-block">
            {allChecked ? '전체 동의 완료' : '1클릭 전체 동의'}
          </span>
        </label>

        {/* 개별 약관 목록 */}
        <div className="space-y-3">
          {termsList.map((item) => {
            const isExpanded = expandedTerms[item.key] ?? false;
            const termDef = LEGAL_TERMS_DATA[item.key];
            const content = termDef.getContent({
              firmName: c.lawFirmName,
              clientName: c.clientName,
              lawyerName: c.lawyerName,
            });

            return (
              <div 
                key={item.key} 
                className={`rounded-2xl border transition-all overflow-hidden ${
                  item.checked ? 'border-brand/30 bg-white shadow-xs' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  
                  {/* 체크박스 & 타이틀 영역 */}
                  <label className="flex items-start gap-3 cursor-pointer flex-1 select-none">
                    <input 
                      type="checkbox" 
                      checked={item.checked} 
                      onChange={() => item.set(!item.checked)} 
                      className="w-5 h-5 rounded accent-brand mt-0.5 cursor-pointer shrink-0" 
                    />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-800">{item.title}</span>
                        <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                          {item.badge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{item.desc}</p>
                    </div>
                  </label>

                  {/* 전문 보기 & 펼침 액션 버튼 */}
                  <div className="flex items-center gap-2 pl-8 sm:pl-0 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedTermKey(item.key)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>전문 팝업</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => toggleAccordion(item.key, e)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 font-bold rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {isExpanded ? (
                        <>
                          <span>접기</span>
                          <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          <span>상세보기</span>
                          <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* 인라인 아코디언 상세 전문 영역 */}
                {isExpanded && (
                  <div className="p-4 bg-slate-50 border-t border-slate-100 text-xs text-slate-700 leading-relaxed font-sans space-y-3">
                    <div className="p-3.5 bg-white border border-slate-200 rounded-xl max-h-56 overflow-y-auto whitespace-pre-wrap">
                      {content}
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-slate-400">
                        위 법률 조항을 확인하고 숙지하신 후 동의해 주십시오.
                      </span>
                      {!item.checked && (
                        <button
                          type="button"
                          onClick={() => {
                            item.set(true);
                            toast.success(`${item.title}에 동의하였습니다.`);
                          }}
                          className="px-3.5 py-1.5 bg-[#1E3A5F] hover:bg-[#162d4a] text-white font-bold rounded-lg text-xs cursor-pointer shadow-xs transition-colors"
                        >
                          확인 및 동의하기
                        </button>
                      )}
                    </div>
                  </div>
                )}

              </div>
            );
          })}
        </div>

        {/* 미동의 경고 */}
        {!allChecked && (
          <div className="flex items-center gap-2 p-3.5 bg-amber-50 text-amber-800 rounded-xl text-xs font-bold border border-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>모든 필수 항목(4개)에 동의해야 서명 및 발송 단계로 진행할 수 있습니다.</span>
          </div>
        )}

        {/* 정식 법률 조항 전문 모달 팝업 */}
        <LegalContractTermsModal
          isOpen={!!selectedTermKey}
          termKey={selectedTermKey}
          onClose={() => setSelectedTermKey(null)}
          onAgree={(key) => {
            if (key === 'privacy') setAgreePrivacy(true);
            if (key === 'thirdParty') setAgreeThirdParty(true);
            if (key === 'procedure') setAgreeProcedure(true);
            if (key === 'legalEffect') setAgreeLegalEffect(true);
            toast.success('약관 내용을 확인하고 동의를 완료했습니다.');
          }}
          firmName={c.lawFirmName}
          clientName={c.clientName}
          lawyerName={c.lawyerName}
        />
      </div>
    );
  };

  // ─── Step 5: 전자 서명 및 고객 발송 (변호사 서명 & 고객 모바일 발송) ───
  const renderSignature = () => {
    const lawyerSigned = c.documents.some(d => d.included && d.lawyerSignature);
    const clientSignedDoc = c.documents.find(d => d.included && d.clientSignature);
    const clientSigned = Boolean(clientSignedDoc);

    // 서버에 저장된 서명 토큰으로만 링크 생성 (ID 기반 토큰은 추측 가능하고 서명 페이지 검증도 실패)
    const signToken = c.remoteSignToken || '';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mykimlawyer.kr';
    const signUrl = signToken ? `${origin}?view=sign&token=${signToken}&cid=${c.id}` : '';

    const handleRefreshStatus = async () => {
      setRefreshingSign(true);
      try {
        const fresh = await getContract(c.id);
        if (fresh) {
          setC(fresh);
          const isDone = fresh.documents.some(d => d.included && d.clientSignature);
          if (isDone) {
            toast.success('고객 서명이 완료된 것을 확인했습니다!');
          } else {
            toast.info('아직 고객 서명이 대기 중입니다.');
          }
        }
      } catch {
        toast.error('상태 확인 중 오류가 발생했습니다.');
      } finally {
        setRefreshingSign(false);
      }
    };

    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-base font-black text-slate-800">✍️ 전자 서명 및 고객 발송</h3>
          <p className="text-xs text-slate-500 mt-1">
            수임인(담당 변호사) 서명을 날인하고, 위임인(의뢰인)에게는 스마트폰 서명 링크를 발송합니다.
          </p>
        </div>

        {/* 1. 변호사 (수임인) 서명 */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-brand" />
              <span>수임인 (담당 변호사) 날인·서명</span>
            </h4>
            {lawyerSigned && (
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> 변호사 서명 완료
              </span>
            )}
          </div>

          {lawyerSigned ? (
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <Check className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800">{c.lawyerName} 변호사 서명 완료</p>
                  <p className="text-xs text-slate-400">
                    {c.documents.find(d => d.lawyerSignature)?.lawyerSignedAt 
                      ? new Date(c.documents.find(d => d.lawyerSignature)!.lawyerSignedAt!).toLocaleString('ko-KR')
                      : '서명 완료'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const docs = c.documents.map(d => ({ ...d, lawyerSignature: undefined, lawyerSignedAt: undefined }));
                  update({ documents: docs });
                  toast.info('변호사 서명이 초기화되었습니다. 다시 서명해 주세요.');
                }}
                className="text-xs text-slate-500 hover:text-slate-800 font-bold px-3 py-1.5 rounded-lg border border-slate-200 bg-white cursor-pointer"
              >
                다시 서명
              </button>
            </div>
          ) : (
            <SignatureCanvas label={`${c.lawyerName} 변호사 서명`} onComplete={(sig) => {
              const docs = c.documents.map(d => d.included ? { ...d, lawyerSignature: sig, lawyerSignedAt: new Date().toISOString() } : d);
              update({ documents: docs });
              toast.success('변호사 서명이 완료되었습니다');
            }} />
          )}
        </div>

        {/* 2. 의뢰인 (위임인) 스마트폰 안전 서명 발송 카드 */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-brand" />
              <span>위임인 ({c.clientName || '대표자'}) 스마트폰 안전 서명</span>
            </h4>
            
            {clientSigned ? (
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 flex items-center gap-1 w-fit">
                <CheckCircle2 className="w-3.5 h-3.5" /> 의뢰인 서명 완료
              </span>
            ) : (
              <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200 flex items-center gap-1 w-fit">
                <Clock className="w-3.5 h-3.5" /> 고객 스마트폰 서명 대기
              </span>
            )}
          </div>

          {/* 법적 설명 및 안내 박스 */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-brand" />
              <span>본인 명의 스마트폰 직접 서명 원칙 (보안·법적 무결성)</span>
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              전자서명법 규정에 따라 의뢰인 서명은 본인 명의 스마트폰(통신사 PASS 또는 문자 실명인증)을 통해 직접 진행됩니다.
              방문 대면 상담 시에도 변호사 관리자 화면을 건네지 않고 의뢰인의 스마트폰으로 서명 링크를 전송해 주십시오.
            </p>
          </div>

          {/* 서명 완료 상태 vs 대기 상태 */}
          {clientSigned ? (
            <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>스마트폰 본인인증 및 자필 서명이 정상 제출되었습니다.</span>
                </div>
                <button
                  type="button"
                  onClick={handleRefreshStatus}
                  disabled={refreshingSign}
                  className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1 font-bold cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingSign ? 'animate-spin' : ''}`} />
                  <span>새로고침</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-white p-3 rounded-lg border border-emerald-100">
                <div>
                  <span className="text-slate-400 block text-xs">서명자 성명</span>
                  <span className="font-bold text-slate-800">{c.clientName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-xs">통신사 실명인증</span>
                  <span className="font-bold text-emerald-700">
                    {c.identityVerification?.carrier || 'PASS'} 인증 완료 ({c.identityVerification?.name || c.clientName})
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400 block text-xs">서명 제출 일시</span>
                  <span className="font-bold text-slate-700">
                    {clientSignedDoc?.clientSignedAt ? new Date(clientSignedDoc.clientSignedAt).toLocaleString('ko-KR') : '완료'}
                  </span>
                </div>
              </div>

              {clientSignedDoc?.clientSignature && (
                <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="text-xs text-slate-400 block mb-1">의뢰인 자필 서명 이미지</span>
                  <img src={clientSignedDoc.clientSignature} alt="의뢰인 자필 서명" className="h-14 object-contain" />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShareModalOpen(true)}
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-[#1E3A5F] hover:bg-[#162d4a] text-white font-bold rounded-xl text-xs cursor-pointer shadow-xs transition-colors min-h-[44px]"
                >
                  <Share2 className="w-4 h-4" />
                  <span>📱 고객 스마트폰으로 카톡/문자 서명 링크 발송</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!signUrl) {
                      toast.error('이 계약에는 발급된 원격 서명 링크가 없습니다.');
                      return;
                    }
                    navigator.clipboard.writeText(signUrl);
                    toast.success('서명 링크가 복사되었습니다.');
                  }}
                  className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer transition-colors whitespace-nowrap min-h-[44px]"
                >
                  링크 복사
                </button>

                <button
                  type="button"
                  onClick={handleRefreshStatus}
                  disabled={refreshingSign}
                  className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer transition-colors whitespace-nowrap min-h-[44px] flex items-center justify-center gap-1.5 disabled:opacity-50"
                  title="고객이 스마트폰에서 서명을 완료했는지 새로고침하여 확인합니다"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingSign ? 'animate-spin' : ''}`} />
                  <span>서명 확인</span>
                </button>
              </div>

              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0 text-amber-600" />
                <span>
                  의뢰인이 스마트폰에서 PASS 본인인증 후 서명을 제출하면, 위 [서명 확인] 버튼을 누르거나 화면을 새로고침하여 즉시 반영할 수 있습니다.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  // ─── Step 6: 미리보기 & 인장·출력 제어 (리걸플로 벤치마킹) ───
  const renderPreview = () => {
    const includedDocs = c.documents.filter(d => d.included);
    const credCount = c.courtCosts?.creditorCount || 0;
    const unitFee = c.courtCosts?.debtCertUnitFee || getDefaultDebtCertUnitFee();
    const delUnitFee = c.courtCosts?.deliveryUnitFee || DELIVERY_UNIT_FEE_KRW;
    const isBk = c.caseCategory === 'individual_bankruptcy' || (c.caseType || '').includes('파산');
    const costs = calculateCourtCosts(credCount, unitFee, delUnitFee, c.courtCosts?.stampFee, {
      caseType: isBk ? 'bankruptcy' : 'rehab',
      withProhibition: !isBk,
      electronic: true,
    });

    const deliveryFee = c.courtCosts?.deliveryFee ?? costs.deliveryFee;
    const stampFee = c.courtCosts?.stampFee ?? costs.stampFee;
    const debtCertFee = c.courtCosts?.debtCertFee ?? costs.debtCertFee;
    const miscFee = c.courtCosts?.miscFee ?? 0;
    const provisionalDeposit = c.courtCosts?.provisionalDeposit ?? 0;
    const totalCourt = deliveryFee + stampFee + debtCertFee + miscFee + provisionalDeposit;

    const baseFee = feeTotalWon(c.totalFee);
    const vatAmount = c.vatIncluded ? Math.round(baseFee * 0.1) : 0;
    const totalFeeWithVat = baseFee + vatAmount;
    const grandTotal = totalFeeWithVat + totalCourt;

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
      const el = e.currentTarget;
      if (el.scrollHeight - el.scrollTop - el.clientHeight <= 10) {
        setIsScrolledToEnd(true);
      }
    };

    const handlePrint = () => {
      window.print();
    };

    return (
      <div className="space-y-6">
        {/* 상단 컨트롤 바 (도장 숨기기 토글 & 인쇄 & PDF 제어) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <div>
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <span>📄 계약서 최종 미리보기 및 인쇄 제어</span>
              <span className="text-xs bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full font-bold">온·오프라인 하이브리드</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">내방 고객을 위해 도장을 숨겨 종이로 출력하거나, PDF 다운로드 및 스마트폰 서명을 발송할 수 있습니다.</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* 도장 숨기기 토글 (리걸플로 벤치마킹 그림 4-7) */}
            <button
              type="button"
              onClick={() => {
                const next = !hideStamps;
                setHideStamps(next);
                toast.info(next ? '인쇄용: 계약서 상의 도장/서명이 숨김 처리되었습니다.' : '계약서 상의 도장/서명이 다시 표시됩니다.');
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                hideStamps 
                  ? 'bg-amber-100 text-amber-900 border-amber-300 shadow-2xs' 
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
              title="오프라인 대면 상담 시 인쇄하여 직접 인주를 묻혀 도장을 찍고자 할 때 유용합니다"
            >
              {hideStamps ? <EyeOff className="w-3.5 h-3.5 text-amber-700" /> : <Eye className="w-3.5 h-3.5 text-slate-600" />}
              <span>{hideStamps ? '도장 숨김 모드 ON' : '도장 숨기기'}</span>
            </button>

            {/* 프린트 출력 버튼 (리걸플로 벤치마킹) */}
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold rounded-xl text-xs whitespace-nowrap cursor-pointer shadow-2xs transition-colors"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600" />
              <span>프린트 출력</span>
            </button>

            {/* 고객 원격 서명 발송 */}
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1E3A5F] hover:bg-[#162d4a] text-white font-bold rounded-xl text-xs whitespace-nowrap cursor-pointer shadow-xs transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>고객 모바일 발송</span>
            </button>
          </div>
        </div>

        {/* 계약서 본문 (스크롤 감지 컨테이너) */}
        <div 
          ref={previewScrollRef}
          onScroll={handleScroll}
          className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-sm max-w-3xl mx-auto space-y-6 text-sm text-slate-700 leading-relaxed max-h-[650px] overflow-y-auto print:max-h-none print:border-none print:shadow-none"
        >
          <div className="text-center border-b-2 border-slate-900 pb-4 space-y-1">
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              {c.caseType || (c.caseCategory === 'individual_bankruptcy' ? '개인파산 및 면책사건 위임계약서' : '개인회생사건 위임계약서')}
            </h2>
            <p className="text-xs text-slate-500 font-medium">대한변호사협회 표준 권고 양식 준용 (사건번호: {c.id})</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl text-xs border border-slate-200">
            <div className="space-y-1">
              <p><strong>위임인 (갑):</strong> {c.isBusiness && c.businessInfo ? `${c.businessInfo.companyName} (대표: ${c.clientName})` : c.clientName}</p>
              {c.clientResidentNumber && (
                <p className="text-slate-600">
                  <strong>주민등록번호:</strong> {c.clientResidentNumber.replace(/^(\d{6})-?(\d{1})\d{6}$/, '$1-$2******')}
                </p>
              )}
              <p className="text-slate-600"><strong>연락처:</strong> {c.clientPhone}</p>
              {c.clientEmail && (
                <p className="text-slate-600"><strong>이메일:</strong> {c.clientEmail}</p>
              )}
              <p className="text-slate-600">
                <strong>주소:</strong> {c.clientPostcode ? `[${c.clientPostcode}] ` : ''}{c.clientAddress || '주소 미입력'} {c.clientAddressDetail || ''}
              </p>
              {c.isBusiness && c.businessInfo && (
                <p className="text-slate-500"><strong>사업자등록번호:</strong> {c.businessInfo.businessNumber} (국세청 확인 완료)</p>
              )}
            </div>
            <div className="space-y-1">
              <p><strong>수임인 (을):</strong> {c.lawFirmName} (담당: {c.lawyerName} 변호사)</p>
              <p className="text-slate-600"><strong>수임료 입금계좌:</strong> {c.feeAccount?.bankName} {c.feeAccount?.accountNumber} ({c.feeAccount?.accountHolder})</p>
              {!c.sameAsFeeAccount && c.courtCostAccount && (
                <p className="text-slate-600"><strong>공과금 입금계좌:</strong> {c.courtCostAccount?.bankName} {c.courtCostAccount?.accountNumber} ({c.courtCostAccount?.accountHolder})</p>
              )}
              <p className="text-slate-500"><strong>계약 체결일자:</strong> {c.contractDate}</p>
            </div>
          </div>

          {/* 제 1 조 (수임료 및 법원실비 상세 명세) */}
          <div>
            <h4 className="font-bold text-slate-800 mb-2 text-sm flex items-center justify-between">
              <span>제 1 조 (수임료 및 법원·실비 비용)</span>
              <span className="text-xs font-normal text-slate-500">총 청구 합계: {grandTotal.toLocaleString()}원</span>
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="p-2 border-b text-left">항목 구분</th>
                    <th className="p-2 border-b text-left">세부 내역</th>
                    <th className="p-2 border-b text-right">금액</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="p-2 font-bold bg-slate-50">변호사 보수 (순 수임료)</td>
                    <td className="p-2">{c.vatIncluded ? '부가세(VAT 10%) 별도 약정' : '부가세 포함'}</td>
                    <td className="p-2 text-right font-bold">{baseFee.toLocaleString()}원</td>
                  </tr>
                  {c.vatIncluded && (
                    <tr>
                      <td className="p-2 bg-slate-50 text-slate-500 pl-4">└ 부가가치세 (10%)</td>
                      <td className="p-2 text-slate-500">세금계산서 또는 현금영수증 발행</td>
                      <td className="p-2 text-right text-slate-600">{vatAmount.toLocaleString()}원</td>
                    </tr>
                  )}
                  <tr>
                    <td className="p-2 font-bold bg-slate-50">송달료 (법원 실비)</td>
                    <td className="p-2">채권자 {credCount}곳 비례 산정</td>
                    <td className="p-2 text-right">{deliveryFee.toLocaleString()}원</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-bold bg-slate-50">인지대 (법원 실비)</td>
                    <td className="p-2">개인회생·파산 정부수입인지</td>
                    <td className="p-2 text-right">{stampFee.toLocaleString()}원</td>
                  </tr>
                  {debtCertFee > 0 && (
                    <tr>
                      <td className="p-2 font-bold bg-slate-50 text-indigo-900">부채증명서 발급 대행비</td>
                      <td className="p-2 text-indigo-800">채권 금융기관 발급 대행 ({c.courtCosts?.debtCertCount ?? credCount}곳)</td>
                      <td className="p-2 text-right font-bold text-indigo-900">{debtCertFee.toLocaleString()}원</td>
                    </tr>
                  )}
                  {provisionalDeposit > 0 && (
                    <tr>
                      <td className="p-2 font-bold bg-slate-50">변제예납금</td>
                      <td className="p-2">법원 지정 사전 보관금</td>
                      <td className="p-2 text-right">{provisionalDeposit.toLocaleString()}원</td>
                    </tr>
                  )}
                  {miscFee > 0 && (
                    <tr>
                      <td className="p-2 font-bold bg-slate-50">기타 공과금</td>
                      <td className="p-2">제증명 발급 및 우편 실비 등</td>
                      <td className="p-2 text-right">{miscFee.toLocaleString()}원</td>
                    </tr>
                  )}
                  <tr className="bg-slate-50 font-black">
                    <td className="p-2.5 text-slate-900" colSpan={2}>총 공급대가 (수임료 + 실비 전체 합계)</td>
                    <td className="p-2.5 text-right text-base text-[#1E3A5F]">{grandTotal.toLocaleString()}원</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-400 mt-1">※ 송달료, 인지대, 부채증명서 발급비 등 법원 실비는 사건 진행 중 채권자 수 증감 등에 따라 정산될 수 있습니다.</p>
          </div>

          {/* 제 2 조 (납부 스케줄 및 전용 입금 계좌 안내) */}
          {c.feeSchedule.length > 0 && (
            <div>
              <h4 className="font-bold text-slate-800 mb-2 text-sm">제 2 조 (수임료 납부 스케줄 및 입금 계좌)</h4>
              <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="p-2 text-left">구분</th>
                    <th className="p-2 text-left">항목 명칭 및 내역</th>
                    <th className="p-2 text-left">납부 약정일</th>
                    <th className="p-2 text-right">납부 약정액</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {c.feeSchedule.map((f, idx) => (
                    <tr key={f.id}>
                      <td className="p-2 font-bold whitespace-nowrap text-slate-700">
                        {f.itemType === 'court_cost' ? '송달료·실비' :
                         f.itemType === 'down_payment' ? '계약금' :
                         f.itemType === 'success_fee' ? '성공보수' :
                         `${f.round || idx + 1}차 분납`}
                      </td>
                      <td className="p-2">
                        <div className="font-bold text-slate-900">{f.itemTitle || f.memo}</div>
                        {f.memo && f.itemTitle && f.memo !== f.itemTitle && (
                          <div className="text-xs text-slate-400 mt-0.5">{f.memo}</div>
                        )}
                      </td>
                      <td className="p-2 font-mono whitespace-nowrap text-slate-600">{f.dueDate}</td>
                      <td className="p-2 text-right font-bold font-mono text-slate-900">{f.amount.toLocaleString()}원</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-2 p-3 bg-slate-50 rounded-xl text-xs text-slate-700 space-y-1.5 border border-slate-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span><strong>💳 수임료(보수) 입금:</strong> {c.feeAccount?.bankName} {c.feeAccount?.accountNumber} (예금주: {c.feeAccount?.accountHolder})</span>
                  <span className="text-xs text-slate-400">※ 입금 시 의뢰인 본인 성명 기재 요망</span>
                </div>
                {!c.sameAsFeeAccount && c.courtCostAccount && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-t border-slate-200 pt-1 text-slate-600">
                    <span><strong>⚖️ 송달료 등 공과금 전용계좌:</strong> {c.courtCostAccount?.bankName} {c.courtCostAccount?.accountNumber} (예금주: {c.courtCostAccount?.accountHolder})</span>
                    <span className="text-xs text-blue-600 font-bold">법원 비용 분리 정산</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 제 3 조 (성공보수 약정 - 설정된 경우 노출) */}
          {c.successFee?.enabled && (
            <div className="p-4 bg-amber-50/50 border border-amber-200 rounded-xl space-y-1.5 text-xs">
              <h4 className="font-bold text-amber-900 text-sm">제 3 조 (성공보수 특약)</h4>
              <p className="text-slate-800 leading-relaxed">
                1. 의뢰인(갑)은 본 사건에 관하여 <strong>[{c.successFee.dueDateCondition || '면책 또는 인가결정 확정 시'}]</strong> 수임인(을)에게 다음과 같은 성공보수를 지급하기로 약정한다.
              </p>
              <div className="bg-white p-3 rounded-lg border border-amber-200 font-bold text-amber-950 my-1">
                {c.successFee.type === 'fixed' && (
                  <span>약정 금액: 일금 {(c.successFee.amount || 500000).toLocaleString()}원정 (고정 성공보수)</span>
                )}
                {c.successFee.type === 'reduction_rate' && (
                  <span>약정 요율: {c.successFee.targetType === 'total_debt' ? '총 채무(원금+이자) 감면액' : '원금 감면액'}의 {c.successFee.ratePercent || 5}% 상당액</span>
                )}
                {c.successFee.type === 'custom' && (
                  <span>약정 조건: {c.successFee.description || '별도 합의 조건에 따름'}</span>
                )}
              </div>
              <p className="text-slate-500 text-xs">
                2. 본 성공보수는 법원의 최종 결정이 확정된 날로부터 14일 이내에 을의 지정 계좌로 입금하기로 한다.
              </p>
            </div>
          )}

          {/* 첨부 계약 문서 및 특약 전문 아코디언 */}
          <div>
            <h4 className="font-bold text-slate-800 mb-2 flex items-center justify-between text-sm">
              <span>첨부 계약 문서 및 특약 전문 ({includedDocs.length}종)</span>
              <span className="text-xs text-slate-400 font-normal">터치하여 형광펜 강조 및 본문 확인</span>
            </h4>
            {includedDocs.length === 0 ? (
              <p className="text-xs text-slate-400 italic">첨부된 서류가 없습니다.</p>
            ) : (
              <div className="space-y-2">
                {includedDocs.map(d => (
                  <details key={d.id} className="group border border-slate-200 rounded-xl overflow-hidden bg-white">
                    <summary className="p-3 bg-slate-50 flex items-center justify-between cursor-pointer font-bold text-xs text-slate-800 hover:bg-slate-100 transition-colors">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span>{CONTRACT_DOC_TYPES[d.type]?.emoji || '📎'}</span>
                        <span>{d.title}</span>
                        {d.content?.includes('==') && (
                          <span className="text-xs font-bold text-amber-800 bg-yellow-100 px-1.5 py-0.2 rounded border border-yellow-300">
                            형광펜 강조
                          </span>
                        )}
                        {d.requiredConfirmationText && (
                          <span className="text-xs font-bold text-amber-900 bg-amber-100 px-1.5 py-0.2 rounded border border-amber-300">
                            ✍️ 직접확약: "{d.requiredConfirmationText}"
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {d.clientSignature ? (
                          <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            의뢰인 서명완료
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">서명 대기</span>
                        )}
                        <ChevronDown className="w-4 h-4 text-slate-400 group-open:rotate-180 transition-transform" />
                      </div>
                    </summary>
                    <div className="p-4 bg-white border-t border-slate-100 text-xs">
                      <HighlightedDocumentViewer
                        content={d.content}
                        requiredConfirmationText={d.requiredConfirmationText}
                      />
                    </div>
                  </details>
                ))}
              </div>
            )}
          </div>

          {/* 서명란 (도장 숨기기 지원) */}
          <div className="flex justify-between items-end pt-6 border-t-2 border-slate-800">
            {/* 위임인 서명란 */}
            <div className="text-center w-48">
              <p className="text-xs font-bold mb-2">위임인 (갑): {c.clientName} (인)</p>
              {hideStamps ? (
                <div className="h-14 border border-dashed border-slate-300 rounded-lg flex items-center justify-center text-xs text-slate-400 bg-slate-50">
                  (인주 날인란)
                </div>
              ) : c.documents.find(d => d.clientSignature)?.clientSignature ? (
                <img src={c.documents.find(d => d.clientSignature)!.clientSignature} alt="의뢰인 서명" className="h-14 mx-auto object-contain" />
              ) : (
                <div className="h-14 border border-dashed border-slate-300 rounded-lg flex items-center justify-center text-xs text-slate-400">
                  서명 대기중
                </div>
              )}
            </div>

            {/* 수임인 서명란 */}
            <div className="text-center w-48">
              <p className="text-xs font-bold mb-2">수임인 (을): {c.lawyerName} (인)</p>
              {hideStamps ? (
                <div className="h-14 border border-dashed border-slate-300 rounded-lg flex items-center justify-center text-xs text-slate-400 bg-slate-50">
                  (인주 날인란)
                </div>
              ) : c.documents.find(d => d.lawyerSignature)?.lawyerSignature ? (
                <img src={c.documents.find(d => d.lawyerSignature)!.lawyerSignature} alt="변호사 서명" className="h-14 mx-auto object-contain" />
              ) : (
                <div className="h-14 border border-dashed border-slate-300 rounded-lg flex items-center justify-center text-xs text-slate-400">
                  서명 대기중
                </div>
              )}
            </div>
          </div>

          {/* ── 공식 감사추적 인증서 (마지막 장 임베딩) ── */}
          <AuditTrailCertificate 
            contract={c} 
            onOpenVerifyModal={() => setVerifyModalOpen(true)}
          />
        </div>
      </div>
    );
  };

  // ─── Tab ③: 약관 (약관 동의 + 계약 서식 관리 통합) ───
  const renderTermsTab = () => {
    return (
      <div className="space-y-8">
        {renderTerms()}
        <div className="border-t border-slate-200 pt-6">
          <h3 className="text-base font-black text-slate-800 flex items-center gap-2 mb-4">
            <FileText className="w-5 h-5 text-brand" />
            <span>계약 서식 관리</span>
          </h3>
          <p className="text-xs text-slate-500 mb-4">위임계약서에 포함할 부속서류를 선택하세요. 체크된 문서가 최종 계약서에 포함됩니다.</p>
          {renderDocuments()}
        </div>
      </div>
    );
  };

  // ─── Tab ⑤: 미리보기·발송 (기존 미리보기 + 발송 방식 선택) ───
  const renderFinalizeTab = () => {
    return (
      <div className="space-y-6">
        {/* 발송 방식 안내 */}
        <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200">
          <p className="text-xs font-bold text-blue-900 flex items-center gap-2">
            <Eye className="w-4 h-4" />
            <span>계약서 최종 확인 후 아래에서 발송 방식을 선택하세요</span>
          </p>
          <p className="text-xs text-blue-700 mt-1">
            전자서명(스마트폰 발송)이 기본입니다. 대면 방문이나 우편 체결의 경우 상단 헤더의 "서면 계약 등록" 버튼을 사용하세요.
          </p>
        </div>
        {renderPreview()}
      </div>
    );
  };

  const stepContent = [renderClientInfo, renderFeeSchedule, renderTermsTab, renderSignature, renderFinalizeTab];

  // 단계 건너뛰기 방지 검증 핸들러
  const handleStepClick = (targetIndex: number) => {
    if (targetIndex > step) {
      if (step === 0 && !c.clientName?.trim()) {
        toast.warning('위임인 성명을 먼저 입력해 주세요.');
        return;
      }
      if (targetIndex >= 2 && step <= 1) {
        const hasFees = (c.feeSchedule && c.feeSchedule.length > 0) || (c.totalFee && c.totalFee > 0);
        if (!hasFees) {
          toast.warning('수임료 및 분납 일정을 먼저 확인해 주세요.');
          return;
        }
      }
    }
    setStep(targetIndex);
  };

  const canProceed = step === 0 
    ? Boolean(c.clientName?.trim())
    : step === 1 
      ? Boolean((c.feeSchedule && c.feeSchedule.length > 0) || (c.totalFee && c.totalFee > 0))
      : step === 2
        ? (agreePrivacy && agreeThirdParty && agreeProcedure && agreeLegalEffect)
        : step === 3
          ? Boolean(c.documents.some(d => d.included && d.lawyerSignature))
          : true;

  return (
    <div className="space-y-5 animate-fadeIn">

      {/* 헤더 */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"><ArrowLeft className="w-5 h-5" /></button>
            <div>
              <h2 className="text-xl font-black text-slate-900 flex items-center gap-2.5">
                <ShieldCheck className="w-6 h-6 text-brand" />
                <span>전자 위임계약서 작성</span>
              </h2>
              <p className="text-sm text-slate-500 mt-1">{c.id} · {c.clientName || '신규 계약'} · {isBusiness ? '사업자 계약' : '개인 계약'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleSave} className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-xl cursor-pointer whitespace-nowrap transition-colors">💾 임시 저장</button>
            {step >= 3 && (
              <button
                type="button"
                onClick={async () => {
                  setDownloadingPdf(true);
                  try {
                    await generateCourtSubmissionPdf(c);
                  } finally {
                    setDownloadingPdf(false);
                  }
                }}
                disabled={downloadingPdf}
                className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer whitespace-nowrap transition-colors shadow-xs"
                title="감사추적보고서 및 블록체인 각인이 포함된 법원 제출용 PDF 발급"
              >
                <Download className="w-4 h-4 text-emerald-600" />
                <span>{downloadingPdf ? 'PDF 생성중...' : '📄 법원제출용 PDF'}</span>
              </button>
            )}
            {step === 4 && (
              <button 
                onClick={async () => {
                  const lawyerSig = c.documents.find(d => d.lawyerSignature)?.lawyerSignature;
                  const clientSig = c.documents.find(d => d.clientSignature)?.clientSignature;

                  if (!lawyerSig) {
                    toast.error('수임인(담당 변호사) 서명이 필요합니다. ④ 서명 탭에서 서명을 먼저 진행해 주세요.');
                    setStep(3);
                    return;
                  }
                  if (!clientSig) {
                    toast.error('위임인(고객) 스마트폰 서명이 완료되지 않았습니다. ④ 서명 탭에서 서명 링크를 먼저 발송해 주세요.');
                    setStep(3);
                    return;
                  }

                  setCompleting(true);
                  try {
                    const final = await finalizeContractWithIntegrity(c, clientSig, lawyerSig);
                    onSave(final);
                    toast.success('계약 체결을 완료하고 문서 해시(SHA-256)와 시점 토큰을 기록했습니다.');
                    onClose();
                  } catch (e: any) {
                    toast.error(e?.message || '체결 처리 중 오류가 발생했습니다.');
                  } finally {
                    setCompleting(false);
                  }
                }} 
                disabled={completing}
                className="flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold text-white bg-[#1E3A5F] hover:bg-[#162d4a] rounded-xl cursor-pointer whitespace-nowrap min-h-[44px] shadow-xs transition-colors disabled:opacity-50"
              >
                {completing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                <span>해시 봉인 및 체결 완료</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 스텝 탭 (단계 탭 검증 건너뛰기 방지 연결) */}
      <div className="flex gap-2 flex-wrap">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          return (
            <button key={s.key} onClick={() => handleStepClick(i)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.98] cursor-pointer border whitespace-nowrap ${
                step === i
                  ? 'bg-[#1E3A5F] text-white border-[#1E3A5F] shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}>
              <Icon className="w-4 h-4" />
              <span>{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* 컨텐츠 영역 */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-xs">
        {stepContent[step]()}
      </div>

      {/* 하단 네비게이션 */}
      <div className="flex items-center justify-between">
        <button onClick={() => step > 0 && setStep(step - 1)} disabled={step === 0}
          className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed shadow-xs transition-colors"><ArrowLeft className="w-4 h-4" /> 이전</button>
        <div className="flex items-center gap-2">
          {STEPS.map((_, i) => <span key={i} className={`w-2.5 h-2.5 rounded-full transition-colors ${i === step ? 'bg-[#1E3A5F]' : i < step ? 'bg-emerald-400' : 'bg-slate-200'}`} />)}
        </div>
        {step < 4 ? (
          <button 
            onClick={() => {
              if (step === 0 && !c.clientName?.trim()) {
                toast.warning('위임인 성명을 먼저 입력해 주세요.');
                return;
              }
              setStep(step + 1);
            }} 
            disabled={!canProceed}
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-[#1E3A5F] hover:bg-[#162d4a] rounded-xl cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed whitespace-nowrap shadow-xs transition-colors"
          >
            다음 <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setStep(4)}
            className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl cursor-pointer whitespace-nowrap shadow-xs transition-colors"
          >
            <Eye className="w-4 h-4" />
            <span>최종 전문 미리보기</span>
          </button>
        )}
      </div>

      {/* 고객 원격 서명 발송 모달 */}
      <ClientSignShareModal 
        contract={c} 
        isOpen={shareModalOpen} 
        onClose={() => setShareModalOpen(false)} 
      />

      {/* 블록체인 공공 원본 검증기 모달 */}
      <ContractPublicVerifierModal
        isOpen={verifyModalOpen}
        onClose={() => setVerifyModalOpen(false)}
        contract={c}
        revealFullName
      />
    </div>
  );
}
