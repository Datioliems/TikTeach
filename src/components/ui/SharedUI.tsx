import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Circle,
  Clock,
  Diamond,
  Square,
  X,
} from 'lucide-react';
import { IMAGE_ASSETS, LEGACY_IMAGE_MAP } from '../../data/seedData';
import { useTikTeach } from '../../store/TikTeachContext';
import { ClassStatus } from '../../types/tikteach';
import { getCountdownInfo, getStatusMeta } from '../../utils/format';
import {
  EditorialClassDetailSkeleton,
  EditorialClassGridSkeleton,
  EditorialListSkeleton,
  EditorialSearchClassGridSkeleton,
  EditorialTableSkeleton,
  EditorialTutorGridSkeleton,
  EditorialTutorProfileSkeleton,
} from './EditorialSkeletons';

export const StatusBadge: React.FC<{ status: ClassStatus }> = ({ status }) => {
  const meta = getStatusMeta(status);
  const Icon =
    meta.shape === 'check'
      ? Check
      : meta.shape === 'x'
      ? X
      : meta.shape === 'triangle'
      ? AlertTriangle
      : meta.shape === 'clock'
      ? Clock
      : meta.shape === 'diamond'
      ? Diamond
      : meta.shape === 'square'
      ? Square
      : Circle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[13px] font-semibold leading-none whitespace-nowrap ${meta.containerClass}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.status}</span>
    </span>
  );
};

