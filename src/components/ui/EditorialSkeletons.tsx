import React, { useEffect, useState } from 'react';

/**
 * Provides a crisp, brief perceived loading state when async views mount
 * or key route/query dependencies change.
 */
export function usePerceivedLoading(
  deps: React.DependencyList = [],
  delayMs = 220
): boolean {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);
    const timer = window.setTimeout(() => {
      setIsLoading(false);
    }, delayMs);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return isLoading;
}

export const EditorialClassCardSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="flex flex-col overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)]"
  >
    <div className="relative border-b border-[#D8DFDC]">
      <div className="tt-editorial-skeleton h-52 w-full" />
      <div className="flex items-center justify-between border-t border-[#D8DFDC] bg-[#F6F8F7] px-4 py-2">
        <div className="tt-editorial-skeleton h-3.5 w-24 rounded" />
        <div className="tt-editorial-skeleton h-3.5 w-20 rounded" />
      </div>
    </div>

    <div className="flex flex-1 flex-col justify-between p-5">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <div className="tt-editorial-skeleton h-5 w-40 rounded" />
          <div className="tt-editorial-skeleton h-5 w-20 rounded" />
        </div>
        <div className="tt-editorial-skeleton mt-2.5 h-4 w-4/5 rounded" />
        <div className="tt-editorial-skeleton mt-3 h-6 w-24 rounded-md" />
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#D8DFDC] pt-4">
        <div className="tt-editorial-skeleton h-10 w-24 rounded-lg" />
        <div className="tt-editorial-skeleton h-10 w-28 rounded-lg" />
      </div>
    </div>
  </div>
);

export const EditorialClassGridSkeleton: React.FC<{
  count?: number;
  columns?: 2 | 3;
  showCountBar?: boolean;
}> = ({ count = 6, columns = 3, showCountBar = false }) => (
  <div role="status" aria-busy="true" aria-label="Đang tải danh sách lớp học">
    <span className="sr-only">Đang tải danh sách lớp học...</span>
    {showCountBar && <div className="tt-editorial-skeleton mb-4 h-4 w-36 rounded" />}
    <div
      className={`grid gap-6 sm:grid-cols-2 ${
        columns === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
      }`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <EditorialClassCardSkeleton key={idx} />
      ))}
    </div>
  </div>
);

export const EditorialSearchClassCardSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="flex flex-col justify-between rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)]"
  >
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="tt-editorial-skeleton h-3.5 w-32 rounded" />
          <div className="tt-editorial-skeleton h-6 w-3/4 rounded" />
        </div>
        <div className="tt-editorial-skeleton h-6 w-24 shrink-0 rounded-md" />
      </div>

      <div className="mt-3 space-y-2">
        <div className="tt-editorial-skeleton h-4 w-full rounded" />
        <div className="tt-editorial-skeleton h-4 w-4/5 rounded" />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#D8DFDC] pt-3">
        <div className="tt-editorial-skeleton h-4 w-28 rounded" />
        <div className="tt-editorial-skeleton h-4 w-32 rounded" />
        <div className="tt-editorial-skeleton h-4 w-20 rounded" />
      </div>
    </div>

    <div className="mt-5 flex items-center justify-between gap-3">
      <div className="tt-editorial-skeleton h-4 w-28 rounded" />
      <div className="tt-editorial-skeleton h-11 w-24 rounded-lg" />
    </div>
  </div>
);

export const EditorialSearchClassGridSkeleton: React.FC<{ count?: number }> = ({
  count = 4,
}) => (
  <div role="status" aria-busy="true" aria-label="Đang tải kết quả tìm kiếm lớp học">
    <span className="sr-only">Đang tải danh sách lớp học phù hợp...</span>
    <div className="tt-editorial-skeleton mb-4 h-4 w-52 rounded" />
    <div className="grid gap-4 md:grid-cols-2">
      {Array.from({ length: count }).map((_, idx) => (
        <EditorialSearchClassCardSkeleton key={idx} />
      ))}
    </div>
  </div>
);

