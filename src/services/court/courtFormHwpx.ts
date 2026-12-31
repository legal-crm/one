// ============================================================
// 법원 양식 HWPX 데이터 채움 (H-1 1묶음: D5100·D5106·D5101·D5103·D5105·D5110·D5113·D5114·위임장)
//  * 양식(public/court-forms/hwpx)의 원래 글·표 칸 위치를 기준으로 사건 데이터를 넣는다 (hwpxBuilder)
//  * 채울 위치를 찾지 못하면 CourtDocGuard가 내려받기를 막는다 → 대법원이 양식을 바꾸면 바로 드러난다
//  * 주민등록번호는 사건 데이터에 없다(L8). 출력할 때 받은 값만 넣는다
//  * 값을 모르는 칸은 비워 둔다(지어낸 값 없음). 한글에서 열어 나머지 칸을 확인·보완한다
// ============================================================
import { fullCaseNo } from './caseNo';
import type { CourtFilingMasterData } from '../documents/courtFilingEngine';
import { creditorAnnexNumbers } from '../documents/courtFilingEngine';
import { basisWithDate, dotDate, headerBaseDate } from '../debt/debtLedgerRules';
import type { HwpxEdit } from './hwpxBuilder';
import { buildHwpx, fetchTemplate } from './hwpxBuilder';
import { guard, runGuard, RRN_RE, type GuardIssue } from './courtDocGuard';
import { POA_SCOPE_LINES } from './powerOfAttorneyScope';
import { d5101, d5103, d5105 } from './courtFormHwpxAttachments';
import { bankruptcyDischargeOnly, bankruptcyPetition, d5108, d5109, d5116, d5122, discharge, exemptAssetRows, svc } from './courtFormHwpxMore';
import { certRequest, d5120, d5121, payCertRequest, recordRequest, smsBankruptcy, smsRehab } from './courtFormHwpxPractice';

export type FilledFormCode = 'D5100' | 'D5106' | 'D5101' | 'D5103' | 'D5105' | 'D5110' | 'D5111' | 'D5113' | 'D5114' | 'POA'
  | 'SVC' | 'D5108' | 'D5109' | 'D5116' | 'D5122' | 'DISCH' | 'BKP' | 'BKD'
  | 'SMSR' | 'SMSB' | 'CERT' | 'PAYCERT' | 'D5120' | 'D5121' | 'RECORD';

/** 묶음: rehab = 회생 신청 핵심(기본 선택) · rehab_extra = 회생 부속·면책(필요할 때 고름) · bankruptcy = 파산·면책 */
export type FilledFormGroup = 'rehab' | 'rehab_extra' | 'bankruptcy';

export const FILLED_FORMS: Record<FilledFormCode, { title: string; path: string; order: number; group: FilledFormGroup }> = {
  D5100: { title: '개인회생절차 개시신청서', path: '/court-forms/hwpx/개인회생절차 개시신청서(2021.4.20.시행)(D5100).hwpx', order: 1, group: 'rehab' },
  D5106: { title: '개인회생채권자목록', path: '/court-forms/hwpx/개인회생채권자목록(D5106).hwpx', order: 2, group: 'rehab' },
  D5101: { title: '재산목록', path: '/court-forms/hwpx/재산목록(D5101).hwpx', order: 3, group: 'rehab' },
  D5103: { title: '수입 및 지출에 관한 목록', path: '/court-forms/hwpx/수입 및 지출에 관한 목록(D5103).hwpx', order: 4, group: 'rehab' },
  D5105: { title: '진술서', path: '/court-forms/hwpx/진술서(D5105).hwpx', order: 5, group: 'rehab' },
  D5110: { title: '변제계획안(가용소득만으로 변제)', path: '/court-forms/hwpx/변제계획안(가용소득만으로 변제하는 경우)(D5110) (1).hwpx', order: 6, group: 'rehab' },
  D5111: { title: '변제계획안(가용소득과 재산처분으로 변제)', path: '/court-forms/hwpx/변제계획안(가용소득과 재산처분으로 변제에 제공하는 경우)(D5111) (1).hwpx', order: 7, group: 'rehab_extra' },
  D5114: { title: '금지명령 신청서', path: '/court-forms/hwpx/금지명령 신청서(D5114).hwpx', order: 8, group: 'rehab' },
  D5113: { title: '중지명령 신청서', path: '/court-forms/hwpx/중지명령 신청서(D5113).hwpx', order: 9, group: 'rehab' },
  POA: { title: '위임장', path: '/court-forms/hwpx/위임장.hwpx', order: 10, group: 'rehab' },
  SVC: { title: '송달장소 및 송달영수인 신고서', path: '/court-forms/hwpx/송달장소_및_송달영수인_신고서.hwpx', order: 11, group: 'rehab_extra' },
  D5108: { title: '개인회생재단에 속하지 않는 재산목록 제출서', path: '/court-forms/hwpx/개인회생재단에 속하지 않는 재산목록 제출서(D5108).hwpx', order: 12, group: 'rehab_extra' },
  D5109: { title: '면제재산 결정신청서', path: '/court-forms/hwpx/면제재산 결정신청서(D5109).hwpx', order: 13, group: 'rehab_extra' },
  D5116: { title: '소득진술서(영업소득자용)', path: '/court-forms/hwpx/소득진술서(영업소득자용)(D5116).hwpx', order: 14, group: 'rehab_extra' },
  D5122: { title: '변제계획 변경안 제출서', path: '/court-forms/hwpx/변제계획 변경안 제출서(D5122).hwpx', order: 21, group: 'rehab_extra' },
  DISCH: { title: '개인회생 면책신청서', path: '/court-forms/hwpx/개인회생 면책신청서.hwpx', order: 20, group: 'rehab_extra' },
  BKP: { title: '파산 및 면책 신청서', path: '/court-forms/hwpx/1.파산및면책신청서.hwpx', order: 1, group: 'bankruptcy' },
  BKD: { title: '면책신청서(파산 뒤 따로 신청)', path: '/court-forms/hwpx/10.면책신청서.hwpx', order: 2, group: 'bankruptcy' },
  // 4묶음: 접수 뒤 실무 서식 (courtFormHwpxPractice.ts)
  SMSR: { title: '휴대전화 문자 알림 신청서(개인회생)', path: '/court-forms/hwpx/(개회)휴대전화를 통한 알림서비스(문자메시지) 신청서.hwpx', order: 30, group: 'rehab_extra' },
  D5120: { title: '채권자목록 수정허가 신청서', path: '/court-forms/hwpx/채권자목록 수정허가신청서(D5120).hwpx', order: 31, group: 'rehab_extra' },
  D5121: { title: '변제계획 수정안 제출서', path: '/court-forms/hwpx/변제계획 수정안제출서(D5121) (1).hwpx', order: 32, group: 'rehab_extra' },
  CERT: { title: '개인회생사건 관련 제증명 신청서(서울회생법원)', path: '/court-forms/hwpx/(서울회생법원)개인회생사건관련 제증명 신청서.hwpx', order: 33, group: 'rehab_extra' },
  PAYCERT: { title: '변제수행 납입증명 신청서', path: '/court-forms/hwpx/변제수행납입증명신청서.hwpx', order: 34, group: 'rehab_extra' },
  RECORD: { title: '재판기록 열람·복사 등 신청서', path: '/court-forms/hwpx/[별지 2]회생, 파산 재판기록 열람복사 등 신청서 (2026).hwpx', order: 35, group: 'rehab_extra' },
  SMSB: { title: '휴대전화 문자 알림 신청서(개인파산)', path: '/court-forms/hwpx/(개파)휴대전화를 통한 알림서비스(문자메시지) 신청서.hwpx', order: 30, group: 'bankruptcy' },
};

