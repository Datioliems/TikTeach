import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowRight, ArrowUp, Scale, Trash2, X } from 'lucide-react';
import { IMAGE_ASSETS } from '../data/seedData';
import { useTikTeach } from '../store/TikTeachContext';
import { formatVnd } from '../utils/format';
import { useDrawerChoreography } from '../utils/gsapAnimations';
import { ResilientImage } from './ui/SharedUI';

export const EditorialShortlistDrawer: React.FC = () => {
  const {
    state,
    shortlistOpen,
    setShortlistOpen,
    shortlistedClassIds,
    toggleShortlistClass,
    moveShortlistClass,
    clearShortlist,
    navigate,
  } = useTikTeach();
  const drawerRef = useRef<HTMLDivElement>(null);
  const [compareOpen, setCompareOpen] = useState(false);

  useDrawerChoreography(drawerRef, shortlistOpen);

  useEffect(() => {
    if (!shortlistOpen) {
      setCompareOpen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (compareOpen) {
          setCompareOpen(false);
        } else {
          setShortlistOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortlistOpen, compareOpen, setShortlistOpen]);

  if (!shortlistOpen) return null;

  const savedClasses = shortlistedClassIds
    .map((id) => state.classes.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const maxTarget = 3;
  const pct = Math.min(100, Math.round((savedClasses.length / maxTarget) * 100));
  const avgFee =
    savedClasses.length > 0
      ? Math.round(savedClasses.reduce((sum, c) => sum + c.feePerSession, 0) / savedClasses.length)
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F241D]/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortlist-drawer-title"
      onClick={() => setShortlistOpen(false)}
    >
      <div
        ref={drawerRef}
        className="flex h-full w-full max-w-[440px] flex-col border-l border-[#D8DFDC] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#D8DFDC] px-6 py-4">
          <div>
            <h2 id="shortlist-drawer-title" className="font-display text-[22px] font-bold text-[#0F241D]">
              Danh sách lớp quan tâm
            </h2>
            <p className="tt-caption text-[#51605A]">
              {savedClasses.length} lớp đã lưu để đối chiếu lịch và ứng tuyển
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShortlistOpen(false)}
            aria-label="Đóng danh sách lớp quan tâm"
            className="tt-press inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#D8DFDC] text-[#0F241D] hover:bg-[#ECEFED]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Priority Progress Bar (Section 3.4 DESIGN.md) */}
        <div className="border-b border-[#D8DFDC] bg-[#F6F8F7] px-6 py-4">
          <div className="flex items-center justify-between text-[13px] font-semibold">
            <span className="text-[#0F241D]">
              {savedClasses.length >= maxTarget
                ? 'Đã đủ 3 lớp ưu tiên để đối chiếu hiệu quả'
                : `Thêm ${maxTarget - savedClasses.length} lớp nữa để so sánh đủ 3 lựa chọn`}
            </span>
            <span className="font-mono-tabular text-[#C84B28]">
              {savedClasses.length}/{maxTarget}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#D8DFDC]">
            <div
              className={`h-full transition-[width] duration-300 ${
                savedClasses.length >= maxTarget ? 'bg-[#235699]' : 'bg-[#C84B28]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Itemized List */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {savedClasses.length === 0 ? (
            <div className="flex flex-col items-center py-10 text-center">
              <ResilientImage
                src={IMAGE_ASSETS.emptyNotebook}
                alt="Sổ tay minh họa danh sách lớp trống"
                width={320}
                height={240}
                className="mb-4 h-40 w-56 rounded-lg border border-[#D8DFDC] object-cover"
              />
              <p className="tt-caption max-w-xs text-[15px] text-[#51605A]">
                Bạn chưa lưu lớp học nào. Hãy chọn nhanh các lớp phù hợp lịch rảnh để so sánh học phí.
              </p>
              <button
                type="button"
                onClick={() => {
                  setShortlistOpen(false);
                  navigate('/lop-hoc');
                }}
                className="tt-press mt-5 min-h-[44px] rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
              >
                Khám phá lớp đang tuyển
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#D8DFDC]">
              {savedClasses.map((cls, index) => {
                const thumb =
                  cls.mode === 'Trực tuyến'
                    ? IMAGE_ASSETS.onlineTutor
                    : index % 2 === 0
                    ? IMAGE_ASSETS.parentStudent
                    : IMAGE_ASSETS.emptyNotebook;
                return (
                  <li key={cls.id} data-gsap="drawer-item" className="flex gap-4 py-4 first:pt-0">
                    <ResilientImage
                      src={thumb}
                      alt={`${cls.subject} ${cls.grade}`}
                      width={96}
                      height={96}
                      className="h-20 w-20 shrink-0 rounded-lg border border-[#D8DFDC] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <a
                          href={`/lop-hoc/${cls.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            setShortlistOpen(false);
                            navigate(`/lop-hoc/${cls.id}`);
                          }}
                          className="font-display text-[17px] font-bold leading-snug text-[#0F241D] hover:text-[#1B5E4A]"
                        >
                          {cls.subject} {cls.grade}
                        </a>
                        <span className="font-mono-tabular shrink-0 text-[14px] font-bold text-[#C84B28]">
                          {formatVnd(cls.feePerSession)}
                        </span>
                      </div>
                      <p className="mt-1 text-[13px] text-[#51605A]">
                        {cls.district}, {cls.mode}, {cls.scheduleText}
                      </p>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1">
                          <span className="font-mono-tabular mr-1 text-[12px] font-semibold text-[#51605A]">
                            Ưu tiên #{index + 1}
                          </span>
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveShortlistClass(cls.id, 'up')}
                            aria-label="Đưa lớp lên ưu tiên cao hơn"
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#D8DFDC] text-[#0F241D] hover:bg-[#ECEFED] disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={index === savedClasses.length - 1}
                            onClick={() => moveShortlistClass(cls.id, 'down')}
                            aria-label="Đưa lớp xuống ưu tiên thấp hơn"
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#D8DFDC] text-[#0F241D] hover:bg-[#ECEFED] disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleShortlistClass(cls.id)}
                          aria-label={`Gỡ lớp ${cls.subject} ${cls.grade}`}
                          className="inline-flex items-center gap-1 text-[13px] font-medium text-[#51605A] hover:text-[#C22E2E]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Gỡ bỏ</span>
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        {savedClasses.length > 0 && (
          <div className="border-t border-[#D8DFDC] bg-[#F6F8F7] px-6 py-5">
            <div className="flex items-baseline justify-between text-[14px]">
              <span className="text-[#51605A]">Học phí trung bình / buổi</span>
              <span className="font-mono-tabular text-[18px] font-bold text-[#0F241D]">
                {formatVnd(avgFee)}
              </span>
            </div>
            <p className="mt-1 text-[13px] text-[#51605A]">
              Phí nhận lớp áp dụng sau khi phụ huynh chốt gia sư: {formatVnd(state.config.placementFee)}.
            </p>
            <div className="mt-4 flex flex-col gap-2.5">
              {savedClasses.length >= 2 && (
                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  className="tt-press inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#235699] bg-[#EBF2FB] px-5 text-[14px] font-semibold text-[#235699] hover:bg-[#DCE9FA]"
                >
                  <Scale className="h-4 w-4" aria-hidden="true" />
                  <span>So sánh trực diện {Math.min(3, savedClasses.length)} lớp</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShortlistOpen(false);
                  navigate(`/lop-hoc/${savedClasses[0].id}`);
                }}
                className="tt-press inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F241D] px-5 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
              >
                <span>Xem chi tiết lớp ưu tiên #1</span>
                <ArrowRight className="h-4 w-4 text-[#E0633C]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={clearShortlist}
                className="min-h-[38px] text-[13px] font-semibold text-[#51605A] hover:text-[#C22E2E]"
              >
                Xóa toàn bộ danh sách
              </button>
            </div>
          </div>
        )}
      </div>

      {compareOpen &&
        savedClasses.length >= 2 &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F241D]/55 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="So sánh trực diện các lớp đã lưu"
            onClick={() => setCompareOpen(false)}
          >
            <div
              className="max-h-[88vh] w-full max-w-4xl overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#D8DFDC] bg-[#F6F8F7] px-6 py-4">
                <div className="flex items-center gap-2.5">
                  <Scale className="h-5 w-5 text-[#235699]" aria-hidden="true" />
                  <h3 className="font-display text-[22px] font-bold text-[#0F241D]">
                    So sánh trực diện lớp đã lưu
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCompareOpen(false)}
                  aria-label="Đóng bảng so sánh"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-x-auto p-6">
                <table className="w-full min-w-[600px] border-collapse text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-[#D8DFDC]">
                      <th className="w-40 py-3 pr-4 text-[12px] font-bold uppercase tracking-wider text-[#51605A]">
                        Tiêu chí
                      </th>
                      {savedClasses.slice(0, 3).map((cls, i) => (
                        <th key={cls.id} className="px-4 py-3 align-top">
                          <span className="font-mono-tabular text-[11px] font-bold text-[#C84B28]">
                            Ưu tiên #{i + 1} ({cls.code})
                          </span>
                          <p className="font-display mt-0.5 text-[18px] font-bold text-[#0F241D]">
                            {cls.subject} {cls.grade}
                          </p>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D8DFDC]">
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#51605A]">Học phí mỗi buổi</td>
                      {savedClasses.slice(0, 3).map((cls) => (
                        <td key={cls.id} className="font-mono-tabular px-4 py-3 text-[16px] font-bold text-[#C84B28]">
                          {formatVnd(cls.feePerSession)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#51605A]">Thu nhập dự kiến / tháng</td>
                      {savedClasses.slice(0, 3).map((cls) => (
                        <td key={cls.id} className="font-mono-tabular px-4 py-3 font-bold text-[#1B5E4A]">
                          {formatVnd(cls.feePerSession * cls.sessionsPerWeek * 4)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#51605A]">Số buổi &amp; Lịch học</td>
                      {savedClasses.slice(0, 3).map((cls) => (
                        <td key={cls.id} className="px-4 py-3 text-[#0F241D]">
                          {cls.sessionsPerWeek} buổi/tuần, {cls.scheduleText}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#51605A]">Khu vực &amp; Hình thức</td>
                      {savedClasses.slice(0, 3).map((cls) => (
                        <td key={cls.id} className="px-4 py-3 text-[#0F241D]">
                          {cls.district}, {cls.mode}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#51605A]">Cạnh tranh ứng tuyển</td>
                      {savedClasses.slice(0, 3).map((cls) => {
                        const count = state.applications.filter((a) => a.classId === cls.id).length;
                        return (
                          <td key={cls.id} className="font-mono-tabular px-4 py-3 font-semibold text-[#235699]">
                            {count} gia sư đã nộp
                          </td>
                        );
                      })}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-[#51605A]">Thao tác nhanh</td>
                      {savedClasses.slice(0, 3).map((cls) => (
                        <td key={cls.id} className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => {
                              setCompareOpen(false);
                              setShortlistOpen(false);
                              navigate(`/lop-hoc/${cls.id}`);
                            }}
                            className="tt-press inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0F241D] px-3.5 text-[13px] font-semibold text-white hover:bg-[#1B5E4A]"
                          >
                            <span>Mở chi tiết</span>
                            <ArrowRight className="h-3.5 w-3.5 text-[#E0633C]" aria-hidden="true" />
                          </button>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
