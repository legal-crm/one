import ModalPortal from '../../common/ModalPortal';
import React, { useState, useRef } from 'react';
import { 
  X, Send, CheckSquare, Square, Calendar, ShieldCheck, 
  Smartphone, Clock, Sparkles, CheckCircle2, AlertCircle
} from 'lucide-react';
import { toast } from 'sonner';
import { getOfficeProfile } from '../../../services/lawyer/officeProfile';

export interface BatchDocItem {
  id: string;
  name: string;
  agency: string;
  isRequired: boolean;
  notes: string;
  phase?: 1 | 2;
}

interface BatchDocRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientName: string;
  clientPhone?: string;
  creditorCount?: number;
  /** 부채증명 장부가 있으면 개별 발급 곳 기준 인감 부수 문구 */
  sealText?: string;
  initialPhase?: 1 | 2;
  unsubmittedDocs: BatchDocItem[];
  /** 실제 발송 결과를 돌려줘야 함 (이전: void → 결과와 무관하게 '전송되었습니다' 표시) */
  onConfirmBatchSend: (selectedDocIds: string[], deadlineDays: number, requestType: 'phase1' | 'phase2' | 'custom', previewText: string) => Promise<{ ok: boolean; error?: string }>;
}

export default function BatchDocRequestModal({
  isOpen,
  onClose,
  clientName,
  clientPhone = '',
  creditorCount = 0,
  sealText,
  initialPhase,
  unsubmittedDocs,
  onConfirmBatchSend,
}: BatchDocRequestModalProps) {
  const [selectedPhase, setSelectedPhase] = useState<'all' | 1 | 2>(initialPhase || 'all');
  const [deadlineDays, setDeadlineDays] = useState<number>(initialPhase === 2 ? 7 : initialPhase === 1 ? 3 : 5);
  const [isSending, setIsSending] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const phaseOf = (d: BatchDocItem) => d.phase || 1;

  // 선택된 phase에 따른 서류 ID 필터링
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (initialPhase) {
      return unsubmittedDocs.filter(d => phaseOf(d) === initialPhase).map(d => d.id);
    }
    return unsubmittedDocs.map(d => d.id);
  });

  if (!isOpen) return null;

  const handlePhaseChange = (phase: 'all' | 1 | 2) => {
    setSelectedPhase(phase);
    if (phase === 'all') {
      setSelectedIds(unsubmittedDocs.map(d => d.id));
      setDeadlineDays(5);
    } else {
      setSelectedIds(unsubmittedDocs.filter(d => phaseOf(d) === phase).map(d => d.id));
      setDeadlineDays(phase === 1 ? 3 : 7);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    const currentPool = selectedPhase === 'all' 
      ? unsubmittedDocs 
      : unsubmittedDocs.filter(d => phaseOf(d) === selectedPhase);

    if (selectedIds.length === currentPool.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(currentPool.map(d => d.id));
    }
  };

  const handleSend = async () => {
    if (selectedIds.length === 0) {
      toast.error('요청할 서류를 1건 이상 선택해주세요.');
      return;
    }
    if (isSending) return;
    const type = selectedPhase === 1 ? 'phase1' : selectedPhase === 2 ? 'phase2' : 'custom';
    const typeLabel = selectedPhase === 1 ? '[1차 서류]' : selectedPhase === 2 ? '[2차 서류]' : '';
    const previewText = previewRef.current?.innerText || '';
    setIsSending(true);
    try {
      const res = await onConfirmBatchSend(selectedIds, deadlineDays, type, previewText);
      if (res.ok) {
        toast.success(`${clientName}님께 ${typeLabel} 서류 ${selectedIds.length}건 요청 알림톡이 접수되었습니다.`);
      } else {
        // 발송 실패 시 안내 문구를 복사해 직접 전달할 수 있게 함
        let copied = false;
        try { if (previewText) { await navigator.clipboard.writeText(previewText); copied = true; } } catch { /* ignore */ }
        toast.error(`알림톡 미발송: ${res.error || '발송 실패'}${copied ? ' — 안내 문구를 복사했습니다. 카카오톡·문자로 직접 전달해 주세요.' : ''}`, { duration: 8000 });
      }
      onClose();
    } finally {
      setIsSending(false);
    }
  };

  const targetDeadlineDate = new Date();
  targetDeadlineDate.setDate(targetDeadlineDate.getDate() + deadlineDays);
  const deadlineStr = `${targetDeadlineDate.getMonth() + 1}월 ${targetDeadlineDate.getDate()}일`;
  // 미리보기 사무소 정보: [설정 > 사업자 정보] 값 (이전: 다른 사무소 이름·주소 하드코딩)
  const office = getOfficeProfile();
  const officeName = office.firmName || '사무소명 미설정';
  const officeAddress = office.address || '사무소 주소 미설정 — [광고·결제 > 사업자 · 세금계산서]에서 입력';

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 sm:p-6 animate-fadeIn overflow-y-auto">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[88vh] my-auto">
          {/* 헤더 */}
          <div className="px-6 py-4 bg-[#1E3A5F] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/10 text-white">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">
                미제출 서류 묶음 요청 (카카오 알림톡)
              </h3>
              <p className="text-xs text-blue-200 mt-0.5">
                {clientName} 고객 ({clientPhone || '연락처 없음'}) · 선택한 서류를 알림톡 1건으로 요청
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 본문 스크롤 영역 */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1 text-xs">
          {/* ── 1차 / 2차 묶음 유형 선택 탭 ── */}
          <div>
            <label className="block font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>서류 요청 단계 (실무 1차/2차 프리셋)</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handlePhaseChange('all')}
                className={`py-2 px-3 rounded-xl font-bold border transition-all text-xs cursor-pointer ${
                  selectedPhase === 'all'
                    ? 'bg-[#1E3A5F] text-white border-[#1E3A5F] shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                전체 서류 ({unsubmittedDocs.length}건)
              </button>
              <button
                type="button"
                onClick={() => handlePhaseChange(1)}
                className={`py-2 px-3 rounded-xl font-bold border transition-all text-xs cursor-pointer ${
                  selectedPhase === 1
                    ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                    : 'bg-amber-50/60 text-amber-900 border-amber-200 hover:bg-amber-100'
                }`}
              >
                1차 서류 ({unsubmittedDocs.filter(d => (d.phase || 1) === 1).length}건)
              </button>
              <button
                type="button"
                onClick={() => handlePhaseChange(2)}
                className={`py-2 px-3 rounded-xl font-bold border transition-all text-xs cursor-pointer ${
                  selectedPhase === 2
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-blue-50/60 text-blue-900 border-blue-200 hover:bg-blue-100'
                }`}
              >
                2차 서류 ({unsubmittedDocs.filter(d => phaseOf(d) === 2).length}건)
              </button>
            </div>
          </div>

          {/* 제출 기한 및 옵션 바 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#1E3A5F]" />
                <span>제출 마감일 설정</span>
              </label>
              <div className="flex items-center gap-2">
                {[3, 5, 7].map(days => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setDeadlineDays(days)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                      deadlineDays === days 
                        ? 'bg-[#1E3A5F] text-white shadow-xs' 
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    D-{days} ({days}일 이내)
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500 mt-1 block">
                마감일: <strong className="text-[#1E3A5F] font-bold">{deadlineStr}</strong>까지 제출 안내
              </span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                <span>리마인더</span>
              </label>
              {/* (이전: '마감 24시간 전 자동 알림톡 발송' 체크박스 — 값이 어디에도 전달되지 않고 예약 발송 기능도 없음) */}
              <p className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 leading-relaxed">
                자동 예약 리마인더는 아직 지원하지 않습니다. 마감이 가까워지면 서류 목록의 [다시 알림]으로 직접 보내 주세요.
              </p>
            </div>
          </div>

          {/* 요청 서류 목록 선택 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-black text-slate-900 flex items-center gap-1.5">
                <span>요청 서류 선택</span>
                <span className="text-blue-600 font-mono">({selectedIds.length}건 선택됨)</span>
              </span>
              <button
                type="button"
                onClick={toggleSelectAll}
                className="text-slate-600 hover:text-slate-900 font-bold text-xs cursor-pointer"
              >
                전체 반전
              </button>
            </div>

            <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {unsubmittedDocs.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  미제출 서류가 없습니다. 모든 서류가 수합되었습니다.
                </div>
              ) : (
                unsubmittedDocs.map(doc => {
                  const isChecked = selectedIds.includes(doc.id);
                  return (
                    <div
                      key={doc.id}
                      onClick={() => toggleSelect(doc.id)}
                      className={`p-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isChecked ? 'bg-blue-50/40' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-[#1E3A5F] shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300 shrink-0" />
                        )}
                        <div className="truncate">
                          <span className="font-bold text-slate-900 mr-2">{doc.name}</span>
                          <span className="text-xs text-slate-400">{doc.agency}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {phaseOf(doc) === 1 ? (
                          <span className="text-xs px-1.5 py-0.5 rounded font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            1차 등기
                          </span>
                        ) : (
                          <span className="text-xs px-1.5 py-0.5 rounded font-bold bg-blue-100 text-blue-800 border border-blue-200">
                            2차 모바일
                          </span>
                        )}
                        <span className={`text-xs px-1.5 py-0.5 rounded font-bold border ${
                          doc.isRequired 
                            ? 'bg-rose-50 text-rose-600 border-rose-200' 
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}>
                          {doc.isRequired ? '필수' : '해당자'}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* 카카오 알림톡 미리보기 카드 */}
          <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-black text-amber-950 flex items-center gap-1.5 text-xs">
                <Smartphone className="w-3.5 h-3.5 text-amber-600" />
                {selectedPhase === 1 
                  ? '[1차 빠른등기] 알림톡 도착 미리보기' 
                  : selectedPhase === 2 
                  ? '[2차 모바일 간편제출] 알림톡 도착 미리보기' 
                  : '고객 스마트폰 카카오 알림톡 도착 미리보기'}
              </span>
              <span className="text-xs text-amber-700 font-bold">미리보기 (실제 문구는 팝빌 승인 템플릿 기준)</span>
            </div>
            <div ref={previewRef} className="bg-white p-3 rounded-xl border border-amber-200 text-slate-700 leading-relaxed text-xs font-mono whitespace-pre-line">
              {selectedPhase === 1 ? (
`[${officeName}]
${clientName}님, 개인회생 신속 착수를 위한 [1차 기본서류] 빠른등기 안내입니다.

부채증명서 발급과 사건 준비를 위해 아래 실물 서류를 빠른 등기우편으로 발송해 주세요. (통합 부채증명서는 사무소가 따로 안내해 드려요)

■ 요청 서류: ${selectedIds.length}건
1. 주민등록등본 및 초본 각 1부
2. 가족관계증명서 및 혼인관계증명서 (상세)
3. 신분증 사본 및 인감도장 실물
4. 인감증명서 ${sealText ?? (creditorCount > 0 ? `${creditorCount + 5}부 (채권사 ${creditorCount}곳 + 5부)` : '[채권사 수 + 5]부 (채권사 수 확인 후 안내)')}
5. 지방세 세목별 과세증명서 (최근 5년)

등기 주소: ${officeAddress}
수신: ${officeName} 앞
제출 기한: ${deadlineStr}까지

[1차 서류 상세 가이드 및 등기주소 복사]`
              ) : selectedPhase === 2 ? (
`[${officeName}]
${clientName}님, 1차 서류 수령 확인 완료! 부채증명서 발급(약 7일 소요)에 착수했습니다.

부채증명서가 발급되는 동안 아래 [2차 서류]를 스마트폰으로 촬영하여 올려주시면 가장 빠른 접수가 가능합니다.

■ 요청 서류: ${selectedIds.length}건 (${unsubmittedDocs.filter(d => selectedIds.includes(d.id)).slice(0, 2).map(d => d.name).join(', ')}${selectedIds.length > 2 ? ` 외 ${selectedIds.length - 2}건` : ''})
■ 제출 기한: ${deadlineStr}까지
■ 제출 방법: 마이김변 '내 사건' 서류함 업로드 또는 등기우편 발송`
              ) : (
`[${officeName}]
${clientName}님, 사건 접수를 위한 맞춤 서류함이 준비되었습니다.

■ 요청 서류: ${selectedIds.length}건 (${unsubmittedDocs.filter(d => selectedIds.includes(d.id)).slice(0, 2).map(d => d.name).join(', ')}${selectedIds.length > 2 ? ` 외 ${selectedIds.length - 2}건` : ''})
■ 제출 기한: ${deadlineStr}까지
■ 제출 방법: 마이김변 '내 사건' 서류함에 사진·파일로 올리시거나 사무소로 보내 주세요.`
              )}
            </div>
          </div>
        </div>

        {/* 푸터 */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-slate-600 hover:text-slate-900 font-bold text-xs rounded-xl hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            취소
          </button>
          <button
            type="button"
            onClick={handleSend}
            disabled={selectedIds.length === 0 || isSending}
            className="px-6 py-2.5 bg-[#1E3A5F] hover:bg-slate-800 disabled:opacity-50 text-white font-black text-xs rounded-xl transition-all shadow-xs flex items-center gap-2 cursor-pointer press-scale"
          >
            <Send className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isSending ? '발송 중...' : `선택한 ${selectedIds.length}건 요청 알림톡 발송`}</span>
          </button>
        </div>
      </div>
      </div>
    </ModalPortal>
  );
}