export const EditorialTutorCardSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)]"
  >
    <div className="p-6">
      <div className="flex items-start gap-4">
        <div className="tt-editorial-skeleton h-20 w-20 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="tt-editorial-skeleton h-5 w-40 rounded" />
          <div className="tt-editorial-skeleton h-4 w-3/4 rounded" />
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="tt-editorial-skeleton h-4 w-24 rounded" />
            <div className="tt-editorial-skeleton h-4 w-16 rounded" />
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#D8DFDC] pt-4">
        <div className="space-y-1.5">
          <div className="tt-editorial-skeleton h-3 w-16 rounded" />
          <div className="tt-editorial-skeleton h-4 w-28 rounded" />
        </div>
        <div className="space-y-1.5">
          <div className="tt-editorial-skeleton h-3 w-20 rounded" />
          <div className="tt-editorial-skeleton h-4 w-28 rounded" />
        </div>
      </div>
    </div>

    <div className="flex items-center justify-between gap-3 border-t border-[#D8DFDC] bg-[#F6F8F7] px-6 py-4">
      <div className="space-y-1.5">
        <div className="tt-editorial-skeleton h-3 w-20 rounded" />
        <div className="tt-editorial-skeleton h-4 w-24 rounded" />
      </div>
      <div className="flex items-center gap-2">
        <div className="tt-editorial-skeleton h-10 w-20 rounded-lg" />
        <div className="tt-editorial-skeleton h-10 w-24 rounded-lg" />
      </div>
    </div>
  </div>
);

export const EditorialTutorGridSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div role="status" aria-busy="true" aria-label="Đang tải danh sách gia sư">
    <span className="sr-only">Đang tải danh sách gia sư...</span>
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <EditorialTutorCardSkeleton key={idx} />
      ))}
    </div>
  </div>
);