const won = (n?: number) => (Number.isFinite(n) ? `${Math.round(n as number).toLocaleString('ko-KR')}` : '');
const wonU = (n?: number) => (Number.isFinite(n) ? `${won(n)}원` : '');
const rrnFmt = (rrn: string) => { const d = rrn.replace(/\D/g, ''); return d.length === 13 ? `${d.slice(0, 6)}-${d.slice(6)}` : ''; };
const ymdDots = (s?: string) => {
  if (!s) return '';
  const m = s.match(/^(\d{4})[-.]\s*(\d{1,2})[-.]\s*(\d{1,2})/);
  return m ? `${m[1]}. ${Number(m[2])}. ${Number(m[3])}.` : s;
};
const caseNo = (d: CourtFilingMasterData) => fullCaseNo(d.court);
/** '20    개회        개인회생' 같은 사건 줄: 번호가 없으면 원래 빈칸을 둔다 */
const caseLine = (d: CourtFilingMasterData, orig: string, prefix: string) => {
  const n = caseNo(d);
  return n ? `${prefix}${n}  개인회생` : orig;
};
const court = (d: CourtFilingMasterData) => (d.court.courtName || '').trim();
const today = () => ymdDots(new Date().toISOString().slice(0, 10));
const principal = (c: any): number => c.principal ?? c.currentPrincipal ?? 0;
const interest = (c: any): number => c.interest ?? c.currentInterest ?? 0;

/**
 * 채권자별 변제예정액 표 (D5110 표 7 · D5111 별표(1) 표 10):
 * 빈 행 blankRows줄 중 앞쪽은 칸으로 채우고, 넘치면 마지막 빈 행을 늘린다. 그 아래 소계·총계 행.
 * 월 변제예정액 = 저장된 변제계획의 채권자별 값, 없으면 원금 비율로 월 실제 가용소득을 나눈 값(올림)
 */
function creditorPlanTableEdits(d: CourtFilingMasterData, { table, firstRow, blankRows }: { table: number; firstRow: number; blankRows: number }): HwpxEdit[] {
  const r = d.repaymentSummary;
  const list = d.creditors || [];
  const totalP = list.reduce((s, c) => s + principal(c), 0);
  const months = r.repaymentMonths || 0;
  const monthly = r.monthlyDisposableIncome || 0;
  const n = list.length;
  const monthlyOf = (c: any) => c.monthlyRepayment ?? Math.ceil(monthly * (totalP > 0 ? principal(c) / totalP : 0));
  const isUnd = (c: any) => !!c.isUndetermined || !!c.isSecured;
  const rowVals = list.map((c: any) => {
    const p = principal(c);
    const m = monthlyOf(c);
    const und = isUnd(c);
    return [String(c.displayNumber || c.creditorNumber || ''), c.name || '',
      und ? '' : won(p), und ? won(p) : '',
      und ? '' : won(m), und ? won(m) : '',
      und ? '' : won(m * months), und ? won(m * months) : ''];
  });
  const edits: HwpxEdit[] = [];
  rowVals.slice(0, blankRows - 1).forEach((vals, i) => vals.forEach((v, col) => edits.push({ kind: 'cell', table, row: firstRow + i, col, text: v, label: `변제예정액 ${i + 1}` })));
  if (n > blankRows - 1) edits.push({ kind: 'rows', table, templateRow: firstRow + blankRows - 1, rows: rowVals.slice(blankRows - 1), label: '변제예정액 행 늘리기' });
  const sumRow = firstRow + blankRows + Math.max(0, n - blankRows);
  const det = list.filter((c: any) => !isUnd(c));
  const und = list.filter(isUnd);
  const sumOf = (arr: any[], f: (c: any) => number) => arr.reduce((s, c) => s + f(c), 0);
  edits.push(
    { kind: 'cell', table, row: sumRow, col: 2, text: won(sumOf(det, principal)), label: '합계 확정 원금' },
    { kind: 'cell', table, row: sumRow, col: 3, text: won(sumOf(und, principal)), label: '합계 미확정 원금' },
    { kind: 'cell', table, row: sumRow, col: 4, text: won(sumOf(det, monthlyOf)), label: '합계 확정 월' },
    { kind: 'cell', table, row: sumRow, col: 5, text: won(sumOf(und, monthlyOf)), label: '합계 미확정 월' },
    { kind: 'cell', table, row: sumRow, col: 6, text: won(sumOf(det, c => monthlyOf(c) * months)), label: '합계 확정 총' },
    { kind: 'cell', table, row: sumRow, col: 7, text: won(sumOf(und, c => monthlyOf(c) * months)), label: '합계 미확정 총' },
    { kind: 'cell', table, row: sumRow + 1, col: 2, text: `(G) ${won(totalP)}`, label: '총계 (G)' },
    { kind: 'cell', table, row: sumRow + 1, col: 4, text: `(H) ${won(sumOf(list, monthlyOf))}`, label: '총계 (H)' },
    { kind: 'cell', table, row: sumRow + 1, col: 6, text: `(I) ${won(sumOf(list, c => monthlyOf(c) * months))}`, label: '총계 (I)' },
  );
  return edits;
}

