// HWPX 를 앱 저장 자료 그대로 만들었을 때의 결함 (2027-01-01 한컴 렌더 점검에서 확인)
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { buildHwpx } from './hwpxBuilder';
import { courtFormEdits, FILLED_FORMS, type FilledFormCode } from './courtFormHwpx';
import { buildCourtFilingMasterData } from '../documents/courtFilingEngine';
import { appCase } from '../documents/__fixtures__/appCase';

vi.mock('../lawyer/officeProfile', () => ({ getOfficeProfile: () => ({ firmName: '', lawyerName: '', address: '', phone: '', fax: '', email: '' }) }));

const master = (n = 3) => {
  const { clientRequest, crmExt } = appCase(n);
  return buildCourtFilingMasterData(clientRequest, crmExt as any, '김변호');
};

async function fill(code: FilledFormCode, d = master()) {
  const tpl = fs.readFileSync(path.resolve('public', FILLED_FORMS[code].path.replace(/^\//, '')));
  const r = await buildHwpx(tpl, courtFormEdits(code, d, '9001011234567'));
  expect(r.missing).toEqual([]);
  const xml = await (await JSZip.loadAsync(r.bytes!)).file('Contents/section0.xml')!.async('string');
  const texts = [...xml.matchAll(/<hp:t(?:\s[^>]*)?>([\s\S]*?)<\/hp:t>/g)].map(m => m[1].replace(/<[^>]+>/g, ''));
  return { xml, texts, all: texts.join('') };
}

describe('앱 저장 자료 → HWPX', () => {
  it('사건번호를 겹쳐 쓰지 않는다', async () => {
    for (const code of ['D5113', 'D5114', 'D5110', 'POA'] as FilledFormCode[]) {
      const { all } = await fill(code);
      expect(all).toContain('2026개회10234');
      expect(all).not.toMatch(/\d{4}개회\d{4}개회/);
    }
  });

  it('재산목록·진술서 저장 자료가 들어간다', async () => {
    const assets = await fill('D5101');
    for (const s of ['TEST은행', 'TEST생명', '9,000,000', 'TEST증권']) expect(assets.all).toContain(s);
    const st = await fill('D5105');
    for (const s of ['TEST고등학교', '이전회사', '2012. 1. ~ 2018. 2.', 'ENDMARK', '10,000,000']) expect(st.all).toContain(s);
  });

  it('D5100: 우편번호 글을 지우지 않고, 금액·계좌는 밑줄 빈칸 안에, 문자알림 번호를 넣는다', async () => {
    const { texts, all } = await fill('D5100');
    expect(texts.filter(t => t.includes('우편번호:')).length).toBe(4);
    const at = (anchor: string, offset: number) => texts[texts.indexOf(anchor) + offset].trim();
    expect(at('개월간 월 ', -1)).toBe('36');
    expect(at('개월간 월 ', 1)).toBe('1,461,457');
    expect(at('은행 ', -1)).toBe('국민');
    expect(at('은행 ', 1)).toBe('123-456');
    expect(all).toContain('휴대전화번호: 010-1111-2222');
  });

  it('D5110: 변제기간·월 수입·생계비·부양가족·예정액표 머리를 채운다', async () => {
    const { all } = await fill('D5110');
    const flat = all.replace(/\s+/g, '');
    expect(flat).toContain('[2027]년[1]월[25]일부터[2029]년[12]월[25]일까지[36]개월간');
    expect(flat).toContain('받는월평균수입[3,000,000]원');
    expect(flat).toContain('총[1]명');
    expect(flat).toContain('월[1,538,543]원');
    expect(flat).toContain('2026개회10234호채무자홍길동');
  });

  it('D5106: 총합계 칸은 검정 작은 글씨 (빨간 큰 글씨면 금액이 두 줄로 꺾여 표가 밀린다)', async () => {
    const { xml } = await fill('D5106');
    const cell = xml.match(/<hp:tc\b(?:(?!<\/hp:tc>)[\s\S])*?<hp:cellAddr colAddr="1" rowAddr="0"/)![0];
    expect(cell).toContain('60,060,000원');
    expect(cell).toContain('charPrIDRef="44"');
    expect(cell).not.toContain('charPrIDRef="58"');
  });

  it('D5106: 주소·부속서류 칸의 문단을 유지한다 (한 문단에 몰면 글자가 겹친다)', async () => {
    const { texts } = await fill('D5106');
    expect(texts).toContain('(전화) 02-000-0000');
    expect(texts).toContain('(1)');
    expect(texts.some(t => t.includes('부속서류 (1)'))).toBe(false);
  });
});
