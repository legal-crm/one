// ============================================================
// 묶음 PDF 가 서식에 넘기는 사건 자료 묶음 · HTML 이스케이프
//  * 서식 본문은 화면 서식기(components/lawyer/courtDocs/forms)를 함께 쓴다.
//    이전의 별도 HTML 서식은 채권자 누락·진술서 잘림·고정값(10일·부속서류 1,2,3)이 있어 지웠다
// ============================================================
import type { ConsultRequest, CrmClientExtension } from '../../types';
import type { RepaymentCreditor } from '../repayment/repaymentTypes';

export interface CourtFormDataContext {
  clientRequest: ConsultRequest;
  crmExt: CrmClientExtension;
  creditors: RepaymentCreditor[];
  lawyerName?: string;
  firmName?: string;
  courtName?: string;
  /** 출력할 때 입력한 주민등록번호. 저장하지 않는다 */
  residentNumber?: string;
}

// ── HTML 이스케이프 (사용자 입력을 글로 만든 HTML 에 넣을 때) ──
export function escapeHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