// ── D5100 개시신청서 ──
function d5100(d: CourtFilingMasterData, rrn: string): HwpxEdit[] {
  const r = d.repaymentSummary;
  const salary = d.debtor.employmentType !== '영업소득자';
  const day = d.court.firstRepaymentDate?.match(/(\d{1,2})\.?\s*$/)?.[1];
  // 주소 칸에는 '우편번호:' 글이 있다. 지우지 않고 그 앞에 주소를 적는다
  const withZip = (row: number, address: string, table = 0, label = ''): HwpxEdit[] =>
    address ? [{ kind: 'cell', table, row, col: 2, text: `${address}      우편번호:`, label }] : [];
  const months = r.repaymentMonths || 0;
  const bank = (d.debtor.refundBank || '').replace(/은행$/, '');
  const blank = (anchor: string, offset: number, text: string, label: string): HwpxEdit[] =>
    text ? [{ kind: 'blank', anchor, offset, text, label }] : [];
  return [
    { kind: 'cell', table: 0, row: 0, col: 2, text: d.debtor.name, label: '신청인 성명' },
    { kind: 'cell', table: 0, row: 0, col: 4, text: rrnFmt(rrn), label: '신청인 주민등록번호' },
    ...withZip(1, d.debtor.residentAddress, 0, '주민등록상 주소'),
    ...withZip(2, d.debtor.currentAddress, 0, '현주소'),
    ...(d.debtor.serviceAddress
      ? [{ kind: 'cell' as const, table: 0, row: 3, col: 2, text: `${d.debtor.serviceAddress}  (송달영수인: ${d.debtor.serviceRecipient || '        '})  우편번호:`, label: '송달장소' }]
      : []),
    // 밑줄 빈칸에 직접 넣는다 (이전: 글 뒤에 붙여 값이 밑줄 밖에 찍혔다)
    ...blank('개월간 월 ', -1, months ? String(months) : '', '변제기간'),
    ...blank('개월간 월 ', 1, months ? won(r.monthlyDisposableIncome) : '', '월 변제액'),
    ...blank('을 제1회로 하여, 이후 매월 ', 1, day ? `${Number(day)}일` : '', '매월 변제일'),
    ...blank('은행 ', -1, bank, '적립금 반환 은행'),
    ...blank('은행 ', 1, d.debtor.refundAccount || '', '적립금 반환 계좌'),
    ...blank('휴대전화번호', 1, d.debtor.phone ? `: ${d.debtor.phone}` : '', '문자알림 휴대전화'),
    { kind: 'cell', table: 0, row: 4, col: 2, text: d.debtor.homePhone || '', label: '집·직장 전화' },
    { kind: 'cell', table: 0, row: 4, col: 4, text: d.debtor.phone || '', label: '휴대전화' },
    { kind: 'cell', table: 1, row: 0, col: 2, text: [d.lawyer.firmName, d.lawyer.lawyerName ? `변호사 ${d.lawyer.lawyerName}` : ''].filter(Boolean).join(' '), label: '대리인 성명' },
    ...withZip(1, d.lawyer.address || '', 1, '대리인 사무실 주소'),
    { kind: 'cell', table: 1, row: 2, col: 2, text: d.lawyer.phone || '', label: '대리인 전화' },
    { kind: 'cell', table: 1, row: 3, col: 2, text: d.lawyer.email || '', label: '대리인 이메일' },
    { kind: 'cell', table: 1, row: 3, col: 4, text: d.lawyer.fax || '', label: '대리인 팩스' },
    { kind: 'text', label: '급여소득자 표시', find: '   □ 신청인은 정기적이고 확실한 수입을 얻을 것으로 예상되고, 또한 채무자 회생 및 파산에관한 법률 제595조에 해당하는 개시신청 기각사유는 없습니다(',
      replace: `   ${salary ? '■' : '□'} 신청인은 정기적이고 확실한 수입을 얻을 것으로 예상되고, 또한 채무자 회생 및 파산에관한 법률 제595조에 해당하는 개시신청 기각사유는 없습니다(` },
    { kind: 'text', label: '영업소득자 표시', find: '   □ 신청인은 부동산임대소득․사업소득․농업소득․임업소득 그 밖에 이와 유사한 수입을 장래에 계속적으로 또는 반복하여 얻을 것으로 예상되고, 또한 채무자 회생 및 파산에 관한 법률 제595조에 해당하는 개시신청 기각사유는 없습니다(',
      replace: `   ${salary ? '□' : '■'} 신청인은 부동산임대소득․사업소득․농업소득․임업소득 그 밖에 이와 유사한 수입을 장래에 계속적으로 또는 반복하여 얻을 것으로 예상되고, 또한 채무자 회생 및 파산에 관한 법률 제595조에 해당하는 개시신청 기각사유는 없습니다(` },
    { kind: 'text', label: '제1회 납입일', find: '    .   .  .', replace: d.court.firstRepaymentDate ? ymdDots(d.court.firstRepaymentDate) : '    .   .  .' },
    { kind: 'text', label: '문자알림 서명', find: '신청인  채무자                       (서명 또는 날인)', replace: `신청인  채무자   ${d.debtor.name}   (서명 또는 날인)` },
    { kind: 'text', label: '신청일', find: '20   .    .    .', replace: ymdDots(d.court.applicationDate) || '20   .    .    .' },
    { kind: 'text', label: '신청인 서명', find: '신청인              (서명 또는 날인)', replace: `신청인   ${d.debtor.name}   (서명 또는 날인)` },
    { kind: 'text', label: '관할 법원', find: '법원 귀중', replace: court(d) ? `${court(d)} 귀중` : '법원 귀중', occurrence: 0 },
  ];
}

// ── D5106 채권자목록: 앞 표 4명 + 다음 표 6명, 넘치면 다음 표를 복제 ──
function d5106(d: CourtFilingMasterData): HwpxEdit[] {
  const list = d.creditors || [];
  const secured = list.filter(c => c.isSecured);
  const sumP = list.reduce((s, c) => s + principal(c), 0);
  const sumI = list.reduce((s, c) => s + interest(c), 0);
  const securedSum = secured.reduce((s, c) => s + principal(c) + interest(c), 0);
  const base = headerBaseDate(list);
  const edits: HwpxEdit[] = [
    { kind: 'text', label: '산정기준일', find: '.   .  .', replace: base ? dotDate(base) : (ymdDots(d.court.applicationDate) || '.   .  .') },
    { kind: 'text', label: '목록 작성일', find: '   .   .   .', replace: ymdDots(d.court.applicationDate) || today() },
    // 날짜를 넣으면 줄이 넘어가 첫 채권자 표가 다음 쪽으로 밀린다 → 두 날짜 사이 빈칸을 줄인다
    { kind: 'text', label: '날짜 줄 간격', find: ' '.repeat(34), replace: ' '.repeat(18) },
    // 총합계·원금·이자 칸: 양식 글씨(11pt 빨강)면 금액이 두 줄로 꺾인다 → 같은 양식의 9pt 검정(10억 이상은 8pt)
    { kind: 'cell', table: 0, row: 0, col: 1, text: wonU(sumP + sumI), label: '채권현재액 총합계', charPr: sumP + sumI >= 1_000_000_000 ? 47 : 44 },
    { kind: 'cell', table: 0, row: 0, col: 4, text: wonU(securedSum), label: '담보부 합계' },
    { kind: 'cell', table: 0, row: 0, col: 6, text: wonU(Math.max(0, sumP - securedSum)), label: '무담보 합계' },
    { kind: 'cell', table: 0, row: 1, col: 1, text: wonU(sumP), label: '원금 합계', charPr: sumP >= 1_000_000_000 ? 47 : 44 },
    { kind: 'cell', table: 0, row: 2, col: 1, text: wonU(sumI), label: '이자 합계', charPr: 44 },
  ];
  const extraTables = Math.max(0, Math.ceil((list.length - 10) / 6));
  if (extraTables) edits.push({ kind: 'cloneTable', table: 2, times: extraTables, label: '채권자 표 추가' });
  list.forEach((c: any, i) => {
    // 표 1: 4명(행 4·8·12·16), 표 2부터: 6명(행 0·4·…·20)
    const table = i < 4 ? 1 : 2 + Math.floor((i - 4) / 6);
    const b = i < 4 ? 4 + i * 4 : ((i - 4) % 6) * 4;
    const annex = creditorAnnexNumbers(c);
    // 주소 칸은 두 문단: (주소) … / (전화) … (팩스) …
    const addr = [null, ` ${c.address || c.creditorAddress || ''}`, `(전화) ${c.creditorPhone || c.phone || ''}`, '      ', `(팩스) ${c.fax || ''}`];
    edits.push(
      { kind: 'cell', table, row: b, col: 0, text: String(c.displayNumber || c.creditorNumber || i + 1), label: `채권자 ${i + 1} 번호` },
      { kind: 'cell', table, row: b, col: 1, text: c.name || '', label: `채권자 ${i + 1} 이름` },
      { kind: 'cell', table, row: b, col: 2, text: [c.borrowedDate ? ymdDots(c.borrowedDate) : '', c.claimCause || c.debtCauseDetail || c.debtType || ''].filter(Boolean).join(' '), label: `채권자 ${i + 1} 원인` },
      { kind: 'cellRuns', table, row: b, col: 4, runs: addr, label: `채권자 ${i + 1} 주소` },
      { kind: 'cell', table, row: b + 1, col: 2, text: c.claimContent || '', label: `채권자 ${i + 1} 내용` },
      // 부속서류 칸: ' □   ' · '부속서류' · ' ' · '(1, 2, 3, 4)' — 표시와 번호만 바꾼다
      { kind: 'cellRuns', table, row: b + 1, col: 5, runs: annex.length ? [' ■   ', null, null, `(${annex.join(', ')})`] : [null], label: `채권자 ${i + 1} 부속서류` },
      { kind: 'cell', table, row: b + 2, col: 2, text: wonU(principal(c)), label: `채권자 ${i + 1} 원금` },
      { kind: 'cell', table, row: b + 2, col: 3, text: c.principalCalculationBasis || basisWithDate(c), label: `채권자 ${i + 1} 원금 근거` },
      { kind: 'cell', table, row: b + 3, col: 2, text: wonU(interest(c)), label: `채권자 ${i + 1} 이자` },
      { kind: 'cell', table, row: b + 3, col: 3, text: c.interestCalculationBasis || basisWithDate(c), label: `채권자 ${i + 1} 이자 근거` },
    );
  });
  return edits;
}

