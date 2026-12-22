// ============================================================
// 고객 종합 브리핑 (CL-9) — POST /api/generate-statement {mode:'case-briefing', officeId, workspaceKey | salesLeadId}
//  * 로그인한 사무소 구성원 → 서버가 권한 확인(case_briefing_prepare) → 최신 대화록 요약(최대 20건)으로 Gemini 정리
//  * 결과는 case_briefings 에 새 버전으로 추가 (고치지 않음, '확인함'만 따로)
//  * 요청·응답은 Gemini에 저장하지 않게 (store:false)
// ============================================================
import { supabase, verifyAuth } from '../auth-middleware.js';
import { checkRateLimit } from '../rate-limiter.js';
import { buildStatementMasker } from '../statement-masking.js';
import { buildBriefingPrompt, sanitizeBriefing, briefingIsEmpty } from '../case-briefing.js';

const MODELS = (process.env.CASE_BRIEFING_MODELS || 'gemini-2.5-flash,gemini-flash-latest').split(',').map(s => s.trim()).filter(Boolean);
const okText = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;

export async function handleCaseBriefing(req, res) {
  let user = null;
  try { user = await verifyAuth(req); } catch { user = null; }
  if (!user) return res.status(401).json({ ok: false, error: '로그인이 필요합니다.' });
  if (checkRateLimit(`case-briefing:${user.id}`, 10, 10 * 60 * 1000).isLimited) {
    return res.status(429).json({ ok: false, error: '브리핑은 10분에 10번까지 만들 수 있어요. 잠시 후 다시 시도해 주세요.' });
  }
  const { officeId, workspaceKey, salesLeadId } = req.body || {};
  if (!okText(officeId, 120) || (!okText(workspaceKey, 120) && !okText(salesLeadId, 120)) || (workspaceKey && salesLeadId)) {
    return res.status(400).json({ ok: false, error: '사건 정보가 없습니다.' });
  }
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!geminiKey) return res.status(503).json({ ok: false, error: '서버에 AI 키가 설정되지 않았습니다.' });

  const { data: prep, error: prepErr } = await supabase.rpc('case_briefing_prepare', {
    p_office: officeId, p_key: workspaceKey || null, p_lead: salesLeadId || null, p_actor: user.id,
  });
  if (prepErr) return res.status(500).json({ ok: false, error: '사건을 확인하지 못했습니다.' });
  if (!prep?.ok) {
    const map = {
      not_found: [404, '사건을 찾지 못했습니다.'],
      forbidden: [403, '이 사건의 통화 대화록을 볼 권한이 없어요.'],
      daily_limit: [429, '오늘 사무소에서 만들 수 있는 브리핑 수(50번)를 넘었어요.'],
      no_transcripts: [409, '대화록이 있는 통화가 없어요. 녹음의 대화록을 먼저 만들어 주세요.'],
    };
    const [code, msg] = map[prep?.error] || [400, '브리핑을 만들 수 없어요.'];
    return res.status(code).json({ ok: false, error: msg });
  }
  const items = Array.isArray(prep.items) ? prep.items : [];
  const prompt = buildBriefingPrompt(items);

  const deadline = Date.now() + 50000;
  let parsed = null;
  let usedModel = null;
  for (const model of MODELS) {
    const remaining = deadline - Date.now();
    if (remaining < 6000) break;
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          store: false,
          generationConfig: { temperature: 0.1, maxOutputTokens: 4096, response_mime_type: 'application/json' },
        }),
        signal: AbortSignal.timeout(remaining),
      });
      if (!r.ok) { console.warn(`[case-briefing] ${model} HTTP ${r.status}`); continue; }
      const data = await r.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) continue;
      parsed = JSON.parse(String(text).replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim());
      usedModel = model;
      break;
    } catch (e) {
      console.warn(`[case-briefing] ${model} failed`, e?.message);
    }
  }
  if (!parsed) return res.status(200).json({ ok: false, error: 'AI가 브리핑을 만들지 못했어요. 잠시 후 다시 시도해 주세요.' });

  const m = buildStatementMasker({});
  const sections = sanitizeBriefing(parsed, items.length, x => m.mask(x));
  if (briefingIsEmpty(sections)) return res.status(200).json({ ok: false, error: '근거가 붙은 내용을 만들지 못했어요. 다시 시도해 주세요.' });
  const sources = items.map(it => ({ id: it.id, at: it.at }));

  const { data: row, error: insErr } = await supabase.from('case_briefings').insert({
    office_id: officeId, workspace_key: workspaceKey || null, sales_lead_id: salesLeadId || null,
    version: prep.next_version, sections: { ...sections, sources }, source_transcript_ids: items.map(it => it.id),
    model: usedModel, created_by: user.id,
  }).select('id, version, created_at').single();
  if (insErr) return res.status(500).json({ ok: false, error: '브리핑을 저장하지 못했습니다.' });
  return res.status(200).json({ ok: true, id: row.id, version: row.version, createdAt: row.created_at, sections: { ...sections, sources } });
}
