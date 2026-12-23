// ============================================================
// 법원 양식 HWPX 채움 4묶음 (H-1): 접수 뒤 실무 서식
//  * SMSR    휴대전화를 통한 알림서비스(문자메시지) 신청서 — 개인회생
//  * SMSB    휴대전화를 통한 알림서비스(문자메시지) 신청서 — 개인파산
//  * CERT    개인회생사건 관련 제증명 신청서 (서울회생법원 양식)
//  * PAYCERT 변제수행 납입증명 신청서
//  * D5120   채권자목록 수정허가 신청서
//  * D5121   변제계획 수정안 제출서
//  * RECORD  회생·파산 재판기록 열람·복사 등 신청서 ([별지 2], 2026)
//  작성일은 출력한 날(한국 날짜). 고를 칸(□)·수정 내용 표·사유는 사건마다 달라 비워 두고 출력 전 경고로 알린다.
//  만들지 않는 것: 개인회생취하서·취하허가신청서·절차폐지신청서 파일은 실제로 민사 '소취하서'(취하서) 양식이고,
//  '파산금지명령신청서' 파일은 개인회생 금지명령 양식이라 채우지 않는다(서식 허브에 설명).
// ============================================================
import type { CourtFilingMasterData } from '../documents/courtFilingEngine';
import type { HwpxEdit } from './hwpxBuilder';

const won = (n?: number) => (Number.isFinite(n) ? `${Math.round(n as number).toLocaleString('ko-KR')}` : '');
const rrnFmt = (rrn: string) => { const d = rrn.replace(/\D/g, ''); return d.length === 13 ? `${d.slice(0, 6)}-${d.slice(6)}` : ''; };
const ymdDots = (s?: string) => {
  if (!s) return '';
  const m = s.match(/^(\d{4})[-.]\s*(\d{1,2})[-.]\s*(\d{1,2})/);
  return m ? `${m[1]}. ${Number(m[2])}. ${Number(m[3])}.` : s;
};
/** 출력한 날 (한국 날짜) */
export const todayDots = (now = Date.now()) => ymdDots(new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 10));
const court = (d: CourtFilingMasterData) => (d.court.courtName || '').trim();
const caseNo = (d: CourtFilingMasterData) => {
  const c = d.court;
  return c.caseNumber ? `${c.caseYear || ''}${c.caseType || '개회'}${c.caseNumber}` : '';
};
const lawyerName = (d: CourtFilingMasterData) => (d.lawyer?.lawyerName || '').replace(/\s*변호사$/, '').trim();
const courtTo = (d: CourtFilingMasterData, orig: string, lead = '') => (court(d) ? `${lead}${court(d)} 귀중` : orig);

// ── 문자 알림 신청서 (개인회생) ──
export function smsRehab(d: CourtFilingMasterData, now?: number): HwpxEdit[] {
  const n = caseNo(d);
  return [
    { kind: 'text', label: '사건', find: '사       건 20   개회     개인회생', replace: n ? `사       건    ${n} 개인회생` : '사       건 20   개회     개인회생' },
    { kind: 'text', label: '신청인', find: '신   청  인', replace: `신   청  인    ${d.debtor.name}` },
    { kind: 'text', label: '휴대전화', find: '▣ 휴대전화번호:    -     -', replace: d.debtor.phone ? `▣ 휴대전화번호: ${d.debtor.phone}` : '▣ 휴대전화번호:    -     -' },
    { kind: 'text', label: '작성일', find: '20   .    .    .', replace: todayDots(now) },
    { kind: 'text', label: '신청인 서명', find: ' 신청인           (서명 또는 날인)', replace: ` 신청인   ${d.debtor.name}   (서명 또는 날인)` },
    { kind: 'text', label: '관할 법원', find: '              법원 귀중', replace: courtTo(d, '              법원 귀중', '              ') },
  ];
}

// ── 문자 알림 신청서 (개인파산) ──
export function smsBankruptcy(d: CourtFilingMasterData, now?: number): HwpxEdit[] {
  const n = caseNo(d);
  const orig = '사       건20   하단    파산(20   하면    면책)';
  return [
    { kind: 'text', label: '사건', find: orig, replace: /하단/.test(n) ? `사       건    ${n} 파산(20   하면    면책)` : orig },
    { kind: 'text', label: '신청인', find: '신   청  인', replace: `신   청  인    ${d.debtor.name}` },
    { kind: 'text', label: '휴대전화', find: '▣ 알림서비스를 신청할 휴대전화번호:    -     -', replace: d.debtor.phone ? `▣ 알림서비스를 신청할 휴대전화번호: ${d.debtor.phone}` : '▣ 알림서비스를 신청할 휴대전화번호:    -     -' },
    { kind: 'text', label: '작성일', find: '20   .    .    .', replace: todayDots(now) },
    { kind: 'text', label: '신청인 서명', find: ' 신청인           (서명 또는 날인)', replace: ` 신청인   ${d.debtor.name}   (서명 또는 날인)` },
    { kind: 'text', label: '관할 법원', find: '법원 귀중', replace: courtTo(d, '법원 귀중') },
  ];
}