/** 변제계획안 본문의 빈칸: 변제기간 · 수입 · 부양가족 · 생계비 · 예정액표 머리 (이전: 비어 있었다) */
function planBodyEdits(d: CourtFilingMasterData): HwpxEdit[] {
  const r = d.repaymentSummary;
  const months = r.repaymentMonths || 0;
  const start = String(d.court.firstRepaymentDate || '').match(/^(\d{4})[-.]\s*(\d{1,2})[-.]\s*(\d{1,2})/);
  const edits: HwpxEdit[] = [];
  if (start && months > 0) {
    const [, y, m, day] = start.map(Number) as unknown as number[];
    const endIndex = (m - 1) + (months - 1);
    const ey = y + Math.floor(endIndex / 12);
    const em = (endIndex % 12) + 1;
    edits.push(
      { kind: 'blank', anchor: '   [      ]년 [', offset: 1, text: ` ${m} `, label: '변제 시작 월' },
      { kind: 'text', label: '변제 시작 연도', find: '   [      ]년 [', replace: `   [ ${y} ]년 [` },
      { kind: 'text', label: '변제 종료일', find: ']월 [    ]일부터 [      ]년 [   ]월 [    ]일까지 [    ]개월간', replace: `]월 [ ${day} ]일부터 [ ${ey} ]년 [ ${em} ]월 [ ${day} ]일까지 [ ${months} ]개월간` },
      { kind: 'blank', anchor: '       기간 : [      ]년 [', offset: 1, text: ` ${m} `, label: '가용소득 기간 시작 월' },
      { kind: 'blank', anchor: '       기간 : [      ]년 [', offset: 3, text: ` ${em} `, label: '가용소득 기간 종료 월' },
      { kind: 'blank', anchor: '       기간 : [      ]년 [', offset: 2, text: ` ]월 [ ${day} ]일부터 [ ${ey} ]년 [`, label: '가용소득 기간 종료 연도' },
      { kind: 'blank', anchor: '       기간 : [      ]년 [', offset: 4, text: `]월 [ ${day} ]일까지`, label: '가용소득 기간 종료일' },
      { kind: 'text', label: '가용소득 기간 시작 연도', find: '       기간 : [      ]년 [', replace: `       기간 : [ ${y} ]년 [` },
    );
  }
  const income = won(r.monthlyNetIncome);
  const workplace = d.debtor.workplaceName || '';
  if (income) {
    if (d.debtor.employmentType === '영업소득자') {
      edits.push({ kind: 'text', label: '영업 수입', find: '      □ 변제기간 동안 [                  ]를 운영하여 얻는 월 평균 수입 [            ]원', replace: `      ■ 변제기간 동안 [ ${workplace} ]를 운영하여 얻는 월 평균 수입 [ ${income} ]원` });
    } else {
      edits.push(
        { kind: 'blank', anchor: '      □ 변제기간 동안 [    ', offset: 1, text: workplace || '             ', label: '직장명' },
        { kind: 'text', label: '급여 수입 표시', find: '      □ 변제기간 동안 [    ', replace: '      ■ 변제기간 동안 [    ' },
        { kind: 'text', label: '월 평균 수입', find: ' ]에서 받는 월 평균 수입 [          ]원', replace: ` ]에서 받는 월 평균 수입 [ ${income} ]원` },
      );
    }
  }
  if (r.householdSize) edits.push({ kind: 'blank', anchor: '       (가) 채무자 및 피부양자:  총 [  ', offset: 1, text: String(r.householdSize), label: '부양가족 수' });
  if (r.monthlyLivingCost) edits.push({ kind: 'text', label: '생계비', find: ': 월 [             ]원', replace: `: 월 [ ${won(r.monthlyLivingCost)} ]원` });
  if ((r.additionalLivingCost || 0) > 0) {
    edits.push({ kind: 'text', label: '조정 생계비', find: '       (다) 채무자 회생 및 파산에 관한 법률에 따라 조정된 생계비: 월 [               ]원 ', replace: `       (다) 채무자 회생 및 파산에 관한 법률에 따라 조정된 생계비: 월 [ ${won((r.monthlyLivingCost || 0) + r.additionalLivingCost)} ]원 ` });
  }
  const no = caseNo(d);
  edits.push({ kind: 'text', label: '변제예정액표 머리', find: '20    개회 호채무자             ', replace: `${no ? `${no}호` : '20    개회       호'}   채무자 ${d.debtor.name}` });
  return edits;
}

