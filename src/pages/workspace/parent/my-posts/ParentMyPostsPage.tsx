import React, { useState } from 'react';
import { useTikTeach } from '../../../../store/TikTeachContext';
import { ClassPosting } from '../../../../types/tikteach';
import { usePerceivedLoading } from '../../../../components/ui/EditorialSkeletons';
import { ConfirmModal, DeadlineText, StateGuard, StatusBadge } from '../../../../components/ui/SharedUI';
import { formatVnd } from '../../../../utils/format';

export const ParentMyPostsPage: React.FC = () => {
  const { state, queryParams, navigate, closeClassPost, completeClass, resubmitClass } = useTikTeach();
  const activeTab = queryParams.get('tab') || 'tat-ca';
  const [finishingPost, setFinishingPost] = useState<ClassPosting | null>(null);
  const [finishError, setFinishError] = useState('');
  const [finishing, setFinishing] = useState(false);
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
      return ['Được chọn', 'Chờ thanh toán', 'Đã mở thông tin', 'Chờ dạy thử', 'Chờ xử lý', 'Dạy chính thức'].includes(
        c.status
      );
    }
    if (activeTab === 'ket-thuc') {
      return ['Đã kết thúc', 'Đã hủy', 'Kết thúc sau dạy thử'].includes(c.status);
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
              } else if (post.status === 'Dạy chính thức') {
                primaryAction = {
                  label: 'Kết thúc lớp',
                  onClick: () => {
                    setFinishError('');
                    setFinishingPost(post);
                  },
                };
              } else if (post.status === 'Đã kết thúc') {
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

      <ConfirmModal
        open={Boolean(finishingPost)}
        title={'Kết thúc lớp ' + (finishingPost?.code || '') + '?'}
        consequence="Lớp chuyển sang Đã kết thúc. Gia sư nhận thông báo và hai bên có thể đánh giá lớp."
        confirmLabel="Xác nhận kết thúc lớp"
        requireReason
        reasonLabel="Lý do kết thúc lớp"
        disableConfirm={finishing}
        onCancel={() => { if (!finishing) setFinishingPost(null); }}
        onConfirm={async (note) => {
          if (!finishingPost || finishing) return;
          setFinishing(true);
          setFinishError('');
          try {
            const result = await completeClass(finishingPost.id, note);
            if (result.ok) {
              setFinishingPost(null);
              setTab('ket-thuc');
            } else {
              setFinishError(result.error || 'Chưa thể kết thúc lớp. Vui lòng thử lại.');
            }
          } finally {
            setFinishing(false);
          }
        }}
      >
        {finishError && <p role="alert" className="mt-3 text-sm text-[#9A3412]">{finishError}</p>}
      </ConfirmModal>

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
