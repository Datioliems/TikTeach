import React, { useState } from 'react';
import { ArrowDown, ArrowUp, MapPin } from 'lucide-react';
import { IMAGE_ASSETS } from '../../../../data/seedData';
import { useTikTeach } from '../../../../store/TikTeachContext';
import { usePerceivedLoading } from '../../../../components/ui/EditorialSkeletons';
import { DeadlineText, ResilientImage, StateGuard, StatusBadge } from '../../../../components/ui/SharedUI';
import { formatVnd } from '../../../../utils/format';
import { calculateHanoiCommute, findHanoiPoint, isMappedHanoiDistrict } from '../../../../utils/hanoiMap';
import type { ClassPosting } from '../../../../types/tikteach';

export const ParentPostDetailPage: React.FC<{ classId: string }> = ({ classId }) => {
  const { state, currentAccount } = useTikTeach();
  const cls = state.classes.find((c) => c.id === classId && c.parentId === currentAccount?.id);
  if (state.currentRole === 'guest') {
    return <a className="m-6 inline-block font-semibold underline"
      href={`/dang-nhap?vaiTro=parent&tiepTuc=${encodeURIComponent('/phu-huynh/bai-dang/' + classId)}`}>
      Đăng nhập để xem bài đăng
    </a>;
  }
  if (!cls) return <p className="m-6">Không tìm thấy bài đăng của bạn.</p>;
  return <ParentPostDetail cls={cls} key={cls.id} />;
};

function ParentPostDetail({ cls }: { cls: ClassPosting }) {
  const { state, navigate, selectTutorsForClass } = useTikTeach();
  const apps = state.applications.filter((a) => a.classId === cls.id);
  const isCandidatesLoading = usePerceivedLoading([cls.id], 180);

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
          : isMappedHanoiDistrict(cls.district) && isMappedHanoiDistrict(homeDist) ? calculateHanoiCommute(classGeo, homeDist) : null;
      return { app, tutor, homeDist, commute };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .filter(({ commute }) => (maxDistanceKm === null || cls.mode === 'Trực tuyến' ? true : commute !== null && commute.km <= maxDistanceKm))
    .sort((a, b) =>
      sortBy === 'distance' ? (a.commute?.km ?? Number.MAX_VALUE) - (b.commute?.km ?? Number.MAX_VALUE) : b.app.matchScore - a.app.matchScore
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
            {cls.moderationStatus === 'Đã duyệt' || cls.status === 'Đã hủy'
              ? <StatusBadge status={cls.status} />
              : <span className="text-sm font-semibold">{cls.moderationStatus}</span>}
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
          {cls.tutorPreference && <p className="mt-2 text-sm"><strong>Loại gia sư mong muốn:</strong> {cls.tutorPreference}</p>}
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
                              Uy tín: {tutor.reputationScore} · Đề xuất {formatVnd(app.proposedFee ?? tutor.expectedFee)}/buổi
                            </p>
                          </div>
                        </div>

                        {/* Distance Indicator for Parent */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-3.5 py-2.5 text-[14px]">
                          {cls.mode === 'Trực tuyến' ? (
                            <span className="font-semibold text-[#235699]">Dạy trực tuyến · Không cần di chuyển</span>
                          ) : commute ? (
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
                          ) : <span>Chưa có ước tính di chuyển cho khu vực này.</span>}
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
