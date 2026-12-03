import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import { IMAGE_ASSETS } from '../data/seedData';
import { useTikTeach } from '../store/TikTeachContext';
import {
  AccountRestriction,
  ModerationStatus,
  OcrStatus,
  RefundMode,
  SettlementOutcome,
  SystemConfig,
  TikTeachState,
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
  exportCsv,
  formatDateTimeVi,
  formatDateVi,
  formatNumberVi,
  formatVnd,
  getCountdownInfo,
} from '../utils/format';

/* ============================================================================
 * TIỆN ÍCH DÙNG CHUNG CHO CÁC TRANG QUẢN TRỊ
 * ========================================================================== */
const fileUrl = (id: string) => `/api/files/${encodeURIComponent(id)}`;

const InlineError: React.FC<{ message: string }> = ({ message }) =>
  message ? (
    <div
      role="alert"
      className="rounded-lg border border-[#C22E2E] bg-[#FDECEC] p-3 text-[14px] font-semibold text-[#C22E2E]"
    >
      {message}
    </div>
  ) : null;

interface FileLinkItem {
  id: string;
  label: string;
}

/** Nhãn minh chứng: tên tệp thật + người tải + dung lượng (server gửi kèm evidenceFiles cho QTV) */
const buildEvidenceLabeler = (state: TikTeachState) => {
  const fileById = new Map((state.evidenceFiles || []).map((f) => [f.id, f]));
  const nameByAccount = new Map(state.accounts.map((a) => [a.id, a.fullName]));
  return (id: string, fallback: string): string => {
    const f = fileById.get(id);
    if (!f) return fallback;
    const who = nameByAccount.get(f.uploaderAccountId);
    return `${f.fileName}${who ? ` · ${who}` : ''} · ${formatBytes(f.sizeBytes)}`;
  };
};

