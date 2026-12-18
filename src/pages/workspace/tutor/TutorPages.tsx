import { getOcrComparisonLabel, parseIdentityText } from '../../../utils/ocrFields';
import { TutorProposedFeeField } from '../../../components/ui/TutorProposedFeeField';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  FileCheck2,
  Phone,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { IMAGE_ASSETS } from '../../../data/seedData';
import { PaymentIntentPreview, useTikTeach } from '../../../store/TikTeachContext';
import { usePerceivedLoading } from '../../../components/ui/EditorialSkeletons';
import {
  ConfirmModal,
  DeadlineText,
  ResilientImage,
  StateGuard,
  StatusBadge,
} from '../../../components/ui/SharedUI';
import {
  formatDateTimeVi,
  formatDateVi,
  formatVnd,
  getCountdownInfo,
} from '../../../utils/format';
import { hasCompletedTrial, refundBlockReason, trialExceedsProtection, trialLogBlockReason } from '../../../utils/trialPolicy';
import { getClassCoverImage } from '../../../utils/textbookCovers';
import { checkTutorCompleteness, isValidTutorFee, MIN_TUTOR_FEE, TUTOR_FEE_ERROR } from '../../../utils/tutorProfile';
import type { ClassPosting, TutorProfile } from '../../../types/tikteach';
import { TutorProfileDocuments } from './TutorProfileDocuments';

const WEEKLY_SLOTS = [
  'Sáng T2',
  'Chiều T2',
  'Tối T2',
  'Sáng T3',
  'Chiều T3',
  'Tối T3',
  'Sáng T4',
  'Chiều T4',
  'Tối T4',
  'Sáng T5',
  'Chiều T5',
  'Tối T5',
  'Sáng T6',
  'Chiều T6',
  'Tối T6',
  'Sáng T7',
  'Chiều T7',
  'Tối T7',
  'Sáng CN',
  'Chiều CN',
  'Tối CN',
];

/* ============================================================================
 * PG-13 · HỒ SƠ GIA SƯ (TẠO, SỬA)
 * ========================================================================== */
export const TutorProfileEditPage: React.FC = () => {
  const { state } = useTikTeach();
  const tutor = state.currentRole === 'tutor' ? state.tutors.find((t) => t.id === state.currentTutorId) : undefined;
  return tutor ? <TutorProfileForm tutor={tutor} key={tutor.id} /> : <TutorProfileAccess />;
};

function TutorProfileAccess() {
  const { state, currentPath } = useTikTeach();
  if (state.currentRole === 'tutor') return <p className="mx-auto max-w-[1000px] p-6">Hồ sơ gia sư chưa khả dụng.</p>;
  return <a className="m-6 inline-block font-semibold text-[#1B5E4A] underline"
    href={`/dang-nhap?vaiTro=tutor&tiepTuc=${encodeURIComponent(currentPath + window.location.search)}`}>
    Đăng nhập với vai trò Gia sư
  </a>;
}