export const EditorialClassDetailSkeleton: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Đang tải chi tiết lớp học"
    className="mx-auto max-w-[1280px] px-4 py-8 pb-24 sm:px-6 md:pb-12"
  >
    <span className="sr-only">Đang tải hồ sơ chi tiết lớp học...</span>
    <div className="mb-6 flex items-center justify-between">
      <div className="tt-editorial-skeleton h-5 w-44 rounded" />
      <div className="tt-editorial-skeleton h-4 w-32 rounded" />
    </div>

    <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
      <div className="space-y-6 lg:col-span-7">
        <div className="tt-editorial-skeleton h-[320px] w-full rounded-xl sm:h-[420px]" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-[#F6F8F7]">
            <div className="tt-editorial-skeleton h-48 w-full" />
            <div className="p-4">
              <div className="tt-editorial-skeleton h-4 w-4/5 rounded" />
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-[#F6F8F7]">
            <div className="tt-editorial-skeleton h-48 w-full" />
            <div className="p-4">
              <div className="tt-editorial-skeleton h-4 w-4/5 rounded" />
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-6 space-y-4">
          <div className="tt-editorial-skeleton h-4 w-28 rounded" />
          <div className="tt-editorial-skeleton h-7 w-64 rounded" />
          <div className="tt-editorial-skeleton h-4 w-full rounded" />
          <div className="tt-editorial-skeleton h-4 w-5/6 rounded" />
          <div className="grid gap-4 border-t border-[#D8DFDC] pt-4 sm:grid-cols-2">
            <div className="tt-editorial-skeleton h-10 w-full rounded" />
            <div className="tt-editorial-skeleton h-10 w-full rounded" />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-5 space-y-5">
        <div className="flex items-center justify-between">
          <div className="tt-editorial-skeleton h-4 w-28 rounded" />
          <div className="tt-editorial-skeleton h-6 w-24 rounded-md" />
        </div>
        <div className="tt-editorial-skeleton h-8 w-56 rounded" />
        <div className="tt-editorial-skeleton h-4 w-48 rounded" />
        <div className="border-y border-[#D8DFDC] py-4 flex items-center justify-between">
          <div className="tt-editorial-skeleton h-8 w-36 rounded" />
          <div className="tt-editorial-skeleton h-4 w-28 rounded" />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="tt-editorial-skeleton h-16 w-full rounded-lg" />
          <div className="tt-editorial-skeleton h-16 w-full rounded-lg" />
        </div>
        <div className="flex gap-2.5">
          <div className="tt-editorial-skeleton h-12 flex-1 rounded-lg" />
          <div className="tt-editorial-skeleton h-12 w-12 rounded-lg" />
        </div>
      </div>
    </div>
  </div>
);

export const EditorialTutorProfileSkeleton: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Đang tải hồ sơ gia sư"
    className="mx-auto max-w-[1280px] px-4 py-8 pb-16 sm:px-6"
  >
    <span className="sr-only">Đang tải hồ sơ gia sư...</span>
    <div className="mb-6 flex items-center justify-between">
      <div className="tt-editorial-skeleton h-5 w-44 rounded" />
      <div className="tt-editorial-skeleton h-4 w-28 rounded" />
    </div>

    <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
      <div className="space-y-6 lg:col-span-7">
        <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row">
            <div className="tt-editorial-skeleton h-36 w-36 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-3">
              <div className="tt-editorial-skeleton h-4 w-32 rounded" />
              <div className="tt-editorial-skeleton h-8 w-56 rounded" />
              <div className="tt-editorial-skeleton h-4 w-64 rounded" />
              <div className="tt-editorial-skeleton h-4 w-full rounded" />
              <div className="tt-editorial-skeleton h-4 w-4/5 rounded" />
            </div>
          </div>
          <div className="mt-6 grid gap-4 border-t border-[#D8DFDC] pt-5 sm:grid-cols-2">
            <div className="tt-editorial-skeleton h-10 w-full rounded" />
            <div className="tt-editorial-skeleton h-10 w-full rounded" />
            <div className="tt-editorial-skeleton h-10 w-full rounded" />
            <div className="tt-editorial-skeleton h-10 w-full rounded" />
          </div>
        </div>

        <div className="rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-6 space-y-4">
          <div className="tt-editorial-skeleton h-6 w-56 rounded" />
          <div className="tt-editorial-skeleton h-36 w-full rounded-lg" />
        </div>

        <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 space-y-3">
          <div className="tt-editorial-skeleton h-6 w-52 rounded" />
          <div className="tt-editorial-skeleton h-12 w-full rounded-lg" />
          <div className="tt-editorial-skeleton h-12 w-full rounded-lg" />
          <div className="tt-editorial-skeleton h-12 w-full rounded-lg" />
        </div>
      </div>

      <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] lg:col-span-5 space-y-5">
        <div className="grid grid-cols-3 gap-3 border-b border-[#D8DFDC] pb-5">
          <div className="tt-editorial-skeleton h-12 w-full rounded" />
          <div className="tt-editorial-skeleton h-12 w-full rounded" />
          <div className="tt-editorial-skeleton h-12 w-full rounded" />
        </div>
        <div className="space-y-2.5">
          <div className="tt-editorial-skeleton h-5 w-40 rounded" />
          <div className="tt-editorial-skeleton h-10 w-full rounded-lg" />
          <div className="tt-editorial-skeleton h-10 w-full rounded-lg" />
          <div className="tt-editorial-skeleton h-10 w-full rounded-lg" />
        </div>
        <div className="space-y-2.5 pt-2">
          <div className="tt-editorial-skeleton h-12 w-full rounded-lg" />
          <div className="tt-editorial-skeleton h-11 w-full rounded-lg" />
        </div>
      </div>
    </div>
  </div>
);

