// ============================================================
// 법원 서식 → 서버 글자 PDF(/api/pdf)용 HTML. 화면 서식기 · 전자소송 묶음 · 서식 미리보기가 같은 서식을 쓴다
//  * 이전: 화면은 그림 PDF(긴 쪽이 A4 한 장에 눌림), 묶음은 따로 만든 간이 서식(채권자 누락·진술서 잘림)
//  * 쪽 여백은 @page 로 준다 → 내용이 길면 다음 쪽으로 같은 여백을 두고 이어진다
// ============================================================
import type { CourtFilingMasterData } from '../../../services/documents/courtFilingEngine';
import { PetitionCoverPage } from './forms/PetitionCoverPage';
import { PetitionFormD5100 } from './forms/PetitionFormD5100';
import { WrittenStatementFormD5105 } from './forms/WrittenStatementFormD5105';
import { CreditorListFormD5106 } from './forms/CreditorListFormD5106';
import { AssetInventoryFormD5101 } from './forms/AssetInventoryFormD5101';
import { IncomeExpenseFormD5103 } from './forms/IncomeExpenseFormD5103';
import { RepaymentPlanFormD5110 } from './forms/RepaymentPlanFormD5110';
import { RepaymentScheduleTable } from './forms/RepaymentScheduleTable';
import { PowerOfAttorneyForm } from './forms/PowerOfAttorneyForm';
import { ProhibitionOrderFormD5114 } from './forms/ProhibitionOrderFormD5114';
import { StayOrderFormD5113 } from './forms/StayOrderFormD5113';
import { EvidenceListForm } from './forms/EvidenceListForm';
import { ServiceReportForm } from './forms/ServiceReportForm';

export type CourtFormKey = 'cover' | 'petition' | 'statement' | 'creditors' | 'assets' | 'income' | 'plan' | 'schedule'
  | 'poa' | 'prohibition' | 'stay' | 'evidence' | 'service';

const FORMS: Record<CourtFormKey, React.ComponentType<{ data: CourtFilingMasterData; isEditable?: boolean }>> = {
  cover: PetitionCoverPage, petition: PetitionFormD5100, statement: WrittenStatementFormD5105, creditors: CreditorListFormD5106,
  assets: AssetInventoryFormD5101, income: IncomeExpenseFormD5103, plan: RepaymentPlanFormD5110, schedule: RepaymentScheduleTable,
  poa: PowerOfAttorneyForm, prohibition: ProhibitionOrderFormD5114, stay: StayOrderFormD5113, evidence: EvidenceListForm,
  service: ServiceReportForm,
};

/** 전자소송 묶음의 칸(R00…) → 서식 */
export const SLOT_FORMS: Record<string, CourtFormKey[]> = {
  R00: ['cover', 'petition'],
  R03: ['creditors'],
  R05: ['assets'],
  R07: ['income'],
  R09: ['statement'],
  R10: ['plan', 'schedule'],
  R11: ['prohibition'],
  R12: ['poa'],
  R13: ['evidence'],
};

export async function renderCourtForms(keys: CourtFormKey[], data: CourtFilingMasterData): Promise<string> {
  const { renderToStaticMarkup } = await import('react-dom/server');
  return keys.map((key) => {
    const Form = FORMS[key];
    return renderToStaticMarkup(<Form data={data} isEditable={false} />);
  }).join('\n');
}

/** 앱 스타일을 글로 모은다. 글꼴 선언·@page·화면 인쇄용 규칙은 뺀다 (아래 PDF 규칙이 대신한다) */
export function collectAppCss(): string {
  if (typeof document === 'undefined') return '';
  return Array.from(document.styleSheets).map((sheet) => {
    try {
      return Array.from(sheet.cssRules).map(r => r.cssText)
        .filter(t => !t.startsWith('@font-face') && !t.startsWith('@page') && !t.startsWith('@media print'))
        .join('\n');
    } catch { return ''; }
  }).join('\n');
}

/** 법원 원본 양식 수준의 밀도로 줄인다 (화면 값 그대로면 한 쪽짜리 서식이 두 쪽이 된다). 표지는 그대로 */
export const courtCompactCss = (scope: string) => {
  const page = `${scope} .court-page:not(.court-cover)`;
  return `
${page}, ${page} * { line-height: 1.6 !important; }
${page} { font-size: 14px !important; }
${page} .text-\\[16px\\] { font-size: 14px !important; }
${page} .text-\\[15px\\] { font-size: 13.5px !important; }
${page} .text-\\[14px\\] { font-size: 12.5px !important; }
${page} .text-\\[18px\\] { font-size: 15.5px !important; }
${page} .text-\\[24px\\] { font-size: 21px !important; }
${page} .mt-16 { margin-top: 24px !important; }
${page} .mt-12 { margin-top: 18px !important; }
${page} .mt-8 { margin-top: 14px !important; }
${page} .mb-12 { margin-bottom: 20px !important; }
${page} .mb-8 { margin-bottom: 14px !important; }
${page} .mb-6 { margin-bottom: 10px !important; }
${page} td.p-2, ${page} th.p-2 { padding: 4px 6px !important; }
/* 줄이 많은 목록 표는 더 촘촘하게 (한 쪽에 담기) */
${page}.court-dense td, ${page}.court-dense th { padding: 2px 6px !important; line-height: 1.45 !important; }
/* 채권자별 상세처럼 이어 붙이는 칸: 한 칸이 두 쪽에 걸치지 않게만 하고 쪽을 강제로 나누지 않는다 */
${scope} .court-page.court-flow { break-after: auto !important; page-break-after: auto !important; break-inside: avoid; margin-bottom: 12px !important; }
${scope} .court-flow + :not(.court-flow) { break-before: page; page-break-before: always; }
`;
};

const COURT_PDF_CSS = `
@page { size: A4 portrait; margin: 22mm 0 18mm 0; }
@page court-cover { margin: 0; }
html, body { margin: 0; padding: 0; background: #fff !important; color: #000; }
.court-pdf, .court-pdf * { font-family: 'NanumMyeongjo', 'Batang', serif !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.court-pdf .court-page {
  width: 210mm !important; min-width: 0 !important; max-width: 210mm !important;
  min-height: 0 !important; height: auto !important; overflow: visible !important;
  margin: 0 auto !important; padding-top: 0 !important; padding-bottom: 0 !important;
  box-shadow: none !important; border: none !important; break-after: page; page-break-after: always;
}
.court-pdf .court-page.court-cover { page: court-cover; height: 296mm !important; padding: 26mm 22mm 22mm !important; display: flex !important; }
.court-pdf table { break-inside: auto; }
.court-pdf tr { break-inside: avoid; }
.court-pdf h1, .court-pdf h2, .court-pdf h3 { break-after: avoid; }
.court-pdf .cf-field { outline: none !important; background: transparent !important; }
.court-pdf .cf-field:empty { display: inline !important; min-width: 0 !important; }
${courtCompactCss('.court-pdf')}`;

export function wrapCourtFormHtml(bodyHtml: string, title: string, appCss: string = collectAppCss()): string {
  const safeTitle = title.replace(/[<>&"]/g, '');
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8" /><title>${safeTitle}</title>
<style>${appCss}</style>
<style>${COURT_PDF_CSS}</style>
</head><body><div class="court-pdf">${bodyHtml}</div></body></html>`;
}
