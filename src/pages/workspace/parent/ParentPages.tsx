import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { IMAGE_ASSETS } from '../../../data/seedData';
import { useTikTeach } from '../../../store/TikTeachContext';
import { ClassPosting } from '../../../types/tikteach';
import { usePerceivedLoading } from '../../../components/ui/EditorialSkeletons';
import {
  ConfirmModal,
  DeadlineText,
  ResilientImage,
  StateGuard,
  StatusBadge,
} from '../../../components/ui/SharedUI';
import {
  detectContactViolation,
  formatDateTimeVi,
  formatDateVi,
  formatVnd,
} from '../../../utils/format';
import { HANOI_GEO_POINTS, calculateHanoiCommute, findHanoiPoint } from '../../../utils/hanoiMap';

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
        <a href="/" onClick={(event) => { event.preventDefault(); navigate('/'); }}
          className="mb-4 inline-flex min-h-[44px] items-center font-semibold text-[#1B5E4A] hover:underline">
          ← Quay về trang chủ
        </a>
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
                    onClick={async () => {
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
                    onClick={async () => {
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
                      const result = await submitNewClass();
                      if (!result.ok || !result.createdClass) {
                        setErrors([result.error || 'Không thể gửi bài đăng.']);
                        return;
                      }
                      setDirty(false);
                      setSubmittedClass(result.createdClass);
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
  const isPostsLoading = usePerceivedLoading([activeTab], 160);

  const myPosts = state.classes.filter((c) => c.parentId === state.currentParentId);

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
              const appCount = state.applications.filter((a) => a.classId === post.id).length;

              let primaryAction: { label: string; onClick: () => void } = {
                label: 'Xem ứng viên',
                onClick: () => navigate(`/phu-huynh/bai-dang/${post.id}`),
              };

              if (post.moderationStatus === 'Yêu cầu sửa' || post.moderationStatus === 'Từ chối') {
                primaryAction = {
                  label: 'Sửa và gửi lại',
                  onClick: () => {
                    setEditingPost(post);
                    setEditSchedule(post.scheduleText);
                    setEditRequirements(post.requirements);
                  },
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
                          <span className="rounded-md border border-[#9A3412]/40 bg-[#FDF0EA] px-2.5 py-0.5 text-[13px] font-semibold text-[#9A3412]">
                            Duyệt: {post.moderationStatus}
                          </span>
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
                          onClick={() => setClosingId(post.id)}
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
          <div className="tt-popover-in w-full max-w-lg rounded-xl border border-[#0F241D]/20 bg-white p-6 shadow-[0_20px_48px_rgba(15,36,29,0.18)]">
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
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="tt-press min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-5 text-[14px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  resubmitClass(editingPost.id, {
                    scheduleText: editSchedule,
                    requirements: editRequirements,
                  });
                  setEditingPost(null);
                }}
                className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
              >
                Gửi duyệt lại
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
        onCancel={() => setClosingId(null)}
        onConfirm={(reason) => {
          if (closingId) closeClassPost(closingId, reason);
          setClosingId(null);
        }}
      />
    </div>
  );
};

/* ============================================================================
 * PG-10 · CHI TIẾT BÀI ĐĂNG VÀ ỨNG VIÊN (CHỌN TỐI ĐA 3 + LÊN/XUỐNG)
 * ========================================================================== */
