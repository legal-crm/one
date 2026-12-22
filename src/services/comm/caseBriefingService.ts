// 고객 종합 브리핑 (CL-9, 20261101005900). 여러 통화 대화록 요약을 변호사용으로 정리한 참고 자료.
import { supabase, isSupabaseConfigured, getAuthHeaders } from '../../supabaseClient';
import type { CommTarget } from './commService';

export interface BriefingItem { text: string; sources: number[] }
export interface BriefingSections {
  situation: BriefingItem[]; facts: BriefingItem[]; to_check: BriefingItem[]; next: BriefingItem[]; notes: BriefingItem[];
  sources: Array<{ id: string; at: string }>;
}
export interface CaseBriefing {
  id: string; version: number; sections: BriefingSections; createdAt: string; confirmedAt: string | null; model: string | null;
}
type R<T> = { ok: true; data: T } | { ok: false; message: string };

export const BRIEFING_SECTION_LABELS: Array<[Exclude<keyof BriefingSections, 'sources'>, string]> = [
  ['situation', '상황 요약'], ['facts', '확인된 사실'], ['to_check', '확인 필요'], ['next', '다음 할 일'], ['notes', '특이사항'],
];

function normalize(raw: any): BriefingSections {
  const s = raw && typeof raw === 'object' ? raw : {};
  const list = (v: any): BriefingItem[] => (Array.isArray(v) ? v : [])
    .filter((x: any) => x && typeof x.text === 'string')
    .map((x: any) => ({ text: x.text, sources: Array.isArray(x.sources) ? x.sources.filter((n: any) => Number.isInteger(n)) : [] }));
  return {
    situation: list(s.situation), facts: list(s.facts), to_check: list(s.to_check), next: list(s.next), notes: list(s.notes),
    sources: (Array.isArray(s.sources) ? s.sources : []).filter((x: any) => x && typeof x.id === 'string').map((x: any) => ({ id: x.id, at: String(x.at || '') })),
  };
}

export async function loadLatestBriefing(officeId: string, target: CommTarget): Promise<R<CaseBriefing | null>> {
  if (!isSupabaseConfigured) return { ok: true, data: null };
  let q = supabase.from('case_briefings').select('id, version, sections, created_at, confirmed_at, model').eq('office_id', officeId);
  q = target.workspaceKey ? q.eq('workspace_key', target.workspaceKey) : q.eq('sales_lead_id', target.salesLeadId || '');
  const { data, error } = await q.order('version', { ascending: false }).limit(1);
  if (error) return { ok: false, message: '브리핑을 불러오지 못했어요.' };
  const r = data?.[0];
  return { ok: true, data: r ? { id: r.id, version: r.version, sections: normalize(r.sections), createdAt: r.created_at, confirmedAt: r.confirmed_at, model: r.model } : null };
}

export async function createBriefing(officeId: string, target: CommTarget): Promise<R<CaseBriefing>> {
  try {
    const res = await fetch('/api/generate-statement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) },
      body: JSON.stringify({ mode: 'case-briefing', officeId, workspaceKey: target.workspaceKey || undefined, salesLeadId: target.workspaceKey ? undefined : target.salesLeadId }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j?.ok) return { ok: false, message: j?.error || '브리핑을 만들지 못했어요.' };
    return { ok: true, data: { id: j.id, version: j.version, sections: normalize(j.sections), createdAt: j.createdAt || new Date().toISOString(), confirmedAt: null, model: null } };
  } catch {
    return { ok: false, message: '서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.' };
  }
}

export async function confirmBriefing(id: string): Promise<R<string>> {
  if (!isSupabaseConfigured) return { ok: false, message: '서버 설정이 없어요.' };
  const { data, error } = await supabase.rpc('confirm_case_briefing', { p_id: id });
  if (error) return { ok: false, message: '확인 표시를 저장하지 못했어요.' };
  return { ok: true, data: String((data as any)?.confirmed_at || new Date().toISOString()) };
}

/** 복사용 글 (근거 통화 날짜 포함) */
export function briefingText(b: CaseBriefing): string {
  const dateOf = (n: number) => (b.sections.sources[n - 1]?.at || '').slice(0, 10);
  const lines = [`고객 종합 브리핑 (버전 ${b.version}, AI 정리 참고 자료 — 원본 녹음이 기준)`];
  for (const [key, label] of BRIEFING_SECTION_LABELS) {
    const items = b.sections[key];
    if (!items.length) continue;
    lines.push('', `■ ${label}`);
    for (const it of items) lines.push(`- ${it.text} (근거: ${it.sources.map(n => `통화 ${n}${dateOf(n) ? ` ${dateOf(n)}` : ''}`).join(', ')})`);
  }
  return lines.join('\n');
}
