import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, Check } from 'lucide-react';
import { ResilientImage, StatusBadge } from '../../../components/ui/SharedUI';
import type { ClassPosting } from '../../../types/tikteach';
import { formatVnd } from '../../../utils/format';
import { getClassCoverImage } from '../../../utils/textbookCovers';

interface NewClassCarouselProps {
  classes: ClassPosting[];
  loading: boolean;
  shortlistedClassIds: string[];
  toggleShortlistClass: (classId: string, saved: boolean) => void;
}

export function NewClassCarousel({
  classes,
  loading,
  shortlistedClassIds,
  toggleShortlistClass,
}: NewClassCarouselProps) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const activeIndex = Math.min(index, Math.max(0, classes.length - 1));

  function move(offset: number) {
    const viewport = track.current;
    if (!viewport) return;
    const next = Math.min(classes.length - 1, Math.max(0, activeIndex + offset));
    viewport.scrollTo({ left: next * viewport.clientWidth });
  }

  return (
    <section aria-labelledby="new-classes-title" className="tt-surface-elevated min-w-0 overflow-hidden bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-[#D8DFDC] px-4 py-3 sm:px-5">
        <h2 id="new-classes-title" className="font-display text-[22px] font-bold text-[#0F241D]">Các lớp mới đăng</h2>
        {classes.length > 1 && !loading && (
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Lớp trước" onClick={() => move(-1)} disabled={activeIndex === 0}
              className="inline-grid size-11 place-items-center rounded-lg border border-[#D8DFDC] hover:bg-[#E8F2EE] disabled:opacity-40">
              <ArrowLeft className="size-4" aria-hidden="true" />
            </button>
            <span className="min-w-10 text-center text-sm tabular-nums" aria-live="polite">{activeIndex + 1}/{classes.length}</span>
            <button type="button" aria-label="Lớp tiếp theo" onClick={() => move(1)} disabled={activeIndex === classes.length - 1}
              className="inline-grid size-11 place-items-center rounded-lg border border-[#D8DFDC] hover:bg-[#E8F2EE] disabled:opacity-40">
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      {loading ? (
        <p role="status" className="px-5 py-10 text-[#51605A]">Đang tải lớp học…</p>
      ) : classes.length === 0 ? (
        <p className="px-5 py-10 text-[#51605A]">Hiện chưa có lớp nào đang tuyển gia sư.</p>
      ) : (
        <div
          ref={track}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
          onScroll={(event) => {
            const viewport = event.currentTarget;
            if (viewport.clientWidth) setIndex(Math.round(viewport.scrollLeft / viewport.clientWidth));
          }}
        >
          {classes.map((cls) => {
            const cover = getClassCoverImage(cls.subject, cls.grade);
            const saved = shortlistedClassIds.includes(cls.id);
            const title = `${cls.subject} ${cls.grade}`;
            return (
              <article key={cls.id} className="min-w-0 basis-full shrink-0 snap-start">
                <a href={`/lop-hoc/${cls.id}`} aria-label={`Xem lớp ${title} tại ${cls.district}`}
                  className="flex h-56 items-center justify-center bg-[#F6F8F7] p-5 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#1B5E4A] sm:h-64">
                  <ResilientImage src={cover.src} alt={cover.alt} width={360} height={480}
                    className="h-full w-auto max-w-full rounded-md object-contain shadow-md" />
                </a>
                <div className="border-t border-[#D8DFDC] px-4 py-4 sm:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <a href={`/lop-hoc/${cls.id}`} className="font-display text-xl font-bold hover:underline">
                        {title}
                      </a>
                      <p className="mt-1 text-sm text-[#51605A]">{cls.district} · {cls.mode}</p>
                    </div>
                    <button type="button" aria-pressed={saved} aria-label={`Lưu lớp ${title}`}
                      onClick={() => toggleShortlistClass(cls.id, !saved)}
                      className="inline-grid size-11 shrink-0 place-items-center rounded-lg border border-[#D8DFDC] hover:bg-[#E8F2EE]">
                      {saved ? <Check className="size-5" aria-hidden="true" /> : <Bookmark className="size-5" aria-hidden="true" />}
                    </button>
                  </div>
                  <p className="mt-2 text-sm text-[#51605A]">{cls.scheduleText}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <p className="font-semibold tabular-nums text-[#0F241D]">{formatVnd(cls.feePerSession)}/buổi</p>
                    <StatusBadge status={cls.status} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