function TutorProfileForm({ tutor }: { tutor: TutorProfile }) {
  const { updateTutorProfile, navigate, queryParams } = useTikTeach();

  const [fullName, setFullName] = useState(tutor.fullName);
  const [university, setUniversity] = useState(tutor.university);
  const [major, setMajor] = useState(tutor.major);
  const [studyYear, setStudyYear] = useState(tutor.studyYear);
  const [subjects, setSubjects] = useState<string[]>(tutor.subjects);
  const [grades, setGrades] = useState<string[]>(tutor.grades || []);
  const [districts, setDistricts] = useState<string[]>(tutor.districts);
  const [availability, setAvailability] = useState<string[]>(tutor.availability);
  const [expectedFeeInput, setExpectedFeeInput] = useState(String(tutor.expectedFee ?? ''));
  const expectedFee = Number(expectedFeeInput);
  const validFee = isValidTutorFee(expectedFee);
  const [bio, setBio] = useState(tutor.bio);
  const [credentials, setCredentials] = useState(tutor.credentials);
  const [avatarUrl, setAvatarUrl] = useState(tutor.avatarUrl || IMAGE_ASSETS.tutorAvatar);
  const [savedNotice, setSavedNotice] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const focusTarget = queryParams.get('boSung') === 'giay-to' ? 'tp-documents'
    : queryParams.get('boSung') === 'khoi-lop' ? 'tp-grades' : null;

  useEffect(() => {
    if (focusTarget) document.getElementById(focusTarget)?.focus();
  }, [focusTarget]);

  const missingItems = useMemo(() => {
    const missing: { label: string; targetId: string }[] = [];
    if (!fullName.trim()) missing.push({ label: 'Họ tên', targetId: 'tp-name' });
    if (!university.trim()) missing.push({ label: 'Trường đại học', targetId: 'tp-uni' });
    if (!major.trim()) missing.push({ label: 'Chuyên ngành', targetId: 'tp-major' });
    if (subjects.length === 0) missing.push({ label: 'Ít nhất 1 môn dạy', targetId: 'tp-subjects' });
    if (grades.length === 0) missing.push({ label: 'Khối/lớp dạy', targetId: 'tp-grades' });
    if (districts.length === 0) missing.push({ label: 'Khu vực dạy', targetId: 'tp-districts' });
    if (availability.length === 0) missing.push({ label: 'Lịch rảnh theo tuần', targetId: 'tp-avail' });
    if (!validFee) missing.push({ label: 'Học phí mong muốn', targetId: 'tp-fee' });
    if (!bio.trim()) missing.push({ label: 'Giới thiệu kinh nghiệm', targetId: 'tp-bio' });
    if (!tutor.documents?.length && !credentials.trim()) missing.push({ label: 'Giấy tờ chuyên môn', targetId: 'tp-documents' });
    return missing;
  }, [fullName, university, major, subjects, grades, districts, availability, bio, credentials, tutor.documents, validFee]);

  const totalCriteria = 10;
  const completionPct = Math.round(((totalCriteria - missingItems.length) / totalCriteria) * 100);
  const isMinimumMet = missingItems.length === 0 && tutor.ocrStatus === 'Đã xác minh';

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !validFee) return;
    setSaving(true);
    setSavedNotice('');
    setSaveError('');
    const result = await updateTutorProfile({
      fullName,
      university,
      major,
      studyYear,
      subjects,
      grades,
      districts,
      availability,
      expectedFee,
      bio,
      credentials,
      avatarUrl,
    });
    setSaving(false);
    if (result.ok) setSavedNotice('Đã lưu hồ sơ gia sư.');
    else setSaveError(result.error || 'Chưa lưu được hồ sơ. Vui lòng thử lại.');
  };

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D8DFDC] pb-5">
        <div>
          <h1 className="text-[32px] font-bold text-[#0F241D]">Hồ sơ gia sư</h1>
          <p className="mt-1 text-[16px] text-[#51605A]">
            Hoàn thiện hồ sơ và xác minh căn cước để mở quyền ứng tuyển lớp học.
          </p>
        </div>
        <a
          href="/gia-su/xac-minh"
          onClick={(e) => {
            e.preventDefault();
            navigate('/gia-su/xac-minh');
          }}
          className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#0F241D] bg-white px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>Xác minh căn cước OCR ({tutor.ocrStatus})</span>
        </a>
      </div>

      {/* Completion Progress */}
      <section className="mt-6 rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[16px] font-bold text-[#0F241D]">
              Tiến độ hoàn thiện thông tin:{' '}
              <span className={`font-mono-tabular ${completionPct === 100 ? 'text-[#235699]' : 'text-[#C84B28]'}`}>
                {completionPct}%
              </span>
            </p>
            {!isMinimumMet ? (
              <p className="mt-1 text-[14px] font-semibold text-[#9A3412]">
                Chưa thể ứng tuyển — còn thiếu:{' '}
                {missingItems.map((m) => m.label).join(', ')}
                {tutor.ocrStatus !== 'Đã xác minh'
                  ? `${missingItems.length ? ', ' : ''}Xác minh căn cước OCR`
                  : ''}
              </p>
            ) : (
              <p className="mt-1 text-[14px] font-semibold text-[#235699]">
                Hồ sơ đã đạt mức tối thiểu và sẵn sàng ứng tuyển lớp học.
              </p>
            )}
          </div>
          <div className="h-3 w-full max-w-xs overflow-hidden rounded-md border border-[#D8DFDC] bg-[#ECEFED]">
            <div
              className={`h-full rounded-md transition-[width] duration-300 ${
                completionPct === 100 ? 'bg-[#235699]' : 'bg-[#C84B28]'
              }`}
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        {missingItems.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {missingItems.map((item) => (
              <button
                key={item.targetId}
                type="button"
                onClick={() => document.getElementById(item.targetId)?.focus()}
                className="tt-press min-h-[36px] rounded-lg border border-[#9A3412]/60 bg-[#FDF0EA] px-3 text-[13px] font-semibold text-[#9A3412] hover:bg-[#FDF0EA]"
              >
                Đi tới: {item.label}
              </button>
            ))}
          </div>
        )}
      </section>

      {savedNotice && (
        <div role="status" aria-live="polite" className="mt-4 rounded-xl border border-[#235699] bg-[#EBF2FB] p-3.5 text-[15px] font-semibold text-[#235699]">
          {savedNotice}
        </div>
      )}
      {saveError && <p role="alert" className="mt-4 text-sm font-semibold text-[#C22E2E]">{saveError}</p>}

      <form onSubmit={handleSave} className="mt-6 space-y-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <ResilientImage
            src={avatarUrl}
            alt={`Ảnh đại diện của ${fullName || 'gia sư'}`}
            width={144}
            height={144}
            className="h-36 w-36 shrink-0 rounded-xl border border-[#D8DFDC] object-cover"
          />
          <div className="space-y-2">
            <label htmlFor="tp-avatar" className="block text-[14px] font-semibold text-[#0F241D]">
              Ảnh đại diện (cắt vuông 144×144)
            </label>
            <input
              id="tp-avatar"
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setAvatarUrl(URL.createObjectURL(file));
                }
              }}
              className="block text-[14px] text-[#51605A]"
            />
            <p className="text-[14px] text-[#51605A]">
              Ảnh rõ mặt, trang phục lịch sự để phụ huynh nhận diện dễ dàng.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="tp-name" className="block text-[14px] font-semibold text-[#0F241D]">
              Họ và tên
            </label>
            <input
              id="tp-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>
          <div>
            <label htmlFor="tp-uni" className="block text-[14px] font-semibold text-[#0F241D]">
              Trường đại học / Nơi công tác
            </label>
            <input
              id="tp-uni"
              type="text"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>
          <div>
            <label htmlFor="tp-major" className="block text-[14px] font-semibold text-[#0F241D]">
              Chuyên ngành
            </label>
            <input
              id="tp-major"
              type="text"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>
          <div>
            <label htmlFor="tp-year" className="block text-[14px] font-semibold text-[#0F241D]">
              Năm học / Trình độ
            </label>
            <select
              id="tp-year"
              value={studyYear}
              onChange={(e) => setStudyYear(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[16px]"
            >
              {['Năm 1', 'Năm 2', 'Năm 3', 'Năm 4', 'Đã tốt nghiệp', 'Giáo viên'].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset id="tp-subjects" tabIndex={-1}>
          <legend className="text-[14px] font-semibold text-[#0F241D]">Môn nhận dạy (chọn nhiều)</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {['Toán', 'Tiếng Anh', 'Vật lý', 'Hóa học', 'Ngữ văn', 'Sinh học', 'Tin học'].map((m) => (
              <label
                key={m}
                className={`tt-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-4 text-[14px] font-semibold ${
                  subjects.includes(m)
                    ? 'border-[#0F241D] bg-[#E8F2EE] text-[#0F241D]'
                    : 'border-[#D8DFDC] bg-white text-[#51605A] hover:bg-[#ECEFED]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={subjects.includes(m)}
                  onChange={() => toggleItem(subjects, setSubjects, m)}
                  className="h-4 w-4 accent-[#0F241D]"
                />
                <span>{m}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset id="tp-grades" tabIndex={-1} className="focus-visible:outline-2 focus-visible:outline-[#235699]">
          <legend className="text-[14px] font-semibold text-[#0F241D]">Khối/lớp nhận dạy</legend>
          <p className="mt-1 text-sm text-[#51605A]">Chọn ít nhất một lớp, rồi bấm Lưu hồ sơ gia sư.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {Array.from(new Set([...Array.from({ length: 12 }, (_, index) => `Lớp ${index + 1}`), ...grades])).map((grade) => (
              <label key={grade} className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-[#D8DFDC] px-3 text-sm has-checked:border-[#1B5E4A] has-checked:bg-[#E8F2EE]">
                <input type="checkbox" checked={grades.includes(grade)} onChange={() => toggleItem(grades, setGrades, grade)}
                  className="h-4 w-4 accent-[#1B5E4A]" />
                {grade}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset id="tp-districts" tabIndex={-1}>
          <legend className="text-[14px] font-semibold text-[#0F241D]">Khu vực dạy tại Hà Nội</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {['Cầu Giấy', 'Đống Đa', 'Ba Đình', 'Thanh Xuân', 'Hai Bà Trưng', 'Hoàn Kiếm', 'Hà Đông'].map(
              (d) => (
                <label
                  key={d}
                  className={`tt-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-4 text-[14px] font-semibold ${
                    districts.includes(d)
                      ? 'border-[#0F241D] bg-[#E8F2EE] text-[#0F241D]'
                      : 'border-[#D8DFDC] bg-white text-[#51605A] hover:bg-[#ECEFED]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={districts.includes(d)}
                    onChange={() => toggleItem(districts, setDistricts, d)}
                    className="h-4 w-4 accent-[#0F241D]"
                  />
                  <span>{d}</span>
                </label>
              )
            )}
          </div>
        </fieldset>

        <fieldset id="tp-avail" tabIndex={-1}>
          <legend className="text-[14px] font-semibold text-[#0F241D]">Lịch rảnh theo tuần</legend>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-7">
            {WEEKLY_SLOTS.map((slot) => (
              <button
                key={slot}
                type="button"
                aria-pressed={availability.includes(slot)}
                onClick={() => toggleItem(availability, setAvailability, slot)}
                className={`tt-press min-h-[44px] rounded-lg border px-2 text-[14px] font-medium ${
                  availability.includes(slot)
                    ? 'border-[#0F241D] bg-[#0F241D] text-white'
                    : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                }`}
              >
                {slot}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="tp-fee" className="block text-[14px] font-semibold text-[#0F241D]">
              Học phí mong muốn (đ/buổi)
            </label>
            <input
              id="tp-fee"
              type="number"
              required
              min={MIN_TUTOR_FEE}
              step={1}
              inputMode="numeric"
              value={expectedFeeInput}
              onChange={(e) => {
                setExpectedFeeInput(e.target.value);
                setSavedNotice('');
                setSaveError('');
              }}
              aria-invalid={!validFee}
              aria-describedby="tp-fee-help"
              className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px] aria-[invalid=true]:border-[#C22E2E]"
            />
            <p id="tp-fee-help" aria-live="polite" className={validFee ? 'mt-1 text-sm text-[#51605A]' : 'mt-1 text-sm font-semibold text-[#C22E2E]'}>
              {validFee ? 'Tối thiểu 50.000 đ/buổi.' : TUTOR_FEE_ERROR}
            </p>
          </div>
          <div>
            <label htmlFor="tp-cred" className="block text-[14px] font-semibold text-[#0F241D]">
              Thành tích (mô tả, tùy chọn)
            </label>
            <input
              id="tp-cred"
              type="text"
              value={credentials}
              onChange={(e) => setCredentials(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="tp-bio" className="block text-[14px] font-semibold text-[#0F241D]">
            Giới thiệu phương pháp dạy và kinh nghiệm
          </label>
          <textarea
            id="tp-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]"
          />
        </div>

        <TutorProfileDocuments documents={tutor.documents || []} />

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving || !validFee}
            className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] disabled:opacity-50 px-7 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
          >
            {saving ? 'Đang lưu hồ sơ…' : 'Lưu hồ sơ gia sư'}
          </button>
          <a
            href="/gia-su/xac-minh"
            onClick={(e) => {
              e.preventDefault();
              navigate('/gia-su/xac-minh');
            }}
            className="tt-press inline-flex min-h-[44px] items-center rounded-lg border border-[#0F241D] px-6 text-[15px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
          >
            Tiếp tục xác minh OCR
          </a>
        </div>
      </form>
    </div>
  );
};

/* ============================================================================
 * PG-14 · XÁC MINH CĂN CƯỚC (OCR)
 * ========================================================================== */
export const TutorOcrVerificationPage: React.FC = () => {
  const { state } = useTikTeach();
  const tutor = state.currentRole === 'tutor' ? state.tutors.find((t) => t.id === state.currentTutorId) : undefined;
  return tutor ? <TutorOcrForm tutor={tutor} key={tutor.id} /> : <TutorProfileAccess />;
};

function TutorOcrForm({ tutor }: { tutor: TutorProfile }) {
  const { state, getOcrAvailability, submitOcrVerification, submitManualOcrReview, navigate } = useTikTeach();
  const missingItems = checkTutorCompleteness(tutor);
  const awaitingReview = ['Chờ thẩm định', 'Chuyển kiểm duyệt thủ công'].includes(tutor.ocrStatus);
  const readOnly = awaitingReview || tutor.ocrStatus === 'Đã xác minh';
  const needsGrades = !tutor.grades?.length;
  const needsDocuments = !tutor.documents?.length && !tutor.credentials?.trim();

  const [frontName, setFrontName] = useState('');
  const [backName, setBackName] = useState('');
  const [frontImage, setFrontImage] = useState(tutor.frontImageUrl || '');
  const [backImage, setBackImage] = useState(tutor.backImageUrl || '');
  const [declaredDob, setDeclaredDob] = useState(
    tutor.ocrFields.find((f) => f.field === 'Ngày sinh' && /^\d/.test(f.declared))?.declared || ''
  );
  const [declaredCccd, setDeclaredCccd] = useState('');
  const [blurWarning, setBlurWarning] = useState('');
  const [ocrError, setOcrError] = useState('');
  const [ocrSuccess, setOcrSuccess] = useState('');
  const [ocrAvailable, setOcrAvailable] = useState<boolean | null>(null);
  const [processing, setProcessing] = useState(false);
  const [manualSubmitting, setManualSubmitting] = useState(false);
  const [localDraft, setLocalDraft] = useState<ReturnType<typeof parseIdentityText>>(null);

  useEffect(() => {
    let active = true;
    void getOcrAvailability().then((available) => {
      if (active) setOcrAvailable(available);
    });
    return () => { active = false; };
  }, [getOcrAvailability]);

  const handleFileChange = (side: 'front' | 'back', file?: File) => {
    if (!file) return;
    setLocalDraft(null);
    setOcrError('');
    setOcrSuccess('');
    if (file.size > state.config.maxUploadMb * 1024 * 1024) {
      setBlurWarning(`Dung lượng ảnh vượt quá ${state.config.maxUploadMb} MB theo cấu hình.`);
      return;
    }
    if (file.size < 15000) {
      setBlurWarning('Cảnh báo: Ảnh có độ phân giải thấp hoặc có thể bị mờ, vui lòng chụp lại rõ nét hơn.');
    } else {
      setBlurWarning('');
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (side === 'front') {
          setFrontName(file.name);
          setFrontImage(reader.result);
        } else {
          setBackName(file.name);
          setBackImage(reader.result);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVerifyOcr = async () => {
    if (processing || manualSubmitting || ocrAvailable === false) return;
    setOcrError('');
    setOcrSuccess('');
    if (!frontImage) {
      setOcrError('Vui lòng tải lên ảnh mặt trước căn cước công dân để quét OCR.');
      return;
    }
    setProcessing(true);
    const res = await submitOcrVerification({
      frontImage,
      backImage: backImage || undefined,
      declaredDob: declaredDob.trim() || undefined,
      declaredCccd: declaredCccd.trim() || undefined,
    });
    setProcessing(false);
    if (!res.ok) {
      setOcrError(res.error || 'Không thể đối chiếu ảnh căn cước.');
      if (res.code === 'GEMINI_CONFIG_MISSING') setOcrAvailable(false);
      return;
    }
    setOcrSuccess(res.ocrStatus === 'Chờ thẩm định'
      ? 'Đã đọc ảnh căn cước. Hồ sơ đang chờ quản trị viên thẩm định.'
      : 'Đã có kết quả đọc ảnh. Hãy xem các trường bên dưới để bổ sung nếu cần.');
  };

  const scanOnDevice = async () => {
    if (!frontImage || processing || manualSubmitting) return;
    setOcrError('');
    setLocalDraft(null);
    setProcessing(true);
    try {
      const { readImageText } = await import('../../../utils/browserOcr');
      const source = frontImage.startsWith('data:') ? frontImage : new URL(frontImage, window.location.href).href;
      const draft = parseIdentityText(await readImageText(source));
      if (draft && (draft.dob || draft.id)) setLocalDraft(draft);
      else setOcrError('Chưa đọc được ngày sinh hoặc số định danh. Hãy dùng ảnh mặt trước căn cước rõ nét hoặc gửi duyệt thủ công.');
    } catch {
      setOcrError('Quét trên thiết bị chưa thành công. Em có thể gửi ảnh để quản trị viên kiểm tra.');
    } finally {
      setProcessing(false);
    }
  };

  const handleManualFallback = async () => {
    if (manualSubmitting || processing || readOnly) return;
    setOcrSuccess('');
    if (!frontImage || missingItems.length) {
      setOcrError(!frontImage
        ? 'Vui lòng tải lên ảnh mặt trước căn cước.'
        : `Hãy bổ sung hồ sơ trước khi gửi: ${missingItems.join(', ')}.`);
      return;
    }
    setManualSubmitting(true);
    setOcrError('');
    const res = await submitManualOcrReview({
      frontImage: frontImage || undefined,
      backImage: backImage || undefined,
      declaredDob: declaredDob.trim() || undefined,
      declaredCccd: declaredCccd.trim() || undefined,
    });
    setManualSubmitting(false);
    if (!res.ok) {
      setOcrError(res.error || 'Không thể gửi yêu cầu kiểm duyệt thủ công.');
      return;
    }
    setOcrSuccess('Đã chuyển ảnh căn cước sang hàng đợi kiểm duyệt thủ công của quản trị viên.');
  };

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <h1 className="text-[32px] font-bold text-[#0F241D]">Xác minh căn cước (OCR)</h1>
          <p className="mt-1 text-[16px] text-[#51605A]">
            Tải ảnh mặt trước căn cước để gửi quản trị viên kiểm tra. Có thể tải thêm mặt sau hoặc quét OCR để điền thông tin.
          </p>
        </div>
        <span className="rounded-md border border-[#0F241D]/30 bg-[#E8F2EE] px-3.5 py-1.5 text-[14px] font-bold text-[#0F241D]">
          Trạng thái: {tutor.ocrStatus}
        </span>
      </div>

      {/* IMG-09 Capture Guide */}
      <section className="mt-6 grid gap-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] md:grid-cols-2">
        <div>
          <h2 className="font-display text-[19px] font-bold text-[#0F241D]">Cách chụp đúng (đủ sáng, không nghiêng)</h2>
          <ResilientImage
            src={IMAGE_ASSETS.ocrGuide}
            alt="Hướng dẫn đặt căn cước trên mặt phẳng đủ sáng để chụp"
            width={480}
            height={300}
            className="mt-3 h-48 w-full rounded-lg border border-[#235699] object-cover"
          />
          <p className="tt-caption mt-2.5 text-[#235699]">
            Đặt thẻ thẳng góc trên bàn tối màu, thấy đủ 4 góc thẻ, không bị bóng đèn phản chiếu.
          </p>
        </div>
        <div>
          <h2 className="font-display text-[19px] font-bold text-[#0F241D]">Lỗi thường gặp cần tránh</h2>
          <div className="mt-3 flex h-48 flex-col items-center justify-center rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-5 text-center">
            <AlertTriangle className="h-8 w-8 text-[#C22E2E]" aria-hidden="true" />
            <p className="mt-2 font-bold text-[#C22E2E]">Ảnh nghiêng, mờ hoặc lóa sáng ở góc thẻ</p>
            <p className="mt-1 text-[14px] text-[#0F241D]">
              Nếu OCR đọc sai hoặc không đọc được ảnh, em có thể gửi ảnh để quản trị viên kiểm tra thủ công.
            </p>
          </div>
          <p className="tt-caption mt-2.5 text-[#51605A]">
            Định dạng hỗ trợ: JPG, PNG · Tối đa {state.config.maxUploadMb} MB/ảnh.
          </p>
        </div>
      </section>

      {missingItems.length > 0 && (
        <section className="mt-6 rounded-lg border border-[#D8DFDC] bg-white p-5" aria-labelledby="ocr-profile-missing">
          <h2 id="ocr-profile-missing" className="font-semibold">Bổ sung hồ sơ trước khi xác minh</h2>
          <p className="mt-1 text-sm text-[#51605A]">Còn thiếu {missingItems.join(', ')}.</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-[#1B5E4A]">
            {needsGrades && <a className="underline" href="/gia-su/ho-so?boSung=khoi-lop">Chọn khối/lớp dạy</a>}
            {needsDocuments && <a className="underline" href="/gia-su/ho-so?boSung=giay-to">Tải giấy tờ chuyên môn</a>}
            <a className="underline" href="/gia-su/ho-so">Mở hồ sơ gia sư</a>
          </div>
        </section>
      )}

      {/* Upload Front & Back + Declared comparison inputs */}
      <section className="mt-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <h2 className="text-[20px] font-bold text-[#0F241D]">Tải lên ảnh mặt trước và mặt sau</h2>
        {blurWarning && (
          <div role="alert" className="mt-3 rounded-lg border border-[#9A3412]/50 bg-[#FDF0EA] p-3 text-[14px] font-semibold text-[#9A3412]">
            {blurWarning}
          </div>
        )}
        {ocrError && (
          <div role="alert" className="mt-3 rounded-lg border border-[#C22E2E] bg-[#FDECEC] p-4 text-[14px] text-[#C22E2E]">
            <p className="font-semibold">{ocrError}</p>
          </div>
        )}
        {ocrAvailable === false && !ocrError && (
          <p role="status" className="mt-3 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-4 text-[14px]">
            Có thể quét căn cước miễn phí trên thiết bị để điền trước. Quản trị viên sẽ đối chiếu ảnh khi duyệt hồ sơ.
          </p>
        )}
        {ocrSuccess && (
          <div role="status" aria-live="polite" className="mt-3 rounded-lg border border-[#1B5E4A] bg-[#E8F2EE] p-4 text-[14px] font-semibold text-[#0F241D]">
            {ocrSuccess}
          </div>
        )}

        {awaitingReview && (
          <p role="status" className="mt-3 text-sm text-[#51605A]">Hồ sơ đã gửi. Em có thể theo dõi kết quả tại trang này.</p>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-dashed border-[#1B5E4A] bg-[#F6F8F7] p-4 transition-colors hover:border-[#C84B28] hover:bg-[#FDF0EA]/40">
            <label htmlFor="ocr-front" className="flex cursor-pointer flex-col items-center gap-2 text-center">
              <Camera className="h-6 w-6 text-[#1B5E4A]" aria-hidden="true" />
              <span className="text-[15px] font-bold text-[#0F241D]">Mặt trước căn cước (bắt buộc)</span>
              <span className="text-[14px] text-[#51605A]">
                {frontName || (frontImage ? 'Đã chọn ảnh mặt trước' : 'Nhấn để chụp hoặc chọn tệp ảnh')}
              </span>
            </label>
            {frontImage && (
              <img
                src={frontImage}
                alt="Xem trước mặt trước căn cước"
                className="mt-3 h-36 w-full rounded-lg border border-[#D8DFDC] bg-white object-contain"
              />
            )}
            <input
              id="ocr-front"
              disabled={readOnly || manualSubmitting || processing}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handleFileChange('front', e.target.files?.[0])}
              className="mt-3 block w-full text-[14px]"
            />
          </div>
          <div className="rounded-xl border border-dashed border-[#1B5E4A] bg-[#F6F8F7] p-4 transition-colors hover:border-[#C84B28] hover:bg-[#FDF0EA]/40">
            <label htmlFor="ocr-back" className="flex cursor-pointer flex-col items-center gap-2 text-center">
              <Upload className="h-6 w-6 text-[#1B5E4A]" aria-hidden="true" />
              <span className="text-[15px] font-bold text-[#0F241D]">Mặt sau căn cước (khuyến nghị)</span>
              <span className="text-[14px] text-[#51605A]">
                {backName || (backImage ? 'Đã chọn ảnh mặt sau' : 'Nhấn để chụp hoặc chọn tệp ảnh')}
              </span>
            </label>
            {backImage && (
              <img
                src={backImage}
                alt="Xem trước mặt sau căn cước"
                className="mt-3 h-36 w-full rounded-lg border border-[#D8DFDC] bg-white object-contain"
              />
            )}
            <input
              id="ocr-back"
              disabled={readOnly || manualSubmitting || processing}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handleFileChange('back', e.target.files?.[0])}
              className="mt-3 block w-full text-[14px]"
            />
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ocr-dob" className="block text-[14px] font-semibold text-[#0F241D]">
              Ngày sinh trên CCCD (tùy chọn đối chiếu)
            </label>
            <input
              id="ocr-dob"
              disabled={readOnly || manualSubmitting || processing}
              type="text"
              value={declaredDob}
              onChange={(e) => setDeclaredDob(e.target.value)}
              placeholder="Ví dụ: 18/05/2003"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
            />
          </div>
          <div>
            <label htmlFor="ocr-cccd" className="block text-[14px] font-semibold text-[#0F241D]">
              12 số CCCD khai báo (tùy chọn đối chiếu)
            </label>
            <input
              id="ocr-cccd"
              disabled={readOnly || manualSubmitting || processing}
              type="text"
              inputMode="numeric"
              maxLength={12}
              value={declaredCccd}
              onChange={(e) => setDeclaredCccd(e.target.value.replace(/\D/g, ''))}
              placeholder="Nhập 12 chữ số nếu muốn kiểm tra khớp"
              className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
            />
          </div>
        </div>

        {localDraft && (
          <div className="mt-4 space-y-2 rounded-lg border border-[#D8DFDC] p-3 text-sm" role="status">
            <p>Ngày sinh đọc được: {localDraft.dob || 'Không đọc được'}</p>
            <p>Số định danh đọc được: {localDraft.id || 'Không đọc được'}</p>
            <button type="button" className="font-semibold text-[#1B5E4A] underline" onClick={() => {
              if (!declaredDob && localDraft.dob) setDeclaredDob(localDraft.dob);
              if (!declaredCccd && localDraft.id) setDeclaredCccd(localDraft.id);
              setLocalDraft(null);
            }}>Dùng kết quả cho các ô đang trống</button>
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" disabled={readOnly || processing || manualSubmitting || !frontImage} onClick={scanOnDevice}
            className="tt-press min-h-[44px] rounded-lg border border-[#0F241D] px-4 text-sm font-semibold disabled:opacity-60">
            Quét căn cước trên thiết bị
          </button>
          {ocrAvailable !== false && <button
            type="button"
            disabled={readOnly || processing || manualSubmitting || ocrAvailable !== true || !frontImage || missingItems.length > 0}
            onClick={handleVerifyOcr}
            className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
          >
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            <span>{processing ? 'Đang trích xuất OCR…' : 'Gửi quét OCR & đối chiếu'}</span>
          </button>}
          <button
            type="button"
            disabled={readOnly || manualSubmitting || processing}
            onClick={handleManualFallback}
            className="min-h-[44px] rounded-lg border border-[#0F241D] px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED] disabled:opacity-60"
          >
            {manualSubmitting ? 'Đang gửi...' : 'Gửi kiểm duyệt thủ công'}
          </button>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="mt-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Kết quả đối chiếu trường thông tin</h2>
          <span className="font-mono-tabular text-[14px] font-semibold text-[#51605A]">
            Số căn cước: {tutor.maskedCccd}
          </span>
        </div>

        {(tutor.ocrConfidenceNote || tutor.ocrExtractedAt) && (
          <div className="mt-3 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-4 py-2.5 text-[13px] text-[#51605A]">
            {tutor.ocrConfidenceNote && <span className="font-medium text-[#0F241D]">{tutor.ocrConfidenceNote}</span>}
            {tutor.ocrExtractedAt && (
              <span className="ml-2 font-mono-tabular">
                (Cập nhật lúc {formatDateTimeVi(tutor.ocrExtractedAt)})
              </span>
            )}
          </div>
        )}

        {tutor.ocrNote && !tutor.ocrNote.startsWith('Hồ sơ còn thiếu:') && (
          <p className="mt-3 rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3 text-[14px] text-[#9A3412]">
            {tutor.ocrNote}
          </p>
        )}

        {tutor.ocrFields.length ? (
          <div className="mt-4 overflow-x-auto rounded-lg border border-[#D8DFDC]">
            <table className="w-full border-collapse text-left text-[14px]">
              <thead>
                <tr className="border-b border-[#D8DFDC] bg-[#ECEFED]">
                  <th className="px-4 py-3 font-bold text-[#0F241D]">Trường thông tin</th>
                  <th className="px-4 py-3 font-bold text-[#0F241D]">Khai báo</th>
                  <th className="px-4 py-3 font-bold text-[#0F241D]">OCR đọc được</th>
                  <th className="px-4 py-3 font-bold text-[#0F241D]">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8DFDC]">
                {tutor.ocrFields.map((row) => (
                  <tr key={row.field}>
                    <td className="px-4 py-3 font-semibold text-[#0F241D]">{row.field}</td>
                    <td className="px-4 py-3 text-[#51605A]">{row.declared}</td>
                    <td className="px-4 py-3 font-mono-tabular text-[#0F241D]">{row.extracted}</td>
                    <td className="px-4 py-3">
                      {row.matched ? (
                        <span className="font-semibold text-[#235699]">Khớp</span>
                    ) : (
                      <span className="font-semibold text-[#C22E2E]">{getOcrComparisonLabel(row)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        ) : (
          <p className="mt-4 text-sm text-[#51605A]">Chưa có kết quả đối chiếu căn cước.</p>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          <a
            href="/gia-su/lop-cua-toi"
            onClick={(e) => {
              e.preventDefault();
              navigate('/gia-su/lop-cua-toi');
            }}
            className="tt-press inline-flex min-h-[44px] items-center rounded-lg border border-[#0F241D] px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
          >
            Về Lớp của tôi
          </a>
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * PG-15 · CHI TIẾT BÀI ĐĂNG VÀ ỨNG TUYỂN
 * ========================================================================== */
export const TutorClassApplyPage: React.FC<{ classId: string }> = ({ classId }) => {
  const { state } = useTikTeach();
  const cls = state.classes.find((item) => item.id === classId);
  const tutor = state.tutors.find((item) => item.id === state.currentTutorId);
  if (state.currentRole !== 'tutor' || !cls || !tutor) return <p className="m-6">Không tìm thấy lớp hoặc hồ sơ gia sư.</p>;
  return <TutorClassApplication key={cls.id} cls={cls} tutor={tutor} />;
};

function TutorClassApplication({ cls, tutor }: { cls: ClassPosting; tutor: TutorProfile }) {
  const { state, applyToClass, navigate } = useTikTeach();

  const [intro, setIntro] = useState(
    'Em đã xem kỹ yêu cầu lớp và có giáo án phù hợp. Rất mong được đồng hành cùng học sinh.'
  );
  const [slots, setSlots] = useState<string[]>(['Tối T2', 'Tối T5']);
  const [error, setError] = useState('');
  const [feeInput, setFeeInput] = useState(String(tutor.expectedFee ?? ''));
  const [applying, setApplying] = useState(false);
  const proposedFee = Number(feeInput);
  const validProposedFee = isValidTutorFee(proposedFee);

  const alreadyApplied = state.applications.some(
    (a) => a.classId === cls.id && a.tutorId === tutor.id
  );
  const isClosed = !['Đang tuyển', 'Đã ứng tuyển'].includes(cls.status);
  const profileComplete = Boolean(tutor.university && tutor.subjects.length && tutor.bio);
  const ocrOk = tutor.ocrStatus === 'Đã xác minh';
  const accountOk = tutor.restriction !== 'Tạm hạn chế' && tutor.restriction !== 'Chặn';
  const eligible = profileComplete && ocrOk && accountOk;

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eligible || !validProposedFee || applying || isClosed || alreadyApplied) return;
    if (!intro.trim()) {
      setError('Vui lòng viết lời giới thiệu ngắn gửi phụ huynh.');
      return;
    }
    setApplying(true);
    setError('');
    try {
      const res = await applyToClass(cls.id, intro.trim(), slots, proposedFee);
      if (!res.ok) {
        setError(res.error || 'Không thể gửi ứng tuyển.');
        return;
      }
      navigate('/gia-su/lop-cua-toi');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8 sm:px-6">
      <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-4">
            {(() => {
              const cover = getClassCoverImage(cls.subject, cls.grade);
              return (
                <ResilientImage
                  src={cover.src}
                  alt={cover.alt}
                  width={80}
                  height={108}
                  className="h-28 w-[82px] shrink-0 rounded-md border border-[#D8DFDC] bg-[#F6F8F7] p-1 object-contain"
                />
              );
            })()}
            <div>
              <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">
                {cls.code} · {cls.mode}
              </span>
              <h1 className="mt-1 text-[32px] font-bold text-[#0F241D]">
                {cls.subject} — {cls.grade} ({cls.district})
              </h1>
            </div>
          </div>
          <StatusBadge status={cls.status} />
        </div>

        <dl className="mt-5 grid gap-4 border-y border-[#D8DFDC] py-4 sm:grid-cols-3 text-[15px]">
          <div>
            <dt className="text-[#51605A]">Học phí dự kiến</dt>
            <dd className="font-mono-tabular font-bold text-[#0F241D]">
              {formatVnd(cls.feePerSession)}/buổi
            </dd>
          </div>
          <div>
            <dt className="text-[#51605A]">Lịch học dự kiến</dt>
            <dd className="font-semibold text-[#0F241D]">{cls.scheduleText}</dd>
          </div>
          <div>
            <dt className="text-[#51605A]">Hạn ứng tuyển</dt>
            <dd>
              <DeadlineText deadlineIso={cls.applicationDeadline} />
            </dd>
          </div>
        </dl>

        <div className="mt-4 space-y-2 text-[15px]">
          {cls.tutorPreference && <p className="mt-2 text-sm"><strong>Loại gia sư mong muốn:</strong> {cls.tutorPreference}</p>}
          <p>
            <strong>Yêu cầu phụ huynh:</strong> {cls.requirements}
          </p>
          <p className="text-[#51605A]">
            <strong>Ghi chú học sinh:</strong> {cls.studentNote}
          </p>
          <p className="text-[14px] text-[#51605A]">
            Số điện thoại phụ huynh được bảo mật và chỉ mở sau khi bạn được chọn và hoàn tất phí nhận lớp.
          </p>
        </div>
      </div>

      {/* Eligibility Checklist */}
      <section className="mt-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <h2 className="text-[18px] font-bold text-[#0F241D]">Điều kiện ứng tuyển</h2>
        <ul className="mt-3 space-y-2 text-[15px]">
          <li className="flex items-center justify-between gap-2">
            <span>1. Hồ sơ gia sư đạt mức tối thiểu</span>
            {profileComplete ? (
              <span className="font-semibold text-[#235699]">Đạt</span>
            ) : (
              <a
                href="/gia-su/ho-so"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/gia-su/ho-so');
                }}
                className="font-semibold text-[#C22E2E] underline"
              >
                Chưa đủ — Cập nhật ngay
              </a>
            )}
          </li>
          <li className="flex items-center justify-between gap-2">
            <span>2. Xác minh căn cước OCR</span>
            {ocrOk ? (
              <span className="font-semibold text-[#235699]">Đã xác minh</span>
            ) : (
              <a
                href="/gia-su/xac-minh"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/gia-su/xac-minh');
                }}
                className="font-semibold text-[#C22E2E] underline"
              >
                {tutor.ocrStatus} — Hoàn tất OCR
              </a>
            )}
          </li>
          <li className="flex items-center justify-between gap-2">
            <span>3. Trạng thái tài khoản</span>
            <span className={`font-semibold ${accountOk ? 'text-[#235699]' : 'text-[#C22E2E]'}`}>
              {tutor.restriction}
            </span>
          </li>
        </ul>
      </section>

      {/* Application Form */}
      <section className="mt-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        {isClosed ? (
          <p className="text-[16px] font-semibold text-[#51605A]">
            Lớp này đã có gia sư hoặc đã ngừng tuyển ứng viên mới.
          </p>
        ) : alreadyApplied ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#235699]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span className="text-[16px] font-bold">
                Bạn đã ứng tuyển lớp này (mỗi gia sư tối đa 1 hồ sơ cho mỗi lớp).
              </span>
            </div>
            <a
              href="/gia-su/lop-cua-toi"
              onClick={(e) => {
                e.preventDefault();
                navigate('/gia-su/lop-cua-toi');
              }}
              className="tt-press inline-flex min-h-[44px] items-center rounded-lg border border-[#0F241D] px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
            >
              Xem Lớp của tôi
            </a>
          </div>
        ) : (
          <form onSubmit={handleApply} className="space-y-4">
            <h2 className="text-[20px] font-bold text-[#0F241D]">Gửi hồ sơ ứng tuyển</h2>
            <div>
              <label htmlFor="app-intro" className="block text-[14px] font-semibold text-[#0F241D]">
                Giới thiệu bản thân và phương pháp dạy
              </label>
              <textarea
                id="app-intro"
                rows={3}
                value={intro}
                onChange={(e) => setIntro(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]"
              />
            </div>

            <TutorProposedFeeField id="app-fee" value={feeInput} onChange={setFeeInput} />
            <fieldset>
              <legend className="text-[14px] font-semibold text-[#0F241D]">Khung giờ có thể dạy</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {['Tối T2', 'Tối T3', 'Tối T4', 'Tối T5', 'Tối T6', 'Chiều T7', 'Sáng CN'].map((s) => (
                  <label
                    key={s}
                    className={`tt-press inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border px-3 text-[14px] font-medium ${
                      slots.includes(s) ? 'border-[#0F241D] bg-[#E8F2EE]' : 'border-[#D8DFDC] hover:bg-[#ECEFED]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={slots.includes(s)}
                      onChange={() =>
                        setSlots((prev) =>
                          prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
                        )
                      }
                      className="h-4 w-4 accent-[#0F241D]"
                    />
                    <span>{s}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {error && <p className="text-[14px] font-semibold text-[#C22E2E]">{error}</p>}

            <button
              type="submit"
              disabled={!eligible || !validProposedFee || applying}
              className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-7 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-50"
            >
              Gửi ứng tuyển
            </button>
          </form>
        )}
      </section>
    </div>
  );
};

/* ============================================================================
 * PG-16 · LỚP CỦA TÔI (GIA SƯ)
 * ========================================================================== */
export const TutorMyClassesPage: React.FC = () => {
  const { state, queryParams, navigate } = useTikTeach();
  const activeTab = queryParams.get('tab') || 'tat-ca';
  const tutorId = state.currentTutorId;
  const isClassesLoading = usePerceivedLoading([activeTab], 160);

  const appliedClassIds = new Set(
    state.applications.filter((a) => a.tutorId === tutorId).map((a) => a.classId)
  );

  const myClasses = state.classes.filter(
    (c) => c.assignedTutorId === tutorId || appliedClassIds.has(c.id)
  );

  const filtered = myClasses.filter((c) => {
    if (activeTab === 'da-ung-tuyen') return c.status === 'Đã ứng tuyển' || c.status === 'Đang tuyển';
    if (activeTab === 'cho-thanh-toan') return c.status === 'Được chọn' || c.status === 'Chờ thanh toán';
    if (activeTab === 'cho-day-thu') return c.status === 'Đã mở thông tin' || c.status === 'Chờ dạy thử';
    if (activeTab === 'dang-day') return c.status === 'Dạy chính thức';
    if (activeTab === 'cho-xu-ly') return c.status === 'Chờ xử lý';
    if (activeTab === 'ket-thuc') return c.status === 'Đã kết thúc' || c.status === 'Đã hủy';
    return true;
  });

  const tabs = [
    { id: 'tat-ca', label: 'Tất cả' },
    { id: 'da-ung-tuyen', label: 'Đã ứng tuyển' },
    { id: 'cho-thanh-toan', label: 'Chờ thanh toán' },
    { id: 'cho-day-thu', label: 'Chờ dạy thử' },
    { id: 'dang-day', label: 'Đang dạy' },
    { id: 'cho-xu-ly', label: 'Chờ xử lý' },
    { id: 'ket-thuc', label: 'Đã kết thúc hoặc hủy' },
  ];

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D8DFDC] pb-5">
        <div>
          <h1 className="text-[32px] font-bold text-[#0F241D]">Lớp của tôi</h1>
        </div>
        <a
          href="/lop-hoc"
          onClick={(e) => {
            e.preventDefault();
            navigate('/lop-hoc');
          }}
          className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
        >
          Tìm lớp mới
        </a>
      </div>

      <div role="tablist" aria-label="Lọc lớp của gia sư" className="mt-5 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={activeTab === t.id}
            onClick={() =>
              navigate(t.id === 'tat-ca' ? '/gia-su/lop-cua-toi' : `/gia-su/lop-cua-toi?tab=${t.id}`)
            }
            className={`tt-press min-h-[44px] rounded-lg px-4 text-[14px] font-semibold ${
              activeTab === t.id
                ? 'bg-[#0F241D] text-white'
                : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        <StateGuard
          isLoading={isClassesLoading}
          loadingVariant="list"
          skeletonCount={4}
          isEmpty={filtered.length === 0}
          emptyTitle="Bạn chưa ứng tuyển lớp nào trong mục này."
          emptyActionLabel="Tìm lớp"
          onEmptyAction={() => navigate('/lop-hoc')}
        >
          <div className="space-y-4">
            {filtered.map((cls) => {
              let ctaLabel = 'Xem chi tiết lớp';
              let ctaTo = `/lop-hoc/${cls.id}`;

              if (cls.status === 'Được chọn' || cls.status === 'Chờ thanh toán') {
                ctaLabel = 'Thanh toán phí';
                ctaTo = `/gia-su/lop/${cls.id}/thanh-toan`;
              } else if (cls.status === 'Đã mở thông tin') {
                ctaLabel = 'Ghi lịch dạy thử';
                ctaTo = `/gia-su/lop/${cls.id}/day-thu`;
              } else if (cls.status === 'Chờ dạy thử') {
                ctaLabel = 'Xem lịch';
                ctaTo = `/gia-su/lop/${cls.id}/day-thu`;
              } else if (cls.status === 'Dạy chính thức' || cls.status === 'Đã kết thúc') {
                ctaLabel = 'Đánh giá';
                ctaTo = '/danh-gia';
              } else if (cls.status === 'Chờ xử lý' || cls.status === 'Đã hủy') {
                ctaLabel = 'Xem lý do / Khiếu nại';
                ctaTo = '/khieu-nai';
              }

              return (
                <article key={cls.id} className="tt-surface-card rounded-xl border border-[#D8DFDC] bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">
                          {cls.code}
                        </span>
                        <StatusBadge status={cls.status} />
                      </div>
                      <h2 className="mt-2 text-[20px] font-bold text-[#0F241D]">
                        {cls.subject} — {cls.grade} ({cls.district})
                      </h2>
                      <p className="mt-1 text-[15px] text-[#51605A]">
                        {cls.scheduleText} ·{' '}
                        <span className="font-mono-tabular font-semibold text-[#0F241D]">
                          {formatVnd(cls.feePerSession)}/buổi
                        </span>
                      </p>
                    </div>

                    {cls.paymentDeadline && (cls.status === 'Được chọn' || cls.status === 'Chờ thanh toán') && (
                      <DeadlineText deadlineIso={cls.paymentDeadline} prefix="Hạn thanh toán" />
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#D8DFDC] pt-4">
                    <div className="flex flex-wrap gap-4 text-[14px]">
                      {['Đã mở thông tin', 'Chờ dạy thử', 'Dạy chính thức'].includes(cls.status) && (
                        <>
                          <a
                            href={`/lop/${cls.id}/tin-nhan`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(`/lop/${cls.id}/tin-nhan`);
                            }}
                            className="font-semibold text-[#1B5E4A] hover:underline"
                          >
                            Tin nhắn trong lớp
                          </a>
                          <a
                            href={`/lop/${cls.id}/xac-nhan`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(`/lop/${cls.id}/xac-nhan`);
                            }}
                            className="font-semibold text-[#1B5E4A] hover:underline"
                          >
                            Xác nhận sau dạy thử
                          </a>
                        </>
                      )}
                    </div>

                    <a
                      href={ctaTo}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(ctaTo);
                      }}
                      className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-6 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                    >
                      {ctaLabel}
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </StateGuard>
      </div>
    </div>
  );
};

/* ============================================================================
 * PG-17 · THANH TOÁN PHÍ NHẬN LỚP
 * ========================================================================== */
export const TutorPaymentPage: React.FC<{ classId: string }> = ({ classId }) => {
  const { state, respondClassOffer, createPaymentIntent, confirmPaymentIntent, navigate } = useTikTeach();
  const cls = state.classes.find((c) => c.id === classId);
  const tutorId = state.currentTutorId;
  const paymentMode = state.paymentModes?.[classId];
  const offer = state.offers?.find(item => item.id === cls?.activeOfferId && item.tutorId === tutorId);
  const [responding, setResponding] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);

  const [method, setMethod] = useState<'Chuyển khoản VietQR' | 'Ví điện tử' | 'Thẻ nội địa'>(
    'Chuyển khoản VietQR'
  );
  const [creatingIntent, setCreatingIntent] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [activeIntent, setActiveIntent] = useState<PaymentIntentPreview | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [cardLast4, setCardLast4] = useState('4242');
  const [payError, setPayError] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [intentRemainingSec, setIntentRemainingSec] = useState(0);

  const fee = offer?.feeAmount ?? state.config.placementFee;
  const awaitingReply = offer?.status === 'Chờ gia sư phản hồi';
  const countdown = getCountdownInfo(awaitingReply ? offer?.respondDeadline : offer?.paymentDeadline);
  const isPaid = Boolean(cls?.unlockedAt) && cls?.assignedTutorId === tutorId;
  const tx = state.transactions.find(t => t.classId === classId && t.tutorId === tutorId && (!offer || t.offerId === offer.id));

  // POL08 & POL32: Only resolve phone when unlockedAt is valid
  const unlockedPhone = isPaid ? cls?.protectedParentPhoneRef : undefined;

  useEffect(() => {
    if (!activeIntent) {
      setIntentRemainingSec(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(activeIntent.expiresAt).getTime() - Date.now()) / 1000)
      );
      setIntentRemainingSec(diff);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeIntent]);

  const handleCreateIntent = async () => {
    if (!cls || offer?.status !== 'Chờ thanh toán' || creatingIntent || isPaid) return;
    setPayError('');
    setCreatingIntent(true);
    const res = await createPaymentIntent(cls.id, method);
    setCreatingIntent(false);
    if (!res.ok || !res.intent) {
      setPayError(res.error || 'Không thể khởi tạo phiên thanh toán.');
      return;
    }
    setActiveIntent(res.intent);
    setOtpCode(res.intent.sandboxOtpPreview || '');
  };

  const handleConfirmPayment = async () => {
    if (!activeIntent?.sandboxAllowed || confirming || isPaid) return;
    setPayError('');
    if (activeIntent.method === 'Thẻ nội địa') {
      if (!/^\d{4}$/.test(cardLast4)) {
        setPayError('Vui lòng nhập đúng 4 số cuối thẻ nội địa.');
        return;
      }
      if (!/^\d{6}$/.test(otpCode.trim())) {
        setPayError('Vui lòng nhập mã OTP 6 chữ số để xác nhận giao dịch thẻ.');
        return;
      }
    }
    setConfirming(true);
    const res = await confirmPaymentIntent(activeIntent.id, {
      otpCode: otpCode.trim() || undefined,
      cardLast4: cardLast4.trim() || undefined,
    });
    setConfirming(false);
    if (!res.ok) {
      setPayError(res.error || 'Xác nhận thanh toán thất bại.');
      return;
    }
    setActiveIntent(null);
  };

  if (state.currentRole === 'guest') {
    const next = encodeURIComponent('/gia-su/lop/' + classId + '/thanh-toan');
    return <a className="m-6 inline-block font-semibold underline" href={'/dang-nhap?vaiTro=tutor&tiepTuc=' + next}>Đăng nhập gia sư để xem lượt nhận lớp</a>;
  }
  if (state.currentRole !== 'tutor') return <p role="status" className="m-6">Vui lòng dùng tài khoản gia sư để xem lượt nhận lớp.</p>;
  if (!cls) return <p role="status" className="mx-auto max-w-[960px] px-6 py-10">Không có lớp phù hợp với lượt nhận này.</p>;

  const respond = async (decision: 'accept' | 'decline', reason?: string) => {
    if (!offer || responding) return;
    setResponding(true);
    setPayError('');
    try {
      const result = await respondClassOffer(offer.id, decision, reason);
      if (!result.ok) setPayError(result.error || 'Không thể phản hồi lời mời.');
      else if (decision === 'decline') navigate('/gia-su/lop-cua-toi');
    } finally {
      setResponding(false);
    }
  };

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="tt-payment mx-auto max-w-[820px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">{cls.code}</span>
          <h1 className="mt-1 text-[32px] font-bold text-[#0F241D]">Thanh toán phí nhận lớp</h1>
        </div>
        <StatusBadge status={cls.status} />
      </div>

      {payError && awaitingReply && <p role="alert" className="tt-payment-message mt-4">{payError}</p>}
      {awaitingReply && !countdown.isExpired ? (
        <section className="mt-6 rounded-xl border border-[#D8DFDC] bg-white p-6">
          <h2 className="text-xl font-bold">Phản hồi lời mời nhận lớp</h2>
          <p className="mt-2">Phí nhận lớp dự kiến {formatVnd(fee)}. Hạn phản hồi {formatDateTimeVi(offer.respondDeadline)}.</p>
            <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" disabled={responding} onClick={() => void respond('accept')} className="tt-paper-button tt-paper-button--primary">Đồng ý nhận lớp</button>
            <button type="button" disabled={responding} onClick={() => setDeclineOpen(true)} className="tt-paper-button">Từ chối nhận lớp</button>
          </div>
          <ConfirmModal open={declineOpen} title="Từ chối lời mời nhận lớp" consequence="Hệ thống sẽ xét ứng viên tiếp theo." confirmLabel="Gửi lý do từ chối" requireReason
            onCancel={() => setDeclineOpen(false)} onConfirm={(reason) => { setDeclineOpen(false); void respond('decline', reason); }} />
        </section>
      ) : (!offer || countdown.isExpired || offer.status !== 'Chờ thanh toán') && !isPaid ? (
        <div role="alert" className="mt-6 rounded-xl border border-[#C22E2E] bg-[#FDECEC] p-6">
          <h2 className="text-[20px] font-bold text-[#C22E2E]">{offer && countdown.isExpired ? 'Lượt nhận lớp đã hết hạn' : 'Bạn không có lượt nhận lớp đang hiệu lực'}</h2>
          <p className="mt-2 text-[16px] text-[#0F241D]">
            {offer && countdown.isExpired
              ? 'Thời hạn phản hồi hoặc thanh toán đã kết thúc. Lớp có thể được chuyển sang gia sư ưu tiên kế tiếp.'
              : 'Kiểm tra thông báo hoặc mục Lớp của tôi để xem các lời mời dành cho bạn.'}
          </p>
          <a
            href="/lop-hoc"
            onClick={(e) => {
              e.preventDefault();
              navigate('/lop-hoc');
            }}
            className="tt-paper-button tt-paper-button--primary mt-4"
          >
            Tìm lớp khác phù hợp
          </a>
        </div>
      ) : isPaid ? (
        <div className="mt-6 space-y-5">
          <div className="rounded-xl border border-[#235699] bg-[#EBF2FB] p-6">
            <div className="flex items-start gap-3 text-[#235699]">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-[22px] font-bold text-[#0F241D]">
                  {tx?.gatewayTxnId?.startsWith('SBX-')
                    ? 'Thanh toán mô phỏng thành công — Đã mở thông tin phụ huynh'
                    : 'Thanh toán thành công — Đã mở thông tin phụ huynh'}
                </h2>
                <p className="mt-1 text-[15px] text-[#0F241D]">
                  Thời điểm mở thông tin:{' '}
                  <span className="font-mono-tabular font-semibold">
                    {formatDateTimeVi(cls.unlockedAt!)}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#0F241D] bg-white p-6 shadow-[var(--shadow-surface)]">
            <p className="text-[14px] font-semibold text-[#51605A]">
              Số điện thoại liên hệ phụ huynh ({cls.parentName})
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
              <p className="font-mono-tabular text-[28px] font-extrabold text-[#0F241D]">
                {unlockedPhone}
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`tel:${unlockedPhone}`}
                  className="tt-paper-button tt-paper-button--primary"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  <span>Gọi ngay</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    if (unlockedPhone) navigator.clipboard?.writeText(unlockedPhone);
                    setCopied(true);
                  }}
                  className="tt-paper-button"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>{copied ? 'Đã sao chép' : 'Sao chép'}</span>
                </button>
              </div>
            </div>

            {tx && (
              <div className="mt-5 border-t border-[#D8DFDC] pt-4 text-[14px] text-[#51605A]">
                Biên lai điện tử:{' '}
                <span className="font-mono-tabular font-bold text-[#0F241D]">{tx.receiptCode}</span> · Số tiền:{' '}
                <span className="font-mono-tabular font-bold text-[#0F241D]">{formatVnd(tx.amount)}</span> · Phương thức: {tx.method}
                {tx.transferCode && (
                  <>
                    {' '}· Mã đối soát:{' '}
                    <span className="font-mono-tabular font-semibold text-[#0F241D]">{tx.transferCode}</span>
                  </>
                )}
              </div>
            )}

            <div className="mt-6">
              <a
                href={`/gia-su/lop/${cls.id}/day-thu`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/gia-su/lop/${cls.id}/day-thu`);
                }}
                className="tt-paper-button tt-paper-button--primary"
              >
                Ghi lịch dạy thử ngay
              </a>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[20px] font-bold text-[#0F241D]">
                  {cls.subject} — {cls.grade} ({cls.district})
                </h2>
                <p className="mt-1 text-[15px] text-[#51605A]">
                  {cls.scheduleText} · Học phí {formatVnd(cls.feePerSession)}/buổi
                </p>
              </div>
              <DeadlineText deadlineIso={cls.paymentDeadline} prefix="Thời hạn thanh toán" />
            </div>

            <div className="mt-5 flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-[#f5f5f4] px-4 py-3">
              <span className="text-[16px] font-semibold text-[#0F241D]">Phí nhận lớp cần thanh toán</span>
              <span className="tabular-nums text-[24px] font-semibold">
                {formatVnd(fee)}
              </span>
            </div>
          </div>

          {paymentMode === 'unavailable' ? (
            <section className="rounded-[10px] border border-[#e8e7e5] bg-white p-5">
              <h2 className="font-semibold">Thanh toán tạm thời chưa khả dụng</h2>
              <p className="mt-1 text-sm text-[#625c57]">Vui lòng liên hệ TikTeach trước khi chuyển khoản.</p>
              <a className="tt-paper-button mt-4" href="/van-phong">Liên hệ hỗ trợ</a>
            </section>
          ) : !activeIntent ? (
            <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
              <fieldset>
                <legend className="text-[16px] font-bold text-[#0F241D]">Chọn phương thức thanh toán</legend>
                <div className="mt-3 space-y-2.5">
                  {(['Chuyển khoản VietQR', 'Ví điện tử', 'Thẻ nội địa'] as const)
                    .filter((m) => m === 'Chuyển khoản VietQR' || paymentMode === 'sandbox').map((m) => (
                    <label
                      key={m}
                      className="tt-payment-method"
                    >
                      <input
                        type="radio"
                        name="pay-method"
                        checked={method === m}
                        onChange={() => setMethod(m)}
                        className="h-4 w-4 accent-[#0F241D]"
                      />
                      <span>{paymentMode === 'sepay-test' ? 'SePay Test mode' : paymentMode === 'sandbox' && m === 'Chuyển khoản VietQR' ? 'VietQR mô phỏng' : m}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {payError && <p role="alert" className="tt-payment-message mt-4">{payError}</p>}
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={creatingIntent}
                  onClick={handleCreateIntent}
                  className="tt-paper-button tt-paper-button--primary"
                >
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  <span>{creatingIntent ? 'Đang tạo phiên…' : paymentMode === 'sandbox' || paymentMode === 'sepay-test' ? 'Tạo phiên mô phỏng' : `Tạo mã thanh toán ${formatVnd(fee)}`}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#0F241D] bg-white p-6 shadow-[var(--shadow-surface)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-4">
                <div>
                  <span className="text-[13px] font-semibold uppercase tracking-wide text-[#1B5E4A]">
                    {activeIntent.sepayTest ? 'SePay Test mode' : activeIntent.method}
                  </span>
                  <h2 className="mt-0.5 text-[20px] font-bold text-[#0F241D]">
                    Hoàn tất giao dịch trong phiên
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#9A3412]/40 bg-[#FDF0EA] px-3 py-1.5 font-mono-tabular text-[13px] font-bold text-[#9A3412]">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  <span>Còn {formatSec(intentRemainingSec)}</span>
                </span>
              </div>

              {activeIntent.sandboxAllowed && <p className="mt-4 text-sm text-[#625c57]">Phiên mô phỏng. Không chuyển tiền thật.</p>}
              {activeIntent.sepayTest && (
                <div className="mt-4 rounded-lg bg-[#e7f2f8] p-4 text-sm">
                  <p className="font-semibold">Chờ giao dịch mô phỏng từ SePay</p>
                  <p className="mt-1">Nội dung: <strong>{activeIntent.transferCode}</strong> · Số tiền mô phỏng: <strong>{formatVnd(activeIntent.amount)}</strong></p>
                  <p className="mt-1">Dùng hai thông tin này trong SePay Test mode. Không chuyển tiền thật.</p>
                </div>
              )}
              {activeIntent.method === 'Chuyển khoản VietQR' && !activeIntent.sandboxAllowed && !activeIntent.sepayTest && (
                <div className="mt-5 grid items-center gap-6 sm:grid-cols-[220px_1fr]">
                  <div className="flex flex-col items-center rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-3">
                    <img
                      src={activeIntent.qrDataUrl}
                      alt={`Mã VietQR thanh toán ${activeIntent.transferCode}`}
                      className="h-48 w-48 rounded bg-white object-contain p-1"
                    />
                    <span className="mt-2 font-mono-tabular text-[12px] font-semibold text-[#51605A]">
                      EMVCo VietQR · {activeIntent.bankName}
                    </span>
                  </div>

                  <div className="space-y-3 text-[15px]">
                    <div className="flex flex-wrap justify-between gap-2 border-b border-[#D8DFDC] pb-2">
                      <span className="text-[#51605A]">Ngân hàng thụ hưởng</span>
                      <span className="font-bold text-[#0F241D]">{activeIntent.bankName}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 border-b border-[#D8DFDC] pb-2">
                      <span className="text-[#51605A]">Số tài khoản</span>
                      <span className="font-mono-tabular font-bold text-[#0F241D]">
                        {activeIntent.bankAccountNumber}
                      </span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 border-b border-[#D8DFDC] pb-2">
                      <span className="text-[#51605A]">Chủ tài khoản</span>
                      <span className="font-bold text-[#0F241D]">{activeIntent.bankAccountName}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 border-b border-[#D8DFDC] pb-2">
                      <span className="text-[#51605A]">Số tiền</span>
                      <span className="font-mono-tabular font-extrabold text-[#C84B28]">
                        {formatVnd(activeIntent.amount)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#51605A]">Nội dung chuyển khoản</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular rounded bg-[#E8F2EE] px-2.5 py-1 font-bold text-[#0F241D]">
                          {activeIntent.transferCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(activeIntent.transferCode);
                            setCopiedRef(true);
                          }}
                          className="rounded border border-[#D8DFDC] px-2.5 py-1 text-[12px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                        >
                          {copiedRef ? 'Đã chép' : 'Chép mã'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeIntent.method === 'Ví điện tử' && (
                <div className="mt-5 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-5">
                  <div className="flex items-center gap-4">
                    <div>
                      <p className="text-[14px] text-[#51605A]">Mã tham chiếu ví điện tử</p>
                      <p className="font-mono-tabular text-[18px] font-bold text-[#0F241D]">
                        {activeIntent.transferCode}
                      </p>
                      <p className="mt-1 text-[14px] text-[#0F241D]">
                        Số tiền: <strong>{formatVnd(activeIntent.amount)}</strong>
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeIntent.method === 'Thẻ nội địa' && (
                <div className="mt-5 space-y-4 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-5">
                  <div className="flex items-center gap-2 text-[15px] font-bold text-[#0F241D]">
                    <CreditCard className="h-5 w-5 text-[#1B5E4A]" aria-hidden="true" />
                    <span>Xác thực thẻ ATM / Napas nội địa</span>
                  </div>
                  {activeIntent.sandboxOtpPreview && (
                    <p className="rounded-lg border border-[#235699]/30 bg-[#EBF2FB] px-3.5 py-2 text-[13px] text-[#235699]">
                      Mã OTP xác thực giao dịch:{' '}
                      <strong className="font-mono-tabular">{activeIntent.sandboxOtpPreview}</strong>
                    </p>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="card-last4" className="block text-[14px] font-semibold text-[#0F241D]">
                        4 số cuối thẻ
                      </label>
                      <input
                        id="card-last4"
                        type="text"
                        maxLength={4}
                        inputMode="numeric"
                        value={cardLast4}
                        onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ''))}
                        className="font-mono-tabular mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                      />
                    </div>
                    <div>
                      <label htmlFor="card-otp" className="block text-[14px] font-semibold text-[#0F241D]">
                        Mã OTP 6 chữ số
                      </label>
                      <input
                        id="card-otp"
                        type="text"
                        maxLength={6}
                        inputMode="numeric"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="Nhập 6 số OTP"
                        className="font-mono-tabular mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                      />
                    </div>
                  </div>
                </div>
              )}


              {payError && <p role="alert" className="tt-payment-message mt-4">{payError}</p>}
              <div className="mt-6 flex flex-wrap gap-3">
                {activeIntent.sandboxAllowed ? (
                <button
                  type="button"
                  disabled={confirming || intentRemainingSec === 0}
                  onClick={handleConfirmPayment}
                  className="tt-paper-button tt-paper-button--primary"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {confirming ? 'Đang xác nhận giao dịch…' : 'Xác nhận thanh toán thử nghiệm'}
                  </span>
                </button>
                ) : !activeIntent.sepayTest && <p role="status">Hệ thống sẽ mở liên hệ khi nhận được kết quả đối soát hợp lệ.</p>}
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => {
                    setActiveIntent(null);
                    setPayError('');
                  }}
                  className="tt-paper-button"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>{paymentMode === 'sandbox' ? 'Đổi phương thức' : 'Quay lại'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * PG-18 · LỊCH DẠY THỬ VÀ NHẬT KÝ (GIA SƯ)
 * ========================================================================== */
export const TutorTrialAndLogPage: React.FC<{ cls: ClassPosting }> = ({ cls }) => {
  const { state, proposeTrialSchedule, addTrialLog, navigate } = useTikTeach();
  const schedule = state.trialSchedules.find((s) => s.classId === cls.id && !s.superseded);
  const logs = state.trialLogs.filter((log) => log.classId === cls.id && (log.sessionType || 'Dạy thử') === 'Dạy thử');
  const logBlockReason = trialLogBlockReason(cls.status, schedule);
  const canConfirmOutcome = ['Chờ dạy thử', 'Chờ xử lý'].includes(cls.status) && hasCompletedTrial(cls, logs);

  const todayYmd = new Date().toISOString().slice(0, 10);
  const defaultNextDate = new Date(Date.now() + 2 * 86400 * 1000).toISOString().slice(0, 10);

  const [date, setDate] = useState(schedule?.date || defaultNextDate);
  const [time, setTime] = useState(schedule?.time || '19:00');
  const [mode, setMode] = useState<'Trực tiếp' | 'Trực tuyến'>(schedule?.mode || cls.mode);
  const [location, setLocation] = useState(schedule?.location || cls.district);
  const [riskAck, setRiskAck] = useState(false);
  const [formError, setFormError] = useState('');

  // Trial log form
  const [logContent, setLogContent] = useState('');
  const [logComment, setLogComment] = useState('');
  const [logDuration, setLogDuration] = useState(60);
  const [logError, setLogError] = useState('');
  const [savingLog, setSavingLog] = useState(false);

  const refUnlock = cls.unlockedAt || new Date().toISOString();
  const isOver14 = trialExceedsProtection(refUnlock, date, time);

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">{cls.code}</span>
          <h1 className="mt-1 text-[32px] font-bold text-[#0F241D]">
            Lịch dạy thử và nhật ký — {cls.subject} {cls.grade}
          </h1>
        </div>
        <StatusBadge status={cls.status} />
      </div>

      {/* Parent Status Banner */}
      {schedule && (
        <div
          className={`rounded-xl border p-5 ${
            schedule.parentStatus === 'Từ chối'
              ? 'border-[#C22E2E] bg-[#FDECEC]'
              : 'border-[#1B5E4A] bg-[#E8F2EE]/50'
          }`}
        >
          <p className="text-[16px] font-bold text-[#0F241D]">
            Phản hồi từ phụ huynh: {schedule.parentStatus}
          </p>
          {schedule.parentStatus === 'Từ chối' && schedule.rejectReason && (
            <p className="mt-1 text-[15px] text-[#C22E2E]">
              Lý do: {schedule.rejectReason} — Vui lòng đề xuất lịch mới bên dưới.
            </p>
          )}
        </div>
      )}

      {/* Propose Trial Schedule Form */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <h2 className="text-[20px] font-bold text-[#0F241D]">
          {schedule?.parentStatus === 'Từ chối' ? 'Đề xuất lịch dạy thử mới' : 'Ghi lịch dạy thử lên hệ thống'}
        </h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setFormError('');
            const res = await proposeTrialSchedule(cls.id, { date, time, mode, location, riskAck });
            if (!res.ok) setFormError(res.error || 'Không thể lưu lịch.');
          }}
          className="mt-4 space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="tr-date" className="block text-[14px] font-semibold text-[#0F241D]">
                Ngày dạy thử
              </label>
              <input
                id="tr-date"
                type="date"
                min={todayYmd}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
            </div>
            <div>
              <label htmlFor="tr-time" className="block text-[14px] font-semibold text-[#0F241D]">
                Giờ bắt đầu
              </label>
              <input
                id="tr-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
            </div>
            <div>
              <label htmlFor="tr-mode" className="block text-[14px] font-semibold text-[#0F241D]">
                Hình thức
              </label>
              <select
                id="tr-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as 'Trực tiếp' | 'Trực tuyến')}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[16px]"
              >
                <option value="Trực tiếp">Trực tiếp</option>
                <option value="Trực tuyến">Trực tuyến</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tr-loc" className="block text-[14px] font-semibold text-[#0F241D]">
              Địa điểm hoặc phòng học trực tuyến
            </label>
            <input
              id="tr-loc"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>

          {isOver14 && (
            <div role="alert" className="rounded-xl border border-[#9A3412] bg-[#FDF0EA] p-4">
              <p className="font-bold text-[#9A3412]">
                Lịch dạy thử cách thời điểm mở liên hệ quá 14 ngày
              </p>
              <label className="mt-2 flex cursor-pointer items-start gap-2.5 text-[14px] text-[#0F241D]">
                <input
                  type="checkbox"
                  checked={riskAck}
                  onChange={(e) => setRiskAck(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#0F241D]"
                />
                <span>
                  Tôi hiểu rằng phí nhận lớp không đủ điều kiện hoàn nếu lưu lịch này.
                </span>
              </label>
            </div>
          )}

          {formError && <p className="text-[14px] font-semibold text-[#C22E2E]">{formError}</p>}

          <button
            type="submit"
            className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
          >
            {schedule?.parentStatus === 'Từ chối' ? 'Đề xuất lịch mới' : 'Lưu và gửi lịch dạy thử'}
          </button>
        </form>
      </section>

      {/* Trial Session Log */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Nhật ký buổi dạy thử</h2>
          {canConfirmOutcome && <a
            href={`/lop/${cls.id}/xac-nhan`}
            onClick={(e) => {
              e.preventDefault();
              navigate(`/lop/${cls.id}/xac-nhan`);
            }}
            className="tt-press inline-flex min-h-[44px] items-center rounded-lg border border-[#0F241D] px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
          >
            Xác nhận sau dạy thử
          </a>}
        </div>

        {logBlockReason ? (
          <p role="status" className="mt-4 rounded-lg bg-[#F4F7F5] p-3 text-sm text-[#51605A]">{logBlockReason}</p>
        ) : <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!schedule || logBlockReason || savingLog || !logContent.trim()) return;
            setLogError('');
            setSavingLog(true);
            try {
              const result = await addTrialLog(cls.id, {
                sessionDate: schedule.date,
                durationMinutes: logDuration,
                content: logContent.trim(),
                tutorComment: logComment.trim(),
                completed: true,
              });
              if (!result.ok) {
                setLogError(result.error || 'Không thể lưu nhật ký dạy thử.');
                return;
              }
              setLogContent('');
              setLogComment('');
            } finally {
              setSavingLog(false);
            }
          }}
          className="mt-4 space-y-3 border-b border-[#D8DFDC] pb-5"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="log-content" className="block text-[14px] font-semibold text-[#0F241D]">
                Nội dung đã giảng dạy
              </label>
              <input
                id="log-content"
                type="text"
                value={logContent}
                onChange={(e) => setLogContent(e.target.value)}
                placeholder="Ví dụ: Đánh giá kiến thức nền và ôn tập chuyên đề..."
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
              />
            </div>
            <div>
              <label htmlFor="log-dur" className="block text-[14px] font-semibold text-[#0F241D]">
                Thời lượng (phút)
              </label>
              <input
                id="log-dur"
                type="number"
                value={logDuration}
                onChange={(e) => setLogDuration(Number(e.target.value))}
                className="font-mono-tabular mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
              />
            </div>
          </div>
          <div>
            <label htmlFor="log-note" className="block text-[14px] font-semibold text-[#0F241D]">
              Nhận xét học sinh
            </label>
            <input
              id="log-note"
              type="text"
              value={logComment}
              onChange={(e) => setLogComment(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
            />
          </div>
          {logError && <p role="alert" className="text-sm text-[#C22E2E]">{logError}</p>}
          <button
            type="submit"
            disabled={savingLog || !logContent.trim()}
            className="tt-press min-h-[44px] rounded-lg bg-[#1B5E4A] px-5 text-[14px] font-semibold text-white hover:bg-[#0F241D] disabled:opacity-50"
          >
            {savingLog ? 'Đang lưu nhật ký…' : 'Ghi nhật ký buổi học'}
          </button>
        </form>}

        <div className="mt-4 space-y-3">
          {logs.length === 0 ? (
            <p className="text-[15px] text-[#51605A]">Chưa có bản ghi nhật ký dạy thử nào.</p>
          ) : (
            logs.map((l) => (
              <div key={l.id} className="rounded-lg border border-[#D8DFDC] bg-[#ECEFED] p-4">
                <div className="flex flex-wrap justify-between gap-2 text-[14px]">
                  <span className="font-mono-tabular font-bold text-[#0F241D]">
                    {formatDateVi(l.sessionDate)} · {l.durationMinutes} phút
                  </span>
                  <span className="font-semibold text-[#235699]">
                    {l.completed ? 'Đã hoàn thành' : 'Chưa hoàn thành'}
                  </span>
                </div>
                <p className="mt-1 text-[15px] font-semibold text-[#0F241D]">{l.content}</p>
                <p className="mt-1 text-[14px] text-[#51605A]">{l.tutorComment}</p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * PG-19 · GIAO DỊCH VÀ HOÀN TIỀN (GIA SƯ)
 * ========================================================================== */
export const TutorTransactionsPage: React.FC = () => {
  const { state, requestRefund, navigate } = useTikTeach();
  const [refundError, setRefundError] = useState('');
  const [sendingRefund, setSendingRefund] = useState(false);
  const [refundTxId, setRefundTxId] = useState<string | null>(null);
  const myTxs = state.transactions.filter((tx) => tx.tutorId === state.currentTutorId);
  const isTxLoading = usePerceivedLoading([], 180);

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Giao dịch và hoàn tiền</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Gia sư có thể gửi yêu cầu xem xét khi khoản phí của lượt nhận lớp hiện tại còn được giữ ký quỹ.
        </p>
      </div>

      <div className="mt-6">
        <StateGuard
          isLoading={isTxLoading}
          loadingVariant="table"
          skeletonCount={4}
          isEmpty={myTxs.length === 0}
          emptyTitle="Bạn chưa có giao dịch thanh toán phí nhận lớp nào."
          emptyActionLabel="Tìm lớp phù hợp"
          onEmptyAction={() => navigate('/lop-hoc')}
        >
          <div className="overflow-x-auto rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)]">
            <table className="w-full border-collapse text-left text-[14px]">
              <thead className="border-b border-[#D8DFDC] bg-[#ECEFED]">
                <tr>
                  <th className="px-4 py-3 font-bold text-[#0F241D]">Biên lai &amp; Ngày</th>
                  <th className="px-4 py-3 font-bold text-[#0F241D]">Lớp học</th>
                  <th className="px-4 py-3 text-right font-bold text-[#0F241D]">Số tiền</th>
                  <th className="px-4 py-3 font-bold text-[#0F241D]">Trạng thái</th>
                  <th className="px-4 py-3 font-bold text-[#0F241D]">Hoàn tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8DFDC]">
                {myTxs.map((tx) => {
                  const cls = state.classes.find(item => item.id === tx.classId);
                  const current = myTxs.find(item => item.classId === cls?.id &&
                    item.tutorId === cls.assignedTutorId && item.escrowStatus === 'Đang ký quỹ' &&
                    ['Thành công', 'Đang hoàn tiền'].includes(item.status));
                  const blocked = cls && tx.id === current?.id && refundBlockReason(cls, state.trialSchedules, tx);
                  const canRequest = !blocked && tx.id === current?.id && tx.refundEligible && tx.refundStatus === 'Chưa yêu cầu' &&
                    tx.status === 'Thành công' && tx.escrowStatus === 'Đang ký quỹ' &&
                    cls?.assignedTutorId === state.currentTutorId &&
                    ['Đã mở thông tin', 'Chờ dạy thử', 'Chờ xử lý'].includes(cls.status);

                  return (
                    <tr key={tx.id}>
                      <td className="px-4 py-3">
                        <p className="font-mono-tabular font-bold text-[#0F241D]">{tx.receiptCode}</p>
                        <p className="font-mono-tabular text-[#51605A]">{formatDateVi(tx.paidAt)}</p>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0F241D]">{tx.classTitle}</td>
                      <td className="font-mono-tabular px-4 py-3 text-right font-bold text-[#0F241D]">
                        {formatVnd(tx.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-[#0F241D]">{tx.status}</span>
                        {tx.refundTimeline && (
                          <ul className="mt-1 space-y-0.5 text-[13px] text-[#51605A]">
                            {tx.refundTimeline.map((step, i) => (
                              <li key={i}>
                                <span className="font-mono-tabular">{formatDateVi(step.time)}</span>: {step.label}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {canRequest ? (
                          <button
                            type="button"
                            onClick={() => setRefundTxId(tx.id)}
                            className="tt-press min-h-[40px] rounded-lg border border-[#0F241D] px-4 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                          >
                            Yêu cầu hoàn tiền
                          </button>
                        ) : (
                          <span className="text-[#51605A]">
                            {tx.refundStatus !== 'Chưa yêu cầu'
                              ? tx.refundStatus
                              : blocked || 'Không thuộc diện hoàn phí'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </StateGuard>
      </div>

      {refundError && <p role="alert" className="mt-4 text-[#C22E2E]">{refundError}</p>}
      <ConfirmModal
        open={Boolean(refundTxId)}
        title="Gửi yêu cầu hoàn tiền"
        consequence="Quản trị viên sẽ đối soát trạng thái buổi dạy thử và minh chứng của hai bên trước khi ra quyết định hoàn phí."
        confirmLabel="Gửi yêu cầu hoàn tiền"
        requireReason
        reasonLabel="Lý do đề nghị hoàn tiền"
        onCancel={() => setRefundTxId(null)}
        onConfirm={async (reason) => {
          if (!refundTxId || sendingRefund) return;
          setSendingRefund(true);
          setRefundError('');
          try {
            const result = await requestRefund(refundTxId, reason);
            if (!result.ok) setRefundError(result.error || 'Không thể gửi yêu cầu hoàn phí.');
            else setRefundTxId(null);
          } finally {
            setSendingRefund(false);
          }
        }}
      />
    </div>
  );
};