// ── D5110 변제계획안 (가용소득): 제출서 머리·가용소득 표·채권자별 변제예정액 표·청산가치 비교 ──
function d5110(d: CourtFilingMasterData): HwpxEdit[] {
  const r = d.repaymentSummary;
  const months = r.repaymentMonths || 0;
  const monthly = r.monthlyDisposableIncome || 0;
  const trusteeMonthly = r.isExternalTrustee ? Math.round(monthly * 0.01) : 0;
  const edits: HwpxEdit[] = [
    { kind: 'text', label: '사건번호', find: '    사    건     20    개회       개인회생', replace: caseLine(d, '    사    건     20    개회       개인회생', '    사    건     ') },
    { kind: 'text', label: '채무자', find: '    채 무 자     ', replace: `    채 무 자     ${d.debtor.name}` },
    { kind: 'text', label: '대리인', find: '    대 리 인     ', replace: `    대 리 인     ${d.lawyer.lawyerName ? `변호사 ${d.lawyer.lawyerName}` : ''}` },
    { kind: 'text', label: '제출일', find: '20    .    .    .  ', replace: ymdDots(d.court.applicationDate) || '20    .    .    .  ' },
    { kind: 'text', label: '채무자 서명', find: '                                   채무자     ', replace: `                                   채무자     ${d.debtor.name}` },
    { kind: 'text', label: '대리인 서명', find: '     대리인 변호사             (서명 또는 날인)', replace: `     대리인 변호사   ${d.lawyer.lawyerName || ''}   (서명 또는 날인)` },
    { kind: 'text', label: '관할 법원', find: '법원 귀중', replace: court(d) ? `${court(d)} 귀중` : '법원 귀중' },
    { kind: 'text', label: '계획안 머리', find: '20    개회       호  채무자:', replace: `${caseNo(d) ? `${caseNo(d)}호` : '20    개회       호'}  채무자: ${d.debtor.name}` },
    { kind: 'text', label: '작성일', find: '.   .   . 작성', replace: `${ymdDots(d.court.applicationDate) || today()} 작성` },
    // 가용소득 표
    { kind: 'cell', table: 1, row: 1, col: 0, text: won(r.monthlyNetIncome), label: '월 평균 수입' },
    { kind: 'cell', table: 1, row: 1, col: 1, text: won((r.monthlyLivingCost || 0) + (r.additionalLivingCost || 0)), label: '월 평균 생계비' },
    { kind: 'cell', table: 1, row: 1, col: 2, text: won(monthly + trusteeMonthly), label: '월 평균 가용소득' },
    { kind: 'cell', table: 1, row: 1, col: 3, text: won(trusteeMonthly), label: '월 회생위원 보수' },
    { kind: 'cell', table: 1, row: 1, col: 4, text: won(monthly), label: '월 실제 가용소득' },
    { kind: 'cell', table: 1, row: 1, col: 5, text: months ? String(months) : '', label: '변제 횟수' },
    { kind: 'cell', table: 1, row: 1, col: 6, text: won(monthly * months), label: '총 실제 가용소득' },
    { kind: 'cell', table: 5, row: 0, col: 1, text: won(monthly + trusteeMonthly), label: '③ 월 평균가용소득' },
    { kind: 'cell', table: 5, row: 0, col: 4, text: won(trusteeMonthly), label: '④ 월 회생위원 보수' },
    { kind: 'cell', table: 6, row: 0, col: 1, text: won(monthly), label: '(A) 월 실제 가용소득' },
    { kind: 'cell', table: 6, row: 0, col: 4, text: months ? `${months}회` : '회', label: '(B) 변제 횟수' },
    { kind: 'cell', table: 6, row: 0, col: 7, text: won(monthly * months), label: '(C) 총 실제 가용소득' },
  ];
  edits.push(...planBodyEdits(d));
  // 채권자별 변제예정액 (표 7: 빈 행 2~6 = 5줄, 넘치면 6행을 늘림)
  edits.push(...creditorPlanTableEdits(d, { table: 7, firstRow: 2, blankRows: 5 }));
  edits.push(
    { kind: 'text', label: '변제율', find: '원금의 [    ]% 상당액 ', replace: `원금의 [ ${r.repaymentRatio ? r.repaymentRatio.toFixed(2) : '    '} ]% 상당액 ` },
    { kind: 'cell', table: 8, row: 0, col: 1, text: won(r.liquidationValue), label: '(J) 청산가치' },
    { kind: 'cell', table: 8, row: 0, col: 4, text: won(r.totalRepaymentAmount), label: '(K) 총변제예정액' },
    { kind: 'cell', table: 8, row: 1, col: 4, text: won(r.presentValue), label: '(L) 현재가치' },
  );
  return edits;
}

// ── D5111 변제계획안 (가용소득 + 재산처분): 가용소득 부분은 D5110과 같은 값으로 채우고,
//    재산처분 부분(처분대상 재산 표·변제투입예정액·별표(2)·(M)·(N))은 사건 자료에 없어 비워 둔다(출력 전 경고)
function d5111(d: CourtFilingMasterData): HwpxEdit[] {
  const r = d.repaymentSummary;
  const months = r.repaymentMonths || 0;
  const monthly = r.monthlyDisposableIncome || 0;
  const trusteeMonthly = r.isExternalTrustee ? Math.round(monthly * 0.01) : 0;
  const n = caseNo(d);
  const lawyer = d.lawyer.lawyerName || '';
  const edits: HwpxEdit[] = [
    { kind: 'text', label: '사건번호', find: '사    건     20    개회       개인회생', replace: n ? `사    건     ${n}  개인회생` : '사    건     20    개회       개인회생' },
    { kind: 'text', label: '채무자', find: '    채 무 자     ', replace: `    채 무 자     ${d.debtor.name}` },
    { kind: 'text', label: '대리인', find: '    대 리 인     ', replace: `    대 리 인     ${lawyer ? `변호사 ${lawyer}` : ''}` },
    { kind: 'text', label: '제출일', find: '20    .    .    .  ', replace: ymdDots(d.court.applicationDate) || '20    .    .    .  ' },
    { kind: 'text', label: '채무자 서명', find: '채무자       ', replace: `채무자   ${d.debtor.name}   ` },
    { kind: 'text', label: '대리인 서명', find: '          대리인 변호사              (서명 또는 날인)', replace: `          대리인 변호사   ${lawyer}   (서명 또는 날인)` },
    { kind: 'text', label: '관할 법원', find: '법원 귀중', replace: court(d) ? `${court(d)} 귀중` : '법원 귀중' },
    { kind: 'text', label: '계획안 머리', find: '20    개회       채무자 ', replace: `${n ? `${n}호` : '20    개회      '}  채무자 ${d.debtor.name}` },
    { kind: 'text', label: '작성일', find: '20   .   .   . 작성', replace: `${ymdDots(d.court.applicationDate) || today()} 작성` },
    // 가용소득 표 (표 1)
    { kind: 'cell', table: 1, row: 1, col: 0, text: won(r.monthlyNetIncome), label: '월 평균 수입' },
    { kind: 'cell', table: 1, row: 1, col: 1, text: won((r.monthlyLivingCost || 0) + (r.additionalLivingCost || 0)), label: '월 평균 생계비' },
    { kind: 'cell', table: 1, row: 1, col: 2, text: won(monthly + trusteeMonthly), label: '월 평균 가용소득' },
    { kind: 'cell', table: 1, row: 1, col: 3, text: won(trusteeMonthly), label: '월 회생위원 보수' },
    { kind: 'cell', table: 1, row: 1, col: 4, text: won(monthly), label: '월 실제 가용소득' },
    { kind: 'cell', table: 1, row: 1, col: 5, text: months ? String(months) : '', label: '변제 횟수' },
    { kind: 'cell', table: 1, row: 1, col: 6, text: won(monthly * months), label: '총 실제 가용소득' },
    // 변제예정액표 1. 기초 사항 (표 6·7)
    { kind: 'cell', table: 6, row: 0, col: 1, text: won(monthly + trusteeMonthly), label: '③ 월 평균가용소득' },
    { kind: 'cell', table: 6, row: 0, col: 4, text: won(trusteeMonthly), label: '④ 월 회생위원 보수' },
    { kind: 'cell', table: 7, row: 0, col: 1, text: won(monthly), label: '(A) 월 실제 가용소득' },
    { kind: 'cell', table: 7, row: 0, col: 4, text: months ? `${months}회` : '회', label: '(B) 변제 횟수' },
    { kind: 'cell', table: 7, row: 0, col: 7, text: won(monthly * months), label: '(C) 총 실제 가용소득' },
    // 청산가치 비교 (표 9): 가용소득 쪽만
    { kind: 'cell', table: 9, row: 0, col: 1, text: won(r.liquidationValue), label: '(J) 청산가치' },
    { kind: 'cell', table: 9, row: 0, col: 4, text: won(r.totalRepaymentAmount), label: '(K) 가용소득 총변제예정액' },
    { kind: 'cell', table: 9, row: 1, col: 4, text: won(r.presentValue), label: '(L) 현재가치' },
  ];
  // 별표(1) 가용소득에 의한 변제내역 (표 10: 빈 행 2~16 = 15줄, 넘치면 16행을 늘림)
  edits.push(...creditorPlanTableEdits(d, { table: 10, firstRow: 2, blankRows: 15 }));
  return edits;
}