const FileLinkList: React.FC<{ files: FileLinkItem[]; emptyText: string }> = ({ files, emptyText }) =>
  files.length === 0 ? (
    <p className="mt-1 text-[14px] text-[#51605A]">{emptyText}</p>
  ) : (
    <ul className="mt-2 flex flex-wrap gap-2">
      {files.map((f) => (
        <li key={f.id}>
          <a
            href={fileUrl(f.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D8DFDC] bg-[#ECEFED] px-3 py-1.5 text-[14px] font-medium text-[#1B5E4A] underline-offset-4 hover:underline"
          >
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{f.label}</span>
          </a>
        </li>
      ))}
    </ul>
  );

const TimelineList: React.FC<{ items: { at: string; actor: string; label: string }[] }> = ({ items }) =>
  items.length === 0 ? (
    <p className="mt-1 text-[14px] text-[#51605A]">Chưa có mốc xử lý nào.</p>
  ) : (
    <ol className="mt-2 space-y-2 border-l-2 border-[#D8DFDC] pl-4 text-[14px]">
      {items.map((item, idx) => (
        <li key={`${item.at}-${idx}`}>
          <p className="font-medium text-[#0F241D]">{item.label}</p>
          <p className="font-mono-tabular text-[13px] text-[#51605A]">
            {item.actor} · {formatDateTimeVi(item.at)}
          </p>
        </li>
      ))}
    </ol>
  );

const MODERATION_BADGE: Record<ModerationStatus, string> = {
  'Chờ duyệt': 'border-[#9A3412] bg-[#FDF0EA] text-[#9A3412]',
  'Yêu cầu sửa': 'border-[#9A3412] bg-[#FDF0EA] text-[#9A3412]',
  'Đã duyệt': 'border-[#235699] bg-[#EBF2FB] text-[#235699]',
  'Từ chối': 'border-[#C22E2E] bg-[#FDECEC] text-[#C22E2E]',
  'Bị chặn': 'border-[#C22E2E] bg-[#FDECEC] text-[#C22E2E]',
};

/** 2.2.2 HĐ7: chỉ hai trạng thái này được QTV thẩm định */
const OCR_REVIEWABLE = new Set<OcrStatus>(['Chờ thẩm định', 'Chuyển kiểm duyệt thủ công']);

/** Giá trị mặc định phía máy chủ (server/workflow.ts DEFAULT_CONFIG_EXTRAS) khi cấu hình chưa đặt */
const CONFIG_DEFAULTS = {
  placementFeeRate: 0.3,
  maxApplicants: 5,
  applicationWindowHours: 72,
  offerResponseHours: 12,
  evidenceDeadlineHours: 72,
  rankWeightMatch: 0.7,
} as const;

const formatBytes = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/* ============================================================================
 * PG-24 · TỔNG QUAN QUẢN TRỊ
 * ========================================================================== */
export const AdminDashboardPage: React.FC = () => {
  const { state, navigate } = useTikTeach();
  const isLoading = usePerceivedLoading([], 160);

  const pendingPosts = state.classes.filter((c) => c.moderationStatus === 'Chờ duyệt');
  const urgentPostsCount = pendingPosts.filter((c) => getCountdownInfo(c.approvalDeadline).isUrgent).length;
  const pendingOcrTutors = state.tutors.filter((t) => OCR_REVIEWABLE.has(t.ocrStatus));
  const pendingPostTrial = state.classes.filter((c) => c.status === 'Chờ xử lý');
  const openDisputes = state.disputes.filter((d) => d.status !== 'Đã giải quyết');

  const queueCards = [
    {
      title: 'Bài chờ duyệt',
      count: pendingPosts.length,
      sub: urgentPostsCount > 0 ? `${urgentPostsCount} bài sắp quá hạn dưới 4 giờ` : 'Tất cả trong hạn 24 giờ',
      urgent: urgentPostsCount > 0,
      to: '/quan-tri/bai-dang',
      cta: 'Mở hàng chờ duyệt bài',
    },
    {
      title: 'Hồ sơ gia sư chờ thẩm định',
      count: pendingOcrTutors.length,
      sub: 'Chờ thẩm định hoặc kiểm duyệt OCR thủ công',
      urgent: pendingOcrTutors.length > 0,
      to: '/quan-tri/ho-so',
      cta: 'Đối chiếu hồ sơ',
    },
    {
      title: 'Lớp chờ xử lý sau dạy thử',
      count: pendingPostTrial.length,
      sub: 'Cần kết luận hoàn tiền / hủy / mở lại',
      urgent: pendingPostTrial.length > 0,
      to: '/quan-tri/sau-day-thu',
      cta: 'Xử lý sau dạy thử',
    },
    {
      title: 'Khiếu nại đang mở',
      count: openDisputes.length,
      sub: 'Đang mở hoặc chờ bổ sung minh chứng',
      urgent: openDisputes.length > 0,
      to: '/quan-tri/khieu-nai',
      cta: 'Xem khiếu nại',
    },
  ];

  const recentLogs = state.auditLogs.slice(0, 6);

  return (
    <div className="space-y-8">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Tổng quan vận hành quản trị</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Theo dõi bốn hàng chờ ưu tiên, kiểm soát thời hạn SLA và hoạt động hệ thống gần đây.
        </p>
      </div>

      {/* Banner IMG-10 */}
      <div className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-gradient-to-r from-[#F6F8F7] via-white to-[#FDF0EA]/50 shadow-[var(--shadow-surface)]">
        <div className="grid items-center md:grid-cols-12">
          <div className="p-6 md:col-span-7">
            <p className="tt-kicker text-[#C84B28]">Vận hành &amp; Kiểm duyệt TikTeach</p>
            <h2 className="font-display mt-1 text-[24px] font-bold leading-snug text-[#0F241D]">
              Mọi tác vụ nhạy cảm đều được lưu vết kiểm toán
            </h2>
            <p className="mt-2 text-[15px] text-[#51605A]">
              Mở ảnh căn cước (POL30), đổi cấu hình phí (NFR-06) hay quyết định sau dạy thử (POL23) đều bắt buộc ghi lý do và người thực hiện.
            </p>
          </div>
          <div className="md:col-span-5">
            <ResilientImage
              src={IMAGE_ASSETS.operationsTeam}
              alt="Đội ngũ vận hành và kiểm duyệt TikTeach"
              width={960}
              height={200}
              className="h-[180px] w-full object-cover"
            />
          </div>
        </div>
      </div>

      <StateGuard
        isLoading={isLoading}
        loadingVariant="list"
        skeletonCount={4}
        isEmpty={false}
        emptyTitle="Không có mục nào cần xử lý."
      >
        {/* 4 Queue Cards */}
        <section aria-label="Hàng chờ xử lý">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {queueCards.map((card) => (
              <div
                key={card.to}
                className={`tt-surface-card flex flex-col justify-between rounded-xl border p-5 ${
                  card.urgent ? 'border-[#F0C4B4] bg-[#FDF0EA]/35' : 'border-[#D8DFDC] bg-white'
                }`}
              >
                <div>
                  <p className="text-[14px] font-semibold text-[#51605A]">{card.title}</p>
                  <p
                    className={`mt-2 font-mono-tabular text-[36px] font-bold leading-none ${
                      card.urgent ? 'text-[#C84B28]' : 'text-[#0F241D]'
                    }`}
                  >
                    {formatNumberVi(card.count)}
                  </p>
                  <p
                    className={`mt-3 text-[14px] font-medium ${
                      card.urgent ? 'text-[#9A3412]' : 'text-[#51605A]'
                    }`}
                  >
                    {card.sub}
                  </p>
                </div>
                <a
                  href={card.to}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(card.to);
                  }}
                  className="tt-press mt-5 inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#0F241D] bg-white px-4 text-[14px] font-semibold text-[#0F241D] hover:bg-[#0F241D] hover:text-white"
                >
                  {card.cta}
                </a>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Activity List */}
        <section className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8DFDC] pb-4">
            <h2 className="text-[20px] font-bold text-[#0F241D]">Hoạt động hệ thống gần đây</h2>
            <a
              href="/quan-tri/nhat-ky"
              onClick={(e) => {
                e.preventDefault();
                navigate('/quan-tri/nhat-ky');
              }}
              className="text-[14px] font-semibold text-[#1B5E4A] underline-offset-4 hover:underline"
            >
              Xem toàn bộ nhật ký
            </a>
          </div>

          {recentLogs.length === 0 ? (
            <p className="py-6 text-[16px] text-[#51605A]">Không có mục nào cần xử lý.</p>
          ) : (
            <ul className="divide-y divide-[#D8DFDC]">
              {recentLogs.map((log) => (
                <li key={log.id} className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-[15px] font-semibold text-[#0F241D]">
                      {log.action} · <span className="text-[#1B5E4A]">{log.target}</span>
                    </p>
                    <p className="text-[14px] text-[#51605A]">
                      {log.actor} ({log.actorRole}) — {log.detail}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[14px] text-[#51605A]">
                    {formatDateTimeVi(log.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </StateGuard>
    </div>
  );
};

/* ============================================================================
 * PG-25 · DUYỆT BÀI ĐĂNG PHỤ HUYNH
 * ========================================================================== */
type ModerationModalAction = 'Yêu cầu sửa' | 'Từ chối' | 'Chặn vi phạm';

const MODERATION_MODAL_COPY: Record<ModerationModalAction, { title: string; consequence: string }> = {
  'Yêu cầu sửa': {
    title: 'Yêu cầu phụ huynh sửa bài đăng',
    consequence: 'Bài đăng tạm giữ, phụ huynh nhận thông báo kèm lý do để chỉnh sửa và gửi lại (bản sửa mới).',
  },
  'Từ chối': {
    title: 'Từ chối bài đăng',
    consequence: 'Bài đăng chuyển sang trạng thái Đã hủy và không hiển thị cho gia sư.',
  },
  'Chặn vi phạm': {
    title: 'Chặn bài đăng vi phạm (POL36)',
    consequence:
      'Bài đăng bị chặn, tài khoản phụ huynh bị áp dụng mức hạn chế đã chọn, ghi hồ sơ vi phạm, trừ điểm uy tín và lưu vết kiểm toán.',
  },
};

export const AdminModeratePostsPage: React.FC = () => {
  const { state, moderateClassPost } = useTikTeach();
  const [filterMode, setFilterMode] = useState<'queue' | 'all'>('queue');
  const [sortKey, setSortKey] = useState<'deadline' | 'created'>('deadline');
  const [sortAsc, setSortAsc] = useState(true);
  const isPostsLoading = usePerceivedLoading([filterMode], 160);
  const [selectedId, setSelectedId] = useState<string>(
    () => state.classes.find((c) => c.moderationStatus === 'Chờ duyệt')?.id || state.classes[0]?.id || ''
  );

  const [modalAction, setModalAction] = useState<null | ModerationModalAction>(null);
  const [warnLevel, setWarnLevel] = useState<AccountRestriction>('Cảnh báo');
  const [pending, setPending] = useState(false);
  const [actionErr, setActionErr] = useState('');

  const rows = useMemo(() => {
    const base = state.classes.filter((c) =>
      filterMode === 'queue'
        ? c.moderationStatus === 'Chờ duyệt' || c.moderationStatus === 'Yêu cầu sửa'
        : true
    );
    return [...base].sort((a, b) => {
      const timeA = new Date(sortKey === 'deadline' ? a.approvalDeadline : a.createdAt).getTime();
      const timeB = new Date(sortKey === 'deadline' ? b.approvalDeadline : b.createdAt).getTime();
      return sortAsc ? timeA - timeB : timeB - timeA;
    });
  }, [state.classes, filterMode, sortKey, sortAsc]);

  const activeClass = state.classes.find((c) => c.id === selectedId) || rows[0];
  const canModerate = activeClass?.moderationStatus === 'Chờ duyệt';
  const moderationHistory = activeClass?.moderationHistory ? [...activeClass.moderationHistory].reverse() : [];

  const runModeration = async (action: 'Đã duyệt' | ModerationModalAction, reason: string) => {
    if (!activeClass || pending) return;
    setPending(true);
    setActionErr('');
    const res = await moderateClassPost(
      activeClass.id,
      action,
      reason,
      action === 'Chặn vi phạm' ? warnLevel : undefined
    );
    setPending(false);
    if (!res.ok) {
      setActionErr(res.error || 'Không thể cập nhật kiểm duyệt, vui lòng thử lại.');
      return;
    }
    setModalAction(null);
  };

  const openModal = (action: ModerationModalAction) => {
    setActionErr('');
    setModalAction(action);
  };

  const toggleSort = (key: 'deadline' | 'created') => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8DFDC] pb-5">
        <div>
          <h1 className="text-[32px] font-bold text-[#0F241D]">Duyệt bài đăng phụ huynh</h1>
          <p className="mt-1 text-[16px] text-[#51605A]">
            Kiểm tra nội dung theo POL01, POL02 (không chứa SĐT/mạng xã hội) và xử lý trong thời hạn 24 giờ.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFilterMode('queue')}
            className={`tt-press min-h-[44px] rounded-lg px-4 text-[14px] font-semibold ${
              filterMode === 'queue'
                ? 'bg-[#0F241D] text-white'
                : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
            }`}
          >
            Hàng chờ cần duyệt
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`tt-press min-h-[44px] rounded-lg px-4 text-[14px] font-semibold ${
              filterMode === 'all'
                ? 'bg-[#0F241D] text-white'
                : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
            }`}
          >
            Tất cả bài đăng
          </button>
        </div>
      </div>

      <StateGuard
        isLoading={isPostsLoading}
        loadingVariant="table"
        skeletonCount={5}
        isEmpty={rows.length === 0}
        emptyTitle="Không có bài đăng nào trong hàng chờ kiểm duyệt."
      >
        <div className="grid gap-6 xl:grid-cols-12">
          {/* Table */}
          <div className="overflow-x-auto rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)] xl:col-span-7">
            <table className="w-full border-collapse text-left text-[14px]">
              <thead className="border-b border-[#D8DFDC] bg-[#ECEFED] text-[#0F241D]">
                <tr>
                  <th className="px-4 py-3 font-bold">Mã &amp; Môn lớp</th>
                  <th className="px-4 py-3 font-bold">
                    <button
                      type="button"
                      onClick={() => toggleSort('created')}
                      className="inline-flex items-center gap-1 font-bold hover:text-[#1B5E4A]"
                    >
                      <span>Ngày đăng</span>
                      <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-bold">
                    <button
                      type="button"
                      onClick={() => toggleSort('deadline')}
                      className="inline-flex items-center gap-1 font-bold hover:text-[#1B5E4A]"
                    >
                      <span>Hạn duyệt 24h</span>
                      <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-bold">Kiểm duyệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8DFDC]">
                {rows.map((cls) => {
                  const selected = activeClass?.id === cls.id;
                  return (
                    <tr
                      key={cls.id}
                      className={selected ? 'bg-[#E8F2EE]/45' : 'hover:bg-[#ECEFED]/60'}
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(cls.id);
                            setActionErr('');
                          }}
                          className="text-left"
                        >
                          <p className="font-mono-tabular font-bold text-[#0F241D]">{cls.code}</p>
                          <p className="text-[14px] font-semibold text-[#1B5E4A]">
                            {cls.subject} {cls.grade} — {cls.district}
                          </p>
                          <p className="text-[14px] text-[#51605A]">{cls.parentName}</p>
                        </button>
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-[#51605A]">
                        {formatDateVi(cls.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <DeadlineText deadlineIso={cls.approvalDeadline} />
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-md border px-2.5 py-1 text-[13px] font-semibold ${
                            MODERATION_BADGE[cls.moderationStatus]
                          }`}
                        >
                          {cls.moderationStatus}
                        </span>
                        {cls.autoCheck && !cls.autoCheck.passed && (
                          <p className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-[#C22E2E]">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            {cls.autoCheck.flags.length} cờ từ khóa
                          </p>
                        )}
                        {(cls.revision || 1) > 1 && (
                          <p className="text-[12px] text-[#51605A]">Bản sửa #{cls.revision}</p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Detail Inspection & Moderation Actions */}
          <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] xl:col-span-5">
            {activeClass ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D8DFDC] pb-4">
                  <div>
                    <p className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">{activeClass.code}</p>
                    <h2 className="text-[22px] font-bold text-[#0F241D]">
                      {activeClass.subject} {activeClass.grade} — {activeClass.district}
                    </h2>
                    <p className="mt-1 text-[14px] text-[#51605A]">
                      Phụ huynh: {activeClass.parentName} · {activeClass.mode}
                    </p>
                  </div>
                  <StatusBadge status={activeClass.status} />
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-lg bg-[#ECEFED] p-4 text-[14px]">
                  <div>
                    <dt className="text-[#51605A]">Học phí đề xuất</dt>
                    <dd className="font-mono-tabular font-bold text-[#0F241D]">
                      {formatVnd(activeClass.feePerSession)}/buổi
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#51605A]">Số buổi / tuần</dt>
                    <dd className="font-mono-tabular font-bold text-[#0F241D]">
                      {activeClass.sessionsPerWeek} buổi
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-[#51605A]">Lịch học dự kiến</dt>
                    <dd className="font-semibold text-[#0F241D]">{activeClass.scheduleText}</dd>
                  </div>
                </dl>

                <div>
                  <h3 className="text-[14px] font-bold text-[#0F241D]">Yêu cầu với gia sư</h3>
                  <p className="mt-1 text-[15px] text-[#0F241D]">{activeClass.requirements}</p>
                </div>

                <div>
                  <h3 className="text-[14px] font-bold text-[#0F241D]">Ghi chú học sinh</h3>
                  <p className="mt-1 text-[15px] text-[#51605A]">
                    {activeClass.studentNote || 'Không có ghi chú thêm.'}
                  </p>
                </div>

                {activeClass.moderationReason && (
                  <div className="rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3 text-[14px] text-[#9A3412]">
                    <strong>Phản hồi kiểm duyệt trước đó:</strong> {activeClass.moderationReason}
                  </div>
                )}

                {/* HĐ7 (2.2.1): kết quả quét từ khóa tự động */}
                {activeClass.autoCheck ? (
                  <div
                    className={`rounded-lg border p-3 text-[14px] ${
                      activeClass.autoCheck.passed
                        ? 'border-[#235699] bg-[#EBF2FB] text-[#235699]'
                        : 'border-[#C22E2E] bg-[#FDECEC] text-[#C22E2E]'
                    }`}
                  >
                    <p className="font-bold">
                      Kiểm tra tự động (bản sửa #{activeClass.autoCheck.revision}):{' '}
                      {activeClass.autoCheck.passed
                        ? 'không phát hiện từ khóa vi phạm'
                        : `phát hiện ${activeClass.autoCheck.flags.length} từ khóa cần chú ý`}
                    </p>
                    {activeClass.autoCheck.flags.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {activeClass.autoCheck.flags.map((flag, idx) => (
                          <li
                            key={`${flag.category}-${flag.keyword}-${idx}`}
                            className="rounded-md border border-[#C22E2E]/50 bg-white px-2 py-0.5 text-[13px] font-semibold"
                          >
                            {flag.category}: “{flag.keyword}”
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-1.5 font-mono-tabular text-[12px] opacity-80">
                      Quét lúc {formatDateTimeVi(activeClass.autoCheck.checkedAt)}
                    </p>
                  </div>
                ) : (
                  <p className="text-[14px] text-[#51605A]">Chưa có kết quả kiểm tra tự động cho bài này.</p>
                )}

                {/* Lịch sử kiểm duyệt theo từng bản sửa */}
                <div>
                  <h3 className="text-[14px] font-bold text-[#0F241D]">
                    Lịch sử kiểm duyệt · Bản sửa hiện tại #{activeClass.revision || 1}
                  </h3>
                  {moderationHistory.length === 0 ? (
                    <p className="mt-1 text-[14px] text-[#51605A]">Chưa có lịch sử kiểm duyệt.</p>
                  ) : (
                    <ol className="mt-2 max-h-[220px] space-y-2 overflow-y-auto border-l-2 border-[#D8DFDC] pl-4 text-[14px]">
                      {moderationHistory.map((ev, idx) => (
                        <li key={`${ev.at}-${idx}`}>
                          <p className="font-semibold text-[#0F241D]">
                            {ev.action} <span className="font-normal text-[#51605A]">· bản #{ev.revision}</span>
                          </p>
                          {ev.reason && <p className="text-[#51605A]">Lý do: {ev.reason}</p>}
                          <p className="font-mono-tabular text-[12px] text-[#51605A]">
                            {ev.actor} · {formatDateTimeVi(ev.at)}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                {!canModerate && (
                  <p className="rounded-lg bg-[#ECEFED] p-3 text-[14px] text-[#51605A]">
                    Bài đăng đang ở trạng thái “{activeClass.moderationStatus}”. Chỉ bài “Chờ duyệt” mới có thể ra quyết định kiểm duyệt.
                  </p>
                )}

                {modalAction === null && <InlineError message={actionErr} />}

                <div className="flex flex-wrap gap-2.5 border-t border-[#D8DFDC] pt-4">
                  <button
                    type="button"
                    disabled={!canModerate || pending}
                    onClick={() => runModeration('Đã duyệt', '')}
                    className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {pending && modalAction === null ? 'Đang xử lý...' : 'Phê duyệt'}
                  </button>
                  <button
                    type="button"
                    disabled={!canModerate || pending}
                    onClick={() => openModal('Yêu cầu sửa')}
                    className="tt-press min-h-[44px] rounded-lg border border-[#0F241D] px-4 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Yêu cầu sửa
                  </button>
                  <button
                    type="button"
                    disabled={!canModerate || pending}
                    onClick={() => openModal('Từ chối')}
                    className="tt-press min-h-[44px] rounded-lg border border-[#C22E2E] px-4 text-[14px] font-semibold text-[#C22E2E] hover:bg-[#FDECEC] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Từ chối
                  </button>
                  <button
                    type="button"
                    disabled={!canModerate || pending}
                    onClick={() => openModal('Chặn vi phạm')}
                    className="tt-press min-h-[44px] rounded-lg border border-[#9A3412] px-4 text-[14px] font-semibold text-[#9A3412] hover:bg-[#FDF0EA] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Chặn vi phạm
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-[15px] text-[#51605A]">Chọn một bài đăng ở bảng bên trái để kiểm tra chi tiết.</p>
            )}
          </div>
        </div>
      </StateGuard>

      <ConfirmModal
        open={modalAction !== null}
        title={modalAction ? MODERATION_MODAL_COPY[modalAction].title : ''}
        consequence={modalAction ? MODERATION_MODAL_COPY[modalAction].consequence : ''}
        confirmLabel={pending ? 'Đang xử lý...' : 'Xác nhận thực hiện'}
        danger={modalAction !== 'Yêu cầu sửa'}
        disableConfirm={pending}
        requireReason
        reasonLabel="Lý do gửi tới phụ huynh (bắt buộc)"
        onCancel={() => {
          if (pending) return;
          setModalAction(null);
          setActionErr('');
        }}
        onConfirm={(reasonText) => {
          if (!modalAction) return;
          void runModeration(modalAction, reasonText);
        }}
      >
        <div className="space-y-3">
          <InlineError message={actionErr} />
          {modalAction === 'Chặn vi phạm' && (
            <div>
              <label htmlFor="mod-warn-level" className="block text-[14px] font-semibold text-[#0F241D]">
                Mức hạn chế tài khoản phụ huynh (POL36)
              </label>
              <select
                id="mod-warn-level"
                value={warnLevel}
                onChange={(e) => setWarnLevel(e.target.value as AccountRestriction)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
              >
                <option value="Cảnh báo">Cảnh báo</option>
                <option value="Tạm hạn chế">Tạm hạn chế</option>
                <option value="Chặn">Chặn</option>
              </select>
            </div>
          )}
        </div>
      </ConfirmModal>
    </div>
  );
};

/* ============================================================================
 * PG-26 · DUYỆT HỒ SƠ GIA SƯ & OCR THỦ CÔNG
 * ========================================================================== */
export const AdminOcrReviewPage: React.FC = () => {
  const { state, reviewOcrProfile, recordAdminIdImageView } = useTikTeach();
  const isOcrLoading = usePerceivedLoading([], 180);
  const [listMode, setListMode] = useState<'queue' | 'all'>('queue');
  const [selectedTutorId, setSelectedTutorId] = useState<string>(
    () => state.tutors.find((t) => OCR_REVIEWABLE.has(t.ocrStatus))?.id || state.tutors[0]?.id || ''
  );
  /** tutorId → thời điểm mở ảnh (ISO) */
  const [revealedAt, setRevealedAt] = useState<Record<string, string>>({});
  const [modalMode, setModalMode] = useState<null | 'Cần bổ sung' | 'Từ chối'>(null);
  const [pending, setPending] = useState(false);
  const [actionErr, setActionErr] = useState('');

  const pendingTutors = state.tutors.filter((t) => OCR_REVIEWABLE.has(t.ocrStatus));
  const listedTutors = listMode === 'queue' ? pendingTutors : state.tutors;
  const activeTutor = state.tutors.find((t) => t.id === selectedTutorId) || listedTutors[0];
  const activeRevealedAt = activeTutor ? revealedAt[activeTutor.id] : undefined;
  const isImageRevealed = Boolean(activeRevealedAt);
  const canReview = activeTutor ? OCR_REVIEWABLE.has(activeTutor.ocrStatus) : false;
  const missingFields = activeTutor?.profileMissingFields || [];
  const tutorDocuments = activeTutor?.documents || [];
  const verificationHistory = activeTutor?.verificationHistory
    ? [...activeTutor.verificationHistory].reverse()
    : [];

  const handleRevealIdImage = () => {
    if (!activeTutor) return;
    recordAdminIdImageView(activeTutor.id);
    const tutorId = activeTutor.id;
    const at = new Date().toISOString();
    setRevealedAt((prev) => ({ ...prev, [tutorId]: at }));
  };

  const runReview = async (action: 'Đã xác minh' | 'Cần bổ sung' | 'Từ chối', note: string) => {
    if (!activeTutor || pending) return;
    setPending(true);
    setActionErr('');
    const res = await reviewOcrProfile(activeTutor.id, action, note);
    setPending(false);
    if (!res.ok) {
      setActionErr(res.error || 'Không thể lưu kết quả thẩm định, vui lòng thử lại.');
      return;
    }
    setModalMode(null);
  };

  const openReviewModal = (mode: 'Cần bổ sung' | 'Từ chối') => {
    setActionErr('');
    setModalMode(mode);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Duyệt hồ sơ gia sư &amp; OCR thủ công</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Đối chiếu các trường trích xuất OCR có sai lệch. Việc mở ảnh căn cước được ghi nhận vào nhật ký kiểm toán theo POL30.
        </p>
      </div>

      <StateGuard
        isLoading={isOcrLoading}
        loadingVariant="list"
        skeletonCount={4}
        isEmpty={state.tutors.length === 0}
        emptyTitle="Chưa có hồ sơ gia sư nào cần kiểm duyệt."
      >
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Tutor Queue List */}
          <div className="space-y-3 lg:col-span-4">
            <div className="rounded-xl border border-[#D8DFDC] bg-white p-4 shadow-[var(--shadow-surface)]">
              <h2 className="text-[16px] font-bold text-[#0F241D]">
                Hồ sơ ({pendingTutors.length} chờ thẩm định / {state.tutors.length} tổng)
              </h2>
              <div className="mt-3 flex gap-2">
                {(
                  [
                    ['queue', 'Chờ thẩm định'],
                    ['all', 'Tất cả hồ sơ'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setListMode(mode)}
                    className={`tt-press min-h-[40px] flex-1 rounded-lg px-3 text-[13px] font-semibold ${
                      listMode === mode
                        ? 'bg-[#0F241D] text-white'
                        : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {listedTutors.length === 0 ? (
                <p className="mt-3 text-[14px] text-[#51605A]">Không có hồ sơ nào đang chờ thẩm định.</p>
              ) : (
                <div className="mt-3 divide-y divide-[#D8DFDC]">
                  {listedTutors.map((tutor) => {
                    const selected = activeTutor?.id === tutor.id;
                    return (
                      <button
                        key={tutor.id}
                        type="button"
                        onClick={() => {
                          setSelectedTutorId(tutor.id);
                          setActionErr('');
                        }}
                        className={`flex w-full items-start justify-between gap-3 rounded-lg px-3 py-3 text-left ${
                          selected ? 'bg-[#E8F2EE]/60' : 'hover:bg-[#ECEFED]'
                        }`}
                      >
                        <div>
                          <p className="font-semibold text-[#0F241D]">{tutor.fullName}</p>
                          <p className="text-[14px] text-[#51605A]">{tutor.university}</p>
                          {tutor.submissionNo ? (
                            <p className="text-[12px] text-[#51605A]">Lần nộp #{tutor.submissionNo}</p>
                          ) : null}
                        </div>
                        <span
                          className={`shrink-0 rounded-md border px-2 py-0.5 text-[12px] font-semibold ${
                            tutor.ocrStatus === 'Đã xác minh'
                              ? 'border-[#235699] bg-[#EBF2FB] text-[#235699]'
                              : tutor.ocrStatus === 'Từ chối'
                              ? 'border-[#C22E2E] bg-[#FDECEC] text-[#C22E2E]'
                              : 'border-[#9A3412] bg-[#FDF0EA] text-[#9A3412]'
                          }`}
                        >
                          {tutor.ocrStatus}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Comparison Panel */}
          <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-8">
            {activeTutor && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D8DFDC] pb-4">
                  <div>
                    <h2 className="text-[22px] font-bold text-[#0F241D]">{activeTutor.fullName}</h2>
                    <p className="mt-1 text-[15px] text-[#51605A]">
                      {activeTutor.university} · {activeTutor.major} ({activeTutor.studyYear}) · CCCD: {activeTutor.maskedCccd}
                    </p>
                    {activeTutor.submissionNo ? (
                      <p className="mt-0.5 text-[14px] text-[#51605A]">Hồ sơ nộp lần #{activeTutor.submissionNo}</p>
                    ) : null}
                  </div>
                  <span className="rounded-md border border-[#D8DFDC] bg-[#ECEFED] px-3 py-1 text-[14px] font-semibold text-[#0F241D]">
                    {activeTutor.ocrStatus}
                  </span>
                </div>

                {activeTutor.ocrNote && (
                  <div className="rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-4 text-[14px] text-[#9A3412]">
                    <strong>Ghi chú hệ thống OCR:</strong> {activeTutor.ocrNote}
                  </div>
                )}

                {/* Controlled ID image reveal with POL30 audit log */}
                <div className="rounded-xl border border-[#D8DFDC] bg-[#ECEFED] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-[16px] font-bold text-[#0F241D]">Ảnh căn cước công dân đối chiếu</h3>
                      <p className="text-[14px] text-[#51605A]">
                        Ảnh được bảo vệ mặc định. Nhấn nút để mở và tự động ghi nhật ký kiểm tra (POL30).
                      </p>
                    </div>
                    {!isImageRevealed && (
                      <button
                        type="button"
                        onClick={handleRevealIdImage}
                        className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        <span>Mở ảnh căn cước đối chiếu</span>
                      </button>
                    )}
                  </div>

                  {isImageRevealed ? (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div className="rounded-lg border border-[#D8DFDC] bg-white p-3">
                        <p className="mb-2 text-[14px] font-semibold text-[#0F241D]">Mặt trước căn cước (đã ghi log POL30)</p>
                        <ResilientImage
                          src={activeTutor.frontImageUrl || IMAGE_ASSETS.ocrGuide}
                          alt={`Ảnh mặt trước căn cước của gia sư ${activeTutor.fullName}`}
                          width={480}
                          height={300}
                          className="h-[190px] w-full rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] object-contain"
                        />
                        {activeTutor.backImageUrl && (
                          <div className="mt-3">
                            <p className="mb-1.5 text-[13px] font-semibold text-[#0F241D]">Mặt sau căn cước</p>
                            <ResilientImage
                              src={activeTutor.backImageUrl}
                              alt={`Ảnh mặt sau căn cước của gia sư ${activeTutor.fullName}`}
                              width={480}
                              height={300}
                              className="h-[150px] w-full rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] object-contain"
                            />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col justify-between rounded-lg border border-[#D8DFDC] bg-white p-4">
                        <div>
                          <p className="text-[14px] font-semibold text-[#1B5E4A]">Thẻ dữ liệu trích xuất từ ảnh</p>
                          <p className="mt-2 font-mono-tabular text-[15px] font-bold text-[#0F241D]">
                            Số định danh: {activeTutor.maskedCccd}
                          </p>
                          <p className="mt-1 text-[14px] text-[#0F241D]">
                            Họ tên khai báo: <strong>{activeTutor.fullName}</strong>
                          </p>
                          {activeTutor.ocrConfidenceNote && (
                            <p className="mt-2 rounded bg-[#F6F8F7] px-2.5 py-1.5 text-[13px] text-[#51605A]">
                              {activeTutor.ocrConfidenceNote}
                            </p>
                          )}
                          {activeTutor.ocrExtractedAt && (
                            <p className="mt-1 font-mono-tabular text-[12px] text-[#51605A]">
                              Trích xuất lúc: {formatDateTimeVi(activeTutor.ocrExtractedAt)}
                            </p>
                          )}
                        </div>
                        <p className="mt-4 text-[14px] font-medium text-[#235699]">
                          Đã ghi nhận lượt xem vào nhật ký hệ thống lúc {formatDateTimeVi(activeRevealedAt || '')}.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex items-center gap-3 rounded-lg border border-dashed border-[#1B5E4A] bg-white p-5 text-[14px] text-[#51605A]">
                      <Lock className="h-5 w-5 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                      <span>Ảnh căn cước đang được ẩn để bảo vệ dữ liệu định danh cá nhân (POL30).</span>
                    </div>
                  )}
                </div>

                {/* Comparison Table */}
                <div className="overflow-x-auto rounded-xl border border-[#D8DFDC]">
                  <table className="w-full border-collapse text-left text-[14px]">
                    <thead className="border-b border-[#D8DFDC] bg-[#ECEFED]">
                      <tr>
                        <th className="px-4 py-3 font-bold text-[#0F241D]">Trường thông tin</th>
                        <th className="px-4 py-3 font-bold text-[#0F241D]">Gia sư khai báo</th>
                        <th className="px-4 py-3 font-bold text-[#0F241D]">OCR trích xuất</th>
                        <th className="px-4 py-3 font-bold text-[#0F241D]">Kết quả</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D8DFDC]">
                      {activeTutor.ocrFields.map((f) => (
                        <tr key={f.field}>
                          <td className="px-4 py-3 font-semibold text-[#0F241D]">{f.field}</td>
                          <td className="px-4 py-3 text-[#0F241D]">{f.declared}</td>
                          <td className="px-4 py-3 font-mono-tabular text-[#0F241D]">{f.extracted}</td>
                          <td className="px-4 py-3">
                            {f.matched ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#235699]">
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Khớp
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#C22E2E]">
                                <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Sai lệch
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* HĐ3: các mục còn thiếu khi kiểm tra tự động */}
                {missingFields.length > 0 && (
                  <div className="rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-4 text-[14px] text-[#9A3412]">
                    <p className="font-bold">Hồ sơ còn thiếu {missingFields.length} mục:</p>
                    <ul className="mt-1 list-disc pl-5">
                      {missingFields.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                    <p className="mt-1.5">Không thể xác minh khi hồ sơ còn thiếu — hãy chọn “Cần bổ sung”.</p>
                  </div>
                )}

                {/* HĐ2: bằng cấp, chứng chỉ, thẻ sinh viên... */}
                <div>
                  <h3 className="text-[16px] font-bold text-[#0F241D]">Tài liệu chứng minh ({tutorDocuments.length})</h3>
                  {tutorDocuments.length === 0 ? (
                    <p className="mt-1 text-[14px] text-[#51605A]">Gia sư chưa tải lên tài liệu nào.</p>
                  ) : (
                    <ul className="mt-2 divide-y divide-[#D8DFDC] rounded-lg border border-[#D8DFDC]">
                      {tutorDocuments.map((doc) => (
                        <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[14px]">
                          <div>
                            <p className="font-semibold text-[#0F241D]">
                              {doc.docType} · {doc.title}
                            </p>
                            <p className="font-mono-tabular text-[13px] text-[#51605A]">
                              {doc.fileName} · {formatBytes(doc.sizeBytes)} · {formatDateTimeVi(doc.uploadedAt)}
                            </p>
                          </div>
                          <a
                            href={fileUrl(doc.id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#0F241D] px-3 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                          >
                            <FileText className="h-4 w-4" aria-hidden="true" />
                            Mở tài liệu
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Lịch sử xác minh qua các lần nộp */}
                <div>
                  <h3 className="text-[16px] font-bold text-[#0F241D]">Lịch sử xác minh</h3>
                  {verificationHistory.length === 0 ? (
                    <p className="mt-1 text-[14px] text-[#51605A]">Chưa có lịch sử xác minh.</p>
                  ) : (
                    <ol className="mt-2 max-h-[260px] space-y-2 overflow-y-auto border-l-2 border-[#D8DFDC] pl-4 text-[14px]">
                      {verificationHistory.map((ev, idx) => (
                        <li key={`${ev.at}-${idx}`}>
                          <p className="font-semibold text-[#0F241D]">
                            {ev.step}: {ev.result}{' '}
                            <span className="font-normal text-[#51605A]">· lần nộp #{ev.submissionNo}</span>
                          </p>
                          {ev.note && <p className="text-[#51605A]">{ev.note}</p>}
                          <p className="font-mono-tabular text-[12px] text-[#51605A]">
                            {ev.actor} · {formatDateTimeVi(ev.at)}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                {activeTutor.rejectionReason && (
                  <div className="rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-3 text-[14px] text-[#C22E2E]">
                    <strong>Lý do từ chối gần nhất:</strong> {activeTutor.rejectionReason}
                  </div>
                )}

                {!canReview && (
                  <p className="rounded-lg bg-[#ECEFED] p-3 text-[14px] text-[#51605A]">
                    Hồ sơ đang ở trạng thái “{activeTutor.ocrStatus}”. Chỉ hồ sơ “Chờ thẩm định” hoặc “Chuyển kiểm duyệt thủ công” mới có thể ra quyết định.
                  </p>
                )}

                {modalMode === null && <InlineError message={actionErr} />}

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    disabled={!canReview || pending}
                    onClick={() =>
                      runReview('Đã xác minh', 'Quản trị viên đã thẩm định hồ sơ và đối chiếu khớp với ảnh căn cước.')
                    }
                    className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[14px] font-semibold text-white hover:bg-[#1B5E4A] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {pending && modalMode === null ? 'Đang xử lý...' : 'Đã xác minh'}
                  </button>
                  <button
                    type="button"
                    disabled={!canReview || pending}
                    onClick={() => openReviewModal('Cần bổ sung')}
                    className="tt-press min-h-[44px] rounded-lg border border-[#0F241D] px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cần bổ sung
                  </button>
                  <button
                    type="button"
                    disabled={!canReview || pending}
                    onClick={() => openReviewModal('Từ chối')}
                    className="tt-press min-h-[44px] rounded-lg border border-[#C22E2E] px-5 text-[14px] font-semibold text-[#C22E2E] hover:bg-[#FDECEC] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Từ chối
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </StateGuard>

      <ConfirmModal
        open={modalMode !== null}
        title={modalMode === 'Cần bổ sung' ? 'Yêu cầu gia sư bổ sung hồ sơ' : 'Từ chối xác minh hồ sơ'}
        consequence="Gia sư sẽ nhận thông báo kèm lý do cụ thể để chỉnh sửa hồ sơ và nộp lại."
        confirmLabel={pending ? 'Đang gửi...' : 'Xác nhận gửi'}
        danger={modalMode === 'Từ chối'}
        disableConfirm={pending}
        requireReason
        reasonLabel="Lý do / hướng dẫn chi tiết (bắt buộc)"
        onCancel={() => {
          if (pending) return;
          setModalMode(null);
          setActionErr('');
        }}
        onConfirm={(note) => {
          if (!modalMode) return;
          void runReview(modalMode, note);
        }}
      >
        {actionErr ? <InlineError message={actionErr} /> : null}
      </ConfirmModal>
    </div>
  );
};

/* ============================================================================
 * PG-27 · XỬ LÝ LỚP SAU DẠY THỬ
 * ========================================================================== */
const SETTLEMENT_OUTCOMES: readonly SettlementOutcome[] = [
  'Hoàn tiền',
  'Không hoàn tiền',
  'Hủy lớp',
  'Mở lại lớp',
  'Kết thúc sau dạy thử',
  'Tiếp tục dạy chính thức',
];

const REFUND_MODES: readonly RefundMode[] = ['Hoàn 100%', 'Hoàn một phần', 'Giữ phí', 'Không áp dụng'];

export const AdminPostTrialSettlePage: React.FC = () => {
  const { state, settlePostTrialClass } = useTikTeach();
  const isSettleLoading = usePerceivedLoading([], 180);
  const candidates = state.classes.filter(
    (c) => c.status === 'Chờ xử lý' || Boolean(c.settlementDecision)
  );
  const [selectedId, setSelectedId] = useState<string>(
    () => candidates.find((c) => c.status === 'Chờ xử lý')?.id || candidates[0]?.id || ''
  );
  const [outcome, setOutcome] = useState<SettlementOutcome>('Hoàn tiền');
  const [refundMode, setRefundMode] = useState<RefundMode>('Hoàn 100%');
  const [refundAmount, setRefundAmount] = useState('');
  const [atFault, setAtFault] = useState<'parent' | 'tutor' | 'none'>('none');
  const [penaltyLevel, setPenaltyLevel] = useState<AccountRestriction | ''>('');
  const [authenticity, setAuthenticity] = useState('');
  const [note, setNote] = useState('');
  const [over14Exception, setOver14Exception] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [pending, setPending] = useState(false);
  const [actionErr, setActionErr] = useState('');

  const activeClass = candidates.find((c) => c.id === selectedId) || candidates[0];
  const classSchedules = activeClass ? state.trialSchedules.filter((s) => s.classId === activeClass.id) : [];
  const schedule = classSchedules.find((s) => !s.superseded) || classSchedules[0];
  const classTxs = activeClass ? state.transactions.filter((t) => t.classId === activeClass.id) : [];
  const tx = classTxs.find((t) => t.status === 'Thành công' || t.status === 'Đang hoàn tiền') || classTxs[0];
  const caseDispute = activeClass
    ? state.disputes.find((d) => d.id === activeClass.caseId) ||
      state.disputes.find((d) => d.classId === activeClass.id && d.caseType === 'Sau dạy thử')
    : undefined;

  // HĐ20–HĐ21: gộp minh chứng của hai bên và hồ sơ xử lý, loại trùng theo id tệp
  const evidenceFiles: FileLinkItem[] = [];
  if (activeClass) {
    const seen = new Set<string>();
    const labelOf = buildEvidenceLabeler(state);
    const pushFiles = (ids: string[] | undefined, prefix: string) => {
      (ids || []).forEach((id) => {
        if (seen.has(id)) return;
        seen.add(id);
        evidenceFiles.push({ id, label: `${prefix}: ${labelOf(id, `tệp ${evidenceFiles.length + 1}`)}` });
      });
    };
    pushFiles(activeClass.parentConfirmation.evidenceFileIds, 'Phụ huynh');
    pushFiles(activeClass.tutorConfirmation.evidenceFileIds, 'Gia sư');
    pushFiles(caseDispute?.evidenceFileIds, 'Hồ sơ xử lý');
  }

  /** Máy chủ ép hình thức hoàn theo hướng xử lý Hoàn tiền / Không hoàn tiền */
  const effectiveRefundMode: RefundMode =
    outcome === 'Hoàn tiền' ? 'Hoàn 100%' : outcome === 'Không hoàn tiền' ? 'Giữ phí' : refundMode;
  const refundModeLocked = outcome === 'Hoàn tiền' || outcome === 'Không hoàn tiền';
  const isRefunding = effectiveRefundMode === 'Hoàn 100%' || effectiveRefundMode === 'Hoàn một phần';
  const canSettle = activeClass?.status === 'Chờ xử lý';

  const resetSettleForm = () => {
    setOutcome('Hoàn tiền');
    setRefundMode('Hoàn 100%');
    setRefundAmount('');
    setAtFault('none');
    setPenaltyLevel('');
    setAuthenticity('');
    setNote('');
    setOver14Exception(false);
    setFormErr('');
    setActionErr('');
  };

  const handleOutcomeChange = (next: SettlementOutcome) => {
    setOutcome(next);
    if (next === 'Tiếp tục dạy chính thức') setRefundMode('Không áp dụng');
    else if (refundMode === 'Không áp dụng') setRefundMode('Hoàn 100%');
  };

  const validateSettlement = (): string => {
    if (note.trim().length < 5) return 'Vui lòng nhập biên bản / ghi chú căn cứ quyết định tối thiểu 5 ký tự.';
    if (effectiveRefundMode === 'Hoàn một phần') {
      const amount = Number(refundAmount);
      if (!tx) return 'Lớp không có giao dịch hợp lệ để hoàn một phần.';
      if (!Number.isFinite(amount) || amount <= 0 || amount >= tx.amount) {
        return `Số tiền hoàn một phần phải lớn hơn 0 và nhỏ hơn ${formatVnd(tx.amount)}.`;
      }
    }
    if (schedule?.isOver14Days && isRefunding && !over14Exception) {
      return 'Cần tích xác nhận ngoại lệ quá 14 ngày theo POL25 trước khi hoàn tiền.';
    }
    return '';
  };

  const submitSettlement = async () => {
    if (!activeClass || pending) return;
    setPending(true);
    setActionErr('');
    const res = await settlePostTrialClass(activeClass.id, outcome, note.trim(), over14Exception, {
      refundMode: effectiveRefundMode,
      refundAmount: effectiveRefundMode === 'Hoàn một phần' ? Math.round(Number(refundAmount)) : undefined,
      atFault,
      penaltyLevel: atFault !== 'none' && penaltyLevel ? penaltyLevel : undefined,
      authenticity: authenticity.trim() || undefined,
    });
    setPending(false);
    if (!res.ok) {
      setActionErr(res.error || 'Không thể lưu quyết định, vui lòng thử lại.');
      return;
    }
    resetSettleForm();
    setConfirmOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Xử lý lớp sau dạy thử</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Tổng hợp quyết định độc lập từ hai phía và bằng chứng liên quan. Hệ thống không tự kết luận lỗi (POL23); quyết định cuối cùng thuộc về quản trị viên.
        </p>
      </div>

      <StateGuard
        isLoading={isSettleLoading}
        loadingVariant="list"
        skeletonCount={3}
        isEmpty={candidates.length === 0}
        emptyTitle="Hiện không có lớp nào đang ở trạng thái Chờ xử lý sau dạy thử."
      >
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <div className="rounded-xl border border-[#D8DFDC] bg-white p-4 shadow-[var(--shadow-surface)]">
              <h2 className="text-[16px] font-bold text-[#0F241D]">Lớp cần xử lý ({candidates.length})</h2>
              <div className="mt-3 divide-y divide-[#D8DFDC]">
                {candidates.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(cls.id);
                      setFormErr('');
                      setActionErr('');
                    }}
                    className={`w-full rounded-lg px-3 py-3 text-left ${
                      activeClass?.id === cls.id ? 'bg-[#E8F2EE]/60' : 'hover:bg-[#ECEFED]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular font-bold text-[#0F241D]">{cls.code}</span>
                      <StatusBadge status={cls.status} />
                    </div>
                    <p className="mt-1 text-[14px] font-semibold text-[#1B5E4A]">
                      {cls.subject} {cls.grade} — {cls.district}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-8">
            {activeClass && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D8DFDC] pb-4">
                  <div>
                    <p className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">{activeClass.code}</p>
                    <h2 className="text-[22px] font-bold text-[#0F241D]">
                      {activeClass.subject} {activeClass.grade} — {activeClass.district}
                    </h2>
                    {tx && (
                      <p className="mt-1 text-[14px] text-[#51605A]">
                        Biên lai <span className="font-mono-tabular font-semibold">{tx.receiptCode}</span> · Số tiền:{' '}
                        <strong className="font-mono-tabular text-[#0F241D]">{formatVnd(tx.amount)}</strong>
                      </p>
                    )}
                  </div>
                  <StatusBadge status={activeClass.status} />
                </div>

                {/* Two-side blind confirmation summary */}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-lg border border-[#D8DFDC] bg-[#ECEFED] p-4">
                    <h3 className="text-[15px] font-bold text-[#0F241D]">Phản hồi từ Phụ huynh</h3>
                    {activeClass.parentConfirmation.submitted ? (
                      <div className="mt-2 space-y-1.5 text-[14px]">
                        <p>
                          Quyết định: <strong>{activeClass.parentConfirmation.decision}</strong>
                        </p>
                        {activeClass.parentConfirmation.reason && (
                          <p>Lý do: {activeClass.parentConfirmation.reason}</p>
                        )}
                        {activeClass.parentConfirmation.evidenceNote && (
                          <p>Ghi chú: {activeClass.parentConfirmation.evidenceNote}</p>
                        )}
                        {activeClass.parentConfirmation.evidenceFileName && (
                          <p className="font-mono-tabular text-[#1B5E4A]">
                            Minh chứng: {activeClass.parentConfirmation.evidenceFileName}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-2 text-[14px] text-[#51605A]">Chưa gửi xác nhận.</p>
                    )}
                  </div>

                  <div className="rounded-lg border border-[#D8DFDC] bg-[#ECEFED] p-4">
                    <h3 className="text-[15px] font-bold text-[#0F241D]">Phản hồi từ Gia sư</h3>
                    {activeClass.tutorConfirmation.submitted ? (
                      <div className="mt-2 space-y-1.5 text-[14px]">
                        <p>
                          Quyết định: <strong>{activeClass.tutorConfirmation.decision}</strong>
                        </p>
                        {activeClass.tutorConfirmation.reason && (
                          <p>Lý do: {activeClass.tutorConfirmation.reason}</p>
                        )}
                        {activeClass.tutorConfirmation.evidenceNote && (
                          <p>Ghi chú: {activeClass.tutorConfirmation.evidenceNote}</p>
                        )}
                        {activeClass.tutorConfirmation.evidenceFileName && (
                          <p className="font-mono-tabular text-[#1B5E4A]">
                            Minh chứng: {activeClass.tutorConfirmation.evidenceFileName}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-2 text-[14px] text-[#51605A]">Chưa gửi xác nhận.</p>
                    )}
                  </div>
                </div>

                {schedule?.isOver14Days && (
                  <div className="rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-4 text-[14px] text-[#9A3412]">
                    Lớp này có lịch dạy thử vượt mốc {state.config.trialWarningDays} ngày (POL14/POL25). Nếu duyệt hoàn tiền ngoại lệ cần tích xác nhận ngoại lệ riêng.
                  </div>
                )}

                {/* HĐ16–HĐ22: hồ sơ xử lý, minh chứng và tiến trình */}
                <div className="space-y-4 rounded-lg border border-[#D8DFDC] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-[15px] font-bold text-[#0F241D]">Hồ sơ xử lý &amp; minh chứng</h3>
                    {caseDispute && (
                      <span className="rounded-md border border-[#D8DFDC] bg-[#ECEFED] px-2 py-0.5 text-[12px] font-semibold text-[#0F241D]">
                        {caseDispute.caseType || 'Khác'} · {caseDispute.status}
                      </span>
                    )}
                  </div>
                  {caseDispute?.reasonCategory && (
                    <p className="text-[14px] text-[#51605A]">
                      Nhóm lý do: <strong className="text-[#0F241D]">{caseDispute.reasonCategory}</strong>
                    </p>
                  )}
                  {caseDispute?.requiresEvidence && caseDispute.evidenceDeadline && (
                    <p className="text-[14px] text-[#9A3412]">
                      Đang chờ minh chứng · <DeadlineText deadlineIso={caseDispute.evidenceDeadline} prefix="Hạn: " />
                    </p>
                  )}
                  <div>
                    <p className="text-[14px] font-semibold text-[#0F241D]">Tệp minh chứng ({evidenceFiles.length})</p>
                    <FileLinkList files={evidenceFiles} emptyText="Chưa có tệp minh chứng nào được tải lên." />
                  </div>
                  <div>
                    <p className="text-[14px] font-semibold text-[#0F241D]">Tiến trình hồ sơ</p>
                    <TimelineList items={caseDispute?.timeline || []} />
                  </div>
                </div>

                {activeClass.settlementDecision && (
                  <div className="rounded-lg border border-[#235699] bg-[#EBF2FB] p-4 text-[15px] text-[#235699]">
                    <p className="font-bold">
                      {canSettle ? 'Quyết định trước đó' : 'Đã quyết định'}: {activeClass.settlementDecision.outcome}
                      {activeClass.settlementDecision.refundMode && ` · ${activeClass.settlementDecision.refundMode}`}
                      {activeClass.settlementDecision.refundAmount
                        ? ` (${formatVnd(activeClass.settlementDecision.refundAmount)})`
                        : ''}
                    </p>
                    <p className="mt-1">Ghi chú: {activeClass.settlementDecision.note}</p>
                    {activeClass.settlementDecision.atFault && activeClass.settlementDecision.atFault !== 'none' && (
                      <p className="mt-1 text-[14px]">
                        Bên có lỗi: {activeClass.settlementDecision.atFault === 'parent' ? 'Phụ huynh' : 'Gia sư'}
                        {activeClass.settlementDecision.penaltyLevel
                          ? ` · Mức xử lý: ${activeClass.settlementDecision.penaltyLevel}`
                          : ' · Ghi nhận vi phạm (không đổi trạng thái tài khoản)'}
                      </p>
                    )}
                    {activeClass.settlementDecision.authenticity && (
                      <p className="mt-1 text-[14px]">Đánh giá minh chứng: {activeClass.settlementDecision.authenticity}</p>
                    )}
                    <p className="mt-1 text-[14px]">
                      Người quyết định: {activeClass.settlementDecision.decidedBy} ·{' '}
                      {formatDateTimeVi(activeClass.settlementDecision.decidedAt)}
                    </p>
                  </div>
                )}

                {canSettle && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const msg = validateSettlement();
                      setFormErr(msg);
                      if (msg) return;
                      setActionErr('');
                      setConfirmOpen(true);
                    }}
                    className="space-y-4 border-t border-[#D8DFDC] pt-4"
                  >
                    <h3 className="text-[18px] font-bold text-[#0F241D]">Ra quyết định xử lý</h3>

                    <InlineError message={formErr || (confirmOpen ? '' : actionErr)} />

                    <div className="grid gap-3 sm:grid-cols-2">
                      {SETTLEMENT_OUTCOMES.map((opt) => (
                        <label
                          key={opt}
                          className={`tt-press flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-4 py-2 text-[15px] font-semibold ${
                            outcome === opt
                              ? 'border-[#0F241D] bg-[#E8F2EE]/60 text-[#0F241D]'
                              : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="settle-outcome"
                            checked={outcome === opt}
                            onChange={() => handleOutcomeChange(opt)}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="settle-refund-mode" className="block text-[14px] font-semibold text-[#0F241D]">
                          Xử lý phí nhận lớp
                        </label>
                        <select
                          id="settle-refund-mode"
                          value={effectiveRefundMode}
                          disabled={refundModeLocked}
                          onChange={(e) => setRefundMode(e.target.value as RefundMode)}
                          className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px] disabled:bg-[#ECEFED]"
                        >
                          {REFUND_MODES.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                        {refundModeLocked && (
                          <p className="mt-1 text-[13px] text-[#51605A]">
                            Hướng “{outcome}” luôn áp dụng “{effectiveRefundMode}”.
                          </p>
                        )}
                      </div>
                      {effectiveRefundMode === 'Hoàn một phần' && (
                        <div>
                          <label htmlFor="settle-refund-amount" className="block text-[14px] font-semibold text-[#0F241D]">
                            Số tiền hoàn (VNĐ)
                          </label>
                          <input
                            id="settle-refund-amount"
                            type="number"
                            min={1}
                            max={tx ? tx.amount - 1 : undefined}
                            step={1000}
                            value={refundAmount}
                            onChange={(e) => setRefundAmount(e.target.value)}
                            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 font-mono-tabular text-[15px]"
                          />
                          {tx && (
                            <p className="mt-1 text-[13px] text-[#51605A]">Đã thanh toán: {formatVnd(tx.amount)}</p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="settle-fault" className="block text-[14px] font-semibold text-[#0F241D]">
                          Bên có lỗi
                        </label>
                        <select
                          id="settle-fault"
                          value={atFault}
                          onChange={(e) => setAtFault(e.target.value as 'parent' | 'tutor' | 'none')}
                          className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                        >
                          <option value="none">Không xác định lỗi</option>
                          <option value="parent">Phụ huynh</option>
                          <option value="tutor">Gia sư</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="settle-penalty" className="block text-[14px] font-semibold text-[#0F241D]">
                          Mức xử lý bên có lỗi
                        </label>
                        <select
                          id="settle-penalty"
                          value={penaltyLevel}
                          disabled={atFault === 'none'}
                          onChange={(e) => setPenaltyLevel(e.target.value as AccountRestriction | '')}
                          className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px] disabled:bg-[#ECEFED]"
                        >
                          <option value="">Chỉ ghi nhận vi phạm</option>
                          <option value="Cảnh báo">Cảnh báo</option>
                          <option value="Tạm hạn chế">Tạm hạn chế</option>
                          <option value="Chặn">Chặn</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="settle-authenticity" className="block text-[14px] font-semibold text-[#0F241D]">
                        Đánh giá tính xác thực của minh chứng
                      </label>
                      <textarea
                        id="settle-authenticity"
                        rows={2}
                        value={authenticity}
                        onChange={(e) => setAuthenticity(e.target.value)}
                        placeholder="VD: Ảnh chụp tin nhắn khớp thời gian, nhật ký buổi học được hai bên xác nhận..."
                        className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[15px]"
                      />
                    </div>

                    {schedule?.isOver14Days && isRefunding && (
                      <label className="flex items-start gap-2.5 rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3 text-[14px] text-[#9A3412]">
                        <input
                          type="checkbox"
                          checked={over14Exception}
                          onChange={(e) => setOver14Exception(e.target.checked)}
                          className="mt-1 h-4 w-4"
                        />
                        <span>
                          Xác nhận ngoại lệ POL25: Chấp thuận hoàn tiền dù lịch dạy thử đã vượt quá {state.config.trialWarningDays} ngày kể từ khi mở thông tin.
                        </span>
                      </label>
                    )}

                    <div>
                      <label htmlFor="settle-note" className="block text-[14px] font-semibold text-[#0F241D]">
                        Ghi chú căn cứ quyết định
                      </label>
                      <textarea
                        id="settle-note"
                        rows={3}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Nêu rõ căn cứ đối chiếu phản hồi của hai bên..."
                        className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[15px]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={pending}
                      className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Lưu quyết định cuối cùng
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </StateGuard>

      <ConfirmModal
        open={confirmOpen}
        title={`Xác nhận quyết định: ${outcome}`}
        consequence={`Quyết định "${outcome} · ${effectiveRefundMode}${
          effectiveRefundMode === 'Hoàn một phần' && refundAmount ? ` ${formatVnd(Number(refundAmount))}` : ''
        }" sẽ cập nhật trạng thái lớp ${activeClass?.code || ''}, giao dịch liên quan, thông báo cho hai bên và lưu vào nhật ký hệ thống.`}
        confirmLabel={pending ? 'Đang lưu...' : 'Xác nhận lưu quyết định'}
        danger={outcome === 'Hủy lớp' || penaltyLevel === 'Chặn'}
        disableConfirm={pending}
        onCancel={() => {
          if (pending) return;
          setConfirmOpen(false);
        }}
        onConfirm={() => {
          void submitSettlement();
        }}
      >
        {actionErr ? <InlineError message={actionErr} /> : null}
      </ConfirmModal>
    </div>
  );
};

/* ============================================================================
 * PG-28 · QUẢN LÝ GIAO DỊCH & HOÀN TIỀN
 * ========================================================================== */
export const AdminTransactionsPage: React.FC = () => {
  const { state, queryParams, navigate } = useTikTeach();
  const [dateFilter, setDateFilter] = useState(queryParams.get('ngay') || '');
  const [statusFilter, setStatusFilter] = useState(queryParams.get('trangThai') || 'Tất cả');
  const [tutorFilter, setTutorFilter] = useState(queryParams.get('giaSu') || '');
  const [selectedTxId, setSelectedTxId] = useState<string>(state.transactions[0]?.id || '');
  const isTxLoading = usePerceivedLoading([dateFilter, statusFilter], 160);

  const syncQuery = (nextDate: string, nextStatus: string, nextTutor: string) => {
    const p = new URLSearchParams();
    if (nextDate) p.set('ngay', nextDate);
    if (nextStatus && nextStatus !== 'Tất cả') p.set('trangThai', nextStatus);
    if (nextTutor.trim()) p.set('giaSu', nextTutor.trim());
    const qs = p.toString();
    navigate(qs ? `/quan-tri/giao-dich?${qs}` : '/quan-tri/giao-dich', { replace: true });
  };

  const filtered = useMemo(() => {
    return state.transactions.filter((tx) => {
      if (dateFilter && !tx.paidAt.startsWith(dateFilter)) return false;
      if (statusFilter !== 'Tất cả' && tx.status !== statusFilter) return false;
      if (
        tutorFilter.trim() &&
        !tx.tutorName.toLowerCase().includes(tutorFilter.trim().toLowerCase()) &&
        !tx.receiptCode.toLowerCase().includes(tutorFilter.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [state.transactions, dateFilter, statusFilter, tutorFilter]);

  const activeTx = filtered.find((t) => t.id === selectedTxId) || filtered[0];
  const totalAmount = filtered.reduce((acc, t) => acc + t.amount, 0);

  const handleExport = () => {
    exportCsv(
      'tikteach-giao-dich.csv',
      ['Mã biên lai', 'Lớp học', 'Gia sư', 'Số tiền (VND)', 'Phương thức', 'Trạng thái', 'Thời gian'],
      filtered.map((tx) => [
        tx.receiptCode,
        tx.classTitle,
        tx.tutorName,
        tx.amount,
        tx.method,
        tx.status,
        formatDateTimeVi(tx.paidAt),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8DFDC] pb-5">
        <div>
          <h1 className="text-[32px] font-bold text-[#0F241D]">Quản lý giao dịch &amp; hoàn tiền</h1>
          <p className="mt-1 text-[16px] text-[#51605A]">
            Tra cứu biên lai thu phí nhận lớp, theo dõi hoàn tiền và xuất dữ liệu đối soát.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#0F241D] bg-white px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#0F241D] hover:text-white"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Xuất CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-4 rounded-xl border border-[#D8DFDC] bg-white p-4 shadow-[var(--shadow-surface)] sm:grid-cols-3">
        <div>
          <label htmlFor="tx-f-date" className="block text-[14px] font-semibold text-[#0F241D]">
            Lọc theo ngày
          </label>
          <input
            id="tx-f-date"
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              syncQuery(e.target.value, statusFilter, tutorFilter);
            }}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
          />
        </div>
        <div>
          <label htmlFor="tx-f-status" className="block text-[14px] font-semibold text-[#0F241D]">
            Trạng thái giao dịch
          </label>
          <select
            id="tx-f-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              syncQuery(dateFilter, e.target.value, tutorFilter);
            }}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
          >
            <option value="Tất cả">Tất cả trạng thái</option>
            <option value="Thành công">Thành công</option>
            <option value="Đang hoàn tiền">Đang hoàn tiền</option>
            <option value="Đã hoàn tiền">Đã hoàn tiền</option>
            <option value="Thất bại">Thất bại</option>
          </select>
        </div>
        <div>
          <label htmlFor="tx-f-tutor" className="block text-[14px] font-semibold text-[#0F241D]">
            Gia sư hoặc mã biên lai
          </label>
          <input
            id="tx-f-tutor"
            type="search"
            value={tutorFilter}
            onChange={(e) => {
              setTutorFilter(e.target.value);
              syncQuery(dateFilter, statusFilter, e.target.value);
            }}
            placeholder="Nhập tên gia sư hoặc HD-2026..."
            className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
          />
        </div>
      </div>

      <StateGuard
        isLoading={isTxLoading}
        loadingVariant="table"
        skeletonCount={5}
        isEmpty={filtered.length === 0}
        emptyTitle="Không tìm thấy giao dịch nào khớp bộ lọc."
        emptyActionLabel="Xóa bộ lọc"
        onEmptyAction={() => {
          setDateFilter('');
          setStatusFilter('Tất cả');
          setTutorFilter('');
          syncQuery('', 'Tất cả', '');
        }}
      >
        <div className="grid gap-6 xl:grid-cols-12">
          <div className="overflow-x-auto rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)] xl:col-span-8">
            <table className="w-full border-collapse text-left text-[14px]">
              <thead className="border-b border-[#D8DFDC] bg-[#ECEFED] text-[#0F241D]">
                <tr>
                  <th className="px-4 py-3 font-bold">Biên lai</th>
                  <th className="px-4 py-3 font-bold">Lớp &amp; Gia sư</th>
                  <th className="px-4 py-3 text-right font-bold">Số tiền</th>
                  <th className="px-4 py-3 font-bold">Trạng thái</th>
                  <th className="px-4 py-3 font-bold">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8DFDC]">
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    className={activeTx?.id === tx.id ? 'bg-[#E8F2EE]/45' : 'hover:bg-[#ECEFED]/60'}
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedTxId(tx.id)}
                        className="font-mono-tabular font-bold text-[#1B5E4A] underline-offset-4 hover:underline"
                      >
                        {tx.receiptCode}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0F241D]">{tx.classTitle}</p>
                      <p className="text-[#51605A]">{tx.tutorName}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-bold text-[#0F241D]">
                      {formatVnd(tx.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-md border px-2.5 py-0.5 text-[13px] font-semibold ${
                          tx.status === 'Thành công'
                            ? 'border-[#235699] bg-[#EBF2FB] text-[#235699]'
                            : tx.status === 'Đang hoàn tiền'
                            ? 'border-[#9A3412] bg-[#FDF0EA] text-[#9A3412]'
                            : tx.status === 'Đã hoàn tiền'
                            ? 'border-[#1B5E4A] bg-[#E8F2EE] text-[#0F241D]'
                            : 'border-[#C22E2E] bg-[#FDECEC] text-[#C22E2E]'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-[#51605A]">
                      {formatDateTimeVi(tx.paidAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-[#D8DFDC] bg-[#ECEFED]">
                <tr>
                  <td colSpan={2} className="px-4 py-3 font-bold text-[#0F241D]">
                    Tổng giá trị danh sách ({filtered.length} giao dịch)
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-bold text-[#0F241D]">
                    {formatVnd(totalAmount)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] xl:col-span-4">
            {activeTx && (
              <div className="space-y-4">
                <h2 className="text-[20px] font-bold text-[#0F241D]">
                  Chi tiết biên lai <span className="font-mono-tabular">{activeTx.receiptCode}</span>
                </h2>
                <dl className="space-y-2.5 text-[14px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#51605A]">Gia sư thanh toán</dt>
                    <dd className="font-semibold text-[#0F241D]">{activeTx.tutorName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#51605A]">Số tiền</dt>
                    <dd className="font-mono-tabular font-bold text-[#0F241D]">{formatVnd(activeTx.amount)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#51605A]">Phương thức</dt>
                    <dd className="text-[#0F241D]">{activeTx.method}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#51605A]">Trạng thái hoàn tiền</dt>
                    <dd className="font-semibold text-[#0F241D]">{activeTx.refundStatus || 'Chưa yêu cầu'}</dd>
                  </div>
                </dl>

                {activeTx.refundReason && (
                  <div className="rounded-lg border border-[#D8DFDC] bg-[#ECEFED] p-3 text-[14px] text-[#0F241D]">
                    <strong>Lý do hoàn tiền:</strong> {activeTx.refundReason}
                  </div>
                )}

                {activeTx.refundTimeline && activeTx.refundTimeline.length > 0 && (
                  <div>
                    <h3 className="text-[14px] font-bold text-[#0F241D]">Tiến trình xử lý</h3>
                    <ul className="mt-2 space-y-2 text-[14px]">
                      {activeTx.refundTimeline.map((step, i) => (
                        <li key={i} className="border-b border-[#D8DFDC] pb-1.5">
                          <p className="font-medium text-[#0F241D]">{step.label}</p>
                          <p className="font-mono-tabular text-[13px] text-[#51605A]">{formatDateTimeVi(step.time)}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </StateGuard>
    </div>
  );
};

/* ============================================================================
 * PG-29 · XỬ LÝ KHIẾU NẠI (ADMIN)
 * ========================================================================== */
export const AdminDisputesPage: React.FC = () => {
  const { state, resolveDispute } = useTikTeach();
  const isDisputesLoading = usePerceivedLoading([], 180);
  const [selectedId, setSelectedId] = useState<string>(state.disputes[0]?.id || '');
  const [authenticity, setAuthenticity] = useState('Đủ căn cứ xác thực');
  const [verdict, setVerdict] = useState('');
  const [moreInfo, setMoreInfo] = useState('');
  const [err, setErr] = useState('');
  const [moreInfoErr, setMoreInfoErr] = useState('');
  const [pending, setPending] = useState<null | 'resolve' | 'request'>(null);

  const active = state.disputes.find((d) => d.id === selectedId) || state.disputes[0];
  const labelEvidence = buildEvidenceLabeler(state);
  const activeEvidenceFiles: FileLinkItem[] = (active?.evidenceFileIds || []).map((id, idx) => ({
    id,
    label: labelEvidence(id, `Tệp minh chứng ${idx + 1}`),
  }));

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!active || pending) return;
    if (verdict.trim().length < 8) {
      setErr('Vui lòng nhập kết luận giải quyết chi tiết tối thiểu 8 ký tự.');
      return;
    }
    setPending('resolve');
    const res = await resolveDispute(active.id, authenticity, verdict.trim());
    setPending(null);
    if (!res.ok) {
      setErr(res.error || 'Không thể lưu kết luận, vui lòng thử lại.');
      return;
    }
    setVerdict('');
  };

  const handleRequestMoreInfo = async () => {
    setMoreInfoErr('');
    if (!active || pending) return;
    if (moreInfo.trim().length < 8) {
      setMoreInfoErr('Vui lòng mô tả minh chứng cần bổ sung tối thiểu 8 ký tự.');
      return;
    }
    setPending('request');
    const res = await resolveDispute(active.id, authenticity, '', moreInfo.trim());
    setPending(null);
    if (!res.ok) {
      setMoreInfoErr(res.error || 'Không thể gửi yêu cầu bổ sung, vui lòng thử lại.');
      return;
    }
    setMoreInfo('');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Xử lý khiếu nại</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Đánh giá bằng chứng từ phụ huynh và gia sư, ghi nhận mức độ xác thực và kết luận có người chịu trách nhiệm (POL23).
        </p>
      </div>

      <StateGuard
        isLoading={isDisputesLoading}
        loadingVariant="list"
        skeletonCount={4}
        isEmpty={state.disputes.length === 0}
        emptyTitle="Không có khiếu nại nào cần giải quyết."
      >
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-[#D8DFDC] bg-white p-4 shadow-[var(--shadow-surface)] lg:col-span-4">
            <h2 className="text-[16px] font-bold text-[#0F241D]">Danh sách khiếu nại ({state.disputes.length})</h2>
            <div className="mt-3 divide-y divide-[#D8DFDC]">
              {state.disputes.map((dsp) => (
                <button
                  key={dsp.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(dsp.id);
                    setErr('');
                    setMoreInfoErr('');
                  }}
                  className={`w-full rounded-lg px-3 py-3 text-left ${
                    active?.id === dsp.id ? 'bg-[#E8F2EE]/60' : 'hover:bg-[#ECEFED]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-bold text-[#0F241D]">{dsp.classCode}</span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[12px] font-semibold ${
                        dsp.status === 'Đã giải quyết'
                          ? 'border-[#235699] bg-[#EBF2FB] text-[#235699]'
                          : 'border-[#9A3412] bg-[#FDF0EA] text-[#9A3412]'
                      }`}
                    >
                      {dsp.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[14px] font-semibold text-[#1B5E4A]">{dsp.category}</p>
                  <p className="text-[14px] text-[#51605A]">
                    {dsp.caseType ? `${dsp.caseType} · ` : ''}Người gửi: {dsp.reporterName}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-8">
            {active && (
              <div className="space-y-5">
                <div className="border-b border-[#D8DFDC] pb-4">
                  <p className="font-mono-tabular text-[14px] font-bold text-[#1B5E4A]">
                    Mã lớp {active.classCode} · Gửi lúc {formatDateTimeVi(active.createdAt)}
                  </p>
                  <h2 className="mt-1 text-[22px] font-bold text-[#0F241D]">{active.category}</h2>
                  <p className="mt-1 text-[14px] text-[#51605A]">
                    Người gửi: <strong>{active.reporterName}</strong> ({active.reporterRole === 'parent' ? 'Phụ huynh' : 'Gia sư'})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[13px]">
                    <span className="rounded-md border border-[#D8DFDC] bg-[#ECEFED] px-2 py-0.5 font-semibold text-[#0F241D]">
                      Loại hồ sơ: {active.caseType || 'Khác'}
                    </span>
                    {active.reasonCategory && (
                      <span className="rounded-md border border-[#D8DFDC] bg-[#ECEFED] px-2 py-0.5 font-semibold text-[#0F241D]">
                        Nhóm lý do: {active.reasonCategory}
                      </span>
                    )}
                    <span className="rounded-md border border-[#9A3412] bg-[#FDF0EA] px-2 py-0.5 font-semibold text-[#9A3412]">
                      {active.status}
                    </span>
                  </div>
                </div>

                {active.caseType === 'Sau dạy thử' && active.status !== 'Đã giải quyết' && (
                  <p className="rounded-lg bg-[#ECEFED] p-3 text-[14px] text-[#51605A]">
                    Hồ sơ sau dạy thử nên được kết luận tại trang “Xử lý lớp sau dạy thử” để đồng thời cập nhật lớp, giao dịch và vi phạm.
                  </p>
                )}

                <div>
                  <h3 className="text-[14px] font-bold text-[#0F241D]">Mô tả sự việc</h3>
                  <p className="mt-1 text-[15px] text-[#0F241D]">{active.description}</p>
                </div>

                {active.requiresEvidence && active.evidenceDeadline && active.status !== 'Đã giải quyết' && (
                  <div className="rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3 text-[14px] text-[#9A3412]">
                    <strong>Đang chờ minh chứng</strong> ·{' '}
                    <DeadlineText deadlineIso={active.evidenceDeadline} prefix="Hạn gửi: " /> (
                    {formatDateTimeVi(active.evidenceDeadline)})
                  </div>
                )}

                {active.adminRequestNote && (
                  <div className="rounded-lg border border-[#D8DFDC] bg-[#ECEFED] p-3 text-[14px] text-[#0F241D]">
                    <strong>Yêu cầu bổ sung gần nhất của QTV:</strong> {active.adminRequestNote}
                  </div>
                )}

                <div>
                  <h3 className="text-[14px] font-bold text-[#0F241D]">Tệp minh chứng đính kèm</h3>
                  {active.evidenceFiles.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {active.evidenceFiles.map((file, idx) => (
                        <li
                          key={`${file}-${idx}`}
                          className="rounded-lg border border-[#D8DFDC] bg-[#ECEFED] px-3 py-1.5 font-mono-tabular text-[14px] text-[#0F241D]"
                        >
                          {file}
                        </li>
                      ))}
                    </ul>
                  )}
                  <FileLinkList
                    files={activeEvidenceFiles}
                    emptyText={active.evidenceFiles.length > 0 ? 'Không có tệp tải lên để mở trực tiếp.' : 'Chưa có tệp minh chứng.'}
                  />
                </div>

                {active.supplementNote && (
                  <div className="rounded-lg border border-[#D8DFDC] bg-[#E8F2EE]/40 p-3 text-[14px] text-[#0F241D]">
                    <strong>Thông tin bổ sung từ người gửi:</strong> {active.supplementNote}
                  </div>
                )}

                <div>
                  <h3 className="text-[14px] font-bold text-[#0F241D]">Tiến trình xử lý</h3>
                  <TimelineList items={active.timeline || []} />
                </div>

                {active.resolution ? (
                  <div className="rounded-lg border border-[#235699] bg-[#EBF2FB] p-4 text-[15px] text-[#235699]">
                    <p className="font-bold">Kết luận: {active.resolution.authenticity}</p>
                    <p className="mt-1">{active.resolution.verdict}</p>
                    <p className="mt-2 text-[14px]">
                      Người kết luận: {active.resolution.decidedBy} · {formatDateTimeVi(active.resolution.decidedAt)}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                  {/* HĐ20: yêu cầu bổ sung minh chứng */}
                  <div className="space-y-3 border-t border-[#D8DFDC] pt-4">
                    <h3 className="text-[18px] font-bold text-[#0F241D]">Yêu cầu bổ sung minh chứng</h3>
                    <p className="text-[14px] text-[#51605A]">
                      Các bên liên quan nhận thông báo và có {state.config.evidenceDeadlineHours ?? CONFIG_DEFAULTS.evidenceDeadlineHours} giờ để gửi minh chứng.
                    </p>
                    <InlineError message={moreInfoErr} />
                    <div>
                      <label htmlFor="dsp-more-info" className="block text-[14px] font-semibold text-[#0F241D]">
                        Nội dung cần bổ sung
                      </label>
                      <textarea
                        id="dsp-more-info"
                        rows={2}
                        value={moreInfo}
                        onChange={(e) => setMoreInfo(e.target.value)}
                        placeholder="VD: Cung cấp ảnh chụp tin nhắn hẹn lịch và nhật ký buổi dạy thử..."
                        className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[15px]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={pending !== null}
                      onClick={() => void handleRequestMoreInfo()}
                      className="tt-press min-h-[44px] rounded-lg border border-[#0F241D] px-5 text-[15px] font-semibold text-[#0F241D] hover:bg-[#ECEFED] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {pending === 'request' ? 'Đang gửi...' : 'Yêu cầu bổ sung minh chứng'}
                    </button>
                  </div>

                  <form onSubmit={handleResolve} className="space-y-4 border-t border-[#D8DFDC] pt-4">
                    <h3 className="text-[18px] font-bold text-[#0F241D]">Đánh giá &amp; Kết luận khiếu nại</h3>
                    <InlineError message={err} />
                    <div>
                      <label htmlFor="dsp-auth" className="block text-[14px] font-semibold text-[#0F241D]">
                        Mức độ xác thực minh chứng
                      </label>
                      <select
                        id="dsp-auth"
                        value={authenticity}
                        onChange={(e) => setAuthenticity(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                      >
                        <option value="Đủ căn cứ xác thực">Đủ căn cứ xác thực</option>
                        <option value="Cần đối chiếu thêm hai bên">Cần đối chiếu thêm hai bên</option>
                        <option value="Chưa đủ cơ sở kết luận">Chưa đủ cơ sở kết luận</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dsp-verdict" className="block text-[14px] font-semibold text-[#0F241D]">
                        Nội dung kết luận &amp; hướng xử lý quyền lợi
                      </label>
                      <textarea
                        id="dsp-verdict"
                        rows={3}
                        value={verdict}
                        onChange={(e) => setVerdict(e.target.value)}
                        placeholder="Ghi rõ kết luận xử lý, mức hoàn phí hoặc nhắc nhở liên quan..."
                        className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[15px]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={pending !== null}
                      className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {pending === 'resolve' ? 'Đang lưu...' : 'Lưu kết luận giải quyết'}
                    </button>
                  </form>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </StateGuard>
    </div>
  );
};

/* ============================================================================
 * PG-30 · QUẢN LÝ TÀI KHOẢN, CẢNH BÁO, HẠN CHẾ, CHẶN
 * ========================================================================== */
export const AdminAccountsPage: React.FC = () => {
  const { state, updateAccountRestriction } = useTikTeach();
  const [search, setSearch] = useState('');
  const isAccountsLoading = usePerceivedLoading([], 160);
  const [selectedAccId, setSelectedAccId] = useState<string>(state.accounts[0]?.id || '');
  const [targetLevel, setTargetLevel] = useState<AccountRestriction>('Cảnh báo');
  const [reason, setReason] = useState('');
  const [repDelta, setRepDelta] = useState<number>(-5);
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2>(0);
  const [permanentConfirmText, setPermanentConfirmText] = useState('');
  const [err, setErr] = useState('');
  const [pending, setPending] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.accounts.filter((a) => {
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.phone.includes(q)
      );
    });
  }, [state.accounts, search]);

  const activeAcc = filtered.find((a) => a.id === selectedAccId) || filtered[0];

  const startRestrictionFlow = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!activeAcc) return;
    if (reason.trim().length < 5) {
      setErr('Vui lòng nhập lý do rõ ràng (tối thiểu 5 ký tự) theo POL34.');
      return;
    }
    setPermanentConfirmText('');
    setConfirmStep(1);
  };

  const applyRestriction = async (level: AccountRestriction) => {
    if (!activeAcc || pending) return;
    setPending(true);
    setErr('');
    const res = await updateAccountRestriction(activeAcc.id, level, reason.trim(), repDelta);
    setPending(false);
    if (!res.ok) {
      setErr(res.error || 'Không thể cập nhật trạng thái tài khoản, vui lòng thử lại.');
      return;
    }
    setReason('');
    setPermanentConfirmText('');
    setConfirmStep(0);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8DFDC] pb-5">
        <div>
          <h1 className="text-[32px] font-bold text-[#0F241D]">Quản lý tài khoản &amp; hạn chế (POL34)</h1>
          <p className="mt-1 text-[16px] text-[#51605A]">
            Theo dõi lịch sử vi phạm, điều chỉnh điểm uy tín và áp dụng cảnh báo, tạm hạn chế hoặc chặn vĩnh viễn.
          </p>
        </div>
        <div className="w-full sm:w-72">
          <label htmlFor="acc-search" className="sr-only">
            Tìm tài khoản theo tên, email hoặc số điện thoại
          </label>
          <input
            id="acc-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên, email, SĐT..."
            className="min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
          />
        </div>
      </div>

      <StateGuard
        isLoading={isAccountsLoading}
        loadingVariant="table"
        skeletonCount={5}
        isEmpty={filtered.length === 0}
        emptyTitle="Không có tài khoản nào khớp từ khóa."
      >
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="overflow-x-auto rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)] lg:col-span-6">
            <table className="w-full border-collapse text-left text-[14px]">
              <thead className="border-b border-[#D8DFDC] bg-[#ECEFED]">
                <tr>
                  <th className="px-4 py-3 font-bold text-[#0F241D]">Tài khoản</th>
                  <th className="px-4 py-3 font-bold text-[#0F241D]">Vai trò</th>
                  <th className="px-4 py-3 text-right font-bold text-[#0F241D]">Uy tín</th>
                  <th className="px-4 py-3 font-bold text-[#0F241D]">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8DFDC]">
                {filtered.map((acc) => (
                  <tr
                    key={acc.id}
                    className={activeAcc?.id === acc.id ? 'bg-[#E8F2EE]/45' : 'hover:bg-[#ECEFED]/60'}
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedAccId(acc.id)}
                        className="text-left"
                      >
                        <p className="font-semibold text-[#0F241D]">{acc.fullName}</p>
                        <p className="text-[13px] text-[#51605A]">{acc.email}</p>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-[#51605A]">
                      {acc.role === 'parent' ? 'Phụ huynh' : acc.role === 'tutor' ? 'Gia sư' : 'Quản trị viên'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-bold text-[#0F241D]">
                      {acc.reputationScore}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-[13px] font-semibold ${
                          acc.restriction === 'Bình thường'
                            ? 'border-[#235699] bg-[#EBF2FB] text-[#235699]'
                            : acc.restriction === 'Cảnh báo'
                            ? 'border-[#9A3412] bg-[#FDF0EA] text-[#9A3412]'
                            : 'border-[#C22E2E] bg-[#FDECEC] text-[#C22E2E]'
                        }`}
                      >
                        {acc.restriction}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-6">
            {activeAcc && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D8DFDC] pb-4">
                  <div>
                    <h2 className="text-[22px] font-bold text-[#0F241D]">{activeAcc.fullName}</h2>
                    <p className="text-[14px] text-[#51605A]">
                      {activeAcc.email} · {activeAcc.phone}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[13px] text-[#51605A]">Điểm uy tín hiện tại</p>
                    <p className="font-mono-tabular text-[24px] font-bold text-[#0F241D]">
                      {activeAcc.reputationScore}/100
                    </p>
                  </div>
                </div>

                {activeAcc.restrictionReason && (
                  <div className="rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-3 text-[14px] text-[#9A3412]">
                    <strong>Lý do trạng thái hiện tại:</strong> {activeAcc.restrictionReason}
                  </div>
                )}

                <div>
                  <h3 className="text-[15px] font-bold text-[#0F241D]">Lịch sử vi phạm &amp; nhắc nhở</h3>
                  {activeAcc.violations.length === 0 ? (
                    <p className="mt-1 text-[14px] text-[#51605A]">Chưa có vi phạm nào được ghi nhận.</p>
                  ) : (
                    <ul className="mt-2 space-y-2 text-[14px]">
                      {activeAcc.violations.map((v) => (
                        <li key={v.id} className="rounded-lg border border-[#D8DFDC] bg-[#ECEFED] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#0F241D]">{v.level}</span>
                            <span className="font-mono-tabular text-[13px] text-[#51605A]">
                              {formatDateTimeVi(v.date)}
                            </span>
                          </div>
                          <p className="mt-1 text-[#51605A]">{v.note}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <form onSubmit={startRestrictionFlow} className="space-y-4 border-t border-[#D8DFDC] pt-4">
                  <h3 className="text-[17px] font-bold text-[#0F241D]">Cập nhật trạng thái tài khoản</h3>
                  {err && (
                    <div role="alert" className="rounded-lg border border-[#C22E2E] bg-[#FDECEC] p-3 text-[14px] font-semibold text-[#C22E2E]">
                      {err}
                    </div>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="acc-level" className="block text-[14px] font-semibold text-[#0F241D]">
                        Mức trạng thái mới
                      </label>
                      <select
                        id="acc-level"
                        value={targetLevel}
                        onChange={(e) => setTargetLevel(e.target.value as AccountRestriction)}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
                      >
                        <option value="Bình thường">Bình thường (Gỡ hạn chế)</option>
                        <option value="Cảnh báo">Cảnh báo</option>
                        <option value="Tạm hạn chế">Tạm hạn chế</option>
                        <option value="Chặn">Chặn vĩnh viễn</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="acc-delta" className="block text-[14px] font-semibold text-[#0F241D]">
                        Điều chỉnh điểm uy tín
                      </label>
                      <input
                        id="acc-delta"
                        type="number"
                        min={-50}
                        max={30}
                        value={repDelta}
                        onChange={(e) => setRepDelta(Number(e.target.value))}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 font-mono-tabular text-[15px]"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="acc-reason" className="block text-[14px] font-semibold text-[#0F241D]">
                      Lý do áp dụng (hiển thị cho người dùng theo POL34)
                    </label>
                    <textarea
                      id="acc-reason"
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Nhập căn cứ cụ thể và hướng dẫn rà soát lại..."
                      className="mt-1 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[15px]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={pending}
                    className={`tt-press min-h-[44px] rounded-lg px-6 text-[15px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                      targetLevel === 'Chặn'
                        ? 'bg-[#C22E2E] hover:opacity-90'
                        : 'bg-[#0F241D] hover:bg-[#1B5E4A]'
                    }`}
                  >
                    Áp dụng thay đổi trạng thái
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </StateGuard>

      {/* Step 1 Confirmation Modal */}
      <ConfirmModal
        open={confirmStep === 1}
        title={`Xác nhận chuyển trạng thái sang "${targetLevel}"`}
        consequence={
          targetLevel === 'Chặn'
            ? `Tài khoản ${activeAcc?.fullName || ''} sẽ bị chặn đăng nhập và toàn bộ thao tác ứng tuyển/đăng bài. Vì đây là hành động chặn vĩnh viễn, bạn cần xác nhận thêm bước thứ 2.`
            : `Hệ thống sẽ cập nhật trạng thái tài khoản ${activeAcc?.fullName || ''} sang "${targetLevel}" và ghi nhật ký kiểm toán.`
        }
        confirmLabel={
          targetLevel === 'Chặn' ? 'Tiếp tục bước xác nhận 2/2' : pending ? 'Đang áp dụng...' : 'Xác nhận áp dụng'
        }
        danger={targetLevel === 'Chặn' || targetLevel === 'Tạm hạn chế'}
        disableConfirm={pending}
        onCancel={() => {
          if (!pending) setConfirmStep(0);
        }}
        onConfirm={() => {
          if (!activeAcc) return;
          if (targetLevel === 'Chặn') {
            setErr('');
            setConfirmStep(2);
            return;
          }
          void applyRestriction(targetLevel);
        }}
      >
        {err ? <InlineError message={err} /> : null}
      </ConfirmModal>

      {/* Step 2 Confirmation Modal for Permanent Block */}
      <ConfirmModal
        open={confirmStep === 2}
        title="Xác nhận lần 2: Chặn vĩnh viễn tài khoản"
        consequence={`Hành động này sẽ khóa quyền truy cập của ${activeAcc?.fullName || ''} theo POL34. Nhập chính xác chữ CHAN để hoàn tất.`}
        confirmLabel={pending ? 'Đang khóa...' : 'Khóa vĩnh viễn tài khoản'}
        danger
        disableConfirm={pending || permanentConfirmText.trim().toUpperCase() !== 'CHAN'}
        onCancel={() => {
          if (!pending) setConfirmStep(0);
        }}
        onConfirm={() => {
          void applyRestriction('Chặn');
        }}
      >
        <div className="space-y-3">
          <InlineError message={err} />
          <div>
          <label htmlFor="block-confirm-word" className="block text-[14px] font-semibold text-[#0F241D]">
            Gõ <span className="font-mono-tabular font-bold text-[#C22E2E]">CHAN</span> để xác nhận
          </label>
          <input
            id="block-confirm-word"
            type="text"
            value={permanentConfirmText}
            onChange={(e) => setPermanentConfirmText(e.target.value)}
            placeholder="CHAN"
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 font-mono-tabular text-[15px]"
          />
          </div>
        </div>
      </ConfirmModal>
    </div>
  );
};

/* ============================================================================
 * PG-31 · BÁO CÁO & THỐNG KÊ
 * ========================================================================== */
export const AdminReportsPage: React.FC = () => {
  const { state } = useTikTeach();
  const [range, setRange] = useState<'7d' | '30d' | 'all'>('30d');

  const multiplier = range === '7d' ? 0.4 : range === '30d' ? 1 : 1.8;

  const totalPosts = Math.round(state.classes.length * multiplier);
  const totalApps = Math.round(state.applications.length * (range === '7d' ? 1 : 2.5));
  const totalTxAmount = state.transactions.reduce((sum, t) => sum + t.amount, 0);
  const refundCount = state.transactions.filter(
    (t) => t.status === 'Đang hoàn tiền' || t.status === 'Đã hoàn tiền'
  ).length;
  const openDisputes = state.disputes.length;
  const totalReviews = state.reviews.length;
  const officialOrDone = state.classes.filter(
    (c) => c.status === 'Dạy chính thức' || c.status === 'Đã kết thúc'
  ).length;
  const closeRate = state.classes.length
    ? Math.round((officialOrDone / state.classes.length) * 100)
    : 0;

  const chartSeries = [
    {
      label: 'Đang tuyển / Đã ứng tuyển',
      value: state.classes.filter((c) => c.status === 'Đang tuyển' || c.status === 'Đã ứng tuyển').length,
      patternId: 'hatch-navy',
    },
    {
      label: 'Chờ thanh toán / Đã mở',
      value: state.classes.filter(
        (c) => c.status === 'Được chọn' || c.status === 'Chờ thanh toán' || c.status === 'Đã mở thông tin' || c.status === 'Chờ dạy thử'
      ).length,
      patternId: 'hatch-slate',
    },
    {
      label: 'Dạy chính thức / Kết thúc',
      value: officialOrDone,
      patternId: 'hatch-dots',
    },
    {
      label: 'Chờ xử lý / Đã hủy',
      value: state.classes.filter((c) => c.status === 'Chờ xử lý' || c.status === 'Đã hủy').length,
      patternId: 'hatch-cross',
    },
  ];
  const maxVal = Math.max(1, ...chartSeries.map((s) => s.value));

  const handleExportReport = () => {
    exportCsv(
      `tikteach-bao-cao-${range}.csv`,
      ['Chỉ số', 'Giá trị'],
      [
        ['Khoảng thời gian', range === '7d' ? '7 ngày gần nhất' : range === '30d' ? '30 ngày gần nhất' : 'Toàn thời gian'],
        ['Số bài đăng lớp học', totalPosts],
        ['Lượt gia sư ứng tuyển', totalApps],
        ['Tổng giá trị giao dịch (VND)', totalTxAmount],
        ['Yêu cầu hoàn tiền', refundCount],
        ['Tổng hồ sơ khiếu nại', openDisputes],
        ['Tổng đánh giá hoàn thành', totalReviews],
        ['Tỷ lệ chốt lớp chính thức (%)', closeRate],
      ]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8DFDC] pb-5">
        <div>
          <h1 className="text-[32px] font-bold text-[#0F241D]">Báo cáo &amp; Thống kê vận hành</h1>
          <p className="mt-1 text-[16px] text-[#51605A]">
            Tổng hợp số lượng bài đăng, lượt ứng tuyển, giao dịch phí nhận lớp, hoàn tiền và tỷ lệ chốt lớp.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="rep-range" className="sr-only">
            Chọn khoảng thời gian báo cáo
          </label>
          <select
            id="rep-range"
            value={range}
            onChange={(e) => setRange(e.target.value as '7d' | '30d' | 'all')}
            className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D]"
          >
            <option value="7d">7 ngày gần nhất</option>
            <option value="30d">30 ngày gần nhất</option>
            <option value="all">Toàn thời gian</option>
          </select>
          <button
            type="button"
            onClick={handleExportReport}
            className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>Xuất báo cáo CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Bài đăng lớp học', val: formatNumberVi(totalPosts) },
          { label: 'Lượt ứng tuyển', val: formatNumberVi(totalApps) },
          { label: 'Tổng giao dịch', val: formatVnd(totalTxAmount) },
          { label: 'Tỷ lệ chốt lớp chính thức', val: `${closeRate}%` },
          { label: 'Giao dịch hoàn / chờ hoàn', val: formatNumberVi(refundCount) },
          { label: 'Hồ sơ khiếu nại', val: formatNumberVi(openDisputes) },
          { label: 'Đánh giá đã ghi nhận', val: formatNumberVi(totalReviews) },
          { label: 'Gia sư xác minh OCR', val: formatNumberVi(state.tutors.filter((t) => t.ocrStatus === 'Đã xác minh').length) },
        ].map((kpi) => (
          <div key={kpi.label} className="tt-surface-card rounded-xl border border-[#D8DFDC] bg-white p-5">
            <p className="text-[14px] font-medium text-[#51605A]">{kpi.label}</p>
            <p className="mt-2 font-mono-tabular text-[26px] font-bold text-[#0F241D]">{kpi.val}</p>
          </div>
        ))}
      </div>

      {/* Accessible Chart with SVG Patterns + Text + Equivalent HTML Table */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-7">
          <h2 className="font-display text-[21px] font-bold text-[#0F241D]">Phân bổ trạng thái lớp học</h2>
          <p className="tt-caption mt-1 text-[#51605A]">
            Biểu đồ sử dụng hoa văn hình học phân biệt kèm nhãn số liệu trực tiếp trên từng cột.
          </p>
          <div className="mt-6 overflow-x-auto">
            <svg
              viewBox="0 0 640 280"
              role="img"
              aria-label="Biểu đồ phân bổ trạng thái lớp học theo bốn nhóm"
              className="w-full min-w-[460px]"
            >
              <defs>
                <pattern id="hatch-navy" width="8" height="8" patternUnits="userSpaceOnUse">
                  <rect width="8" height="8" fill="#0F241D" />
                </pattern>
                <pattern id="hatch-slate" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="8" height="8" fill="#E8F2EE" />
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#1B5E4A" strokeWidth="3" />
                </pattern>
                <pattern id="hatch-dots" width="8" height="8" patternUnits="userSpaceOnUse">
                  <rect width="8" height="8" fill="#EBF2FB" />
                  <circle cx="4" cy="4" r="1.8" fill="#235699" />
                </pattern>
                <pattern id="hatch-cross" width="8" height="8" patternUnits="userSpaceOnUse">
                  <rect width="8" height="8" fill="#FDF0EA" />
                  <path d="M0 0L8 8M8 0L0 8" stroke="#C84B28" strokeWidth="1.5" />
                </pattern>
              </defs>

              <line x1="40" y1="220" x2="620" y2="220" stroke="#0F241D" strokeWidth="1.5" />
              {chartSeries.map((bar, idx) => {
                const barWidth = 90;
                const x = 68 + idx * 140;
                const barHeight = Math.round((bar.value / maxVal) * 165);
                const y = 220 - barHeight;
                return (
                  <g key={bar.label}>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx="4"
                      fill={`url(#${bar.patternId})`}
                      stroke="#0F241D"
                      strokeWidth="1.5"
                    />
                    <text
                      x={x + barWidth / 2}
                      y={y - 8}
                      textAnchor="middle"
                      fill="#0F241D"
                      fontSize="14"
                      fontWeight="700"
                    >
                      {bar.value} lớp
                    </text>
                    <text
                      x={x + barWidth / 2}
                      y={244}
                      textAnchor="middle"
                      fill="#0F241D"
                      fontSize="12"
                      fontWeight="600"
                    >
                      {bar.label.split(' / ')[0]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-5">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Bảng số liệu tương đương</h2>
          <table className="mt-4 w-full border-collapse text-left text-[14px]">
            <thead className="border-b border-[#D8DFDC] bg-[#ECEFED]">
              <tr>
                <th className="px-3 py-2.5 font-bold text-[#0F241D]">Nhóm trạng thái</th>
                <th className="px-3 py-2.5 text-right font-bold text-[#0F241D]">Số lớp</th>
                <th className="px-3 py-2.5 text-right font-bold text-[#0F241D]">Tỷ trọng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8DFDC]">
              {chartSeries.map((item) => {
                const pct = state.classes.length
                  ? Math.round((item.value / state.classes.length) * 100)
                  : 0;
                return (
                  <tr key={item.label}>
                    <td className="px-3 py-3 font-medium text-[#0F241D]">{item.label}</td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-bold text-[#0F241D]">
                      {item.value}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular text-[#51605A]">{pct}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * PG-32 · NHẬT KÝ HỆ THỐNG (CHỈ ĐỌC)
 * ========================================================================== */
export const AdminAuditLogsPage: React.FC = () => {
  const { state } = useTikTeach();
  const [actorFilter, setActorFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const isLogsLoading = usePerceivedLoading([], 160);

  const logs = useMemo(() => {
    const aq = actorFilter.trim().toLowerCase();
    const acq = actionFilter.trim().toLowerCase();
    return state.auditLogs.filter((log) => {
      if (aq && !log.actor.toLowerCase().includes(aq) && !log.actorRole.toLowerCase().includes(aq)) {
        return false;
      }
      if (acq && !log.action.toLowerCase().includes(acq) && !log.detail.toLowerCase().includes(acq)) {
        return false;
      }
      if (fromDate && log.createdAt.slice(0, 10) < fromDate) return false;
      return true;
    });
  }, [state.auditLogs, actorFilter, actionFilter, fromDate]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Nhật ký kiểm toán hệ thống (Chỉ đọc)</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Lưu vết mọi thao tác kiểm duyệt, mở ảnh căn cước (POL30), thanh toán và thay đổi cấu hình. Nhật ký không hỗ trợ chỉnh sửa hoặc xóa.
        </p>
      </div>

      <div className="grid gap-4 rounded-xl border border-[#D8DFDC] bg-white p-4 shadow-[var(--shadow-surface)] sm:grid-cols-3">
        <div>
          <label htmlFor="log-actor" className="block text-[14px] font-semibold text-[#0F241D]">
            Người thực hiện
          </label>
          <input
            id="log-actor"
            type="search"
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            placeholder="Tên hoặc vai trò..."
            className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
          />
        </div>
        <div>
          <label htmlFor="log-action" className="block text-[14px] font-semibold text-[#0F241D]">
            Hành động / nội dung
          </label>
          <input
            id="log-action"
            type="search"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder="VD: POL30, Duyệt, Cấu hình..."
            className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
          />
        </div>
        <div>
          <label htmlFor="log-date" className="block text-[14px] font-semibold text-[#0F241D]">
            Từ ngày
          </label>
          <input
            id="log-date"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
          />
        </div>
      </div>

      <StateGuard
        isLoading={isLogsLoading}
        loadingVariant="table"
        skeletonCount={6}
        isEmpty={logs.length === 0}
        emptyTitle="Không có bản ghi."
      >
        <div className="overflow-x-auto rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)]">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead className="border-b border-[#D8DFDC] bg-[#ECEFED]">
              <tr>
                <th className="px-4 py-3 font-bold text-[#0F241D]">Thời gian</th>
                <th className="px-4 py-3 font-bold text-[#0F241D]">Người thực hiện</th>
                <th className="px-4 py-3 font-bold text-[#0F241D]">Hành động</th>
                <th className="px-4 py-3 font-bold text-[#0F241D]">Đối tượng</th>
                <th className="px-4 py-3 font-bold text-[#0F241D]">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8DFDC]">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-[#ECEFED]/60">
                  <td className="px-4 py-3 font-mono-tabular whitespace-nowrap text-[#51605A]">
                    {formatDateTimeVi(log.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F241D]">{log.actor}</p>
                    <p className="text-[13px] text-[#51605A]">{log.actorRole}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#1B5E4A]">{log.action}</td>
                  <td className="px-4 py-3 font-mono-tabular text-[#0F241D]">{log.target}</td>
                  <td className="px-4 py-3 text-[#51605A]">{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </StateGuard>
    </div>
  );
};

/* ============================================================================
 * PG-33 · CẤU HÌNH THAM SỐ HỆ THỐNG
 * ========================================================================== */
type ModerationKeyword = NonNullable<SystemConfig['moderationKeywords']>[number];
type KeywordCategory = ModerationKeyword['category'];

const KEYWORD_CATEGORIES: readonly { id: KeywordCategory; label: string }[] = [
  { id: 'spam', label: 'Spam / quảng cáo' },
  { id: 'nhạy cảm', label: 'Nội dung nhạy cảm' },
  { id: 'lừa đảo', label: 'Dấu hiệu lừa đảo' },
];

type KeywordTextMap = Record<KeywordCategory, string>;

const normalizeConfig = (c: SystemConfig): SystemConfig => ({
  ...c,
  placementFeeRate: c.placementFeeRate ?? CONFIG_DEFAULTS.placementFeeRate,
  maxApplicants: c.maxApplicants ?? CONFIG_DEFAULTS.maxApplicants,
  applicationWindowHours: c.applicationWindowHours ?? CONFIG_DEFAULTS.applicationWindowHours,
  offerResponseHours: c.offerResponseHours ?? CONFIG_DEFAULTS.offerResponseHours,
  evidenceDeadlineHours: c.evidenceDeadlineHours ?? CONFIG_DEFAULTS.evidenceDeadlineHours,
  rankWeightMatch: c.rankWeightMatch ?? CONFIG_DEFAULTS.rankWeightMatch,
});

const keywordsToText = (list: ModerationKeyword[] | undefined): KeywordTextMap => {
  const out: KeywordTextMap = { spam: '', 'nhạy cảm': '', 'lừa đảo': '' };
  for (const cat of KEYWORD_CATEGORIES) {
    out[cat.id] = (list || [])
      .filter((k) => k.category === cat.id)
      .map((k) => k.keyword)
      .join(', ');
  }
  return out;
};

/** Tách từ khóa theo dấu phẩy hoặc xuống dòng, bỏ trùng (không phân biệt hoa thường) */
const parseKeywordText = (text: string): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[,\n]/)) {
    const kw = raw.trim();
    const key = kw.toLowerCase();
    if (!kw || seen.has(key)) continue;
    seen.add(key);
    out.push(kw);
  }
  return out;
};

const formatPct = (rate: number) => `${Math.round(rate * 10000) / 100}%`;

const isPositiveInt = (n: number | undefined) => typeof n === 'number' && Number.isInteger(n) && n >= 1;

const validateConfig = (c: SystemConfig): string[] => {
  const errors: string[] = [];
  if (!Number.isFinite(c.placementFee) || c.placementFee < 0) errors.push('Phí nhận lớp tối thiểu không hợp lệ.');
  const rate = Number(c.placementFeeRate);
  if (!(rate >= 0.3 && rate <= 0.35)) errors.push('Tỷ lệ phí nhận lớp phải trong khoảng 30–35% (BR01).');
  const maxApp = Number(c.maxApplicants);
  if (!Number.isInteger(maxApp) || maxApp < 1 || maxApp > 5) errors.push('Số ứng viên tối đa phải là số nguyên từ 1 đến 5 (BR03).');
  const w = Number(c.rankWeightMatch);
  if (!(w >= 0 && w <= 1)) errors.push('Trọng số xếp hạng phải trong khoảng 0–1 (BR04).');
  if (!(c.paymentDeadlineHours > 0)) errors.push('Thời hạn thanh toán phải lớn hơn 0.');
  if (!(c.trialWarningDays > 0)) errors.push('Ngưỡng cảnh báo lịch dạy thử phải lớn hơn 0.');
  if (!(c.maxUploadMb > 0)) errors.push('Dung lượng tệp tải lên phải lớn hơn 0.');
  if (!isPositiveInt(c.applicationWindowHours)) errors.push('Cửa sổ ứng tuyển phải là số giờ nguyên từ 1 trở lên.');
  if (!isPositiveInt(c.offerResponseHours)) errors.push('Hạn gia sư phản hồi phải là số giờ nguyên từ 1 trở lên.');
  if (!isPositiveInt(c.evidenceDeadlineHours)) errors.push('Hạn gửi minh chứng phải là số giờ nguyên từ 1 trở lên.');
  return errors;
};

const NumberField: React.FC<{
  id: string;
  label: string;
  value: number | undefined;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
}> = ({ id, label, value, onChange, min, max, step, hint }) => (
  <div>
    <label htmlFor={id} className="block text-[14px] font-semibold text-[#0F241D]">
      {label}
    </label>
    <input
      id={id}
      type="number"
      min={min}
      max={max}
      step={step}
      value={value === undefined || Number.isNaN(value) ? '' : value}
      onChange={(e) => onChange(e.target.value === '' ? Number.NaN : Number(e.target.value))}
      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 font-mono-tabular text-[15px]"
    />
    {hint && <p className="mt-1 text-[13px] text-[#51605A]">{hint}</p>}
  </div>
);

export const AdminConfigPage: React.FC = () => {
  const { state, updateSystemConfig } = useTikTeach();
  const [draft, setDraft] = useState<SystemConfig>(() => normalizeConfig(structuredClone(state.config)));
  const [keywordText, setKeywordText] = useState<KeywordTextMap>(() =>
    keywordsToText(state.config.moderationKeywords)
  );
  const [newParentReason, setNewParentReason] = useState('');
  const [newTutorReason, setNewTutorReason] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [saveErr, setSaveErr] = useState('');

  const baseline = useMemo(() => normalizeConfig(state.config), [state.config]);

  /** Để trống cả ba ô → giữ nguyên danh sách hiện hành (hoặc mặc định hệ thống) */
  const parsedKeywords = useMemo<ModerationKeyword[] | undefined>(() => {
    const list = KEYWORD_CATEGORIES.flatMap((cat) =>
      parseKeywordText(keywordText[cat.id]).map((keyword) => ({ keyword, category: cat.id }))
    );
    return list.length > 0 ? list : state.config.moderationKeywords;
  }, [keywordText, state.config.moderationKeywords]);

  const nextConfig = useMemo<SystemConfig>(
    () => ({ ...draft, moderationKeywords: parsedKeywords }),
    [draft, parsedKeywords]
  );

  const validationErrors = useMemo(() => validateConfig(nextConfig), [nextConfig]);

  const changesDiff = useMemo(() => {
    const diffs: { field: string; oldVal: string; newVal: string }[] = [];
    const pushIf = (changed: boolean, field: string, oldVal: string, newVal: string) => {
      if (changed) diffs.push({ field, oldVal, newVal });
    };
    pushIf(
      nextConfig.placementFeeRate !== baseline.placementFeeRate,
      'Tỷ lệ phí nhận lớp (BR01)',
      formatPct(baseline.placementFeeRate ?? 0),
      formatPct(nextConfig.placementFeeRate ?? 0)
    );
    pushIf(
      nextConfig.placementFee !== baseline.placementFee,
      'Phí nhận lớp tối thiểu',
      formatVnd(baseline.placementFee),
      formatVnd(nextConfig.placementFee)
    );
    pushIf(
      nextConfig.maxApplicants !== baseline.maxApplicants,
      'Số ứng viên tối đa mỗi lớp (BR03)',
      `${baseline.maxApplicants} ứng viên`,
      `${nextConfig.maxApplicants} ứng viên`
    );
    pushIf(
      nextConfig.applicationWindowHours !== baseline.applicationWindowHours,
      'Cửa sổ ứng tuyển sau khi duyệt',
      `${baseline.applicationWindowHours} giờ`,
      `${nextConfig.applicationWindowHours} giờ`
    );
    pushIf(
      nextConfig.offerResponseHours !== baseline.offerResponseHours,
      'Hạn gia sư phản hồi yêu cầu nhận lớp',
      `${baseline.offerResponseHours} giờ`,
      `${nextConfig.offerResponseHours} giờ`
    );
    pushIf(
      nextConfig.paymentDeadlineHours !== baseline.paymentDeadlineHours,
      'Thời hạn thanh toán (giờ)',
      `${baseline.paymentDeadlineHours} giờ`,
      `${nextConfig.paymentDeadlineHours} giờ`
    );
    pushIf(
      nextConfig.evidenceDeadlineHours !== baseline.evidenceDeadlineHours,
      'Hạn gửi minh chứng',
      `${baseline.evidenceDeadlineHours} giờ`,
      `${nextConfig.evidenceDeadlineHours} giờ`
    );
    pushIf(
      nextConfig.trialWarningDays !== baseline.trialWarningDays,
      'Ngưỡng cảnh báo lịch dạy thử (POL14)',
      `${baseline.trialWarningDays} ngày`,
      `${nextConfig.trialWarningDays} ngày`
    );
    pushIf(
      nextConfig.rankWeightMatch !== baseline.rankWeightMatch,
      'Trọng số độ phù hợp khi xếp hạng (BR04)',
      String(baseline.rankWeightMatch),
      String(nextConfig.rankWeightMatch)
    );
    pushIf(
      nextConfig.maxUploadMb !== baseline.maxUploadMb,
      'Dung lượng tệp tải lên tối đa',
      `${baseline.maxUploadMb} MB`,
      `${nextConfig.maxUploadMb} MB`
    );
    pushIf(
      JSON.stringify(nextConfig.moderationKeywords ?? null) !== JSON.stringify(state.config.moderationKeywords ?? null),
      'Từ khóa kiểm duyệt tự động',
      state.config.moderationKeywords ? `${state.config.moderationKeywords.length} từ khóa` : 'Mặc định hệ thống',
      nextConfig.moderationKeywords ? `${nextConfig.moderationKeywords.length} từ khóa` : 'Mặc định hệ thống'
    );
    pushIf(
      JSON.stringify(nextConfig.parentRejectReasons) !== JSON.stringify(baseline.parentRejectReasons),
      'Danh mục lý do không tiếp tục (Phụ huynh)',
      `${baseline.parentRejectReasons.length} mục`,
      `${nextConfig.parentRejectReasons.length} mục`
    );
    pushIf(
      JSON.stringify(nextConfig.tutorRejectReasons) !== JSON.stringify(baseline.tutorRejectReasons),
      'Danh mục lý do không tiếp tục (Gia sư)',
      `${baseline.tutorRejectReasons.length} mục`,
      `${nextConfig.tutorRejectReasons.length} mục`
    );
    return diffs;
  }, [nextConfig, baseline, state.config.moderationKeywords]);

  const addReason = (side: 'parent' | 'tutor') => {
    const text = (side === 'parent' ? newParentReason : newTutorReason).trim();
    if (text.length < 4) return;
    setDraft((prev) => ({
      ...prev,
      ...(side === 'parent'
        ? {
            parentRejectReasons: [...prev.parentRejectReasons, { label: text, involvesOtherParty: false }],
          }
        : {
            tutorRejectReasons: [...prev.tutorRejectReasons, { label: text, involvesOtherParty: false }],
          }),
    }));
    if (side === 'parent') setNewParentReason('');
    else setNewTutorReason('');
  };

  const setField = <K extends keyof SystemConfig>(key: K) => (value: SystemConfig[K]) => {
    setSavedNotice('');
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    setDraft(normalizeConfig(structuredClone(state.config)));
    setKeywordText(keywordsToText(state.config.moderationKeywords));
    setSaveErr('');
    setSavedNotice('');
  };

  const handleSave = async () => {
    if (pending || validationErrors.length > 0) return;
    setPending(true);
    setSaveErr('');
    const res = await updateSystemConfig(structuredClone(nextConfig));
    setPending(false);
    if (!res.ok) {
      setSaveErr(res.error || 'Không thể lưu cấu hình, vui lòng thử lại.');
      return;
    }
    setPreviewOpen(false);
    setSavedNotice('Đã lưu cấu hình mới và ghi nhận vào nhật ký kiểm toán.');
  };

  const feeRatePct =
    draft.placementFeeRate === undefined || Number.isNaN(draft.placementFeeRate)
      ? undefined
      : Math.round(draft.placementFeeRate * 10000) / 100;
  const keywordCount = KEYWORD_CATEGORIES.reduce((sum, cat) => sum + parseKeywordText(keywordText[cat.id]).length, 0);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Cấu hình tham số hệ thống (NFR-06)</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Điều chỉnh tham số động không cần triển khai lại mã nguồn. Mọi thay đổi bắt buộc xem trước đối chiếu giá trị cũ → mới trước khi lưu.
        </p>
      </div>

      {savedNotice && (
        <div role="status" aria-live="polite" className="rounded-xl border border-[#235699] bg-[#EBF2FB] p-4 text-[15px] font-semibold text-[#235699]">
          {savedNotice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-6">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Phí nhận lớp &amp; tuyển chọn</h2>
          <NumberField
            id="cfg-fee-rate"
            label="Tỷ lệ phí nhận lớp trên học phí tháng đầu (%) — BR01"
            value={feeRatePct}
            min={30}
            max={35}
            step={0.5}
            onChange={(pct) => setField('placementFeeRate')(Number.isNaN(pct) ? Number.NaN : pct / 100)}
            hint="Cho phép từ 30% đến 35%."
          />
          <NumberField
            id="cfg-fee"
            label="Phí nhận lớp tối thiểu (VNĐ)"
            value={draft.placementFee}
            min={0}
            step={10000}
            onChange={setField('placementFee')}
            hint="Chặn dưới khi học phí tháng đầu quá thấp."
          />
          <NumberField
            id="cfg-max-applicants"
            label="Số ứng viên tối đa mỗi lớp — BR03"
            value={draft.maxApplicants}
            min={1}
            max={5}
            step={1}
            onChange={setField('maxApplicants')}
            hint="Số nguyên từ 1 đến 5."
          />
          <NumberField
            id="cfg-rank-weight"
            label="Trọng số độ phù hợp khi xếp hạng — BR04"
            value={draft.rankWeightMatch}
            min={0}
            max={1}
            step={0.05}
            onChange={setField('rankWeightMatch')}
            hint={
              draft.rankWeightMatch !== undefined && !Number.isNaN(draft.rankWeightMatch)
                ? `Điểm xếp hạng = ${draft.rankWeightMatch} × độ phù hợp + ${Math.round((1 - draft.rankWeightMatch) * 100) / 100} × uy tín.`
                : 'Giá trị từ 0 đến 1.'
            }
          />
          <NumberField
            id="cfg-mb"
            label="Dung lượng tệp tải lên tối đa (MB)"
            value={draft.maxUploadMb}
            min={1}
            max={25}
            onChange={setField('maxUploadMb')}
          />
        </div>

        <div className="space-y-5 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-6">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Thời hạn quy trình</h2>
          <NumberField
            id="cfg-app-window"
            label="Cửa sổ ứng tuyển tính từ lúc duyệt bài (giờ)"
            value={draft.applicationWindowHours}
            min={1}
            step={1}
            onChange={setField('applicationWindowHours')}
          />
          <NumberField
            id="cfg-offer-hours"
            label="Hạn gia sư phản hồi yêu cầu nhận lớp (giờ)"
            value={draft.offerResponseHours}
            min={1}
            step={1}
            onChange={setField('offerResponseHours')}
          />
          <NumberField
            id="cfg-hours"
            label="Thời hạn thanh toán sau khi nhận lời (giờ)"
            value={draft.paymentDeadlineHours}
            min={1}
            max={72}
            onChange={setField('paymentDeadlineHours')}
          />
          <NumberField
            id="cfg-evidence-hours"
            label="Hạn gửi minh chứng khi QTV yêu cầu (giờ)"
            value={draft.evidenceDeadlineHours}
            min={1}
            step={1}
            onChange={setField('evidenceDeadlineHours')}
          />
          <NumberField
            id="cfg-days"
            label="Ngưỡng cảnh báo lịch dạy thử (ngày — POL14)"
            value={draft.trialWarningDays}
            min={3}
            max={30}
            onChange={setField('trialWarningDays')}
          />
        </div>
      </div>

      {/* HĐ7 (2.2.1): từ khóa kiểm duyệt tự động */}
      <div className="space-y-4 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <div>
          <h2 className="text-[20px] font-bold text-[#0F241D]">Từ khóa kiểm duyệt tự động ({keywordCount})</h2>
          <p className="mt-1 text-[14px] text-[#51605A]">
            Phân tách bằng dấu phẩy hoặc xuống dòng. Để trống cả ba ô sẽ giữ nguyên danh sách hiện hành
            {state.config.moderationKeywords ? '' : ' (đang dùng danh sách mặc định của hệ thống)'}.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {KEYWORD_CATEGORIES.map((cat) => (
            <div key={cat.id}>
              <label htmlFor={`cfg-kw-${cat.id}`} className="block text-[14px] font-semibold text-[#0F241D]">
                {cat.label} ({parseKeywordText(keywordText[cat.id]).length})
              </label>
              <textarea
                id={`cfg-kw-${cat.id}`}
                rows={4}
                value={keywordText[cat.id]}
                onChange={(e) => {
                  const value = e.target.value;
                  setSavedNotice('');
                  setKeywordText((prev) => ({ ...prev, [cat.id]: value }));
                }}
                className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[14px]"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)]">
        <h2 className="text-[20px] font-bold text-[#0F241D]">Danh mục lý do sau dạy thử (tách 2 vai trò)</h2>
        <div className="grid gap-6 md:grid-cols-2">
          {/* Parent reasons */}
          <div>
            <h3 className="text-[15px] font-bold text-[#0F241D]">Lý do dành cho Phụ huynh</h3>
            <ul className="mt-2 space-y-2">
              {draft.parentRejectReasons.map((r, idx) => (
                <li
                  key={`${r.label}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#D8DFDC] bg-[#ECEFED] px-3 py-2 text-[14px]"
                >
                  <span>{r.label}</span>
                  <button
                    type="button"
                    aria-label={`Xóa lý do phụ huynh ${r.label}`}
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        parentRejectReasons: p.parentRejectReasons.filter((_, i) => i !== idx),
                      }))
                    }
                    className="tt-press inline-flex h-8 w-8 items-center justify-center rounded-md text-[#C22E2E] hover:bg-white"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={newParentReason}
                onChange={(e) => setNewParentReason(e.target.value)}
                placeholder="Thêm lý do cho phụ huynh..."
                className="min-h-[44px] flex-1 rounded-lg border border-[#D8DFDC] px-3 text-[14px]"
              />
              <button
                type="button"
                onClick={() => addReason('parent')}
                className="tt-press inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#0F241D] px-4 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Thêm
              </button>
            </div>
          </div>

          {/* Tutor reasons */}
          <div>
            <h3 className="text-[15px] font-bold text-[#0F241D]">Lý do dành cho Gia sư</h3>
            <ul className="mt-2 space-y-2">
              {draft.tutorRejectReasons.map((r, idx) => (
                <li
                  key={`${r.label}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#D8DFDC] bg-[#ECEFED] px-3 py-2 text-[14px]"
                >
                  <span>{r.label}</span>
                  <button
                    type="button"
                    aria-label={`Xóa lý do gia sư ${r.label}`}
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        tutorRejectReasons: p.tutorRejectReasons.filter((_, i) => i !== idx),
                      }))
                    }
                    className="tt-press inline-flex h-8 w-8 items-center justify-center rounded-md text-[#C22E2E] hover:bg-white"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={newTutorReason}
                onChange={(e) => setNewTutorReason(e.target.value)}
                placeholder="Thêm lý do cho gia sư..."
                className="min-h-[44px] flex-1 rounded-lg border border-[#D8DFDC] px-3 text-[14px]"
              />
              <button
                type="button"
                onClick={() => addReason('tutor')}
                className="tt-press inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#0F241D] px-4 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Thêm
              </button>
            </div>
          </div>
        </div>
      </div>

      {validationErrors.length > 0 && (
        <div role="alert" className="rounded-xl border border-[#C22E2E] bg-[#FDECEC] p-4 text-[14px] text-[#C22E2E]">
          <p className="font-bold">Cần sửa trước khi lưu:</p>
          <ul className="mt-1 list-disc pl-5">
            {validationErrors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {!previewOpen && <InlineError message={saveErr} />}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)]">
        <p className="text-[15px] text-[#51605A]">
          {changesDiff.length > 0
            ? `Có ${changesDiff.length} nhóm tham số thay đổi so với cấu hình hiện hành.`
            : 'Chưa có thay đổi nào so với cấu hình hiện hành.'}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={handleReset}
            className="tt-press min-h-[44px] rounded-lg border border-[#0F241D] px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED] disabled:opacity-50"
          >
            Hoàn tác
          </button>
          <button
            type="button"
            disabled={changesDiff.length === 0 || validationErrors.length > 0 || pending}
            onClick={() => {
              setSaveErr('');
              setPreviewOpen(true);
            }}
            className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[14px] font-semibold text-white hover:bg-[#1B5E4A] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Xem trước thay đổi &amp; Lưu
          </button>
        </div>
      </div>

      <ConfirmModal
        open={previewOpen}
        title="Xem trước đối chiếu cấu hình trước khi áp dụng"
        consequence="Các thay đổi dưới đây sẽ có hiệu lực ngay với giao dịch và lớp học mới, đồng thời được ghi vào nhật ký hệ thống."
        confirmLabel={pending ? 'Đang lưu...' : 'Xác nhận lưu cấu hình'}
        disableConfirm={pending || validationErrors.length > 0}
        onCancel={() => {
          if (!pending) setPreviewOpen(false);
        }}
        onConfirm={() => {
          void handleSave();
        }}
      >
        <div className="space-y-3">
          <InlineError message={saveErr} />
          <div className="overflow-x-auto rounded-lg border border-[#D8DFDC]">
            <table className="w-full border-collapse text-left text-[14px]">
              <thead className="border-b border-[#D8DFDC] bg-[#ECEFED]">
                <tr>
                  <th className="px-3 py-2 font-bold text-[#0F241D]">Tham số</th>
                  <th className="px-3 py-2 font-bold text-[#51605A]">Giá trị cũ</th>
                  <th className="px-3 py-2 font-bold text-[#0F241D]">Giá trị mới</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8DFDC]">
                {changesDiff.map((d) => (
                  <tr key={d.field}>
                    <td className="px-3 py-2 font-semibold text-[#0F241D]">{d.field}</td>
                    <td className="px-3 py-2 font-mono-tabular text-[#51605A]">{d.oldVal}</td>
                    <td className="px-3 py-2 font-mono-tabular font-bold text-[#235699]">{d.newVal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </ConfirmModal>
    </div>
  );
};
