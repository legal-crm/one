// ============================================================
// 영업 리드 통화 → 상담 확인 항목 '제안' (SL-14)
//  * 영업 리드에 붙은 녹음일 때만 대화록 요청에 이 칸을 더한다.
//  * 문의자가 직접 말한 값만, 근거 문장과 함께. 짐작·계산한 값은 받지 않는다.
//  * 서버는 허용 값·범위만 남기고, 근거 문장은 가린다(주민번호·전화·계좌).
//  * 저장은 직원이 리드 화면에서 하나씩 확인해야만 된다 (자동 반영 없음).
// ============================================================

export const LEAD_CHECK_CHOICES = {
  insurance4: ['가입', '미가입'],
  marital: ['미혼', '기혼', '이혼'],
  housing: ['자가', '전세', '월세', '무상거주'],
  collection: ['없음', '연체', '추심', '압류'],
  history: ['없음', '회생', '파산', '신복위'],
  wish: ['회생', '파산'],
};

// 만원 단위 숫자 칸과 허용 범위
export const LEAD_CHECK_NUMBERS = {
  debt_total_manwon: [1, 1000000],
  income_net_manwon: [0, 10000],
  deposit_manwon: [0, 500000],
  rent_manwon: [0, 1000],
  children: [0, 15],
};

export const LEAD_CHECK_PROMPT = `5) 이 통화는 채무 상담 문의 전화입니다. 문의자(의뢰인)가 직접 말한 값만 "lead_check"에 채우세요. 짐작하거나 계산한 값은 넣지 말고, 말하지 않은 칸은 빼세요.
 각 칸은 {"value": 값, "quote": "그 값을 말한 문장(40자 이내)"} 형식입니다. 금액은 만원 단위 숫자로 바꾸세요(예: 3천5백만 원 → 3500).
 칸: debt_total_manwon(총 채무), income_net_manwon(월 실수령 소득), insurance4("가입"|"미가입", 4대보험), marital("미혼"|"기혼"|"이혼"), children(미성년 자녀 수), housing("자가"|"전세"|"월세"|"무상거주"), deposit_manwon(보증금), rent_manwon(월세), collection("없음"|"연체"|"추심"|"압류", 가장 심한 것), history("없음"|"회생"|"파산"|"신복위", 과거 신청 이력), wish("회생"|"파산", 문의자가 원하는 절차).
 JSON의 "facts" 안에 "lead_check": {...} 로 넣으세요.`;

/** Gemini가 준 lead_check를 허용 값만 남겨 정리한다. mask = 근거 문장 가리기 함수 */
export function sanitizeLeadCheck(raw, mask = s => s) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  const quoteOf = v => mask(String(v?.quote ?? '').replace(/\s+/g, ' ').trim().slice(0, 120));
  for (const [key, allowed] of Object.entries(LEAD_CHECK_CHOICES)) {
    const v = raw[key];
    const value = typeof v === 'object' && v !== null ? v.value : v;
    if (typeof value === 'string' && allowed.includes(value.trim())) out[key] = { value: value.trim(), quote: quoteOf(v) };
  }
  for (const [key, [min, max]] of Object.entries(LEAD_CHECK_NUMBERS)) {
    const v = raw[key];
    const rawValue = typeof v === 'object' && v !== null ? v.value : v;
    const n = typeof rawValue === 'number' ? rawValue : typeof rawValue === 'string' && rawValue.trim() !== '' ? Number(rawValue.replace(/[,\s]/g, '')) : NaN;
    if (!Number.isFinite(n)) continue;
    const r = Math.round(n);
    if (r < min || r > max) continue;
    out[key] = { value: r, quote: quoteOf(v) };
  }
  return out;
}