export const DeadlineText: React.FC<{
  deadlineIso?: string;
  prefix?: string;
}> = ({ deadlineIso, prefix = '' }) => {
  const info = getCountdownInfo(deadlineIso);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[14px] font-medium tabular-nums ${
        info.isUrgent
          ? 'bg-[#FDF0EA] text-[#9A3412] border border-[#F0C4B4]'
          : 'text-[#51605A]'
      }`}
    >
      <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        {prefix ? `${prefix}: ` : ''}
        {info.text}
      </span>
    </span>
  );
};

export const ResilientImage: React.FC<{
  src: string;
  alt: string;
  width: number;
  height: number;
  lazy?: boolean;
  className?: string;
  fallbackLabel?: string;
}> = ({ src, alt, width, height, lazy = false, className = '', fallbackLabel }) => {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = LEGACY_IMAGE_MAP[src] || src;

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (failed || !resolvedSrc) {
    return (
      <div
        role="img"
        aria-label={alt || fallbackLabel || 'Khung hình minh họa'}
        style={{ aspectRatio: `${width} / ${height}` }}
        className={`flex flex-col items-center justify-center rounded-xl bg-gradient-to-br from-[#E8F2EE] via-[#F6F8F7] to-[#FDF0EA] border border-[#D8DFDC] p-4 text-center text-[#0F241D] ${className}`}
      >
        <span className="text-sm font-semibold text-[#1B5E4A]">{fallbackLabel || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      width={width}
      height={height}
      loading={lazy ? 'lazy' : 'eager'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const Breadcrumbs: React.FC<{
  items: { label: string; to?: string }[];
}> = ({ items }) => {
  const { navigate } = useTikTeach();
  if (items.length === 0) return null;
  return (
    <nav aria-label="Đường dẫn trang" className="mb-4 flex flex-wrap items-center gap-1.5 text-[14px] text-[#51605A]">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            {idx > 0 && <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />}
            {item.to && !isLast ? (
              <a
                href={item.to}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.to!);
                }}
                className="font-medium text-[#1B5E4A] underline-offset-4 hover:text-[#C84B28] hover:underline"
              >
                {item.label}
              </a>
            ) : (
              <span aria-current={isLast ? 'page' : undefined} className="font-semibold text-[#0F241D]">
                {item.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  consequence: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  requireReason?: boolean;
  reasonLabel?: string;
  children?: React.ReactNode;
  disableConfirm?: boolean;
  onConfirm: (reasonText: string) => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  consequence,
  confirmLabel,
  cancelLabel = 'Hủy thao tác',
  danger = false,
  requireReason = false,
  reasonLabel = 'Lý do thực hiện',
  children,
  disableConfirm = false,
  onConfirm,
  onCancel,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setReason('');
      setError('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F241D]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="tt-popover-in w-full max-w-lg rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[0_20px_48px_rgba(15,36,29,0.18)]">
        <h2 id="confirm-modal-title" className="font-display text-[22px] font-bold leading-tight text-[#0F241D]">
          {title}
        </h2>
        <p className="mt-2 text-[16px] text-[#51605A]">{consequence}</p>

        {children && <div className="mt-4">{children}</div>}

        {requireReason && (
          <div className="mt-4">
            <label htmlFor="modal-reason-input" className="block text-[14px] font-semibold text-[#0F241D]">
              {reasonLabel}
            </label>
            <textarea
              id="modal-reason-input"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError('');
              }}
              className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] px-3 py-2 text-[16px] text-[#0F241D] focus:border-[#1B5E4A]"
              placeholder="Nhập lý do cụ thể..."
            />
            {error && <p className="mt-1 text-[14px] font-medium text-[#C22E2E]">{error}</p>}
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="tt-press min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-5 text-[15px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={disableConfirm}
            onClick={() => {
              if (requireReason && reason.trim().length < 4) {
                setError('Vui lòng nhập lý do tối thiểu 4 ký tự trước khi xác nhận.');
                return;
              }
              onConfirm(reason.trim());
            }}
            className={`tt-press min-h-[44px] rounded-lg px-5 text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
              danger
                ? 'border border-[#C22E2E] bg-[#C22E2E] text-white hover:opacity-90'
                : 'bg-[#0F241D] text-white hover:bg-[#1B5E4A]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const StateGuard: React.FC<{
  isLoading?: boolean;
  loadingVariant?: 'list' | 'cards' | 'cards-2col' | 'tutors' | 'detail' | 'profile' | 'table';
  skeletonCount?: number;
  skeleton?: React.ReactNode;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  errorTitle?: string;
  children: React.ReactNode;
}> = ({
  isLoading = false,
  loadingVariant = 'list',
  skeletonCount,
  skeleton,
  isEmpty = false,
  emptyTitle = 'Chưa có dữ liệu phù hợp.',
  emptyActionLabel,
  onEmptyAction,
  errorTitle = 'Không thể tải dữ liệu lúc này. Vui lòng kiểm tra kết nối và thử lại.',
  children,
}) => {
  const { viewSimMode, setViewSimMode } = useTikTeach();

  if (isLoading || viewSimMode === 'loading') {
    if (skeleton) return <>{skeleton}</>;
    if (loadingVariant === 'cards') {
      return <EditorialClassGridSkeleton count={skeletonCount ?? 6} columns={3} showCountBar />;
    }
    if (loadingVariant === 'cards-2col') {
      return <EditorialSearchClassGridSkeleton count={skeletonCount ?? 4} />;
    }
    if (loadingVariant === 'tutors') {
      return <EditorialTutorGridSkeleton count={skeletonCount ?? 6} />;
    }
    if (loadingVariant === 'detail') {
      return <EditorialClassDetailSkeleton />;
    }
    if (loadingVariant === 'profile') {
      return <EditorialTutorProfileSkeleton />;
    }
    if (loadingVariant === 'table') {
      return <EditorialTableSkeleton rows={skeletonCount ?? 5} />;
    }
    return <EditorialListSkeleton count={skeletonCount ?? 4} />;
  }

  if (viewSimMode === 'error') {
    return (
      <div role="alert" className="rounded-xl border border-[#C22E2E]/35 bg-[#FDECEC] p-6">
        <h3 className="text-[18px] font-bold text-[#C22E2E]">Không thể tải dữ liệu</h3>
        <p className="mt-1 text-[16px] text-[#0F241D]">{errorTitle}</p>
        <button
          type="button"
          onClick={() => setViewSimMode('normal')}
          className="tt-press mt-4 min-h-[44px] rounded-lg bg-[#0F241D] px-5 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
        >
          Thử lại
        </button>
      </div>
    );
  }

  if (viewSimMode === 'empty' || isEmpty) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-[#D8DFDC] bg-white px-6 py-10 text-center shadow-[var(--shadow-surface)]">
        <ResilientImage
          src={IMAGE_ASSETS.emptyNotebook}
          alt="Minh họa trạng thái chưa có dữ liệu"
          width={320}
          height={240}
          className="mb-5 h-[160px] w-[220px] rounded-lg border border-[#D8DFDC] object-cover"
        />
        <p className="tt-caption max-w-md text-[16px] text-[#0F241D]">{emptyTitle}</p>
        {emptyActionLabel && onEmptyAction && (
          <button
            type="button"
            onClick={() => {
              if (viewSimMode === 'empty') setViewSimMode('normal');
              onEmptyAction();
            }}
            className="tt-press mt-5 min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
          >
            {emptyActionLabel}
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      {viewSimMode === 'success' && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 flex items-center justify-between gap-4 rounded-xl border border-[#235699]/40 bg-[#EBF2FB] px-4 py-3 text-[15px] font-medium text-[#235699]"
        >
          <span>Thao tác vừa rồi đã được lưu thành công.</span>
          <button
            type="button"
            onClick={() => setViewSimMode('normal')}
            className="tt-press min-h-[36px] rounded-lg border border-[#235699]/50 bg-white/80 px-3 text-[14px] font-semibold hover:bg-white"
          >
            Đóng
          </button>
        </div>
      )}
      {children}
    </>
  );
};
