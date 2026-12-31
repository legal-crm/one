// 통합 부채증명서 — 참여 기관 찾기와 발급 트랙 판정 (순수 모듈)
// 트랙은 채권자가 아니라 채권 줄마다 정한다. 참여 기관이라도 보증·보험계약대출 등은 통합에서 빠진다.
import type { CertCategory, CertMethod, DebtCertificate, TrackReason } from './debtLedgerRules';
import { LISTED_AT_LAUNCH, SCHEDULED_LATER } from './integratedCertInstitutions';

export type { TrackReason };
export interface Institution { name: string; sector: string; status: 'listed' | 'scheduled' }
/** 통합어드민이 더한 값: 예정에서 참여로 바뀐 곳, 새로 참여한 곳 */
export interface InstitutionOverride { started?: string[]; added?: string[] }

const expand = (rows: ReadonlyArray<readonly [string, string]>, status: Institution['status']): Institution[] =>
  rows.flatMap(([sector, names]) => names.split(',').map(name => ({ name: name.trim(), sector, status })));

export const INTEGRATED_INSTITUTIONS: Institution[] = [...expand(LISTED_AT_LAUNCH, 'listed'), ...expand(SCHEDULED_LATER, 'scheduled')];

const normalize = (s: string) => String(s || '').replace(/주식회사|유한회사|\(주\)|\(유\)|㈜/g, '').replace(/[\s.·()]/g, '').toLowerCase();

/** 흔히 쓰는 이름 → 참여 목록 이름 */
const ALIASES: Record<string, string> = {
  kb국민은행: '국민은행', nh농협은행: '농협은행', nh농협: '농협은행', 농협: '농협은행', 농협카드: '농협은행', nh농협카드: '농협은행',
  ibk기업은행: '중소기업은행', 기업은행: '중소기업은행', sc제일은행: '한국스탠다드차타드은행', 제일은행: '한국스탠다드차타드은행', sc은행: '한국스탠다드차타드은행',
  산업은행: '한국산업은행', kdb산업은행: '한국산업은행', 씨티은행: '한국씨티은행', 대구은행: '아이엠뱅크', dgb대구은행: '아이엠뱅크', im뱅크: '아이엠뱅크',
  sh수협은행: '수협은행', bnk부산은행: '부산은행', bnk경남은행: '경남은행', jb전북은행: '전북은행',
  kb카드: 'KB국민카드', bc카드: '비씨카드',
  sbi저축은행: '에스비아이저축은행', ok저축은행: '오케이저축은행', jt저축은행: '제이티저축은행', jt친애저축은행: '제이티친애저축은행',
  db저축은행: '디비저축은행', nh저축은행: '엔에이치저축은행', dh저축은행: '디에이치저축은행', snt저축은행: '에스앤티저축은행',
  삼성생명: '삼성생명보험', 교보생명: '교보생명보험', 한화생명: '한화생명보험', 흥국생명: '흥국생명보험', 동양생명: '동양생명보험', 신한라이프: '신한라이프생명보험',
  abl생명: '에이비엘생명보험', 하나생명: '하나생명보험', 푸본현대생명: '푸본현대생명보험', nh농협생명: '농협생명보험', 농협생명: '농협생명보험',
  삼성화재: '삼성화재해상보험', 현대해상: '현대해상화재보험', db손해보험: '디비손해보험', db손보: '디비손해보험', 메리츠화재: '메리츠화재해상보험',
  한화손보: '한화손해보험', kb손보: 'KB손해보험', 흥국화재: '흥국화재해상보험', 롯데손보: '롯데손해보험', nh농협손해보험: '농협손해보험',
  jb우리캐피탈: '제이비우리캐피탈', bnk캐피탈: '비엔케이캐피탈', 농협캐피탈: '엔에이치농협캐피탈', nh농협캐피탈: '엔에이치농협캐피탈', nh캐피탈: '엔에이치농협캐피탈',
  mg캐피탈: '엠지캐피탈', m캐피탈: '엠지캐피탈', ok캐피탈: '오케이캐피탈', im캐피탈: '아이엠캐피탈', dgb캐피탈: '아이엠캐피탈',
  bmw파이낸셜: '비엠더블유파이낸셜서비스코리아', 벤츠파이낸셜: '메르세데스벤츠파이낸셜서비스코리아', 메르세데스벤츠파이낸셜: '메르세데스벤츠파이낸셜서비스코리아',
  rci파이낸셜: '알씨아이파이낸셜서비스코리아', 르노캐피탈: '알씨아이파이낸셜서비스코리아', 폭스바겐파이낸셜: '폭스바겐파이낸셜서비스코리아',
  토요타파이낸셜: '토요타파이낸셜서비스코리아', 도요타파이낸셜: '토요타파이낸셜서비스코리아',
  캠코: '한국자산관리공사', kamco: '한국자산관리공사', 서금원: '서민금융진흥원', 신복위: '신용회복위원회', 주택금융공사: '한국주택금융공사', 장학재단: '한국장학재단',
};

