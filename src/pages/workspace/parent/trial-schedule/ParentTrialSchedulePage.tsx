import React, { useState } from 'react';
import { AlertTriangle, MapPin } from 'lucide-react';
import { useTikTeach } from '../../../../store/TikTeachContext';
import { usePerceivedLoading } from '../../../../components/ui/EditorialSkeletons';
import { ConfirmModal, StateGuard, StatusBadge } from '../../../../components/ui/SharedUI';
import { formatDateTimeVi, formatDateVi } from '../../../../utils/format';
import { calculateHanoiCommute, findHanoiPoint, isMappedHanoiDistrict } from '../../../../utils/hanoiMap';

export const ParentTrialSchedulePage: React.FC<{ classId: string }> = ({ classId }) => {
  const { state, respondTrialSchedule, navigate } = useTikTeach();
  const cls = state.classes.find((c) => c.id === classId) || state.classes.find((c) => c.status === 'Chờ dạy thử') || state.classes[0];
  const assignedTutor = state.tutors.find((t) => t.id === cls.assignedTutorId);
  const tutorCommute =
    assignedTutor && cls.mode !== 'Trực tuyến' && isMappedHanoiDistrict(cls.district) &&
      isMappedHanoiDistrict(assignedTutor.homeDistrict || assignedTutor.districts[0])
      ? {
          origin: assignedTutor.homeDistrict || assignedTutor.districts[0] || 'Cầu Giấy',
          ...calculateHanoiCommute(
            findHanoiPoint(assignedTutor.homeDistrict || assignedTutor.districts[0] || 'Cầu Giấy'),
            cls.district
          ),
        }
      : null;
  const schedule = state.trialSchedules.find((s) => s.classId === cls.id && !s.superseded);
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
                  <span>Lưu ý: Lịch dạy thử cách thời điểm mở liên hệ quá 14 ngày</span>
                </p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-[#0F241D]">
                  Phí nhận lớp của gia sư không đủ điều kiện hoàn với lịch này.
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
                    {new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(schedule.autoConfirmAt))} (giờ Việt Nam)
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
