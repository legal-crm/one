// ============================================================
// 지역 수요 보고서 집계 (NF-15, 20261101005800)
// '변호사 찾기'에서 지역 칩으로 목록을 본 수와 변호사 프로필을 연 수만 서버에 더한다.
//   보내는 값: 종류 + 지역 칩 이름 또는 변호사 ID (서버가 그 변호사의 지역 칸을 찾음)
//   보내지 않는 값: 검색어·기기·로그인 정보·개인정보 (서버 표에는 날짜 × 지역 숫자만 남는다)
// 한 번 페이지를 연 동안 같은 지역·같은 변호사는 한 번만 센다. 실패는 화면에 알리지 않는다(집계 보조 기능).
// ============================================================
import { supabase, isSupabaseConfigured } from '../../supabaseClient';

type DirectoryEvent = { kind: 'region_view'; region: string } | { kind: 'profile_open'; lawyer_id: string };

let queue: DirectoryEvent[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
const seen = new Set<string>();

function flushSoon() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = undefined;
    const batch = queue.slice(0, 20);
    queue = queue.slice(20);
    if (batch.length) void supabase.rpc('record_directory_events', { p_events: batch }).then(() => undefined, () => undefined);
    if (queue.length) flushSoon();
  }, 3000);
}

/** 지역 칩으로 목록을 봤을 때 ('전체'는 세지 않는다) */
export function trackDirectoryRegionView(region: string) {
  if (!isSupabaseConfigured || !region || region === '전체') return;
  const key = `region:${region}`;
  if (seen.has(key)) return;
  seen.add(key);
  queue.push({ kind: 'region_view', region });
  flushSoon();
}

/** 변호사 프로필을 열었을 때 */
export function trackDirectoryProfileOpen(lawyerId: string) {
  if (!isSupabaseConfigured || !lawyerId) return;
  const key = `profile:${lawyerId}`;
  if (seen.has(key)) return;
  seen.add(key);
  queue.push({ kind: 'profile_open', lawyer_id: lawyerId });
  flushSoon();
}

export interface RegionDemandRow {
  region: string;
  regionViews: number;
  profileOpens: number;
  publicLawyers: number;
  adLawyers: number;
}

/** 통합어드민 보고서 (관리자 2단계 인증, 최대 366일) */
export async function loadRegionDemand(from: string, to: string): Promise<{ ok: true; rows: RegionDemandRow[] } | { ok: false; message: string }> {
  if (!isSupabaseConfigured) return { ok: false, message: '서버 설정이 없어 불러올 수 없어요.' };
  const { data, error } = await supabase.rpc('admin_region_demand', { p_from: from, p_to: to });
  if (error) {
    if (/admin only/i.test(error.message)) return { ok: false, message: '관리자(2단계 인증)만 볼 수 있어요.' };
    if (/invalid period/i.test(error.message)) return { ok: false, message: '기간은 1년(366일) 안으로 골라 주세요.' };
    return { ok: false, message: '보고서를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.' };
  }
  const rows = (Array.isArray(data) ? data : []).map((r: any) => ({
    region: String(r.region),
    regionViews: Number(r.region_views) || 0,
    profileOpens: Number(r.profile_opens) || 0,
    publicLawyers: Number(r.public_lawyers) || 0,
    adLawyers: Number(r.ad_lawyers) || 0,
  }));
  return { ok: true, rows };
}

/** 변호사 1명당 프로필 열기 (공개 변호사가 없으면 null) — 변호사가 적은데 찾는 사람이 많은 지역을 보기 위한 참고값 */
export function opensPerLawyer(row: Pick<RegionDemandRow, 'profileOpens' | 'publicLawyers'>): number | null {
  if (!row.publicLawyers) return null;
  return Math.round((row.profileOpens / row.publicLawyers) * 10) / 10;
}
