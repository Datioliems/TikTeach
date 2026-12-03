import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  CreditCard,
  FileCheck2,
  FileText,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { IMAGE_ASSETS } from '../data/seedData';
import { PaymentIntentPreview, useTikTeach } from '../store/TikTeachContext';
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
  formatDateTimeVi,
  formatDateVi,
  formatVnd,
  getCountdownInfo,
} from '../utils/format';
import type {
  ClassOffer,
  ClassPosting,
  OfficialSchedule,
  OfficialScheduleSlot,
  TrialLog,
  TrialSchedule,
  TutorDocument,
  TutorProfile,
} from '../types/tikteach';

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

const GRADE_OPTIONS = [
  'Lớp 1',
  'Lớp 2',
  'Lớp 3',
  'Lớp 4',
  'Lớp 5',
  'Lớp 6',
  'Lớp 7',
  'Lớp 8',
  'Lớp 9',
  'Lớp 10',
  'Lớp 11',
  'Lớp 12',
];

const EDUCATION_LEVELS = ['Sinh viên', 'Cử nhân', 'Kỹ sư', 'Thạc sĩ', 'Tiến sĩ', 'Giáo viên'];

const DOC_TYPES: TutorDocument['docType'][] = ['Bằng cấp', 'Chứng chỉ', 'Thẻ sinh viên', 'Bảng điểm', 'Khác'];

const DOC_MAX_MB = 5;
const AVATAR_MAX_MB = 2;
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const MIN_FEE = 50000;

const MIN_INTRO_LENGTH = 20;

const WEEKDAY_LABELS: Record<number, string> = {
  1: 'Thứ 2',
  2: 'Thứ 3',
  3: 'Thứ 4',
  4: 'Thứ 5',
  5: 'Thứ 6',
  6: 'Thứ 7',
  7: 'Chủ nhật',
};

/** Khớp quy tắc server: 'Đã xác nhận' hoặc 'Đã tự xác nhận' */
const isConfirmedSide = (status?: string) => status === 'Đã xác nhận' || status === 'Đã tự xác nhận';

const readFileAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Không đọc được tệp.'));
    };
    reader.onerror = () => reject(new Error('Không đọc được tệp.'));
    reader.readAsDataURL(file);
  });

const formatBytes = (bytes: number) =>
  bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const formatSlot = (slot: OfficialScheduleSlot) => `${WEEKDAY_LABELS[slot.weekday] || `Thứ ${slot.weekday}`} ${slot.start}–${slot.end}`;

const ErrorAlert: React.FC<{ message: string; className?: string }> = ({ message, className = 'mt-3' }) =>
  message ? (
    <div
      role="alert"
      className={`${className} rounded-lg border border-[#C22E2E] bg-[#FDECEC] p-3 text-[14px] font-semibold text-[#C22E2E]`}
    >
      {message}
    </div>
  ) : null;

const SuccessNotice: React.FC<{ message: string; className?: string }> = ({ message, className = 'mt-3' }) =>
  message ? (
    <div
      role="status"
      aria-live="polite"
      className={`${className} rounded-lg border border-[#1B5E4A] bg-[#E8F2EE] p-3 text-[14px] font-semibold text-[#0F241D]`}
    >
      {message}
    </div>
  ) : null;

const ChecklistItem: React.FC<{ done: boolean; label: string; onGo?: () => void }> = ({ done, label, onGo }) => (
  <li className="flex items-center justify-between gap-3 py-1.5 text-[14px]">
    <span className="flex items-center gap-2">
      {done ? (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#235699]" aria-hidden="true" />
      ) : (
        <Circle className="h-4 w-4 shrink-0 text-[#9A3412]" aria-hidden="true" />
      )}
      <span className={done ? 'text-[#0F241D]' : 'font-semibold text-[#9A3412]'}>{label}</span>
      <span className="sr-only">{done ? '(đã đạt)' : '(còn thiếu)'}</span>
    </span>
    {!done && onGo && (
      <button
        type="button"
        onClick={onGo}
        className="tt-press min-h-[32px] rounded-lg border border-[#9A3412]/60 bg-[#FDF0EA] px-3 text-[13px] font-semibold text-[#9A3412]"
      >
        Bổ sung
      </button>
    )}
  </li>
);

/* ----------------------------------------------------------------------------
 * HĐ2 (2.2.2): Bằng cấp / chứng chỉ của gia sư
 * -------------------------------------------------------------------------- */
