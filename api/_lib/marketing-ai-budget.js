// ============================================================
// 마케팅 AI 사용 한도·비용 상한 (M-10 2차, 20261101006000)
//  * 호출 전 marketing_ai_reserve(종류): 오늘 호출 수 ≥ 하루 한도 또는 이번 달 추정 비용 ≥ 상한이면 거절
//  * 호출 뒤 marketing_ai_record: 응답의 usageMetadata 토큰으로 추정 비용(원)을 더한다
//  * 추정 단가는 공개 요금표 기준 대략값(1달러 = 1,450원)이라 실제 청구액과 다를 수 있다 → 화면에 '추정'으로 표시
//  * 한도 DB를 읽지 못하면 호출하지 않는다(비용 보호 우선)
// ============================================================
import { supabase } from './auth-middleware.js';

/** 원 단가 (텍스트·검색은 100만 토큰당, 이미지·음성은 1회당 고정 추가분) */
export const AI_PRICE_WON = Object.freeze({
  text: { inPerM: 450, outPerM: 3700, perCall: 0 },
  search: { inPerM: 450, outPerM: 3700, perCall: 50 },
  image: { inPerM: 450, outPerM: 0, perCall: 60 },
  tts: { inPerM: 750, outPerM: 0, perCall: 30 },
});

/** 모델 이름·요청 본문으로 종류 판단 */
export function aiKindFor(models, body) {
  const m = String((Array.isArray(models) ? models[0] : models) || '').toLowerCase();
  if (m.includes('tts')) return 'tts';
  if (m.includes('image')) return 'image';
  const tools = Array.isArray(body?.tools) ? body.tools : [];
  if (tools.some(t => t && (t.google_search || t.googleSearch))) return 'search';
  return 'text';
}

/** usageMetadata → 추정 비용(원, 소수 둘째 자리) */
export function estimateCostWon(kind, usage) {
  const p = AI_PRICE_WON[kind] || AI_PRICE_WON.text;
  const inTok = Math.max(0, Number(usage?.promptTokenCount) || 0);
  const outTok = Math.max(0, (Number(usage?.candidatesTokenCount) || 0) + (Number(usage?.thoughtsTokenCount) || 0));
  const won = (inTok * p.inPerM + outTok * p.outPerM) / 1e6 + p.perCall;
  return { inTok, outTok, won: Math.round(won * 100) / 100 };
}

export class AiBudgetError extends Error {
  constructor(message) { super(message); this.status = 429; this.budget = true; }
}

export function budgetMessage(r) {
  if (r?.reason === 'daily_limit') return `오늘 마케팅 AI 호출 한도(${r.limit}회)를 넘었어요. 관제센터 › 설정에서 한도를 바꾸거나 내일 다시 시도해 주세요.`;
  if (r?.reason === 'monthly_cap') return `이번 달 마케팅 AI 추정 비용이 상한(${Number(r.cap).toLocaleString('ko-KR')}원)에 닿았어요. 관제센터 › 설정에서 상한을 바꿀 수 있어요.`;
  return '마케팅 AI 사용 한도를 확인하지 못해 호출하지 않았어요. 잠시 후 다시 시도해 주세요.';
}

/** 호출 전 한도 확인 (넘으면 AiBudgetError) */
export async function reserveAiCall(kind, client = supabase) {
  let r;
  try {
    const { data, error } = await client.rpc('marketing_ai_reserve', { p_kind: kind });
    if (error) throw error;
    r = data;
  } catch (e) {
    console.warn('[marketing-budget] reserve failed', e?.message);
    throw new AiBudgetError(budgetMessage(null));
  }
  if (!r?.ok) throw new AiBudgetError(budgetMessage(r));
}

/** 호출 뒤 사용량 기록 (실패해도 결과는 돌려준다) */
export async function recordAiUsage(kind, usage, client = supabase) {
  const { inTok, outTok, won } = estimateCostWon(kind, usage);
  try {
    const { error } = await client.rpc('marketing_ai_record', { p_kind: kind, p_input: inTok, p_output: outTok, p_cost: won });
    if (error) console.warn('[marketing-budget] record failed', error.message);
  } catch (e) {
    console.warn('[marketing-budget] record failed', e?.message);
  }
}
