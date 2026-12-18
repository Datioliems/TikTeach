import { canReviewIdentity, declarations, manualCheck, reviewLabels, reviewVersion, verdicts } from '../../../utils/manualReview';
import { formatPlacementRate, MAX_PLACEMENT_FEE_RATE, MIN_PLACEMENT_FEE_RATE } from '../../../utils/placementFee';
import { getOcrComparisonLabel } from '../../../utils/ocrFields';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import { refundBlockReason } from '../../../utils/trialPolicy';
import { IMAGE_ASSETS } from '../../../data/seedData';
import { useTikTeach } from '../../../store/TikTeachContext';
import { AccountRestriction, SystemConfig } from '../../../types/tikteach';
import { TuitionAnalyticsCharts } from '../../../components/TuitionAnalyticsCharts';
import { usePerceivedLoading } from '../../../components/ui/EditorialSkeletons';
import {
  ConfirmModal,
  DeadlineText,
  ResilientImage,
  StateGuard,
  StatusBadge,
} from '../../../components/ui/SharedUI';
import {
  exportCsv,
  formatDateTimeVi,
  formatDateVi,
  formatNumberVi,
  formatVnd,
  getCountdownInfo,
} from '../../../utils/format';

/* ============================================================================
 * PG-24 · TỔNG QUAN QUẢN TRỊ
 * ========================================================================== */