/** 신청인 표시: 대리인이 있으면 대리인 변호사, 없으면 채무자 */
function applicant(d: CourtFilingMasterData) {
  const lw = lawyerName(d);
  return lw
    ? { name: `채무자 ${d.debtor.name}의 대리인 변호사 ${lw}`, short: `변호사 ${lw}`, role: '채무자 대리인', phone: d.lawyer.phone || d.debtor.phone || '' }
    : { name: d.debtor.name, short: d.debtor.name, role: '채무자', phone: d.debtor.phone || '' };
}

// ── 개인회생사건 관련 제증명 신청서 (서울회생법원) ──
export function certRequest(d: CourtFilingMasterData, now?: number): HwpxEdit[] {
  const n = caseNo(d);
  const a = applicant(d);
  return [
    { kind: 'text', label: '사건번호', find: '20   개회       ', replace: n ? `${n} 개인회생` : '20   개회       ' },
    { kind: 'text', label: '채무자', find: '                   ', replace: `${d.debtor.name}`, occurrence: 0 },
    { kind: 'text', label: '작성일', find: '20     .       .        .', replace: todayDots(now) },
    { kind: 'text', label: '신청인', find: '신청인             (서명 또는 날인)', replace: `신청인   ${a.name}   (서명 또는 날인)` },
    { kind: 'text', label: '자격', find: '                    자격(채권자, 채무자)                ', replace: `                    자격: ${a.role}` },
    { kind: 'text', label: '연락처', find: '                    연락 가능한 전화번호:    ', replace: `                    연락 가능한 전화번호: ${a.phone}` },
  ];
}

// ── 변제수행 납입증명 신청서 ──
// 월 가용소득·최초 변제기일·총 회차는 변제계획 값, 지금까지 낸 돈·미납 여부는 변제 수행 장부를 보고 사람이 적는다
export function payCertRequest(d: CourtFilingMasterData, rrn: string, now?: number): HwpxEdit[] {
  const n = caseNo(d);
  const r = d.repaymentSummary || ({} as CourtFilingMasterData['repaymentSummary']);
  const monthly = r.monthlyDisposableIncome || 0;
  return [
    { kind: 'text', label: '사건번호', find: '사건번호:      개회                                   ', replace: n ? `사건번호: ${n}` : '사건번호:      개회                                   ' },
    { kind: 'text', label: '채무자', find: '채 무 자:              (        -       ) ', replace: `채 무 자: ${d.debtor.name}  (${rrnFmt(rrn) || '        -       '}) ` },
    { kind: 'text', label: '월 가용소득', find: '① 월 가용소득: ', replace: monthly > 0 ? `① 월 가용소득: ${won(monthly)}원` : '① 월 가용소득: ' },
    { kind: 'text', label: '최초 변제기일', find: '④ 최초변제기일: ', replace: d.court.firstRepaymentDate ? `④ 최초변제기일: ${ymdDots(d.court.firstRepaymentDate)}` : '④ 최초변제기일: ' },
    { kind: 'text', label: '총 변제 회차', find: '⑤ 총 변제 회차:', replace: r.repaymentMonths > 0 ? `⑤ 총 변제 회차: ${r.repaymentMonths}회` : '⑤ 총 변제 회차:' },
    { kind: 'text', label: '작성일', find: '20    .     .     .', replace: todayDots(now) },
    { kind: 'text', label: '신청인 서명', find: '            신청인          (서명 또는 날인)', replace: `            신청인   ${d.debtor.name}   (서명 또는 날인)` },
    { kind: 'text', label: '관할 법원', find: '법원 귀중', replace: courtTo(d, '법원 귀중') },
  ];
}

