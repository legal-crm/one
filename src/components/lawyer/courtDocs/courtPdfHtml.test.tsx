// 화면 서식기 · 묶음 PDF 가 함께 쓰는 서식의 내용 (2027-01-01 PDF 점검에서 확인한 결함)
import { describe, it, expect, vi } from 'vitest';
import { renderCourtForms, wrapCourtFormHtml, SLOT_FORMS, type CourtFormKey } from './courtPdfHtml';
import { buildCourtMaster } from '../../../services/documents/courtFilingDraft';
import { appCase } from '../../../services/documents/__fixtures__/appCase';
import { POA_SCOPE_ITEMS } from '../../../services/court/powerOfAttorneyScope';

vi.mock('../../../services/lawyer/officeProfile', () => ({ getOfficeProfile: () => ({ firmName: '', lawyerName: '', address: '', phone: '', fax: '', email: '' }) }));

const master = (n = 3, longStory = false) => {
  const { clientRequest, crmExt } = appCase(n, longStory);
  return buildCourtMaster({ clientRequest, crmExt: crmExt as any, lawyerName: '김변호', residentNumber: '900101-1234567' });
};
const textOf = async (keys: CourtFormKey[], d = master()) =>
  (await renderCourtForms(keys, d)).replace(/<br\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, '');

describe('위임장', () => {
  it('위쪽 대리인 칸에는 변호사, 아래 위임인 칸에는 의뢰인 이름이 있다', async () => {
    const t = await textOf(['poa']);
    const [agent, principal] = t.split('본인은위사람을대리인으로');
    expect(agent).toContain('시험법률사무소변호사김변호');
    expect(agent).not.toContain('홍길동');
    expect(principal).toMatch(/위임인홍길동/);
    expect(principal).toContain('900101-1234567');
  });
});

describe('위임장 위임 권한', () => {
  it('특별수권을 포함한 8개 항목이 있고 담보권 실행은 없다', async () => {
    const t = await textOf(['poa']);
    for (const item of POA_SCOPE_ITEMS) expect(t).toContain(item.replace(/\s+/g, ''));
    expect(POA_SCOPE_ITEMS).toHaveLength(8);
    expect(t).toContain('즉시항고');
    expect(t).not.toContain('담보권의실행');
    // 손으로 적던 빈 괄호 줄은 목록이 대신한다
    expect(t).not.toContain('()');
  });
});

describe('채무자 주소', () => {
  it('위임장·중지명령·금지명령은 한글 파일처럼 주민등록 주소를 쓴다 (현주소와 다를 때)', async () => {
    for (const key of ['poa', 'stay', 'prohibition'] as CourtFormKey[]) {
      const t = await textOf([key]);
      expect(t).toContain('경기시험시1');
      expect(t).not.toContain('현주소2');
    }
  });
});

describe('중지명령 · 금지명령', () => {
  it('신청인 이름과 주민등록번호, 서명란 이름이 있다', async () => {
    for (const key of ['stay', 'prohibition'] as CourtFormKey[]) {
      const t = await textOf([key]);
      expect(t).toContain('900101-1234567');
      expect(t).toMatch(/신청인\(채무자\)홍길동\(서명또는날인\)/);
    }
    expect(await textOf(['stay'])).toMatch(/신청인성명:홍길동/);
  });
});

describe('변제계획안', () => {
  it("'현재가치' 칸에는 총액이 아니라 현재가치", async () => {
    const t = await textOf(['plan']);
    expect(t).toMatch(/총변제액의현재가치신청인의재산\(청산가치\)49,000,000원8,300,000원/);
  });
  it('현재가치가 없으면 비우고 판정 문장도 쓰지 않는다', async () => {
    const d = master();
    d.repaymentSummary.presentValue = undefined;
    const t = await textOf(['plan'], d);
    expect(t).not.toContain('청산가치보장의원칙을충족');
  });
});

