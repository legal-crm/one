// 마케팅 AI 사용 한도·비용 상한·SNS 토큰 만료 (M-10 2차, 20261101006000)
import { supabase, isSupabaseConfigured, getAuthHeaders } from '../../supabaseClient';

type R<T> = { ok: true; data: T } | { ok: false; message: string };
export type TokenChannel = 'threads' | 'facebook';
export interface ChannelTokenState { expiresOn?: string | null; configured?: boolean; ok?: boolean | null; detail?: string; checkedAt?: string }
export interface UsageDay { day: string; kind: 'text' | 'image' | 'tts' | 'search'; calls: number; inputTokens: number; outputTokens: number; costWon: number }
export interface MarketingUsage {
  config: { dailyCallLimit: number; monthlyCostCapWon: number; updatedAt: string | null };
  todayCalls: number; monthCalls: number; monthCostWon: number;
  days: UsageDay[];
  tokens: Partial<Record<TokenChannel, ChannelTokenState>>;
}

const errMsg = (m: string) => (/admin only/i.test(m) ? '관리자(2단계 인증)만 볼 수 있어요.' : /invalid/i.test(m) ? '입력값을 확인해 주세요.' : '서버에 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');

export async function loadMarketingUsage(days = 30): Promise<R<MarketingUsage>> {
  if (!isSupabaseConfigured) return { ok: false, message: '서버 설정이 없어요.' };
  const { data, error } = await supabase.rpc('admin_marketing_usage', { p_days: days });
  if (error) return { ok: false, message: errMsg(error.message) };
  const d = (data || {}) as any;
  return {
    ok: true,
    data: {
      config: { dailyCallLimit: Number(d.config?.dailyCallLimit) || 0, monthlyCostCapWon: Number(d.config?.monthlyCostCapWon) || 0, updatedAt: d.config?.updatedAt || null },
      todayCalls: Number(d.todayCalls) || 0, monthCalls: Number(d.monthCalls) || 0, monthCostWon: Number(d.monthCostWon) || 0,
      days: Array.isArray(d.days) ? d.days.map((x: any) => ({ day: x.day, kind: x.kind, calls: Number(x.calls) || 0, inputTokens: Number(x.inputTokens) || 0, outputTokens: Number(x.outputTokens) || 0, costWon: Number(x.costWon) || 0 })) : [],
      tokens: d.tokens && typeof d.tokens === 'object' ? d.tokens : {},
    },
  };
}

export async function saveMarketingBudget(dailyCallLimit: number, monthlyCostCapWon: number): Promise<R<null>> {
  const { error } = await supabase.rpc('admin_set_marketing_budget', { p: { dailyCallLimit: String(dailyCallLimit), monthlyCostCapWon: String(monthlyCostCapWon) } });
  return error ? { ok: false, message: errMsg(error.message) } : { ok: true, data: null };
}

export async function saveTokenExpiry(channel: TokenChannel, expiresOn: string | null): Promise<R<null>> {
  const { error } = await supabase.rpc('admin_set_channel_token_expiry', { p_channel: channel, p_expires_on: expiresOn || null });
  return error ? { ok: false, message: errMsg(error.message) } : { ok: true, data: null };
}

export async function runTokenCheck(): Promise<R<Record<TokenChannel, ChannelTokenState>>> {
  try {
    const res = await fetch('/api/generate-statement', {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) },
      body: JSON.stringify({ mode: 'mk-token-check' }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j?.ok) return { ok: false, message: j?.error || '점검하지 못했어요.' };
    return { ok: true, data: j.channels };
  } catch {
    return { ok: false, message: '서버에 연결하지 못했어요.' };
  }
}

/** 오늘(한국 날짜)부터 만료일까지 남은 날 (만료일 없으면 null) */
export function daysUntil(expiresOn: string | null | undefined, today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10)): number | null {
  if (!expiresOn || !/^\d{4}-\d{2}-\d{2}$/.test(expiresOn)) return null;
  return Math.round((Date.parse(`${expiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}

/** 날짜별 합계 (종류 합침, 최근 날짜 먼저) */
export function usageByDay(days: UsageDay[]): Array<{ day: string; calls: number; costWon: number }> {
  const m = new Map<string, { calls: number; costWon: number }>();
  for (const d of days) {
    const v = m.get(d.day) || { calls: 0, costWon: 0 };
    v.calls += d.calls; v.costWon += d.costWon;
    m.set(d.day, v);
  }
  return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([day, v]) => ({ day, ...v }));
}
