import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, MapPin, ShieldCheck, Smartphone } from 'lucide-react';
import { useTikTeach } from '../../../../store/TikTeachContext';
import { ClassPosting, TikTeachState } from '../../../../types/tikteach';
import { StatusBadge } from '../../../../components/ui/SharedUI';
import { detectContactViolation, formatVnd } from '../../../../utils/format';
import { HANOI_GEO_POINTS, calculateHanoiCommute, findHanoiPoint } from '../../../../utils/hanoiMap';

type PostDraft = Omit<TikTeachState['draftPost'], 'step'>;

const emptyDraft: PostDraft = {
  subject: '',
  grade: '',
  district: '',
  mode: 'Trực tiếp',
  scheduleText: '',
  sessionsPerWeek: 2,
  feePerSession: 0,
  requirements: '',
  studentNote: '',
};

export const ParentCreatePostPage: React.FC = () => {
  const { state, submitNewClass, navigate, viewSimMode } = useTikTeach();
  const [draft, setDraft] = useState(emptyDraft);
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [submittedClass, setSubmittedClass] = useState<ClassPosting | null>(null);
  const [dirty, setDirty] = useState(false);

  const contactWarning =
    detectContactViolation(draft.scheduleText) ||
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
    setDraft((current) => ({ ...current, ...patch }));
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
                Đã gửi bài đăng và đang chờ duyệt.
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
                setDraft(emptyDraft);
                setErrors([]);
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
              <p className="mt-1">Thông tin đã nhập vẫn còn trên biểu mẫu.</p>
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
                      <option value="">Chọn môn học</option>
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
                      <option value="">Chọn cấp lớp</option>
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
                      <option value="">Chọn khu vực</option>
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
                      value={draft.feePerSession || ''}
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
                      if (submitLock.current) return;
                      submitLock.current = true;
                      setSubmitting(true);
                      setErrors([]);
                      try {
                        const result = await submitNewClass(draft);
                        if (!result.ok || !result.createdClass) {
                          setErrors([result.error || 'Không thể gửi bài đăng.']);
                          return;
                        }
                        setDirty(false);
                        setSubmittedClass(result.createdClass);
                      } finally {
                        submitLock.current = false;
                        setSubmitting(false);
                      }
                    }}
                    disabled={submitting}
                    className="tt-press disabled:opacity-60 min-h-[44px] rounded-lg bg-[#0F241D] px-7 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
                  >
                    {submitting ? 'Đang gửi bài…' : 'Gửi bài đăng tìm gia sư'}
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
              <span className="rounded-full bg-[#F6F8F7] px-3 py-1 text-sm text-[#51605A]">Bản nháp</span>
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
                <strong className="block">Kiểm duyệt trước khi mở tuyển</strong>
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
