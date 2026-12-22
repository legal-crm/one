// ============================================================
// 고객 종합 브리핑 (CL-9) — 여러 통화 대화록 요약을 변호사용 다섯 칸으로 정리
//  * 재료는 이미 가린 대화록 요약·사실 칸만 (녹음·이름·번호 없음)
//  * 문장마다 근거 통화 번호(1부터)를 붙인다. 근거 없는 문장은 버린다
//  * 판단 문구(변제금·감면·가능성·적격·추천·배정 등)는 프롬프트에서 막고, 남아 있으면 서버가 버린다
// ============================================================

export const BRIEFING_SECTIONS = [
  ['situation', '상황 요약'],
  ['facts', '확인된 사실'],
  ['to_check', '확인 필요'],
  ['next', '다음 할 일'],
  ['notes', '특이사항'],
];

const JUDGMENT_RE = /(변제금|변제액|탕감|감면율|감면액|감면 ?비율|가능성|적격|인가될|인가 가능|면책될|면책 가능|기각될|승산|유리|불리|추천|전담|배정|매칭|성공률)/;

const fmtDate = s => {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};

export function buildBriefingPrompt(items) {
  const lines = items.map((it, i) => {
    const f = it.facts && typeof it.facts === 'object' ? it.facts : {};
    const extra = [
      f.next_contact ? `다음 연락: ${f.next_contact}` : '',
      f.client_documents ? `의뢰인이 낼 서류: ${f.client_documents}` : '',
      f.office_todo ? `사무소 할 일: ${f.office_todo}` : '',
    ].filter(Boolean).join(' / ');
    return `[통화 ${i + 1}] ${fmtDate(it.at)}\n${String(it.summary || '').slice(0, 1500)}${extra ? `\n(${extra})` : ''}`;
  }).join('\n\n');
  return `다음은 한 법률사무소가 같은 의뢰인(또는 상담 문의자)과 나눈 여러 통화의 요약입니다. 오래된 통화가 먼저 나옵니다.
변호사가 사건을 빠르게 파악하도록 아래 다섯 칸으로 정리하세요.
- situation(상황 요약): 2~4문장
- facts(확인된 사실): 통화에서 의뢰인이 말한 사실
- to_check(확인 필요): 통화끼리 말이 다르거나, 아직 듣지 못했거나, 서류로 확인해야 하는 것
- next(다음 할 일): 약속한 연락·받을 서류·사무소 할 일
- notes(특이사항): 연락 시간 선호, 주의할 점 등
규칙:
1) 요약에 있는 내용만 쓰세요. 짐작하지 마세요. 나중 통화가 앞 통화와 다르면 to_check에 둘 다 적으세요.
2) 법률 판단·결과 예측·권유를 쓰지 마세요. 변제금·감면·가능성·적격 여부 같은 말은 쓰지 마세요.
3) 문장마다 근거 통화 번호를 sources에 넣으세요(예: [1,3]).
4) 이름·전화번호·계좌번호는 쓰지 마세요.
${lines}

반드시 아래 JSON만 반환하세요:
{"situation":[{"text":"...","sources":[1]}],"facts":[],"to_check":[],"next":[],"notes":[]}`;
}

/** Gemini 결과를 다섯 칸으로 정리한다. n = 근거 통화 수, mask = 가리기 함수 */
export function sanitizeBriefing(raw, n, mask = s => s) {
  const out = {};
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  for (const [key] of BRIEFING_SECTIONS) {
    const list = Array.isArray(src[key]) ? src[key] : [];
    const items = [];
    for (const it of list) {
      const text = mask(String(typeof it === 'string' ? it : it?.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 300));
      if (!text || JUDGMENT_RE.test(text)) continue;
      const sources = [...new Set((Array.isArray(it?.sources) ? it.sources : [])
        .map(x => Math.round(Number(x))).filter(x => Number.isFinite(x) && x >= 1 && x <= n))].sort((a, b) => a - b);
      if (sources.length === 0) continue;
      items.push({ text, sources });
      if (items.length >= 8) break;
    }
    out[key] = items;
  }
  return out;
}

export function briefingIsEmpty(sections) {
  return BRIEFING_SECTIONS.every(([k]) => !sections?.[k]?.length);
}
