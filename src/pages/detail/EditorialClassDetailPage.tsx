import { describePlacementFee } from '../../utils/placementFee';
import { TutorProposedFeeField } from '../../components/ui/TutorProposedFeeField';
import { isValidTutorFee } from '../../utils/tutorProfile';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Bookmark,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileCheck2,
  FileText,
  Heart,
  Layers,
  LayoutDashboard,
  Lock,
  Mail,
  MapPin,
  Menu,
  MessageSquareWarning,
  Phone,
  PlusCircle,
  Quote,
  Scale,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Star,
  User,
  Users,
  X,
} from 'lucide-react';
import { IMAGE_ASSETS } from '../../data/seedData';
import { useTikTeach } from '../../store/TikTeachContext';
import { UserRole } from '../../types/tikteach';
import { formatDateVi, formatVnd } from '../../utils/format';
import {
  animatePanelSwap,
  animatePulseBadge,
  useEditorialSmoothScroll,
  useFilterStagger,
  useFlipLayout,
  useHeroChoreography,
  usePageTransition,
  useScrollChoreography,
  useScrollProgressBar,
} from '../../utils/gsapAnimations';
import {
  EditorialAccountMenu,
  EditorialQuickSearchModal,
  TuitionEstimatorWidget,
  WeeklyScheduleMatrix,
} from '../../components/EditorialInteractiveWidgets';
import {
  EditorialClassDetailSkeleton,
  EditorialClassGridSkeleton,
  usePerceivedLoading,
} from '../../components/ui/EditorialSkeletons';
import { OsmClassMap } from '../../components/OsmClassMap';
import { TuitionAnalyticsCharts } from '../../components/TuitionAnalyticsCharts';
import { Breadcrumbs, DeadlineText, ResilientImage, StateGuard, StatusBadge } from '../../components/ui/SharedUI';
import { HANOI_GEO_POINTS, calculateHanoiCommute, findHanoiPoint, isMappedHanoiDistrict } from '../../utils/hanoiMap';
import { getClassCoverImage } from '../../utils/textbookCovers';

