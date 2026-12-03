import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  FileText,
  ImagePlus,
  Lock,
  Paperclip,
  Radio,
  Send,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { useTikTeach } from '../store/TikTeachContext';
import { usePerceivedLoading } from '../components/ui/EditorialSkeletons';
import { StateGuard, StatusBadge } from '../components/ui/SharedUI';
import { formatDateTimeVi, formatDateVi, getCountdownInfo } from '../utils/format';
import type { ClassPosting, DisputeRecord, ReviewRecord, TikTeachState } from '../types/tikteach';

/* ============================================================================
 * TIỆN ÍCH DÙNG CHUNG · MINH CHỨNG, HỒ SƠ XỬ LÝ, ĐÁNH GIÁ
 * ========================================================================== */
type UploadedEvidence = { id: string; fileName: string; sizeBytes: number };
type ReviewStage = NonNullable<ReviewRecord['stage']>;
type DisputeCaseType = NonNullable<DisputeRecord['caseType']>;

const EVIDENCE_MAX_MB = 5;
const EVIDENCE_ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';
const EVIDENCE_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']);
const DISPUTE_CASE_TYPES: DisputeCaseType[] = ['Sau dạy thử', 'Trong quá trình học', 'Thanh toán', 'Khác'];
const DISPUTE_CATEGORIES = [
  'Gia sư vắng mặt hoặc đến trễ buổi dạy thử',
  'Phụ huynh hủy lớp sau khi mở thông tin',
  'Yêu cầu xem xét hoàn tiền ngoại lệ sau 14 ngày',
  'Sai lệch thông tin hồ sơ / học phí',
];
const MESSAGING_OPEN_STATUSES = new Set<ClassPosting['status']>([
  'Đã mở thông tin',
  'Chờ dạy thử',
  'Dạy chính thức',
  'Chờ xử lý',
  'Kết thúc sau dạy thử',
  'Đã kết thúc',
]);
const CLOSED_AFTER_TRIAL_STATUSES = new Set<ClassPosting['status']>(['Đã hủy', 'Kết thúc sau dạy thử']);

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Không đọc được tệp.'));
    };
    reader.onerror = () => reject(reader.error || new Error('Không đọc được tệp.'));
    reader.readAsDataURL(file);
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1048576).toFixed(1).replace('.', ',')} MB`;
}

/** Tài khoản đang xem (khớp với cách server xác định người gửi) */
function getViewerAccountId(state: TikTeachState): string | undefined {
  if (state.currentRole === 'parent') return state.currentParentId;
  if (state.currentRole === 'tutor') return state.tutors.find((t) => t.id === state.currentTutorId)?.userId;
  return undefined;
}

/** Tương đương partyOf() phía server */
function isClassParty(state: TikTeachState, cls: ClassPosting): boolean {
  if (state.currentRole === 'parent') return cls.parentId === state.currentParentId;
  if (state.currentRole === 'tutor') return Boolean(cls.assignedTutorId) && cls.assignedTutorId === state.currentTutorId;
  return false;
}

/* ---------- Ô tải minh chứng thật (FileReader → /api/uploads/evidence) ---------- */
const EvidenceUploader: React.FC<{
  inputId: string;
  classId: string;
  label: string;
  files: UploadedEvidence[];
  onAdd: (file: UploadedEvidence) => void;
  onRemove: (fileId: string) => void;
  disabled?: boolean;
}> = ({ inputId, classId, label, files, onAdd, onRemove, disabled }) => {
  const { state, uploadEvidence } = useTikTeach();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const maxMb = Math.min(state.config.maxUploadMb || EVIDENCE_MAX_MB, EVIDENCE_MAX_MB);

  const handleFiles = async (list: FileList | null) => {
    if (!list || list.length === 0 || uploading) return;
    setError('');
    if (!classId) {
      setError('Vui lòng chọn lớp học trước khi tải minh chứng.');
      return;
    }
    setUploading(true);
    const errors: string[] = [];
    for (const file of Array.from(list)) {
      if (!EVIDENCE_MIME_TYPES.has(file.type)) {
        errors.push(`${file.name}: chỉ hỗ trợ ảnh JPG, PNG, WebP hoặc PDF.`);
        continue;
      }
      if (file.size > maxMb * 1048576) {
        errors.push(`${file.name}: vượt quá ${maxMb} MB.`);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const res = await uploadEvidence(classId, file.name, dataUrl);
        if (res.ok && res.file) onAdd(res.file);
        else errors.push(`${file.name}: ${res.error || 'Không thể tải lên.'}`);
      } catch {
        errors.push(`${file.name}: không đọc được tệp.`);
      }
    }
    setUploading(false);
    if (errors.length) setError(errors.join(' '));
  };

  const busy = uploading || Boolean(disabled);

  return (
    <div>
      <span className="block text-[14px] font-semibold text-[#0F241D]">{label}</span>
      <p className="mt-0.5 text-[13px] text-[#51605A]">
        Ảnh JPG, PNG, WebP hoặc PDF, tối đa {maxMb} MB mỗi tệp.
      </p>
      <label
        htmlFor={inputId}
        aria-disabled={busy}
        className={`tt-press mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-3.5 text-[14px] font-semibold text-[#0F241D] ${
          busy ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-[#ECEFED]'
        }`}
      >
        <Paperclip className="h-4 w-4 text-[#1B5E4A]" aria-hidden="true" />
        <span>{uploading ? 'Đang tải lên...' : 'Chọn tệp minh chứng'}</span>
        <input
          id={inputId}
          type="file"
          multiple
          accept={EVIDENCE_ACCEPT}
          disabled={busy}
          onChange={(e) => {
            const list = e.target.files;
            void handleFiles(list).finally(() => {
              e.target.value = '';
            });
          }}
          className="sr-only"
        />
      </label>
      {error && (
        <p role="alert" className="mt-2 text-[13px] font-semibold text-[#C22E2E]">
          {error}
        </p>
      )}
      {files.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {files.map((f) => (
            <li
              key={f.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-[#D8DFDC] bg-white px-3 py-2"
            >
              <span className="flex min-w-0 items-center gap-2 text-[13px] text-[#0F241D]">
                <FileText className="h-4 w-4 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                <span className="truncate font-medium">{f.fileName}</span>
                <span className="font-mono-tabular shrink-0 text-[#51605A]">{formatFileSize(f.sizeBytes)}</span>
              </span>
              <button
                type="button"
                onClick={() => onRemove(f.id)}
                disabled={busy}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#D8DFDC] bg-white text-[#51605A] hover:text-[#C22E2E] disabled:opacity-60"
                aria-label={`Bỏ tệp ${f.fileName} khỏi danh sách`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/* ---------- Hạn gửi minh chứng ---------- */
const EvidenceDeadlineNotice: React.FC<{ deadline: string }> = ({ deadline }) => {
  const countdown = getCountdownInfo(deadline);
  return (
    <p
      className={`inline-flex flex-wrap items-center gap-1.5 text-[14px] font-semibold ${
        countdown.isUrgent ? 'text-[#C22E2E]' : 'text-[#9A3412]'
      }`}
    >
      <Clock className="h-4 w-4" aria-hidden="true" />
      <span>
        Hạn gửi minh chứng: <span className="font-mono-tabular">{formatDateTimeVi(deadline)}</span> ({countdown.text})
      </span>
    </p>
  );
};

/* ---------- Form bổ sung minh chứng cho một hồ sơ ---------- */
const DisputeSupplementForm: React.FC<{ dispute: DisputeRecord }> = ({ dispute }) => {
  const { supplementDispute } = useTikTeach();
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<UploadedEvidence[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async () => {
    if (pending) return;
    setError('');
    setDone(false);
    if (!note.trim() && files.length === 0) {
      setError('Vui lòng nhập mô tả hoặc đính kèm ít nhất một tệp minh chứng.');
      return;
    }
    setPending(true);
    const res = await supplementDispute(
      dispute.id,
      note.trim(),
      undefined,
      files.map((f) => f.id)
    );
    setPending(false);
    if (!res.ok) {
      setError(res.error || 'Không thể gửi bổ sung.');
      return;
    }
    setNote('');
    setFiles([]);
    setDone(true);
  };

  return (
    <div className="space-y-3">
      {done && (
        <p role="status" className="text-[14px] font-semibold text-[#235699]">
          Đã gửi bổ sung. Quản trị viên sẽ xem xét minh chứng của bạn.
        </p>
      )}
      <div>
        <label htmlFor={`sup-${dispute.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
          Mô tả bổ sung
        </label>
        <textarea
          id={`sup-${dispute.id}`}
          rows={2}
          value={note}
          disabled={pending}
          onChange={(e) => setNote(e.target.value)}
          className="mt-1 w-full rounded-lg border border-[#D8DFDC] bg-white px-3 py-2 text-[15px]"
        />
      </div>
      <EvidenceUploader
        inputId={`sup-file-${dispute.id}`}
        classId={dispute.classId}
        label="Tệp minh chứng bổ sung"
        files={files}
        onAdd={(f) => setFiles((prev) => [...prev, f])}
        onRemove={(id) => setFiles((prev) => prev.filter((f) => f.id !== id))}
        disabled={pending}
      />
      {error && (
        <p role="alert" className="text-[14px] font-semibold text-[#C22E2E]">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => void handleSubmit()}
        disabled={pending}
        className="tt-press min-h-[40px] rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
      >
        {pending ? 'Đang gửi...' : 'Gửi bổ sung'}
      </button>
    </div>
  );
};

/* ---------- Thẻ hồ sơ khiếu nại / xử lý lớp ---------- */
const DisputeCard: React.FC<{ dispute: DisputeRecord }> = ({ dispute: d }) => {
  const { state } = useTikTeach();
  const fileById = new Map((state.evidenceFiles || []).map((f) => [f.id, f]));
  const linkedFiles = (d.evidenceFileIds || []).flatMap((id) => {
    const f = fileById.get(id);
    return f ? [f] : [];
  });
  // Tên tệp cũ (trước khi có tải tệp thật) không có id → vẫn hiển thị dạng chữ
  const linkedNames = new Set(linkedFiles.map((f) => f.fileName));
  const legacyNames = d.evidenceFiles.filter((name) => !linkedNames.has(name));
  const needsInfo = d.status === 'Cần bổ sung thông tin';
  const isOpen = d.status !== 'Đã giải quyết';
  return (
    <article className="tt-surface-card rounded-xl border border-[#D8DFDC] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">
          {d.classCode} · {formatDateVi(d.createdAt)}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {d.caseType && (
            <span className="rounded-md border border-[#D8DFDC] bg-[#F6F8F7] px-3 py-1 text-[13px] font-semibold text-[#51605A]">
              Hồ sơ: {d.caseType}
            </span>
          )}
          <span
            className={`rounded-md border px-3 py-1 text-[14px] font-semibold ${
              d.status === 'Đã giải quyết'
                ? 'border-[#235699] bg-[#EBF2FB] text-[#235699]'
                : needsInfo
                ? 'border-[#9A3412] bg-[#FDF0EA] text-[#9A3412]'
                : 'border-[#1B5E4A] bg-[#E8F2EE] text-[#0F241D]'
            }`}
          >
            {d.status}
          </span>
        </div>
      </div>
      <h3 className="mt-2 text-[18px] font-bold text-[#0F241D]">{d.category}</h3>
      <p className="mt-1 whitespace-pre-wrap text-[15px] text-[#51605A]">{d.description}</p>
      {d.supplementNote && (
        <p className="mt-2 whitespace-pre-wrap text-[14px] text-[#0F241D]">
          <strong>Thông tin đã bổ sung:</strong> {d.supplementNote}
        </p>
      )}
      {(linkedFiles.length > 0 || legacyNames.length > 0) && (
        <div className="mt-2 text-[14px] text-[#0F241D]">
          <strong>Minh chứng đã gửi:</strong>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {linkedFiles.map((f) => (
              <li key={f.id}>
                <a
                  href={`/api/files/${encodeURIComponent(f.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-3 py-1.5 font-medium text-[#1B5E4A] underline-offset-4 hover:underline"
                >
                  <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{f.fileName}</span>
                  <span className="font-mono-tabular text-[#51605A]">{formatFileSize(f.sizeBytes)}</span>
                </a>
              </li>
            ))}
            {legacyNames.map((name, idx) => (
              <li
                key={`legacy-${idx}`}
                className="inline-flex min-h-[36px] items-center rounded-lg border border-dashed border-[#D8DFDC] px-3 py-1.5 text-[#51605A]"
              >
                {name}
              </li>
            ))}
          </ul>
        </div>
      )}
      {isOpen && d.evidenceDeadline && (needsInfo || d.requiresEvidence) && (
        <div className="mt-2">
          <EvidenceDeadlineNotice deadline={d.evidenceDeadline} />
        </div>
      )}

      {d.timeline && d.timeline.length > 0 && (
        <div className="mt-4 border-t border-[#D8DFDC] pt-3">
          <p className="text-[14px] font-bold text-[#0F241D]">Tiến trình xử lý</p>
          <ol className="mt-2 space-y-1.5 border-l-2 border-[#D8DFDC] pl-4">
            {d.timeline.map((t, i) => (
              <li key={`${t.at}-${i}`} className="text-[14px] text-[#0F241D]">
                <span className="font-mono-tabular text-[13px] text-[#51605A]">{formatDateTimeVi(t.at)}</span>
                {' · '}
                <span className="font-semibold">{t.actor}</span>: {t.label}
              </li>
            ))}
          </ol>
        </div>
      )}

      {isOpen && (
        <div
          className={`mt-4 space-y-3 rounded-lg border p-4 ${
            needsInfo ? 'border-[#9A3412]/60 bg-[#FDF0EA]' : 'border-[#D8DFDC] bg-[#F6F8F7]'
          }`}
        >
          {needsInfo ? (
            <>
              <p className="font-bold text-[#9A3412]">Yêu cầu bổ sung từ quản trị viên:</p>
              {d.adminRequestNote && <p className="text-[15px] text-[#0F241D]">{d.adminRequestNote}</p>}
            </>
          ) : (
            <p className="text-[14px] font-semibold text-[#0F241D]">
              Bạn có thể gửi thêm mô tả hoặc minh chứng trong khi hồ sơ đang được xử lý.
            </p>
          )}
          <DisputeSupplementForm dispute={d} />
        </div>
      )}

      {d.resolution && (
        <div className="mt-4 rounded-lg border border-[#235699] bg-[#EBF2FB] p-4 text-[14px] text-[#0F241D]">
          <p className="font-bold text-[#235699]">
            Kết luận ngày {formatDateVi(d.resolution.decidedAt)}: {d.resolution.verdict}
          </p>
          <p className="mt-1">Đánh giá minh chứng: {d.resolution.authenticity}</p>
        </div>
      )}
    </article>
  );
};

/** Giai đoạn đánh giá hợp lệ — tương đương quy tắc của /api/reviews */
function getAllowedReviewStages(
  cls: ClassPosting,
  logFlags: Map<string, { trial: boolean; confirmedOfficial: boolean }>
): ReviewStage[] {
  const flags = logFlags.get(cls.id);
  const stages: ReviewStage[] = [];
  if (flags?.trial) stages.push('Sau dạy thử');
  if (cls.status === 'Đã kết thúc' || (cls.status === 'Dạy chính thức' && flags?.confirmedOfficial)) {
    stages.push('Sau khi học chính thức');
  }
  if (CLOSED_AFTER_TRIAL_STATUSES.has(cls.status)) stages.push('Sau khi hủy lớp');
  return stages;
}

/* ============================================================================
 * PG-07 · CÀI ĐẶT TÀI KHOẢN
 * ========================================================================== */
export const AccountSettingsPage: React.FC = () => {
  const { state, updateAccountSettings, changePassword, viewSimMode } = useTikTeach();
  const currentAccId =
    state.currentRole === 'parent'
      ? state.currentParentId
      : state.currentRole === 'tutor'
      ? state.tutors.find((t) => t.id === state.currentTutorId)?.userId || 'acc-tutor-1'
      : 'acc-admin-1';

  const account = state.accounts.find((a) => a.id === currentAccId) || state.accounts[0];

  const [fullName, setFullName] = useState(account.fullName);
  const [phone, setPhone] = useState(account.phone);
  const [notifyEmail, setNotifyEmail] = useState(account.notifyEmail);
  const [notifySms, setNotifySms] = useState(account.notifySms);
  const [notifyInApp, setNotifyInApp] = useState(account.notifyInApp);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [saveErr, setSaveErr] = useState('');

  useEffect(() => {
    setFullName(account.fullName);
    setPhone(account.phone);
    setNotifyEmail(account.notifyEmail);
    setNotifySms(account.notifySms);
    setNotifyInApp(account.notifyInApp);
    setDirty(false);
  }, [account.id, account.fullName, account.phone, account.notifyEmail, account.notifySms, account.notifyInApp]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaveErr('');
    setSavedMsg('');
    if (viewSimMode === 'error') {
      setSaveErr('Không thể lưu cài đặt lúc này. Mọi thay đổi của bạn vẫn được giữ nguyên.');
      return;
    }
    if (newPw && !oldPw) {
      setSaveErr('Vui lòng nhập mật khẩu hiện tại để xác nhận đổi mật khẩu.');
      return;
    }
    if (newPw && (newPw.length < 8 || !/[a-zA-Z]/.test(newPw) || !/[0-9]/.test(newPw))) {
      setSaveErr('Mật khẩu mới cần tối thiểu 8 ký tự, gồm cả chữ cái và chữ số.');
      return;
    }

    setSaving(true);
    const profileRes = await updateAccountSettings({
      fullName,
      phone,
      notifyEmail,
      notifySms,
      notifyInApp,
    });
    if (!profileRes.ok) {
      setSaving(false);
      setSaveErr(profileRes.error || 'Không thể lưu cài đặt tài khoản.');
      return;
    }

    if (newPw) {
      const pwRes = await changePassword({ oldPassword: oldPw, newPassword: newPw });
      if (!pwRes.ok) {
        setSaving(false);
        setSaveErr(pwRes.error || 'Mật khẩu hiện tại không đúng.');
        return;
      }
    }

    setSaving(false);
    setDirty(false);
    setOldPw('');
    setNewPw('');
    setSavedMsg(
      newPw
        ? 'Đã lưu thông tin, cập nhật mật khẩu mới và tùy chọn thông báo.'
        : 'Đã lưu thông tin và tùy chọn thông báo.'
    );
  };

  return (
    <div className="mx-auto max-w-[780px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <h1 className="text-[32px] font-bold text-[#0F241D]">Cài đặt tài khoản</h1>
          <p className="mt-1 text-[16px] text-[#51605A]">
            Cập nhật thông tin liên hệ, đổi mật khẩu và kênh nhận thông báo.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[13px] font-semibold ${
            account.emailVerified !== false
              ? 'border-[#1B5E4A]/30 bg-[#E8F2EE] text-[#1B5E4A]'
              : 'border-[#9A3412]/30 bg-[#FDF0EA] text-[#9A3412]'
          }`}
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>{account.emailVerified !== false ? 'Email đã xác thực' : 'Email chưa xác thực'}</span>
        </span>
      </div>

      {savedMsg && (
        <div role="status" aria-live="polite" className="mt-5 rounded-xl border border-[#235699] bg-[#EBF2FB] p-4 text-[15px] font-semibold text-[#235699]">
          {savedMsg}
        </div>
      )}
      {saveErr && (
        <div role="alert" className="mt-5 rounded-xl border border-[#C22E2E] bg-[#FDECEC] p-4 text-[15px] font-semibold text-[#C22E2E]">
          {saveErr}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-6 space-y-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <div className="space-y-4">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Thông tin cá nhân</h2>
          <div>
            <label htmlFor="st-name" className="block text-[14px] font-semibold text-[#0F241D]">
              Họ và tên
            </label>
            <input
              id="st-name"
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setDirty(true);
              }}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>
          <div>
            <label htmlFor="st-phone" className="block text-[14px] font-semibold text-[#0F241D]">
              Số điện thoại
            </label>
            <input
              id="st-phone"
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setDirty(true);
              }}
              className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>
        </div>

        <div className="space-y-4 border-t border-[#D8DFDC] pt-6">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Đổi mật khẩu (tùy chọn)</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="st-oldpw" className="block text-[14px] font-semibold text-[#0F241D]">
                Mật khẩu hiện tại
              </label>
              <input
                id="st-oldpw"
                type="password"
                autoComplete="current-password"
                value={oldPw}
                onChange={(e) => {
                  setOldPw(e.target.value);
                  setDirty(true);
                }}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
            </div>
            <div>
              <label htmlFor="st-newpw" className="block text-[14px] font-semibold text-[#0F241D]">
                Mật khẩu mới
              </label>
              <input
                id="st-newpw"
                type="password"
                autoComplete="new-password"
                value={newPw}
                onChange={(e) => {
                  setNewPw(e.target.value);
                  setDirty(true);
                }}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-[#D8DFDC] pt-6">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Tùy chọn nhận thông báo</h2>
          {[
            { id: 'n-app', label: 'Thông báo trong ứng dụng theo từng bước lớp học', val: notifyInApp, set: setNotifyInApp },
            { id: 'n-email', label: 'Nhận email nhắc mốc thời hạn quan trọng', val: notifyEmail, set: setNotifyEmail },
            { id: 'n-sms', label: 'Nhận tin nhắn khi có lịch dạy thử hoặc chốt lớp', val: notifySms, set: setNotifySms },
          ].map((opt) => (
            <label key={opt.id} className="flex min-h-[44px] cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={opt.val}
                onChange={(e) => {
                  opt.set(e.target.checked);
                  setDirty(true);
                }}
                className="h-5 w-5 accent-[#0F241D]"
              />
              <span className="text-[15px] text-[#0F241D]">{opt.label}</span>
            </label>
          ))}
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-[#D8DFDC] pt-5">
          <button
            type="submit"
            disabled={saving}
            className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-7 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
          >
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
          {dirty && (
            <span className="text-[14px] font-medium text-[#9A3412]">
              Có thay đổi chưa lưu
            </span>
          )}
        </div>
      </form>
    </div>
  );
};

/* ============================================================================
 * PG-12 · XÁC NHẬN SAU DẠY THỬ (BLIND CONFIRMATION)
 * ========================================================================== */
export const PostTrialConfirmationPage: React.FC<{ classId: string }> = ({ classId }) => {
  const { state, submitPostTrialConfirmation, navigate } = useTikTeach();
  const cls =
    state.classes.find((c) => c.id === classId) ||
    state.classes.find((c) => c.status === 'Chờ dạy thử') ||
    state.classes[0];
  const logs = state.trialLogs.filter(
    (l) => l.classId === cls.id && (l.sessionType || 'Dạy thử') === 'Dạy thử'
  );
  const hasTrialLog = logs.length > 0;
  const inConfirmStage = cls.status === 'Chờ dạy thử' || cls.status === 'Chờ xử lý';

  const activeSide: 'parent' | 'tutor' = state.currentRole === 'tutor' ? 'tutor' : 'parent';
  const myConf = activeSide === 'parent' ? cls.parentConfirmation : cls.tutorConfirmation;
  const otherConf = activeSide === 'parent' ? cls.tutorConfirmation : cls.parentConfirmation;

  const reasonOptions =
    activeSide === 'parent'
      ? state.config.parentRejectReasons
      : state.config.tutorRejectReasons;

  const [decision, setDecision] = useState<'Tiếp tục' | 'Không tiếp tục'>('Tiếp tục');
  const [selectedReason, setSelectedReason] = useState('');
  const [otherText, setOtherText] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [evidenceFiles, setEvidenceFiles] = useState<UploadedEvidence[]>([]);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [requiresEvidenceNotice, setRequiresEvidenceNotice] = useState(false);

  const chosenObj = reasonOptions.find((r) => r.label === selectedReason);
  const involvesOtherParty = Boolean(chosenObj?.involvesOtherParty);
  const bothSubmitted = cls.parentConfirmation.submitted && cls.tutorConfirmation.submitted;
  const isClosedAfterTrial = CLOSED_AFTER_TRIAL_STATUSES.has(cls.status);
  const evidenceHours = state.config.evidenceDeadlineHours;

  // Hồ sơ xử lý sau dạy thử của lớp (HĐ16–HĐ22)
  const trialCase =
    (cls.caseId ? state.disputes.find((d) => d.id === cls.caseId) : undefined) ||
    state.disputes.find((d) => d.classId === cls.id && d.caseType === 'Sau dạy thử');
  const caseNeedsEvidence = Boolean(trialCase && trialCase.status === 'Cần bổ sung thông tin');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setError('');
    if (!hasTrialLog) {
      setError('Gia sư chưa cập nhật kết quả buổi dạy thử nên chưa thể xác nhận.');
      return;
    }
    if (decision === 'Không tiếp tục') {
      if (!selectedReason) {
        setError('Vui lòng chọn một lý do trong danh sách.');
        return;
      }
      if (selectedReason === 'Lý do khác' && !otherText.trim()) {
        setError('Vui lòng nhập nội dung lý do khác.');
        return;
      }
      if (involvesOtherParty && evidenceNote.trim() && evidenceNote.trim().length < 8) {
        setError('Mô tả sự việc cần tối thiểu 8 ký tự để quản trị viên có đủ thông tin.');
        return;
      }
    }
    const withEvidence = decision === 'Không tiếp tục' && involvesOtherParty;
    setPending(true);
    const res = await submitPostTrialConfirmation(cls.id, activeSide, {
      decision,
      reason: decision === 'Không tiếp tục' ? selectedReason : undefined,
      otherReasonText:
        decision === 'Không tiếp tục' && selectedReason === 'Lý do khác' ? otherText.trim() : undefined,
      involvesOtherParty: decision === 'Không tiếp tục' ? involvesOtherParty : undefined,
      evidenceNote: withEvidence ? evidenceNote.trim() || undefined : undefined,
      evidenceFileIds: withEvidence ? evidenceFiles.map((f) => f.id) : undefined,
    });
    setPending(false);
    if (!res.ok) {
      setError(res.error || 'Không thể gửi xác nhận sau dạy thử.');
      return;
    }
    setEvidenceFiles([]);
    setRequiresEvidenceNotice(Boolean(res.requiresEvidence));
  };

  return (
    <div className="mx-auto max-w-[900px] px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">
            {cls.code} · Góc nhìn {activeSide === 'parent' ? 'Phụ huynh' : 'Gia sư'}
          </span>
          <h1 className="mt-1 text-[32px] font-bold text-[#0F241D]">
            Xác nhận sau dạy thử — {cls.subject} {cls.grade}
          </h1>
        </div>
        <StatusBadge status={cls.status} />
      </div>

      {/* Trial Log Summary */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)]">
        <h2 className="text-[18px] font-bold text-[#0F241D]">Tóm tắt buổi dạy thử từ nhật ký</h2>
        {!hasTrialLog ? (
          <p className="mt-2 text-[15px] text-[#51605A]">
            Chưa có nhật ký buổi dạy thử. Hai bên chỉ có thể xác nhận sau khi gia sư cập nhật kết quả buổi dạy thử.
          </p>
        ) : (
          <div className="mt-3 space-y-2 text-[15px]">
            <p className="font-mono-tabular text-[13px] text-[#51605A]">
              {formatDateVi(logs[0].sessionDate)} · {logs[0].durationMinutes} phút
            </p>
            <p className="font-semibold text-[#0F241D]">{logs[0].content}</p>
            <p className="text-[#51605A]">{logs[0].tutorComment}</p>
          </div>
        )}
      </section>

      {/* Case requiring evidence (HĐ20–HĐ21) */}
      {myConf.submitted && trialCase && (caseNeedsEvidence || requiresEvidenceNotice) && (
        <section className="space-y-3 rounded-xl border border-[#9A3412]/60 bg-[#FDF0EA] p-6">
          <h2 className="text-[18px] font-bold text-[#9A3412]">Cần bổ sung minh chứng cho hồ sơ xử lý</h2>
          {trialCase.adminRequestNote && (
            <p className="text-[15px] text-[#0F241D]">{trialCase.adminRequestNote}</p>
          )}
          {trialCase.evidenceDeadline && <EvidenceDeadlineNotice deadline={trialCase.evidenceDeadline} />}
          {trialCase.status !== 'Đã giải quyết' && <DisputeSupplementForm dispute={trialCase} />}
        </section>
      )}

      {/* Blind confirmation state */}
      {myConf.submitted ? (
        <section className="space-y-4 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
          <div className="rounded-lg border border-[#1B5E4A]/50 bg-[#E8F2EE]/50 p-4">
            <p className="font-bold text-[#0F241D]">
              Bạn đã gửi xác nhận: {myConf.decision}
            </p>
            {myConf.reason && (
              <p className="mt-1 text-[14px]">
                Lý do: {myConf.reason}
                {myConf.otherReasonText ? ` — ${myConf.otherReasonText}` : ''}
              </p>
            )}
            {myConf.evidenceFileName && (
              <p className="mt-1 text-[14px]">Minh chứng đã gửi: {myConf.evidenceFileName}</p>
            )}
          </div>

          {myConf.decision === 'Không tiếp tục' && trialCase && (
            <div className="rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-4 text-[14px] text-[#0F241D]">
              <p>
                Hồ sơ xử lý <strong>{trialCase.caseType || 'Sau dạy thử'}</strong> · Trạng thái:{' '}
                <strong>{trialCase.status}</strong>
              </p>
              <a
                href="/khieu-nai"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/khieu-nai');
                }}
                className="mt-1 inline-block font-semibold text-[#1B5E4A] underline"
              >
                Theo dõi tiến trình hồ sơ
              </a>
            </div>
          )}

          {!bothSubmitted && !isClosedAfterTrial ? (
            <div className="rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-4 text-[15px] text-[#9A3412]">
              <strong>Đang chờ {activeSide === 'parent' ? 'Gia sư' : 'Phụ huynh'} xác nhận.</strong>{' '}
              Quyết định của mỗi bên sẽ được giữ kín cho đến khi cả hai cùng gửi xong.
            </div>
          ) : (
            <div className="rounded-lg border border-[#235699] bg-[#EBF2FB] p-4 text-[15px] text-[#0F241D]">
              <p className="font-bold text-[#235699]">
                {isClosedAfterTrial
                  ? `Lớp đã khép lại sau dạy thử → Trạng thái: ${cls.status}`
                  : `Cả hai bên đã hoàn tất xác nhận → Lớp chuyển sang: ${cls.status}`}
              </p>
              {otherConf.submitted && (
                <p className="mt-1">
                  Phản hồi bên còn lại: <strong>{otherConf.decision}</strong>
                  {otherConf.reason ? ` (${otherConf.reason})` : ''}
                </p>
              )}
              {cls.settlementDecision && (
                <p className="mt-1">
                  Kết luận của quản trị viên: <strong>{cls.settlementDecision.outcome}</strong>
                  {cls.settlementDecision.note ? ` — ${cls.settlementDecision.note}` : ''}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-3">
                {(cls.status === 'Dạy chính thức' || isClosedAfterTrial) && (
                  <a
                    href="/danh-gia"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/danh-gia');
                    }}
                    className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                  >
                    Đánh giá bên còn lại
                  </a>
                )}
                {cls.status !== 'Dạy chính thức' && (
                  <a
                    href="/khieu-nai"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/khieu-nai');
                    }}
                    className={`tt-press inline-flex min-h-[44px] items-center rounded-lg px-5 text-[14px] font-semibold ${
                      isClosedAfterTrial
                        ? 'border border-[#0F241D] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                        : 'bg-[#0F241D] text-white hover:bg-[#1B5E4A]'
                    }`}
                  >
                    Gửi khiếu nại / theo dõi xử lý
                  </a>
                )}
              </div>
            </div>
          )}
        </section>
      ) : !inConfirmStage ? (
        <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 text-[15px] text-[#0F241D] shadow-[var(--shadow-surface)]">
          <p className="font-bold">Lớp không ở giai đoạn xác nhận sau dạy thử.</p>
          <p className="mt-1 text-[#51605A]">
            Trạng thái hiện tại: {cls.status}.{' '}
            {isClosedAfterTrial
              ? 'Lớp đã khép lại; bạn vẫn có thể đánh giá hoặc theo dõi hồ sơ xử lý.'
              : 'Chức năng này mở khi lớp ở trạng thái Chờ dạy thử hoặc Chờ xử lý.'}
          </p>
        </section>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
          <p className="text-[14px] text-[#51605A]">
            Xác nhận của mỗi bên được bảo mật độc lập cho đến khi cả hai cùng hoàn tất.
          </p>

          <fieldset disabled={pending}>
            <legend className="text-[16px] font-bold text-[#0F241D]">Quyết định của bạn sau dạy thử</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {(['Tiếp tục', 'Không tiếp tục'] as const).map((opt) => (
                <label
                  key={opt}
                  className={`tt-press flex min-h-[48px] cursor-pointer items-center gap-3 rounded-lg border px-4 ${
                    decision === opt ? 'border-[#0F241D] bg-[#E8F2EE]/45' : 'border-[#D8DFDC] hover:bg-[#ECEFED]'
                  }`}
                >
                  <input
                    type="radio"
                    name="pt-decision"
                    checked={decision === opt}
                    onChange={() => setDecision(opt)}
                    className="h-4 w-4 accent-[#0F241D]"
                  />
                  <span className="font-bold text-[#0F241D]">{opt}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {decision === 'Không tiếp tục' && (
            <div className="space-y-4 border-t border-[#D8DFDC] pt-4">
              <fieldset disabled={pending}>
                <legend className="text-[15px] font-bold text-[#0F241D]">
                  Chọn lý do ({activeSide === 'parent' ? 'Dành cho Phụ huynh' : 'Dành cho Gia sư'})
                </legend>
                <div className="mt-2 space-y-2">
                  {[...reasonOptions, { label: 'Lý do khác', involvesOtherParty: false }].map((r) => (
                    <label
                      key={r.label}
                      className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 ${
                        selectedReason === r.label ? 'border-[#0F241D] bg-[#ECEFED]' : 'border-[#D8DFDC] hover:bg-[#ECEFED]/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="pt-reason"
                        checked={selectedReason === r.label}
                        onChange={() => setSelectedReason(r.label)}
                        className="h-4 w-4 accent-[#0F241D]"
                      />
                      <span className="text-[15px] text-[#0F241D]">{r.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {selectedReason === 'Lý do khác' && (
                <div>
                  <label htmlFor="pt-other" className="block text-[14px] font-semibold text-[#0F241D]">
                    Nêu rõ lý do khác
                  </label>
                  <input
                    id="pt-other"
                    type="text"
                    value={otherText}
                    disabled={pending}
                    onChange={(e) => setOtherText(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
                  />
                </div>
              )}

              {involvesOtherParty && (
                <div className="space-y-3 rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-4">
                  <p className="text-[14px] font-bold text-[#9A3412]">
                    Lý do liên quan đến bên còn lại — vui lòng mô tả sự việc và đính kèm minh chứng
                  </p>
                  <p className="text-[13px] text-[#0F241D]">
                    Nếu chưa có minh chứng, bạn vẫn có thể gửi xác nhận và bổ sung sau
                    {evidenceHours ? ` trong vòng ${evidenceHours} giờ` : ' trước hạn hệ thống thông báo'}.
                  </p>
                  <div>
                    <label htmlFor="pt-evnote" className="block text-[14px] font-semibold text-[#0F241D]">
                      Mô tả sự việc cụ thể
                    </label>
                    <textarea
                      id="pt-evnote"
                      rows={3}
                      value={evidenceNote}
                      disabled={pending}
                      onChange={(e) => setEvidenceNote(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] bg-white px-3 py-2 text-[15px]"
                    />
                  </div>
                  <EvidenceUploader
                    inputId="pt-evfile"
                    classId={cls.id}
                    label="Tải lên minh chứng"
                    files={evidenceFiles}
                    onAdd={(f) => setEvidenceFiles((prev) => [...prev, f])}
                    onRemove={(id) => setEvidenceFiles((prev) => prev.filter((f) => f.id !== id))}
                    disabled={pending}
                  />
                </div>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="text-[14px] font-semibold text-[#C22E2E]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending || !hasTrialLog}
            className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-7 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
          >
            {pending ? 'Đang gửi...' : 'Gửi xác nhận sau dạy thử'}
          </button>
        </form>
      )}
    </div>
  );
};

/* ============================================================================
 * PG-20 · TRUNG TÂM THÔNG BÁO
 * ========================================================================== */
export const NotificationsPage: React.FC = () => {
  const {
    state,
    markNotificationRead,
    markAllNotificationsRead,
    navigate,
    wsConnected,
    browserNotiPermission,
    requestBrowserNotificationPermission,
  } = useTikTeach();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const isNotiLoading = usePerceivedLoading([filter], 150);

  const roleNotis = state.notifications.filter((n) =>
    state.currentRole === 'guest' ? true : n.targetRole === state.currentRole
  );
  const shown = filter === 'unread' ? roleNotis.filter((n) => !n.read) : roleNotis;

  const channelLabel = (ch: 'in-app' | 'email' | 'sms') =>
    ch === 'in-app' ? 'Trong ứng dụng' : ch === 'email' ? 'Email' : 'SMS';

  return (
    <div className="mx-auto max-w-[920px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D8DFDC] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[32px] font-bold text-[#0F241D]">Trung tâm thông báo</h1>
            {wsConnected && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#1B5E4A]/30 bg-[#E8F2EE] px-2.5 py-1 text-[12px] font-semibold text-[#1B5E4A]">
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đồng bộ trực tiếp</span>
              </span>
            )}
          </div>
          <p className="mt-1 text-[16px] text-[#51605A]">
            Mỗi thông báo dẫn thẳng tới đúng màn hình cần xử lý và đồng bộ theo tùy chọn kênh của bạn.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {browserNotiPermission !== 'unsupported' && browserNotiPermission !== 'granted' && (
            <button
              type="button"
              onClick={() => void requestBrowserNotificationPermission()}
              className="tt-press min-h-[44px] rounded-lg border border-[#1B5E4A] bg-[#E8F2EE] px-4 text-[14px] font-semibold text-[#0F241D] hover:bg-[#D7E9E2]"
            >
              {browserNotiPermission === 'denied'
                ? 'Thông báo trình duyệt đang tắt'
                : 'Bật thông báo trình duyệt'}
            </button>
          )}
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="tt-press min-h-[44px] rounded-lg border border-[#0F241D] bg-white px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
          >
            Đánh dấu tất cả đã đọc
          </button>
        </div>
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`tt-press min-h-[40px] rounded-lg px-5 text-[14px] font-semibold ${
            filter === 'all' ? 'bg-[#0F241D] text-white' : 'border border-[#D8DFDC] bg-white hover:bg-[#ECEFED]'
          }`}
        >
          Tất cả ({roleNotis.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`tt-press min-h-[40px] rounded-lg px-5 text-[14px] font-semibold ${
            filter === 'unread' ? 'bg-[#0F241D] text-white' : 'border border-[#D8DFDC] bg-white hover:bg-[#ECEFED]'
          }`}
        >
          Chưa đọc ({roleNotis.filter((n) => !n.read).length})
        </button>
      </div>

      <div className="mt-6">
        <StateGuard
          isLoading={isNotiLoading}
          loadingVariant="list"
          skeletonCount={4}
          isEmpty={shown.length === 0}
          emptyTitle="Chưa có thông báo."
        >
          <div className="divide-y divide-[#D8DFDC] overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)]">
            {shown.map((n) => (
              <div
                key={n.id}
                className={`flex flex-wrap items-center justify-between gap-4 p-5 ${
                  n.read ? 'bg-white' : 'bg-[#E8F2EE]/35'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[14px]">
                    <Bell className="h-4 w-4 text-[#1B5E4A]" aria-hidden="true" />
                    <span className="font-semibold text-[#1B5E4A]">{n.actor}</span>
                    {!n.read && <span className="font-bold text-[#0F241D]">· Mới</span>}
                    {n.deadlineText && (
                      <span className="font-mono-tabular font-semibold text-[#9A3412]">
                        · {n.deadlineText}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[17px] font-bold text-[#0F241D]">{n.title}</p>
                  <p className="mt-0.5 text-[15px] text-[#51605A]">
                    Việc cần làm: {n.actionRequired} · {formatDateTimeVi(n.createdAt)}
                  </p>
                  {n.channelsDelivered && n.channelsDelivered.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {n.channelsDelivered.map((ch) => (
                        <span
                          key={ch}
                          className="rounded border border-[#D8DFDC] bg-[#F6F8F7] px-2 py-0.5 text-[12px] font-medium text-[#51605A]"
                        >
                          {channelLabel(ch)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <a
                  href={n.linkTo}
                  onClick={(e) => {
                    e.preventDefault();
                    markNotificationRead(n.id);
                    navigate(n.linkTo);
                  }}
                  className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                >
                  Xử lý ngay
                </a>
              </div>
            ))}
          </div>
        </StateGuard>
      </div>
    </div>
  );
};

/* ============================================================================
 * PG-21 · TIN NHẮN TRONG LỚP
 * ========================================================================== */
export const ClassMessagingPage: React.FC<{ classId: string }> = ({ classId }) => {
  const {
    state,
    sendClassMessage,
    subscribeClassRoom,
    markClassMessagesRead,
    sendTypingStatus,
    typingByClass,
    wsConnected,
    viewSimMode,
  } = useTikTeach();

  const cls =
    state.classes.find((c) => c.id === classId) ||
    state.classes.find((c) => Boolean(c.unlockedAt)) ||
    state.classes[0];

  const isUnlocked = Boolean(cls.unlockedAt) || MESSAGING_OPEN_STATUSES.has(cls.status);
  const classMsgs = state.messages.filter((m) => m.classId === cls.id);
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; url: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const typingTimerRef = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const isMessagesLoading = usePerceivedLoading([classId], 150) || viewSimMode === 'loading';

  const peerTyping = typingByClass[cls.id] || null;

  useEffect(() => {
    if (!isUnlocked) return;
    subscribeClassRoom(cls.id);
  }, [cls.id, isUnlocked, subscribeClassRoom]);

  useEffect(() => {
    if (!isUnlocked || classMsgs.length === 0) return;
    markClassMessagesRead(cls.id);
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [cls.id, isUnlocked, classMsgs.length, markClassMessagesRead]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      if (isUnlocked) sendTypingStatus(cls.id, false);
    };
  }, [cls.id, isUnlocked, sendTypingStatus]);

  const handleTextChange = (val: string) => {
    setText(val);
    if (!isUnlocked) return;
    sendTypingStatus(cls.id, val.trim().length > 0);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      sendTypingStatus(cls.id, false);
    }, 1800);
  };

  const handleAttachmentChange = (file?: File) => {
    if (!file) return;
    setSendError('');
    if (file.size > state.config.maxUploadMb * 1024 * 1024) {
      setSendError(`Tệp đính kèm vượt quá ${state.config.maxUploadMb} MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({ name: file.name, url: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!text.trim() && !attachment) || sending) return;
    if (viewSimMode === 'error') {
      setSendError('Gửi tin nhắn thất bại do mất kết nối tạm thời. Nội dung của bạn vẫn được giữ nguyên.');
      return;
    }
    setSendError('');
    setSending(true);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    sendTypingStatus(cls.id, false);

    const res = await sendClassMessage(cls.id, text.trim(), attachment || undefined);
    setSending(false);
    if (!res.ok) {
      setSendError(res.error || 'Không thể gửi tin nhắn.');
      return;
    }
    setText('');
    setAttachment(null);
  };

  return (
    <div className="mx-auto max-w-[860px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-5">
        <div>
          <span className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">{cls.code}</span>
          <h1 className="mt-1 text-[32px] font-bold text-[#0F241D]">
            Tin nhắn trong lớp — {cls.subject} {cls.grade}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {wsConnected && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#1B5E4A]/30 bg-[#E8F2EE] px-2.5 py-1 text-[12px] font-semibold text-[#1B5E4A]">
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kênh trực tiếp</span>
            </span>
          )}
          <StatusBadge status={cls.status} />
        </div>
      </div>

      {!isUnlocked ? (
        <div className="mt-6 rounded-xl border border-[#9A3412] bg-[#FDF0EA] p-6 text-[#0F241D]">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#9A3412]" aria-hidden="true" />
            <div>
              <h2 className="text-[18px] font-bold text-[#9A3412]">Khung tin nhắn chưa mở</h2>
              <p className="mt-1 text-[15px]">
                Kênh trao đổi trực tiếp trong lớp chỉ mở khi lớp đạt trạng thái Đã mở thông tin trở đi sau khi gia sư hoàn tất phí nhận lớp.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)]">
          <div className="border-b border-[#D8DFDC] bg-[#ECEFED] px-5 py-3 text-[14px] text-[#51605A]">
            Mọi tin nhắn và tài liệu đính kèm trong lớp đều lưu thời điểm gửi và trạng thái đã xem để hai bên đối chiếu khi cần.
          </div>

          <div aria-live="polite" className="max-h-[440px] space-y-4 overflow-y-auto p-5">
            {isMessagesLoading ? (
              <div role="status" aria-busy="true" aria-label="Đang tải tin nhắn lớp" className="space-y-4">
                <span className="sr-only">Đang tải tin nhắn...</span>
                <div className="max-w-[75%] space-y-2 rounded-lg border border-[#D8DFDC] p-4">
                  <div className="tt-editorial-skeleton h-3.5 w-32 rounded" />
                  <div className="tt-editorial-skeleton h-4 w-64 rounded" />
                </div>
                <div className="ml-auto max-w-[75%] space-y-2 rounded-lg border border-[#D8DFDC] p-4">
                  <div className="tt-editorial-skeleton h-3.5 w-28 rounded" />
                  <div className="tt-editorial-skeleton h-4 w-56 rounded" />
                </div>
              </div>
            ) : classMsgs.length === 0 ? (
              <p className="text-[15px] text-[#51605A]">Chưa có tin nhắn nào trong lớp này.</p>
            ) : (
              classMsgs.map((m) => {
                const isOwnSide =
                  (state.currentRole === 'parent' && m.senderRole === 'parent') ||
                  (state.currentRole === 'tutor' && m.senderRole === 'tutor');
                const isSeenByPeer = Boolean(m.readBy && m.readBy.length >= 2);
                return (
                  <div
                    key={m.id}
                    className={`max-w-[85%] rounded-lg border p-4 ${
                      m.senderRole === 'parent'
                        ? 'border-[#D8DFDC] bg-[#ECEFED]'
                        : 'ml-auto border-[#1B5E4A] bg-[#E8F2EE]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 text-[13px] text-[#51605A]">
                      <span className="font-bold text-[#0F241D]">{m.senderName}</span>
                      <span className="font-mono-tabular">{formatDateTimeVi(m.createdAt)}</span>
                    </div>
                    {m.content && <p className="mt-1.5 whitespace-pre-wrap text-[15px] text-[#0F241D]">{m.content}</p>}
                    {m.attachmentUrl && (
                      <div className="mt-2.5 overflow-hidden rounded-lg border border-[#D8DFDC] bg-white p-2">
                        <img
                          src={m.attachmentUrl}
                          alt={m.attachmentName || 'Ảnh tài liệu đính kèm'}
                          className="max-h-56 w-auto rounded object-contain"
                        />
                        {m.attachmentName && (
                          <p className="mt-1 text-[12px] text-[#51605A]">{m.attachmentName}</p>
                        )}
                      </div>
                    )}
                    {m.policyWarning && (
                      <div className="mt-2 flex items-start gap-1.5 rounded border border-[#9A3412]/40 bg-[#FDF0EA] px-2.5 py-1.5 text-[12px] text-[#9A3412]">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{m.policyWarning}</span>
                      </div>
                    )}
                    {isOwnSide && isSeenByPeer && (
                      <div className="mt-1.5 flex items-center justify-end gap-1 text-[12px] font-medium text-[#1B5E4A]">
                        <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Đã xem</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {peerTyping && (
              <div className="text-[13px] italic text-[#51605A]">
                {peerTyping.senderName} đang soạn tin nhắn...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={handleSend} className="border-t border-[#D8DFDC] p-4">
            {sendError && (
              <div role="alert" className="mb-3 rounded-lg border border-[#C22E2E] bg-[#FDECEC] p-3 text-[14px] text-[#C22E2E]">
                {sendError}
              </div>
            )}
            {attachment && (
              <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-2.5">
                <div className="flex items-center gap-3">
                  <img
                    src={attachment.url}
                    alt={attachment.name}
                    className="h-12 w-12 rounded border border-[#D8DFDC] object-cover"
                  />
                  <span className="text-[13px] font-medium text-[#0F241D]">{attachment.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#D8DFDC] bg-white text-[#51605A] hover:text-[#C22E2E]"
                  aria-label="Xóa ảnh đính kèm"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
            <label htmlFor="msg-input" className="block text-[14px] font-semibold text-[#0F241D]">
              Nội dung tin nhắn
            </label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <label
                htmlFor="msg-attachment"
                className="tt-press inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-3.5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                title="Đính kèm ảnh tài liệu"
              >
                <ImagePlus className="h-4 w-4 text-[#1B5E4A]" aria-hidden="true" />
                <span className="hidden sm:inline">Ảnh tài liệu</span>
                <input
                  id="msg-attachment"
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    handleAttachmentChange(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
              <input
                id="msg-input"
                type="text"
                value={text}
                onChange={(e) => handleTextChange(e.target.value)}
                placeholder="Nhập trao đổi về lịch học, tài liệu..."
                className="min-h-[44px] min-w-[200px] flex-1 rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
              <button
                type="submit"
                disabled={sending || (!text.trim() && !attachment)}
                className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{sending ? 'Đang gửi...' : sendError ? 'Gửi lại' : 'Gửi'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * PG-22 · KHIẾU NẠI
 * ========================================================================== */
export const DisputesPage: React.FC = () => {
  const { state, submitDispute } = useTikTeach();
  const partyClasses = state.classes.filter((c) => isClassParty(state, c));
  const [selectedClassId, setSelectedClassId] = useState('');
  const classId = partyClasses.some((c) => c.id === selectedClassId)
    ? selectedClassId
    : partyClasses[0]?.id || '';
  const [category, setCategory] = useState(DISPUTE_CATEGORIES[0]);
  const [caseType, setCaseType] = useState<DisputeCaseType | ''>('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<UploadedEvidence[]>([]);
  const [formError, setFormError] = useState('');
  const [pending, setPending] = useState(false);
  const [submittedOk, setSubmittedOk] = useState(false);
  const isDisputesLoading = usePerceivedLoading([], 170);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setSubmittedOk(false);
    if (!classId) {
      setFormError('Bạn chưa tham gia lớp học nào để gửi khiếu nại.');
      return;
    }
    if (description.trim().length < 10) {
      setFormError('Vui lòng mô tả sự việc tối thiểu 10 ký tự.');
      return;
    }
    setFormError('');
    setPending(true);
    const res = await submitDispute({
      classId,
      category,
      description: description.trim(),
      evidenceFiles: [],
      evidenceFileIds: files.map((f) => f.id),
      caseType: caseType || undefined,
    });
    setPending(false);
    if (!res.ok) {
      setFormError(res.error || 'Không thể gửi khiếu nại.');
      return;
    }
    setDescription('');
    setFiles([]);
    setSubmittedOk(true);
  };

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6 space-y-8">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Khiếu nại và bảo vệ quyền lợi</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Gửi khiếu nại kèm bằng chứng (ảnh tin nhắn, lịch sử cuộc gọi, biên lai, ghi chú buổi học) và theo dõi tiến trình giải quyết.
        </p>
      </div>

      {/* My Disputes List */}
      <section>
        <h2 className="text-[20px] font-bold text-[#0F241D]">Khiếu nại và hồ sơ xử lý của tôi</h2>
        <div className="mt-4">
          <StateGuard
            isLoading={isDisputesLoading}
            loadingVariant="list"
            skeletonCount={2}
            isEmpty={state.disputes.length === 0}
            emptyTitle="Chưa có khiếu nại nào."
          >
            <div className="space-y-4">
              {state.disputes.map((d) => (
                <DisputeCard key={d.id} dispute={d} />
              ))}
            </div>
          </StateGuard>
        </div>
      </section>

      {/* New Dispute Form */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <h2 className="text-[20px] font-bold text-[#0F241D]">Tạo khiếu nại mới</h2>
        {partyClasses.length === 0 ? (
          <p className="mt-3 text-[15px] text-[#51605A]">
            Bạn chỉ có thể gửi khiếu nại cho lớp học mà mình tham gia. Hiện chưa có lớp phù hợp.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {submittedOk && (
              <div role="status" className="flex items-center gap-2 rounded-lg border border-[#235699] bg-[#EBF2FB] p-3 text-[14px] font-semibold text-[#235699]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Đã gửi khiếu nại. Quản trị viên sẽ đánh giá minh chứng và phản hồi.</span>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="dsp-cls" className="block text-[14px] font-semibold text-[#0F241D]">
                  Lớp liên quan
                </label>
                <select
                  id="dsp-cls"
                  value={classId}
                  disabled={pending}
                  onChange={(e) => {
                    setSelectedClassId(e.target.value);
                    // Minh chứng gắn với lớp đã chọn khi tải lên
                    setFiles([]);
                  }}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                >
                  {partyClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.subject} {c.grade} ({c.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="dsp-type" className="block text-[14px] font-semibold text-[#0F241D]">
                  Loại hồ sơ
                </label>
                <select
                  id="dsp-type"
                  value={caseType}
                  disabled={pending}
                  onChange={(e) => setCaseType(e.target.value as DisputeCaseType | '')}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                >
                  <option value="">Tự động theo trạng thái lớp</option>
                  {DISPUTE_CASE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="dsp-cat" className="block text-[14px] font-semibold text-[#0F241D]">
                  Loại vấn đề
                </label>
                <select
                  id="dsp-cat"
                  value={category}
                  disabled={pending}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                >
                  {DISPUTE_CATEGORIES.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="dsp-desc" className="block text-[14px] font-semibold text-[#0F241D]">
                Mô tả chi tiết sự việc (bắt buộc)
              </label>
              <textarea
                id="dsp-desc"
                rows={3}
                value={description}
                disabled={pending}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]"
              />
            </div>

            <EvidenceUploader
              inputId="dsp-ev"
              classId={classId}
              label="Tải bằng chứng (ảnh tin nhắn, lịch sử cuộc gọi, biên lai, ghi chú buổi học)"
              files={files}
              onAdd={(f) => setFiles((prev) => [...prev, f])}
              onRemove={(id) => setFiles((prev) => prev.filter((f) => f.id !== id))}
              disabled={pending}
            />

            {formError && (
              <p role="alert" className="text-[14px] font-semibold text-[#C22E2E]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
            >
              {pending ? 'Đang gửi...' : 'Gửi khiếu nại'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
};

/* ============================================================================
 * PG-23 · ĐÁNH GIÁ VÀ ĐIỂM UY TÍN
 * ========================================================================== */
export const RatingsAndReputationPage: React.FC = () => {
  const { state, submitReview } = useTikTeach();
  const viewerAccountId = getViewerAccountId(state);

  // Cờ nhật ký theo lớp: có buổi dạy thử / có buổi chính thức đã được phụ huynh xác nhận
  const logFlags = new Map<string, { trial: boolean; confirmedOfficial: boolean }>();
  for (const l of state.trialLogs) {
    const flags = logFlags.get(l.classId) || { trial: false, confirmedOfficial: false };
    if ((l.sessionType || 'Dạy thử') === 'Dạy thử') flags.trial = true;
    if (l.sessionType === 'Chính thức' && l.parentConfirmation === 'Đã xác nhận') flags.confirmedOfficial = true;
    logFlags.set(l.classId, flags);
  }
  const reviewedKeys = new Set(
    state.reviews
      .filter((r) => viewerAccountId && r.fromAccountId === viewerAccountId && r.stage)
      .map((r) => `${r.classId}|${r.stage}`)
  );
  const reviewable = state.classes
    .filter((c) => isClassParty(state, c))
    .map((c) => ({
      cls: c,
      stages: getAllowedReviewStages(c, logFlags).filter((s) => !reviewedKeys.has(`${c.id}|${s}`)),
    }))
    .filter((x) => x.stages.length > 0);

  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStage, setSelectedStage] = useState<ReviewStage | ''>('');
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedOk, setSubmittedOk] = useState(false);

  const current = reviewable.find((x) => x.cls.id === selectedClassId) || reviewable[0];
  const currentStages = current?.stages || [];
  const stage: ReviewStage | undefined =
    selectedStage && currentStages.includes(selectedStage)
      ? selectedStage
      : currentStages[currentStages.length - 1];

  const activeAccount =
    state.accounts.find((a) => a.id === viewerAccountId) || state.accounts[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setSubmittedOk(false);
    setFormError('');
    if (!current || !stage) {
      setFormError('Vui lòng chọn lớp và giai đoạn đánh giá.');
      return;
    }
    if (!comment.trim()) {
      setFormError('Vui lòng nhập nhận xét chi tiết.');
      return;
    }
    setPending(true);
    const res = await submitReview({ classId: current.cls.id, rating, comment: comment.trim(), stage });
    setPending(false);
    if (!res.ok) {
      setFormError(res.error || 'Không thể gửi đánh giá.');
      return;
    }
    setComment('');
    setSelectedStage('');
    setSubmittedOk(true);
  };

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6 space-y-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Đánh giá và điểm uy tín</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Đánh giá bên còn lại theo từng giai đoạn: sau dạy thử, sau khi học chính thức, hoặc sau khi lớp bị hủy / kết thúc sau dạy thử.
        </p>
      </div>

      {/* My Reputation Breakdown */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="tt-caption text-[#51605A]">Điểm uy tín của bạn ({activeAccount.fullName})</p>
            <p className="font-display tabular-nums mt-1 text-[38px] font-bold leading-none text-[#C84B28]">
              {activeAccount.reputationScore}<span className="text-[20px] font-normal text-[#51605A]">/100</span>
            </p>
          </div>
          <span className="rounded-md border border-[#235699] bg-[#EBF2FB] px-3 py-1 text-[14px] font-semibold text-[#235699]">
            Trạng thái tài khoản: {activeAccount.restriction}
          </span>
        </div>
        <div className="mt-4 border-t border-[#D8DFDC] pt-4">
          <p className="text-[14px] font-bold text-[#0F241D]">Các yếu tố cấu thành điểm uy tín:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-[#51605A]">
            {activeAccount.reputationFactors.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Rating Form */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <h2 className="font-display text-[21px] font-bold text-[#0F241D]">Đánh giá lớp đủ điều kiện</h2>
        {submittedOk && (
          <div role="status" className="mt-4 flex items-center gap-2 rounded-lg border border-[#235699] bg-[#EBF2FB] p-3 text-[14px] font-semibold text-[#235699]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Đã gửi đánh giá thành công.</span>
          </div>
        )}
        {!current ? (
          <p className="mt-3 text-[15px] text-[#51605A]">
            Chưa có lớp nào đang chờ bạn đánh giá. Mỗi giai đoạn (sau dạy thử, sau khi học chính thức, sau khi hủy lớp) mở khi lớp đạt điều kiện và chỉ được đánh giá một lần.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rv-cls" className="block text-[14px] font-semibold text-[#0F241D]">
                  Chọn lớp học
                </label>
                <select
                  id="rv-cls"
                  value={current.cls.id}
                  disabled={pending}
                  onChange={(e) => {
                    setSelectedClassId(e.target.value);
                    setSelectedStage('');
                  }}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                >
                  {reviewable.map(({ cls: c }) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.subject} {c.grade} ({c.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rv-stage" className="block text-[14px] font-semibold text-[#0F241D]">
                  Giai đoạn đánh giá
                </label>
                <select
                  id="rv-stage"
                  value={stage}
                  disabled={pending}
                  onChange={(e) => setSelectedStage(e.target.value as ReviewStage)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                >
                  {currentStages.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <fieldset disabled={pending}>
              <legend className="text-[14px] font-semibold text-[#0F241D]">Chấm điểm từ 1 đến 5 sao</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <label
                    key={star}
                    className={`tt-press inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border px-4 text-[14px] font-semibold ${
                      rating === star ? 'border-[#0F241D] bg-[#E8F2EE]' : 'border-[#D8DFDC] hover:bg-[#ECEFED]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="star-rating"
                      value={star}
                      checked={rating === star}
                      onChange={() => setRating(star)}
                      className="h-4 w-4 accent-[#0F241D]"
                    />
                    <span>{star} sao</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="rv-comment" className="block text-[14px] font-semibold text-[#0F241D]">
                Nhận xét chi tiết
              </label>
              <textarea
                id="rv-comment"
                rows={3}
                value={comment}
                disabled={pending}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Chia sẻ trải nghiệm giảng dạy và phối hợp trong lớp..."
                className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px]"
              />
            </div>

            {formError && (
              <p role="alert" className="text-[14px] font-semibold text-[#C22E2E]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
            >
              {pending ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </form>
        )}
      </section>

      {/* Review History */}
      <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <h2 className="font-display text-[21px] font-bold text-[#0F241D]">Lịch sử đánh giá</h2>
        <div className="mt-4 space-y-3">
          {state.reviews.length === 0 && (
            <p className="text-[15px] text-[#51605A]">Chưa có đánh giá nào.</p>
          )}
          {state.reviews.map((rev) => (
            <div key={rev.id} className="rounded-lg border border-[#D8DFDC] bg-[#ECEFED] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-[#0F241D]">
                  {rev.fromName} đánh giá {rev.targetName} · {rev.classTitle}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {rev.stage && (
                    <span className="rounded-md border border-[#D8DFDC] bg-white px-2 py-0.5 text-[13px] font-semibold text-[#51605A]">
                      {rev.stage}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#F0C4B4] bg-[#FDF0EA] px-2 py-0.5 font-mono-tabular text-[13px] font-bold text-[#9A3412]">
                    <Star className="h-4 w-4 fill-[#E0633C] text-[#C84B28]" aria-hidden="true" />
                    <span>{rev.rating}/5</span>
                  </span>
                </div>
              </div>
              <p className="mt-1.5 text-[15px] text-[#0F241D]">{rev.comment}</p>
              <p className="mt-1 font-mono-tabular text-[12px] text-[#51605A]">{formatDateTimeVi(rev.createdAt)}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * PG-34 · TRANG LỖI, KHÔNG CÓ QUYỀN, BẢO TRÌ
 * ========================================================================== */
export const SystemStatusErrorPage: React.FC<{
  code: '403' | '404' | '500' | 'bao-tri';
}> = ({ code }) => {
  const { state, navigate } = useTikTeach();
  const homePath =
    state.currentRole === 'parent'
      ? '/phu-huynh/bai-dang'
      : state.currentRole === 'tutor'
      ? '/gia-su/lop-cua-toi'
      : state.currentRole === 'admin'
      ? '/quan-tri'
      : '/';

  const content =
    code === '403'
      ? {
          tag: 'Mã 403 · Không có quyền truy cập',
          title: 'Bạn chưa có quyền mở trang này',
          desc: 'Trang bạn vừa truy cập dành cho vai trò khác hoặc yêu cầu đăng nhập đúng tài khoản.',
          next: 'Kiểm tra lại vai trò đang sử dụng hoặc quay về màn hình chính của bạn.',
        }
      : code === '500'
      ? {
          tag: 'Mã 500 · Gián đoạn tạm thời',
          title: 'Hệ thống đang gặp sự cố xử lý',
          desc: 'Yêu cầu của bạn tạm thời chưa thể hoàn tất. Dữ liệu đã lưu của bạn vẫn an toàn.',
          next: 'Vui lòng tải lại trang hoặc quay về bảng điều khiển sau ít phút.',
        }
      : code === 'bao-tri'
      ? {
          tag: 'Bảo trì có kế hoạch',
          title: 'TikTeach đang nâng cấp hệ thống định kỳ',
          desc: 'Hệ thống tạm ngưng tiếp nhận thao tác mới để bảo đảm độ ổn định dữ liệu.',
          next: 'Thời điểm dự kiến mở lại: 02:30 ngày 01/12/2026 (giờ Việt Nam).',
        }
      : {
          tag: 'Mã 404 · Không tìm thấy trang',
          title: 'Đường dẫn này không tồn tại hoặc đã được thay đổi',
          desc: 'Liên kết lớp học hoặc trang bạn đang tìm có thể đã hết hạn hoặc bị gõ nhầm.',
          next: 'Hãy quay về trang chủ hoặc danh sách lớp đang tuyển.',
        };

  return (
    <div className="mx-auto max-w-[680px] px-4 py-16 sm:px-6">
      <div className="rounded-xl border border-[#0F241D] bg-white p-8 shadow-[var(--shadow-surface)]">
        <p className="inline-flex items-center gap-2 font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <span>{content.tag}</span>
        </p>
        <h1 className="mt-3 text-[32px] font-bold leading-tight text-[#0F241D]">
          {content.title}
        </h1>
        <p className="mt-3 text-[16px] text-[#51605A]">{content.desc}</p>
        <p className="mt-2 text-[16px] font-semibold text-[#0F241D]">{content.next}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={homePath}
            onClick={(e) => {
              e.preventDefault();
              navigate(homePath);
            }}
            className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
          >
            Về trang phù hợp với vai trò
          </a>
          <a
            href="/lop-hoc"
            onClick={(e) => {
              e.preventDefault();
              navigate('/lop-hoc');
            }}
            className="tt-press inline-flex min-h-[44px] items-center rounded-lg border border-[#0F241D] px-6 text-[15px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
          >
            Tìm lớp học
          </a>
        </div>
      </div>
    </div>
  );
};