describe('저장 자료가 서식에 나온다', () => {
  it('재산목록 · 진술서', async () => {
    const a = await textOf(['assets']);
    for (const s of ['TEST은행', 'TEST생명', 'TEST증권', '9,000,000', '8,300,000']) expect(a).toContain(s);
    const s = await textOf(['statement']);
    for (const x of ['TEST고등학교', '시험회사', '이전회사', 'ENDMARK', '10,000,000', '☑㉢']) expect(s).toContain(x);
  });
  it('수입: 급여명세 표가 없으면 변제계획의 월 수입', async () => {
    const t = await textOf(['income']);
    expect(t).toContain('36,000,000');
    expect(t).not.toContain('월평균수입(0÷12)');
  });
});

describe('표지 · 법원명 · 담보 표기', () => {
  it('표지의 인지대·송달료는 공용 계산값 (묶음·화면이 같다)', async () => {
    const d = master();
    const t = await textOf(['cover'], d);
    expect(t).toContain(`${d.fees.totalStamp.toLocaleString('ko-KR')}원`);
    expect(t).toContain('전자소송10%감액');
    expect(t).toContain(`${d.fees.totalServiceFee.toLocaleString('ko-KR')}원`);
    expect(t).toContain('5,640원');
  });
  it('법원이 비면 서울회생법원을 지어 넣지 않는다', async () => {
    const d = master();
    d.court.courtName = '';
    const t = await textOf(['cover', 'evidence', 'service'], d);
    expect(t).not.toContain('서울회생법원');
  });
  it('채권자가 없으면 표지 금액을 비운다', async () => {
    const d = master();
    d.creditors = [];
    const t = await textOf(['cover'], d);
    expect(t).not.toContain('채권자10명');
    expect(t).not.toMatch(/송달료[\d,]+원/);
  });
  it('채권자 전화번호(저장 필드 phone)가 나온다', async () => {
    expect(await textOf(['creditors'])).toContain('02-000-0000');
  });
  it('수입지출: 해당하는 생계비 칸만 채운다', async () => {
    const t = await textOf(['income']);
    expect(t.match(/1,538,543/g)?.length).toBeGreaterThanOrEqual(1);
    const [, above] = t.split('100분의60을초과하는경우');
    expect(above.split('III.')[0]).not.toContain('1,538,543');
  });
  it('담보 내용은 내부 값이 아니라 한글', async () => {
    const d = master();
    d.creditors = [{ ...d.creditors[0], isSecured: true, securedCollateralType: 'REAL_ESTATE', securedRightType: 'mortgage_max' } as any];
    const t = await textOf(['creditors'], d);
    expect(t).toContain('근저당권·부동산');
    expect(t).not.toContain('REAL_ESTATE');
  });
});

describe('묶음 PDF 서식', () => {
  it('채권자 17명이 모두 있고 부속서류는 해당 채권자만', async () => {
    const t = await textOf(SLOT_FORMS.R03, master(17));
    for (let i = 1; i <= 17; i++) expect(t).toContain(`TEST채권자${i}`);
    expect(t).not.toContain('부속서류(1,2,3)');
    expect(t).toContain('2026.09.30');
  });
  it('긴 진술서가 잘리지 않고 변제일은 저장한 날', async () => {
    expect(await textOf(SLOT_FORMS.R09, master(3, true))).toContain('ENDMARK');
    const petition = await textOf(SLOT_FORMS.R00);
    expect(petition).toContain('2027.1.25.');
    expect(petition).toContain('매월25일');
    expect(petition).not.toContain('매월10일');
  });
  it('변제계획 칸에는 변제예정액표도 들어 있다', async () => {
    expect(SLOT_FORMS.R10).toEqual(['plan', 'schedule']);
  });
  it('인쇄 규칙: 쪽 여백은 @page 로 주고 쪽 높이를 고정하지 않는다', () => {
    const html = wrapCourtFormHtml('<div class="court-page">x</div>', '시험', '.a{color:red}');
    expect(html).toContain('@page');
    expect(html).toContain('min-height: 0 !important');
    expect(html).toContain('.a{color:red}');
  });
});