// ── D5113 중지명령 / D5114 금지명령 ──
function stayOrBan(d: CourtFilingMasterData, rrn: string, kind: 'D5113' | 'D5114'): HwpxEdit[] {
  const n = caseNo(d);
  const yearNo = n ? n.replace(/^(\d{4})개회(.+)$/, '$1개회 $2') : '';
  const edits: HwpxEdit[] = [
    { kind: 'text', label: '사건번호', find: '사      건       20    개회        개인회생', replace: caseLine(d, '사      건       20    개회        개인회생', '사      건       ') },
    kind === 'D5114'
      ? { kind: 'text', label: '신청인', find: '신  청  인  성 명:             (주민등록번호        -          )', replace: `신  청  인  성 명: ${d.debtor.name}  (주민등록번호 ${rrnFmt(rrn)})` }
      : { kind: 'text', label: '신청인', find: '신  청  인  성 명:               (주민등록번호        -          )', replace: `신  청  인  성 명: ${d.debtor.name}  (주민등록번호 ${rrnFmt(rrn)})` },
    { kind: 'text', label: '신청인 주소', find: '(채 무 자)       주 소: ', replace: `(채 무 자)       주 소: ${d.debtor.residentAddress || d.debtor.currentAddress}` },
    { kind: 'text', label: '신청일', find: kind === 'D5114' ? '20 .   .    .' : '20  .   .    .', replace: ymdDots(d.court.applicationDate) || (kind === 'D5114' ? '20 .   .    .' : '20  .   .    .') },
    { kind: 'text', label: '관할 법원', find: '법원 귀중', replace: court(d) ? `${court(d)} 귀중` : '법원 귀중' },
  ];
  if (kind === 'D5114') {
    edits.push(
      { kind: 'text', label: '신청취지 사건', find: '  신청인에 대한 이 법원 20  개회 ○○  개인회생사건에 관하여 개인회생절차의 개시신청에 대한 결정이 있을 때까지 다음의 각 절차 또는 행위를 금지한다.',
        replace: `  신청인에 대한 이 법원 ${yearNo || '20  개회 ○○'}  개인회생사건에 관하여 개인회생절차의 개시신청에 대한 결정이 있을 때까지 다음의 각 절차 또는 행위를 금지한다.` },
      { kind: 'text', label: '신청원인 사건', find: '1. 신청인은 귀원 20  개회 ○○  개인회생 사건의 신청 채무자입니다.', replace: `1. 신청인은 귀원 ${yearNo || '20  개회 ○○'}  개인회생 사건의 신청 채무자입니다.` },
      { kind: 'text', label: '급여 회사명', find: '급여를 받는 회사명', replace: d.debtor.workplaceName || '급여를 받는 회사명' },
      { kind: 'text', label: '신청인 서명', find: '                                     신청인(채무자)                    (서명 또는 날인)', replace: `                                     신청인(채무자)   ${d.debtor.name}   (서명 또는 날인)` },
      { kind: 'text', label: '연락처', find: ' 연락 가능한 전화번호:                   ', replace: ` 연락 가능한 전화번호: ${d.debtor.phone || ''}` },
    );
  } else {
    const sc: any = (d.stayCases || [])[0];
    edits.push(
      { kind: 'text', label: '상대방', find: '상  대  방       성 명:                ', replace: `상  대  방       성 명: ${sc?.creditorName || ''}` },
      { kind: 'text', label: '신청취지', find: '  신청인에 대한 이 법원 20   개회 ○○ 개인회생사건에 관하여 개인회생절차의 개시신청에 대한 결정이 있을 때까지 신청인에 대한 ○○법원 20  타채 ○ 호 사건의 압류․추심명령절차를 중지한다는 결정을 구합니다.',
        replace: `  신청인에 대한 이 법원 ${yearNo || '20   개회 ○○'} 개인회생사건에 관하여 개인회생절차의 개시신청에 대한 결정이 있을 때까지 신청인에 대한 ${sc?.courtName || '○○법원'} ${sc?.caseNumber || '20  타채 ○'} 호 사건의 압류․추심명령절차를 중지한다는 결정을 구합니다.` },
      { kind: 'text', label: '신청원인 사건', find: '1. 신청인은 귀원 20   개회 ○○ 개인회생 사건의 신청 채무자입니다.', replace: `1. 신청인은 귀원 ${yearNo || '20   개회 ○○'} 개인회생 사건의 신청 채무자입니다.` },
      { kind: 'text', label: '신청인 서명', find: '신청인(채무자)                  (서명 또는 날인)       ', replace: `신청인(채무자)   ${d.debtor.name}   (서명 또는 날인)` },
      { kind: 'text', label: '연락처', find: ' 연락 가능한 전화번호:                      ', replace: ` 연락 가능한 전화번호: ${d.debtor.phone || ''}` },
    );
  }
  return edits;
}

/** 글 폭: 한글·한자·전각 글자는 2, 그 밖(숫자·영문·공백·기호)은 1 */
const textWidth = (s: string) => [...s].reduce((n, ch) => n + (/[ㄱ-ㆎ가-힣一-鿿！-｠]/.test(ch) ? 2 : 1), 0);

/**
 * 한 줄(max 폭)을 넘는 주소는 뜻 단위(쉼표 → 괄호 앞 → 띄어쓰기)에서 나누고, 다음 줄을 공백 indent 칸 들여 주소 칸에 맞춘다.
 * 그냥 두면 한글이 아무 데서나 꺾어 왼쪽 끝에서 이어진다
 */