export const EditorialListSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Đang tải danh sách dữ liệu"
    className="space-y-3 rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)]"
  >
    <span className="sr-only">Đang tải dữ liệu...</span>
    <div className="tt-editorial-skeleton h-5 w-48 rounded" />
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#D8DFDC] p-4"
      >
        <div className="space-y-2 flex-1 min-w-[200px]">
          <div className="tt-editorial-skeleton h-5 w-2/3 rounded" />
          <div className="tt-editorial-skeleton h-4 w-1/2 rounded" />
        </div>
        <div className="tt-editorial-skeleton h-9 w-28 rounded-lg" />
      </div>
    ))}
  </div>
);

export const EditorialTableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Đang tải bảng dữ liệu"
    className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)]"
  >
    <span className="sr-only">Đang tải bảng dữ liệu...</span>
    <div className="border-b border-[#D8DFDC] bg-[#ECEFED] px-4 py-3.5 flex gap-4">
      <div className="tt-editorial-skeleton h-4 w-28 rounded" />
      <div className="tt-editorial-skeleton h-4 w-36 rounded" />
      <div className="tt-editorial-skeleton h-4 w-24 rounded hidden sm:block" />
      <div className="tt-editorial-skeleton h-4 w-20 rounded ml-auto" />
    </div>
    <div className="divide-y divide-[#D8DFDC] p-4 space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-4 pt-3 first:pt-0">
          <div className="tt-editorial-skeleton h-4 w-24 rounded" />
          <div className="tt-editorial-skeleton h-4 flex-1 rounded" />
          <div className="tt-editorial-skeleton h-6 w-24 rounded-md hidden sm:block" />
          <div className="tt-editorial-skeleton h-8 w-20 rounded-lg" />
        </div>
      ))}
    </div>
  </div>
);

export const EditorialSearchModalSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" aria-label="Đang tìm kiếm" className="divide-y divide-[#D8DFDC]">
    <span className="sr-only">Đang tìm kiếm lớp học và gia sư...</span>
    <div className="p-4 space-y-2.5">
      <div className="tt-editorial-skeleton h-3.5 w-32 rounded" />
      {Array.from({ length: 3 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between rounded-lg px-3 py-2.5">
          <div className="space-y-1.5">
            <div className="tt-editorial-skeleton h-4 w-40 rounded" />
            <div className="tt-editorial-skeleton h-3.5 w-52 rounded" />
          </div>
          <div className="tt-editorial-skeleton h-4 w-20 rounded" />
        </div>
      ))}
    </div>
    <div className="p-4 space-y-2.5">
      <div className="tt-editorial-skeleton h-3.5 w-36 rounded" />
      {Array.from({ length: 2 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between rounded-lg px-3 py-2.5">
          <div className="flex items-center gap-3">
            <div className="tt-editorial-skeleton h-10 w-10 rounded-lg" />
            <div className="space-y-1.5">
              <div className="tt-editorial-skeleton h-4 w-36 rounded" />
              <div className="tt-editorial-skeleton h-3.5 w-48 rounded" />
            </div>
          </div>
          <div className="tt-editorial-skeleton h-4 w-24 rounded" />
        </div>
      ))}
    </div>
  </div>
);

export const EditorialTutorQuickViewSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" aria-label="Đang tải lịch gia sư" className="space-y-4 p-5">
    <span className="sr-only">Đang tải thông tin gia sư...</span>
    <div className="grid grid-cols-3 gap-3">
      <div className="tt-editorial-skeleton h-16 w-full rounded-lg" />
      <div className="tt-editorial-skeleton h-16 w-full rounded-lg" />
      <div className="tt-editorial-skeleton h-16 w-full rounded-lg" />
    </div>
    <div className="tt-editorial-skeleton h-44 w-full rounded-xl" />
    <div className="tt-editorial-skeleton h-12 w-full rounded-lg" />
  </div>
);