export const EditorialClassDetailPage: React.FC<{ classId: string }> = ({ classId }) => {
  const {
    state,
    navigate,
    switchRole,
    shortlistedClassIds,
    setShortlistOpen,
    toggleShortlistClass,
    applyToClass,
    viewSimMode,
  } = useTikTeach();
  const detailRef = useRef<HTMLDivElement>(null);
  const candidateCardRef = useRef<HTMLDivElement>(null);
  const accordionBodyRef = useRef<HTMLDivElement>(null);
  const isDetailLoading = usePerceivedLoading([classId], 220) || viewSimMode === 'loading';

  useHeroChoreography(detailRef, [classId, isDetailLoading]);
  useScrollChoreography(detailRef, [classId, isDetailLoading]);

  const cls = state.classes.find((c) => c.id === classId);
  const currentTutor = state.tutors.find((t) => t.id === state.currentTutorId);
  const saved = shortlistedClassIds.includes(classId);
  const apps = state.applications.filter((a) => a.classId === classId);
  const alreadyApplied =
    state.currentRole === 'tutor' &&
    apps.some((a) => a.tutorId === currentTutor?.id);
  const profileComplete = Boolean(
    currentTutor?.university && currentTutor?.subjects.length && currentTutor?.bio
  );
  const ocrOk = currentTutor?.ocrStatus === 'Đã xác minh';
  const accountOk =
    currentTutor?.restriction !== 'Tạm hạn chế' && currentTutor?.restriction !== 'Chặn';
  const eligible = profileComplete && ocrOk && accountOk;

  const candidateTutors = useMemo(() => {
    const appliedTutors = apps
      .map((a) => ({
        tutor: state.tutors.find((t) => t.id === a.tutorId),
        app: a,
      }))
      .filter((x): x is { tutor: NonNullable<typeof x.tutor>; app: typeof x.app } => Boolean(x.tutor));
    return appliedTutors;
  }, [apps, state.tutors]);

  const [selectedTutorId, setSelectedTutorId] = useState<string>(
    candidateTutors[0]?.tutor.id || ''
  );
  const [openAccordion, setOpenAccordion] = useState<'schedule' | 'privacy' | 'trial' | null>('schedule');
  const [applyOpen, setApplyOpen] = useState(false);
  const [introText, setIntroText] = useState(
    'Tôi có kinh nghiệm kèm sát lộ trình và hệ thống bài tập phù hợp mục tiêu học tập của học sinh.'
  );
  const [slots, setSlots] = useState<string[]>(['Tối T2', 'Tối T5']);
  const [applyNotice, setApplyNotice] = useState('');
  const [feeInput, setFeeInput] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const proposedFeeInput = feeInput ?? String(currentTutor?.expectedFee ?? '');
  const proposedFee = Number(proposedFeeInput);
  const validProposedFee = isValidTutorFee(proposedFee);

  useEffect(() => {
    setSelectedTutorId(candidateTutors[0]?.tutor.id || '');
    setApplyOpen(false);
    setFeeInput(null);
    setApplyNotice('');
  }, [classId]);

  const activeCandidate =
    candidateTutors.find((c) => c.tutor.id === selectedTutorId) || candidateTutors[0];

  if (isDetailLoading) return <EditorialClassDetailSkeleton />;
  if (!cls) {
    return (
      <div className="mx-auto max-w-[960px] px-4 py-12 sm:px-6">
        <h1 className="font-display text-3xl font-bold">Không tìm thấy lớp học</h1>
        <a href="/lop-hoc" className="mt-4 inline-block font-semibold text-[#1B5E4A] underline">Xem danh sách lớp học</a>
      </div>
    );
  }
  const isClosed = !['Đang tuyển', 'Đã ứng tuyển'].includes(cls.status);

  const handleQuickApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state.currentRole === 'guest') {
      navigate(`/dang-nhap?tiepTuc=${encodeURIComponent(`/lop-hoc/${cls.id}`)}`);
      return;
    }
    if (state.currentRole !== 'tutor' || !eligible || !validProposedFee || applying || isClosed || alreadyApplied) return;
    if (!introText.trim()) {
      setApplyNotice('Vui lòng viết lời giới thiệu ngắn gửi phụ huynh.');
      return;
    }
    const chosenSlots = slots.length > 0 ? slots : [cls.scheduleText];
    setApplying(true);
    setApplyNotice('');
    try {
      const res = await applyToClass(cls.id, introText.trim(), chosenSlots, proposedFee);
      if (!res.ok) {
        setApplyNotice(res.error || 'Vui lòng hoàn thiện hồ sơ gia sư trước khi ứng tuyển.');
        return;
      }
      setApplyNotice('Đã gửi hồ sơ ứng tuyển thành công!');
      setApplyOpen(false);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div ref={detailRef} className="mx-auto max-w-[1280px] px-4 py-8 pb-24 sm:px-6 md:pb-12">
      {/* Breadcrumb Back Navigation */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <a
          href="/lop-hoc"
          onClick={(e) => {
            e.preventDefault();
            navigate('/lop-hoc');
          }}
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1B5E4A] hover:text-[#C84B28]"
        >
          <span>← Quay lại Danh sách lớp</span>
        </a>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] font-medium text-[#51605A]">
          <span className="font-mono-tabular">Đăng ngày {formatDateVi(cls.createdAt)}</span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span>
            Hạn ứng tuyển: <DeadlineText deadlineIso={cls.applicationDeadline} />
          </span>
        </div>
      </div>

      {/* 60 / 40 Asymmetric Split Layout (Section 3.3 DESIGN.md) */}
      <div className="grid gap-6 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-10 lg:gap-y-4">
        <section aria-label="Tóm tắt lớp học" className="rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)] sm:p-6 lg:col-span-5 lg:col-start-8 lg:row-start-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="tt-kicker text-[#51605A]">Mã lớp {cls.code} · {cls.mode}</span>
            <StatusBadge status={cls.status} />
          </div>

          <h1 data-gsap="hero-title" className="mt-3 text-[30px] font-bold leading-tight text-[#0F241D]">
            {cls.subject} {cls.grade}
          </h1>
          <p className="mt-1 text-[15px] text-[#51605A]">
            {cls.district}
          </p>
          <p data-gsap="hero-copy" className="mt-2 break-words text-[15px] text-[#0F241D]">
            <span className="font-semibold">Lịch học:</span> {cls.scheduleText}
          </p>

          <div className="mt-4 border-t border-[#D8DFDC] pt-4">
            <span className="font-mono-tabular text-[26px] font-extrabold text-[#0F241D]">
              {formatVnd(cls.feePerSession)}
              <span className="text-[14px] font-medium text-[#51605A]"> / buổi</span>
            </span>
          </div>
        </section>

        {/* Left Column (~60% = 7 cols): Visual Stack & Class Dossier */}
        <div className="space-y-6 lg:col-span-7 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {(() => {
            const detailCover = getClassCoverImage(cls.subject, cls.grade);
            return (
              <div
                data-gsap="hero-media"
                className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-[#F6F8F7]"
              >
                <div className="flex items-center justify-center p-4">
                  <ResilientImage
                    src={detailCover.src}
                    alt={detailCover.alt}
                    width={480}
                    height={640}
                    className="h-[180px] w-auto rounded-md object-contain sm:h-[220px]"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D8DFDC] bg-white px-5 py-3 text-[13px]">
                  <span className="font-semibold text-[#0F241D]">
                    Giáo trình tham chiếu: {detailCover.bookTitle}
                  </span>
                  <span className="text-[#51605A]">{detailCover.publisherSeries}</span>
                </div>
              </div>
            );
          })()}

          {/* Student & Class Context Block */}
          <section className="tt-surface-secondary p-6">
            <h2 className="font-display text-[24px] font-bold text-[#0F241D]">
              Thông tin và yêu cầu lớp học
            </h2>
          {cls.tutorPreference && <p className="mt-2 text-sm"><strong>Loại gia sư mong muốn:</strong> {cls.tutorPreference}</p>}
            <p className="mt-3 text-[16px] leading-relaxed text-[#0F241D]">{cls.requirements}</p>

            <dl className="mt-6 grid gap-4 border-t border-[#D8DFDC] pt-5 sm:grid-cols-2 text-[14px]">
              <div>
                <dt className="text-[#51605A]">Học sinh &amp; Trình độ</dt>
                <dd className="mt-0.5 font-semibold text-[#0F241D]">{cls.studentNote}</dd>
              </div>
              <div>
                <dt className="text-[#51605A]">Khu vực &amp; Hình thức</dt>
                <dd className="mt-0.5 font-semibold text-[#0F241D]">
                  {cls.district}, {cls.mode}
                </dd>
              </div>
              <div>
                <dt className="text-[#51605A]">Lịch dự kiến</dt>
                <dd className="mt-0.5 font-semibold text-[#0F241D]">{cls.scheduleText}</dd>
              </div>
              <div>
                <dt className="text-[#51605A]">Phụ huynh đăng bài</dt>
                <dd className="mt-0.5 font-semibold text-[#0F241D]">{cls.parentName}</dd>
              </div>
            </dl>
          </section>

          {activeCandidate && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-[22px] font-bold text-[#0F241D]">
                  Đối chiếu lịch rảnh với {activeCandidate.tutor.fullName}
                </h2>
                <span className="font-mono-tabular text-[13px] font-semibold text-[#1B5E4A]">
                  {activeCandidate.tutor.availability.length} khung giờ trống
                </span>
              </div>
              <WeeklyScheduleMatrix
                availableSlots={activeCandidate.tutor.availability}
                requiredScheduleText={cls.scheduleText}
              />
            </section>
          )}
        </div>

        {/* Right Column (~40% = 5 cols): Sticky Action & Priority Box */}
        <aside
          className="rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)] sm:p-6 lg:col-span-5 lg:col-start-8 lg:row-start-2"
        >
          {/* Visual Variant / Candidate Selector Grid (Section 3.3 DESIGN.md) */}
          <div>
            <div className="flex items-center justify-between">
              <p className="text-[14px] font-bold text-[#0F241D]">
                Gia sư ứng tuyển ({candidateTutors.length})
              </p>
              {activeCandidate && (
                <span className="font-mono-tabular text-[13px] font-bold text-[#C84B28]">
                  {activeCandidate.app.matchScore}/100 phù hợp
                </span>
              )}
            </div>

            {candidateTutors.length === 0 && (
              <p className="mt-3 text-sm text-[#51605A]">Hiện chưa có hồ sơ ứng tuyển được hiển thị.</p>
            )}
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {candidateTutors.map(({ tutor, app }) => {
                const isSelected = activeCandidate?.tutor.id === tutor.id;
                return (
                  <button
                    key={tutor.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedTutorId(tutor.id);
                      animatePanelSwap(candidateCardRef.current);
                    }}
                    className={`tt-press flex items-center gap-2.5 rounded-lg border p-2.5 text-left ${
                      isSelected
                        ? 'border-[#0F241D] bg-[#E8F2EE]/50 ring-1 ring-[#0F241D]'
                        : 'border-[#D8DFDC] bg-white hover:bg-[#ECEFED]'
                    }`}
                  >
                    <ResilientImage
                      src={tutor.avatarUrl || IMAGE_ASSETS.tutorAvatar}
                      alt={tutor.fullName}
                      width={48}
                      height={48}
                      className="h-11 w-11 shrink-0 rounded-md border border-[#D8DFDC] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="break-words text-[14px] font-bold text-[#0F241D]">{tutor.fullName}</p>
                      <p className="font-mono-tabular text-[13px] text-[#51605A]">
                        {app.matchScore}đ, {tutor.reputationScore} uy tín
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {activeCandidate && (() => {
              const tutorOrigin = activeCandidate.tutor.homeDistrict || activeCandidate.tutor.districts[0] || 'Cầu Giấy';
              const commute =
                cls.mode === 'Trực tuyến'
                  ? null
                  : isMappedHanoiDistrict(cls.district) && isMappedHanoiDistrict(tutorOrigin)
                    ? calculateHanoiCommute(findHanoiPoint(tutorOrigin), cls.district) : null;
              return (
                <div
                  ref={candidateCardRef}
                  className="mt-3 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3.5 text-[13px]"
                >
                  <p className="font-semibold text-[#0F241D]">
                    {activeCandidate.tutor.university}, {activeCandidate.tutor.major}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[#51605A]">{activeCandidate.app.intro}</p>
                  {activeCandidate.app.matchCriteria.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t border-[#D8DFDC] pt-2 text-[12px] text-[#0F241D]">
                      {activeCandidate.app.matchCriteria.map((item) => (
                        <li key={item.label} className="flex items-center justify-between gap-2">
                          <span className="text-[#51605A]">{item.label}</span>
                          <span className="font-mono-tabular font-semibold text-[#1B5E4A]">+{item.points}đ</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {commute && (
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-[#D8DFDC] bg-white px-2.5 py-1 text-[12px] font-semibold text-[#1B5E4A]">
                      <MapPin className="h-3.5 w-3.5 text-[#C84B28]" aria-hidden="true" />
                      <span>
                        Từ {tutorOrigin} đến {cls.district}: {commute.km} km (~{commute.minutes} phút xe máy · {commute.band})
                      </span>
                    </p>
                  )}
                  <a
                    href={`/gia-su/${activeCandidate.tutor.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/gia-su/${activeCandidate.tutor.id}`);
                    }}
                    className="mt-2 block font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
                  >
                    Xem hồ sơ gia sư này
                  </a>
                </div>
              );
            })()}
          </div>

          {applyNotice && (
            <div
              role="status"
              className="mt-4 rounded-lg border border-[#235699]/40 bg-[#EBF2FB] p-3 text-[14px] font-semibold text-[#235699]"
            >
              {applyNotice}
            </div>
          )}

          {/* Tutor Eligibility Checklist */}
          {state.currentRole === 'tutor' && currentTutor && !isClosed && (
            <div className="mt-4 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3.5 text-[13px]">
              <p className="font-bold text-[#0F241D]">Điều kiện ứng tuyển</p>
              <ul className="mt-2 space-y-1.5">
                <li className="flex items-center justify-between gap-2">
                  <span className="text-[#51605A]">1. Hồ sơ đạt tối thiểu</span>
                  {profileComplete ? (
                    <span className="font-semibold text-[#235699]">Đạt</span>
                  ) : (
                    <a
                      href="/gia-su/ho-so"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/gia-su/ho-so');
                      }}
                      className="font-semibold text-[#C22E2E] underline"
                    >
                      Cập nhật ngay
                    </a>
                  )}
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-[#51605A]">2. Xác minh căn cước OCR</span>
                  {ocrOk ? (
                    <span className="font-semibold text-[#235699]">Đã xác minh</span>
                  ) : (
                    <a
                      href="/gia-su/xac-minh"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/gia-su/xac-minh');
                      }}
                      className="font-semibold text-[#C22E2E] underline"
                    >
                      {currentTutor.ocrStatus} — Hoàn tất OCR
                    </a>
                  )}
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-[#51605A]">3. Trạng thái tài khoản</span>
                  <span className={`font-semibold ${accountOk ? 'text-[#235699]' : 'text-[#C22E2E]'}`}>
                    {currentTutor.restriction}
                  </span>
                </li>
              </ul>
            </div>
          )}

          {/* Primary CTA Row */}
          {isClosed && state.currentRole !== 'parent' ? (
            <div className="mt-5 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3.5 text-[14px] font-semibold text-[#51605A]">
              Lớp này đã có gia sư hoặc đã ngừng tuyển ứng viên mới.
            </div>
          ) : alreadyApplied ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#235699]/35 bg-[#EBF2FB] p-3.5">
              <div className="flex items-center gap-2 text-[#235699]">
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="text-[13px] font-bold">
                  Bạn đã ứng tuyển lớp này.
                </span>
              </div>
              <a
                href="/gia-su/lop-cua-toi"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/gia-su/lop-cua-toi');
                }}
                className="tt-press inline-flex min-h-[38px] items-center rounded-lg border border-[#0F241D] bg-white px-3.5 text-[13px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
              >
                Xem Lớp của tôi
              </a>
            </div>
          ) : (
            <div className="mt-5 flex items-center gap-2.5">
              {state.currentRole === 'parent' ? (
                <button
                  type="button"
                  onClick={() => navigate(`/phu-huynh/bai-dang/${cls.id}`)}
                  className="tt-press min-h-[48px] flex-1 rounded-lg bg-[#0F241D] px-5 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
                >
                  Chọn tối đa 3 gia sư
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setApplyOpen((v) => !v)}
                  className="tt-press min-h-[48px] flex-1 rounded-lg bg-[#0F241D] px-5 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
                >
                  {applyOpen ? 'Thu gọn biểu mẫu ứng tuyển' : 'Ứng tuyển lớp học này'}
                </button>
              )}

              <button
                type="button"
                onClick={() => toggleShortlistClass(cls.id, !saved)}
                aria-label={saved ? 'Bỏ lưu lớp khỏi danh sách quan tâm' : 'Lưu lớp vào danh sách quan tâm'}
                className={`tt-press inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-lg border ${
                  saved
                    ? 'border-[#C84B28] bg-[#FDF0EA] text-[#C84B28]'
                    : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                }`}
              >
                <Heart className={`h-5 w-5 ${saved ? 'fill-[#C84B28]' : ''}`} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Inline Quick Apply Form */}
          {applyOpen && !alreadyApplied && !isClosed && (
            <form onSubmit={handleQuickApply} className="mt-4 space-y-3 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-4">
              <label htmlFor="ed-apply-intro" className="block text-[13px] font-semibold text-[#0F241D]">
                Lời giới thiệu gửi phụ huynh
              </label>
              <textarea
                id="ed-apply-intro"
                rows={3}
                value={introText}
                onChange={(e) => setIntroText(e.target.value)}
                className="w-full rounded-lg border border-[#D8DFDC] bg-white px-3 py-2 text-[14px]"
              />
              {state.currentRole === 'tutor' && (
                <TutorProposedFeeField id="ed-apply-fee" value={proposedFeeInput} onChange={setFeeInput} />
              )}
              <fieldset>
                <legend className="text-[13px] font-semibold text-[#0F241D]">Khung giờ có thể dạy</legend>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {['Tối T2', 'Tối T3', 'Tối T4', 'Tối T5', 'Tối T6', 'Chiều T7', 'Sáng CN'].map((s) => (
                    <label
                      key={s}
                      className={`tt-press inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium ${
                        slots.includes(s)
                          ? 'border-[#0F241D] bg-[#E8F2EE] text-[#0F241D]'
                          : 'border-[#D8DFDC] bg-white text-[#51605A] hover:bg-[#ECEFED]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={slots.includes(s)}
                        onChange={() =>
                          setSlots((prev) =>
                            prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
                          )
                        }
                        className="h-3.5 w-3.5 accent-[#0F241D]"
                      />
                      <span>{s}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={applying || (state.currentRole === 'tutor' && (!eligible || !validProposedFee))}
                  className="tt-press min-h-[42px] flex-1 rounded-lg bg-[#C84B28] px-4 text-[14px] font-semibold text-white hover:bg-[#A33A1C] disabled:opacity-50"
                >
                  {state.currentRole === 'guest' ? 'Đăng nhập để ứng tuyển' : applying ? 'Đang gửi…' : 'Gửi hồ sơ ứng tuyển'}
                </button>
                <a
                  href="/gia-su/ho-so"
                  onClick={(e) => {
                    e.preventDefault();
                    if (state.currentRole === 'guest') {
                      navigate('/dang-nhap');
                      return;
                    }
                    switchRole('tutor');
                    navigate('/gia-su/ho-so');
                  }}
                  className="inline-flex min-h-[42px] items-center rounded-lg border border-[#D8DFDC] bg-white px-3.5 text-[13px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                >
                  Sửa hồ sơ gia sư
                </a>
              </div>
            </form>
          )}

          {/* 3 Accordions (Section 3.3 DESIGN.md) */}
          <div className="mt-6 divide-y divide-[#D8DFDC] border-t border-[#D8DFDC]">
            {[
              {
                id: 'schedule' as const,
                title: 'Yêu cầu môn học & Lịch giảng dạy',
                body: `${cls.requirements} Hình thức ${cls.mode} tại ${cls.district} theo khung giờ ${cls.scheduleText}.`,
              },
              {
                id: 'privacy' as const,
                title: 'Phí nhận lớp & Bảo vệ số điện thoại',
                body: `Phí nhận lớp bằng ${describePlacementFee(state.config)}. Số điện thoại phụ huynh luôn được giữ kín và chỉ mở sau khi gia sư được chọn và thanh toán đúng hạn (${state.config.paymentDeadlineHours} giờ).`,
              },
              {
                id: 'trial' as const,
                title: 'Lịch dạy thử và yêu cầu hoàn phí',
                body: `Hai bên thống nhất lịch sau khi mở thông tin liên hệ và xác nhận kết quả riêng sau buổi dạy thử. TikTeach xem xét yêu cầu hoàn phí theo tình trạng giao dịch, lý do và minh chứng.`,
              },
            ].map((acc) => {
              const isOpen = openAccordion === acc.id;
              return (
                <div key={acc.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`class-faq-${acc.id}`}
                    onClick={() => {
                      setOpenAccordion(isOpen ? null : acc.id);
                      animatePanelSwap(accordionBodyRef.current);
                    }}
                    className="flex min-h-[48px] w-full items-center justify-between gap-2 py-3 text-left text-[14px] font-bold text-[#0F241D]"
                  >
                    <span>{acc.title}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#51605A] transition-transform ${
                        isOpen ? 'rotate-180 text-[#C84B28]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div id={`class-faq-${acc.id}`} ref={accordionBodyRef}>
                      <p className="pb-4 text-[14px] leading-relaxed text-[#51605A]">{acc.body}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Action Bar rendered via portal outside ScrollSmoother */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-between gap-3 border-t border-[#D8DFDC] bg-white px-4 py-2.5 shadow-[0_-8px_20px_rgba(15,36,29,0.08)] md:hidden">
            <div>
              <p className="text-[12px] font-medium text-[#51605A]">Học phí đề xuất</p>
              <p className="font-mono-tabular text-[16px] font-bold text-[#0F241D]">
                {formatVnd(cls.feePerSession)} / buổi
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (state.currentRole === 'parent') {
                  navigate(`/phu-huynh/bai-dang/${cls.id}`);
                } else if (saved) {
                  setShortlistOpen(true);
                } else {
                  toggleShortlistClass(cls.id, false);
                  setApplyOpen(true);
                  setTimeout(() => {
                    document.getElementById('ed-apply-intro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 60);
                }
              }}
              className="tt-press min-h-[44px] whitespace-nowrap rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white"
            >
              {state.currentRole === 'parent' ? 'Chọn gia sư' : saved ? 'Mở danh sách chọn' : 'Lưu & Ứng tuyển'}
            </button>
          </div>,
          document.body
        )}
    </div>
  );
};