export const ParentPostDetailPage: React.FC<{ classId: string }> = ({ classId }) => {
  const { state, navigate, selectTutorsForClass } = useTikTeach();
  const cls = state.classes.find((c) => c.id === classId) || state.classes[0];
  const apps = state.applications.filter((a) => a.classId === cls.id);
  const isCandidatesLoading = usePerceivedLoading([classId], 180);

  const [summaryOpen, setSummaryOpen] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<string[]>(cls.selectedTutorIds || []);
  const [submitError, setSubmitError] = useState('');
  const [sortBy, setSortBy] = useState<'match' | 'distance'>('match');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | null>(null);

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
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .filter(({ commute }) => (maxDistanceKm === null || cls.mode === 'Trực tuyến' ? true : commute.km <= maxDistanceKm))
    .sort((a, b) =>
      sortBy === 'distance' ? a.commute.km - b.commute.km : b.app.matchScore - a.app.matchScore
    );

  const toggleSelect = (tutorId: string) => {
    setSubmitError('');
    setSelectedOrder((prev) => {
      if (prev.includes(tutorId)) return prev.filter((id) => id !== tutorId);
      if (prev.length >= 3) return prev;
      return [...prev, tutorId];
    });
  };

  const moveOrder = (index: number, direction: -1 | 1) => {
    setSelectedOrder((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 pb-28 sm:px-6 sm:py-8 lg:pb-12">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">{cls.code}</span>
            <StatusBadge status={cls.status} />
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
          <p className="mt-2 text-[15px] leading-relaxed text-[#51605A]">{cls.requirements}</p>
        </section>
      )}

      {cls.assignedTutorId && (
        <div className="mt-5 rounded-xl border border-[#1B5E4A]/50 bg-[#E8F2EE]/55 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[16px] font-bold text-[#0F241D]">
                Lớp đã chốt gia sư ưu tiên số 1:{' '}
                {state.tutors.find((t) => t.id === cls.assignedTutorId)?.fullName}
              </p>
              <p className="mt-1 text-[15px] text-[#51605A]">
                Hệ thống đã khóa chốt 1 gia sư duy nhất và đang chờ gia sư thanh toán phí nhận lớp.
              </p>
            </div>
            {cls.paymentDeadline && <DeadlineText deadlineIso={cls.paymentDeadline} prefix="Hạn thanh toán" />}
          </div>
        </div>
      )}

      {/* Mobile-first Sort & Distance Filter Bar */}
      {apps.length > 0 && (
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] font-semibold text-[#51605A]">Sắp xếp:</span>
            <button
              type="button"
              onClick={() => setSortBy('match')}
              className={`tt-press min-h-[40px] rounded-lg px-3.5 text-[14px] font-semibold ${
                sortBy === 'match'
                  ? 'bg-[#0F241D] text-white'
                  : 'border border-[#D8DFDC] bg-white text-[#0F241D]'
              }`}
            >
              Phù hợp nhất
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
              Gần nhà nhất
            </button>
          </div>

          {cls.mode !== 'Trực tuyến' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[14px] font-semibold text-[#51605A]">Khoảng cách:</span>
              {[
                { label: 'Tất cả', val: null },
                { label: '≤ 3 km', val: 3 },
                { label: '≤ 5 km', val: 5 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setMaxDistanceKm(opt.val)}
                  className={`tt-press min-h-[40px] rounded-lg px-3.5 text-[14px] font-semibold ${
                    maxDistanceKm === opt.val
                      ? 'bg-[#1B5E4A] text-white'
                      : 'border border-[#D8DFDC] bg-white text-[#0F241D]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <StateGuard
            isLoading={isCandidatesLoading}
            loadingVariant="list"
            skeletonCount={3}
            isEmpty={enrichedApps.length === 0}
            emptyTitle={
              apps.length === 0
                ? 'Chưa có gia sư ứng tuyển. Chúng tôi sẽ báo khi có.'
                : 'Không có ứng viên nào trong bán kính đã chọn.'
            }
            emptyActionLabel={apps.length > 0 ? 'Hiện tất cả ứng viên' : undefined}
            onEmptyAction={apps.length > 0 ? () => setMaxDistanceKm(null) : undefined}
          >
            <div className="space-y-5">
              {enrichedApps.map(({ app, tutor, homeDist, commute }) => {
                const isSelected = selectedOrder.includes(tutor.id);
                const limitReached = selectedOrder.length >= 3 && !isSelected;
                const unavailable = Boolean(tutor.isBusyElsewhere);

                return (
                  <article
                    key={app.id}
                    className={`rounded-xl border p-5 shadow-[var(--shadow-surface)] transition-colors sm:p-6 ${
                      unavailable
                        ? 'border-[#D8DFDC] bg-[#ECEFED] opacity-80'
                        : isSelected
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
                        <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-start">
                          <div>
                            <h2 className="font-display text-[21px] font-bold text-[#0F241D]">{tutor.fullName}</h2>
                            <p className="tt-caption text-[15px] text-[#51605A]">
                              {tutor.university} · {tutor.major}
                            </p>
                          </div>
                          <div className="rounded-lg border border-[#F0C4B4] bg-[#FDF0EA] px-3.5 py-2 sm:text-right">
                            <p className="font-display text-[17px] font-bold tabular-nums text-[#C84B28]">
                              {app.matchScore}/100 điểm phù hợp
                            </p>
                            <p className="font-mono-tabular text-[14px] font-medium text-[#0F241D]">
                              Uy tín: {tutor.reputationScore} · {formatVnd(tutor.expectedFee)}/buổi
                            </p>
                          </div>
                        </div>

                        {/* Distance Indicator for Parent */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-3.5 py-2.5 text-[14px]">
                          {cls.mode === 'Trực tuyến' ? (
                            <span className="font-semibold text-[#235699]">Dạy trực tuyến · Không cần di chuyển</span>
                          ) : (
                            <>
                              <span className="inline-flex items-center gap-1.5 text-[#0F241D]">
                                <MapPin className="h-4 w-4 shrink-0 text-[#C84B28]" aria-hidden="true" />
                                <span>
                                  Từ <strong>{homeDist}</strong> → {cls.district}:{' '}
                                  <strong className="font-mono-tabular text-[#1B5E4A]">
                                    ~{commute.km} km (~{commute.minutes} phút)
                                  </strong>
                                </span>
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 text-[13px] font-semibold ${
                                  commute.band === 'Rất gần'
                                    ? 'bg-[#E8F2EE] text-[#1B5E4A]'
                                    : commute.band === 'Thuận tiện'
                                    ? 'bg-[#EBF2FB] text-[#235699]'
                                    : 'bg-[#FDF0EA] text-[#9A3412]'
                                }`}
                              >
                                {commute.band}
                              </span>
                            </>
                          )}
                        </div>

                        {unavailable && (
                          <p className="mt-2.5 inline-block rounded-md border border-[#9A3412]/40 bg-[#FDF0EA] px-2.5 py-1 text-[14px] font-semibold text-[#9A3412]">
                            Không còn khả dụng (đã nhận lớp khác)
                          </p>
                        )}

                        <p className="mt-3 text-[15px] leading-relaxed text-[#0F241D]">{app.intro}</p>

                        {/* Match Criteria Breakdown */}
                        <div className="mt-3 border-t border-[#D8DFDC] pt-3">
                          <p className="text-[14px] font-semibold text-[#0F241D]">
                            Tiêu chí đánh giá độ phù hợp:
                          </p>
                          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                            {app.matchCriteria.map((cr, idx) => (
                              <li key={idx} className="text-[14px] text-[#51605A]">
                                <span className="font-mono-tabular font-bold text-[#0F241D]">
                                  +{cr.points}đ
                                </span>{' '}
                                {cr.label}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <a
                            href={`/gia-su/${tutor.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(`/gia-su/${tutor.id}`);
                            }}
                            className="inline-flex min-h-[40px] items-center text-[15px] font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#0F241D]"
                          >
                            Xem hồ sơ chi tiết
                          </a>

                          {!cls.assignedTutorId && (
                            <label
                              className={`tt-press inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 text-[15px] font-semibold sm:w-auto ${
                                limitReached || unavailable
                                  ? 'cursor-not-allowed border-[#D8DFDC] bg-[#ECEFED] text-[#51605A]'
                                  : isSelected
                                  ? 'border-[#0F241D] bg-[#0F241D] text-white'
                                  : 'border-[#0F241D] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                disabled={limitReached || unavailable}
                                onChange={() => toggleSelect(tutor.id)}
                                className="h-4 w-4 accent-[#0F241D]"
                              />
                              <span>
                                {unavailable
                                  ? 'Không còn khả dụng'
                                  : limitReached
                                  ? 'Đã đủ tối đa 3 gia sư'
                                  : isSelected
                                  ? `Đã chọn (#${selectedOrder.indexOf(tutor.id) + 1})`
                                  : 'Chọn gia sư này'}
                              </span>
                            </label>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </StateGuard>
        </div>

        {/* Right Priority Ranking Panel */}
        <aside id="priority-ranking-panel" className="lg:col-span-4">
          <div className="rounded-xl border border-[#0F241D]/20 bg-white p-5 shadow-[var(--shadow-surface)]">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-bold text-[#0F241D]">Xếp thứ tự ưu tiên</h2>
              <span aria-live="polite" className="font-mono-tabular text-[15px] font-bold text-[#1B5E4A]">
                Đã chọn {selectedOrder.length}/3
              </span>
            </div>
            <p className="mt-1 text-[14px] text-[#51605A]">
              Dùng nút Lên hoặc Xuống để điều chỉnh ưu tiên.
            </p>

            {selectedOrder.length === 0 ? (
              <p className="mt-4 rounded-lg border border-dashed border-[#D8DFDC] p-4 text-[15px] text-[#51605A]">
                Chọn từ 1 đến tối đa 3 gia sư ở danh sách.
              </p>
            ) : (
              <ol className="mt-4 space-y-2.5">
                {selectedOrder.map((tId, idx) => {
                  const tutor = state.tutors.find((t) => t.id === tId);
                  if (!tutor) return null;
                  return (
                    <li
                      key={tId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#D8DFDC] bg-[#ECEFED] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <span className="font-mono-tabular text-[13px] font-bold text-[#1B5E4A]">
                          Ưu tiên {idx + 1}
                        </span>
                        <p className="truncate text-[15px] font-semibold text-[#0F241D]">
                          {tutor.fullName}
                        </p>
                      </div>
                      {!cls.assignedTutorId && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveOrder(idx, -1)}
                            aria-label={`Đưa ${tutor.fullName} lên trên`}
                            className="tt-press inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#E8F2EE]/40 disabled:opacity-40"
                          >
                            <ArrowUp className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === selectedOrder.length - 1}
                            onClick={() => moveOrder(idx, 1)}
                            aria-label={`Đưa ${tutor.fullName} xuống dưới`}
                            className="tt-press inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#E8F2EE]/40 disabled:opacity-40"
                          >
                            <ArrowDown className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}

            {submitError && (
              <p role="alert" className="mt-3 text-[14px] font-semibold text-[#C22E2E]">
                {submitError}
              </p>
            )}

            {!cls.assignedTutorId && (
              <button
                type="button"
                disabled={selectedOrder.length === 0}
                onClick={async () => {
                  setSubmitError('');
                  const res = await selectTutorsForClass(cls.id, selectedOrder);
                  if (!res.ok) setSubmitError(res.error || 'Không thể gửi lựa chọn.');
                }}
                className="tt-press mt-5 min-h-[48px] w-full rounded-lg bg-[#0F241D] px-5 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-50"
              >
                Gửi lựa chọn gia sư
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Bar above mobile nav */}
      {!cls.assignedTutorId && (
        <div className="fixed bottom-[56px] left-0 right-0 z-20 flex items-center justify-between gap-3 border-t border-[#D8DFDC] bg-white px-4 py-3 shadow-[0_-8px_20px_rgba(15,36,29,0.08)] md:bottom-0 lg:hidden">
          <div>
            <p className="text-[13px] font-medium text-[#51605A]">Đã chọn ưu tiên</p>
            <p className="font-mono-tabular text-[16px] font-bold text-[#0F241D]">
              {selectedOrder.length} / 3 gia sư
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="#priority-ranking-panel"
              className="tt-press inline-flex min-h-[44px] items-center rounded-lg border border-[#D8DFDC] bg-white px-3.5 text-[14px] font-semibold text-[#0F241D]"
            >
              Sắp xếp
            </a>
            <button
              type="button"
              disabled={selectedOrder.length === 0}
              onClick={async () => {
                setSubmitError('');
                const res = await selectTutorsForClass(cls.id, selectedOrder);
                if (!res.ok) setSubmitError(res.error || 'Không thể gửi lựa chọn.');
              }}
              className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-4 text-[14px] font-semibold text-white disabled:opacity-50"
            >
              Gửi lựa chọn
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * PG-11 · LỊCH DẠY THỬ (PHỤ HUYNH)
 * ========================================================================== */
export const ParentTrialSchedulePage: React.FC<{ classId: string }> = ({ classId }) => {
  const { state, respondTrialSchedule, navigate } = useTikTeach();
  const cls = state.classes.find((c) => c.id === classId) || state.classes.find((c) => c.status === 'Chờ dạy thử') || state.classes[0];
  const assignedTutor = state.tutors.find((t) => t.id === cls.assignedTutorId);
  const tutorCommute =
    assignedTutor && cls.mode !== 'Trực tuyến'
      ? {
          origin: assignedTutor.homeDistrict || assignedTutor.districts[0] || 'Cầu Giấy',
          ...calculateHanoiCommute(
            findHanoiPoint(assignedTutor.homeDistrict || assignedTutor.districts[0] || 'Cầu Giấy'),
            cls.district
          ),
        }
      : null;
  const schedule = state.trialSchedules.find((s) => s.classId === cls.id);
  const isScheduleLoading = usePerceivedLoading([classId], 160);

  const [rejectOpen, setRejectOpen] = useState(false);
  const [riskOpen, setRiskOpen] = useState(false);
  const [riskChecked, setRiskChecked] = useState(false);

  return (
    <div className="mx-auto max-w-[900px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">{cls.code}</span>
          <h1 className="mt-1 text-[28px] font-bold leading-snug text-[#0F241D] sm:text-[32px]">
            Lịch dạy thử — {cls.subject} {cls.grade}
          </h1>
        </div>
        <StatusBadge status={cls.status} />
      </div>

      <StateGuard
        isLoading={isScheduleLoading}
        loadingVariant="list"
        skeletonCount={2}
        isEmpty={!schedule}
        emptyTitle="Gia sư chưa ghi lịch dạy thử cho lớp này. Bạn có thể nhắn tin nhắc gia sư."
        emptyActionLabel="Mở tin nhắn trong lớp"
        onEmptyAction={() => navigate(`/lop/${cls.id}/tin-nhan`)}
      >
        {schedule && (
          <div className="mt-6 space-y-6">
            {schedule.isOver14Days && (
              <div role="alert" className="rounded-xl border border-[#F0C4B4] bg-[#FDF0EA] p-5 text-[#9A3412]">
                <p className="flex items-center gap-2 text-[16px] font-bold">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-[#C84B28]" aria-hidden="true" />
                  <span>Lưu ý: Lịch dạy thử cách ngày mở thông tin quá {state.config.trialWarningDays} ngày</span>
                </p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-[#0F241D]">
                  Các lịch hẹn quá {state.config.trialWarningDays} ngày kể từ thời điểm mở thông tin có thể mất hoặc bị hạn chế quyền hoàn tiền.
                </p>
              </div>
            )}

            <div className="rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-4">
                <h2 className="text-[20px] font-bold text-[#0F241D]">Thông tin buổi dạy thử đề xuất</h2>
                <span className="rounded-md border border-[#1B5E4A]/50 bg-[#E8F2EE] px-3 py-1 text-[14px] font-semibold text-[#0F241D]">
                  {schedule.parentStatus}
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

              <dl className="mt-5 grid gap-4 text-[15px] sm:grid-cols-2">
                <div>
                  <dt className="text-[#51605A]">Ngày học</dt>
                  <dd className="mt-0.5 font-mono-tabular text-[16px] font-bold text-[#0F241D]">
                    {formatDateVi(schedule.date)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#51605A]">Giờ bắt đầu</dt>
                  <dd className="mt-0.5 font-mono-tabular text-[16px] font-bold text-[#0F241D]">{schedule.time}</dd>
                </div>
                <div>
                  <dt className="text-[#51605A]">Hình thức</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F241D]">{schedule.mode}</dd>
                </div>
                <div>
                  <dt className="text-[#51605A]">Địa điểm</dt>
                  <dd className="mt-0.5 font-semibold text-[#0F241D]">{schedule.location}</dd>
                </div>
              </dl>

              <div className="mt-5 border-t border-[#D8DFDC] pt-4 text-[15px] leading-relaxed text-[#51605A]">
                <p aria-live="polite">
                  <strong>Tự động xác nhận:</strong> Hệ thống sẽ tự xác nhận nếu gia đình không phản hồi trước{' '}
                  <span className="font-mono-tabular font-semibold text-[#0F241D]">
                    {formatDateTimeVi(schedule.autoConfirmAt)}
                  </span>
                  .
                </p>
              </div>

              {schedule.parentStatus === 'Từ chối' && schedule.rejectReason && (
                <div className="mt-4 rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-4 text-[15px] text-[#0F241D]">
                  <strong className="text-[#C22E2E]">Đã từ chối lịch này:</strong> {schedule.rejectReason}
                </div>
              )}

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                {schedule.parentStatus === 'Chờ phản hồi' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (schedule.isOver14Days) {
                          setRiskChecked(false);
                          setRiskOpen(true);
                        } else {
                          respondTrialSchedule(cls.id, 'Đã xác nhận');
                        }
                      }}
                      className="tt-press min-h-[48px] w-full rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] sm:w-auto"
                    >
                      Xác nhận lịch dạy thử
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectOpen(true)}
                      className="tt-press min-h-[48px] w-full rounded-lg border border-[#C22E2E] px-6 text-[15px] font-semibold text-[#C22E2E] hover:bg-[#FDECEC] sm:w-auto"
                    >
                      Từ chối / Đề xuất lại
                    </button>
                  </>
                )}
                <a
                  href={`/lop/${cls.id}/xac-nhan`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/lop/${cls.id}/xac-nhan`);
                  }}
                  className="tt-press inline-flex min-h-[48px] w-full items-center justify-center rounded-lg border border-[#D8DFDC] bg-white px-5 text-[15px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED] sm:w-auto"
                >
                  Xác nhận sau dạy thử
                </a>
              </div>
            </div>
          </div>
        )}
      </StateGuard>

      <ConfirmModal
        open={rejectOpen}
        title="Từ chối lịch dạy thử"
        consequence="Gia sư sẽ nhận thông báo kèm lý do của bạn để đề xuất lại một khung giờ dạy thử mới."
        confirmLabel="Gửi từ chối lịch"
        danger
        requireReason
        reasonLabel="Lý do từ chối hoặc khung giờ bạn muốn đề xuất lại"
        onCancel={() => setRejectOpen(false)}
        onConfirm={(reason) => {
          respondTrialSchedule(cls.id, 'Từ chối', reason);
          setRejectOpen(false);
        }}
      />

      <ConfirmModal
        open={riskOpen}
        title="Xác nhận lịch dạy thử quá 14 ngày"
        consequence="Lịch học này vượt quá ngưỡng 14 ngày kể từ khi gia sư mở thông tin. Hệ thống sẽ lưu xác nhận của bạn."
        confirmLabel="Tôi đồng ý xác nhận lịch"
        disableConfirm={!riskChecked}
        onCancel={() => setRiskOpen(false)}
        onConfirm={() => {
          respondTrialSchedule(cls.id, 'Đã xác nhận', undefined, true);
          setRiskOpen(false);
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
      </ConfirmModal>
    </div>
  );
};
