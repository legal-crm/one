import { describe, expect, it } from 'vitest';
import { addCertificateFiles, certificateBundleFiles } from './certificateBundle';

const stored = [
  { id: 'f1', name: '통합.pdf', storagePath: 'o/k/client/f1.pdf', mimeType: 'application/pdf' },
  { id: 'f2', name: 'scan.pdf', storagePath: 'o/k/office/f2.pdf' },
];
const rows = [
  { seq: 3, creditorName: 'TEST대부', fileIds: ['f2'] },
  { seq: 1, creditorName: 'TEST은행', fileIds: ['f1'] },
  { seq: 2, creditorName: 'TEST카드', fileIds: ['f1'] },
];
const slot = (code: string, files: any[] = []) => ({ code, status: files.length ? 'READY' : 'MISSING', files, file: files[0] });

describe('부채증명 장부 파일을 접수 묶음에 넣기', () => {
  it('여러 줄이 함께 쓰는 파일은 한 번만, 채권번호 순서로, 이름에 채권자를 적는다', () => {
    expect(certificateBundleFiles(rows, stored)).toEqual([
      { name: '부채증명서_01_TEST은행_통합.pdf', storagePath: 'o/k/client/f1.pdf', mimeType: 'application/pdf' },
      { name: '부채증명서_03_TEST대부_scan.pdf', storagePath: 'o/k/office/f2.pdf', mimeType: undefined },
    ]);
  });

  it('지워진 파일 ID는 건너뛴다', () => {
    expect(certificateBundleFiles([{ seq: 1, creditorName: 'TEST은행', fileIds: ['gone'] }], stored)).toEqual([]);
  });

  it('회생은 R04, 파산은 B05 칸에 넣고 준비됨으로 바꾼다', () => {
    const files = certificateBundleFiles(rows, stored);
    const rehab = addCertificateFiles([slot('R04'), slot('R05')], files, false);
    expect(rehab[0].status).toBe('READY');
    expect(rehab[0].files).toHaveLength(2);
    expect(rehab[0].file).toEqual(files[0]);
    expect(rehab[1].files).toHaveLength(0);
    const bankruptcy = addCertificateFiles([slot('B05'), slot('R04')], files, true);
    expect(bankruptcy[0].files).toHaveLength(2);
    expect(bankruptcy[1].files).toHaveLength(0);
  });

  it('이미 칸에 있는 파일은 다시 넣지 않고, 넣을 것이 없으면 칸을 그대로 둔다', () => {
    const files = certificateBundleFiles(rows, stored);
    const once = addCertificateFiles([slot('R04', [files[0]])], files, false);
    expect(once[0].files).toHaveLength(2);
    const twice = addCertificateFiles(once, files, false);
    expect(twice).toBe(once);
    const empty = [slot('R04')];
    expect(addCertificateFiles(empty, [], false)).toBe(empty);
  });
});