// ── D5120 채권자목록 수정허가 신청서 ──
export function d5120(d: CourtFilingMasterData, now?: number): HwpxEdit[] {
  const n = caseNo(d);
  const lw = lawyerName(d);
  const filed = ymdDots(d.court.applicationDate);
  const body = '  채무자는 다음과 같은 사유로 20   .   .   . 제출한 개인회생채권자목록을 별지와 같이 수정하고자 하니 허가하여 주시기 바랍니다.';
  return [
    { kind: 'text', label: '사건', find: '사    건     20    개회       개인회생', replace: n ? `사    건     ${n}  개인회생` : '사    건     20    개회       개인회생' },
    { kind: 'text', label: '채무자', find: ' 채 무 자     ', replace: ` 채 무 자     ${d.debtor.name}` },
    { kind: 'text', label: '대리인', find: ' 대 리 인   ', replace: lw ? ` 대 리 인   변호사 ${lw}` : ' 대 리 인   ' },
    { kind: 'text', label: '처음 제출일', find: body, replace: filed ? body.replace('20   .   .   .', filed) : body },
    { kind: 'text', label: '작성일', find: '20    .    .    .  ', replace: todayDots(now) },
    { kind: 'text', label: '채무자 서명', find: '                                채무자   ', replace: `                                채무자   ${d.debtor.name}` },
    { kind: 'text', label: '대리인 서명', find: '                       대리인 변호사           (서명 또는 날인)', replace: lw ? `                       대리인 변호사   ${lw}   (서명 또는 날인)` : '                       대리인 변호사           (서명 또는 날인)' },
    { kind: 'text', label: '관할 법원', find: ' 법원 귀중', replace: courtTo(d, ' 법원 귀중', ' ') },
  ];
}

// ── D5121 변제계획 수정안 제출서 ──
export function d5121(d: CourtFilingMasterData, now?: number): HwpxEdit[] {
  const n = caseNo(d);
  const lw = lawyerName(d);
  const filed = ymdDots(d.court.applicationDate);
  const body = '  채무자는 다음과 같은 사유로 20   .   .   . 제출한 변제계획안을 별지와 같이 수정하여 변제계획 수정안을 제출하니 인가하여 주시기 바랍니다.';
  return [
    { kind: 'text', label: '사건', find: '    사    건     20    개회       개인회생', replace: n ? `    사    건     ${n}  개인회생` : '    사    건     20    개회       개인회생' },
    { kind: 'text', label: '채무자', find: '    채 무 자     ', replace: `    채 무 자     ${d.debtor.name}` },
    { kind: 'text', label: '대리인', find: '    대 리 인    ', replace: lw ? `    대 리 인    변호사 ${lw}` : '    대 리 인    ' },
    { kind: 'text', label: '처음 제출일', find: body, replace: filed ? body.replace('20   .   .   .', filed) : body },
    { kind: 'text', label: '작성일', find: '20    .    .    .  ', replace: todayDots(now) },
    { kind: 'text', label: '채무자 서명', find: '                                     채무자   ', replace: `                                     채무자   ${d.debtor.name}` },
    { kind: 'text', label: '대리인 서명', find: '                                 대리인 변호사          (서명 또는 날인)', replace: lw ? `                                 대리인 변호사   ${lw}   (서명 또는 날인)` : '                                 대리인 변호사          (서명 또는 날인)' },
    { kind: 'text', label: '관할 법원', find: '법원 귀중', replace: courtTo(d, '법원 귀중') },
  ];
}

// ── 재판기록 열람·복사 등 신청서 ([별지 2]) ──
// 절차가 진행 중인 사건의 채무자·신청대리인은 신청수수료 면제(작성방법 6)라 '면제'에 표시한다
export function recordRequest(d: CourtFilingMasterData, now?: number): HwpxEdit[] {
  const n = caseNo(d);
  const a = applicant(d);
  const bankrupt = /하단|하면/.test(n);
  return [
    { kind: 'cell', table: 0, row: 2, col: 3, text: a.short, label: '신청인 성명' },
    { kind: 'cell', table: 0, row: 2, col: 6, text: a.phone, label: '전화번호' },
    { kind: 'cell', table: 0, row: 3, col: 6, text: lawyerName(d) ? (d.lawyer.email || '') : '', label: 'e-mail' },
    { kind: 'cell', table: 0, row: 4, col: 6, text: lawyerName(d) ? (d.lawyer.fax || '') : '', label: 'fax' },
    { kind: 'cell', table: 0, row: 6, col: 3, text: a.role, label: '자격' },
    { kind: 'cell', table: 0, row: 10, col: 1, text: n, label: '사건번호' },
    { kind: 'cell', table: 0, row: 10, col: 4, text: bankrupt ? '파산' : '개인회생', label: '사건명' },
    { kind: 'text', label: '작성일', find: '20    .    .    .', replace: todayDots(now) },
    { kind: 'text', label: '신청인', find: '신청인    ', replace: `신청인    ${a.short}` },
    { kind: 'text', label: '수수료 면제', find: '□  500 원  □  면  제', replace: '□  500 원  ■  면  제' },
  ];
}
