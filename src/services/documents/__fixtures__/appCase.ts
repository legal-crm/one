// 테스트 전용 자료: 앱이 실제로 저장하는 모양(상담 + CRM 확장) 그대로. 값은 모두 가짜.
// (손으로 만든 CourtFilingMasterData 로 시험하면 저장 → 서식 연결 결함이 드러나지 않는다)

export function appCase(creditorCount = 3, longStory = false): { clientRequest: any; crmExt: any } {
  // 채권액은 총 변제예정액보다 크게 (실제 회생처럼 일부 변제)
  const unit = creditorCount > 5 ? 1_000_000 : 10_000_000;
  const principalSum = unit * (creditorCount * (creditorCount + 1)) / 2;
  const creditors = Array.from({ length: creditorCount }, (_, k) => {
    const i = k + 1;
    const monthly = Math.round((1_461_457 * unit * i) / principalSum);
    return {
      id: `c${i}`, creditorNumber: i, displayNumber: String(i), name: `TEST채권자${i}`, principal: unit * i, interest: 10_000 * i,
      address: '서울 시험구 시험로 1', phone: '02-000-0000', claimCause: '대여금', claimContent: `${i}번 채권 내용`,
      baseDate: '2026-09-30', borrowedDate: '2024-03-02', isSecured: i === 1, allocationRatio: 1 / creditorCount,
      monthlyRepayment: monthly, totalRepayment: monthly * 36, repaymentRate: Math.round((monthly * 36 * 1000) / (unit * i)) / 10,
    };
  });
  const paragraph = (p: number) => Array.from({ length: longStory ? 9 : 1 }, (_, n) =>
    `TEST 진술 ${p}단락 ${n + 1}번째 문장입니다. 생활비가 부족해 대출을 받았고 이후 상환이 어려워졌습니다. `).join('');

  const clientRequest = {
    id: 't1', clientName: '홍길동', phone: '010-1111-2222', court: '수원회생법원', createdAt: '2026-10-01',
    financialProfile: { income: 300, dependents: 0, assetsTotal: 1090, companyName: '상담회사', debts: [] },
  };

  const crmExt = {
    crmStatus: 'filing', documents: [], notes: [], activities: [], lastActivityAt: '2026-10-01',
    courtCase: { courtName: '수원회생법원', caseNumber: '2026개회10234', caseType: '개인회생' },
    repaymentPlan: {
      months: 36, creditors, firstRepaymentDate: '2027. 1. 25.',
      calculatedLiving: { baseLivingExpense: 1_538_543, totalAdditionalExpense: 0, actualDisposableIncome: 1_461_457 },
      incomeExpense: { monthlyNetIncome: 3_000_000, householdSize: 1, trusteeType: 'INTERNAL' },
      monthlyRepaymentTotal: 1_461_457, totalRepaymentAmount: 52_612_452, totalLiquidationValue: 8_300_000, presentValue: 49_000_000,
      totalRepaymentRate: Math.round((52_612_452 / principalSum) * 1000) / 10, totalDebt: creditors.reduce((s, c) => s + c.principal + c.interest, 0), satisfiesMinimumRepayment: true,
      debtGrowthReasons: ['생활비 부족'],
    },
    courtStatement: {
      id: 's1', clientId: 't1', caseType: 'rehab', courtName: '수원회생법원', applicantName: '홍길동', applicantAddress: '경기 시험시 1',
      applicantPhone: '010-1111-2222', applicantRrnMasked: '', finalEducation: '2005. 2. TEST고등학교 졸업',
      jobHistories: [
        { period: '2018. 3. ~ 현재', companyName: '시험회사', position: '사원', reasonForLeaving: '' },
        { period: '2012. 1. ~ 2018. 2.', companyName: '이전회사', position: '주임', reasonForLeaving: '이직' },
      ],
      pastHistory: { hasPastCase: false },
      residence: { residenceType: 'RENT_LEASE', residenceTypeLabel: '임차(전월세) 주택', deposit: 10_000_000, monthlyRent: 400_000, ownerName: '박임대', ownerRelation: '' },
      story: { initialCauseKeywords: ['사기'], initialCauseDetail: paragraph(1), growthProcessDetail: paragraph(2), insolvencyTriggerDetail: paragraph(3), resolutionAndApology: `${paragraph(4)}진술마지막문장ENDMARK.` },
      status: 'lawyer_reviewed',
    },
    propertyListD5102: {
      id: 'p1', clientId: 't1', clientName: '홍길동', baseDate: '2026-10-01',
      realEstates: [], vehicles: [],
      leaseDeposits: [{ id: 'l1', type: 'x', address: '경기 시험시 1', depositAmount: 10_000_000, unpaidRent: 1_000_000, pledgeLoanAmount: 0, region: 'OTHER', statutoryExemption: 2_000_000, liquidationValue: 7_000_000, leaseType: 'housing', hasFixedDate: true }],
      insurances: [{ id: 'i1', companyName: 'TEST생명', policyName: '종신보험', policyNumber: 'P-1', isSecurityInsurance: true, surrenderValue: 3_000_000, policyLoanBalance: 0, statutoryDeduction: 2_500_000, liquidationValue: 500_000 }],
      severances: [{ id: 'v1', workplaceName: '시험회사', isRetirementPension: false, expectedAmount: 1_000_000, statutoryDeduction: 500_000, liquidationValue: 500_000 }],
      financialAssets: [
        { id: 'f1', category: 'cash', institutionName: '현금', description: '', marketValue: 100_000, statutoryDeduction: 0, liquidationValue: 100_000 },
        { id: 'f2', category: 'deposit', institutionName: 'TEST은행', description: '111-222', marketValue: 500_000, statutoryDeduction: 500_000, liquidationValue: 0 },
        { id: 'f3', category: 'stock', institutionName: 'TEST증권', description: '주식', marketValue: 200_000, statutoryDeduction: 0, liquidationValue: 200_000 },
      ],
      totalMarketValue: 14_800_000, totalEncumbrance: 1_000_000, totalStatutoryDeduction: 5_500_000, totalLiquidationValue: 8_300_000,
      isCompleted: true, updatedAt: '2026-10-01',
    },
    petitionInfo: {
      clientName: '홍길동', lawyerName: '김변호', firmName: '시험법률사무소', firmAddress: '서울 시험구 2', firmPhone: '02-111-2222', firmFax: '02-111-2223', firmEmail: 'test@example.test',
      residentAddress: '경기 시험시 1', currentAddress: '경기 시험시 현주소 2', tel: '031-000-0000', companyName: '시험회사', companyAddress: '경기 시험시 공단 3',
      incomeType: 'salary', servicePlaceType: 'firm', servicePlaceAddress: '서울 시험구 2', serviceRecipient: '변호사 김변호', refundBank: '국민', refundAccount: '123-456',
    },
    stayCases: [{ id: 'st1', creditorName: 'TEST채권자1', courtName: '수원지방법원', caseNumber: '2026타채100', caseType: '채권압류및추심' }],
  };

  return { clientRequest, crmExt };
}
