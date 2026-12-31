// HWPX 를 앱 저장 자료 그대로 만들었을 때의 결함 (2027-01-01 한컴 렌더 점검에서 확인)
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { buildHwpx } from './hwpxBuilder';
import { courtFormEdits, FILLED_FORMS, type FilledFormCode } from './courtFormHwpx';
import { buildCourtFilingMasterData } from '../documents/courtFilingEngine';
import { appCase } from '../documents/__fixtures__/appCase';
import { POA_SCOPE_LINES } from './powerOfAttorneyScope';

vi.mock('../lawyer/officeProfile', () => ({ getOfficeProfile: () => ({ firmName: '', lawyerName: '', address: '', phone: '', fax: '', email: '' }) }));

const master = (n = 3) => {
  const { clientRequest, crmExt } = appCase(n);
  return buildCourtFilingMasterData(clientRequest, crmExt as any, '김변호');
};

async function fill(code: FilledFormCode, d = master()) {
  const tpl = fs.readFileSync(path.resolve('public', FILLED_FORMS[code].path.replace(/^\//, '')));
  const r = await buildHwpx(tpl, courtFormEdits(code, d, '9001011234567'));
  expect(r.missing).toEqual([]);
  const zip = await JSZip.loadAsync(r.bytes!);
  const xml = await zip.file('Contents/section0.xml')!.async('string');
  const head = await zip.file('Contents/header.xml')!.async('string');
  const texts = [...xml.matchAll(/<hp:t(?:\s[^>]*)?>([\s\S]*?)<\/hp:t>/g)].map(m => m[1].replace(/<[^>]+>/g, ''));
  return { xml, head, texts, all: texts.join('') };
}

/** 표 없는 양식의 본문 높이와 문단 높이 합 (문단 = 한 줄, 높이 = 글자 크기 × 줄 간격%). 단위 HWPUNIT */
function pageUse(xml: string, head: string) {
  const attr = (s: string, k: string) => Number(s.match(new RegExp(`\\b${k}="(\\d+)"`))![1]);
  const page = xml.match(/<hp:pagePr\b[^>]*>/)![0];
  const margin = xml.match(/<hp:pagePr\b[^>]*>\s*(<hp:margin\b[^>]*>)/)![1];
  const body = attr(page, 'height') - ['top', 'bottom', 'header', 'footer'].reduce((s, k) => s + attr(margin, k), 0);
  const size = (id: string) => attr(head.match(new RegExp(`<hh:charPr id="${id}" [^>]*>`))![0], 'height');
  const spacing = (id: string) => Number(head.match(new RegExp(`<hh:paraPr id="${id}"[\\s\\S]*?<hh:lineSpacing type="PERCENT" value="(\\d+)"`))![1]);
  const lines = [...xml.matchAll(/<hp:p\b(?:(?!<hp:p\b)[\s\S])*?<\/hp:p>/g)].map(([p]) => {
    const h = Math.max(...[...p.matchAll(/charPrIDRef="(\d+)"/g)].map(c => size(c[1])));
    return { h, pitch: h * spacing(p.match(/paraPrIDRef="(\d+)"/)![1]) / 100 };
  });
  const used = lines.slice(0, -1).reduce((s, l) => s + l.pitch, 0) + lines[lines.length - 1].h;
  return { body, used };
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

  it('위임장: 위임 권한을 한 줄씩 문단으로 넣는다', async () => {
    const { texts, all } = await fill('POA');
    for (const line of POA_SCOPE_LINES) expect(texts.some(t => t.trim() === line)).toBe(true);
    expect(all).not.toContain('담보권의 실행');
    expect(all).toContain('인감증명서 1부');
  });

  it('위임장: 긴 주소는 뜻 단위(쉼표, 없으면 띄어쓰기)에서 나눠 주소 칸에 맞춘다', async () => {
    const d = master();
    d.debtor.residentAddress = '경기도 남양주시 진접읍 해밀예당1로189번길 3, 2102동 301호(원일플로라아파트)';
    d.lawyer.address = '경기도 성남시 분당구 판교역로 235 에이치스퀘어 엔동 7층 시험빌딩 법무법인 시험 분사무소';
    const { xml } = await fill('POA', d);
    expect(xml).toContain(`해밀예당1로189번길 3,<hp:lineBreak/>${' '.repeat(36)}2102동`);
    expect(xml).toContain(`시험빌딩<hp:lineBreak/>${' '.repeat(16)}법무법인`);
    expect((await fill('POA')).xml).not.toContain('<hp:lineBreak/>');
  });

  it('위임장: 한 쪽에 들어간다 (주소 두 곳이 두 줄로 꺾여도)', async () => {
    const { xml, head } = await fill('POA');
    const { body, used } = pageUse(xml, head);
    expect(used + 2 * 2400).toBeLessThanOrEqual(body);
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
