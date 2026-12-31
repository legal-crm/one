
import type { CourtFilingMasterData, MonthlyIncomeLedgerRow } from '../../../../services/documents/courtFilingEngine';
import { F } from './CourtField';

// MonthlyIncomeLedgerRow 실제 필드 기준 월별 합계 (이전: 존재하지 않는 baseIncome/totalDeduction/netIncome 참조로 빈칸 출력)
const rowIncome = (r: MonthlyIncomeLedgerRow): number => (r.baseSalary || 0) + (r.bonus || 0);
const rowDeduction = (r: MonthlyIncomeLedgerRow): number =>
  (r.incomeTax || 0) + (r.localTax || 0) + (r.healthInsurance || 0) + (r.nationalPension || 0) + (r.employmentInsurance || 0) + (r.longTermCare || 0);
const fmtRow = (r: MonthlyIncomeLedgerRow | undefined, pick: (row: MonthlyIncomeLedgerRow) => number): string =>
  r ? (pick(r)?.toLocaleString('ko-KR') || '') : '';

interface CourtFormProps {
  data: CourtFilingMasterData;
  isEditable?: boolean;
}

export const IncomeExpenseFormD5103: React.FC<CourtFormProps> = ({ data, isEditable }) => {
  const { debtor, repaymentSummary, monthlyLedger, ledgerTotals } = data;

  // 급여 명세표가 없으면 변제계획의 월 수입 (이전: 0원)
  const monthlyIncome = ledgerTotals.monthlyAverageIncome || repaymentSummary.monthlyNetIncome || 0;
  const annualIncome = ledgerTotals.annualNetIncome || monthlyIncome * 12;
  const hasLedger = monthlyLedger.length > 0;
  // 해당하는 칸만 채운다 (HWPX와 같은 기준: 추가 생계비가 있으면 60% 초과)
  const isAbove60 = (repaymentSummary.additionalLivingCost || 0) > 0;
  const isBelow60 = !isAbove60;
  const living = (repaymentSummary.monthlyLivingCost || 0) + (repaymentSummary.additionalLivingCost || 0);
  const median = repaymentSummary.medianIncomeAmount || 0;
  const ratio = median > 0 ? ((living / median) * 100).toFixed(1) : '';
  const num = (v: number | string) => (v === '' || v === 0 ? '      ' : typeof v === 'number' ? v.toLocaleString('ko-KR') : v);

  return (
    <>
      <div className="court-page bg-white pt-[170px] pb-[113px] px-[76px] w-[210mm] min-w-[210mm] max-w-[210mm] min-h-[297mm] mx-auto text-black font-serif text-[16px] leading-[2.0] box-border shadow-lg print:shadow-none print:border-none" style={{ pageBreakAfter: 'always' }}>
        <h1 className="text-center text-[24px] font-bold mb-8">[신청서 첨부서류 3]<br/>수입 및 지출에 관한 목록</h1>
        
        <div className="flex justify-between items-end mb-2">
          <h2 className="text-[18px] font-bold">I. 현재의 수입 목록</h2>
          <span className="text-[14px]">(단위: 원)</span>
        </div>
        
        <table className="w-full border-collapse border border-black text-[14px] mb-8 text-center">
          <tbody>
            <tr>
              <td className="border border-black font-semibold p-2" rowSpan={2} colSpan={1}>수입 상황</td>
              <td className="border border-black font-semibold p-2" colSpan={2}>자영(상호)</td>
              <td className="border border-black font-semibold p-2" colSpan={2}>고용(직장명)</td>
            </tr>
            <tr>
              <td className="border border-black p-2" colSpan={2}>{debtor.employmentType === '영업소득자' ? debtor.workplaceName : ''}</td>
              <td className="border border-black p-2" colSpan={2}>{debtor.employmentType === '급여소득자' ? debtor.workplaceName : ''}</td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-2">업종</td>
              <td className="border border-black p-2" colSpan={2}></td>
              <td className="border border-black font-semibold p-2">직위</td>
              <td className="border border-black p-2"><F k="debtor.jobTitle">{debtor.jobTitle}</F></td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-2">종사 경력</td>
              <td className="border border-black p-2" colSpan={4}><F k="debtor.tenureYearsMonths">{debtor.tenureYearsMonths}</F></td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-2">근무 기간</td>
              <td className="border border-black p-2" colSpan={4}></td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-2">명목</td>
              <td className="border border-black font-semibold p-2">기간 구분</td>
              <td className="border border-black font-semibold p-2">금액</td>
              <td className="border border-black font-semibold p-2">연간 환산 금액</td>
              <td className="border border-black font-semibold p-2">압류, 가압류 등 유무</td>
            </tr>
            <tr>
              <td className="border border-black p-2">급여</td>
              <td className="border border-black p-2">월간</td>
              <td className="border border-black p-2 text-right">{(monthlyIncome).toLocaleString('ko-KR')}</td>
              <td className="border border-black p-2 text-right">{(annualIncome).toLocaleString('ko-KR')}</td>
              <td className="border border-black p-2">{repaymentSummary.hasGarnishment ? '있음' : '없음'}</td>
            </tr>
            <tr>
              <td className="border border-black p-2">상여금 등</td>
              <td className="border border-black p-2">연간</td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-2" colSpan={2}>연 수입</td>
              <td className="border border-black p-2 text-right" colSpan={3}>{(annualIncome).toLocaleString('ko-KR')}원</td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-2" colSpan={2}>월 평균 수입 ( {(annualIncome).toLocaleString('ko-KR')} ÷ 12 )</td>
              <td className="border border-black p-2 text-right" colSpan={3}>{(monthlyIncome).toLocaleString('ko-KR')}원</td>
            </tr>
          </tbody>
        </table>

        <h2 className="text-[18px] font-bold mb-2">II. 변제 계획 수행 시의 예상 지출 목록 <span className="text-[14px] font-normal">(해당란에 ☑ 표시)</span></h2>
        <div className="border border-black p-4 mb-8 text-[15px]">
          <div className="mb-4">
            <span>{isBelow60 ? '☑' : '☐'} 채무자가 예상하는 생계비가 보건복지부 공표 기준 중위소득의 100분의 60 이하인 경우</span>
            <div className="ml-6 mt-1">
              보건복지부 공표 ({num(isBelow60 ? repaymentSummary.householdSize : '')})인 가구 기준 중위소득 ({num(isBelow60 ? median : '')})원의 약 ({num(isBelow60 ? ratio : '')})%인 ({num(isBelow60 ? living : '')})원을 지출할 것으로 예상됩니다.
            </div>
          </div>
          <div>
            <span>{isAbove60 ? '☑' : '☐'} 채무자가 예상하는 생계비가 보건복지부 공표 기준 중위소득의 100분의 60을 초과하는 경우</span>
            <div className="ml-6 mt-1">
              보건복지부 공표 ({num(isAbove60 ? repaymentSummary.householdSize : '')})인 가구 기준 중위소득 ({num(isAbove60 ? median : '')})원의 약 ({num(isAbove60 ? ratio : '')})%인 ({num(isAbove60 ? living : '')})원을 지출할 것으로 예상됩니다(뒷면 표에 내역과 사유를 상세히 기재하십시오).
            </div>
          </div>
        </div>

        <h2 className="text-[18px] font-bold mb-2">III. 가족관계</h2>
        <table className="w-full border-collapse border border-black text-[14px] text-center">
          <thead>
            <tr>
              <th className="border border-black font-semibold p-2 w-[10%]">관계</th>
              <th className="border border-black font-semibold p-2 w-[15%]">성명</th>
              <th className="border border-black font-semibold p-2 w-[10%]">연령</th>
              <th className="border border-black font-semibold p-2 w-[20%]">동거 여부 및 기간</th>
              <th className="border border-black font-semibold p-2 w-[15%]">직업</th>
              <th className="border border-black font-semibold p-2 w-[10%]">월 수입</th>
              <th className="border border-black font-semibold p-2 w-[10%]">재산 총액</th>
              <th className="border border-black font-semibold p-2 w-[10%]">부양 유무</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black p-2 h-10"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
            </tr>
            <tr>
              <td className="border border-black p-2 h-10"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
            </tr>
            <tr>
              <td className="border border-black p-2 h-10"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2"></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="court-page bg-white pt-[120px] pb-[80px] px-[40px] w-[210mm] min-w-[210mm] max-w-[210mm] min-h-[297mm] mx-auto text-black font-serif text-[14px] leading-[1.6] overflow-hidden box-border shadow-lg print:shadow-none print:border-none" style={{ pageBreakAfter: 'always' }}>
        <h1 className="text-center text-[18px] font-bold mb-4">[별지] 월평균소득 산출 내역서</h1>
        <p className="text-center text-xs mb-3">(단위 : 원)</p>
        
        <table className="w-full border-collapse border border-black text-xs mb-6 text-center" style={{ tableLayout: 'fixed' }}>
          <thead>
            <tr>
              <th className="border border-black font-semibold p-1 w-[8%]">소득내용</th>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => (
                <th key={`month-header-${m}`} className="border border-black font-semibold p-1">{m}월</th>
              ))}
              <th className="border border-black font-semibold p-1 w-[10%]">합계</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black font-semibold p-1">기본급</td>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
                <td key={`base-${i}`} className="border border-black p-1 truncate">{fmtRow(monthlyLedger[i], r => r.baseSalary)}</td>
              ))}
              <td className="border border-black p-1 text-right">{hasLedger ? (ledgerTotals.annualTotalIncome ?? 0).toLocaleString('ko-KR') : ''}</td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-1">상여금</td>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
                <td key={`bonus-${i}`} className="border border-black p-1 truncate">{fmtRow(monthlyLedger[i], r => r.bonus)}</td>
              ))}
              <td className="border border-black p-1 text-right">{hasLedger ? monthlyLedger.reduce((sum, row) => sum + (row.bonus || 0), 0).toLocaleString('ko-KR') : ''}</td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-1">소득합계</td>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
                <td key={`total-income-${i}`} className="border border-black p-1 truncate">{fmtRow(monthlyLedger[i], rowIncome)}</td>
              ))}
              <td className="border border-black p-1 text-right">{hasLedger ? (ledgerTotals.annualTotalIncome ?? 0).toLocaleString('ko-KR') : ''}</td>
            </tr>
          </tbody>
        </table>

        <table className="w-full border-collapse border border-black text-xs mb-8 text-center" style={{ tableLayout: 'fixed' }}>
          <thead>
            <tr>
              <th className="border border-black font-semibold p-1 w-[8%]">공제내용</th>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => (
                <th key={`deduct-header-${m}`} className="border border-black font-semibold p-1">{m}월</th>
              ))}
              <th className="border border-black font-semibold p-1 w-[10%]">합계</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-black font-semibold p-1">소득세</td>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
                <td key={`tax-${i}`} className="border border-black p-1 truncate">{monthlyLedger[i]?.incomeTax?.toLocaleString('ko-KR') || ''}</td>
              ))}
              <td className="border border-black p-1 text-right">{hasLedger ? monthlyLedger.reduce((sum, row) => sum + (row.incomeTax || 0), 0).toLocaleString('ko-KR') : ''}</td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-1">지방소득세</td>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
                <td key={`local-tax-${i}`} className="border border-black p-1 truncate">{monthlyLedger[i]?.localTax?.toLocaleString('ko-KR') || ''}</td>
              ))}
              <td className="border border-black p-1 text-right">{hasLedger ? monthlyLedger.reduce((sum, row) => sum + (row.localTax || 0), 0).toLocaleString('ko-KR') : ''}</td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-1">건강보험</td>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
                <td key={`health-${i}`} className="border border-black p-1 truncate">{monthlyLedger[i]?.healthInsurance?.toLocaleString('ko-KR') || ''}</td>
              ))}
              <td className="border border-black p-1 text-right">{hasLedger ? monthlyLedger.reduce((sum, row) => sum + (row.healthInsurance || 0), 0).toLocaleString('ko-KR') : ''}</td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-1">국민연금</td>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
                <td key={`pension-${i}`} className="border border-black p-1 truncate">{monthlyLedger[i]?.nationalPension?.toLocaleString('ko-KR') || ''}</td>
              ))}
              <td className="border border-black p-1 text-right">{hasLedger ? monthlyLedger.reduce((sum, row) => sum + (row.nationalPension || 0), 0).toLocaleString('ko-KR') : ''}</td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-1">고용보험</td>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
                <td key={`employ-${i}`} className="border border-black p-1 truncate">{monthlyLedger[i]?.employmentInsurance?.toLocaleString('ko-KR') || ''}</td>
              ))}
              <td className="border border-black p-1 text-right">{hasLedger ? monthlyLedger.reduce((sum, row) => sum + (row.employmentInsurance || 0), 0).toLocaleString('ko-KR') : ''}</td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-1">장기요양</td>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
                <td key={`ltcare-${i}`} className="border border-black p-1 truncate">{monthlyLedger[i]?.longTermCare?.toLocaleString('ko-KR') || ''}</td>
              ))}
              <td className="border border-black p-1 text-right">{hasLedger ? monthlyLedger.reduce((sum, row) => sum + (row.longTermCare || 0), 0).toLocaleString('ko-KR') : ''}</td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-1">공제합계</td>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
                <td key={`total-deduct-${i}`} className="border border-black p-1 truncate">{fmtRow(monthlyLedger[i], rowDeduction)}</td>
              ))}
              <td className="border border-black p-1 text-right">{hasLedger ? (ledgerTotals.annualTotalDeductions ?? 0).toLocaleString('ko-KR') : ''}</td>
            </tr>
            <tr>
              <td className="border border-black font-semibold p-1">실수령</td>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
                <td key={`net-${i}`} className="border border-black p-1 truncate font-semibold">{fmtRow(monthlyLedger[i], r => rowIncome(r) - rowDeduction(r))}</td>
              ))}
              <td className="border border-black p-1 text-right font-semibold">{hasLedger ? (ledgerTotals.annualNetIncome ?? 0).toLocaleString('ko-KR') : ''}</td>
            </tr>
          </tbody>
        </table>

        <table className="w-full border-collapse border border-black text-[14px] text-center">
          <tbody>
            <tr>
              <th className="border border-black font-semibold p-2 w-[20%]">종합결산</th>
              <th className="border border-black font-semibold p-2 w-[20%]">연 소득총액</th>
              <td className="border border-black p-2 text-right">{hasLedger ? (ledgerTotals.annualTotalIncome ?? 0).toLocaleString('ko-KR') : ''}원</td>
              <th className="border border-black font-semibold p-2 w-[20%]">연 공제총액</th>
              <td className="border border-black p-2 text-right">{hasLedger ? (ledgerTotals.annualTotalDeductions ?? 0).toLocaleString('ko-KR') : ''}원</td>
            </tr>
            <tr>
              <th className="border border-black font-semibold p-2">연 실수령액</th>
              <td className="border border-black p-2 text-right" colSpan={4}>{hasLedger ? (ledgerTotals.annualNetIncome ?? 0).toLocaleString('ko-KR') : ''}원</td>
            </tr>
            <tr>
              <th className="border border-black font-semibold p-2">월평균수입</th>
              <td className="border border-black p-2 text-right font-bold" colSpan={4}>{hasLedger ? (ledgerTotals.monthlyAverageIncome ?? 0).toLocaleString('ko-KR') : ''}원</td>
            </tr>
            <tr>
              <th className="border border-black font-semibold p-2">기준중위소득 조정금액</th>
              <td className="border border-black p-2 text-right font-bold" colSpan={4}>{(repaymentSummary.monthlyLivingCost + repaymentSummary.additionalLivingCost).toLocaleString('ko-KR')}원</td>
            </tr>
            <tr>
              <th className="border border-black font-semibold p-2">월평균가용소득</th>
              <td className="border border-black p-2 text-right font-bold" colSpan={4}>{(repaymentSummary.monthlyDisposableIncome ?? 0).toLocaleString('ko-KR')}원</td>
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
};