function wrapAddress(address: string, max: number, indent: number): string {
  if (textWidth(address) <= max) return address;
  const cut = [/, /g, / (?=\()/g, / /g]
    .map(re => [...address.matchAll(re)].map(m => m.index! + m[0].trimEnd().length).filter(i => textWidth(address.slice(0, i)) <= max).pop())
    .find(i => i !== undefined);
  return cut === undefined ? address : `${address.slice(0, cut)}\n${' '.repeat(indent)}${address.slice(cut).trim()}`;
}

// ── 위임장 ──
function poa(d: CourtFilingMasterData, rrn: string): HwpxEdit[] {
  const n = caseNo(d);
  return [
    { kind: 'text', label: '수임인 성명', find: '  성        명:', replace: `  성        명: ${d.lawyer.firmName ? `${d.lawyer.firmName} ` : ''}변호사 ${d.lawyer.lawyerName || ''}` },
    { kind: 'text', label: '수임인 주소', find: '  주        소:', replace: `  주        소: ${wrapAddress(d.lawyer.address || '', 68, 16)}` },
    { kind: 'text', label: '사건번호', find: ' (20  개회        )               ', replace: n ? ` (${n})               ` : ' (20  개회        )               ' },
    { kind: 'text', label: '신청인', find: '             신청인 (                      ) ', replace: `             신청인 ( ${d.debtor.name} ) ` },
    { kind: 'text', label: '작성일', find: '20  .    .    .', replace: ymdDots(d.court.applicationDate) || today() },
    { kind: 'text', label: '위임인', find: '      위   임   인                      (서명 또는 날인)            ', replace: `      위   임   인   ${d.debtor.name}   (서명 또는 날인)            ` },
    { kind: 'text', label: '위임인 주소', find: '      주        소', replace: `      주        소   ${wrapAddress(d.debtor.residentAddress || d.debtor.currentAddress || '', 50, 36)}` },
    { kind: 'text', label: '위임인 주민등록번호', find: '      주민등록번호', replace: `      주민등록번호   ${rrnFmt(rrn)}` },
    { kind: 'text', label: '관할 법원', find: '법원 귀중', replace: court(d) ? `${court(d)} 귀중` : '법원 귀중' },
    // 위임사항 아래 빈 괄호 줄 → 위임 권한 목록 (화면 서식과 같은 문구)
    // 한 쪽을 지키려고 목록은 줄 간격 160%(paraPr 9), 빈 줄은 90%(paraPr 2). 글자 크기는 그대로
    { kind: 'paragraphs', label: '위임 권한', find: '              (                                                                      )', lines: ['      위임 권한', ...POA_SCOPE_LINES.map(l => `      ${l}`)], dropBlankAfter: 3, paraPr: 9 },
    { kind: 'blankParaPr', label: '빈 줄 간격', paraPr: 2 },
  ];
}

export function courtFormEdits(code: FilledFormCode, d: CourtFilingMasterData, rrn: string): HwpxEdit[] {
  switch (code) {
    case 'D5100': return d5100(d, rrn);
    case 'D5106': return d5106(d);
    case 'D5101': return d5101(d);
    case 'D5103': return d5103(d);
    case 'D5105': return d5105(d);
    case 'D5110': return d5110(d);
    case 'D5111': return d5111(d);
    case 'D5113': return stayOrBan(d, rrn, 'D5113');
    case 'D5114': return stayOrBan(d, rrn, 'D5114');
    case 'POA': return poa(d, rrn);
    case 'SVC': return svc(d);
    case 'D5108': return d5108(d);
    case 'D5109': return d5109(d);
    case 'D5116': return d5116(d, rrn);
    case 'D5122': return d5122(d);
    case 'DISCH': return discharge(d, rrn);
    case 'BKP': return bankruptcyPetition(d, rrn);
    case 'BKD': return bankruptcyDischargeOnly(d, rrn);
    case 'SMSR': return smsRehab(d);
    case 'SMSB': return smsBankruptcy(d);
    case 'CERT': return certRequest(d);
    case 'PAYCERT': return payCertRequest(d, rrn);
    case 'D5120': return d5120(d);
    case 'D5121': return d5121(d);
    case 'RECORD': return recordRequest(d);
  }
}

const PRACTICE: FilledFormCode[] = ['SMSR', 'SMSB', 'CERT', 'PAYCERT', 'D5120', 'D5121', 'RECORD'];
const PRACTICE_NEEDS_CASE: FilledFormCode[] = ['CERT', 'PAYCERT', 'D5120', 'D5121', 'RECORD'];

/** 출력 전 검사 (H-3): 필수 항목·합계·주민번호 형식 */
export function courtFormGuard(code: FilledFormCode, d: CourtFilingMasterData, rrn: string): { blocks: GuardIssue[]; warns: GuardIssue[]; ok: boolean } {
  const needsRrn = ['D5100', 'D5113', 'D5114', 'POA', 'D5116', 'DISCH', 'BKP', 'BKD'].includes(code);
  const leaseExempt = Number((d.assets as any)?.leaseDeposit?.exemptDeposit) || 0;
  const list = d.creditors || [];
  const r = d.repaymentSummary;
  return runGuard([
    guard.required(d.debtor.name, 'name', '채무자 성명'),
    needsRrn ? guard.required(rrn, 'rrn', '주민등록번호') : null,
    needsRrn ? guard.pattern(rrn, RRN_RE, 'rrn', '주민등록번호 13자리를 확인해 주세요.') : null,
    guard.required(court(d), 'court', '관할 법원'),
    code === 'D5100' || code === 'D5113' || code === 'D5114' ? guard.required(d.debtor.residentAddress || d.debtor.currentAddress, 'address', '채무자 주소') : null,
    code === 'D5106' || code === 'D5110' || code === 'D5111' ? (list.length ? null : { level: 'block', message: '채권자목록이 비어 있어요.' }) : null,
    (code === 'D5110' || code === 'D5111') && !(r.repaymentMonths > 0) ? { level: 'block', message: '변제계획안(기간·월 변제금)을 먼저 저장해 주세요.' } : null,
    code === 'D5111' ? { level: 'warn', message: '재산처분 부분(처분대상 재산·변제기한·변제투입예정액 표, 별표(2), (M)·(N))과 본문의 기간·변제율 칸은 사건 자료에 없어 비워 뒀어요. 한글에서 채우고, 청산가치는 가용소득과 재산처분 변제를 합쳐 비교해 주세요.' } : null,
    code === 'BKD' ? { level: 'warn', message: '파산 및 면책을 함께 신청했다면 이 서류는 내지 않아요. 파산선고일·면책 사건번호·등록기준지·우편번호는 한글에서 채워 주세요.' } : null,
    code === 'D5110' && r.liquidationValue > 0 && (r.presentValue ?? 0) > 0 && (r.presentValue ?? 0) < r.liquidationValue
      ? { level: 'block', message: '현재가치가 청산가치보다 적어요. 변제계획을 다시 확인해 주세요.' } : null,
    code === 'D5110' && r.meetsStatutoryMinimum === false ? { level: 'block', message: '최저변제액 기준을 채우지 못해요. 변제계획을 다시 확인해 주세요.' } : null,
    code === 'D5105' && !String((d.statement as any)?.detailedReasonEssay || '').trim() ? { level: 'warn', message: '진술서의 구체적 사정이 비어 있어요. 한글에서 적어 주세요.' } : null,
    code === 'D5103' && !(d.ledgerTotals?.monthlyAverageIncome || d.repaymentSummary.monthlyNetIncome) ? { level: 'warn', message: '월 수입이 비어 있어요. 급여 명세를 넣거나 한글에서 적어 주세요.' } : null,
    code === 'D5103' && (d.repaymentSummary.additionalLivingCost || 0) > 0 ? { level: 'warn', message: '생계비가 60%를 넘어요. 뒷면 지출 내역(주거·의료·교육비)과 사유를 한글에서 채워 주세요.' } : null,
    code === 'D5101' && (d.assets?.bankAccounts || []).length > 3 ? { level: 'warn', message: '예금 계좌가 3개를 넘어요. 나머지는 별지로 붙여 주세요.' } : null,
    code === 'D5113' && !(d.stayCases || []).length ? { level: 'warn', message: '중지할 압류 사건 정보가 없어요. 상대방·사건번호 칸을 한글에서 채워 주세요.' } : null,
    code === 'D5108' && exemptAssetRows(d).length === 0 ? { level: 'warn', message: '계산에 쓴 압류금지 재산(예금·보험·퇴직금 공제)이 없어 표가 비어 있어요. 한글에서 채우세요.' } : null,
    code === 'D5108' && exemptAssetRows(d).length > 0 ? { level: 'warn', message: '압류금지 근거 조문·소명자료가 사건에 맞는지 한글에서 확인하세요.' } : null,
    code === 'D5109' && !(leaseExempt > 0) ? { level: 'warn', message: '면제할 임차보증금이 없어요. 6개월 생계비 면제재산이면 한글에서 2번 항목을 채우세요.' } : null,
    code === 'D5116' && d.debtor.employmentType !== '영업소득자' ? { level: 'warn', message: '사건 자료의 소득 형태가 영업소득자가 아니에요. 급여소득자는 소득증명서(D5115)를 써요.' } : null,
    code === 'D5116' ? { level: 'warn', message: '영업 개시일·주요 판매 품목은 비워 뒀어요. 한글에서 적고, 보증인 2명의 확인서(D5117)를 함께 내세요.' } : null,
    code === 'D5122' ? { level: 'warn', message: '본문의 변경 사유 두 문단은 양식의 예시 문장이에요. 실제 사유·인가 당시와 지금의 수입·가용소득으로 고쳐 주세요.' } : null,
    code === 'D5122' && !caseNo(d) ? { level: 'block', message: '사건번호가 없어요. 변제계획 변경안은 인가된 사건에서만 낼 수 있어요.' } : null,
    code === 'DISCH' ? { level: 'warn', message: '면책신청서 날짜는 비워 뒀어요. 변제를 마친 뒤 접수하는 날로 적어 주세요.' } : null,
    code === 'DISCH' && !caseNo(d) ? { level: 'block', message: '사건번호가 없어요. 면책신청서는 사건번호를 등록한 뒤 만들 수 있어요.' } : null,
    code === 'BKP' ? { level: 'warn', message: '등록기준지·우편번호·지원기관 칸은 한글에서 채워 주세요.' } : null,
    PRACTICE.includes(code) ? { level: 'warn', message: '작성일은 출력한 날로 넣었어요. 다른 날 내면 한글에서 고쳐 주세요.' } : null,
    PRACTICE_NEEDS_CASE.includes(code) && !caseNo(d) ? { level: 'block', message: '사건번호가 없어요. 이 서류는 접수된 사건에서만 낼 수 있어요.' } : null,
    (code === 'SMSR' || code === 'SMSB') && !d.debtor.phone ? { level: 'warn', message: '휴대전화 번호가 없어요. 한글에서 적어 주세요.' } : null,
    code === 'SMSB' && caseNo(d) && !/하단/.test(caseNo(d)) ? { level: 'warn', message: '파산 사건번호(하단)가 아니라 사건 칸을 비워 뒀어요. 한글에서 적어 주세요.' } : null,
    code === 'CERT' && court(d) !== '서울회생법원' ? { level: 'warn', message: '이 양식은 서울회생법원 양식이에요. 다른 법원은 그 법원 제증명 신청서를 쓰는 게 안전해요.' } : null,
    code === 'CERT' ? { level: 'warn', message: '발급받을 증명(□)과 통 수는 한글에서 표시해 주세요.' } : null,
    code === 'PAYCERT' ? { level: 'warn', message: '② 현재까지의 변제예상금액·③ 총입금액·⑥ 미납액은 변제 수행 장부를 보고 한글에서 적어 주세요.' } : null,
    code === 'D5120' ? { level: 'warn', message: '수정 사항의 요지(□)와 수정 전·후 표를 한글에서 채우고, 수정한 채권자목록(별지)과 소명자료를 함께 내세요.' } : null,
    code === 'D5121' ? { level: 'warn', message: '수정 사유(착오·채권자목록 수정·수정명령)와 수정 사항의 요지(□)·수정 전·후 표를 한글에서 채우고, 수정한 변제계획안(별지)을 함께 내세요.' } : null,
    code === 'RECORD' ? { level: 'warn', message: '신청 구분·신청 사유·열람 범위·재판부는 한글에서 채워 주세요. 범위는 서면을 구체적으로 적어야 해요(기록 전체로 적으면 허가되지 않을 수 있어요).' } : null,
    !caseNo(d) && code !== 'D5100' && code !== 'BKP' && code !== 'BKD' && code !== 'DISCH' && code !== 'D5122' && !PRACTICE_NEEDS_CASE.includes(code) ? { level: 'warn', message: '사건번호가 아직 없어요. 접수 전 서류면 그대로 두고, 접수 뒤 서류면 사건번호를 먼저 등록하세요.' } : null,
  ]);
}

export async function buildFilledCourtForm(code: FilledFormCode, d: CourtFilingMasterData, rrn: string) {
  const g = courtFormGuard(code, d, rrn);
  if (!g.ok) return { ok: false as const, issues: g.blocks, warns: g.warns };
  const tpl = await fetchTemplate(FILLED_FORMS[code].path);
  const r = await buildHwpx(tpl, courtFormEdits(code, d, rrn));
  const miss = guard.missingAnchors(r.missing);
  if (!r.ok || !r.bytes) return { ok: false as const, issues: [{ level: 'block' as const, message: r.error || 'HWPX를 만들지 못했어요.' }], warns: g.warns };
  if (miss) return { ok: false as const, issues: [miss], warns: g.warns };
  return { ok: true as const, bytes: r.bytes, warns: g.warns, fileName: `${FILLED_FORMS[code].order.toString().padStart(2, '0')}_${FILLED_FORMS[code].title.replace(/[\\/:*?"<>|()\s]+/g, '')}.hwpx` };
}