/** 지역 금고·조합은 참여 목록에 중앙회만 있다 */
const LOCAL_UNIONS: Array<[RegExp, string]> = [
  [/새마을금고/, '새마을금고중앙회'], [/신협|신용협동조합/, '신용협동조합중앙회'], [/산림조합/, '산림조합중앙회'],
  [/농업협동조합|농협$/, '농업협동조합중앙회'], [/수산업협동조합|수협$/, '수산업협동조합중앙회'],
];

const byName = new Map<string, Institution>();
INTEGRATED_INSTITUTIONS.forEach(i => {
  const k = normalize(i.name);
  const prev = byName.get(k);
  if (!prev || prev.status === 'scheduled') byName.set(k, i);
});

export function findInstitution(name: string, override?: InstitutionOverride): Institution | null {
  const raw = normalize(name);
  if (!raw) return null;
  const key = normalize(ALIASES[raw] || raw);
  const extra = [...(override?.started || []), ...(override?.added || [])].map(normalize);
  if (extra.includes(key) || extra.includes(raw)) return { name, sector: byName.get(key)?.sector || '추가', status: 'listed' };
  const hit = byName.get(key);
  if (hit) return hit;
  const union = LOCAL_UNIONS.find(([re]) => re.test(raw));
  return union ? byName.get(normalize(union[1])) || null : null;
}

const PUBLIC_CHARGE = /세무서|국세|지방세|[시군구]청$|건강보험|국민연금|근로복지|고용보험|산재|세관/;
const EXCLUDED_LOAN = /보험계약대출|약관대출|보험금\s*구상|신용거래|주식담보|통신|렌트|렌탈|리스|팩토링/;
const EXCLUDED_NAME = /증권|텔레콤|유플러스|통신|^kt$|렌탈|렌터카|렌트/;
const EXCLUDED_CATEGORY: CertCategory[] = ['guarantee', 'future_indemnity', 'undetermined'];

export function decideTrack(
  i: { creditorName: string; category?: CertCategory; loanType?: string }, override?: InstitutionOverride,
): { method: CertMethod; reason: TrackReason } {
  const name = normalize(i.creditorName);
  if (i.category === 'tax_priority' || PUBLIC_CHARGE.test(name)) return { method: 'client', reason: 'public_charge' };
  if ((i.category && EXCLUDED_CATEGORY.includes(i.category)) || EXCLUDED_LOAN.test(i.loanType || '')) return { method: 'agency', reason: 'excluded_claim' };
  const inst = findInstitution(i.creditorName, override);
  if (inst) return inst.status === 'listed' ? { method: 'integrated', reason: 'listed' } : { method: 'agency', reason: 'scheduled' };
  if (EXCLUDED_NAME.test(name)) return { method: 'agency', reason: 'excluded_claim' };
  return { method: 'agency', reason: 'not_listed' };
}

type Row = Pick<DebtCertificate, 'id' | 'creditorName' | 'method' | 'status' | 'category' | 'values'>;

/** 예전에 '대행사'로 넣은 줄 중 아직 요청 전이고 통합 대상인 것 */
export function switchableToIntegrated<T extends Row>(rows: T[], override?: InstitutionOverride): T[] {
  return rows.filter(r => r.method === 'agency' && r.status === 'pending'
    && decideTrack({ creditorName: r.creditorName, category: r.category, loanType: r.values.loanType }, override).method === 'integrated');
}

/** 올린 통합 증명서 파일을 아직 안 받은 통합 줄에 붙인다 */
export function integratedAttachPatches(
  rows: Array<Pick<DebtCertificate, 'id' | 'method' | 'status' | 'fileIds'>>, request: { id: string; fileIds: string[] }, today: string,
): Array<{ id: string; patch: Partial<DebtCertificate> }> {
  if (request.fileIds.length === 0) return [];
  return rows.filter(r => r.method === 'integrated' && (r.status === 'pending' || r.status === 'requested'))
    .map(r => ({ id: r.id, patch: { fileIds: Array.from(new Set([...r.fileIds, ...request.fileIds])), status: 'received' as const, receivedOn: today, integratedId: request.id, docType: '통합 부채증명서' } }));
}

/** 통합 대상 채권자에게는 발급 요청서를 보내지 않는다 (선임 통지서는 그대로) */
export function dispatchKindsFor<K extends string>(method: CertMethod, kinds: K[]): K[] {
  return method === 'integrated' ? kinds.filter(k => k !== 'debt_cert_request') : kinds;
}

/** 통합 · 개별(대행·사무소) · 직접(의뢰인·기타) */
export function trackGroups(rows: Array<{ method: CertMethod }>): { integrated: number; individual: number; self: number } {
  return rows.reduce((n, r) => {
    if (r.method === 'integrated') n.integrated += 1;
    else if (r.method === 'agency' || r.method === 'office') n.individual += 1;
    else n.self += 1;
    return n;
  }, { integrated: 0, individual: 0, self: 0 });
}
