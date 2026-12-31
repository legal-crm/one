// 부채증명 장부에 붙인 파일을 접수 묶음에 넣는 순수 모듈
import type { DebtCertificate } from './debtLedgerRules';

export interface CertStoredFile { id: string; name: string; storagePath: string; mimeType?: string }
export interface BundleCertFile { name: string; storagePath: string; mimeType?: string }

/** 채권번호 순서로, 여러 줄이 함께 쓰는 파일(통합 증명서)은 한 번만. 이름은 묶음 분류 키워드에 걸리게 붙인다 */
export function certificateBundleFiles(
  rows: Array<Pick<DebtCertificate, 'seq' | 'creditorName' | 'fileIds'>>, files: CertStoredFile[],
): BundleCertFile[] {
  const byId = new Map(files.map(f => [f.id, f]));
  const seen = new Set<string>();
  const out: BundleCertFile[] = [];
  [...rows].sort((a, b) => a.seq - b.seq).forEach(r => {
    r.fileIds.forEach(id => {
      const f = byId.get(id);
      if (!f || seen.has(f.storagePath)) return;
      seen.add(f.storagePath);
      out.push({ name: `부채증명서_${String(r.seq).padStart(2, '0')}_${r.creditorName}_${f.name}`, storagePath: f.storagePath, mimeType: f.mimeType });
    });
  });
  return out;
}

/** 채권자목록 소명자료 칸(회생 R04·파산 B05)에 더한다. 넣을 것이 없으면 받은 배열을 그대로 돌려준다 */
export function addCertificateFiles<S extends { code: string; status: string; file?: any; files?: any[] }>(
  slots: S[], files: BundleCertFile[], isBankruptcy: boolean,
): S[] {
  const code = isBankruptcy ? 'B05' : 'R04';
  const target = slots.find(s => s.code === code);
  if (!target) return slots;
  const current = target.files || (target.file ? [target.file] : []);
  const have = new Set(current.map((f: any) => f.storagePath).filter(Boolean));
  const added = files.filter(f => !have.has(f.storagePath));
  if (added.length === 0) return slots;
  const next = [...current, ...added];
  return slots.map(s => (s === target ? { ...s, status: 'READY', files: next, file: next[0] } : s));
}
