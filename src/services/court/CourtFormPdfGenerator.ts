// ============================================================
// 전자소송 묶음에 넣는 서식 PDF — 화면 서식기와 같은 서식을 서버에서 글자 PDF로 (H-7)
//  * 서버에서 만들지 못하면 null — 부르는 쪽이 사유를 알린다
// ============================================================
import type { CourtFormDataContext } from './CourtFormHtmlBuilder';
import { renderTextPdf } from './courtPdfService';

export async function generateCourtOfficialFormPdf(slotCode: string, ctx: CourtFormDataContext): Promise<Uint8Array | null> {
  // 서식 컴포넌트와 react-dom/server 는 묶음을 만들 때만 불러온다
  const { SLOT_FORMS, renderCourtForms, wrapCourtFormHtml } = await import('../../components/lawyer/courtDocs/courtPdfHtml');
  const keys = SLOT_FORMS[slotCode];
  if (!keys) return null;
  const { buildCourtMaster } = await import('../documents/courtFilingDraft');
  const title = `법원 서식 ${slotCode}`;
  const html = wrapCourtFormHtml(await renderCourtForms(keys, buildCourtMaster(ctx)), title);
  const r = await renderTextPdf(html, { title });
  return r.ok ? r.bytes : null;
}