const TutorDocumentsSection: React.FC<{
  documents: TutorDocument[];
  locked: boolean;
  maxMb: number;
}> = ({ documents, locked, maxMb }) => {
  const { uploadTutorDocument, deleteTutorDocument } = useTikTeach();
  const [docType, setDocType] = useState<TutorDocument['docType']>('Bằng cấp');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleFile = (next?: File) => {
    setError('');
    setNotice('');
    if (!next) {
      setFile(null);
      return;
    }
    const isAllowed = next.type.startsWith('image/') || next.type === 'application/pdf';
    if (!isAllowed) {
      setFile(null);
      setError('Chỉ nhận tệp ảnh (JPG, PNG) hoặc PDF.');
      return;
    }
    if (next.size > maxMb * 1024 * 1024) {
      setFile(null);
      setError(`Tệp vượt quá ${maxMb} MB. Vui lòng nén hoặc chụp lại.`);
      return;
    }
    setFile(next);
    if (!title.trim()) setTitle(next.name.replace(/\.[^.]+$/, ''));
  };

  const handleUpload = async () => {
    if (uploading) return;
    setError('');
    setNotice('');
    if (!file) {
      setError('Vui lòng chọn tệp bằng cấp / chứng chỉ.');
      return;
    }
    if (!title.trim()) {
      setError('Vui lòng nhập tên bằng cấp / chứng chỉ.');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await uploadTutorDocument({ docType, title: title.trim(), fileName: file.name, dataUrl });
      if (!res.ok) {
        setError(res.error || 'Không thể tải tệp lên.');
        return;
      }
      setNotice(`Đã tải lên: ${title.trim()}.`);
      setTitle('');
      setFile(null);
      setFileInputKey((k) => k + 1);
    } catch {
      setError('Không đọc được tệp. Vui lòng thử lại.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (doc: TutorDocument) => {
    if (deletingId) return;
    setError('');
    setNotice('');
    setDeletingId(doc.id);
    const res = await deleteTutorDocument(doc.id);
    setDeletingId(null);
    if (!res.ok) setError(res.error || 'Không thể xóa tệp.');
  };

  return (
    <section
      id="tp-docs"
      tabIndex={-1}
      className="mt-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[20px] font-bold text-[#0F241D]">Bằng cấp, chứng chỉ và giấy tờ minh chứng</h2>
        <span className="font-mono-tabular text-[13px] font-semibold text-[#51605A]">{documents.length}/10 tệp</span>
      </div>
      <p className="mt-1 text-[14px] text-[#51605A]">
        Quản trị viên đối chiếu các tệp này khi thẩm định hồ sơ. Định dạng ảnh hoặc PDF, tối đa {maxMb} MB/tệp.
      </p>

      {locked && (
        <p className="mt-3 rounded-lg border border-[#235699]/40 bg-[#EBF2FB] p-3 text-[14px] text-[#235699]">
          Hồ sơ đang chờ thẩm định hoặc đã xác minh nên không thể xóa giấy tờ đã nộp.
        </p>
      )}

      {documents.length > 0 ? (
        <ul className="mt-4 divide-y divide-[#D8DFDC] rounded-lg border border-[#D8DFDC]">
          {documents.map((doc) => (
            <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-[#0F241D]">
                    {doc.title} <span className="font-normal text-[#51605A]">· {doc.docType}</span>
                  </p>
                  <p className="truncate text-[13px] text-[#51605A]">
                    {doc.fileName} · {formatBytes(doc.sizeBytes)} · Tải lên {formatDateTimeVi(doc.uploadedAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {doc.id && (
                  <a
                    href={`/api/files/${doc.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tt-press inline-flex min-h-[36px] items-center rounded-lg border border-[#D8DFDC] px-3 text-[13px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                  >
                    Xem tệp
                  </a>
                )}
                <button
                  type="button"
                  disabled={locked || deletingId !== null}
                  onClick={() => handleDelete(doc)}
                  aria-label={`Xóa ${doc.title}`}
                  className="tt-press inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#C22E2E]/60 px-3 text-[13px] font-semibold text-[#C22E2E] hover:bg-[#FDECEC] disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>{deletingId === doc.id ? 'Đang xóa…' : 'Xóa'}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-lg border border-dashed border-[#D8DFDC] bg-[#F6F8F7] p-4 text-[14px] text-[#51605A]">
          Chưa có tệp nào. Tải lên ít nhất một bằng cấp, chứng chỉ hoặc thẻ sinh viên.
        </p>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-[180px_1fr]">
        <div>
          <label htmlFor="doc-type" className="block text-[14px] font-semibold text-[#0F241D]">
            Loại giấy tờ
          </label>
          <select
            id="doc-type"
            value={docType}
            onChange={(e) => setDocType(e.target.value as TutorDocument['docType'])}
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
          >
            {DOC_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="doc-title" className="block text-[14px] font-semibold text-[#0F241D]">
            Tên bằng cấp / chứng chỉ
          </label>
          <input
            id="doc-title"
            type="text"
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: IELTS 7.5, Bằng cử nhân Sư phạm Toán"
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
          />
        </div>
      </div>
      <div className="mt-3">
        <label htmlFor="doc-file" className="block text-[14px] font-semibold text-[#0F241D]">
          Tệp (ảnh hoặc PDF)
        </label>
        <input
          key={fileInputKey}
          id="doc-file"
          type="file"
          accept="image/*,application/pdf"
          onChange={(e) => handleFile(e.target.files?.[0])}
          className="mt-1.5 block w-full text-[14px] text-[#51605A]"
        />
      </div>

      <ErrorAlert message={error} />
      <SuccessNotice message={notice} />

      <button
        type="button"
        disabled={uploading || documents.length >= 10}
        onClick={handleUpload}
        className="tt-press mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#1B5E4A] px-5 text-[14px] font-semibold text-white hover:bg-[#0F241D] disabled:opacity-60"
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        <span>{uploading ? 'Đang tải lên…' : 'Tải tệp lên'}</span>
      </button>
    </section>
  );
};

/* ============================================================================
 * PG-13 · HỒ SƠ GIA SƯ (TẠO, SỬA)
 * ========================================================================== */
export const TutorProfileEditPage: React.FC = () => {
  const { state, updateTutorProfile, uploadTutorAvatar, navigate } = useTikTeach();
  const tutor = state.tutors.find((t) => t.id === state.currentTutorId) || state.tutors[0];
  const documents = tutor.documents || [];
  // Họ tên dùng để đối chiếu CCCD: khóa khi đã xác minh / đang chờ thẩm định (server cũng chặn)
  const nameLocked = ['Đã xác minh', 'Chờ thẩm định', 'Chuyển kiểm duyệt thủ công'].includes(tutor.ocrStatus);

  const [fullName, setFullName] = useState(tutor.fullName);
  const [university, setUniversity] = useState(tutor.university);
  const [major, setMajor] = useState(tutor.major);
  const [studyYear, setStudyYear] = useState(tutor.studyYear);
  const [educationLevel, setEducationLevel] = useState(tutor.educationLevel || '');
  const [experienceYears, setExperienceYears] = useState(
    tutor.experienceYears === undefined ? '' : String(tutor.experienceYears)
  );
  const [experienceText, setExperienceText] = useState(tutor.experienceText || '');
  const [subjects, setSubjects] = useState<string[]>(tutor.subjects);
  const [grades, setGrades] = useState<string[]>(tutor.grades || []);
  const [districts, setDistricts] = useState<string[]>(tutor.districts);
  const [availability, setAvailability] = useState<string[]>(tutor.availability);
  const [expectedFee, setExpectedFee] = useState(tutor.expectedFee);
  const [bio, setBio] = useState(tutor.bio);
  const [credentials, setCredentials] = useState(tutor.credentials);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const avatarUrl = tutor.avatarUrl || IMAGE_ASSETS.tutorAvatar;

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file || avatarUploading) return;
    setAvatarError('');
    if (!AVATAR_TYPES.includes(file.type)) {
      setAvatarError('Ảnh đại diện chỉ nhận JPG, PNG hoặc WebP.');
      return;
    }
    if (file.size > AVATAR_MAX_MB * 1048576) {
      setAvatarError(`Ảnh đại diện tối đa ${AVATAR_MAX_MB} MB.`);
      return;
    }
    setAvatarUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await uploadTutorAvatar(file.name, dataUrl);
      if (!res.ok) setAvatarError(res.error || 'Không thể tải ảnh đại diện.');
    } catch {
      setAvatarError('Không đọc được tệp ảnh.');
    } finally {
      setAvatarUploading(false);
    }
  };
  const [savedNotice, setSavedNotice] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  // Danh sách tiêu chí bám theo kiểm tra tự động của server (HĐ3) + khu vực/lịch rảnh để ghép lớp
  const criteria = [
    { label: 'Trường học / nơi đào tạo', targetId: 'tp-uni', done: Boolean(university.trim()) },
    { label: 'Chuyên ngành', targetId: 'tp-major', done: Boolean(major.trim()) },
    { label: 'Môn dạy', targetId: 'tp-subjects', done: subjects.length > 0 },
    { label: 'Khối/lớp dạy', targetId: 'tp-grades', done: grades.length > 0 },
    { label: 'Học phí mong muốn (tối thiểu 50.000 đ/buổi)', targetId: 'tp-fee', done: expectedFee >= MIN_FEE },
    {
      label: 'Kinh nghiệm giảng dạy',
      targetId: 'tp-exp-text',
      done: experienceYears.trim() !== '' || Boolean(experienceText.trim()) || Boolean(bio.trim()),
    },
    {
      label: 'Bằng cấp / chứng chỉ / thẻ sinh viên (tải tệp lên)',
      targetId: 'tp-docs',
      done: documents.length > 0 || Boolean(credentials.trim()),
    },
    { label: 'Khu vực dạy', targetId: 'tp-districts', done: districts.length > 0 },
    { label: 'Lịch rảnh theo tuần', targetId: 'tp-avail', done: availability.length > 0 },
  ];
  const missingItems = criteria.filter((c) => !c.done);
  const serverMissing = tutor.profileMissingFields || [];

  const completionPct = Math.round(((criteria.length - missingItems.length) / criteria.length) * 100);
  const isMinimumMet = missingItems.length === 0 && serverMissing.length === 0 && tutor.ocrStatus === 'Đã xác minh';

  const toggleItem = (setList: React.Dispatch<React.SetStateAction<string[]>>, item: string) => {
    setList((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const focusTarget = (targetId: string) => document.getElementById(targetId)?.focus();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaveError('');
    setSavedNotice('');
    if (!Number.isFinite(expectedFee) || expectedFee < MIN_FEE) {
      setSaveError('Học phí mong muốn tối thiểu 50.000 đ/buổi.');
      return;
    }
    const years = experienceYears.trim() === '' ? undefined : Number(experienceYears);
    if (years !== undefined && (!Number.isFinite(years) || years < 0 || years > 50)) {
      setSaveError('Số năm kinh nghiệm phải trong khoảng 0–50.');
      return;
    }
    const trimmedName = fullName.trim();
    if (!nameLocked && (trimmedName.length < 2 || trimmedName.length > 80)) {
      setSaveError('Họ tên phải từ 2 đến 80 ký tự.');
      return;
    }
    setSaving(true);
    const res = await updateTutorProfile({
      ...(nameLocked || trimmedName === tutor.fullName ? {} : { fullName: trimmedName }),
      university,
      major,
      studyYear,
      educationLevel,
      experienceYears: years,
      experienceText,
      subjects,
      grades,
      districts,
      availability,
      expectedFee,
      bio,
      credentials,
    });
    setSaving(false);
    if (!res.ok) {
      setSaveError(res.error || 'Không thể lưu hồ sơ gia sư.');
      return;
    }
    setSavedNotice('Đã lưu và cập nhật hồ sơ gia sư.');
  };

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D8DFDC] pb-5">
        <div>
          <h1 className="text-[32px] font-bold text-[#0F241D]">Hồ sơ gia sư</h1>
          <p className="mt-1 text-[16px] text-[#51605A]">
            Hoàn thiện hồ sơ, tải bằng cấp và xác minh căn cước để mở quyền ứng tuyển lớp học.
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
          <span>Xác minh hồ sơ ({tutor.ocrStatus})</span>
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
                Chưa thể ứng tuyển —{' '}
                {tutor.ocrStatus !== 'Đã xác minh'
                  ? `hồ sơ cần được Quản trị viên xác minh (hiện tại: ${tutor.ocrStatus}).`
                  : 'hoàn tất các mục còn thiếu bên dưới.'}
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

        <ul className="mt-3 grid gap-x-6 sm:grid-cols-2" aria-label="Danh sách mục cần hoàn thiện">
          {criteria.map((item) => (
            <ChecklistItem
              key={item.targetId + item.label}
              done={item.done}
              label={item.label}
              onGo={() => focusTarget(item.targetId)}
            />
          ))}
        </ul>

        {serverMissing.length > 0 && (
          <div className="mt-3 rounded-lg border border-[#9A3412]/50 bg-[#FDF0EA] p-3 text-[14px] text-[#9A3412]">
            <p className="font-semibold">Kiểm tra tự động của hệ thống (lần lưu gần nhất) còn thiếu:</p>
            <ul className="mt-1 list-disc pl-5">
              {serverMissing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            <p className="mt-1">Bổ sung rồi bấm “Lưu hồ sơ gia sư” để hệ thống kiểm tra lại.</p>
          </div>
        )}
      </section>

      <TutorDocumentsSection
        documents={documents}
        locked={tutor.ocrStatus === 'Đã xác minh' || tutor.ocrStatus === 'Chờ thẩm định'}
        maxMb={Math.min(DOC_MAX_MB, state.config.maxUploadMb || DOC_MAX_MB)}
      />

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
              accept="image/jpeg,image/png,image/webp"
              disabled={avatarUploading}
              onChange={handleAvatarChange}
              className="block text-[14px] text-[#51605A] disabled:opacity-50"
            />
            <p className="text-[14px] text-[#51605A]">
              {avatarUploading
                ? 'Đang tải ảnh lên…'
                : `Ảnh rõ mặt, trang phục lịch sự (JPG/PNG/WebP, tối đa ${AVATAR_MAX_MB} MB). Ảnh được lưu ngay khi chọn.`}
            </p>
            {avatarError && (
              <p role="alert" className="text-[14px] font-semibold text-[#C22E2E]">
                {avatarError}
              </p>
            )}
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
              readOnly={nameLocked}
              aria-describedby={nameLocked ? 'tp-name-hint' : undefined}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px] read-only:bg-[#F3F5F4] read-only:text-[#51605A]"
            />
            {nameLocked && (
              <p id="tp-name-hint" className="mt-1 text-[13px] text-[#51605A]">
                Họ tên đã dùng để đối chiếu CCCD nên không tự đổi được. Cần sửa, vui lòng liên hệ Quản trị viên.
              </p>
            )}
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
          <div>
            <label htmlFor="tp-edu" className="block text-[14px] font-semibold text-[#0F241D]">
              Trình độ học vấn
            </label>
            <select
              id="tp-edu"
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[16px]"
            >
              <option value="">— Chọn trình độ —</option>
              {EDUCATION_LEVELS.map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
              {educationLevel && !EDUCATION_LEVELS.includes(educationLevel) && (
                <option value={educationLevel}>{educationLevel}</option>
              )}
            </select>
          </div>
          <div>
            <label htmlFor="tp-exp-years" className="block text-[14px] font-semibold text-[#0F241D]">
              Số năm kinh nghiệm dạy
            </label>
            <input
              id="tp-exp-years"
              type="number"
              min={0}
              max={50}
              step={1}
              inputMode="numeric"
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value)}
              className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="tp-exp-text" className="block text-[14px] font-semibold text-[#0F241D]">
            Kinh nghiệm giảng dạy (lớp đã dạy, kết quả học sinh)
          </label>
          <textarea
            id="tp-exp-text"
            rows={3}
            maxLength={2000}
            value={experienceText}
            onChange={(e) => setExperienceText(e.target.value)}
            placeholder="Ví dụ: 2 năm kèm Toán lớp 9 ôn thi vào 10, 5 học sinh đạt trên 8 điểm."
            className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]"
          />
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
                  onChange={() => toggleItem(setSubjects, m)}
                  className="h-4 w-4 accent-[#0F241D]"
                />
                <span>{m}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset id="tp-grades" tabIndex={-1}>
          <legend className="text-[14px] font-semibold text-[#0F241D]">Khối/lớp nhận dạy</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {GRADE_OPTIONS.map((g) => (
              <label
                key={g}
                className={`tt-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-3 text-[14px] font-semibold ${
                  grades.includes(g)
                    ? 'border-[#0F241D] bg-[#E8F2EE] text-[#0F241D]'
                    : 'border-[#D8DFDC] bg-white text-[#51605A] hover:bg-[#ECEFED]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={grades.includes(g)}
                  onChange={() => toggleItem(setGrades, g)}
                  className="h-4 w-4 accent-[#0F241D]"
                />
                <span>{g}</span>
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
                    onChange={() => toggleItem(setDistricts, d)}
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
                onClick={() => toggleItem(setAvailability, slot)}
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
              min={MIN_FEE}
              step={10000}
              value={expectedFee}
              onChange={(e) => setExpectedFee(Number(e.target.value))}
              className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>
          <div>
            <label htmlFor="tp-cred" className="block text-[14px] font-semibold text-[#0F241D]">
              Thành tích / Minh chứng (tùy chọn)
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
            Giới thiệu phương pháp dạy
          </label>
          <textarea
            id="tp-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]"
          />
        </div>

        <ErrorAlert message={saveError} className="mt-0" />
        <SuccessNotice message={savedNotice} className="mt-0" />

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-7 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
          >
            {saving ? 'Đang lưu…' : 'Lưu hồ sơ gia sư'}
          </button>
          <a
            href="/gia-su/xac-minh"
            onClick={(e) => {
              e.preventDefault();
              navigate('/gia-su/xac-minh');
            }}
            className="tt-press inline-flex min-h-[44px] items-center rounded-lg border border-[#0F241D] px-6 text-[15px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
          >
            Tiếp tục xác minh hồ sơ
          </a>
        </div>
      </form>
    </div>
  );
};

/* ----------------------------------------------------------------------------
 * 2.2.2 HĐ3–HĐ10: trạng thái thẩm định hồ sơ gia sư
 * -------------------------------------------------------------------------- */
const MissingFieldsList: React.FC<{ fields: string[]; onGoProfile: () => void }> = ({ fields, onGoProfile }) => (
  <div className="mt-3 rounded-lg border border-[#9A3412]/50 bg-white/70 p-3">
    <p className="text-[14px] font-semibold text-[#9A3412]">Hồ sơ còn thiếu các mục sau:</p>
    <ul className="mt-1">
      {fields.map((f) => (
        <ChecklistItem key={f} done={false} label={f} />
      ))}
    </ul>
    <a
      href="/gia-su/ho-so"
      onClick={(e) => {
        e.preventDefault();
        onGoProfile();
      }}
      className="tt-press mt-2 inline-flex min-h-[40px] items-center rounded-lg bg-[#0F241D] px-4 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
    >
      Bổ sung tại trang Hồ sơ gia sư
    </a>
  </div>
);

const VerificationStatusPanel: React.FC<{
  tutor: TutorProfile;
  missingFields: string[];
  onGoProfile: () => void;
}> = ({ tutor, missingFields, onGoProfile }) => {
  const submissionLabel = tutor.submissionNo ? ` (lần nộp #${tutor.submissionNo})` : '';
  switch (tutor.ocrStatus) {
    case 'Đã xác minh':
      return (
        <section className="mt-6 rounded-xl border border-[#235699] bg-[#EBF2FB] p-5">
          <p className="flex items-center gap-2 text-[17px] font-bold text-[#235699]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <span>Hồ sơ đã được Quản trị viên xác minh{submissionLabel}</span>
          </p>
          {tutor.verifiedAt && (
            <p className="mt-1 text-[14px] text-[#0F241D]">
              Xác minh lúc <span className="font-mono-tabular">{formatDateTimeVi(tutor.verifiedAt)}</span>. Bạn đã có thể ứng tuyển lớp học.
            </p>
          )}
        </section>
      );
    case 'Chờ thẩm định':
      return (
        <section className="mt-6 rounded-xl border border-[#1B5E4A] bg-[#E8F2EE] p-5">
          <p className="flex items-center gap-2 text-[17px] font-bold text-[#0F241D]">
            <Clock className="h-5 w-5 text-[#1B5E4A]" aria-hidden="true" />
            <span>Đã nộp hồ sơ{submissionLabel} — đang chờ Quản trị viên thẩm định</span>
          </p>
          <p className="mt-1 text-[14px] text-[#0F241D]">
            OCR đã khớp thông tin căn cước. Bạn sẽ nhận thông báo khi hồ sơ được phê duyệt hoặc cần bổ sung; trong lúc chờ không cần nộp lại.
          </p>
        </section>
      );
    case 'Chuyển kiểm duyệt thủ công':
      return (
        <section className="mt-6 rounded-xl border border-[#1B5E4A] bg-[#E8F2EE] p-5">
          <p className="flex items-center gap-2 text-[17px] font-bold text-[#0F241D]">
            <Clock className="h-5 w-5 text-[#1B5E4A]" aria-hidden="true" />
            <span>Đang chờ Quản trị viên kiểm duyệt thủ công{submissionLabel}</span>
          </p>
          {tutor.ocrNote && <p className="mt-1 text-[14px] text-[#0F241D]">{tutor.ocrNote}</p>}
        </section>
      );
    case 'Từ chối':
      return (
        <section role="alert" className="mt-6 rounded-xl border border-[#C22E2E] bg-[#FDECEC] p-5">
          <p className="flex items-center gap-2 text-[17px] font-bold text-[#C22E2E]">
            <XCircle className="h-5 w-5" aria-hidden="true" />
            <span>Hồ sơ bị từ chối{submissionLabel}</span>
          </p>
          <p className="mt-1 text-[14px] text-[#0F241D]">
            Lý do: <strong>{tutor.rejectionReason || tutor.ocrNote || 'Không có ghi chú.'}</strong>
          </p>
          <p className="mt-1 text-[14px] text-[#0F241D]">
            Vui lòng chỉnh sửa hồ sơ / giấy tờ theo lý do trên rồi tải lại ảnh căn cước và nộp lại bên dưới.
          </p>
          {missingFields.length > 0 && <MissingFieldsList fields={missingFields} onGoProfile={onGoProfile} />}
        </section>
      );
    case 'Cần bổ sung':
      return (
        <section role="alert" className="mt-6 rounded-xl border border-[#9A3412] bg-[#FDF0EA] p-5">
          <p className="flex items-center gap-2 text-[17px] font-bold text-[#9A3412]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            <span>Hồ sơ cần bổ sung{submissionLabel}</span>
          </p>
          {tutor.ocrNote && <p className="mt-1 text-[14px] text-[#0F241D]">{tutor.ocrNote}</p>}
          {missingFields.length > 0 && <MissingFieldsList fields={missingFields} onGoProfile={onGoProfile} />}
        </section>
      );
    default:
      return (
        <section className="mt-6 rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)]">
          <p className="text-[17px] font-bold text-[#0F241D]">Chưa nộp hồ sơ xác minh</p>
          <p className="mt-1 text-[14px] text-[#51605A]">
            Hệ thống kiểm tra hồ sơ đủ thông tin, đối chiếu căn cước bằng OCR rồi chuyển Quản trị viên thẩm định.
          </p>
          {missingFields.length > 0 && <MissingFieldsList fields={missingFields} onGoProfile={onGoProfile} />}
        </section>
      );
  }
};

const VerificationHistoryTimeline: React.FC<{ events: NonNullable<TutorProfile['verificationHistory']> }> = ({
  events,
}) => {
  // Bản sao trước khi sắp xếp (không đột biến state); mới nhất lên đầu
  const sorted = [...events].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <section className="mt-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
      <h2 className="text-[20px] font-bold text-[#0F241D]">Lịch sử xác minh hồ sơ</h2>
      {sorted.length === 0 ? (
        <p className="mt-2 text-[15px] text-[#51605A]">Chưa có lần nộp hồ sơ nào.</p>
      ) : (
        <ol className="mt-4 space-y-3 border-l-2 border-[#D8DFDC] pl-5">
          {sorted.map((ev, i) => (
            <li key={`${ev.at}-${i}`} className="relative">
              <span
                className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-[#1B5E4A]"
                aria-hidden="true"
              />
              <p className="text-[14px] text-[#51605A]">
                <span className="font-mono-tabular">{formatDateTimeVi(ev.at)}</span> · Lần nộp #{ev.submissionNo} · {ev.actor}
              </p>
              <p className="text-[15px] font-semibold text-[#0F241D]">
                {ev.step}: {ev.result}
              </p>
              {ev.note && <p className="text-[14px] text-[#51605A]">{ev.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};

/* ============================================================================
 * PG-14 · XÁC MINH CĂN CƯỚC (OCR)
 * ========================================================================== */
export const TutorOcrVerificationPage: React.FC = () => {
  const { state, submitOcrVerification, submitManualOcrReview, navigate } = useTikTeach();
  const tutor = state.tutors.find((t) => t.id === state.currentTutorId) || state.tutors[0];
  const [submitMissingFields, setSubmitMissingFields] = useState<string[]>([]);
  // Không cho nộp lại khi đang chờ thẩm định hoặc đã xác minh (server trả 409)
  const submissionLocked = tutor.ocrStatus === 'Đã xác minh' || tutor.ocrStatus === 'Chờ thẩm định';
  const missingFields = submitMissingFields.length
    ? submitMissingFields
    : tutor.ocrStatus === 'Cần bổ sung' || tutor.ocrStatus === 'Từ chối' || tutor.ocrStatus === 'Chờ xử lý'
      ? tutor.profileMissingFields || []
      : [];
  const goProfile = () => navigate('/gia-su/ho-so');

  const [frontName, setFrontName] = useState('');
  const [backName, setBackName] = useState('');
  const [frontImage, setFrontImage] = useState(tutor.frontImageUrl || '');
  const [backImage, setBackImage] = useState(tutor.backImageUrl || '');
  const [declaredDob, setDeclaredDob] = useState(
    tutor.ocrFields.find((f) => f.field === 'Ngày sinh')?.declared || ''
  );
  const [declaredCccd, setDeclaredCccd] = useState('');
  const [blurWarning, setBlurWarning] = useState('');
  const [ocrError, setOcrError] = useState('');
  const [ocrSuccess, setOcrSuccess] = useState('');
  const [canManualFallback, setCanManualFallback] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [manualSubmitting, setManualSubmitting] = useState(false);

  const handleFileChange = (side: 'front' | 'back', file?: File) => {
    if (!file) return;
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
    if (processing || submissionLocked) return;
    setOcrError('');
    setOcrSuccess('');
    setCanManualFallback(false);
    setSubmitMissingFields([]);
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
      if (res.missingFields?.length) {
        setSubmitMissingFields(res.missingFields);
        setOcrError('Hồ sơ chưa đủ thông tin nên chưa thể đối chiếu căn cước. Vui lòng bổ sung các mục được liệt kê ở trên.');
        return;
      }
      setOcrError(res.error || 'Không thể đối chiếu ảnh căn cước.');
      setCanManualFallback(Boolean(res.canSubmitManualReview));
      return;
    }
    if (res.ocrStatus === 'Chờ thẩm định') {
      setOcrSuccess('OCR trích xuất khớp thông tin. Hồ sơ đã được nộp và đang chờ Quản trị viên thẩm định.');
    } else if (res.ocrStatus === 'Cần bổ sung') {
      setOcrError('Ảnh hoặc thông tin căn cước chưa khớp với hồ sơ. Xem hướng dẫn bổ sung ở trên, chụp lại hoặc gửi kiểm duyệt thủ công.');
      setCanManualFallback(true);
    } else {
      setOcrSuccess(`Đã ghi nhận kết quả OCR. Trạng thái hiện tại: ${res.ocrStatus || 'đang cập nhật'}.`);
    }
  };

  const handleManualFallback = async () => {
    if (manualSubmitting || submissionLocked) return;
    setManualSubmitting(true);
    setOcrError('');
    setOcrSuccess('');
    setSubmitMissingFields([]);
    const res = await submitManualOcrReview({
      frontImage: frontImage || undefined,
      backImage: backImage || undefined,
      declaredDob: declaredDob.trim() || undefined,
      declaredCccd: declaredCccd.trim() || undefined,
    });
    setManualSubmitting(false);
    if (!res.ok) {
      if (res.missingFields?.length) setSubmitMissingFields(res.missingFields);
      setOcrError(res.error || 'Không thể gửi yêu cầu kiểm duyệt thủ công.');
      return;
    }
    setCanManualFallback(false);
    setOcrSuccess('Đã chuyển ảnh căn cước sang hàng đợi kiểm duyệt thủ công của quản trị viên.');
  };

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <h1 className="text-[32px] font-bold text-[#0F241D]">Xác minh căn cước (OCR)</h1>
          <p className="mt-1 text-[16px] text-[#51605A]">
            Tải ảnh hai mặt căn cước công dân để trích xuất và đối chiếu tự động. Số căn cước luôn được che một phần để bảo mật.
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="rounded-md border border-[#0F241D]/30 bg-[#E8F2EE] px-3.5 py-1.5 text-[14px] font-bold text-[#0F241D]">
            Trạng thái: {tutor.ocrStatus}
          </span>
          {tutor.submissionNo ? (
            <span className="font-mono-tabular text-[13px] text-[#51605A]">Số lần đã nộp: {tutor.submissionNo}</span>
          ) : null}
        </div>
      </div>

      <VerificationStatusPanel tutor={tutor} missingFields={missingFields} onGoProfile={goProfile} />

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
              Mất chữ trên thẻ sẽ khiến OCR không khớp và chuyển sang kiểm duyệt thủ công bởi quản trị viên.
            </p>
          </div>
          <p className="tt-caption mt-2.5 text-[#51605A]">
            Định dạng hỗ trợ: JPG, PNG · Tối đa {state.config.maxUploadMb} MB/ảnh.
          </p>
        </div>
      </section>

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
            {canManualFallback && (
              <div className="mt-3">
                <button
                  type="button"
                  disabled={manualSubmitting || submissionLocked}
                  onClick={handleManualFallback}
                  className="tt-press min-h-[40px] rounded-lg border border-[#9A3412] bg-white px-4 text-[13px] font-semibold text-[#9A3412] hover:bg-[#FDF0EA] disabled:opacity-60"
                >
                  {manualSubmitting ? 'Đang gửi kiểm duyệt...' : 'Gửi ảnh sang kiểm duyệt thủ công'}
                </button>
              </div>
            )}
          </div>
        )}
        {ocrSuccess && (
          <div role="status" aria-live="polite" className="mt-3 rounded-lg border border-[#1B5E4A] bg-[#E8F2EE] p-4 text-[14px] font-semibold text-[#0F241D]">
            {ocrSuccess}
          </div>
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

        {submissionLocked && (
          <p className="mt-4 rounded-lg border border-[#235699]/40 bg-[#EBF2FB] p-3 text-[14px] text-[#235699]">
            Hồ sơ đang ở trạng thái “{tutor.ocrStatus}” nên không cần nộp lại ảnh căn cước.
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={processing || submissionLocked}
            onClick={handleVerifyOcr}
            className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
          >
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            <span>
              {processing
                ? 'Đang trích xuất OCR…'
                : tutor.ocrStatus === 'Từ chối' || tutor.ocrStatus === 'Cần bổ sung'
                  ? 'Nộp lại: quét OCR & đối chiếu'
                  : 'Gửi quét OCR & đối chiếu'}
            </span>
          </button>
          <button
            type="button"
            disabled={manualSubmitting || submissionLocked}
            onClick={handleManualFallback}
            className="tt-press min-h-[44px] rounded-lg border border-[#0F241D] px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED] disabled:opacity-60"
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

        {tutor.ocrNote && (
          <p className="mt-3 rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3 text-[14px] text-[#9A3412]">
            {tutor.ocrNote}
          </p>
        )}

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
                      <span className="font-semibold text-[#C22E2E]">Không khớp — cần kiểm duyệt thủ công</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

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

      <VerificationHistoryTimeline events={tutor.verificationHistory || []} />
    </div>
  );
};

/* ============================================================================
 * PG-15 · CHI TIẾT BÀI ĐĂNG VÀ ỨNG TUYỂN
 * ========================================================================== */
export const TutorClassApplyPage: React.FC<{ classId: string }> = ({ classId }) => {
  const { state, applyToClass, navigate } = useTikTeach();
  const cls = state.classes.find((c) => c.id === classId) || state.classes[0];
  const tutor = state.tutors.find((t) => t.id === state.currentTutorId) || state.tutors[0];

  const [intro, setIntro] = useState(
    'Em đã xem kỹ yêu cầu lớp và có giáo án phù hợp. Rất mong được đồng hành cùng học sinh.'
  );
  const [slots, setSlots] = useState<string[]>(['Tối T2', 'Tối T5']);
  const [proposedFee, setProposedFee] = useState(cls.feePerSession);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [nowMs] = useState(() => Date.now());

  // Gia sư chỉ nhận hồ sơ của chính mình; tổng số hồ sơ lấy từ applicantCount do server tính
  const classApplications = state.applications.filter((a) => a.classId === cls.id);
  const myApplication = classApplications.find((a) => a.tutorId === tutor.id);
  const alreadyApplied = Boolean(myApplication);
  const maxApplicants = cls.maxApplicants || state.config.maxApplicants || 5;
  const windowNotOpen = Boolean(cls.applicationOpenAt && Date.parse(cls.applicationOpenAt) > nowMs);
  const windowClosed = Date.parse(cls.applicationDeadline) < nowMs;
  const applicantCount = cls.applicantCount ?? classApplications.length;
  const isFull = applicantCount >= maxApplicants;
  const isClosed =
    !['Đang tuyển', 'Đã ứng tuyển'].includes(cls.status) || windowClosed || windowNotOpen || (isFull && !alreadyApplied);
  const profileMissing = tutor.profileMissingFields;
  const profileComplete = profileMissing
    ? profileMissing.length === 0
    : Boolean(tutor.university && tutor.subjects.length && tutor.bio);
  const ocrOk = tutor.ocrStatus === 'Đã xác minh';
  const accountOk = tutor.restriction !== 'Tạm hạn chế' && tutor.restriction !== 'Chặn';
  const eligible = profileComplete && ocrOk && accountOk;
  const introLength = intro.trim().length;

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !eligible) return;
    setError('');
    if (introLength < MIN_INTRO_LENGTH) {
      setError(`Thư giới thiệu cần tối thiểu ${MIN_INTRO_LENGTH} ký tự (hiện có ${introLength}).`);
      return;
    }
    if (!Number.isFinite(proposedFee) || proposedFee < MIN_FEE) {
      setError('Học phí đề xuất tối thiểu 50.000 đ/buổi.');
      return;
    }
    setSubmitting(true);
    const res = await applyToClass(cls.id, intro.trim(), slots, proposedFee);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Không thể gửi ứng tuyển.');
      return;
    }
    navigate('/gia-su/lop-cua-toi');
  };

  return (
    <div className="mx-auto max-w-[980px] px-4 py-8 sm:px-6">
      <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">
              {cls.code} · {cls.mode}
            </span>
            <h1 className="mt-1 text-[32px] font-bold text-[#0F241D]">
              {cls.subject} — {cls.grade} ({cls.district})
            </h1>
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
              <span className="block font-mono-tabular text-[13px] text-[#51605A]">
                {formatDateTimeVi(cls.applicationDeadline)}
              </span>
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-[14px] text-[#51605A]">
          Đã nhận:{' '}
          <span className="font-mono-tabular font-semibold text-[#0F241D]">
            {applicantCount}/{maxApplicants} hồ sơ
          </span>
          {' '}(lớp ngừng nhận khi đủ số lượng)
          {windowNotOpen && cls.applicationOpenAt && (
            <> · Mở nhận hồ sơ từ <span className="font-mono-tabular">{formatDateTimeVi(cls.applicationOpenAt)}</span></>
          )}
        </p>

        <div className="mt-4 space-y-2 text-[15px]">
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
            <span>2. Hồ sơ được Quản trị viên xác minh</span>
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
                {tutor.ocrStatus === 'Chờ thẩm định' || tutor.ocrStatus === 'Chuyển kiểm duyệt thủ công'
                  ? `${tutor.ocrStatus} — chờ Quản trị viên`
                  : `${tutor.ocrStatus} — Hoàn tất xác minh`}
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
        {alreadyApplied && myApplication ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[#235699]">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                <span className="text-[16px] font-bold">
                  Bạn đã ứng tuyển lớp này (mỗi gia sư tối đa 1 hồ sơ cho mỗi lớp).
                </span>
              </div>
              <p className="mt-1 text-[14px] text-[#51605A]">
                Trạng thái: <strong className="text-[#0F241D]">{myApplication.status || 'Đã nộp'}</strong>
                {myApplication.rankNo !== undefined && <> · Xếp hạng #{myApplication.rankNo}</>} · Điểm phù hợp{' '}
                {myApplication.matchScore}/100
                {myApplication.proposedFee !== undefined && <> · Học phí đề xuất {formatVnd(myApplication.proposedFee)}/buổi</>}
              </p>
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
        ) : isClosed ? (
          <p className="text-[16px] font-semibold text-[#51605A]">
            {windowNotOpen
              ? 'Lớp chưa mở nhận hồ sơ ứng tuyển.'
              : windowClosed
                ? 'Lớp này đã hết thời gian nhận hồ sơ ứng tuyển.'
                : isFull
                  ? `Lớp đã đủ ${maxApplicants} ứng viên.`
                  : 'Lớp này đã có gia sư hoặc đã ngừng tuyển ứng viên mới.'}
          </p>
        ) : (
          <form onSubmit={handleApply} className="space-y-4">
            <h2 className="text-[20px] font-bold text-[#0F241D]">Gửi hồ sơ ứng tuyển</h2>
            <div>
              <label htmlFor="app-intro" className="block text-[14px] font-semibold text-[#0F241D]">
                Thư giới thiệu bản thân và phương pháp dạy (tối thiểu {MIN_INTRO_LENGTH} ký tự)
              </label>
              <textarea
                id="app-intro"
                rows={3}
                maxLength={2000}
                value={intro}
                onChange={(e) => setIntro(e.target.value)}
                aria-describedby="app-intro-count"
                className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]"
              />
              <p
                id="app-intro-count"
                className={`mt-1 font-mono-tabular text-[13px] ${
                  introLength < MIN_INTRO_LENGTH ? 'text-[#9A3412]' : 'text-[#51605A]'
                }`}
              >
                {introLength}/{MIN_INTRO_LENGTH} ký tự tối thiểu
              </p>
            </div>

            <div className="max-w-xs">
              <label htmlFor="app-fee" className="block text-[14px] font-semibold text-[#0F241D]">
                Học phí đề xuất (đ/buổi)
              </label>
              <input
                id="app-fee"
                type="number"
                min={MIN_FEE}
                step={10000}
                value={proposedFee}
                onChange={(e) => setProposedFee(Number(e.target.value))}
                className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
              <p className="mt-1 text-[13px] text-[#51605A]">
                Phụ huynh đề xuất {formatVnd(cls.feePerSession)}/buổi. Học phí của bạn ảnh hưởng điểm phù hợp và phí nhận lớp.
              </p>
            </div>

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

            <ErrorAlert message={error} className="mt-0" />

            <button
              type="submit"
              disabled={!eligible || submitting || introLength < MIN_INTRO_LENGTH}
              className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-7 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-50"
            >
              {submitting ? 'Đang gửi…' : 'Gửi ứng tuyển'}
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
const ACTIVE_OFFER_STATUSES: ClassOffer['status'][] = ['Chờ gia sư phản hồi', 'Chờ thanh toán'];
const ENDED_CLASS_STATUSES: ClassPosting['status'][] = ['Đã kết thúc', 'Đã hủy', 'Kết thúc sau dạy thử'];
const CLOSED_APPLICATION_STATUSES = ['Không được chọn', 'Từ chối lời mời', 'Hết hạn phản hồi'];

export const TutorMyClassesPage: React.FC = () => {
  const { state, queryParams, navigate } = useTikTeach();
  const activeTab = queryParams.get('tab') || 'tat-ca';
  const tutorId = state.currentTutorId;
  const isClassesLoading = usePerceivedLoading([activeTab], 160);

  const myApplications = new Map(
    state.applications.filter((a) => a.tutorId === tutorId).map((a) => [a.classId, a] as const)
  );
  // Server luôn chèn lời mời mới nhất lên đầu mảng → giữ bản đầu tiên cho mỗi lớp
  const myOffers = new Map<string, ClassOffer>();
  for (const offer of state.offers || []) {
    if (offer.tutorId === tutorId && !myOffers.has(offer.classId)) myOffers.set(offer.classId, offer);
  }

  const myClasses = state.classes.filter(
    (c) => c.assignedTutorId === tutorId || myApplications.has(c.id) || myOffers.has(c.id)
  );

  const filtered = myClasses.filter((c) => {
    const isMine = c.assignedTutorId === tutorId;
    const offer = myOffers.get(c.id);
    const app = myApplications.get(c.id);
    const offerActive = Boolean(offer && ACTIVE_OFFER_STATUSES.includes(offer.status));
    if (activeTab === 'da-ung-tuyen') return !isMine && !offerActive && (!app?.status || app.status === 'Đã nộp');
    if (activeTab === 'cho-thanh-toan') return offerActive;
    if (activeTab === 'cho-day-thu') return isMine && (c.status === 'Đã mở thông tin' || c.status === 'Chờ dạy thử');
    if (activeTab === 'dang-day') return isMine && c.status === 'Dạy chính thức';
    if (activeTab === 'cho-xu-ly') return isMine && c.status === 'Chờ xử lý';
    if (activeTab === 'ket-thuc')
      return (
        ENDED_CLASS_STATUSES.includes(c.status) ||
        (!isMine && !offerActive && Boolean(app?.status && CLOSED_APPLICATION_STATUSES.includes(app.status)))
      );
    return true;
  });

  const tabs = [
    { id: 'tat-ca', label: 'Tất cả' },
    { id: 'da-ung-tuyen', label: 'Đã ứng tuyển' },
    { id: 'cho-thanh-toan', label: 'Được chọn / Chờ thanh toán' },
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
          <p className="mt-1 text-[16px] text-[#51605A]">
            Mỗi thẻ lớp hiển thị trạng thái hồ sơ ứng tuyển, yêu cầu nhận lớp, mốc thời hạn gần nhất và việc cần làm tiếp theo.
          </p>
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
          emptyTitle="Bạn chưa có lớp nào trong mục này."
          emptyActionLabel="Tìm lớp"
          onEmptyAction={() => navigate('/lop-hoc')}
        >
          <div className="space-y-4">
            {filtered.map((cls) => {
              const isMine = cls.assignedTutorId === tutorId;
              const app = myApplications.get(cls.id);
              const offer = myOffers.get(cls.id);
              const offerActive = Boolean(offer && ACTIVE_OFFER_STATUSES.includes(offer.status));

              let ctaLabel = 'Xem chi tiết lớp';
              let ctaTo = `/lop-hoc/${cls.id}`;

              if (offer && offer.status === 'Chờ gia sư phản hồi') {
                ctaLabel = 'Phản hồi yêu cầu nhận lớp';
                ctaTo = `/gia-su/lop/${cls.id}/thanh-toan`;
              } else if (offer && offer.status === 'Chờ thanh toán') {
                ctaLabel = 'Thanh toán phí nhận lớp';
                ctaTo = `/gia-su/lop/${cls.id}/thanh-toan`;
              } else if (isMine && cls.status === 'Đã mở thông tin') {
                ctaLabel = 'Sắp xếp lịch dạy thử';
                ctaTo = `/gia-su/lop/${cls.id}/day-thu`;
              } else if (isMine && cls.status === 'Chờ dạy thử') {
                ctaLabel = 'Xem lịch dạy thử';
                ctaTo = `/gia-su/lop/${cls.id}/day-thu`;
              } else if (isMine && cls.status === 'Dạy chính thức') {
                ctaLabel = 'Lịch học & nhật ký';
                ctaTo = `/gia-su/lop/${cls.id}/day-thu`;
              } else if (isMine && (cls.status === 'Đã kết thúc' || cls.status === 'Kết thúc sau dạy thử')) {
                ctaLabel = 'Đánh giá';
                ctaTo = '/danh-gia';
              } else if (isMine && (cls.status === 'Chờ xử lý' || cls.status === 'Đã hủy')) {
                ctaLabel = 'Xem lý do / Khiếu nại';
                ctaTo = '/khieu-nai';
              }

              const offerDeadline =
                offer?.status === 'Chờ gia sư phản hồi'
                  ? offer.respondDeadline
                  : offer?.status === 'Chờ thanh toán'
                    ? offer.paymentDeadline || cls.paymentDeadline
                    : undefined;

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

                    {offerDeadline && (
                      <DeadlineText
                        deadlineIso={offerDeadline}
                        prefix={offer?.status === 'Chờ gia sư phản hồi' ? 'Hạn phản hồi' : 'Hạn thanh toán'}
                      />
                    )}
                  </div>

                  {(app || offer) && (
                    <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-4 py-2.5 text-[14px]">
                      {app && (
                        <>
                          <div className="flex gap-1.5">
                            <dt className="text-[#51605A]">Hồ sơ:</dt>
                            <dd className="font-semibold text-[#0F241D]">{app.status || 'Đã nộp'}</dd>
                          </div>
                          {app.rankNo !== undefined && (
                            <div className="flex gap-1.5">
                              <dt className="text-[#51605A]">Xếp hạng:</dt>
                              <dd className="font-mono-tabular font-semibold text-[#0F241D]">#{app.rankNo}</dd>
                            </div>
                          )}
                          <div className="flex gap-1.5">
                            <dt className="text-[#51605A]">Điểm phù hợp:</dt>
                            <dd className="font-mono-tabular font-semibold text-[#0F241D]">{app.matchScore}/100</dd>
                          </div>
                          {app.proposedFee !== undefined && (
                            <div className="flex gap-1.5">
                              <dt className="text-[#51605A]">Học phí đề xuất:</dt>
                              <dd className="font-mono-tabular font-semibold text-[#0F241D]">
                                {formatVnd(app.proposedFee)}/buổi
                              </dd>
                            </div>
                          )}
                        </>
                      )}
                      {offer && (
                        <div className="flex gap-1.5">
                          <dt className="text-[#51605A]">Yêu cầu nhận lớp:</dt>
                          <dd className={`font-semibold ${offerActive ? 'text-[#C84B28]' : 'text-[#0F241D]'}`}>
                            {offer.status} · Phí {formatVnd(offer.feeAmount)}
                          </dd>
                        </div>
                      )}
                    </dl>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#D8DFDC] pt-4">
                    <div className="flex flex-wrap gap-4 text-[14px]">
                      {isMine && ['Đã mở thông tin', 'Chờ dạy thử', 'Dạy chính thức'].includes(cls.status) && (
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
                          {cls.status !== 'Dạy chính thức' && (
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
                          )}
                          {cls.status === 'Dạy chính thức' && (
                            <a
                              href="/danh-gia"
                              onClick={(e) => {
                                e.preventDefault();
                                navigate('/danh-gia');
                              }}
                              className="font-semibold text-[#1B5E4A] hover:underline"
                            >
                              Đánh giá
                            </a>
                          )}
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

/* ----------------------------------------------------------------------------
 * 2.2.3 HĐ8: gia sư xác nhận / từ chối yêu cầu nhận lớp
 * -------------------------------------------------------------------------- */
const FeeBreakdown: React.FC<{ feeRate?: number; monthlyFeeBase?: number; feeAmount: number }> = ({
  feeRate,
  monthlyFeeBase,
  feeAmount,
}) => (
  <dl className="mt-4 grid gap-3 rounded-lg border border-[#F0C4B4] bg-[#FDF0EA] px-4 py-3 text-[15px] sm:grid-cols-3">
    {monthlyFeeBase !== undefined && (
      <div>
        <dt className="text-[13px] text-[#51605A]">Học phí tháng đầu (ước tính)</dt>
        <dd className="font-mono-tabular font-bold text-[#0F241D]">{formatVnd(monthlyFeeBase)}</dd>
      </div>
    )}
    {feeRate !== undefined && (
      <div>
        <dt className="text-[13px] text-[#51605A]">Tỷ lệ phí nhận lớp</dt>
        <dd className="font-mono-tabular font-bold text-[#0F241D]">{Math.round(feeRate * 1000) / 10}%</dd>
      </div>
    )}
    <div>
      <dt className="text-[13px] text-[#51605A]">Phí nhận lớp</dt>
      <dd className="font-mono-tabular text-[22px] font-extrabold text-[#C84B28]">{formatVnd(feeAmount)}</dd>
    </div>
  </dl>
);

const OfferResponsePanel: React.FC<{ offer: ClassOffer; cls: ClassPosting }> = ({ offer, cls }) => {
  const { respondClassOffer } = useTikTeach();
  const [pending, setPending] = useState<'accept' | 'decline' | null>(null);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [error, setError] = useState('');
  const expired = getCountdownInfo(offer.respondDeadline).isExpired;

  const respond = async (decision: 'accept' | 'decline', reason?: string) => {
    if (pending) return;
    setError('');
    setPending(decision);
    const res = await respondClassOffer(offer.id, decision, reason);
    setPending(null);
    if (!res.ok) setError(res.error || 'Không thể gửi phản hồi yêu cầu nhận lớp.');
  };

  return (
    <section className="mt-6 rounded-xl border border-[#0F241D] bg-white p-6 shadow-[var(--shadow-surface)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-[13px] font-semibold uppercase tracking-wide text-[#1B5E4A]">
            Yêu cầu nhận lớp · vòng {offer.roundNo}
          </span>
          <h2 className="mt-0.5 text-[22px] font-bold text-[#0F241D]">Phụ huynh đã chọn bạn cho lớp này</h2>
          <p className="mt-1 text-[14px] text-[#51605A]">
            Gửi lúc <span className="font-mono-tabular">{formatDateTimeVi(offer.sentAt)}</span>. Xác nhận nhận lớp rồi thanh toán phí trong{' '}
            thời hạn để mở thông tin liên hệ phụ huynh.
          </p>
        </div>
        <DeadlineText deadlineIso={offer.respondDeadline} prefix="Hạn phản hồi" />
      </div>

      <p className="mt-3 text-[15px] text-[#0F241D]">
        {cls.subject} — {cls.grade} ({cls.district}) · {cls.sessionsPerWeek} buổi/tuần · {cls.scheduleText}
      </p>
      <FeeBreakdown feeRate={offer.feeRate} monthlyFeeBase={offer.monthlyFeeBase} feeAmount={offer.feeAmount} />
      <p className="mt-2 text-[13px] text-[#51605A]">
        Phí nhận lớp bằng 30–35% học phí tháng đầu, chỉ thanh toán sau khi bạn xác nhận nhận lớp.
      </p>

      <ErrorAlert message={error} />

      {expired ? (
        <p className="mt-4 text-[15px] font-semibold text-[#C22E2E]">Yêu cầu nhận lớp đã hết hạn phản hồi.</p>
      ) : (
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => respond('accept')}
            className="tt-press inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#0F241D] px-7 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{pending === 'accept' ? 'Đang xác nhận…' : 'Xác nhận nhận lớp'}</span>
          </button>
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => setDeclineOpen(true)}
            className="tt-press inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-[#C22E2E] px-5 text-[14px] font-semibold text-[#C22E2E] hover:bg-[#FDECEC] disabled:opacity-60"
          >
            <XCircle className="h-4 w-4" aria-hidden="true" />
            <span>{pending === 'decline' ? 'Đang gửi…' : 'Từ chối nhận lớp'}</span>
          </button>
        </div>
      )}

      <ConfirmModal
        open={declineOpen}
        title="Từ chối nhận lớp"
        consequence="Phụ huynh sẽ được thông báo và chọn ứng viên khác. Bạn không thể nhận lại lời mời này."
        confirmLabel="Từ chối nhận lớp"
        requireReason
        reasonLabel="Lý do từ chối"
        onCancel={() => setDeclineOpen(false)}
        onConfirm={(reason) => {
          setDeclineOpen(false);
          void respond('decline', reason);
        }}
      />
    </section>
  );
};

/* ============================================================================
 * PG-17 · XÁC NHẬN NHẬN LỚP VÀ THANH TOÁN PHÍ
 * ========================================================================== */
export const TutorPaymentPage: React.FC<{ classId: string }> = ({ classId }) => {
  const { state, createPaymentIntent, confirmPaymentIntent, navigate } = useTikTeach();
  const tutorId = state.currentTutorId;
  const cls =
    state.classes.find((c) => c.id === classId) ||
    state.classes.find((c) => c.status === 'Được chọn') ||
    state.classes[0];
  // Lời mời mới nhất (server chèn lên đầu mảng) gửi tới gia sư hiện tại
  const offer = (state.offers || []).find((o) => o.classId === cls.id && o.tutorId === tutorId);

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
  const paymentDeadline = offer?.paymentDeadline || cls.paymentDeadline;
  const countdown = getCountdownInfo(paymentDeadline);
  const isPaid = Boolean(cls.unlockedAt) && cls.assignedTutorId === tutorId;
  const tx = state.transactions.find((t) => t.classId === cls.id && t.tutorId === tutorId);
  const feeRate = activeIntent?.feeRate ?? offer?.feeRate;
  const monthlyFeeBase = activeIntent?.monthlyFeeBase ?? offer?.monthlyFeeBase;

  // POL08 & POL32: Only resolve phone when unlockedAt is valid
  const unlockedPhone = isPaid ? cls.protectedParentPhoneRef : undefined;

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
    if (creatingIntent || isPaid) return;
    setPayError('');
    if (offer?.status !== 'Chờ thanh toán') {
      setPayError('Vui lòng xác nhận nhận lớp trước khi thanh toán.');
      return;
    }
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
    if (!activeIntent || confirming || isPaid) return;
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

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="mx-auto max-w-[820px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">{cls.code}</span>
          <h1 className="mt-1 text-[32px] font-bold text-[#0F241D]">Nhận lớp và thanh toán phí</h1>
        </div>
        <StatusBadge status={cls.status} />
      </div>

      {!isPaid && !offer ? (
        <div className="mt-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Chưa có yêu cầu nhận lớp gửi tới bạn</h2>
          <p className="mt-2 text-[15px] text-[#51605A]">
            Bước thanh toán chỉ mở khi phụ huynh chọn bạn và bạn xác nhận nhận lớp.
          </p>
          <a
            href="/gia-su/lop-cua-toi"
            onClick={(e) => {
              e.preventDefault();
              navigate('/gia-su/lop-cua-toi');
            }}
            className="tt-press mt-4 inline-flex min-h-[44px] items-center rounded-lg border border-[#0F241D] px-6 text-[15px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
          >
            Về Lớp của tôi
          </a>
        </div>
      ) : !isPaid && offer && offer.status === 'Chờ gia sư phản hồi' ? (
        <OfferResponsePanel key={offer.id} offer={offer} cls={cls} />
      ) : !isPaid && offer && offer.status !== 'Chờ thanh toán' ? (
        <div role="alert" className="mt-6 rounded-xl border border-[#C22E2E] bg-[#FDECEC] p-6">
          <h2 className="text-[20px] font-bold text-[#C22E2E]">Yêu cầu nhận lớp: {offer.status}</h2>
          {offer.declineReason && (
            <p className="mt-2 text-[15px] text-[#0F241D]">Lý do bạn đã nêu: {offer.declineReason}</p>
          )}
          {offer.respondedAt && (
            <p className="mt-1 text-[14px] text-[#51605A]">
              Cập nhật lúc <span className="font-mono-tabular">{formatDateTimeVi(offer.respondedAt)}</span>
            </p>
          )}
          <a
            href="/lop-hoc"
            onClick={(e) => {
              e.preventDefault();
              navigate('/lop-hoc');
            }}
            className="tt-press mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
          >
            Tìm lớp khác phù hợp
          </a>
        </div>
      ) : countdown.isExpired && !isPaid ? (
        <div role="alert" className="mt-6 rounded-xl border border-[#C22E2E] bg-[#FDECEC] p-6">
          <h2 className="text-[20px] font-bold text-[#C22E2E]">Yêu cầu giữ lớp đã hết hạn</h2>
          <p className="mt-2 text-[16px] text-[#0F241D]">
            Đã quá thời hạn {state.config.paymentDeadlineHours} giờ kể từ lúc nhận thông báo được chọn. Lớp có thể được chuyển sang gia sư ưu tiên kế tiếp.
          </p>
          <a
            href="/lop-hoc"
            onClick={(e) => {
              e.preventDefault();
              navigate('/lop-hoc');
            }}
            className="tt-press mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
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
                  Thanh toán thành công — Đã mở thông tin phụ huynh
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
                  className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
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
                  className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#0F241D] px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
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
                className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#1B5E4A] px-6 text-[15px] font-semibold text-white hover:bg-[#0F241D]"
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
              <DeadlineText deadlineIso={paymentDeadline} prefix="Thời hạn thanh toán" />
            </div>

            <p className="mt-4 flex items-center gap-2 text-[14px] font-semibold text-[#235699]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                Bạn đã xác nhận nhận lớp
                {offer?.respondedAt ? ` lúc ${formatDateTimeVi(offer.respondedAt)}` : ''}. Hoàn tất thanh toán để mở thông tin phụ huynh.
              </span>
            </p>
            <FeeBreakdown
              feeRate={feeRate}
              monthlyFeeBase={monthlyFeeBase}
              feeAmount={activeIntent?.amount ?? fee}
            />
          </div>

          {!activeIntent ? (
            <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
              <fieldset>
                <legend className="text-[16px] font-bold text-[#0F241D]">Chọn phương thức thanh toán</legend>
                <div className="mt-3 space-y-2.5">
                  {(['Chuyển khoản VietQR', 'Ví điện tử', 'Thẻ nội địa'] as const).map((m) => (
                    <label
                      key={m}
                      className={`tt-press flex min-h-[48px] cursor-pointer items-center gap-3 rounded-lg border px-4 ${
                        method === m ? 'border-[#0F241D] bg-[#E8F2EE]/40' : 'border-[#D8DFDC] hover:bg-[#ECEFED]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="pay-method"
                        checked={method === m}
                        onChange={() => setMethod(m)}
                        className="h-4 w-4 accent-[#0F241D]"
                      />
                      <span className="text-[15px] font-semibold text-[#0F241D]">{m}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {payError && (
                <div role="alert" className="mt-4 rounded-lg border border-[#C22E2E] bg-[#FDECEC] p-4 text-[14px] text-[#C22E2E]">
                  {payError}
                </div>
              )}

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={creatingIntent}
                  onClick={handleCreateIntent}
                  className="tt-press inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#0F241D] px-7 text-[16px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
                >
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  <span>{creatingIntent ? 'Đang tạo mã thanh toán…' : `Tạo mã thanh toán ${formatVnd(fee)}`}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#0F241D] bg-white p-6 shadow-[var(--shadow-surface)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-4">
                <div>
                  <span className="text-[13px] font-semibold uppercase tracking-wide text-[#1B5E4A]">
                    {activeIntent.method}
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

              {activeIntent.method === 'Chuyển khoản VietQR' && (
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
                    <img
                      src={activeIntent.qrDataUrl}
                      alt={`QR ví điện tử ${activeIntent.transferCode}`}
                      className="h-28 w-28 rounded border border-[#D8DFDC] bg-white p-1"
                    />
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
                      Mã OTP xác thực phiên thử nghiệm:{' '}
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

              {payError && (
                <div role="alert" className="mt-4 rounded-lg border border-[#C22E2E] bg-[#FDECEC] p-4 text-[14px] text-[#C22E2E]">
                  {payError}
                </div>
              )}

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={confirming || intentRemainingSec === 0}
                  onClick={handleConfirmPayment}
                  className="tt-press inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#0F241D] px-7 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {confirming ? 'Đang xác nhận giao dịch…' : 'Xác nhận đã thanh toán & mở số điện thoại'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => {
                    setActiveIntent(null);
                    setPayError('');
                  }}
                  className="tt-press inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-[#D8DFDC] px-5 text-[14px] font-semibold text-[#51605A] hover:bg-[#ECEFED]"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Đổi phương thức</span>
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
 * PG-18 · LỊCH DẠY THỬ, LỊCH CHÍNH THỨC VÀ NHẬT KÝ (GIA SƯ)
 * ========================================================================== */
const confirmationTone = (status?: string) =>
  isConfirmedSide(status) ? 'text-[#235699]' : status === 'Từ chối' ? 'text-[#C22E2E]' : 'text-[#9A3412]';

const parentConfirmationTone = (status?: TrialLog['parentConfirmation']) =>
  status === 'Đã xác nhận' ? 'text-[#235699]' : status === 'Có phản hồi' ? 'text-[#C22E2E]' : 'text-[#9A3412]';

const SessionLogList: React.FC<{ logs: TrialLog[]; emptyText: string }> = ({ logs, emptyText }) =>
  logs.length === 0 ? (
    <p className="text-[15px] text-[#51605A]">{emptyText}</p>
  ) : (
    <ul className="space-y-3">
      {logs.map((l) => (
        <li key={l.id} className="rounded-lg border border-[#D8DFDC] bg-[#ECEFED] p-4">
          <div className="flex flex-wrap justify-between gap-2 text-[14px]">
            <span className="font-mono-tabular font-bold text-[#0F241D]">
              {formatDateVi(l.sessionDate)} · {l.durationMinutes} phút
            </span>
            <span className="flex flex-wrap gap-3">
              <span className="font-semibold text-[#235699]">{l.completed ? 'Đã hoàn thành' : 'Chưa hoàn thành'}</span>
              {l.parentConfirmation && (
                <span className={`font-semibold ${parentConfirmationTone(l.parentConfirmation)}`}>
                  Phụ huynh: {l.parentConfirmation}
                </span>
              )}
            </span>
          </div>
          <p className="mt-1 text-[15px] font-semibold text-[#0F241D]">{l.content}</p>
          {l.tutorComment && <p className="mt-1 text-[14px] text-[#51605A]">{l.tutorComment}</p>}
          {l.parentFeedback && (
            <p className="mt-2 rounded-md border border-[#9A3412]/40 bg-[#FDF0EA] px-3 py-2 text-[14px] text-[#9A3412]">
              Phản hồi của phụ huynh: {l.parentFeedback}
            </p>
          )}
          {l.confirmedAt && (
            <p className="mt-1 font-mono-tabular text-[12px] text-[#51605A]">
              Xác nhận lúc {formatDateTimeVi(l.confirmedAt)}
            </p>
          )}
        </li>
      ))}
    </ul>
  );

/* HĐ5 (2.2.4): gia sư phản hồi lịch dạy thử do phụ huynh đề xuất */
const TrialRespondPanel: React.FC<{ classId: string; schedule: TrialSchedule; warningDays: number }> = ({
  classId,
  schedule,
  warningDays,
}) => {
  const { respondTrialSchedule } = useTikTeach();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [riskAck, setRiskAck] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const submit = async (decision: 'Đã xác nhận' | 'Từ chối') => {
    if (pending) return;
    setError('');
    if (decision === 'Từ chối' && !reason.trim()) {
      setError('Vui lòng nêu lý do không đồng ý để phụ huynh đề xuất lại.');
      return;
    }
    if (decision === 'Đã xác nhận' && schedule.isOver14Days && !riskAck) {
      setError(`Vui lòng xác nhận lưu ý lịch dạy thử quá ${warningDays} ngày trước khi đồng ý.`);
      return;
    }
    setPending(true);
    const res = await respondTrialSchedule(
      classId,
      decision,
      decision === 'Từ chối' ? reason.trim() : undefined,
      decision === 'Đã xác nhận' ? riskAck : undefined
    );
    setPending(false);
    if (!res.ok) setError(res.error || 'Không thể gửi phản hồi lịch dạy thử.');
  };

  return (
    <section className="rounded-xl border border-[#C84B28] bg-[#FDF0EA]/60 p-6">
      <h2 className="text-[20px] font-bold text-[#0F241D]">Phụ huynh đề xuất lịch dạy thử — chờ bạn phản hồi</h2>
      <p className="mt-1 text-[15px] text-[#0F241D]">
        <span className="font-mono-tabular font-semibold">
          {formatDateVi(schedule.date)} lúc {schedule.time}
        </span>{' '}
        · {schedule.mode} · {schedule.location || 'Chưa có địa điểm'}
      </p>
      {schedule.note && <p className="mt-1 text-[14px] text-[#51605A]">Ghi chú: {schedule.note}</p>}

      {schedule.isOver14Days && (
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[14px] text-[#0F241D]">
          <input
            type="checkbox"
            checked={riskAck}
            onChange={(e) => setRiskAck(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[#0F241D]"
          />
          <span>
            Tôi hiểu lịch dạy thử cách ngày mở thông tin quá {warningDays} ngày có thể ảnh hưởng đến điều kiện hoàn phí nhận lớp.
          </span>
        </label>
      )}

      {rejecting && (
        <div className="mt-3">
          <label htmlFor="trial-reject-reason" className="block text-[14px] font-semibold text-[#0F241D]">
            Lý do không đồng ý
          </label>
          <textarea
            id="trial-reject-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] bg-white px-3 py-2 text-[15px]"
          />
        </div>
      )}

      <ErrorAlert message={error} />

      <div className="mt-4 flex flex-wrap gap-3">
        {!rejecting ? (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => submit('Đã xác nhận')}
              className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{pending ? 'Đang gửi…' : 'Đồng ý lịch này'}</span>
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setRejecting(true);
                setError('');
              }}
              className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#C22E2E] bg-white px-5 text-[14px] font-semibold text-[#C22E2E] hover:bg-[#FDECEC] disabled:opacity-60"
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>Không đồng ý</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => submit('Từ chối')}
              className="tt-press min-h-[44px] rounded-lg bg-[#C22E2E] px-6 text-[15px] font-semibold text-white disabled:opacity-60"
            >
              {pending ? 'Đang gửi…' : 'Gửi lý do không đồng ý'}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setRejecting(false);
                setError('');
              }}
              className="tt-press min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-5 text-[14px] font-semibold text-[#51605A] hover:bg-[#ECEFED]"
            >
              Quay lại
            </button>
          </>
        )}
      </div>
    </section>
  );
};

/* HĐ13–HĐ14 (2.2.4): lịch học chính thức */
const OfficialSchedulePanel: React.FC<{ cls: ClassPosting; schedules: OfficialSchedule[] }> = ({ cls, schedules }) => {
  const { proposeOfficialSchedule, respondOfficialSchedule } = useTikTeach();
  const pendingSchedule = schedules.find((s) => s.status === 'Chờ xác nhận');
  const agreedSchedule = schedules.find((s) => s.status === 'Đã chốt');
  const canEdit = cls.status === 'Dạy chính thức';
  const awaitingMe = Boolean(pendingSchedule && pendingSchedule.proposedByRole === 'parent');

  const todayYmd = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(agreedSchedule?.startDate && agreedSchedule.startDate >= todayYmd ? agreedSchedule.startDate : todayYmd);
  const [slots, setSlots] = useState<OfficialScheduleSlot[]>(
    agreedSchedule?.slots.length ? agreedSchedule.slots : [{ weekday: 1, start: '19:00', end: '20:30' }]
  );
  const [mode, setMode] = useState<'Trực tiếp' | 'Trực tuyến'>(agreedSchedule?.mode || cls.mode);
  const [location, setLocation] = useState(agreedSchedule?.location || `${cls.district}, Hà Nội`);
  const [note, setNote] = useState('');
  const [proposing, setProposing] = useState(false);
  const [proposeError, setProposeError] = useState('');
  const [proposeNotice, setProposeNotice] = useState('');

  const [rejectReason, setRejectReason] = useState('');
  const [responding, setResponding] = useState(false);
  const [respondError, setRespondError] = useState('');

  const updateSlot = (index: number, patch: Partial<OfficialScheduleSlot>) =>
    setSlots((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));

  const handlePropose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (proposing) return;
    setProposeError('');
    setProposeNotice('');
    if (!startDate || startDate < todayYmd) {
      setProposeError('Ngày bắt đầu không hợp lệ hoặc nằm trong quá khứ.');
      return;
    }
    if (slots.length === 0 || slots.some((s) => !s.start || !s.end || s.end <= s.start)) {
      setProposeError('Mỗi khung giờ cần giờ kết thúc sau giờ bắt đầu.');
      return;
    }
    setProposing(true);
    const res = await proposeOfficialSchedule(cls.id, {
      startDate,
      slots,
      mode,
      location: location.trim(),
      note: note.trim() || undefined,
    });
    setProposing(false);
    if (!res.ok) {
      setProposeError(res.error || 'Không thể gửi đề xuất lịch học chính thức.');
      return;
    }
    setNote('');
    setProposeNotice('Đã gửi đề xuất lịch học chính thức. Chờ phụ huynh đồng ý.');
  };

  const handleRespond = async (decision: 'agree' | 'reject') => {
    if (!pendingSchedule || responding) return;
    setRespondError('');
    if (decision === 'reject' && !rejectReason.trim()) {
      setRespondError('Vui lòng nêu lý do không đồng ý.');
      return;
    }
    setResponding(true);
    const res = await respondOfficialSchedule(
      pendingSchedule.id,
      decision,
      decision === 'reject' ? rejectReason.trim() : undefined
    );
    setResponding(false);
    if (!res.ok) {
      setRespondError(res.error || 'Không thể gửi phản hồi lịch học.');
      return;
    }
    setRejectReason('');
  };

  return (
    <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
      <h2 className="text-[20px] font-bold text-[#0F241D]">Lịch học chính thức</h2>

      {agreedSchedule ? (
        <div className="mt-3 rounded-lg border border-[#235699] bg-[#EBF2FB] p-4 text-[15px] text-[#0F241D]">
          <p className="font-bold text-[#235699]">Đã chốt (phiên bản {agreedSchedule.version})</p>
          <p className="mt-1">
            Bắt đầu từ <span className="font-mono-tabular font-semibold">{formatDateVi(agreedSchedule.startDate)}</span> ·{' '}
            {agreedSchedule.sessionsPerWeek} buổi/tuần · {agreedSchedule.mode} · {agreedSchedule.location}
          </p>
          <p className="mt-1">{agreedSchedule.slots.map(formatSlot).join(', ')}</p>
        </div>
      ) : (
        <p className="mt-2 text-[15px] text-[#51605A]">Chưa có lịch học chính thức được hai bên chốt.</p>
      )}

      {pendingSchedule && (
        <div className="mt-4 rounded-lg border border-[#C84B28] bg-[#FDF0EA]/60 p-4">
          <p className="text-[15px] font-bold text-[#0F241D]">
            {pendingSchedule.proposedByRole === 'parent'
              ? 'Phụ huynh đề xuất lịch học — chờ bạn đồng ý'
              : 'Bạn đã đề xuất lịch học — chờ phụ huynh đồng ý'}{' '}
            (phiên bản {pendingSchedule.version})
          </p>
          <p className="mt-1 text-[14px] text-[#0F241D]">
            Từ <span className="font-mono-tabular font-semibold">{formatDateVi(pendingSchedule.startDate)}</span> ·{' '}
            {pendingSchedule.slots.map(formatSlot).join(', ')} · {pendingSchedule.mode} · {pendingSchedule.location}
          </p>
          {pendingSchedule.note && <p className="mt-1 text-[14px] text-[#51605A]">Ghi chú: {pendingSchedule.note}</p>}

          {awaitingMe && (
            <>
              <label htmlFor="osch-reject" className="mt-3 block text-[14px] font-semibold text-[#0F241D]">
                Lý do (bắt buộc nếu không đồng ý)
              </label>
              <input
                id="osch-reject"
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
              />
              <ErrorAlert message={respondError} />
              <div className="mt-3 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={responding}
                  onClick={() => handleRespond('agree')}
                  className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
                >
                  {responding ? 'Đang gửi…' : 'Đồng ý lịch học'}
                </button>
                <button
                  type="button"
                  disabled={responding}
                  onClick={() => handleRespond('reject')}
                  className="tt-press min-h-[44px] rounded-lg border border-[#C22E2E] bg-white px-5 text-[14px] font-semibold text-[#C22E2E] hover:bg-[#FDECEC] disabled:opacity-60"
                >
                  Không đồng ý
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {schedules.some((s) => s.status === 'Bị từ chối') && (
        <ul className="mt-4 space-y-1.5 text-[14px] text-[#51605A]">
          {schedules
            .filter((s) => s.status === 'Bị từ chối')
            .slice(0, 3)
            .map((s) => (
              <li key={s.id}>
                Phiên bản {s.version} ({s.proposedByRole === 'tutor' ? 'bạn đề xuất' : 'phụ huynh đề xuất'}) bị từ chối
                {s.rejectReason ? `: ${s.rejectReason}` : ''}
              </li>
            ))}
        </ul>
      )}

      {canEdit ? (
        <form onSubmit={handlePropose} className="mt-5 space-y-4 border-t border-[#D8DFDC] pt-5">
          <h3 className="text-[17px] font-bold text-[#0F241D]">
            {agreedSchedule || pendingSchedule ? 'Đề xuất lịch học mới' : 'Đề xuất lịch học chính thức'}
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="osch-start" className="block text-[14px] font-semibold text-[#0F241D]">
                Ngày bắt đầu
              </label>
              <input
                id="osch-start"
                type="date"
                min={todayYmd}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
            </div>
            <div>
              <label htmlFor="osch-mode" className="block text-[14px] font-semibold text-[#0F241D]">
                Hình thức
              </label>
              <select
                id="osch-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as 'Trực tiếp' | 'Trực tuyến')}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[16px]"
              >
                <option value="Trực tiếp">Trực tiếp</option>
                <option value="Trực tuyến">Trực tuyến</option>
              </select>
            </div>
            <div>
              <label htmlFor="osch-loc" className="block text-[14px] font-semibold text-[#0F241D]">
                Địa điểm / phòng trực tuyến
              </label>
              <input
                id="osch-loc"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
            </div>
          </div>

          <fieldset>
            <legend className="text-[14px] font-semibold text-[#0F241D]">Khung giờ học hằng tuần</legend>
            <div className="mt-2 space-y-2">
              {slots.map((slot, index) => (
                <div key={index} className="flex flex-wrap items-end gap-2">
                  <div>
                    <label htmlFor={`osch-day-${index}`} className="sr-only">
                      Thứ trong tuần
                    </label>
                    <select
                      id={`osch-day-${index}`}
                      value={slot.weekday}
                      onChange={(e) => updateSlot(index, { weekday: Number(e.target.value) })}
                      className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                    >
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                        <option key={d} value={d}>
                          {WEEKDAY_LABELS[d]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`osch-from-${index}`} className="sr-only">
                      Giờ bắt đầu
                    </label>
                    <input
                      id={`osch-from-${index}`}
                      type="time"
                      value={slot.start}
                      onChange={(e) => updateSlot(index, { start: e.target.value })}
                      className="font-mono-tabular min-h-[44px] rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
                    />
                  </div>
                  <span className="pb-3 text-[#51605A]">–</span>
                  <div>
                    <label htmlFor={`osch-to-${index}`} className="sr-only">
                      Giờ kết thúc
                    </label>
                    <input
                      id={`osch-to-${index}`}
                      type="time"
                      value={slot.end}
                      onChange={(e) => updateSlot(index, { end: e.target.value })}
                      className="font-mono-tabular min-h-[44px] rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={slots.length <= 1}
                    onClick={() => setSlots((prev) => prev.filter((_, i) => i !== index))}
                    aria-label={`Xóa khung giờ ${index + 1}`}
                    className="tt-press inline-flex min-h-[44px] items-center rounded-lg border border-[#D8DFDC] px-3 text-[#C22E2E] hover:bg-[#FDECEC] disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              disabled={slots.length >= 7}
              onClick={() => setSlots((prev) => [...prev, { weekday: Math.min(7, (prev[prev.length - 1]?.weekday || 0) + 2), start: '19:00', end: '20:30' }])}
              className="tt-press mt-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#0F241D] px-4 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Thêm khung giờ</span>
            </button>
          </fieldset>

          <div>
            <label htmlFor="osch-note" className="block text-[14px] font-semibold text-[#0F241D]">
              Ghi chú (tùy chọn)
            </label>
            <input
              id="osch-note"
              type="text"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
            />
          </div>

          <ErrorAlert message={proposeError} className="mt-0" />
          <SuccessNotice message={proposeNotice} className="mt-0" />

          <button
            type="submit"
            disabled={proposing}
            className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
          >
            {proposing ? 'Đang gửi…' : 'Gửi đề xuất lịch học'}
          </button>
        </form>
      ) : (
        <p className="mt-4 text-[14px] text-[#51605A]">
          Lịch học chính thức chỉ được đề xuất khi lớp ở trạng thái Dạy chính thức.
        </p>
      )}
    </section>
  );
};

/* HĐ15 (2.2.4): nhật ký buổi học chính thức */
const LessonLogPanel: React.FC<{ cls: ClassPosting; logs: TrialLog[]; hasAgreedSchedule: boolean }> = ({
  cls,
  logs,
  hasAgreedSchedule,
}) => {
  const { addLessonLog } = useTikTeach();
  const todayYmd = new Date().toISOString().slice(0, 10);
  const [sessionDate, setSessionDate] = useState(todayYmd);
  const [duration, setDuration] = useState(90);
  const [content, setContent] = useState('');
  const [comment, setComment] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const canLog = cls.status === 'Dạy chính thức' && hasAgreedSchedule;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending || !canLog) return;
    setError('');
    if (!content.trim()) {
      setError('Vui lòng nhập nội dung buổi học.');
      return;
    }
    if (!Number.isFinite(duration) || duration <= 0) {
      setError('Thời lượng buổi học không hợp lệ.');
      return;
    }
    setPending(true);
    const res = await addLessonLog(cls.id, {
      sessionDate,
      durationMinutes: duration,
      content: content.trim(),
      tutorComment: comment.trim(),
    });
    setPending(false);
    if (!res.ok) {
      setError(res.error || 'Không thể ghi nhật ký buổi học.');
      return;
    }
    setContent('');
    setComment('');
  };

  return (
    <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
      <h2 className="text-[20px] font-bold text-[#0F241D]">Nhật ký buổi học chính thức</h2>
      {!canLog && (
        <p className="mt-2 rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3 text-[14px] text-[#9A3412]">
          {cls.status !== 'Dạy chính thức'
            ? 'Chỉ ghi nhật ký khi lớp đang dạy chính thức.'
            : 'Cần chốt lịch học chính thức với phụ huynh trước khi ghi nhật ký buổi học.'}
        </p>
      )}
      <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-b border-[#D8DFDC] pb-5">
        <fieldset disabled={!canLog || pending} className="space-y-3 disabled:opacity-60">
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="lesson-date" className="block text-[14px] font-semibold text-[#0F241D]">
                Ngày học
              </label>
              <input
                id="lesson-date"
                type="date"
                max={todayYmd}
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="font-mono-tabular mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="lesson-content" className="block text-[14px] font-semibold text-[#0F241D]">
                Nội dung đã dạy
              </label>
              <input
                id="lesson-content"
                type="text"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
              />
            </div>
            <div>
              <label htmlFor="lesson-dur" className="block text-[14px] font-semibold text-[#0F241D]">
                Thời lượng (phút)
              </label>
              <input
                id="lesson-dur"
                type="number"
                min={15}
                step={15}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="font-mono-tabular mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
              />
            </div>
          </div>
          <div>
            <label htmlFor="lesson-note" className="block text-[14px] font-semibold text-[#0F241D]">
              Nhận xét học sinh / bài tập về nhà
            </label>
            <input
              id="lesson-note"
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
            />
          </div>
          <ErrorAlert message={error} className="mt-0" />
          <button
            type="submit"
            className="tt-press min-h-[44px] rounded-lg bg-[#1B5E4A] px-5 text-[14px] font-semibold text-white hover:bg-[#0F241D]"
          >
            {pending ? 'Đang ghi…' : 'Ghi nhật ký buổi học'}
          </button>
        </fieldset>
      </form>
      <div className="mt-4">
        <SessionLogList logs={logs} emptyText="Chưa có nhật ký buổi học chính thức nào." />
      </div>
    </section>
  );
};

export const TutorTrialAndLogPage: React.FC<{ classId: string }> = ({ classId }) => {
  const { state, proposeTrialSchedule, addTrialLog, navigate } = useTikTeach();
  const cls =
    state.classes.find((c) => c.id === classId) ||
    state.classes.find((c) => c.status === 'Đã mở thông tin' || c.status === 'Chờ dạy thử') ||
    state.classes[0];
  const isMine = cls.assignedTutorId === state.currentTutorId;
  // Lịch hiện hành: bỏ qua các đề xuất đã bị thay thế
  const schedule = state.trialSchedules.find((s) => s.classId === cls.id && !s.superseded);
  const classLogs = state.trialLogs.filter((l) => l.classId === cls.id);
  const trialLogs = classLogs.filter((l) => (l.sessionType || 'Dạy thử') === 'Dạy thử');
  const lessonLogs = classLogs.filter((l) => l.sessionType === 'Chính thức');
  const officialSchedules = (state.officialSchedules || []).filter((s) => s.classId === cls.id);

  const bothConfirmed = Boolean(
    schedule && isConfirmedSide(schedule.parentStatus) && isConfirmedSide(schedule.tutorStatus)
  );
  const trialDone = trialLogs.some((l) => l.completed);
  const canPropose =
    isMine && Boolean(cls.unlockedAt) && (cls.status === 'Đã mở thông tin' || cls.status === 'Chờ dạy thử') && !trialDone;
  const canLogTrial = isMine && bothConfirmed && cls.status === 'Chờ dạy thử';
  const awaitingTutor = Boolean(schedule && schedule.proposedByRole === 'parent' && schedule.tutorStatus === 'Chờ phản hồi');
  const anyRejected = schedule?.parentStatus === 'Từ chối' || schedule?.tutorStatus === 'Từ chối';
  const showOfficial =
    cls.status === 'Dạy chính thức' || officialSchedules.length > 0 || lessonLogs.length > 0;

  const todayYmd = new Date().toISOString().slice(0, 10);
  const defaultNextDate = new Date(Date.now() + 2 * 86400 * 1000).toISOString().slice(0, 10);

  const [date, setDate] = useState(schedule?.date && schedule.date >= todayYmd ? schedule.date : defaultNextDate);
  const [time, setTime] = useState(schedule?.time || '19:00');
  const [mode, setMode] = useState<'Trực tiếp' | 'Trực tuyến'>(schedule?.mode || cls.mode);
  const [location, setLocation] = useState(schedule?.location || `${cls.district}, Hà Nội`);
  const [trialNote, setTrialNote] = useState('');
  const [riskAck, setRiskAck] = useState(false);
  const [formError, setFormError] = useState('');
  const [formNotice, setFormNotice] = useState('');
  const [proposing, setProposing] = useState(false);

  // Trial log form
  const [logDate, setLogDate] = useState(schedule?.date || todayYmd);
  const [logContent, setLogContent] = useState('');
  const [logComment, setLogComment] = useState('');
  const [logDuration, setLogDuration] = useState(60);
  const [logError, setLogError] = useState('');
  const [logging, setLogging] = useState(false);

  const refUnlock = cls.unlockedAt || new Date().toISOString();
  const diffDays = daysBetween(refUnlock, date);
  const isOver14 = diffDays > state.config.trialWarningDays;

  const handlePropose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (proposing) return;
    setFormError('');
    setFormNotice('');
    if (!date || date < todayYmd) {
      setFormError('Ngày dạy thử không hợp lệ hoặc nằm trong quá khứ.');
      return;
    }
    if (!location.trim()) {
      setFormError('Vui lòng nhập địa điểm hoặc phòng học trực tuyến.');
      return;
    }
    if (isOver14 && !riskAck) {
      setFormError(`Vui lòng xác nhận lưu ý lịch dạy thử quá ${state.config.trialWarningDays} ngày.`);
      return;
    }
    setProposing(true);
    const res = await proposeTrialSchedule(cls.id, {
      date,
      time,
      mode,
      location: location.trim(),
      riskAck,
      note: trialNote.trim() || undefined,
    });
    setProposing(false);
    if (!res.ok) {
      setFormError(res.error || 'Không thể lưu lịch.');
      return;
    }
    setTrialNote('');
    setFormNotice('Đã gửi đề xuất lịch dạy thử. Chờ phụ huynh xác nhận.');
  };

  const handleAddTrialLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (logging || !canLogTrial) return;
    setLogError('');
    if (!logContent.trim()) {
      setLogError('Vui lòng nhập nội dung đã dạy.');
      return;
    }
    setLogging(true);
    const res = await addTrialLog(cls.id, {
      sessionDate: logDate,
      durationMinutes: logDuration,
      content: logContent.trim(),
      tutorComment: logComment.trim() || 'Đã hoàn thành buổi dạy thử theo giáo án.',
      completed: true,
    });
    setLogging(false);
    if (!res.ok) {
      setLogError(res.error || 'Không thể ghi nhật ký dạy thử.');
      return;
    }
    setLogContent('');
    setLogComment('');
  };

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">{cls.code}</span>
          <h1 className="mt-1 text-[32px] font-bold text-[#0F241D]">
            Lịch học và nhật ký — {cls.subject} {cls.grade}
          </h1>
        </div>
        <StatusBadge status={cls.status} />
      </div>

      {!isMine && (
        <div role="alert" className="rounded-xl border border-[#9A3412] bg-[#FDF0EA] p-4 text-[15px] font-semibold text-[#9A3412]">
          Bạn chưa phải gia sư phụ trách lớp này nên chưa thể sắp xếp lịch hoặc ghi nhật ký.
        </div>
      )}

      {/* Current trial schedule status */}
      {schedule && (
        <div
          className={`rounded-xl border p-5 ${
            anyRejected ? 'border-[#C22E2E] bg-[#FDECEC]' : bothConfirmed ? 'border-[#235699] bg-[#EBF2FB]' : 'border-[#1B5E4A] bg-[#E8F2EE]/50'
          }`}
        >
          <p className="text-[16px] font-bold text-[#0F241D]">
            Lịch dạy thử hiện hành ({schedule.proposedByRole === 'parent' ? 'phụ huynh đề xuất' : 'bạn đề xuất'}):{' '}
            <span className="font-mono-tabular">
              {formatDateVi(schedule.date)} lúc {schedule.time}
            </span>
          </p>
          <p className="mt-1 text-[14px] text-[#0F241D]">
            {schedule.mode} · {schedule.location || 'Chưa có địa điểm'}
            {schedule.isOver14Days && ` · Quá ${state.config.trialWarningDays} ngày kể từ khi mở thông tin`}
          </p>
          <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[14px]">
            <div className="flex gap-1.5">
              <dt className="text-[#51605A]">Phụ huynh:</dt>
              <dd className={`font-semibold ${confirmationTone(schedule.parentStatus)}`}>{schedule.parentStatus}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-[#51605A]">Gia sư:</dt>
              <dd className={`font-semibold ${confirmationTone(schedule.tutorStatus)}`}>
                {schedule.tutorStatus || 'Chờ phản hồi'}
              </dd>
            </div>
          </dl>
          {anyRejected && schedule.rejectReason && (
            <p className="mt-1 text-[15px] text-[#C22E2E]">
              Lý do không đồng ý: {schedule.rejectReason} — Vui lòng đề xuất lịch mới bên dưới.
            </p>
          )}
          {bothConfirmed && (
            <p className="mt-1 text-[14px] font-semibold text-[#235699]">
              Hai bên đã xác nhận lịch dạy thử. Sau buổi học, hãy ghi nhật ký dạy thử bên dưới.
            </p>
          )}
        </div>
      )}

      {isMine && awaitingTutor && schedule && (
        <TrialRespondPanel
          key={schedule.id}
          classId={cls.id}
          schedule={schedule}
          warningDays={state.config.trialWarningDays}
        />
      )}

      {/* Propose Trial Schedule Form */}
      {canPropose && (
        <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
          <h2 className="text-[20px] font-bold text-[#0F241D]">
            {schedule ? 'Đề xuất lịch dạy thử mới' : 'Đề xuất lịch dạy thử'}
          </h2>
          {schedule && !anyRejected && (
            <p className="mt-1 text-[14px] text-[#51605A]">
              Gửi đề xuất mới sẽ thay thế lịch hiện hành và cần phụ huynh xác nhận lại.
            </p>
          )}
          <form onSubmit={handlePropose} className="mt-4 space-y-4">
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

            <div>
              <label htmlFor="tr-note" className="block text-[14px] font-semibold text-[#0F241D]">
                Ghi chú cho phụ huynh (tùy chọn)
              </label>
              <input
                id="tr-note"
                type="text"
                maxLength={500}
                value={trialNote}
                onChange={(e) => setTrialNote(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
            </div>

            {isOver14 && (
              <div role="alert" className="rounded-xl border border-[#9A3412] bg-[#FDF0EA] p-4">
                <p className="font-bold text-[#9A3412]">
                  Lưu ý: Ngày dạy thử cách thời điểm mở thông tin {diffDays} ngày (quá {state.config.trialWarningDays} ngày)
                </p>
                <label className="mt-2 flex cursor-pointer items-start gap-2.5 text-[14px] text-[#0F241D]">
                  <input
                    type="checkbox"
                    checked={riskAck}
                    onChange={(e) => setRiskAck(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[#0F241D]"
                  />
                  <span>
                    Tôi hiểu rằng lịch dạy thử quá {state.config.trialWarningDays} ngày có thể ảnh hưởng đến điều kiện hoàn phí nhận lớp.
                  </span>
                </label>
              </div>
            )}

            <ErrorAlert message={formError} className="mt-0" />
            <SuccessNotice message={formNotice} className="mt-0" />

            <button
              type="submit"
              disabled={proposing}
              className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
            >
              {proposing ? 'Đang gửi…' : schedule ? 'Gửi đề xuất lịch mới' : 'Gửi đề xuất lịch dạy thử'}
            </button>
          </form>
        </section>
      )}

      {/* Trial Session Log */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Nhật ký buổi dạy thử</h2>
          <a
            href={`/lop/${cls.id}/xac-nhan`}
            onClick={(e) => {
              e.preventDefault();
              navigate(`/lop/${cls.id}/xac-nhan`);
            }}
            className="tt-press inline-flex min-h-[44px] items-center rounded-lg border border-[#0F241D] px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
          >
            Đi tới Xác nhận sau dạy thử
          </a>
        </div>

        {!canLogTrial && cls.status !== 'Dạy chính thức' && (
          <p className="mt-3 rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3 text-[14px] text-[#9A3412]">
            Chỉ ghi nhật ký dạy thử khi lịch dạy thử đã được cả phụ huynh và gia sư xác nhận.
          </p>
        )}

        <form onSubmit={handleAddTrialLog} className="mt-4 space-y-3 border-b border-[#D8DFDC] pb-5">
          <fieldset disabled={!canLogTrial || logging} className="space-y-3 disabled:opacity-60">
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label htmlFor="log-date" className="block text-[14px] font-semibold text-[#0F241D]">
                  Ngày dạy
                </label>
                <input
                  id="log-date"
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="font-mono-tabular mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
                />
              </div>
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
                  min={15}
                  step={15}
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
            <ErrorAlert message={logError} className="mt-0" />
            <button
              type="submit"
              className="tt-press min-h-[44px] rounded-lg bg-[#1B5E4A] px-5 text-[14px] font-semibold text-white hover:bg-[#0F241D]"
            >
              {logging ? 'Đang ghi…' : 'Ghi nhật ký buổi dạy thử'}
            </button>
          </fieldset>
        </form>

        <div className="mt-4">
          <SessionLogList logs={trialLogs} emptyText="Chưa có bản ghi nhật ký dạy thử nào." />
        </div>
      </section>

      {isMine && showOfficial && (
        <>
          <OfficialSchedulePanel cls={cls} schedules={officialSchedules} />
          <LessonLogPanel
            cls={cls}
            logs={lessonLogs}
            hasAgreedSchedule={officialSchedules.some((s) => s.status === 'Đã chốt')}
          />
        </>
      )}
    </div>
  );
};

/* ============================================================================
 * PG-19 · GIAO DỊCH VÀ HOÀN TIỀN (GIA SƯ)
 * ========================================================================== */
export const TutorTransactionsPage: React.FC = () => {
  const { state, requestRefund, navigate } = useTikTeach();
  const [refundTxId, setRefundTxId] = useState<string | null>(null);
  const [refunding, setRefunding] = useState(false);
  const [refundError, setRefundError] = useState('');
  const myTxs = state.transactions.filter((tx) => tx.tutorId === state.currentTutorId);
  const isTxLoading = usePerceivedLoading([], 180);

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Giao dịch và hoàn tiền</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Theo dõi biên lai phí nhận lớp và gửi yêu cầu hoàn tiền khi đủ điều kiện trong vòng{' '}
          {state.config.trialWarningDays} ngày.
        </p>
      </div>

      <ErrorAlert message={refundError} className="mt-4" />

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
                  const ageDays = Math.floor(
                    (Date.now() - new Date(tx.paidAt).getTime()) / (1000 * 60 * 60 * 24)
                  );
                  const over14Days = ageDays > state.config.trialWarningDays;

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
                        {tx.refundEligible && !over14Days && tx.refundStatus === 'Chưa yêu cầu' ? (
                          <button
                            type="button"
                            onClick={() => setRefundTxId(tx.id)}
                            className="tt-press min-h-[40px] rounded-lg border border-[#0F241D] px-4 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                          >
                            Yêu cầu hoàn tiền
                          </button>
                        ) : over14Days ? (
                          <div className="space-y-1 text-[13px] text-[#51605A]">
                            <p>Đã quá hạn {state.config.trialWarningDays} ngày.</p>
                            <a
                              href="/khieu-nai"
                              onClick={(e) => {
                                e.preventDefault();
                                navigate('/khieu-nai');
                              }}
                              className="font-semibold text-[#1B5E4A] underline"
                            >
                              Gửi khiếu nại xem xét ngoại lệ
                            </a>
                          </div>
                        ) : (
                          <span className="text-[#51605A]">
                            {tx.refundStatus !== 'Chưa yêu cầu'
                              ? tx.refundStatus
                              : 'Không thuộc diện hoàn phí'}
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

      <ConfirmModal
        open={Boolean(refundTxId)}
        title="Gửi yêu cầu hoàn tiền"
        consequence="Quản trị viên sẽ đối soát trạng thái buổi dạy thử và minh chứng của hai bên trước khi ra quyết định hoàn phí."
        confirmLabel="Gửi yêu cầu hoàn tiền"
        requireReason
        reasonLabel="Lý do đề nghị hoàn tiền"
        onCancel={() => setRefundTxId(null)}
        disableConfirm={refunding}
        onConfirm={async (reason) => {
          if (!refundTxId || refunding) return;
          setRefundError('');
          setRefunding(true);
          const res = await requestRefund(refundTxId, reason);
          setRefunding(false);
          setRefundTxId(null);
          if (!res.ok) setRefundError(res.error || 'Không thể gửi yêu cầu hoàn tiền.');
        }}
      />
    </div>
  );
};