export const AdminDashboardPage: React.FC = () => {
  const { state, navigate } = useTikTeach();
  const isLoading = usePerceivedLoading([], 160);

  const pendingPosts = state.classes.filter((c) => c.moderationStatus === 'Chờ duyệt');
  const urgentPostsCount = pendingPosts.filter((c) => getCountdownInfo(c.approvalDeadline).isUrgent).length;
  const pendingOcrTutors = state.tutors.filter(canReviewIdentity);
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
      title: 'Hồ sơ chờ OCR thủ công',
      count: pendingOcrTutors.length,
      sub: 'Cần đối chiếu ảnh căn cước & họ tên',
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
          Theo dõi bốn hàng chờ ưu tiên, kiểm soát thời hạn xử lý và hoạt động hệ thống gần đây.
        </p>
      </div>

      {/* Banner IMG-10 */}
      <div className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-gradient-to-r from-[#F6F8F7] via-white to-[#FDF0EA]/50 shadow-[var(--shadow-surface)]">
        <div className="grid items-center md:grid-cols-12">
          <div className="p-6 md:col-span-7">
            <p className="tt-kicker text-[#C84B28]">Vận hành &amp; Kiểm duyệt TikTeach</p>
            <h2 className="font-display mt-1 text-[24px] font-bold leading-snug text-[#0F241D]">
              Mọi tác vụ nhạy cảm đều được lưu nhật ký hệ thống
            </h2>
            <p className="mt-2 text-[15px] text-[#51605A]">
              Mở ảnh căn cước, đổi cấu hình phí hay quyết định sau dạy thử đều bắt buộc ghi lý do và người thực hiện.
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
export const AdminModeratePostsPage: React.FC = () => {
  const { state, moderateClassPost } = useTikTeach();
  const [filterMode, setFilterMode] = useState<'queue' | 'all'>('queue');
  const [sortKey, setSortKey] = useState<'deadline' | 'created'>('deadline');
  const [sortAsc, setSortAsc] = useState(true);
  const isPostsLoading = usePerceivedLoading([filterMode], 160);
  const [selectedId, setSelectedId] = useState<string>(
    () => state.classes.find((c) => c.moderationStatus === 'Chờ duyệt')?.id || state.classes[0]?.id || ''
  );

  const [modalAction, setModalAction] = useState<
    null | 'Yêu cầu sửa' | 'Từ chối' | 'Cảnh báo tài khoản'
  >(null);
  const [warnLevel, setWarnLevel] = useState<AccountRestriction>('Cảnh báo');

  const rows = useMemo(() => {
    const base = state.classes.filter((c) =>
      filterMode === 'queue'
        ? c.moderationStatus === 'Chờ duyệt' && c.status !== 'Đã hủy'
        : true
    );
    return [...base].sort((a, b) => {
      const timeA = new Date(sortKey === 'deadline' ? a.approvalDeadline : a.createdAt).getTime();
      const timeB = new Date(sortKey === 'deadline' ? b.approvalDeadline : b.createdAt).getTime();
      return sortAsc ? timeA - timeB : timeB - timeA;
    });
  }, [state.classes, filterMode, sortKey, sortAsc]);

  const activeClass = rows.find((c) => c.id === selectedId) || rows[0];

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
            Kiểm tra nội dung (không chứa SĐT/mạng xã hội) và xử lý trong 24 giờ. Bài quá hạn vẫn chờ nhân viên duyệt trước khi mở tuyển.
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
                      onClick={() => setSelectedId(cls.id)}
                      className={'cursor-pointer ' + (selected ? 'bg-[#E8F2EE]/45' : 'hover:bg-[#ECEFED]/60')}
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedId(cls.id);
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
                        {cls.moderationStatus === 'Chờ duyệt' && cls.status !== 'Đã hủy' ? (
                          <DeadlineText deadlineIso={cls.approvalDeadline} />
                        ) : (
                          <span className="text-[#51605A]">{cls.moderationStatus === 'Yêu cầu sửa' ? 'Chờ phụ huynh sửa' : '—'}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-md border px-2.5 py-1 text-[13px] font-semibold ${
                            cls.moderationStatus === 'Đã duyệt'
                              ? 'border-[#235699] bg-[#EBF2FB] text-[#235699]'
                              : cls.moderationStatus === 'Từ chối'
                              ? 'border-[#C22E2E] bg-[#FDECEC] text-[#C22E2E]'
                              : 'border-[#9A3412] bg-[#FDF0EA] text-[#9A3412]'
                          }`}
                        >
                          {cls.moderationStatus}
                        </span>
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
                  {activeClass.moderationStatus === 'Đã duyệt' ? <StatusBadge status={activeClass.status} /> : (
                    <span className="text-sm font-semibold">{activeClass.status === 'Đã hủy' ? activeClass.status : activeClass.moderationStatus}</span>
                  )}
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
          {activeClass.tutorPreference && <p className="mt-2 text-sm"><strong>Loại gia sư mong muốn:</strong> {activeClass.tutorPreference}</p>}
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

                {activeClass.moderationStatus === 'Chờ duyệt' && activeClass.status !== 'Đã hủy' && (
                <div className="flex flex-wrap gap-2.5 border-t border-[#D8DFDC] pt-4">
                  <button
                    type="button"
                    onClick={() => moderateClassPost(activeClass.id, 'Đã duyệt', 'Đạt chuẩn nội dung.')}
                    className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                  >
                    Duyệt bài
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalAction('Yêu cầu sửa')}
                    className="tt-press min-h-[44px] rounded-lg border border-[#0F241D] px-4 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                  >
                    Yêu cầu sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalAction('Từ chối')}
                    className="tt-press min-h-[44px] rounded-lg border border-[#C22E2E] px-4 text-[14px] font-semibold text-[#C22E2E] hover:bg-[#FDECEC]"
                  >
                    Từ chối
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalAction('Cảnh báo tài khoản')}
                    className="tt-press min-h-[44px] rounded-lg border border-[#9A3412] px-4 text-[14px] font-semibold text-[#9A3412] hover:bg-[#FDF0EA]"
                  >
                    Cảnh báo / Chặn tài khoản
                  </button>
                </div>
                )}
              </div>
            ) : (
              <p className="text-[15px] text-[#51605A]">Chọn một bài đăng ở bảng bên trái để kiểm tra chi tiết.</p>
            )}
          </div>
        </div>
      </StateGuard>

      <ConfirmModal
        open={modalAction !== null}
        title={
          modalAction === 'Yêu cầu sửa'
            ? 'Yêu cầu phụ huynh sửa bài đăng'
            : modalAction === 'Từ chối'
            ? 'Từ chối bài đăng'
            : 'Cảnh báo hoặc hạn chế tài khoản'
        }
        consequence={
          modalAction === 'Yêu cầu sửa'
            ? 'Bài đăng sẽ tạm giữ và phụ huynh nhận thông báo yêu cầu chỉnh sửa theo lý do bạn nhập.'
            : modalAction === 'Từ chối'
            ? 'Bài đăng sẽ chuyển sang trạng thái Đã hủy và không hiển thị cho gia sư.'
            : 'Bài đăng bị hủy và tài khoản phụ huynh sẽ bị áp dụng mức hạn chế đã chọn kèm lưu nhật ký hệ thống.'
        }
        confirmLabel="Xác nhận thực hiện"
        danger={modalAction !== 'Yêu cầu sửa'}
        requireReason
        reasonLabel="Lý do gửi tới phụ huynh"
        onCancel={() => setModalAction(null)}
        onConfirm={(reasonText) => {
          if (!activeClass || !modalAction) return;
          moderateClassPost(
            activeClass.id,
            modalAction === 'Cảnh báo tài khoản' ? 'Chặn vi phạm' : modalAction,
            reasonText,
            modalAction === 'Cảnh báo tài khoản' ? warnLevel : undefined
          );
          setModalAction(null);
        }}
      >
        {modalAction === 'Cảnh báo tài khoản' && (
          <div>
            <label htmlFor="mod-warn-level" className="block text-[14px] font-semibold text-[#0F241D]">
              Mức áp dụng
            </label>
            <select
              id="mod-warn-level"
              value={warnLevel}
              onChange={(e) => setWarnLevel(e.target.value as AccountRestriction)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[15px]"
            >
              <option value="Cảnh báo">Cảnh báo lần đầu</option>
              <option value="Tạm hạn chế">Tạm hạn chế đăng bài / giao dịch</option>
              <option value="Chặn">Chặn tài khoản</option>
            </select>
          </div>
        )}
      </ConfirmModal>
    </div>
  );
};

/* ============================================================================
 * PG-26 · DUYỆT HỒ SƠ GIA SƯ & OCR THỦ CÔNG
 * ========================================================================== */
export const AdminOcrReviewPage: React.FC = () => {
  const { state, reviewOcrProfile, recordAdminIdImageView, scanTutorId } = useTikTeach();
  const isOcrLoading = usePerceivedLoading([], 180);
  const [selectedTutorId, setSelectedTutorId] = useState<string>(
    () => state.tutors.find(canReviewIdentity)?.id || ''
  );
  const [revealedTutorIds, setRevealedTutorIds] = useState<Record<string, boolean>>({});
  const [modalMode, setModalMode] = useState<null | 'Cần bổ sung' | 'Từ chối'>(null);

  const pendingTutors = state.tutors.filter(canReviewIdentity);
  const activeTutor = state.tutors.find((t) => t.id === selectedTutorId) || pendingTutors[0] || state.tutors[0];
  const canReviewActiveTutor = pendingTutors.some((tutor) => tutor.id === activeTutor?.id);
  const version = activeTutor ? reviewVersion(activeTutor) : '';
  const [draft, setDraft] = useState({ version:'', name:'', dob:'', checks:['','',''] });
  const review = draft.version === version ? draft : {version,name:'',dob:'',checks:['','','']};
  const approvalError = activeTutor ? manualCheck(activeTutor, review, true) : '';
  const incomplete = activeTutor ? manualCheck(activeTutor,review,false) : '';
  const [saving, setSaving] = useState(false);
  const [decisionError, setDecisionError] = useState<{ version: string; text: string } | null>(null);
  const currentError = decisionError?.version === version ? decisionError.text : '';
  const submitDecision = async (action:'Đã xác minh'|'Cần bổ sung'|'Từ chối',note:string) => {
    if (!activeTutor || saving || busy) return;
    setDecisionError(null);
    const validation = action === 'Đã xác minh' ? approvalError : incomplete;
    if (validation) {
      setDecisionError({ version, text: validation });
      return;
    }
    setSaving(true);
    try {
      const res = await reviewOcrProfile(activeTutor.id, action, note, review);
      if (res.ok) {
        setDraft({ version: '', name: '', dob: '', checks: ['', '', ''] });
        setModalMode(null);
      } else {
        setDecisionError({ version, text: res.error || 'Chưa lưu được quyết định. Hãy thử lại.' });
      }
    } finally {
      setSaving(false);
    }
  };
  const imageKey = JSON.stringify([activeTutor?.id,activeTutor?.submissionNo,activeTutor?.frontImageUrl]);
  const isImageRevealed = Boolean(revealedTutorIds[imageKey]);

  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState({id:'', text:''});
  const hasScan = activeTutor?.ocrExtractedAt && activeTutor.ocrFields.some(f=>f.extracted && !['Chờ đối chiếu thủ công','Không đọc được'].includes(f.extracted));
  const stored = activeTutor?.frontImageUrl?.startsWith('/api/files/');
  const [manualTarget,setManualTarget] = useState('');
  const manualForm = React.useRef<HTMLFieldSetElement>(null);
  React.useEffect(() => {
    if (manualTarget !== imageKey || !manualForm.current) return;
    manualForm.current.focus({preventScroll:true});
    manualForm.current.scrollIntoView({block:'start'});
    setManualTarget('');
  },[manualTarget,imageKey,isImageRevealed]);
  const handleRevealIdImage = async () => {
    if (!activeTutor || busy) return;
    setBusy(activeTutor.id);
    setFeedback({ id: activeTutor.id, text: '' });
    try {
      if (!(await recordAdminIdImageView(activeTutor.id))) {
        setFeedback({ id: activeTutor.id, text: 'Chưa mở được ảnh căn cước. Hãy thử lại.' });
        return false;
      }
      setRevealedTutorIds(prev => ({ ...prev, [imageKey]: true }));
      return true;
    } finally {
      setBusy('');
    }
  };
  const scan = async () => {
    if (!activeTutor || busy) return;
    const id=activeTutor.id;
    setBusy(id);
    setFeedback({id,text:''});
    try {
      const r=await scanTutorId(id);
      setFeedback({id,text:r.ok?'Đã đọc ảnh. Hãy kiểm tra từng trường bên dưới.':r.error || 'Không thể quét.'});
    } catch { setFeedback({id,text:'Mất kết nối. Hãy tải lại hồ sơ.'}); }
    finally { setBusy(''); }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Duyệt hồ sơ gia sư &amp; OCR thủ công</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Mở ảnh căn cước và đối chiếu từng trường trước khi duyệt hồ sơ.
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
                Danh sách hồ sơ ({pendingTutors.length} chờ xử lý / {state.tutors.length} tổng)
              </h2>
              <div className="mt-3 divide-y divide-[#D8DFDC]">
                {state.tutors.map((tutor) => {
                  const selected = activeTutor?.id === tutor.id;
                  return (
                    <button
                      key={tutor.id}
                      type="button"
                      aria-pressed={selected}
                      disabled={Boolean(busy) || saving}
                      onClick={() => {
                        setSelectedTutorId(tutor.id);
                        setDecisionError(null);
                      }}
                      className={`flex w-full items-start justify-between gap-3 rounded-lg px-3 py-3 text-left ${
                        selected ? 'bg-[#E8F2EE]/60' : 'hover:bg-[#ECEFED]'
                      }`}
                    >
                      <div>
                        <p className="font-semibold text-[#0F241D]">{tutor.fullName}</p>
                        <p className="text-[14px] text-[#51605A]">{tutor.university}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-md border px-2 py-0.5 text-[12px] font-semibold ${
                          tutor.ocrStatus === 'Đã xác minh'
                            ? 'border-[#235699] bg-[#EBF2FB] text-[#235699]'
                            : 'border-[#9A3412] bg-[#FDF0EA] text-[#9A3412]'
                        }`}
                      >
                        {tutor.ocrStatus}
                      </span>
                    </button>
                  );
                })}
              </div>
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

                {!!activeTutor.documents?.length && (
                  <section className="rounded-lg border border-[#D8DFDC] p-4">
                    <h3 className="font-semibold">Giấy tờ minh chứng</h3>
                    <ul className="mt-2 space-y-1 text-sm">
                      {activeTutor.documents.map((document) => (
                        <li key={document.id}>
                          <a href={`/api/files/${encodeURIComponent(document.id)}`} target="_blank" rel="noreferrer"
                            className="font-semibold text-[#1B5E4A] underline">{document.title}</a>
                          <span className="ml-2 text-[#51605A]">{document.docType}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Controlled ID image reveal with POL30 audit log */}
                <div className="rounded-xl border border-[#D8DFDC] bg-[#ECEFED] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-[16px] font-bold text-[#0F241D]">Ảnh căn cước công dân đối chiếu</h3>
                      <p className="text-[14px] text-[#51605A]">
                        Ảnh được bảo vệ mặc định. Nhấn nút để mở và tự động ghi nhật ký kiểm tra.
                      </p>
                    </div>
                    {!stored && <p>Hồ sơ chưa có ảnh mặt trước để xác minh. Có thể gửi yêu cầu bổ sung ảnh.</p>}
                    {stored && !isImageRevealed && (
                      <button
                        type="button"
                        disabled={Boolean(busy) || saving}
                        onClick={handleRevealIdImage}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        <span>Mở ảnh căn cước đối chiếu</span>
                      </button>
                    )}
                  </div>

                  {canReviewActiveTutor && (
                    <button type="button" disabled={!!busy || saving} aria-controls="manual-review"
                      onClick={async () => {
                        if (stored && !isImageRevealed && !(await handleRevealIdImage())) return;
                        setManualTarget(imageKey);
                      }}
                      className="mt-3 mr-3 rounded-lg border border-[#1B5E4A] bg-white px-5 py-3 font-semibold text-[#0F241D] hover:bg-[#E8F2EE] disabled:opacity-60">
                      Đối chiếu thủ công
                    </button>
                  )}
                  {feedback.id===activeTutor.id && <p role="status">{feedback.text}</p>}
                  {stored && isImageRevealed && !['Đã xác minh','Từ chối'].includes(activeTutor.ocrStatus) && (
                    <button type="button" disabled={!!busy || saving} onClick={scan} className="mt-3 rounded-lg bg-[#0F241D] px-5 py-3 text-white disabled:opacity-60">
                      {busy===activeTutor.id?'Đang xử lý…':hasScan?'Quét lại OCR':'Chạy OCR'}
                    </button>
                  )}
                  {stored && isImageRevealed ? (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div className="rounded-lg border border-[#D8DFDC] bg-white p-3">
                        <p className="mb-2 text-[14px] font-semibold text-[#0F241D]">Mặt trước căn cước (đã ghi nhật ký)</p>
                        <ResilientImage
                          src={activeTutor.frontImageUrl!}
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
                          <p className="text-[14px] font-semibold text-[#1B5E4A]">{hasScan?'Kết quả OCR gần nhất':'Chưa có kết quả OCR'}</p>
                          {hasScan && activeTutor.ocrFields.map(f=><p key={f.field}>{f.field} · {f.extracted}</p>)}
                          {activeTutor.ocrConfidenceNote && (
                            <p className="mt-2 rounded bg-[#F6F8F7] px-2.5 py-1.5 text-[13px] text-[#51605A]">
                              {activeTutor.ocrConfidenceNote}
                            </p>
                          )}
                          {hasScan && activeTutor.ocrExtractedAt && (
                            <p className="mt-1 font-mono-tabular text-[12px] text-[#51605A]">
                              Trích xuất lúc: {formatDateTimeVi(activeTutor.ocrExtractedAt)}
                            </p>
                          )}
                        </div>
                        <p className="mt-4 text-[14px] font-medium text-[#235699]">
                          Đã ghi nhật ký xem ảnh.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex items-center gap-3 rounded-lg border border-dashed border-[#1B5E4A] bg-white p-5 text-[14px] text-[#51605A]">
                      <Lock className="h-5 w-5 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                      <span>Ảnh căn cước đang được ẩn để bảo vệ dữ liệu định danh cá nhân.</span>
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
                            {!hasScan ? 'Chưa đối chiếu' : f.field==='Số định danh' && activeTutor.ocrConfidenceNote?.startsWith('OCR cục bộ') ? 'Đối chiếu thủ công' : f.matched ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#235699]">
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Khớp
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#C22E2E]">
                                {getOcrComparisonLabel(f)}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {activeTutor.verificationHistory?.some(h=>h.note?.startsWith('Đối chiếu thủ công')) && (
                  <details className="rounded-xl border p-4">
                    <summary className="cursor-pointer font-semibold">Lịch sử đối chiếu thủ công</summary>
                    {activeTutor.verificationHistory.filter(h=>h.note?.startsWith('Đối chiếu thủ công')).slice().reverse().map((h,i)=>
                      <div key={i} className="mt-3 border-t pt-2 text-sm">
                        <strong>{formatDateTimeVi(h.at)} · {h.actor} · Lần nộp {h.submissionNo} · {h.result}</strong>
                        <p>{h.note}</p>
                      </div>)}
                  </details>
                )}
                {canReviewActiveTutor && (isImageRevealed || !stored) && <>
                  <fieldset id="manual-review" ref={manualForm} tabIndex={-1} disabled={!!busy || saving} className="scroll-mt-28 space-y-4 rounded-xl border p-5">
                    <legend className="px-2 font-bold">Đối chiếu thủ công</legend>
                    <p className="text-sm">Nhập họ tên và ngày sinh đọc trên ảnh, rồi chọn kết quả cho cả ba trường. Với trường chưa khai báo, chọn “Đã xem trên ảnh, thiếu khai báo” sau khi kiểm tra ảnh. Chỉ đối chiếu phần số định danh được hiển thị.</p>
                    {declarations(activeTutor).map((value,i)=>
                      <div key={i} className="grid items-center gap-3 border-t pt-3 md:grid-cols-3">
                        <div><b>{reviewLabels[i]}</b><div className="text-sm">{value}</div></div>
                        {i===2 ? <span className="text-sm">Kiểm tra trực tiếp trên ảnh</span> :
                          <input className="min-w-0 rounded-lg border p-2" type={i?'date':'text'} autoComplete="off"
                            aria-label={reviewLabels[i]+' trên ảnh'} placeholder="Họ tên trên ảnh" maxLength={100}
                            value={i?review.dob:review.name} onChange={e=>setDraft({...review,[i?'dob':'name']:e.target.value})}/>}
                        <select aria-label={'Kết quả '+reviewLabels[i]} className="min-w-0 rounded-lg border p-2"
                          value={review.checks[i]} onChange={e=>setDraft({...review,checks:review.checks.map((c,j)=>i===j?e.target.value:c)})}>
                          <option value="">Chọn kết quả</option>
                          {verdicts.filter((_,j)=>j===0 ? value!=='Chưa khai báo' : j!==3 || value==='Chưa khai báo').map(v=><option key={v}>{v}</option>)}
                        </select>
                      </div>)}
                    <p className="text-sm" aria-live="polite">{approvalError || 'Đã đủ thông tin để xem xét duyệt.'} Nhật ký lưu kết quả từng trường khi xác nhận quyết định.</p>
                  </fieldset>
                  {currentError && modalMode === null && (
                    <p role="alert" className="text-sm font-semibold text-[#C22E2E]">{currentError}</p>
                  )}
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      disabled={Boolean(busy) || saving}
                      onClick={() => void submitDecision('Đã xác minh','')}
                      className="disabled:opacity-40 min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                    >
                      Duyệt xác minh
                    </button>
                    <button
                      type="button"
                      disabled={!!incomplete || !!busy || saving} onClick={() => setModalMode('Cần bổ sung')}
                      className="disabled:opacity-40 min-h-[44px] rounded-lg border border-[#0F241D] px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                    >
                      Yêu cầu bổ sung ảnh
                    </button>
                    <button
                      type="button"
                      disabled={!!incomplete || !!busy || saving} onClick={() => setModalMode('Từ chối')}
                      className="disabled:opacity-40 min-h-[44px] rounded-lg border border-[#C22E2E] px-5 text-[14px] font-semibold text-[#C22E2E] hover:bg-[#FDECEC]"
                    >
                      Từ chối hồ sơ
                    </button>
                  </div>
                </>}
              </div>
            )}
          </div>
        </div>
      </StateGuard>

      <ConfirmModal
        open={modalMode !== null}
        title={modalMode === 'Cần bổ sung' ? 'Yêu cầu bổ sung ảnh căn cước' : 'Từ chối xác minh hồ sơ'}
        consequence="Gia sư sẽ nhận thông báo kèm hướng dẫn cụ thể để thực hiện lại quy trình xác minh."
        confirmLabel="Xác nhận gửi"
        danger={modalMode === 'Từ chối'}
        requireReason
        reasonLabel="Lý do / hướng dẫn chi tiết"
        disableConfirm={saving}
        onCancel={() => {
          if (!saving) {
            setDecisionError(null);
            setModalMode(null);
          }
        }}
        onConfirm={(note) => {
          if (!activeTutor || !modalMode || !canReviewActiveTutor) return;
          void submitDecision(modalMode, note);
        }}
      >
        {currentError && <p role="alert" className="text-sm font-semibold text-[#C22E2E]">{currentError}</p>}
      </ConfirmModal>
    </div>
  );
};

/* ============================================================================
 * PG-27 · XỬ LÝ LỚP SAU DẠY THỬ
 * ========================================================================== */
export const AdminPostTrialSettlePage: React.FC = () => {
  const { state, settlePostTrialClass } = useTikTeach();
  const isSettleLoading = usePerceivedLoading([], 180);
  const candidates = state.classes.filter(
    (c) => c.status === 'Chờ xử lý' || Boolean(c.settlementDecision)
  );
  const [selectedId, setSelectedId] = useState<string>(
    () => candidates.find((c) => c.status === 'Chờ xử lý')?.id || candidates[0]?.id || ''
  );
  const [outcome, setOutcome] = useState<'Hoàn tiền' | 'Không hoàn tiền' | 'Hủy lớp' | 'Mở lại lớp'>('Hoàn tiền');
  const [note, setNote] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formErr, setFormErr] = useState('');

  const activeClass = candidates.find((c) => c.id === selectedId) || candidates[0];
  const schedule = activeClass
    ? state.trialSchedules.find((s) => s.classId === activeClass.id && !s.superseded)
    : undefined;
  const tx = activeClass
    ? state.transactions.find((t) => t.classId === activeClass.id && t.tutorId === activeClass.assignedTutorId && t.escrowStatus === 'Đang ký quỹ')
    : undefined;
  const refundBlocked = activeClass && tx && refundBlockReason(activeClass, state.trialSchedules, tx);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Xử lý lớp sau dạy thử</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Tổng hợp quyết định độc lập từ hai phía và bằng chứng liên quan. Hệ thống không tự kết luận lỗi; quyết định cuối cùng thuộc về quản trị viên.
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
                    onClick={() => setSelectedId(cls.id)}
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
                      </div>
                    ) : (
                      <p className="mt-2 text-[14px] text-[#51605A]">Chưa gửi xác nhận.</p>
                    )}
                  </div>
                </div>

                {refundBlocked && (
                  <div className="rounded-lg border border-[#9A3412]/40 bg-[#FDF0EA] p-4 text-[14px] text-[#9A3412]">
                    {refundBlocked}
                  </div>
                )}

                {activeClass.settlementDecision ? (
                  <div className="rounded-lg border border-[#235699] bg-[#EBF2FB] p-4 text-[15px] text-[#235699]">
                    <p className="font-bold">
                      Đã quyết định: {activeClass.settlementDecision.outcome}
                    </p>
                    <p className="mt-1">Ghi chú: {activeClass.settlementDecision.note}</p>
                    <p className="mt-1 text-[14px]">
                      Người quyết định: {activeClass.settlementDecision.decidedBy} ·{' '}
                      {formatDateTimeVi(activeClass.settlementDecision.decidedAt)}
                    </p>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setFormErr('');
                      if (note.trim().length < 5) {
                        setFormErr('Vui lòng nhập ghi chú căn cứ quyết định tối thiểu 5 ký tự.');
                        return;
                      }
                      if (refundBlocked && outcome === 'Hoàn tiền') {
                        setFormErr(refundBlocked);
                        return;
                      }
                      setConfirmOpen(true);
                    }}
                    className="space-y-4 border-t border-[#D8DFDC] pt-4"
                  >
                    <h3 className="text-[18px] font-bold text-[#0F241D]">Ra quyết định xử lý</h3>

                    {formErr && (
                      <div role="alert" className="rounded-lg border border-[#C22E2E] bg-[#FDECEC] p-3 text-[14px] font-semibold text-[#C22E2E]">
                        {formErr}
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                      {(['Hoàn tiền', 'Không hoàn tiền', 'Hủy lớp', 'Mở lại lớp'] as const).map((opt) => (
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
                            disabled={Boolean(refundBlocked) && opt === 'Hoàn tiền'}
                            checked={outcome === opt}
                            onChange={() => setOutcome(opt)}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>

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
                      className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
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
        consequence={`Quyết định "${outcome}" sẽ cập nhật trạng thái lớp ${activeClass?.code || ''}, trạng thái giao dịch liên quan và lưu vào nhật ký hệ thống.`}
        confirmLabel="Xác nhận lưu quyết định"
        danger={outcome === 'Hủy lớp'}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={async () => {
          if (!activeClass) return;
          const result = await settlePostTrialClass(activeClass.id, outcome, note.trim(), refundBlocked ? { refundMode: 'Giữ phí' } : undefined);
          if (!result.ok) {
            setFormErr(result.error || 'Không thể lưu quyết định xử lý.');
            setConfirmOpen(false);
            return;
          }
          setNote('');
          setConfirmOpen(false);
        }}
      />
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
                    onClick={() => setSelectedTxId(tx.id)}
                    className={'cursor-pointer ' + (activeTx?.id === tx.id ? 'bg-[#E8F2EE]/45' : 'hover:bg-[#ECEFED]/60')}
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        aria-pressed={activeTx?.id === tx.id}
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedTxId(tx.id);
                        }}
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
  const [err, setErr] = useState('');

  const active = state.disputes.find((d) => d.id === selectedId) || state.disputes[0];

  const handleResolve = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!active) return;
    if (verdict.trim().length < 8) {
      setErr('Vui lòng nhập kết luận giải quyết chi tiết tối thiểu 8 ký tự.');
      return;
    }
    resolveDispute(active.id, authenticity, verdict.trim());
    setVerdict('');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Xử lý khiếu nại</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Đánh giá bằng chứng từ phụ huynh và gia sư, ghi nhận mức độ xác thực và kết luận có người chịu trách nhiệm.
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
                  onClick={() => setSelectedId(dsp.id)}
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
                  <p className="text-[14px] text-[#51605A]">Người gửi: {dsp.reporterName}</p>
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
                </div>

                <div>
                  <h3 className="text-[14px] font-bold text-[#0F241D]">Mô tả sự việc</h3>
                  <p className="mt-1 text-[15px] text-[#0F241D]">{active.description}</p>
                </div>

                <div>
                  {active.proposedTrial && <p>Phụ huynh đề xuất dạy thử lúc {active.proposedTrial.replace('T',' ')} (giờ Việt Nam, chưa xác nhận)</p>}
                  <h3 className="text-[14px] font-bold text-[#0F241D]">Tệp minh chứng đính kèm</h3>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {active.evidenceFiles.map((file,index) => (
                      <li
                        key={index}
                        className="rounded-lg border border-[#D8DFDC] bg-[#ECEFED] px-3 py-1.5 font-mono-tabular text-[14px] text-[#0F241D]"
                      >
                        {file}
                      </li>
                    ))}
                  </ul>
                  {active.evidenceFileIds?.map((id,i) => <a key={id} href={`/api/files/${encodeURIComponent(id)}`} target="_blank" rel="noreferrer" className="block py-1 underline">Mở minh chứng {i+1}</a>)}
                </div>

                {active.supplementNote && (
                  <div className="rounded-lg border border-[#D8DFDC] bg-[#E8F2EE]/40 p-3 text-[14px] text-[#0F241D]">
                    <strong>Thông tin bổ sung từ người gửi:</strong> {active.supplementNote}
                  </div>
                )}

                {active.resolution ? (
                  <div className="rounded-lg border border-[#235699] bg-[#EBF2FB] p-4 text-[15px] text-[#235699]">
                    <p className="font-bold">Kết luận: {active.resolution.authenticity}</p>
                    <p className="mt-1">{active.resolution.verdict}</p>
                    <p className="mt-2 text-[14px]">
                      Người kết luận: {active.resolution.decidedBy} · {formatDateTimeVi(active.resolution.decidedAt)}
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleResolve} className="space-y-4 border-t border-[#D8DFDC] pt-4">
                    <h3 className="text-[18px] font-bold text-[#0F241D]">Đánh giá &amp; Kết luận khiếu nại</h3>
                    {err && (
                      <div role="alert" className="rounded-lg border border-[#C22E2E] bg-[#FDECEC] p-3 text-[14px] font-semibold text-[#C22E2E]">
                        {err}
                      </div>
                    )}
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
                      className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
                    >
                      Lưu kết luận giải quyết
                    </button>
                  </form>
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
      setErr('Vui lòng nhập lý do rõ ràng (tối thiểu 5 ký tự).');
      return;
    }
    setPermanentConfirmText('');
    setConfirmStep(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8DFDC] pb-5">
        <div>
          <h1 className="text-[32px] font-bold text-[#0F241D]">Quản lý tài khoản &amp; hạn chế</h1>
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
                    onClick={() => setSelectedAccId(acc.id)}
                    className={'cursor-pointer ' + (activeAcc?.id === acc.id ? 'bg-[#E8F2EE]/45' : 'hover:bg-[#ECEFED]/60')}
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        aria-pressed={activeAcc?.id === acc.id}
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedAccId(acc.id);
                        }}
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
                      Lý do áp dụng (hiển thị cho người dùng)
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
                    className={`tt-press min-h-[44px] rounded-lg px-6 text-[15px] font-semibold text-white ${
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
            : `Hệ thống sẽ cập nhật trạng thái tài khoản ${activeAcc?.fullName || ''} sang "${targetLevel}" và lưu nhật ký hệ thống.`
        }
        confirmLabel={targetLevel === 'Chặn' ? 'Tiếp tục bước xác nhận 2/2' : 'Xác nhận áp dụng'}
        danger={targetLevel === 'Chặn' || targetLevel === 'Tạm hạn chế'}
        onCancel={() => setConfirmStep(0)}
        onConfirm={() => {
          if (!activeAcc) return;
          if (targetLevel === 'Chặn') {
            setConfirmStep(2);
            return;
          }
          updateAccountRestriction(activeAcc.id, targetLevel, reason.trim(), repDelta);
          setReason('');
          setConfirmStep(0);
        }}
      />

      {/* Step 2 Confirmation Modal for Permanent Block */}
      <ConfirmModal
        open={confirmStep === 2}
        title="Xác nhận lần 2: Chặn vĩnh viễn tài khoản"
        consequence={`Hành động này sẽ khóa quyền truy cập của ${activeAcc?.fullName || ''}. Nhập chính xác chữ CHAN để hoàn tất.`}
        confirmLabel="Khóa vĩnh viễn tài khoản"
        danger
        disableConfirm={permanentConfirmText.trim().toUpperCase() !== 'CHAN'}
        onCancel={() => setConfirmStep(0)}
        onConfirm={() => {
          if (!activeAcc) return;
          updateAccountRestriction(activeAcc.id, 'Chặn', reason.trim(), repDelta);
          setReason('');
          setPermanentConfirmText('');
          setConfirmStep(0);
        }}
      >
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

      {/* Recharts Tuition Analytics by Subject & District */}
      <TuitionAnalyticsCharts />

      {/* Accessible Chart with SVG Patterns + Text + Equivalent HTML Table */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-7">
          <h2 className="font-display text-[21px] font-bold text-[#0F241D]">Phân bổ trạng thái lớp học</h2>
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
        <h1 className="text-[32px] font-bold text-[#0F241D]">Nhật ký hoạt động hệ thống</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Lưu lại mọi thao tác kiểm duyệt, mở ảnh căn cước, thanh toán và thay đổi cấu hình.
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
            placeholder="VD: Mở ảnh căn cước, Duyệt, Cấu hình..."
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
export const AdminConfigPage: React.FC = () => {
  const { state, updateSystemConfig } = useTikTeach();
  const [draft, setDraft] = useState<SystemConfig>(() => structuredClone(state.config));
  const [newParentReason, setNewParentReason] = useState('');
  const [newTutorReason, setNewTutorReason] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const rate = draft.placementFeeRate ?? MIN_PLACEMENT_FEE_RATE;
  const rateIsValid = rate >= MIN_PLACEMENT_FEE_RATE && rate <= MAX_PLACEMENT_FEE_RATE;
  const minimumIsValid = Number.isSafeInteger(draft.placementFee) && draft.placementFee >= 0;

  const changesDiff = useMemo(() => {
    const diffs: { field: string; oldVal: string; newVal: string }[] = [];
    if (rateIsValid && rate !== (state.config.placementFeeRate ?? MIN_PLACEMENT_FEE_RATE)) {
      diffs.push({
        field: 'Tỷ lệ phí nhận lớp',
        oldVal: formatPlacementRate(state.config.placementFeeRate),
        newVal: formatPlacementRate(rate),
      });
    }
    if (draft.placementFee !== state.config.placementFee) {
      diffs.push({
        field: 'Phí nhận lớp tối thiểu',
        oldVal: formatVnd(state.config.placementFee),
        newVal: formatVnd(draft.placementFee),
      });
    }
    if (draft.paymentDeadlineHours !== state.config.paymentDeadlineHours) {
      diffs.push({
        field: 'Thời hạn thanh toán (giờ)',
        oldVal: `${state.config.paymentDeadlineHours} giờ`,
        newVal: `${draft.paymentDeadlineHours} giờ`,
      });
    }
    if (draft.maxUploadMb !== state.config.maxUploadMb) {
      diffs.push({
        field: 'Dung lượng tệp tải lên tối đa',
        oldVal: `${state.config.maxUploadMb} MB`,
        newVal: `${draft.maxUploadMb} MB`,
      });
    }
    if (
      JSON.stringify(draft.parentRejectReasons) !==
      JSON.stringify(state.config.parentRejectReasons)
    ) {
      diffs.push({
        field: 'Danh mục lý do không tiếp tục (Phụ huynh)',
        oldVal: `${state.config.parentRejectReasons.length} mục`,
        newVal: `${draft.parentRejectReasons.length} mục`,
      });
    }
    if (
      JSON.stringify(draft.tutorRejectReasons) !==
      JSON.stringify(state.config.tutorRejectReasons)
    ) {
      diffs.push({
        field: 'Danh mục lý do không tiếp tục (Gia sư)',
        oldVal: `${state.config.tutorRejectReasons.length} mục`,
        newVal: `${draft.tutorRejectReasons.length} mục`,
      });
    }
    return diffs;
  }, [draft, rate, rateIsValid, state.config]);

  const addReason = (side: 'parent' | 'tutor') => {
    const text = (side === 'parent' ? newParentReason : newTutorReason).trim();
    if (text.length < 4) return;
    setDraft((prev) => ({
      ...prev,
      ...(side === 'parent'
        ? {
            parentRejectReasons: [
              ...prev.parentRejectReasons,
              { label: text, involvesOtherParty: false },
            ],
          }
        : {
            tutorRejectReasons: [
              ...prev.tutorRejectReasons,
              { label: text, involvesOtherParty: false },
            ],
          }),
    }));
    if (side === 'parent') setNewParentReason('');
    else setNewTutorReason('');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#D8DFDC] pb-5">
        <h1 className="text-[32px] font-bold text-[#0F241D]">Cấu hình tham số hệ thống</h1>
        <p className="mt-1 text-[16px] text-[#51605A]">
          Mọi thay đổi được xem trước đối chiếu giá trị cũ và mới trước khi lưu.
        </p>
      </div>

      {saveError && <p role="alert" className="rounded-lg border border-[#C22E2E] p-3 text-sm text-[#C22E2E]">{saveError}</p>}
      {savedNotice && (
        <div role="status" aria-live="polite" className="rounded-xl border border-[#235699] bg-[#EBF2FB] p-4 text-[15px] font-semibold text-[#235699]">
          {savedNotice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-6">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Tham số tài chính &amp; thời hạn</h2>
          <div>
            <label htmlFor="cfg-fee-rate" className="block text-[14px] font-semibold text-[#0F241D]">
              Tỷ lệ phí nhận lớp (%)
            </label>
            <input
              id="cfg-fee-rate"
              type="number"
              inputMode="decimal"
              min={MIN_PLACEMENT_FEE_RATE * 100}
              max={MAX_PLACEMENT_FEE_RATE * 100}
              step="any"
              aria-describedby="cfg-fee-rate-note"
              aria-invalid={!rateIsValid}
              value={Number.isFinite(rate) ? Number((rate * 100).toFixed(4)) : ''}
              onChange={(e) => setDraft((p) => ({ ...p, placementFeeRate: e.target.valueAsNumber / 100 }))}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 font-mono-tabular text-[15px]"
            />
            <p id="cfg-fee-rate-note" className={`mt-1 text-sm ${rateIsValid ? 'text-[#51605A]' : 'text-[#C22E2E]'}`}>
              Chọn từ 30% đến 35% học phí tháng đầu (4 tuần). Phí được làm tròn đến nghìn đồng, sau đó áp dụng mức tối thiểu bên dưới.
            </p>
          </div>
          <div>
            <label htmlFor="cfg-fee" className="block text-[14px] font-semibold text-[#0F241D]">
              Phí nhận lớp tối thiểu (VNĐ)
            </label>
            <input
              id="cfg-fee"
              type="number"
              step={1}
              min={0}
              aria-invalid={!minimumIsValid}
              value={Number.isFinite(draft.placementFee) ? draft.placementFee : ''}
              onChange={(e) => setDraft((p) => ({ ...p, placementFee: e.target.valueAsNumber }))}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 font-mono-tabular text-[15px]"
            />
          </div>
          <div>
            <label htmlFor="cfg-hours" className="block text-[14px] font-semibold text-[#0F241D]">
              Thời hạn thanh toán sau khi được chọn (giờ)
            </label>
            <input
              id="cfg-hours"
              type="number"
              min={1}
              max={72}
              value={draft.paymentDeadlineHours}
              onChange={(e) => setDraft((p) => ({ ...p, paymentDeadlineHours: Number(e.target.value) }))}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 font-mono-tabular text-[15px]"
            />
          </div>
          <div>
            <p className="text-[14px] font-semibold text-[#0F241D]">Thời hạn bảo vệ hoàn phí</p>
            <p className="mt-2 text-[15px]">14 ngày kể từ khi gia sư ghi lịch dạy thử lần đầu.</p>
          </div>
          <div>
            <label htmlFor="cfg-mb" className="block text-[14px] font-semibold text-[#0F241D]">
              Dung lượng tệp tải lên tối đa (MB)
            </label>
            <input
              id="cfg-mb"
              type="number"
              min={1}
              max={25}
              value={draft.maxUploadMb}
              onChange={(e) => setDraft((p) => ({ ...p, maxUploadMb: Number(e.target.value) }))}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 font-mono-tabular text-[15px]"
            />
          </div>
        </div>

        <div className="space-y-6 rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-6">
          <h2 className="text-[20px] font-bold text-[#0F241D]">Danh mục lý do sau dạy thử (tách 2 vai trò)</h2>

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
          <div className="border-t border-[#D8DFDC] pt-4">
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

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)]">
        <p className="text-[15px] text-[#51605A]">
          {changesDiff.length > 0
            ? `Có ${changesDiff.length} nhóm tham số thay đổi so với cấu hình hiện hành.`
            : 'Chưa có thay đổi nào so với cấu hình hiện hành.'}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setDraft(structuredClone(state.config))}
            className="tt-press min-h-[44px] rounded-lg border border-[#0F241D] px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
          >
            Hoàn tác
          </button>
          <button
            type="button"
            disabled={changesDiff.length === 0 || !rateIsValid || !minimumIsValid || saving}
            onClick={() => setPreviewOpen(true)}
            className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[14px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-50"
          >
            Xem trước thay đổi &amp; Lưu
          </button>
        </div>
      </div>

      <ConfirmModal
        open={previewOpen}
        title="Xem trước đối chiếu cấu hình trước khi áp dụng"
        consequence="Các thay đổi dưới đây sẽ có hiệu lực ngay với giao dịch và lớp học mới, đồng thời được ghi vào nhật ký hệ thống."
        confirmLabel="Xác nhận lưu cấu hình"
        onCancel={() => setPreviewOpen(false)}
        onConfirm={async () => {
          if (saving || !rateIsValid || !minimumIsValid) return;
          setSaving(true);
          setSavedNotice('');
          setSaveError('');
          try {
            const result = await updateSystemConfig(structuredClone(draft));
            setPreviewOpen(false);
            if (!result.ok) {
              setSaveError(result.error || 'Chưa lưu được cấu hình. Vui lòng thử lại.');
              return;
            }
            setSavedNotice('Đã lưu cấu hình mới và ghi nhận vào nhật ký hệ thống.');
          } finally {
            setSaving(false);
          }
        }}
      >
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
      </ConfirmModal>
    </div>
  );
};
