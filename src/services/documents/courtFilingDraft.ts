// ============================================================
// 작성기에서 손으로 입력한 값(초안)과, 화면·묶음 PDF·HWPX가 함께 쓰는 서식 데이터 만들기
//  * 주민등록번호는 초안에 넣지 않는다 (저장하지 않는 원칙)
//  * 초안의 빈 값은 저장 자료를 덮지 않는다
// ============================================================
import type { ConsultRequest, CrmClientExtension } from '../../types';
import type { RepaymentCreditor } from '../repayment/repaymentTypes';
import {
  buildCourtFilingMasterData, recalculateMasterData, switchEvidenceJurisdiction,
  detectCourtJurisdiction, type CourtFilingMasterData,
} from './courtFilingEngine';
import { filled } from './courtFilingSources';

export type CourtFilingDraft = Pick<CourtFilingMasterData, 'debtor' | 'lawyer' | 'court' | 'statement' | 'trusteeAccount'> & {
  repaymentSummary?: Partial<CourtFilingMasterData['repaymentSummary']>;
  courtJurisdiction?: CourtFilingMasterData['courtJurisdiction'];
};

const DRAFT_SUMMARY_KEYS = [
  'monthlyNetIncome', 'householdSize', 'medianIncomeAmount', 'medianIncomeRatio',
  'monthlyLivingCost', 'additionalLivingCost', 'repaymentMonths',
] as const;

export function extractCourtDraft(d: CourtFilingMasterData): CourtFilingDraft {
  const summary: Partial<CourtFilingMasterData['repaymentSummary']> = {};
  DRAFT_SUMMARY_KEYS.forEach(k => { (summary as Record<string, unknown>)[k] = d.repaymentSummary[k]; });
  return {
    debtor: { ...d.debtor, residentNumber: '' }, lawyer: d.lawyer, court: d.court, statement: d.statement,
    trusteeAccount: d.trusteeAccount, repaymentSummary: summary, courtJurisdiction: d.courtJurisdiction,
  };
}

export function applyCourtDraft(base: CourtFilingMasterData, draft?: Partial<CourtFilingDraft> | null): CourtFilingMasterData {
  if (!draft || typeof draft !== 'object') return base;
  const jurisdiction = draft.courtJurisdiction ?? base.courtJurisdiction;
  return recalculateMasterData({
    ...base,
    courtJurisdiction: jurisdiction,
    evidenceList: jurisdiction !== base.courtJurisdiction ? switchEvidenceJurisdiction(base.evidenceList, jurisdiction) : base.evidenceList,
    debtor: { ...base.debtor, ...filled({ ...(draft.debtor || {}), residentNumber: '' }) },
    lawyer: { ...base.lawyer, ...filled(draft.lawyer || {}) },
    court: { ...base.court, ...filled(draft.court || {}) },
    statement: { ...base.statement, ...filled(draft.statement || {}) },
    trusteeAccount: { ...base.trusteeAccount, ...filled(draft.trusteeAccount || {}) },
    repaymentSummary: { ...base.repaymentSummary, ...filled(draft.repaymentSummary || {}) },
  });
}

export interface CourtMasterInput {
  clientRequest: ConsultRequest;
  crmExt?: CrmClientExtension;
  lawyerName?: string;
  firmName?: string;
  /** 호출한 화면이 고른 채권자목록·법원 (없으면 저장 자료) */
  creditors?: RepaymentCreditor[];
  courtName?: string;
  /** 출력할 때 입력한 값. 저장하지 않는다 */
  residentNumber?: string;
}

export function buildCourtMaster(input: CourtMasterInput): CourtFilingMasterData {
  const { clientRequest, crmExt, lawyerName = '', firmName, creditors, courtName, residentNumber } = input;
  const saved = (crmExt?.courtCase as Record<string, any> | undefined)?.courtFilingDraft as CourtFilingDraft | undefined;
  let d = applyCourtDraft(buildCourtFilingMasterData(clientRequest, crmExt, lawyerName), saved);
  const list = creditors && creditors.length ? creditors : d.creditors;
  d = recalculateMasterData({
    ...d,
    creditors: list,
    court: courtName ? { ...d.court, courtName } : d.court,
    courtJurisdiction: courtName ? detectCourtJurisdiction(courtName) : d.courtJurisdiction,
    lawyer: { ...d.lawyer, firmName: d.lawyer.firmName || firmName || '' },
    debtor: { ...d.debtor, residentNumber: formatRrn(residentNumber) },
  });
  return d;
}

/** 13자리면 000000-0000000 모양으로. 그 밖의 값은 입력한 그대로 */
function formatRrn(value?: string): string {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length === 13 ? `${digits.slice(0, 6)}-${digits.slice(6)}` : String(value || '');
}
