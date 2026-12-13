import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { IMAGE_ASSETS } from '../data/seedData';
import { useTikTeach } from '../store/TikTeachContext';
import {
  ClassApplication,
  ClassOffer,
  ClassPosting,
  ModerationStatus,
  OfficialSchedule,
  OfficialScheduleSlot,
  TrialLog,
} from '../types/tikteach';
import { usePerceivedLoading } from '../components/ui/EditorialSkeletons';
import {
  ConfirmModal,
  DeadlineText,
  ResilientImage,
  StateGuard,
  StatusBadge,
} from '../components/ui/SharedUI';
import {
  daysBetween,
  detectContactViolation,
  formatDateTimeVi,
  formatDateVi,
  formatVnd,
} from '../utils/format';
import { HANOI_GEO_POINTS, calculateHanoiCommute, findHanoiPoint } from '../utils/hanoiMap';

/* ============================================================================
 * PG-08 · ĐĂNG BÀI TÌM GIA SƯ (3 BƯỚC)
 * ========================================================================== */
export const ParentCreatePostPage: React.FC = () => {
  const { state, updateDraftPost, submitNewClass, navigate, viewSimMode } = useTikTeach();
  const draft = state.draftPost;
  const [step, setStep] = useState<number>(draft.step || 1);
  const [errors, setErrors] = useState<string[]>([]);
  const [submittedClass, setSubmittedClass] = useState<ClassPosting | null>(null);
  const [dirty, setDirty] = useState(false);

  const contactWarning =
    detectContactViolation(draft.requirements) || detectContactViolation(draft.studentNote);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty && !submittedClass) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty, submittedClass]);

  const handleFieldChange = (patch: Partial<typeof draft>) => {
    setDirty(true);
    updateDraftPost(patch);
  };

  const validateStep = (targetStep: number): string[] => {
    const missing: string[] = [];
    if (targetStep === 1) {
      if (!draft.subject) missing.push('Môn học');
      if (!draft.grade) missing.push('Cấp lớp');
      if (!draft.district) missing.push('Khu vực');
    }
    if (targetStep === 2) {
      if (!draft.scheduleText.trim()) missing.push('Lịch học dự kiến');
      if (!draft.feePerSession || draft.feePerSession < 100000) {
        missing.push('Học phí dự kiến (tối thiểu 100.000 đ/buổi)');
      }
      if (!draft.requirements.trim()) missing.push('Yêu cầu với gia sư');
      if (contactWarning) missing.push(contactWarning);
    }
    return missing;
  };

  if (submittedClass) {
    return (
      <div className="mx-auto max-w-[760px] px-4 py-10 sm:px-6">
        <div className="rounded-xl border border-[#235699]/40 bg-white p-6 shadow-[var(--shadow-surface)] sm:p-8">
          <div className="flex items-start gap-3 text-[#235699]">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <h1 className="text-[28px] font-bold text-[#0F241D]">
                Đã gửi. Quản trị viên sẽ duyệt trong 24 giờ.
              </h1>
              <p className="mt-2 text-[16px] text-[#51605A]">
                Mã bài đăng của bạn là{' '}
                <span className="font-mono-tabular font-bold text-[#0F241D]">
                  {submittedClass.code}
                </span>
                . Số điện thoại của bạn được giữ kín cho đến khi gia sư thanh toán phí nhận lớp.
              </p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="/phu-huynh/bai-dang"
              onClick={(e) => {
                e.preventDefault();
                navigate('/phu-huynh/bai-dang');
              }}
              className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
            >
              Xem Bài đăng của tôi
            </a>
            <button
              type="button"
              onClick={() => {
                setSubmittedClass(null);
                setStep(1);
                setDirty(false);
              }}
              className="tt-press min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-6 text-[15px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
            >
              Đăng thêm lớp mới
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="border-b border-[#D8DFDC] pb-5">
        <p className="tt-kicker text-[#C84B28]">Bước {step}/3</p>
        <h1 className="mt-1 text-[28px] font-bold leading-tight text-[#0F241D] sm:text-[32px]">
          Đăng bài tìm gia sư
        </h1>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
          {[
            { num: 1, short: '1. Lớp học', label: 'Bước 1/3: Thông tin lớp' },
            { num: 2, short: '2. Lịch & phí', label: 'Bước 2/3: Lịch và học phí' },
            { num: 3, short: '3. Xác nhận', label: 'Bước 3/3: Xác nhận' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num < step) setStep(s.num);
              }}
              className={`tt-press min-h-[44px] rounded-lg border px-2.5 text-[13px] font-semibold sm:px-4 sm:text-[14px] ${
                step === s.num
                  ? 'border-[#0F241D] bg-[#0F241D] text-white'
                  : step > s.num
                  ? 'border-[#F0C4B4] bg-[#FDF0EA] text-[#0F241D]'
                  : 'border-[#D8DFDC] bg-white text-[#51605A]'
              }`}
            >
              <span className="sm:hidden">{s.short}</span>
              <span className="hidden sm:inline">{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        {/* Form Column */}
        <div className="lg:col-span-7">
          {viewSimMode === 'error' && (
            <div role="alert" className="mb-4 rounded-xl border border-[#C22E2E]/40 bg-[#FDECEC] p-4 text-[15px] text-[#0F241D]">
              <p className="font-bold text-[#C22E2E]">Gửi bài tạm thời thất bại do lỗi kết nối</p>
              <p className="mt-1">Mọi thông tin bạn đã nhập vẫn được lưu nháp an toàn.</p>
            </div>
          )}

          {errors.length > 0 && (
            <div role="alert" className="mb-4 rounded-xl border border-[#C22E2E]/40 bg-[#FDECEC] p-4">
              <p className="text-[15px] font-bold text-[#C22E2E]">
                Vui lòng bổ sung hoặc chỉnh sửa các mục sau trước khi tiếp tục:
              </p>
              <ul className="mt-2 list-disc pl-5 text-[14px] text-[#0F241D]">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
            {step === 1 && (
              <div className="space-y-4">
                <h2 className="text-[22px] font-bold text-[#0F241D]">Thông tin lớp học</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="p-subject" className="block text-[14px] font-semibold text-[#0F241D]">
                      Môn học
                    </label>
                    <select
                      id="p-subject"
                      value={draft.subject}
                      onChange={(e) => handleFieldChange({ subject: e.target.value })}
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[16px]"
                    >
                      {['Toán', 'Tiếng Anh', 'Vật lý', 'Hóa học', 'Ngữ văn', 'Tin học'].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p-grade" className="block text-[14px] font-semibold text-[#0F241D]">
                      Cấp lớp
                    </label>
                    <select
                      id="p-grade"
                      value={draft.grade}
                      onChange={(e) => handleFieldChange({ grade: e.target.value })}
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[16px]"
                    >
                      {['Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9', 'Lớp 10', 'Lớp 11', 'Lớp 12'].map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="p-district" className="block text-[15px] font-semibold text-[#0F241D]">
                      Khu vực (Hà Nội)
                    </label>
                    <select
                      id="p-district"
                      value={draft.district}
                      onChange={(e) => handleFieldChange({ district: e.target.value })}
                      className="mt-1.5 min-h-[48px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[16px]"
                    >
                      {HANOI_GEO_POINTS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.id}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p-mode" className="block text-[15px] font-semibold text-[#0F241D]">
                      Hình thức học
                    </label>
                    <select
                      id="p-mode"
                      value={draft.mode}
                      onChange={(e) =>
                        handleFieldChange({ mode: e.target.value as 'Trực tiếp' | 'Trực tuyến' })
                      }
                      className="mt-1.5 min-h-[48px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[16px]"
                    >
                      <option value="Trực tiếp">Trực tiếp tại nhà</option>
                      <option value="Trực tuyến">Trực tuyến (Online)</option>
                    </select>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const errs = validateStep(1);
                      if (errs.length) {
                        setErrors(errs);
                        return;
                      }
                      setErrors([]);
                      setStep(2);
                      updateDraftPost({ step: 2 });
                    }}
                    className="tt-press min-h-[48px] w-full rounded-lg bg-[#0F241D] px-6 text-[16px] font-semibold text-white hover:bg-[#1B5E4A] sm:w-auto"
                  >
                    Sang bước Lịch và học phí
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h2 className="text-[22px] font-bold text-[#0F241D]">Lịch học, học phí và yêu cầu</h2>
                <div>
                  <label htmlFor="p-schedule" className="block text-[14px] font-semibold text-[#0F241D]">
                    Lịch học dự kiến
                  </label>
                  <input
                    id="p-schedule"
                    type="text"
                    value={draft.scheduleText}
                    onChange={(e) => handleFieldChange({ scheduleText: e.target.value })}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="p-sessions" className="block text-[14px] font-semibold text-[#0F241D]">
                      Số buổi mỗi tuần
                    </label>
                    <select
                      id="p-sessions"
                      value={draft.sessionsPerWeek}
                      onChange={(e) => handleFieldChange({ sessionsPerWeek: Number(e.target.value) })}
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[16px]"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n} buổi/tuần
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p-fee" className="block text-[14px] font-semibold text-[#0F241D]">
                      Học phí dự kiến (đ/buổi)
                    </label>
                    <input
                      id="p-fee"
                      type="number"
                      step={10000}
                      value={draft.feePerSession}
                      onChange={(e) => handleFieldChange({ feePerSession: Number(e.target.value) })}
                      className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
                    />
                    <p className="mt-1 text-[14px] text-[#51605A] tabular-nums">
                      Hiển thị: {formatVnd(draft.feePerSession || 0)}/buổi
                    </p>
                  </div>
                </div>

                <div>
                  <label htmlFor="p-req" className="block text-[14px] font-semibold text-[#0F241D]">
                    Yêu cầu với gia sư
                  </label>
                  <textarea
                    id="p-req"
                    rows={3}
                    value={draft.requirements}
                    onChange={(e) => handleFieldChange({ requirements: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]"
                  />
                </div>

                <div>
                  <label htmlFor="p-note" className="block text-[14px] font-semibold text-[#0F241D]">
                    Ghi chú trình độ học sinh (tùy chọn)
                  </label>
                  <textarea
                    id="p-note"
                    rows={2}
                    value={draft.studentNote}
                    onChange={(e) => handleFieldChange({ studentNote: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]"
                  />
                </div>

                {contactWarning && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3.5 text-[14px] font-medium text-[#9A3412]"
                  >
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{contactWarning}</span>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="tt-press min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-5 text-[15px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
                  >
                    Quay lại bước 1
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const errs = validateStep(2);
                      if (errs.length) {
                        setErrors(errs);
                        return;
                      }
                      setErrors([]);
                      setStep(3);
                      updateDraftPost({ step: 3 });
                    }}
                    className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
                  >
                    Xem lại và xác nhận
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h2 className="text-[22px] font-bold text-[#0F241D]">Xác nhận nội dung trước khi gửi</h2>
                <dl className="divide-y divide-[#D8DFDC] overflow-hidden rounded-lg border border-[#D8DFDC] text-[15px]">
                  <div className="flex justify-between gap-4 px-4 py-3">
                    <dt className="text-[#51605A]">Môn &amp; cấp lớp</dt>
                    <dd className="font-semibold text-[#0F241D]">
                      {draft.subject} — {draft.grade}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 px-4 py-3">
                    <dt className="text-[#51605A]">Khu vực &amp; hình thức</dt>
                    <dd className="font-semibold text-[#0F241D]">
                      {draft.district} · {draft.mode}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 px-4 py-3">
                    <dt className="text-[#51605A]">Lịch dự kiến</dt>
                    <dd className="font-semibold text-[#0F241D]">
                      {draft.scheduleText} ({draft.sessionsPerWeek} buổi/tuần)
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 px-4 py-3">
                    <dt className="text-[#51605A]">Học phí dự kiến</dt>
                    <dd className="font-mono-tabular font-bold text-[#1B5E4A]">
                      {formatVnd(draft.feePerSession)}/buổi
                    </dd>
                  </div>
                  <div className="px-4 py-3">
                    <dt className="text-[#51605A]">Yêu cầu gia sư</dt>
                    <dd className="mt-1 text-[#0F241D]">{draft.requirements}</dd>
                  </div>
                </dl>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="tt-press min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-5 text-[15px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
                  >
                    Sửa lại
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const errs = [...validateStep(1), ...validateStep(2)];
                      if (errs.length) {
                        setErrors(errs);
                        return;
                      }
                      const res = await submitNewClass();
                      if (!res.ok || !res.createdClass) {
                        setErrors([res.error || 'Không thể gửi bài đăng, vui lòng thử lại.']);
                        return;
                      }
                      setDirty(false);
                      setSubmittedClass(res.createdClass);
                    }}
                    className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-7 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
                  >
                    Gửi bài đăng tìm gia sư
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Preview & Guidelines Column */}
        <aside className="space-y-4 lg:col-span-5">
          {(() => {
            const originGeo = findHanoiPoint(draft.district);
            const nearbyTutors = state.tutors.filter((t) => {
              const dist = calculateHanoiCommute(originGeo, t.homeDistrict || t.districts[0] || 'Cầu Giấy');
              return dist.km <= 5;
            });
            return (
              <div className="rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-5">
                <div className="flex items-center gap-2 text-[15px] font-bold text-[#1B5E4A]">
                  <MapPin className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
                  <span>Phạm vi gia sư quanh {draft.district}</span>
                </div>
                <p className="mt-1.5 text-[15px] text-[#0F241D]">
                  Hiện có <strong className="font-mono-tabular">{nearbyTutors.length} gia sư</strong> di chuyển thuận tiện trong bán kính <strong>≤ 5 km</strong> (khoảng 6–13 phút đi xe).
                </p>
              </div>
            );
          })()}

          <div className="rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)]">
            <div className="flex items-center justify-between gap-2 border-b border-[#D8DFDC] pb-3">
              <p className="text-[14px] font-bold text-[#1B5E4A]">Xem trước bài đăng công khai</p>
              <StatusBadge status="Đang tuyển" />
            </div>
            <h3 className="mt-3 text-[20px] font-bold text-[#0F241D]">
              {draft.subject} — {draft.grade} ({draft.district})
            </h3>
            <p className="mt-1 text-[15px] text-[#51605A]">
              {draft.mode} · {draft.scheduleText}
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-[#0F241D]">{draft.requirements}</p>
            <p className="font-mono-tabular mt-4 text-[18px] font-bold text-[#0F241D]">
              {formatVnd(draft.feePerSession || 0)}/buổi
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-[#D8DFDC] bg-[#E8F2EE]/45 p-5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
              <p className="text-[15px] text-[#0F241D]">
                <strong className="block">Duyệt bài trong 24 giờ</strong>
                Quản trị viên kiểm tra đủ thông tin lớp và không lộ liên hệ cá nhân trước khi mở tuyển.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
              <p className="text-[15px] text-[#0F241D]">
                <strong className="block">Bảo vệ số điện thoại phụ huynh</strong>
                Số điện thoại chỉ được mở cho đúng 1 gia sư bạn chọn sau khi gia sư hoàn tất phí nhận lớp.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

/* ============================================================================
 * PG-09 · BÀI ĐĂNG CỦA TÔI (PHỤ HUYNH)
 * ========================================================================== */
export const ParentMyPostsPage: React.FC = () => {
  const { state, queryParams, navigate, closeClassPost, resubmitClass } = useTikTeach();
  const activeTab = queryParams.get('tab') || 'tat-ca';
  const [closingId, setClosingId] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<ClassPosting | null>(null);
  const [editSchedule, setEditSchedule] = useState('');
  const [editRequirements, setEditRequirements] = useState('');
  const [resubmitPending, setResubmitPending] = useState(false);
  const [resubmitError, setResubmitError] = useState('');
  const [closePending, setClosePending] = useState(false);
  const [closeError, setCloseError] = useState('');
  const isPostsLoading = usePerceivedLoading([activeTab], 160);

  const myPosts = state.classes.filter((c) => c.parentId === state.currentParentId);
  const appCountByClass = new Map<string, number>();
  for (const a of state.applications) {
    appCountByClass.set(a.classId, (appCountByClass.get(a.classId) || 0) + 1);
  }

  const handleResubmit = async () => {
    if (!editingPost || resubmitPending) return;
    setResubmitPending(true);
    setResubmitError('');
    const res = await resubmitClass(editingPost.id, {
      scheduleText: editSchedule,
      requirements: editRequirements,
    });
    setResubmitPending(false);
    if (!res.ok) {
      setResubmitError(res.error || 'Không thể gửi lại bài đăng, vui lòng thử lại.');
      return;
    }
    setEditingPost(null);
  };

  const handleClosePost = async (reason: string) => {
    if (!closingId || closePending) return;
    setClosePending(true);
    setCloseError('');
    const res = await closeClassPost(closingId, reason);
    setClosePending(false);
    if (!res.ok) {
      setCloseError(res.error || 'Không thể đóng bài đăng, vui lòng thử lại.');
      return;
    }
    setClosingId(null);
  };

  const filteredPosts = myPosts.filter((c) => {
    if (activeTab === 'cho-duyet') return c.moderationStatus !== 'Đã duyệt' && c.status !== 'Đã hủy';
    if (activeTab === 'dang-tuyen') {
      return c.moderationStatus === 'Đã duyệt' && (c.status === 'Đang tuyển' || c.status === 'Đã ứng tuyển');
    }
    if (activeTab === 'dang-xu-ly') {
      return ['Được chọn', 'Chờ thanh toán', 'Đã mở thông tin', 'Chờ dạy thử', 'Chờ xử lý'].includes(
        c.status
      );
    }
    if (activeTab === 'ket-thuc') {
      return ['Dạy chính thức', 'Đã kết thúc', 'Đã hủy'].includes(c.status);
    }
    return true;
  });

  const tabs = [
    { id: 'tat-ca', label: 'Tất cả' },
    { id: 'cho-duyet', label: 'Chờ duyệt' },
    { id: 'dang-tuyen', label: 'Đang tuyển' },
    { id: 'dang-xu-ly', label: 'Đang xử lý' },
    { id: 'ket-thuc', label: 'Đã kết thúc' },
  ];

  const setTab = (tabId: string) => {
    navigate(tabId === 'tat-ca' ? '/phu-huynh/bai-dang' : `/phu-huynh/bai-dang?tab=${tabId}`);
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-4 border-b border-[#D8DFDC] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold text-[#0F241D] sm:text-[32px]">Bài đăng của tôi</h1>
          <p className="mt-1 text-[16px] text-[#51605A]">
            Theo dõi trạng thái từng lớp học và thao tác nhanh trên điện thoại.
          </p>
        </div>
        <a
          href="/phu-huynh/dang-bai"
          onClick={(e) => {
            e.preventDefault();
            navigate('/phu-huynh/dang-bai');
          }}
          className="tt-press inline-flex min-h-[46px] w-full items-center justify-center rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] sm:w-auto"
        >
          Đăng nhu cầu mới
        </a>
      </div>

      {/* URL-synced Mobile Horizontal Tabs */}
      <div
        role="tablist"
        aria-label="Lọc bài đăng theo trạng thái"
        className="mt-5 flex flex-nowrap gap-2 overflow-x-auto pb-1.5 sm:flex-wrap"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={activeTab === t.id}
            onClick={() => setTab(t.id)}
            className={`tt-press shrink-0 min-h-[44px] rounded-lg px-4 text-[14px] font-semibold ${
              activeTab === t.id
                ? 'bg-[#0F241D] text-white'
                : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:border-[#0F241D]/40 hover:bg-[#ECEFED]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        <StateGuard
          isLoading={isPostsLoading}
          loadingVariant="list"
          skeletonCount={4}
          isEmpty={filteredPosts.length === 0}
          emptyTitle="Bạn chưa đăng bài nào trong mục này."
          emptyActionLabel="Đăng nhu cầu"
          onEmptyAction={() => navigate('/phu-huynh/dang-bai')}
        >
          <div className="space-y-5">
            {filteredPosts.map((post) => {
              const appCount = appCountByClass.get(post.id) || 0;

              let primaryAction: { label: string; onClick: () => void } = {
                label: 'Xem ứng viên',
                onClick: () => navigate(`/phu-huynh/bai-dang/${post.id}`),
              };

              if (post.moderationStatus === 'Yêu cầu sửa') {
                primaryAction = {
                  label: 'Sửa và gửi lại',
                  onClick: () => {
                    setEditingPost(post);
                    setEditSchedule(post.scheduleText);
                    setEditRequirements(post.requirements);
                    setResubmitError('');
                  },
                };
              } else if (post.moderationStatus === 'Từ chối' || post.moderationStatus === 'Bị chặn') {
                primaryAction = {
                  label: 'Xem lý do kiểm duyệt',
                  onClick: () => navigate(`/phu-huynh/bai-dang/${post.id}`),
                };
              } else if (post.status === 'Chờ dạy thử' || post.status === 'Đã mở thông tin') {
                primaryAction = {
                  label: 'Xem lịch dạy thử',
                  onClick: () => navigate(`/phu-huynh/lop/${post.id}/day-thu`),
                };
              } else if (post.status === 'Dạy chính thức' || post.status === 'Đã kết thúc') {
                primaryAction = {
                  label: 'Đánh giá & uy tín',
                  onClick: () => navigate('/danh-gia'),
                };
              } else if (post.status === 'Chờ xử lý' || post.status === 'Đã hủy') {
                primaryAction = {
                  label: 'Xem chi tiết / Khiếu nại',
                  onClick: () => navigate('/khieu-nai'),
                };
              }

              return (
                <article key={post.id} className="tt-surface-card p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">
                          {post.code}
                        </span>
                        <StatusBadge status={post.status} />
                        {post.moderationStatus !== 'Đã duyệt' && (
                          <ModerationBadge status={post.moderationStatus} />
                        )}
                      </div>
                      <h2 className="mt-2.5 text-[20px] font-bold leading-snug text-[#0F241D]">
                        {post.subject} — {post.grade} ({post.district} · {post.mode})
                      </h2>
                      <p className="mt-1.5 text-[15px] text-[#51605A]">
                        {post.scheduleText} ·{' '}
                        <span className="font-mono-tabular font-semibold text-[#0F241D]">
                          {formatVnd(post.feePerSession)}/buổi
                        </span>{' '}
                        · {appCount} ứng viên
                      </p>
                    </div>

                    <div className="flex flex-col items-start gap-2 sm:items-end">
                      {post.moderationStatus === 'Chờ duyệt' && (
                        <DeadlineText deadlineIso={post.approvalDeadline} prefix="Hạn duyệt" />
                      )}
                      {post.paymentDeadline && (post.status === 'Được chọn' || post.status === 'Chờ thanh toán') && (
                        <DeadlineText deadlineIso={post.paymentDeadline} prefix="Hạn thanh toán gia sư" />
                      )}
                    </div>
                  </div>

                  {post.moderationReason && (
                    <div className="mt-3.5 rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3.5 text-[15px] text-[#9A3412]">
                      <strong>Phản hồi từ quản trị viên:</strong> {post.moderationReason}
                    </div>
                  )}

                  <div className="mt-4 flex flex-col gap-3 border-t border-[#D8DFDC] pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-4 text-[15px]">
                      {['Đã mở thông tin', 'Chờ dạy thử', 'Dạy chính thức'].includes(post.status) && (
                        <a
                          href={`/lop/${post.id}/tin-nhan`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/lop/${post.id}/tin-nhan`);
                          }}
                          className="font-semibold text-[#1B5E4A] underline-offset-4 hover:underline"
                        >
                          Tin nhắn trong lớp
                        </a>
                      )}
                      {post.status === 'Chờ dạy thử' && (
                        <a
                          href={`/lop/${post.id}/xac-nhan`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/lop/${post.id}/xac-nhan`);
                          }}
                          className="font-semibold text-[#1B5E4A] underline-offset-4 hover:underline"
                        >
                          Xác nhận sau dạy thử
                        </a>
                      )}
                      {['Đang tuyển', 'Đã ứng tuyển'].includes(post.status) && (
                        <button
                          type="button"
                          onClick={() => {
                            setCloseError('');
                            setClosingId(post.id);
                          }}
                          className="font-semibold text-[#C22E2E] hover:underline"
                        >
                          Đóng bài đăng
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={primaryAction.onClick}
                      className="tt-press min-h-[46px] w-full rounded-lg bg-[#0F241D] px-5 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] sm:w-auto"
                    >
                      {primaryAction.label}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </StateGuard>
      </div>

      {/* Edit & Resubmit Modal */}
      {editingPost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="resubmit-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F241D]/50 p-4"
        >
          <div className="tt-popover-in w-full max-w-lg rounded-xl border border-[#0F241D]/20 bg-white p-6 shadow-[0_20px_48px_rgba(15, 36, 29,0.18)]">
            <h2 id="resubmit-title" className="text-[22px] font-bold text-[#0F241D]">
              Sửa và gửi lại bài {editingPost.code}
            </h2>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="edit-sch" className="block text-[14px] font-semibold text-[#0F241D]">
                  Lịch học dự kiến
                </label>
                <input
                  id="edit-sch"
                  type="text"
                  value={editSchedule}
                  onChange={(e) => setEditSchedule(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
                />
              </div>
              <div>
                <label htmlFor="edit-req" className="block text-[14px] font-semibold text-[#0F241D]">
                  Yêu cầu với gia sư
                </label>
                <textarea
                  id="edit-req"
                  rows={3}
                  value={editRequirements}
                  onChange={(e) => setEditRequirements(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]"
                />
              </div>
            </div>
            {resubmitError && (
              <p role="alert" className="mt-4 rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-3 text-[14px] font-semibold text-[#C22E2E]">
                {resubmitError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={resubmitPending}
                onClick={() => setEditingPost(null)}
                className="tt-press min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-5 text-[14px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED] disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={resubmitPending}
                onClick={handleResubmit}
                className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-50"
              >
                {resubmitPending ? 'Đang gửi...' : 'Gửi duyệt lại'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close Post Confirmation Modal */}
      <ConfirmModal
        open={Boolean(closingId)}
        title="Xác nhận đóng bài đăng?"
        consequence="Bài đăng sẽ chuyển sang trạng thái Đã hủy và ngừng nhận hồ sơ ứng tuyển mới từ gia sư."
        confirmLabel="Xác nhận đóng bài"
        danger
        requireReason
        reasonLabel="Lý do đóng bài"
        disableConfirm={closePending}
        onCancel={() => {
          if (!closePending) setClosingId(null);
        }}
        onConfirm={handleClosePost}
      >
        {closeError ? (
          <p role="alert" className="text-[14px] font-semibold text-[#C22E2E]">
            {closeError}
          </p>
        ) : null}
      </ConfirmModal>
    </div>
  );
};

/* ============================================================================
 * THÀNH PHẦN DÙNG CHUNG CHO TRANG PHỤ HUYNH
 * ========================================================================== */
const BTN_PRIMARY =
  'tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-5 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-50';
const BTN_SECONDARY =
  'tt-press inline-flex min-h-[44px] items-center rounded-lg border border-[#D8DFDC] bg-white px-5 text-[15px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED] disabled:opacity-50';
const BTN_DANGER =
  'tt-press min-h-[44px] rounded-lg border border-[#C22E2E] px-5 text-[15px] font-semibold text-[#C22E2E] hover:bg-[#FDECEC] disabled:opacity-50';
const INPUT_CLASS = 'mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[16px]';
const TEXTAREA_CLASS = 'mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]';

const WEEKDAY_LABELS: Record<number, string> = {
  1: 'Thứ 2',
  2: 'Thứ 3',
  3: 'Thứ 4',
  4: 'Thứ 5',
  5: 'Thứ 6',
  6: 'Thứ 7',
  7: 'Chủ nhật',
};

const todayYmd = () => new Date().toISOString().slice(0, 10);

const InlineError: React.FC<{ message: string }> = ({ message }) =>
  message ? (
    <p role="alert" className="mt-3 rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-3 text-[14px] font-semibold text-[#C22E2E]">
      {message}
    </p>
  ) : null;

const ModerationBadge: React.FC<{ status: ModerationStatus }> = ({ status }) => {
  const tone =
    status === 'Bị chặn' || status === 'Từ chối'
      ? 'border-[#C22E2E]/50 bg-[#FDECEC] text-[#C22E2E]'
      : status === 'Đã duyệt'
      ? 'border-[#1B5E4A]/50 bg-[#E8F2EE] text-[#0F241D]'
      : 'border-[#9A3412]/40 bg-[#FDF0EA] text-[#9A3412]';
  return (
    <span className={`rounded-md border px-2.5 py-0.5 text-[13px] font-semibold ${tone}`}>Duyệt: {status}</span>
  );
};

/* ---------- 2.2.1: Sửa và gửi lại bài (khi QTV yêu cầu sửa) ---------- */
const ResubmitForm: React.FC<{ cls: ClassPosting; onDone: () => void }> = ({ cls, onDone }) => {
  const { resubmitClass } = useTikTeach();
  const [scheduleText, setScheduleText] = useState(cls.scheduleText);
  const [requirements, setRequirements] = useState(cls.requirements);
  const [studentNote, setStudentNote] = useState(cls.studentNote);
  const [feePerSession, setFeePerSession] = useState(cls.feePerSession);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const leak =
      detectContactViolation(requirements) || detectContactViolation(studentNote) || detectContactViolation(scheduleText);
    if (leak) {
      setError(leak);
      return;
    }
    setPending(true);
    setError('');
    const res = await resubmitClass(cls.id, { scheduleText, requirements, studentNote, feePerSession });
    setPending(false);
    if (!res.ok) {
      setError(res.error || 'Không thể gửi lại bài đăng, vui lòng thử lại.');
      return;
    }
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3 rounded-lg border border-[#D8DFDC] bg-[#ECEFED]/50 p-4">
      <div>
        <label htmlFor={`rs-sch-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
          Lịch học dự kiến
        </label>
        <input
          id={`rs-sch-${cls.id}`}
          type="text"
          value={scheduleText}
          onChange={(e) => setScheduleText(e.target.value)}
          className={INPUT_CLASS}
        />
      </div>
      <div>
        <label htmlFor={`rs-fee-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
          Học phí dự kiến (đ/buổi)
        </label>
        <input
          id={`rs-fee-${cls.id}`}
          type="number"
          step={10000}
          value={feePerSession}
          onChange={(e) => setFeePerSession(Number(e.target.value))}
          className={`font-mono-tabular ${INPUT_CLASS}`}
        />
      </div>
      <div>
        <label htmlFor={`rs-req-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
          Yêu cầu với gia sư
        </label>
        <textarea
          id={`rs-req-${cls.id}`}
          rows={3}
          value={requirements}
          onChange={(e) => setRequirements(e.target.value)}
          className={TEXTAREA_CLASS}
        />
      </div>
      <div>
        <label htmlFor={`rs-note-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
          Ghi chú trình độ học sinh
        </label>
        <textarea
          id={`rs-note-${cls.id}`}
          rows={2}
          value={studentNote}
          onChange={(e) => setStudentNote(e.target.value)}
          className={TEXTAREA_CLASS}
        />
      </div>
      <InlineError message={error} />
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" disabled={pending} onClick={onDone} className={BTN_SECONDARY}>
          Hủy
        </button>
        <button type="submit" disabled={pending} className={BTN_PRIMARY}>
          {pending ? 'Đang gửi...' : 'Gửi duyệt lại'}
        </button>
      </div>
    </form>
  );
};

/* ---------- 2.2.1: Trạng thái kiểm duyệt + lịch sử ---------- */
const ModerationPanel: React.FC<{ cls: ClassPosting }> = ({ cls }) => {
  const { navigate } = useTikTeach();
  const [editing, setEditing] = useState(false);
  const history = cls.moderationHistory || [];
  const status = cls.moderationStatus;
  const isBad = status === 'Bị chặn' || status === 'Từ chối';
  const flags = cls.autoCheck && !cls.autoCheck.passed ? cls.autoCheck.flags : [];

  return (
    <section
      aria-labelledby={`mod-title-${cls.id}`}
      className={`mt-5 rounded-xl border bg-white p-5 shadow-[var(--shadow-surface)] ${
        isBad ? 'border-[#C22E2E]/50' : 'border-[#D8DFDC]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 id={`mod-title-${cls.id}`} className="text-[18px] font-bold text-[#0F241D]">
            Kiểm duyệt bài đăng
          </h2>
          <ModerationBadge status={status} />
          <span className="font-mono-tabular text-[13px] text-[#51605A]">Phiên bản {cls.revision || 1}</span>
        </div>
        {status === 'Chờ duyệt' && <DeadlineText deadlineIso={cls.approvalDeadline} prefix="Hạn duyệt" />}
      </div>

      {status === 'Bị chặn' && (
        <div role="alert" className="mt-3 rounded-lg border border-[#C22E2E]/50 bg-[#FDECEC] p-4 text-[14px] text-[#0F241D]">
          <p className="flex items-center gap-2 font-bold text-[#C22E2E]">
            <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
            Bài đăng đã bị chặn do vi phạm chính sách
          </p>
          <p className="mt-1">
            Bài đăng không hiển thị công khai và không thể sửa hoặc gửi lại. Nếu bạn cho rằng đây là nhầm lẫn, vui lòng gửi
            khiếu nại.
          </p>
          <button type="button" onClick={() => navigate('/khieu-nai')} className="mt-2 font-semibold text-[#1B5E4A] underline underline-offset-4">
            Gửi khiếu nại
          </button>
        </div>
      )}
      {status === 'Từ chối' && (
        <p role="alert" className="mt-3 rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-3 text-[14px] text-[#0F241D]">
          <strong className="text-[#C22E2E]">Bài đăng bị từ chối.</strong> Bài này không thể gửi lại; bạn có thể đăng một
          bài mới với nội dung phù hợp.
        </p>
      )}

      {cls.moderationReason && (
        <div className="mt-3 rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3 text-[14px] text-[#9A3412]">
          <strong>Lý do từ quản trị viên:</strong> {cls.moderationReason}
        </div>
      )}

      {flags.length > 0 && status === 'Chờ duyệt' && (
        <p className="mt-3 text-[14px] text-[#9A3412]">
          Hệ thống tự động đánh dấu cần kiểm tra kỹ:{' '}
          {flags.map((f) => `"${f.keyword}" (${f.category})`).join(', ')}.
        </p>
      )}

      {status === 'Yêu cầu sửa' &&
        (editing ? (
          <ResubmitForm cls={cls} onDone={() => setEditing(false)} />
        ) : (
          <button type="button" onClick={() => setEditing(true)} className={`mt-4 ${BTN_PRIMARY}`}>
            Sửa và gửi lại
          </button>
        ))}

      {history.length > 0 && (
        <div className="mt-5 border-t border-[#D8DFDC] pt-4">
          <h3 className="text-[15px] font-bold text-[#0F241D]">Lịch sử kiểm duyệt</h3>
          <ol className="mt-2 space-y-2 border-l-2 border-[#D8DFDC] pl-4">
            {history.map((ev, idx) => (
              <li key={`${ev.at}-${idx}`} className="text-[14px]">
                <p className="text-[#0F241D]">
                  <span className="font-mono-tabular font-bold text-[#1B5E4A]">Lần {ev.revision}</span> ·{' '}
                  <strong>{ev.action}</strong> · {ev.actor}
                </p>
                <p className="font-mono-tabular text-[13px] text-[#51605A]">{formatDateTimeVi(ev.at)}</p>
                {ev.reason && <p className="mt-0.5 text-[#51605A]">Lý do: {ev.reason}</p>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
};

/* ---------- 2.2.3: Trạng thái yêu cầu nhận lớp ---------- */
const OfferStatusPanel: React.FC<{ offer: ClassOffer; tutorName: string; onOpenTrial: () => void }> = ({
  offer,
  tutorName,
  onOpenTrial,
}) => {
  const feeLine = (
    <p className="mt-1 text-[14px] text-[#51605A]">
      Phí nhận lớp (gia sư thanh toán):{' '}
      <span className="font-mono-tabular font-semibold text-[#0F241D]">{formatVnd(offer.feeAmount)}</span> (
      {Math.round(offer.feeRate * 100)}% học phí tháng đầu)
    </p>
  );

  if (offer.status === 'Chờ gia sư phản hồi') {
    return (
      <div className="mt-5 rounded-xl border border-[#1B5E4A]/50 bg-[#E8F2EE]/55 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[16px] font-bold text-[#0F241D]">
              Đã gửi yêu cầu nhận lớp tới {tutorName} (lượt {offer.roundNo})
            </p>
            <p className="mt-1 text-[14px] text-[#51605A]">
              Đang chờ gia sư xác nhận nhận lớp. Nếu gia sư từ chối hoặc không phản hồi đúng hạn, bạn có thể chọn gia sư khác.
            </p>
            {feeLine}
          </div>
          <DeadlineText deadlineIso={offer.respondDeadline} prefix="Hạn gia sư phản hồi" />
        </div>
      </div>
    );
  }
  if (offer.status === 'Chờ thanh toán') {
    return (
      <div className="mt-5 rounded-xl border border-[#1B5E4A]/50 bg-[#E8F2EE]/55 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[16px] font-bold text-[#0F241D]">{tutorName} đã nhận lời — Chờ thanh toán</p>
            <p className="mt-1 text-[14px] text-[#51605A]">
              Gia sư đang thanh toán phí nhận lớp. Thông tin liên hệ của hai bên chỉ được mở sau khi thanh toán thành công.
            </p>
            {feeLine}
          </div>
          {offer.paymentDeadline && <DeadlineText deadlineIso={offer.paymentDeadline} prefix="Hạn thanh toán" />}
        </div>
      </div>
    );
  }
  if (offer.status === 'Đã thanh toán') {
    return (
      <div className="mt-5 rounded-xl border border-[#1B5E4A]/50 bg-[#E8F2EE]/55 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-[16px] font-bold text-[#0F241D]">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
              {tutorName} đã thanh toán phí nhận lớp
            </p>
            <p className="mt-1 text-[14px] text-[#51605A]">Thông tin liên hệ đã được mở. Hãy thống nhất lịch dạy thử.</p>
          </div>
          <button type="button" onClick={onOpenTrial} className={BTN_PRIMARY}>
            Sắp xếp lịch dạy thử
          </button>
        </div>
      </div>
    );
  }

  const reopenMsg =
    offer.status === 'Gia sư từ chối'
      ? `${tutorName} đã từ chối nhận lớp${offer.declineReason ? `: ${offer.declineReason}` : '.'}`
      : offer.status === 'Hết hạn phản hồi'
      ? `${tutorName} không phản hồi yêu cầu nhận lớp đúng hạn.`
      : offer.status === 'Quá hạn thanh toán'
      ? `${tutorName} chưa thanh toán phí nhận lớp đúng hạn.`
      : 'Yêu cầu nhận lớp trước đó đã bị hủy.';
  return (
    <div role="status" className="mt-5 rounded-xl border border-[#9A3412]/40 bg-[#FDF0EA] p-5">
      <p className="text-[16px] font-bold text-[#9A3412]">{reopenMsg}</p>
      <p className="mt-1 text-[14px] text-[#0F241D]">Danh sách ứng viên đã được mở lại — vui lòng chọn một gia sư khác.</p>
    </div>
  );
};

/* ============================================================================
 * PG-10 · CHI TIẾT BÀI ĐĂNG VÀ ỨNG VIÊN (CHỌN 1 GIA SƯ THEO XẾP HẠNG)
 * ========================================================================== */
const LOCKING_OFFER_STATUSES: ClassOffer['status'][] = ['Chờ gia sư phản hồi', 'Chờ thanh toán', 'Đã thanh toán'];

export const ParentPostDetailPage: React.FC<{ classId: string }> = ({ classId }) => {
  const { state, navigate, selectTutorsForClass } = useTikTeach();
  const isCandidatesLoading = usePerceivedLoading([classId], 180);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [pickedTutorId, setPickedTutorId] = useState('');
  const [sortBy, setSortBy] = useState<'rank' | 'distance'>('rank');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState('');
  const [pending, setPending] = useState(false);

  const cls = state.classes.find((c) => c.id === classId) || state.classes[0];
  if (!cls) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <p className="text-[16px] text-[#51605A]">Không tìm thấy bài đăng.</p>
      </div>
    );
  }

  const tutorById = new Map(state.tutors.map((t) => [t.id, t]));
  const apps = state.applications
    .filter((a) => a.classId === cls.id)
    .sort(
      (a, b) =>
        (a.rankNo ?? Number.MAX_SAFE_INTEGER) - (b.rankNo ?? Number.MAX_SAFE_INTEGER) ||
        (b.rankScore ?? b.matchScore) - (a.rankScore ?? a.matchScore)
    );
  const classGeo = findHanoiPoint(cls.district);
  const enrichedApps = apps
    .map((app) => {
      const tutor = state.tutors.find((t) => t.id === app.tutorId);
      if (!tutor) return null;
      const homeDist = tutor.homeDistrict || tutor.districts[0] || cls.district;
      const commute =
        cls.mode === 'Trực tuyến'
          ? { km: 0, minutes: 0, band: 'Rất gần' as const }
          : calculateHanoiCommute(classGeo, homeDist);
      return { app, tutor, homeDist, commute };
    })
    .filter((candidate): candidate is NonNullable<typeof candidate> => Boolean(candidate))
    .filter(
      ({ commute }) =>
        maxDistanceKm === null || cls.mode === 'Trực tuyến' || commute.km <= maxDistanceKm
    )
    .sort((a, b) =>
      sortBy === 'distance'
        ? a.commute.km - b.commute.km
        : (a.app.rankNo ?? Number.MAX_SAFE_INTEGER) - (b.app.rankNo ?? Number.MAX_SAFE_INTEGER) ||
          (b.app.rankScore ?? b.app.matchScore) - (a.app.rankScore ?? a.app.matchScore)
    );
  const classOffers = (state.offers || [])
    .filter((o) => o.classId === cls.id)
    .sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
  const currentOffer =
    (cls.activeOfferId ? classOffers.find((o) => o.id === cls.activeOfferId) : undefined) || classOffers[0];
  const offerLocked = Boolean(cls.unlockedAt) || Boolean(currentOffer && LOCKING_OFFER_STATUSES.includes(currentOffer.status));
  const canSelect =
    cls.moderationStatus === 'Đã duyệt' && ['Đang tuyển', 'Đã ứng tuyển'].includes(cls.status) && !offerLocked;

  const isAppSelectable = (app: ClassApplication) => {
    const tutor = tutorById.get(app.tutorId);
    return (
      (app.status ?? 'Đã nộp') === 'Đã nộp' &&
      Boolean(tutor) &&
      !tutor!.isBusyElsewhere &&
      !['Tạm hạn chế', 'Chặn'].includes(tutor!.restriction)
    );
  };
  const selectableIds = new Set(apps.filter(isAppSelectable).map((a) => a.tutorId));
  const effectivePick = canSelect && selectableIds.has(pickedTutorId) ? pickedTutorId : '';
  const pickedTutor = effectivePick ? tutorById.get(effectivePick) : undefined;

  const maxApplicants = cls.maxApplicants ?? state.config.maxApplicants ?? 5;
  const wMatch = state.config.rankWeightMatch ?? 0.7;
  const wRep = Math.round((1 - wMatch) * 100) / 100;

  const lockReason = !canSelect
    ? cls.moderationStatus !== 'Đã duyệt'
      ? 'Bài đăng cần được duyệt trước khi chọn gia sư.'
      : offerLocked
      ? 'Đã có gia sư được chọn cho lớp này.'
      : 'Lớp không còn ở giai đoạn chọn gia sư.'
    : '';

  const handleSubmit = async () => {
    if (!effectivePick || pending) return;
    setPending(true);
    setSubmitError('');
    const res = await selectTutorsForClass(cls.id, [effectivePick]);
    setPending(false);
    if (!res.ok) {
      setSubmitError(res.error || 'Không thể gửi lựa chọn, vui lòng thử lại.');
      return;
    }
    setPickedTutorId('');
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 pb-28 sm:px-6 sm:py-8 lg:pb-12">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">{cls.code}</span>
            <StatusBadge status={cls.status} />
            {cls.moderationStatus !== 'Đã duyệt' && <ModerationBadge status={cls.moderationStatus} />}
          </div>
          <h1 className="mt-2 text-[28px] font-bold leading-tight text-[#0F241D] sm:text-[32px]">
            {cls.subject} — {cls.grade} ({cls.district})
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setSummaryOpen((v) => !v)}
          aria-expanded={summaryOpen}
          className="tt-press min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-4 text-[14px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED] sm:w-auto"
        >
          {summaryOpen ? 'Thu gọn tóm tắt lớp' : 'Mở tóm tắt lớp'}
        </button>
      </div>

      {summaryOpen && (
        <section className="mt-4 rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)]">
          <p className="text-[15px] leading-relaxed text-[#0F241D]">
            <strong>Hình thức &amp; lịch học:</strong> {cls.mode} · {cls.scheduleText} ·{' '}
            <span className="font-mono-tabular font-bold">{formatVnd(cls.feePerSession)}/buổi</span>
          </p>
          <p className="mt-2 text-[15px] text-[#51605A]">{cls.requirements}</p>
          {cls.moderationStatus === 'Đã duyệt' && (
            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#D8DFDC] pt-3 text-[14px]">
              <span className="font-mono-tabular font-semibold text-[#0F241D]" aria-live="polite">
                {apps.length}/{maxApplicants} ứng viên
              </span>
              {cls.applicationDeadline && ['Đang tuyển', 'Đã ứng tuyển'].includes(cls.status) && (
                <DeadlineText deadlineIso={cls.applicationDeadline} prefix="Hạn nhận hồ sơ" />
              )}
            </div>
          )}
        </section>
      )}

      {(cls.moderationStatus !== 'Đã duyệt' || (cls.moderationHistory?.length ?? 0) > 0) && (
        <ModerationPanel key={`${cls.id}-${cls.revision || 1}`} cls={cls} />
      )}

      {currentOffer && (
        <OfferStatusPanel
          offer={currentOffer}
          tutorName={tutorById.get(currentOffer.tutorId)?.fullName || 'Gia sư'}
          onOpenTrial={() => navigate(`/phu-huynh/lop/${cls.id}/day-thu`)}
        />
      )}

      {apps.length > 0 && (
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] font-semibold text-[#51605A]">Sắp xếp:</span>
            <button
              type="button"
              onClick={() => setSortBy('rank')}
              className={`tt-press min-h-[40px] rounded-lg px-3.5 text-[14px] font-semibold ${
                sortBy === 'rank'
                  ? 'bg-[#0F241D] text-white'
                  : 'border border-[#D8DFDC] bg-white text-[#0F241D]'
              }`}
            >
              Theo xếp hạng
            </button>
            <button
              type="button"
              onClick={() => setSortBy('distance')}
              className={`tt-press min-h-[40px] rounded-lg px-3.5 text-[14px] font-semibold ${
                sortBy === 'distance'
                  ? 'bg-[#0F241D] text-white'
                  : 'border border-[#D8DFDC] bg-white text-[#0F241D]'
              }`}
            >
              Gần nhất
            </button>
          </div>
          <label className="flex items-center gap-2 text-[14px] font-semibold text-[#51605A]">
            Khoảng cách tối đa
            <select
              value={maxDistanceKm ?? ''}
              onChange={(event) =>
                setMaxDistanceKm(event.target.value ? Number(event.target.value) : null)
              }
              className="min-h-[40px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] text-[#0F241D]"
            >
              <option value="">Tất cả</option>
              <option value="3">≤ 3 km</option>
              <option value="5">≤ 5 km</option>
              <option value="10">≤ 10 km</option>
            </select>
          </label>
        </div>
      )}

      {cls.moderationStatus === 'Đã duyệt' && (
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <StateGuard
              isLoading={isCandidatesLoading}
              loadingVariant="list"
              skeletonCount={3}
              isEmpty={enrichedApps.length === 0}
              emptyTitle={
                apps.length > 0
                  ? 'Không có gia sư nào trong khoảng cách đã chọn.'
                  : 'Chưa có gia sư ứng tuyển. Chúng tôi sẽ báo khi có.'
              }
              emptyActionLabel={apps.length > 0 ? 'Xóa bộ lọc khoảng cách' : undefined}
              onEmptyAction={apps.length > 0 ? () => setMaxDistanceKm(null) : undefined}
            >
              <fieldset className="space-y-4">
                <legend className="sr-only">Chọn một gia sư cho lớp {cls.code}</legend>
                {enrichedApps.map(({ app, tutor, homeDist, commute }) => {
                  const selectable = selectableIds.has(tutor.id);
                  const isPicked = effectivePick === tutor.id;
                  const appStatus = app.status ?? 'Đã nộp';
                  const inputId = `pick-${cls.id}-${tutor.id}`;

                  return (
                    <article
                      key={app.id}
                      className={`rounded-xl border p-5 shadow-[var(--shadow-surface)] transition-colors ${
                        !selectable && appStatus === 'Đã nộp'
                          ? 'border-[#D8DFDC] bg-[#ECEFED] opacity-80'
                          : isPicked
                          ? 'border-[#1B5E4A] bg-white ring-1 ring-[#1B5E4A]/20'
                          : 'border-[#D8DFDC] bg-white hover:border-[#AEB9B4]'
                      }`}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                        <ResilientImage
                          src={tutor.avatarUrl || IMAGE_ASSETS.tutorAvatar}
                          alt={`Ảnh đại diện gia sư ${tutor.fullName}`}
                          width={144}
                          height={144}
                          className="h-24 w-24 shrink-0 rounded-lg border border-[#D8DFDC] object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="font-mono-tabular text-[13px] font-bold text-[#1B5E4A]">
                                Hạng #{app.rankNo ?? '—'}
                              </p>
                              <h2 className="font-display text-[21px] font-bold text-[#0F241D]">{tutor.fullName}</h2>
                              <p className="tt-caption text-[14px] text-[#51605A]">
                                {tutor.university} · {tutor.major}
                              </p>
                            </div>
                            <div className="rounded-lg border border-[#F0C4B4] bg-[#FDF0EA] px-3 py-1.5 text-right">
                              <p className="font-display text-[17px] font-bold tabular-nums text-[#C84B28]">
                                Điểm xếp hạng {(app.rankScore ?? app.matchScore).toFixed(1)}
                              </p>
                              <p className="font-mono-tabular text-[13px] font-medium text-[#0F241D]">
                                Phù hợp {app.matchScore}/100 · Uy tín {tutor.reputationScore}
                              </p>
                              <p className="font-mono-tabular text-[13px] font-medium text-[#0F241D]">
                                Đề xuất: {formatVnd(app.proposedFee ?? tutor.expectedFee)}/buổi
                              </p>
                            </div>
                          </div>

                          {appStatus !== 'Đã nộp' && (
                            <p className="mt-2 inline-block rounded-md border border-[#9A3412]/40 bg-[#FDF0EA] px-2.5 py-0.5 text-[13px] font-semibold text-[#9A3412]">
                              {appStatus}
                            </p>
                          )}
                          {appStatus === 'Đã nộp' && !selectable && (
                            <p className="mt-2 inline-block rounded-md border border-[#9A3412]/40 bg-[#FDF0EA] px-2.5 py-0.5 text-[13px] font-semibold text-[#9A3412]">
                              Không còn khả dụng
                            </p>
                          )}

                          <p className="mt-3 text-[15px] text-[#0F241D]">{app.intro}</p>

                          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-3.5 py-2.5 text-[14px]">
                            {cls.mode === 'Trực tuyến' ? (
                              <span className="font-semibold text-[#235699]">
                                Dạy trực tuyến · Không cần di chuyển
                              </span>
                            ) : (
                              <>
                                <MapPin className="h-4 w-4 shrink-0 text-[#C84B28]" aria-hidden="true" />
                                <span className="text-[#0F241D]">
                                  Từ <strong>{homeDist}</strong> đến {cls.district}:{' '}
                                  <strong className="font-mono-tabular text-[#1B5E4A]">
                                    ~{commute.km} km (~{commute.minutes} phút)
                                  </strong>
                                </span>
                              </>
                            )}
                          </div>

                          <div className="mt-3 border-t border-[#D8DFDC] pt-3">
                            <p className="text-[14px] font-semibold text-[#0F241D]">Tiêu chí đánh giá độ phù hợp:</p>
                            <ul className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                              {app.matchCriteria.map((cr, idx) => (
                                <li key={idx} className="text-[14px] text-[#51605A]">
                                  <span className="font-mono-tabular font-bold text-[#0F241D]">+{cr.points}đ</span>{' '}
                                  {cr.label}
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                            <a
                              href={`/gia-su/${tutor.id}`}
                              onClick={(e) => {
                                e.preventDefault();
                                navigate(`/gia-su/${tutor.id}`);
                              }}
                              className="text-[14px] font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#0F241D]"
                            >
                              Xem hồ sơ chi tiết
                            </a>

                            {canSelect && (
                              <label
                                htmlFor={inputId}
                                className={`tt-press inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 text-[14px] font-semibold ${
                                  !selectable
                                    ? 'cursor-not-allowed border-[#D8DFDC] bg-[#ECEFED] text-[#51605A]'
                                    : isPicked
                                    ? 'cursor-pointer border-[#0F241D] bg-[#0F241D] text-white'
                                    : 'cursor-pointer border-[#0F241D] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                                }`}
                              >
                                <input
                                  id={inputId}
                                  type="radio"
                                  name={`pick-tutor-${cls.id}`}
                                  value={tutor.id}
                                  checked={isPicked}
                                  disabled={!selectable || pending}
                                  onChange={() => {
                                    setSubmitError('');
                                    setPickedTutorId(tutor.id);
                                  }}
                                  className="h-4 w-4 accent-[#0F241D]"
                                />
                                <span>{!selectable ? 'Không thể chọn' : isPicked ? 'Đã chọn' : 'Chọn gia sư này'}</span>
                              </label>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </fieldset>
            </StateGuard>
          </div>

          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-xl border border-[#0F241D]/20 bg-white p-5 shadow-[var(--shadow-surface)]">
              <div className="flex items-center justify-between">
                <h2 className="text-[18px] font-bold text-[#0F241D]">Chọn 1 gia sư</h2>
                <span className="font-mono-tabular text-[15px] font-bold text-[#1B5E4A]">
                  {apps.length}/{maxApplicants} ứng viên
                </span>
              </div>
              <p className="mt-1 text-[14px] text-[#51605A]">
                Ứng viên được xếp hạng theo {wMatch} × điểm phù hợp + {wRep} × điểm uy tín. Bạn chọn đúng một gia sư; hệ
                thống gửi yêu cầu nhận lớp và gia sư cần xác nhận trước khi thanh toán phí.
              </p>

              {canSelect ? (
                <p
                  aria-live="polite"
                  className="mt-4 rounded-lg border border-dashed border-[#D8DFDC] p-4 text-[14px] text-[#0F241D]"
                >
                  {pickedTutor ? (
                    <>
                      Đã chọn: <strong>{pickedTutor.fullName}</strong>
                    </>
                  ) : (
                    'Chưa chọn gia sư nào trong danh sách.'
                  )}
                </p>
              ) : (
                <p className="mt-4 rounded-lg border border-[#D8DFDC] bg-[#ECEFED] p-4 text-[14px] text-[#51605A]">
                  {lockReason}
                </p>
              )}

              <InlineError message={submitError} />

              {canSelect && (
                <button
                  type="button"
                  disabled={!effectivePick || pending}
                  onClick={handleSubmit}
                  className="tt-press mt-5 min-h-[48px] w-full rounded-lg bg-[#0F241D] px-5 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-50"
                >
                  {pending ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu nhận lớp'}
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

/* ---------- 2.2.4 HĐ3: phụ huynh đề xuất lịch dạy thử ---------- */
const TrialProposalForm: React.FC<{ cls: ClassPosting; onDone?: () => void }> = ({ cls, onDone }) => {
  const { state, proposeTrialSchedule } = useTikTeach();
  const [date, setDate] = useState('');
  const [time, setTime] = useState('19:00');
  const [mode, setMode] = useState<'Trực tiếp' | 'Trực tuyến'>(cls.mode);
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [riskAck, setRiskAck] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const warningDays = state.config.trialWarningDays;
  const diffDays = date && cls.unlockedAt ? daysBetween(cls.unlockedAt, date) : 0;
  const isOver = diffDays > warningDays;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    if (!date) {
      setError('Vui lòng chọn ngày dạy thử.');
      return;
    }
    if (!location.trim()) {
      setError(mode === 'Trực tuyến' ? 'Vui lòng nhập nền tảng học trực tuyến.' : 'Vui lòng nhập địa điểm học.');
      return;
    }
    if (isOver && !riskAck) {
      setError('Vui lòng xác nhận lưu ý về quyền hoàn tiền khi lịch vượt quá mốc cảnh báo.');
      return;
    }
    setPending(true);
    setError('');
    const res = await proposeTrialSchedule(cls.id, {
      date,
      time,
      mode,
      location: location.trim(),
      riskAck: isOver ? riskAck : false,
      note: note.trim() || undefined,
    });
    setPending(false);
    if (!res.ok) {
      setError(res.error || 'Không thể gửi đề xuất lịch, vui lòng thử lại.');
      return;
    }
    onDone?.();
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
      <h2 className="text-[20px] font-bold text-[#0F241D]">Đề xuất lịch dạy thử</h2>
      <p className="mt-1 text-[14px] text-[#51605A]">Gia sư sẽ nhận thông báo và xác nhận hoặc từ chối kèm lý do.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`tp-date-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
            Ngày học
          </label>
          <input
            id={`tp-date-${cls.id}`}
            type="date"
            min={todayYmd()}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setRiskAck(false);
            }}
            className={`font-mono-tabular ${INPUT_CLASS}`}
          />
        </div>
        <div>
          <label htmlFor={`tp-time-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
            Giờ bắt đầu
          </label>
          <input
            id={`tp-time-${cls.id}`}
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={`font-mono-tabular ${INPUT_CLASS}`}
          />
        </div>
        <div>
          <label htmlFor={`tp-mode-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
            Hình thức
          </label>
          <select
            id={`tp-mode-${cls.id}`}
            value={mode}
            onChange={(e) => setMode(e.target.value as 'Trực tiếp' | 'Trực tuyến')}
            className={INPUT_CLASS}
          >
            <option value="Trực tiếp">Trực tiếp</option>
            <option value="Trực tuyến">Trực tuyến</option>
          </select>
        </div>
        <div>
          <label htmlFor={`tp-loc-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
            {mode === 'Trực tuyến' ? 'Nền tảng / đường dẫn' : 'Địa điểm'}
          </label>
          <input
            id={`tp-loc-${cls.id}`}
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      </div>
      <div className="mt-4">
        <label htmlFor={`tp-note-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
          Ghi chú (tùy chọn)
        </label>
        <textarea
          id={`tp-note-${cls.id}`}
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={TEXTAREA_CLASS}
        />
      </div>
      {isOver && (
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3 text-[14px] text-[#0F241D]">
          <input
            type="checkbox"
            checked={riskAck}
            onChange={(e) => setRiskAck(e.target.checked)}
            className="mt-1 h-5 w-5 accent-[#0F241D]"
          />
          <span>
            Lịch này cách ngày mở thông tin {diffDays} ngày (quá {warningDays} ngày). Tôi đã hiểu có thể mất hoặc bị hạn
            chế quyền hoàn tiền.
          </span>
        </label>
      )}
      <InlineError message={error} />
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        {onDone && (
          <button type="button" disabled={pending} onClick={onDone} className={BTN_SECONDARY}>
            Hủy
          </button>
        )}
        <button type="submit" disabled={pending} className={BTN_PRIMARY}>
          {pending ? 'Đang gửi...' : 'Gửi đề xuất lịch dạy thử'}
        </button>
      </div>
    </form>
  );
};

/* ---------- 2.2.4 HĐ13–HĐ14: đề xuất lịch học chính thức ---------- */
interface SlotDraft extends OfficialScheduleSlot {
  key: string;
}

const newSlotDraft = (weekday = 1): SlotDraft => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  weekday,
  start: '18:00',
  end: '19:30',
});

const OfficialScheduleForm: React.FC<{ cls: ClassPosting; onDone?: () => void }> = ({ cls, onDone }) => {
  const { proposeOfficialSchedule } = useTikTeach();
  const [startDate, setStartDate] = useState('');
  const [slots, setSlots] = useState<SlotDraft[]>(() => [newSlotDraft(1), newSlotDraft(3)]);
  const [mode, setMode] = useState<'Trực tiếp' | 'Trực tuyến'>(cls.mode);
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const updateSlot = (key: string, patch: Partial<OfficialScheduleSlot>) =>
    setSlots((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    if (!startDate) {
      setError('Vui lòng chọn ngày bắt đầu.');
      return;
    }
    if (slots.length === 0) {
      setError('Cần ít nhất một khung giờ học mỗi tuần.');
      return;
    }
    if (slots.some((s) => !s.start || !s.end || s.end <= s.start)) {
      setError('Mỗi khung giờ cần có giờ kết thúc sau giờ bắt đầu.');
      return;
    }
    setPending(true);
    setError('');
    const res = await proposeOfficialSchedule(cls.id, {
      startDate,
      slots: slots.map(({ weekday, start, end }) => ({ weekday, start, end })),
      mode,
      location: location.trim(),
      note: note.trim() || undefined,
    });
    setPending(false);
    if (!res.ok) {
      setError(res.error || 'Không thể gửi đề xuất lịch học, vui lòng thử lại.');
      return;
    }
    onDone?.();
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4 rounded-lg border border-[#D8DFDC] bg-[#ECEFED]/50 p-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`os-start-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
            Ngày bắt đầu
          </label>
          <input
            id={`os-start-${cls.id}`}
            type="date"
            min={todayYmd()}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={`font-mono-tabular ${INPUT_CLASS}`}
          />
        </div>
        <div>
          <label htmlFor={`os-mode-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
            Hình thức
          </label>
          <select
            id={`os-mode-${cls.id}`}
            value={mode}
            onChange={(e) => setMode(e.target.value as 'Trực tiếp' | 'Trực tuyến')}
            className={INPUT_CLASS}
          >
            <option value="Trực tiếp">Trực tiếp</option>
            <option value="Trực tuyến">Trực tuyến</option>
          </select>
        </div>
        <div>
          <label htmlFor={`os-loc-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
            {mode === 'Trực tuyến' ? 'Nền tảng / đường dẫn' : 'Địa điểm'}
          </label>
          <input
            id={`os-loc-${cls.id}`}
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <fieldset>
        <legend className="text-[14px] font-semibold text-[#0F241D]">Khung giờ học hằng tuần</legend>
        <ul className="mt-2 space-y-2">
          {slots.map((slot, idx) => (
            <li key={slot.key} className="flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor={`os-wd-${slot.key}`} className="block text-[13px] text-[#51605A]">
                  Buổi {idx + 1}
                </label>
                <select
                  id={`os-wd-${slot.key}`}
                  value={slot.weekday}
                  onChange={(e) => updateSlot(slot.key, { weekday: Number(e.target.value) })}
                  className="mt-1 min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      {WEEKDAY_LABELS[d]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={`os-st-${slot.key}`} className="block text-[13px] text-[#51605A]">
                  Từ
                </label>
                <input
                  id={`os-st-${slot.key}`}
                  type="time"
                  value={slot.start}
                  onChange={(e) => updateSlot(slot.key, { start: e.target.value })}
                  className="font-mono-tabular mt-1 min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                />
              </div>
              <div>
                <label htmlFor={`os-en-${slot.key}`} className="block text-[13px] text-[#51605A]">
                  Đến
                </label>
                <input
                  id={`os-en-${slot.key}`}
                  type="time"
                  value={slot.end}
                  onChange={(e) => updateSlot(slot.key, { end: e.target.value })}
                  className="font-mono-tabular mt-1 min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                />
              </div>
              <button
                type="button"
                disabled={slots.length <= 1}
                onClick={() => setSlots((prev) => prev.filter((s) => s.key !== slot.key))}
                aria-label={`Xóa buổi ${idx + 1}`}
                className="min-h-[44px] px-3 text-[14px] font-semibold text-[#C22E2E] hover:underline disabled:opacity-40"
              >
                Xóa
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={slots.length >= 7}
          onClick={() => setSlots((prev) => [...prev, newSlotDraft(Math.min(7, (prev[prev.length - 1]?.weekday ?? 0) + 2))])}
          className="mt-2 text-[14px] font-semibold text-[#1B5E4A] underline underline-offset-4 disabled:opacity-40"
        >
          + Thêm buổi
        </button>
      </fieldset>

      <div>
        <label htmlFor={`os-note-${cls.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
          Ghi chú (tùy chọn)
        </label>
        <textarea
          id={`os-note-${cls.id}`}
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={TEXTAREA_CLASS}
        />
      </div>

      <InlineError message={error} />
      <div className="flex flex-wrap justify-end gap-3">
        {onDone && (
          <button type="button" disabled={pending} onClick={onDone} className={BTN_SECONDARY}>
            Hủy
          </button>
        )}
        <button type="submit" disabled={pending} className={BTN_PRIMARY}>
          {pending ? 'Đang gửi...' : 'Gửi đề xuất lịch học'}
        </button>
      </div>
    </form>
  );
};

const formatSlots = (slots: OfficialScheduleSlot[]) =>
  slots.map((s) => `${WEEKDAY_LABELS[s.weekday] || `Thứ ${s.weekday}`} ${s.start}–${s.end}`).join(', ');

const OfficialScheduleDetails: React.FC<{ schedule: OfficialSchedule }> = ({ schedule }) => (
  <dl className="mt-3 grid gap-3 text-[15px] sm:grid-cols-2">
    <div>
      <dt className="text-[#51605A]">Bắt đầu từ</dt>
      <dd className="font-mono-tabular font-bold text-[#0F241D]">{formatDateVi(schedule.startDate)}</dd>
    </div>
    <div>
      <dt className="text-[#51605A]">Số buổi/tuần</dt>
      <dd className="font-mono-tabular font-bold text-[#0F241D]">{schedule.sessionsPerWeek}</dd>
    </div>
    <div className="sm:col-span-2">
      <dt className="text-[#51605A]">Khung giờ</dt>
      <dd className="font-semibold text-[#0F241D]">{formatSlots(schedule.slots)}</dd>
    </div>
    <div>
      <dt className="text-[#51605A]">Hình thức</dt>
      <dd className="font-semibold text-[#0F241D]">{schedule.mode}</dd>
    </div>
    <div>
      <dt className="text-[#51605A]">Địa điểm</dt>
      <dd className="font-semibold text-[#0F241D]">{schedule.location || '—'}</dd>
    </div>
    {schedule.note && (
      <div className="sm:col-span-2">
        <dt className="text-[#51605A]">Ghi chú</dt>
        <dd className="text-[#0F241D]">{schedule.note}</dd>
      </div>
    )}
  </dl>
);

const PendingOfficialResponse: React.FC<{ schedule: OfficialSchedule }> = ({ schedule }) => {
  const { respondOfficialSchedule } = useTikTeach();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const respond = async (decision: 'agree' | 'reject') => {
    if (pending) return;
    if (decision === 'reject' && !reason.trim()) {
      setError('Vui lòng nêu lý do không đồng ý.');
      return;
    }
    setPending(true);
    setError('');
    const res = await respondOfficialSchedule(schedule.id, decision, decision === 'reject' ? reason.trim() : undefined);
    setPending(false);
    if (!res.ok) setError(res.error || 'Không thể gửi phản hồi, vui lòng thử lại.');
  };

  return (
    <div className="mt-4">
      {rejecting ? (
        <div>
          <label htmlFor={`os-rej-${schedule.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
            Lý do không đồng ý / khung giờ bạn muốn đổi
          </label>
          <textarea
            id={`os-rej-${schedule.id}`}
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={TEXTAREA_CLASS}
          />
        </div>
      ) : null}
      <InlineError message={error} />
      <div className="mt-3 flex flex-wrap gap-3">
        {rejecting ? (
          <>
            <button type="button" disabled={pending} onClick={() => setRejecting(false)} className={BTN_SECONDARY}>
              Quay lại
            </button>
            <button type="button" disabled={pending} onClick={() => respond('reject')} className={BTN_DANGER}>
              {pending ? 'Đang gửi...' : 'Gửi từ chối'}
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={pending} onClick={() => respond('agree')} className={BTN_PRIMARY}>
              {pending ? 'Đang gửi...' : 'Đồng ý lịch học'}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setError('');
                setRejecting(true);
              }}
              className={BTN_DANGER}
            >
              Không đồng ý
            </button>
          </>
        )}
      </div>
    </div>
  );
};

const OfficialScheduleSection: React.FC<{ cls: ClassPosting }> = ({ cls }) => {
  const { state } = useTikTeach();
  const [formOpen, setFormOpen] = useState(false);
  const list = (state.officialSchedules || [])
    .filter((s) => s.classId === cls.id)
    .sort((a, b) => Date.parse(b.proposedAt) - Date.parse(a.proposedAt));
  const agreed = list.find((s) => s.status === 'Đã chốt');
  const waiting = list.find((s) => s.status === 'Chờ xác nhận');
  const latest = list[0];
  const lastRejected = latest && latest.status === 'Bị từ chối' ? latest : undefined;
  const canPropose = cls.status === 'Dạy chính thức';
  const showForm = canPropose && (formOpen || (!agreed && !waiting));

  return (
    <section aria-labelledby={`os-title-${cls.id}`} className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-4">
        <h2 id={`os-title-${cls.id}`} className="text-[20px] font-bold text-[#0F241D]">
          Lịch học chính thức
        </h2>
        {agreed && (
          <span className="rounded-md border border-[#1B5E4A]/50 bg-[#E8F2EE] px-3 py-1 text-[14px] font-semibold text-[#0F241D]">
            Đã chốt (phiên bản {agreed.version})
          </span>
        )}
      </div>

      {agreed ? (
        <OfficialScheduleDetails schedule={agreed} />
      ) : (
        <p className="mt-3 text-[14px] text-[#51605A]">Chưa có lịch học chính thức được hai bên thống nhất.</p>
      )}

      {waiting && (
        <div className="mt-5 rounded-lg border border-[#F0C4B4] bg-[#FDF0EA]/60 p-4">
          <p className="text-[15px] font-bold text-[#0F241D]">
            {waiting.proposedByRole === 'tutor'
              ? `Gia sư đề xuất lịch mới (phiên bản ${waiting.version}) — chờ bạn xác nhận`
              : `Bạn đã đề xuất lịch (phiên bản ${waiting.version}) — chờ gia sư xác nhận`}
          </p>
          <OfficialScheduleDetails schedule={waiting} />
          {waiting.proposedByRole === 'tutor' && <PendingOfficialResponse key={waiting.id} schedule={waiting} />}
        </div>
      )}

      {lastRejected && !waiting && (
        <div className="mt-4 rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-4 text-[14px] text-[#0F241D]">
          <strong className="text-[#C22E2E]">
            {lastRejected.proposedByRole === 'parent' ? 'Gia sư' : 'Bạn'} không đồng ý lịch phiên bản {lastRejected.version}:
          </strong>{' '}
          {lastRejected.rejectReason}
        </div>
      )}

      {canPropose &&
        (showForm ? (
          <OfficialScheduleForm cls={cls} onDone={agreed || waiting ? () => setFormOpen(false) : undefined} />
        ) : (
          <button type="button" onClick={() => setFormOpen(true)} className={`mt-5 ${BTN_SECONDARY}`}>
            {waiting ? 'Đề xuất lịch khác' : 'Đề xuất thay đổi lịch học'}
          </button>
        ))}
    </section>
  );
};

/* ---------- 2.2.4 HĐ15: nhật ký buổi học chính thức ---------- */
const LessonLogItem: React.FC<{ log: TrialLog }> = ({ log }) => {
  const { confirmLessonLog } = useTikTeach();
  const [issueOpen, setIssueOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [escalate, setEscalate] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const status = log.parentConfirmation || 'Chờ xác nhận';

  const submit = async (decision: 'confirm' | 'issue') => {
    if (pending) return;
    if (decision === 'issue' && !feedback.trim()) {
      setError('Vui lòng mô tả vấn đề phát sinh.');
      return;
    }
    setPending(true);
    setError('');
    const res =
      decision === 'confirm'
        ? await confirmLessonLog(log.id, 'confirm')
        : await confirmLessonLog(log.id, 'issue', feedback.trim(), escalate);
    setPending(false);
    if (!res.ok) setError(res.error || 'Không thể gửi xác nhận, vui lòng thử lại.');
  };

  const tone =
    status === 'Đã xác nhận'
      ? 'border-[#1B5E4A]/50 bg-[#E8F2EE] text-[#0F241D]'
      : status === 'Có phản hồi'
      ? 'border-[#C22E2E]/40 bg-[#FDECEC] text-[#C22E2E]'
      : 'border-[#9A3412]/40 bg-[#FDF0EA] text-[#9A3412]';

  return (
    <li className="rounded-lg border border-[#D8DFDC] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono-tabular text-[15px] font-bold text-[#0F241D]">
          {formatDateVi(log.sessionDate)} · {log.durationMinutes} phút
        </p>
        <span className={`rounded-md border px-2.5 py-0.5 text-[13px] font-semibold ${tone}`}>{status}</span>
      </div>
      <p className="mt-2 text-[15px] text-[#0F241D]">
        <strong>Nội dung:</strong> {log.content}
      </p>
      {log.tutorComment && (
        <p className="mt-1 text-[14px] text-[#51605A]">
          <strong>Nhận xét của gia sư:</strong> {log.tutorComment}
        </p>
      )}
      {log.parentFeedback && (
        <p className="mt-1 text-[14px] text-[#0F241D]">
          <strong>Phản hồi của bạn:</strong> {log.parentFeedback}
        </p>
      )}

      {status === 'Chờ xác nhận' && (
        <div className="mt-3">
          {issueOpen && (
            <div className="space-y-2">
              <label htmlFor={`ll-fb-${log.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
                Mô tả vấn đề của buổi học
              </label>
              <textarea
                id={`ll-fb-${log.id}`}
                rows={3}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                className={TEXTAREA_CLASS}
              />
              <label className="flex cursor-pointer items-start gap-3 text-[14px] text-[#0F241D]">
                <input
                  type="checkbox"
                  checked={escalate}
                  onChange={(e) => setEscalate(e.target.checked)}
                  className="mt-0.5 h-5 w-5 accent-[#0F241D]"
                />
                <span>Mở hồ sơ xử lý để quản trị viên can thiệp</span>
              </label>
            </div>
          )}
          <InlineError message={error} />
          <div className="mt-3 flex flex-wrap gap-3">
            {issueOpen ? (
              <>
                <button type="button" disabled={pending} onClick={() => setIssueOpen(false)} className={BTN_SECONDARY}>
                  Quay lại
                </button>
                <button type="button" disabled={pending} onClick={() => submit('issue')} className={BTN_DANGER}>
                  {pending ? 'Đang gửi...' : 'Gửi phản hồi'}
                </button>
              </>
            ) : (
              <>
                <button type="button" disabled={pending} onClick={() => submit('confirm')} className={BTN_PRIMARY}>
                  {pending ? 'Đang gửi...' : 'Xác nhận buổi học'}
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setError('');
                    setIssueOpen(true);
                  }}
                  className={BTN_DANGER}
                >
                  Báo vấn đề
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </li>
  );
};

const LessonLogsSection: React.FC<{ logs: TrialLog[] }> = ({ logs }) => {
  const pendingCount = logs.filter((l) => (l.parentConfirmation || 'Chờ xác nhận') === 'Chờ xác nhận').length;
  return (
    <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-4">
        <h2 className="text-[20px] font-bold text-[#0F241D]">Nhật ký buổi học</h2>
        {pendingCount > 0 && (
          <span className="font-mono-tabular text-[14px] font-semibold text-[#9A3412]">{pendingCount} buổi chờ xác nhận</span>
        )}
      </div>
      {logs.length === 0 ? (
        <p className="mt-3 text-[14px] text-[#51605A]">Gia sư chưa ghi nhật ký buổi học nào.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {logs.map((log) => (
            <LessonLogItem key={log.id} log={log} />
          ))}
        </ul>
      )}
    </section>
  );
};

/* ============================================================================
 * PG-11 · LỊCH DẠY THỬ, LỊCH CHÍNH THỨC & NHẬT KÝ BUỔI HỌC (PHỤ HUYNH)
 * ========================================================================== */
export const ParentTrialSchedulePage: React.FC<{ classId: string }> = ({ classId }) => {
  const { state, respondTrialSchedule, navigate } = useTikTeach();
  const isScheduleLoading = usePerceivedLoading([classId], 160);

  const [rejectOpen, setRejectOpen] = useState(false);
  const [riskOpen, setRiskOpen] = useState(false);
  const [riskChecked, setRiskChecked] = useState(false);
  const [proposeOpen, setProposeOpen] = useState(false);
  const [respondPending, setRespondPending] = useState(false);
  const [respondError, setRespondError] = useState('');

  const cls =
    state.classes.find((c) => c.id === classId) ||
    state.classes.find((c) => c.status === 'Chờ dạy thử') ||
    state.classes[0];
  if (!cls) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-8 sm:px-6">
        <p className="text-[16px] text-[#51605A]">Không tìm thấy lớp học.</p>
      </div>
    );
  }

  // Lịch hiện hành luôn ở đầu mảng; bỏ qua lịch đã bị thay thế
  const schedule = state.trialSchedules.find((s) => s.classId === cls.id && !s.superseded);
  const assignedTutor = state.tutors.find((t) => t.id === cls.assignedTutorId);
  const tutorCommute =
    assignedTutor && (schedule?.mode ?? cls.mode) !== 'Trực tuyến'
      ? {
          origin: assignedTutor.homeDistrict || assignedTutor.districts[0] || 'Cầu Giấy',
          ...calculateHanoiCommute(
            findHanoiPoint(assignedTutor.homeDistrict || assignedTutor.districts[0] || 'Cầu Giấy'),
            cls.district
          ),
        }
      : null;
  const classLogs = state.trialLogs.filter((l) => l.classId === cls.id);
  const trialDone = classLogs.some((l) => (l.sessionType || 'Dạy thử') === 'Dạy thử' && l.completed);
  const lessonLogs = classLogs
    .filter((l) => l.sessionType === 'Chính thức')
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
  const canArrangeTrial =
    Boolean(cls.unlockedAt) && ['Đã mở thông tin', 'Chờ dạy thử'].includes(cls.status) && !trialDone;
  const isOfficialPhase = cls.status === 'Dạy chính thức' || (state.officialSchedules || []).some((s) => s.classId === cls.id);

  const tutorStatus = schedule?.tutorStatus ?? 'Đã xác nhận';
  const parentRejected = schedule?.parentStatus === 'Từ chối';
  const tutorRejected = schedule?.tutorStatus === 'Từ chối';
  const scheduleRejected = parentRejected || tutorRejected;
  const showProposalForm = canArrangeTrial && (!schedule || scheduleRejected || proposeOpen);

  const statusLabel = !schedule
    ? ''
    : scheduleRejected
    ? parentRejected
      ? 'Bạn đã từ chối'
      : 'Gia sư đã từ chối'
    : schedule.parentStatus === 'Chờ phản hồi'
    ? 'Chờ bạn xác nhận'
    : tutorStatus === 'Chờ phản hồi'
    ? 'Chờ gia sư xác nhận'
    : 'Hai bên đã xác nhận';

  const doRespond = async (decision: 'Đã xác nhận' | 'Từ chối', reason?: string, riskAck?: boolean) => {
    if (respondPending) return false;
    setRespondPending(true);
    setRespondError('');
    const res = await respondTrialSchedule(cls.id, decision, reason, riskAck);
    setRespondPending(false);
    if (!res.ok) {
      setRespondError(res.error || 'Không thể gửi phản hồi, vui lòng thử lại.');
      return false;
    }
    return true;
  };

  return (
    <div className="mx-auto max-w-[900px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">{cls.code}</span>
          <h1 className="mt-1 text-[28px] font-bold leading-snug text-[#0F241D] sm:text-[32px]">
            {isOfficialPhase ? 'Lịch học' : 'Lịch dạy thử'} — {cls.subject} {cls.grade}
          </h1>
        </div>
        <StatusBadge status={cls.status} />
      </div>

      <StateGuard isLoading={isScheduleLoading} loadingVariant="list" skeletonCount={2}>
        <div className="mt-6 space-y-5">
          {!schedule && !canArrangeTrial && !isOfficialPhase && (
            <div className="rounded-xl border border-dashed border-[#D8DFDC] bg-white p-6 text-[15px] text-[#51605A]">
              <p>
                {cls.unlockedAt
                  ? 'Chưa có lịch dạy thử cho lớp này.'
                  : 'Lịch dạy thử được sắp xếp sau khi gia sư thanh toán phí nhận lớp và thông tin liên hệ được mở.'}
              </p>
              {cls.unlockedAt && (
                <button type="button" onClick={() => navigate(`/lop/${cls.id}/tin-nhan`)} className={`mt-3 ${BTN_SECONDARY}`}>
                  Mở tin nhắn trong lớp
                </button>
              )}
            </div>
          )}

          {schedule && (
            <>
              {schedule.isOver14Days && (
                <div role="alert" className="rounded-xl border border-[#F0C4B4] bg-[#FDF0EA] p-5 text-[#9A3412]">
                  <p className="flex items-center gap-2 text-[16px] font-bold">
                    <AlertTriangle className="h-5 w-5 shrink-0 text-[#C84B28]" aria-hidden="true" />
                    <span>Lưu ý: Lịch dạy thử cách ngày mở thông tin quá {state.config.trialWarningDays} ngày</span>
                  </p>
                  <p className="mt-1 text-[15px] text-[#0F241D]">
                    Các lịch hẹn quá {state.config.trialWarningDays} ngày kể từ thời điểm mở thông tin có thể mất hoặc bị hạn
                    chế quyền hoàn tiền.
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)] sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-4">
                  <div>
                    <h2 className="text-[20px] font-bold text-[#0F241D]">Buổi dạy thử</h2>
                    <p className="text-[14px] text-[#51605A]">
                      Đề xuất bởi {schedule.proposedByRole === 'parent' ? 'bạn' : 'gia sư'} ·{' '}
                      {formatDateTimeVi(schedule.proposedAt)}
                    </p>
                  </div>
                  <span
                    className={`rounded-md border px-3 py-1 text-[14px] font-semibold ${
                      scheduleRejected
                        ? 'border-[#C22E2E]/40 bg-[#FDECEC] text-[#C22E2E]'
                        : 'border-[#1B5E4A]/50 bg-[#E8F2EE] text-[#0F241D]'
                    }`}
                  >
                    {statusLabel}
                  </span>
                </div>

                {tutorCommute && assignedTutor && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-4 py-3 text-[14px]">
                    <span className="text-[#51605A]">
                      Gia sư <strong className="text-[#0F241D]">{assignedTutor.fullName}</strong> xuất phát từ{' '}
                      <strong className="text-[#0F241D]">{tutorCommute.origin}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono-tabular font-bold text-[#1B5E4A]">
                      <MapPin className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
                      <span>
                        {tutorCommute.km} km · ~{tutorCommute.minutes} phút ({tutorCommute.band})
                      </span>
                    </span>
                  </div>
                )}

                <dl className="mt-4 grid gap-4 text-[15px] sm:grid-cols-2">
                  <div>
                    <dt className="text-[#51605A]">Ngày học</dt>
                    <dd className="font-mono-tabular font-bold text-[#0F241D]">{formatDateVi(schedule.date)}</dd>
                  </div>
                  <div>
                    <dt className="text-[#51605A]">Giờ bắt đầu</dt>
                    <dd className="font-mono-tabular font-bold text-[#0F241D]">{schedule.time}</dd>
                  </div>
                  <div>
                    <dt className="text-[#51605A]">Hình thức</dt>
                    <dd className="font-semibold text-[#0F241D]">{schedule.mode}</dd>
                  </div>
                  <div>
                    <dt className="text-[#51605A]">Địa điểm</dt>
                    <dd className="font-semibold text-[#0F241D]">{schedule.location}</dd>
                  </div>
                  <div>
                    <dt className="text-[#51605A]">Phụ huynh</dt>
                    <dd className="font-semibold text-[#0F241D]">{schedule.parentStatus}</dd>
                  </div>
                  <div>
                    <dt className="text-[#51605A]">Gia sư</dt>
                    <dd className="font-semibold text-[#0F241D]">{tutorStatus}</dd>
                  </div>
                  {schedule.note && (
                    <div className="sm:col-span-2">
                      <dt className="text-[#51605A]">Ghi chú</dt>
                      <dd className="text-[#0F241D]">{schedule.note}</dd>
                    </div>
                  )}
                </dl>

                {!scheduleRejected && (schedule.parentStatus === 'Chờ phản hồi' || tutorStatus === 'Chờ phản hồi') && (
                  <div className="mt-5 border-t border-[#D8DFDC] pt-4 text-[14px] text-[#51605A]">
                    <p aria-live="polite">
                      <strong>Tự động xác nhận:</strong> Hệ thống sẽ tự xác nhận nếu{' '}
                      {schedule.parentStatus === 'Chờ phản hồi' ? 'gia đình' : 'gia sư'} không phản hồi trước{' '}
                      <span className="font-mono-tabular font-semibold text-[#0F241D]">
                        {formatDateTimeVi(schedule.autoConfirmAt)}
                      </span>
                      .
                    </p>
                  </div>
                )}

                {scheduleRejected && schedule.rejectReason && (
                  <div className="mt-4 rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-4 text-[14px] text-[#0F241D]">
                    <strong className="text-[#C22E2E]">
                      {parentRejected ? 'Bạn đã từ chối lịch này:' : 'Gia sư không đồng ý lịch này:'}
                    </strong>{' '}
                    {schedule.rejectReason}
                  </div>
                )}

                {!rejectOpen && !riskOpen && <InlineError message={respondError} />}

                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  {schedule.parentStatus === 'Chờ phản hồi' && !scheduleRejected && (
                    <>
                      <button
                        type="button"
                        disabled={respondPending}
                        onClick={() => {
                          setRespondError('');
                          if (schedule.isOver14Days) {
                            setRiskChecked(false);
                            setRiskOpen(true);
                          } else {
                            void doRespond('Đã xác nhận');
                          }
                        }}
                        className={BTN_PRIMARY}
                      >
                        {respondPending ? 'Đang gửi...' : 'Xác nhận lịch dạy thử'}
                      </button>
                      <button
                        type="button"
                        disabled={respondPending}
                        onClick={() => {
                          setRespondError('');
                          setRejectOpen(true);
                        }}
                        className={BTN_DANGER}
                      >
                        Từ chối lịch này
                      </button>
                    </>
                  )}
                  {canArrangeTrial && !scheduleRejected && !proposeOpen && (
                    <button type="button" onClick={() => setProposeOpen(true)} className={BTN_SECONDARY}>
                      Đề xuất lịch khác
                    </button>
                  )}
                  {cls.status === 'Chờ dạy thử' && (
                    <a
                      href={`/lop/${cls.id}/xac-nhan`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/lop/${cls.id}/xac-nhan`);
                      }}
                      className={BTN_SECONDARY}
                    >
                      Xác nhận sau dạy thử
                    </a>
                  )}
                </div>
              </div>
            </>
          )}

          {showProposalForm && (
            <TrialProposalForm
              key={schedule?.id || 'new'}
              cls={cls}
              onDone={schedule && !scheduleRejected ? () => setProposeOpen(false) : undefined}
            />
          )}

          {isOfficialPhase && (
            <>
              <OfficialScheduleSection cls={cls} />
              <LessonLogsSection logs={lessonLogs} />
            </>
          )}
        </div>
      </StateGuard>

      <ConfirmModal
        open={rejectOpen}
        title="Từ chối lịch dạy thử"
        consequence="Gia sư sẽ nhận thông báo kèm lý do của bạn. Sau đó một trong hai bên có thể đề xuất lịch mới."
        confirmLabel={respondPending ? 'Đang gửi...' : 'Gửi từ chối lịch'}
        danger
        requireReason
        reasonLabel="Lý do từ chối hoặc khung giờ bạn muốn đề xuất lại"
        disableConfirm={respondPending}
        onCancel={() => {
          if (!respondPending) setRejectOpen(false);
        }}
        onConfirm={async (reason) => {
          if (await doRespond('Từ chối', reason)) setRejectOpen(false);
        }}
      >
        {respondError ? (
          <p role="alert" className="text-[14px] font-semibold text-[#C22E2E]">
            {respondError}
          </p>
        ) : null}
      </ConfirmModal>

      <ConfirmModal
        open={riskOpen}
        title="Xác nhận lịch dạy thử quá 14 ngày"
        consequence="Lịch học này vượt quá ngưỡng 14 ngày kể từ khi gia sư mở thông tin. Hệ thống sẽ lưu xác nhận của bạn."
        confirmLabel={respondPending ? 'Đang gửi...' : 'Tôi đồng ý xác nhận lịch'}
        disableConfirm={!riskChecked || respondPending}
        onCancel={() => {
          if (!respondPending) setRiskOpen(false);
        }}
        onConfirm={async () => {
          if (await doRespond('Đã xác nhận', undefined, true)) setRiskOpen(false);
        }}
      >
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3 text-[14px] text-[#0F241D]">
          <input
            type="checkbox"
            checked={riskChecked}
            onChange={(e) => setRiskChecked(e.target.checked)}
            className="mt-1 h-5 w-5 accent-[#0F241D]"
          />
          <span>Tôi đã hiểu có thể mất hoặc bị hạn chế quyền hoàn tiền</span>
        </label>
        {respondError ? (
          <p role="alert" className="mt-3 text-[14px] font-semibold text-[#C22E2E]">
            {respondError}
          </p>
        ) : null}
      </ConfirmModal>
    </div>
  );
};
