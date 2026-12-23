// ============================================================
// SNS 채널 토큰 점검 (M-10 2차) — POST /api/generate-statement
//   { mode: 'mk-token-check' }  — pg_cron(pg_net) 매일 09:10 KST, 헤더 x-mykim-cron (vault 토큰)
//                                 또는 관리자(2단계 인증) '지금 점검' (Authorization)
//  * 토큰 값은 서버 환경변수에만 있고 응답·기록에 넣지 않는다. 기록은 설정 여부·성공 여부·짧은 사유만
//  * 만료일은 관리자가 관제센터 › 채널·연동에서 적는다(메타 장기 토큰은 보통 60일). 14일 안이면 '오늘 처리할 일'
// ============================================================
import { supabase, verifyAuth, isAdminWithMfa } from '../auth-middleware.js';

const GRAPH = 'https://graph.facebook.com/v21.0';

async function probe(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j?.id) return { ok: true, detail: '정상' };
    const code = j?.error?.code;
    const sub = j?.error?.error_subcode;
    if (code === 190) return { ok: false, detail: sub === 463 ? '토큰 만료' : '토큰이 유효하지 않음' };
    return { ok: false, detail: `응답 오류 (${r.status}${code ? `, 코드 ${code}` : ''})` };
  } catch (e) {
    return { ok: false, detail: e?.name === 'TimeoutError' ? '응답 시간 초과' : '연결 실패' };
  }
}

export async function checkChannelTokens() {
  const out = {};
  const tUid = process.env.THREADS_USER_ID;
  const tTok = process.env.THREADS_ACCESS_TOKEN;
  out.threads = tUid && tTok
    ? { configured: true, ...(await probe(`https://graph.threads.net/v1.0/${encodeURIComponent(tUid)}?fields=id&access_token=${encodeURIComponent(tTok)}`)) }
    : { configured: false, ok: null, detail: '서버에 키 없음' };
  const pId = process.env.META_PAGE_ID;
  const pTok = process.env.META_PAGE_ACCESS_TOKEN;
  out.facebook = pId && pTok
    ? { configured: true, ...(await probe(`${GRAPH}/${encodeURIComponent(pId)}?fields=id&access_token=${encodeURIComponent(pTok)}`)) }
    : { configured: false, ok: null, detail: '서버에 키 없음' };
  for (const [channel, r] of Object.entries(out)) {
    await supabase.rpc('marketing_record_token_check', { p_channel: channel, p_configured: r.configured, p_ok: r.ok === true, p_detail: r.detail });
  }
  return out;
}

export async function handleMarketingTokenCheck(req, res) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(500).json({ ok: false, error: 'server key missing' });
  const cron = String(req.headers['x-mykim-cron'] || '');
  if (cron) {
    const { data: okToken, error } = await supabase.rpc('check_cron_token', { p_token: cron });
    if (error || okToken !== true) return res.status(401).json({ ok: false, error: 'unauthorized' });
  } else {
    let user = null;
    try { user = await verifyAuth(req); } catch { user = null; }
    if (!user || !isAdminWithMfa(req, user)) return res.status(403).json({ ok: false, error: '관리자(2단계 인증 완료)만 사용할 수 있습니다.' });
  }
  const channels = await checkChannelTokens();
  return res.status(200).json({ ok: true, channels });
}
