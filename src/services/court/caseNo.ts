// 사건번호 표기 (의존성 없음 — 화면 서식·HWPX 공용)
// 저장된 값은 보통 전체('2026개회10234')다. 번호만 있으면 연도·부호를 붙인다 (이전: 전체 번호 앞에 또 붙였음)
export function fullCaseNo(c: { caseYear?: string; caseType?: string; caseNumber?: string }): string {
  const no = String(c.caseNumber || '').replace(/\s+/g, '');
  if (!no) return '';
  return /^\d{4}[가-힣]+\d+/.test(no) ? no : `${c.caseYear || ''}${c.caseType || '개회'}${no}`;
}
