import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileCheck2,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  Phone,
  Quote,
  Search,
  Send,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { IMAGE_ASSETS } from '../../data/seedData';
import { useTikTeach } from '../../store/TikTeachContext';
import { TutorProfile } from '../../types/tikteach';
import { formatVnd } from '../../utils/format';
import { HANOI_GEO_POINTS, calculateHanoiCommute, findHanoiPoint } from '../../utils/hanoiMap';
import {
  animatePanelSwap,
  useFilterStagger,
  useFlipLayout,
  useHeroChoreography,
  useScrollChoreography,
} from '../../utils/gsapAnimations';
import {
  HanoiDistrictMapCard,
  OcrFrameInspectorWidget,
  TutorQuickViewModal,
  WeeklyScheduleMatrix,
} from '../../components/EditorialInteractiveWidgets';
import { HanoiDistanceMap } from '../../components/HanoiDistanceMap';
import { TuitionAnalyticsCharts } from '../../components/TuitionAnalyticsCharts';
import {
  EditorialTutorProfileSkeleton,
  usePerceivedLoading,
} from '../../components/ui/EditorialSkeletons';
import { ResilientImage, StateGuard } from '../../components/ui/SharedUI';

/* ============================================================================
 * ED-04 · ĐỘI NGŨ GIA SƯ TUYỂN CHỌN (/doi-ngu-gia-su)
 * ========================================================================== */
const CORE_TUTOR_SUBJECTS = [
  'Toán',
  'Tiếng Anh',
  'Vật lý',
  'Hóa học',
  'Ngữ văn',
  'Tin học',
  'Sinh học',
];

const GRADE_FILTER_OPTIONS = [
  { value: 'Tất cả', label: 'Tất cả cấp lớp' },
  { value: 'Tiểu học', label: 'Tiểu học (Lớp 1–5)' },
  { value: 'THCS', label: 'THCS (Lớp 6–9)' },
  { value: 'THPT', label: 'THPT (Lớp 10–12)' },
  { value: 'Lớp 6', label: 'Lớp 6' },
  { value: 'Lớp 7', label: 'Lớp 7' },
  { value: 'Lớp 8', label: 'Lớp 8' },
  { value: 'Lớp 9', label: 'Lớp 9' },
  { value: 'Lớp 10', label: 'Lớp 10' },
  { value: 'Lớp 11', label: 'Lớp 11' },
  { value: 'Lớp 12', label: 'Lớp 12' },
];

const FEE_PRESET_OPTIONS: {
  id: 'all' | 'duoi200' | '200_230' | '230_260' | 'tren260';
  label: string;
  min: number | null;
  max: number | null;
}[] = [
  { id: 'all', label: 'Mọi mức phí', min: null, max: null },
  { id: 'duoi200', label: '≤ 200.000 đ', min: null, max: 200000 },
  { id: '200_230', label: '200.000 – 230.000 đ', min: 200000, max: 230000 },
  { id: '230_260', label: '230.000 – 260.000 đ', min: 230000, max: 260000 },
  { id: 'tren260', label: '> 260.000 đ', min: 260001, max: null },
];

const FEE_BOUND_STEPS = [150000, 180000, 200000, 220000, 240000, 250000, 280000, 300000, 350000, 400000];

function matchesTutorGrade(grades: string[], filter: string): boolean {
  if (filter === 'Tất cả') return true;
  if (filter === 'Tiểu học') {
    return grades.some((g) => /Lớp [1-5]\b|Tiểu học/i.test(g));
  }
  if (filter === 'THCS') {
    return grades.some((g) => /Lớp [6-9]\b|THCS/i.test(g));
  }
  if (filter === 'THPT') {
    return grades.some((g) => /Lớp 1[0-2]\b|THPT/i.test(g));
  }
  return grades.includes(filter);
}

export const EditorialTutorsDirectoryPage: React.FC = () => {
  const { state, navigate } = useTikTeach();
  const pageRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const mapWrapRef = useRef<HTMLDivElement>(null);
  const [subjectFilter, setSubjectFilter] = useState('Tất cả');
  const [gradeFilter, setGradeFilter] = useState('Tất cả');
  const [districtFilter, setDistrictFilter] = useState('Tất cả');
  const [districtScope, setDistrictScope] = useState<'all' | 'teaching' | 'home'>('all');
  const [originDistrict, setOriginDistrict] = useState('Cầu Giấy');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | null>(null);
  const [minFee, setMinFee] = useState<number | null>(null);
  const [maxFee, setMaxFee] = useState<number | null>(null);
  const [slotPeriodFilter, setSlotPeriodFilter] = useState<'Tất cả' | 'Sáng' | 'Chiều' | 'Tối'>('Tất cả');
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [sortBy, setSortBy] = useState<'reputation' | 'distance' | 'fee-asc' | 'fee-desc' | 'classes'>('distance');
  const [showDistanceMap, setShowDistanceMap] = useState(false);
  const [showTuitionStats, setShowTuitionStats] = useState(false);
  const [visibleCount, setVisibleCount] = useState(6);
  const [quickViewTutor, setQuickViewTutor] = useState<TutorProfile | null>(null);

  const isDirectoryLoading = usePerceivedLoading(
    [
      subjectFilter,
      gradeFilter,
      districtFilter,
      districtScope,
      minFee,
      maxFee,
      slotPeriodFilter,
      onlyVerified,
      keyword,
      originDistrict,
      maxDistanceKm,
      sortBy,
    ],
    180
  );

  useHeroChoreography(pageRef, []);
  useScrollChoreography(pageRef, []);
  useFilterStagger(gridRef, '[data-gsap="tutor-card"]', [isDirectoryLoading, visibleCount]);
  const captureFlip = useFlipLayout(gridRef, '[data-gsap="tutor-card"]', [
    subjectFilter,
    gradeFilter,
    districtFilter,
    districtScope,
    minFee,
    maxFee,
    slotPeriodFilter,
    onlyVerified,
    keyword,
    originDistrict,
    maxDistanceKm,
    sortBy,
  ]);

  useEffect(() => {
    setVisibleCount(6);
  }, [
    subjectFilter,
    gradeFilter,
    districtFilter,
    districtScope,
    minFee,
    maxFee,
    slotPeriodFilter,
    onlyVerified,
    keyword,
    originDistrict,
    maxDistanceKm,
    sortBy,
  ]);

  const subjects = useMemo(() => {
    const discovered = new Set<string>(CORE_TUTOR_SUBJECTS);
    state.tutors.forEach((t) => t.subjects.forEach((s) => discovered.add(s)));
    return ['Tất cả', ...Array.from(discovered)];
  }, [state.tutors]);

  const districts = ['Tất cả', ...HANOI_GEO_POINTS.map((p) => p.id)];
  const originGeo = useMemo(() => findHanoiPoint(originDistrict), [originDistrict]);

  const activeFeePreset = useMemo(() => {
    return (
      FEE_PRESET_OPTIONS.find((p) => p.min === minFee && p.max === maxFee)?.id || 'custom'
    );
  }, [minFee, maxFee]);

  const filteredTutors = useMemo(() => {
    const list = state.tutors
      .map((t) => {
        const homeDist = t.homeDistrict || t.districts[0] || 'Cầu Giấy';
        const commute = calculateHanoiCommute(originGeo, homeDist);
        return { tutor: t, homeDist, commute };
      })
      .filter(({ tutor: t, commute }) => {
        if (onlyVerified && t.ocrStatus !== 'Đã xác minh') return false;
        if (subjectFilter !== 'Tất cả' && !t.subjects.includes(subjectFilter)) return false;
        if (!matchesTutorGrade(t.grades, gradeFilter)) return false;
        if (districtFilter !== 'Tất cả') {
          if (districtScope === 'home' && t.homeDistrict !== districtFilter) return false;
          if (districtScope === 'teaching' && !t.districts.includes(districtFilter)) return false;
          if (
            districtScope === 'all' &&
            !t.districts.includes(districtFilter) &&
            t.homeDistrict !== districtFilter
          ) {
            return false;
          }
        }
        if (maxDistanceKm !== null && commute.km > maxDistanceKm) return false;
        if (minFee !== null && t.expectedFee < minFee) return false;
        if (maxFee !== null && t.expectedFee > maxFee) return false;
        if (
          slotPeriodFilter !== 'Tất cả' &&
          !t.availability.some((slot) => slot.startsWith(slotPeriodFilter))
        ) {
          return false;
        }
        if (keyword.trim()) {
          const q = keyword.trim().toLowerCase();
          return (
            t.fullName.toLowerCase().includes(q) ||
            t.university.toLowerCase().includes(q) ||
            t.major.toLowerCase().includes(q) ||
            t.credentials.toLowerCase().includes(q) ||
            t.subjects.some((s) => s.toLowerCase().includes(q)) ||
            t.districts.some((d) => d.toLowerCase().includes(q))
          );
        }
        return true;
      });

    return [...list].sort((a, b) => {
      if (sortBy === 'distance') return a.commute.km - b.commute.km;
      if (sortBy === 'fee-asc') return a.tutor.expectedFee - b.tutor.expectedFee;
      if (sortBy === 'fee-desc') return b.tutor.expectedFee - a.tutor.expectedFee;
      if (sortBy === 'classes') return b.tutor.completedClasses - a.tutor.completedClasses;
      return b.tutor.reputationScore - a.tutor.reputationScore;
    });
  }, [
    state.tutors,
    subjectFilter,
    gradeFilter,
    districtFilter,
    districtScope,
    minFee,
    maxFee,
    slotPeriodFilter,
    onlyVerified,
    keyword,
    originGeo,
    maxDistanceKm,
    sortBy,
  ]);

  const feeFilterLabel = useMemo(() => {
    if (minFee === null && maxFee === null) return '';
    const preset = FEE_PRESET_OPTIONS.find((p) => p.min === minFee && p.max === maxFee);
    if (preset && preset.id !== 'all') return `Học phí: ${preset.label}`;
    if (minFee !== null && maxFee !== null) {
      return `Học phí: ${formatVnd(minFee)} – ${formatVnd(maxFee)}`;
    }
    if (minFee !== null) return `Học phí từ ${formatVnd(minFee)}`;
    return `Học phí ≤ ${formatVnd(maxFee!)}`;
  }, [minFee, maxFee]);

  const activeChips: { key: string; label: string; onRemove: () => void }[] = [
    ...(subjectFilter !== 'Tất cả'
      ? [{ key: 'sub', label: `Môn: ${subjectFilter}`, onRemove: () => { captureFlip(); setSubjectFilter('Tất cả'); } }]
      : []),
    ...(gradeFilter !== 'Tất cả'
      ? [{ key: 'grade', label: `Cấp: ${gradeFilter}`, onRemove: () => { captureFlip(); setGradeFilter('Tất cả'); } }]
      : []),
    ...(districtFilter !== 'Tất cả'
      ? [
          {
            key: 'dist',
            label:
              districtScope === 'home'
                ? `Cư trú tại ${districtFilter}`
                : districtScope === 'teaching'
                ? `Nhận dạy tại ${districtFilter}`
                : `Khu vực: ${districtFilter}`,
            onRemove: () => {
              captureFlip();
              setDistrictFilter('Tất cả');
              setDistrictScope('all');
            },
          },
        ]
      : []),
    ...(feeFilterLabel
      ? [
          {
            key: 'fee',
            label: feeFilterLabel,
            onRemove: () => {
              captureFlip();
              setMinFee(null);
              setMaxFee(null);
            },
          },
        ]
      : []),
    ...(slotPeriodFilter !== 'Tất cả'
      ? [{ key: 'slot', label: `Buổi ${slotPeriodFilter.toLowerCase()}`, onRemove: () => { captureFlip(); setSlotPeriodFilter('Tất cả'); } }]
      : []),
    ...(onlyVerified
      ? [{ key: 'ocr', label: 'Đã xác minh OCR', onRemove: () => { captureFlip(); setOnlyVerified(false); } }]
      : []),
    ...(maxDistanceKm !== null
      ? [{ key: 'rad', label: `Cách ${originDistrict} ≤ ${maxDistanceKm} km`, onRemove: () => { captureFlip(); setMaxDistanceKm(null); } }]
      : []),
    ...(keyword.trim()
      ? [{ key: 'kw', label: `Từ khóa: ${keyword.trim()}`, onRemove: () => { captureFlip(); setKeyword(''); } }]
      : []),
  ];

  const resetFilters = () => {
    captureFlip();
    setSubjectFilter('Tất cả');
    setGradeFilter('Tất cả');
    setDistrictFilter('Tất cả');
    setDistrictScope('all');
    setMinFee(null);
    setMaxFee(null);
    setSlotPeriodFilter('Tất cả');
    setOnlyVerified(false);
    setMaxDistanceKm(null);
    setKeyword('');
  };

  const displayedTutors = filteredTutors.slice(0, visibleCount);

  return (
    <div ref={pageRef} className="bg-white text-[#0F241D]">
      {/* Architectural Editorial Header */}
      <section className="tt-editorial-grid-bg border-b border-[#D8DFDC] bg-gradient-to-br from-[#E8F2EE] via-[#F6F8F7] to-[#FDF0EA] py-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <h1
            data-gsap="hero-title"
            className="max-w-3xl text-[38px] font-bold leading-tight text-[#0F241D] sm:text-[48px]"
          >
            Danh sách gia sư tại Hà Nội
          </h1>

          <div
            data-gsap="hero-meta"
            className="mt-7 grid max-w-2xl grid-cols-3 gap-4 border-t border-[#D8DFDC] pt-5"
          >
            <div>
              <p
                data-gsap="counter"
                data-count-target={String(state.tutors.length)}
                className="font-mono-tabular text-[26px] font-bold text-[#0F241D]"
              >
                {state.tutors.length}
              </p>
              <p className="text-[13px] text-[#51605A]">Gia sư hiện có</p>
            </div>
            <div className="border-l border-[#D8DFDC] pl-4">
              <p
                data-gsap="counter"
                data-count-target={String(
                  state.tutors.filter((t) => t.ocrStatus === 'Đã xác minh').length
                )}
                className="font-mono-tabular text-[26px] font-bold text-[#235699]"
              >
                {state.tutors.filter((t) => t.ocrStatus === 'Đã xác minh').length}
              </p>
              <p className="text-[13px] text-[#51605A]">Đã xác minh CCCD OCR</p>
            </div>
            <div className="border-l border-[#D8DFDC] pl-4">
              <p
                data-gsap="counter"
                data-count-target="94"
                data-count-suffix="/100"
                className="font-mono-tabular text-[26px] font-bold text-[#C84B28]"
              >
                94/100
              </p>
              <p className="text-[13px] text-[#51605A]">Điểm uy tín trung bình</p>
            </div>
          </div>
        </div>
      </section>

      {/* Enhanced Filter Toolbar */}
      <section className="mx-auto max-w-[1280px] px-4 py-7 sm:px-6 sm:py-8">
        <div className="space-y-4 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-4 sm:p-5">
          {/* Row 1: Subject chips + Search + Sort + Map/Verified */}
          <div className="flex flex-col gap-3.5">
            <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap" role="group" aria-label="Lọc theo môn dạy">
              <span className="shrink-0 text-[13px] font-semibold text-[#51605A]">Môn học:</span>
              {subjects.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => {
                    captureFlip();
                    setSubjectFilter(sub);
                  }}
                  className={`tt-press shrink-0 min-h-[40px] rounded-lg px-3.5 text-[14px] font-semibold ${
                    subjectFilter === sub
                      ? 'bg-[#0F241D] text-white'
                      : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>

            {/* Row 2: Keyword, Grade Level, Area & Scope, Origin, Sort */}
            <div className="grid gap-2.5 border-t border-[#D8DFDC] pt-3.5 sm:grid-cols-2 lg:grid-cols-6">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#51605A]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={keyword}
                  onChange={(e) => {
                    captureFlip();
                    setKeyword(e.target.value);
                  }}
                  placeholder="Tìm tên, trường, môn..."
                  aria-label="Tìm gia sư theo tên, trường hoặc chuyên môn"
                  className="min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white pl-9 pr-3 text-[14px]"
                />
              </div>

              <select
                value={gradeFilter}
                onChange={(e) => {
                  captureFlip();
                  setGradeFilter(e.target.value);
                }}
                aria-label="Lọc theo cấp lớp giảng dạy"
                className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D]"
              >
                {GRADE_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={districtFilter}
                onChange={(e) => {
                  captureFlip();
                  setDistrictFilter(e.target.value);
                }}
                aria-label="Lọc theo khu vực Hà Nội"
                className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D]"
              >
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d === 'Tất cả' ? 'Khu vực: Mọi quận' : `Quận ${d}`}
                  </option>
                ))}
              </select>

              <select
                value={districtScope}
                disabled={districtFilter === 'Tất cả'}
                onChange={(e) => {
                  captureFlip();
                  setDistrictScope(e.target.value as 'all' | 'teaching' | 'home');
                }}
                aria-label="Phạm vi khu vực của gia sư"
                className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D] disabled:bg-[#ECEFED] disabled:text-[#51605A]"
              >
                <option value="all">Dạy hoặc ở tại quận</option>
                <option value="teaching">Nhận dạy tại quận</option>
                <option value="home">Đang cư trú tại quận</option>
              </select>

              <select
                value={originDistrict}
                onChange={(e) => {
                  captureFlip();
                  setOriginDistrict(e.target.value);
                }}
                aria-label="Điểm xuất phát của phụ huynh"
                className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D]"
              >
                {HANOI_GEO_POINTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    Nhà bạn: {p.id}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => {
                  captureFlip();
                  setSortBy(e.target.value as typeof sortBy);
                }}
                aria-label="Sắp xếp danh sách gia sư"
                className="min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D]"
              >
                <option value="distance">Gần nhà bạn nhất</option>
                <option value="reputation">Uy tín cao nhất</option>
                <option value="fee-asc">Học phí thấp đến cao</option>
                <option value="fee-desc">Học phí cao đến thấp</option>
                <option value="classes">Nhiều lớp hoàn thành</option>
              </select>
            </div>
          </div>

          {/* Row 3: Detailed Tuition Fee Presets + Custom Min/Max Bounds */}
          <div className="space-y-3 border-t border-[#D8DFDC] pt-3.5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc nhanh theo mức học phí">
                <span className="text-[13px] font-semibold text-[#51605A]">Mức học phí / buổi:</span>
                {FEE_PRESET_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      captureFlip();
                      setMinFee(opt.min);
                      setMaxFee(opt.max);
                    }}
                    className={`tt-press min-h-[38px] rounded-lg px-3 text-[13px] font-semibold tabular-nums ${
                      activeFeePreset === opt.id
                        ? 'bg-[#C84B28] text-white'
                        : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="tutor-min-fee" className="text-[13px] font-semibold text-[#51605A]">
                  Từ:
                </label>
                <select
                  id="tutor-min-fee"
                  value={minFee ?? ''}
                  onChange={(e) => {
                    captureFlip();
                    const nextMin = e.target.value ? Number(e.target.value) : null;
                    setMinFee(nextMin);
                    if (nextMin !== null && maxFee !== null && nextMin > maxFee) {
                      setMaxFee(nextMin);
                    }
                  }}
                  className="min-h-[40px] rounded-lg border border-[#D8DFDC] bg-white px-2.5 font-mono-tabular text-[13px] font-semibold text-[#0F241D]"
                >
                  <option value="">Không giới hạn</option>
                  {FEE_BOUND_STEPS.map((val) => (
                    <option key={val} value={val}>
                      {formatVnd(val)}
                    </option>
                  ))}
                </select>

                <label htmlFor="tutor-max-fee" className="text-[13px] font-semibold text-[#51605A]">
                  Đến:
                </label>
                <select
                  id="tutor-max-fee"
                  value={maxFee ?? ''}
                  onChange={(e) => {
                    captureFlip();
                    const nextMax = e.target.value ? Number(e.target.value) : null;
                    setMaxFee(nextMax);
                    if (nextMax !== null && minFee !== null && nextMax < minFee) {
                      setMinFee(nextMax);
                    }
                  }}
                  className="min-h-[40px] rounded-lg border border-[#D8DFDC] bg-white px-2.5 font-mono-tabular text-[13px] font-semibold text-[#0F241D]"
                >
                  <option value="">Không giới hạn</option>
                  {FEE_BOUND_STEPS.map((val) => (
                    <option key={val} value={val}>
                      {formatVnd(val)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Row 4: Distance Radius + Map Toggle + Verified Toggle */}
          <div className="flex flex-col gap-3 border-t border-[#D8DFDC] pt-3.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo bán kính gần nhà">
              <span className="text-[13px] font-semibold text-[#51605A]">
                Khoảng cách từ {originDistrict}:
              </span>
              {[
                { label: 'Mọi khoảng cách', value: null },
                { label: '≤ 3 km', value: 3 },
                { label: '≤ 5 km', value: 5 },
                { label: '≤ 8 km', value: 8 },
                { label: '≤ 12 km', value: 12 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    captureFlip();
                    setMaxDistanceKm(opt.value);
                  }}
                  className={`tt-press min-h-[38px] rounded-lg px-3 text-[13px] font-semibold ${
                    maxDistanceKm === opt.value
                      ? 'bg-[#1B5E4A] text-white'
                      : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                aria-expanded={showDistanceMap}
                onClick={() => {
                  setShowDistanceMap((prev) => {
                    const next = !prev;
                    if (next) setTimeout(() => animatePanelSwap(mapWrapRef.current), 15);
                    return next;
                  });
                }}
                className={`tt-press inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 text-[14px] font-semibold sm:flex-none ${
                  showDistanceMap
                    ? 'border-[#1B5E4A] bg-[#E8F2EE] text-[#1B5E4A]'
                    : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                }`}
              >
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Bản đồ khoảng cách</span>
              </button>

              <button
                type="button"
                aria-expanded={showTuitionStats}
                onClick={() => setShowTuitionStats((prev) => !prev)}
                className={`tt-press inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 text-[14px] font-semibold sm:flex-none ${
                  showTuitionStats
                    ? 'border-[#C84B28] bg-[#FDF0EA] text-[#C84B28]'
                    : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                }`}
              >
                <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Thống kê học phí</span>
              </button>

              <label className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#D8DFDC] bg-white px-3.5 text-[14px] font-semibold text-[#0F241D] sm:flex-none">
                <input
                  type="checkbox"
                  checked={onlyVerified}
                  onChange={(e) => {
                    captureFlip();
                    setOnlyVerified(e.target.checked);
                  }}
                  className="h-4 w-4 accent-[#235699]"
                />
                <span>Đã xác minh OCR</span>
              </label>
            </div>
          </div>

          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#D8DFDC] pt-3">
              <span className="text-[13px] font-semibold text-[#51605A]">Đang lọc:</span>
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="tt-press inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#F0C4B4] bg-[#FDF0EA] px-2.5 text-[13px] font-semibold text-[#9A3412] hover:bg-[#FDE4D8]"
                >
                  <span>{chip.label}</span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={resetFilters}
                className="text-[13px] font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
              >
                Xóa tất cả
              </button>
            </div>
          )}
        </div>

        {showDistanceMap && (
          <div ref={mapWrapRef} className="mt-4">
            <HanoiDistanceMap
              originDistrict={originDistrict}
              onOriginChange={(d) => {
                captureFlip();
                setOriginDistrict(d);
              }}
              selectedDistrict={districtFilter}
              maxDistanceKm={maxDistanceKm}
              onMaxDistanceChange={(km) => {
                captureFlip();
                setMaxDistanceKm(km);
              }}
              mode="tutors"
              onApplyDistrictFilter={(d) => {
                captureFlip();
                setDistrictFilter(d);
              }}
            />
          </div>
        )}

        {showTuitionStats && (
          <div className="mt-4">
            <TuitionAnalyticsCharts
              defaultScope="tutors"
              compact
              onSelectSubject={(subj) => {
                captureFlip();
                setSubjectFilter(subj);
              }}
              onSelectDistrict={(dist) => {
                captureFlip();
                setDistrictFilter(dist);
              }}
            />
          </div>
        )}

        {/* Session Availability Period Filter */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo buổi dạy rảnh">
            <span className="text-[13px] font-semibold text-[#51605A]">Khung buổi rảnh:</span>
            {(['Tất cả', 'Sáng', 'Chiều', 'Tối'] as const).map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => {
                  captureFlip();
                  setSlotPeriodFilter(period);
                }}
                className={`tt-press min-h-[34px] rounded-lg px-3 text-[13px] font-semibold ${
                  slotPeriodFilter === period
                    ? 'bg-[#1B5E4A] text-white'
                    : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                }`}
              >
                {period === 'Tất cả' ? 'Mọi buổi' : `Buổi ${period.toLowerCase()}`}
              </button>
            ))}
          </div>
          <span className="font-mono-tabular text-[13px] font-medium text-[#51605A]">
            Hiển thị {displayedTutors.length} / {filteredTutors.length} gia sư phù hợp
          </span>
        </div>

        {/* Tutors Grid */}
        <div ref={gridRef} className="mt-8">
          <StateGuard
            isLoading={isDirectoryLoading}
            loadingVariant="tutors"
            skeletonCount={6}
            isEmpty={filteredTutors.length === 0}
            emptyTitle="Chưa có gia sư khớp tiêu chí lọc hiện tại."
            emptyActionLabel="Xem toàn bộ gia sư"
            onEmptyAction={resetFilters}
          >
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {displayedTutors.map(({ tutor, homeDist, commute }) => (
                <article
                  key={tutor.id}
                  data-gsap="tutor-card"
                  className="tt-surface-card group flex flex-col justify-between overflow-hidden"
                >
                  <div className="p-6">
                    <div className="flex items-start gap-4">
                      <ResilientImage
                        src={tutor.avatarUrl || IMAGE_ASSETS.tutorAvatar}
                        alt={tutor.fullName}
                        width={96}
                        height={96}
                        lazy
                        className="h-20 w-20 shrink-0 rounded-xl border border-[#D8DFDC] object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="min-w-0 flex-1">
                        <a
                          href={`/gia-su/${tutor.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/gia-su/${tutor.id}`);
                          }}
                          className="font-display block truncate text-[21px] font-bold text-[#0F241D] hover:text-[#1B5E4A]"
                        >
                          {tutor.fullName}
                        </a>
                        <p className="mt-0.5 text-[14px] font-medium text-[#51605A]">
                          {tutor.university}, {tutor.studyYear}
                        </p>
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                          {tutor.ocrStatus === 'Đã xác minh' ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#235699]">
                              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>Đã xác minh OCR</span>
                            </span>
                          ) : (
                            <span className="font-semibold text-[#9A3412]">{tutor.ocrStatus}</span>
                          )}
                          <span className="font-mono-tabular font-semibold text-[#C84B28]">
                            {tutor.reputationScore}/100 uy tín
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-3.5 py-2.5 text-[14px]">
                      <span className="text-[#51605A]">
                        Từ <strong className="text-[#0F241D]">{homeDist}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular font-semibold text-[#1B5E4A]">
                        <MapPin className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
                        <span>{commute.km} km · ~{commute.minutes} phút</span>
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[12px] font-bold ${
                          commute.band === 'Rất gần'
                            ? 'bg-[#E8F2EE] text-[#1B5E4A]'
                            : commute.band === 'Thuận tiện'
                            ? 'bg-[#EBF2FB] text-[#235699]'
                            : 'bg-[#FDF0EA] text-[#9A3412]'
                        }`}
                      >
                        {commute.band}
                      </span>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[#D8DFDC] pt-4 text-[14px]">
                      <div>
                        <dt className="text-[#51605A]">Môn &amp; cấp lớp</dt>
                        <dd className="mt-1 font-semibold text-[#0F241D]">
                          {tutor.subjects.join(', ')}
                        </dd>
                        <dd className="mt-0.5 text-[12px] text-[#51605A]">
                          {tutor.grades.join(', ')}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#51605A]">Khu vực nhận dạy</dt>
                        <dd className="mt-1 font-semibold text-[#0F241D]">
                          {tutor.districts.join(', ')}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D8DFDC] bg-[#F6F8F7] px-5 py-4 sm:px-6">
                    <div>
                      <span className="text-[13px] text-[#51605A]">Học phí đề xuất</span>
                      <p className="font-mono-tabular text-[16px] font-bold text-[#0F241D]">
                        {formatVnd(tutor.expectedFee)}/buổi
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQuickViewTutor(tutor)}
                        className="tt-press inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D8DFDC] bg-white px-3.5 text-[14px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
                      >
                        <Calendar className="h-4 w-4 text-[#1B5E4A]" aria-hidden="true" />
                        <span>Lịch rảnh</span>
                      </button>
                      <a
                        href={`/gia-su/${tutor.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/gia-su/${tutor.id}`);
                        }}
                        className="tt-press inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#0F241D] px-4 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                      >
                        <span>Xem hồ sơ</span>
                        <ArrowRight className="h-4 w-4 text-[#E0633C]" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {visibleCount < filteredTutors.length && (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + 6)}
                  className="tt-press inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D8DFDC] bg-white px-7 text-[14px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
                >
                  <span>Xem thêm gia sư (còn {filteredTutors.length - visibleCount} hồ sơ)</span>
                  <ArrowRight className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
                </button>
              </div>
            )}
          </StateGuard>
        </div>
      </section>

      <TutorQuickViewModal tutor={quickViewTutor} onClose={() => setQuickViewTutor(null)} />
    </div>
  );
};

/* ============================================================================
 * ED-05 · QUY TRÌNH & CHUẨN XÁC MINH (/quy-trinh)
 * ========================================================================== */
const PROCESS_STEPS = [
  {
    code: '01',
    title: 'Phụ huynh gửi nhu cầu học tập 3 bước',
    detail:
      'Hệ thống tự động kiểm tra và nhắc gỡ bỏ số điện thoại, tài khoản mạng xã hội khỏi phần mô tả công khai trước khi đưa vào hàng chờ duyệt trong 24 giờ.',
    rule: 'Chống lộ thông tin liên hệ sớm',
    img: IMAGE_ASSETS.parentStudent,
  },
  {
    code: '02',
    title: 'Gia sư hoàn thiện hồ sơ & đối chiếu CCCD OCR',
    detail:
      'Ảnh căn cước 2 mặt được trích xuất tự động và đối chiếu với họ tên, năm sinh, số CCCD khai báo. Trường hợp sai lệch tự động chuyển sang kiểm duyệt thủ công.',
    rule: '100% gia sư ứng tuyển phải đạt chuẩn OCR',
    img: IMAGE_ASSETS.ocrGuide,
  },
  {
    code: '03',
    title: 'Xếp hạng phù hợp & Chọn tối đa 3 ứng viên ưu tiên',
    detail:
      'Thay vì tự lọc hàng chục tin nhắn rời rạc, phụ huynh xem bảng điểm phù hợp (trên thang 100) kèm lý do từng tiêu chí và chốt thứ tự ưu tiên 1, 2, 3.',
    rule: 'Khóa chốt duy nhất 1 gia sư cho mỗi lớp',
    img: IMAGE_ASSETS.tutorAvatar,
  },
  {
    code: '04',
    title: 'Thanh toán phí nhận lớp & Bảo vệ dạy thử 14 ngày',
    detail:
      'Số điện thoại phụ huynh chỉ mở khi gia sư hoàn tất phí nhận lớp đúng hạn. Hai bên ghi nhận nhật ký dạy thử và tự xác nhận độc lập sau 14 ngày.',
    rule: 'Hoàn phí minh bạch khi không đạt thỏa thuận',
    img: IMAGE_ASSETS.emptyNotebook,
  },
];

const FAQ_ITEMS = [
  {
    q: 'Tại sao TikTeach ẩn số điện thoại phụ huynh trên bài đăng công khai?',
    a: 'Việc ẩn số điện thoại giúp phụ huynh không bị làm phiền bởi cuộc gọi ngoài hệ thống và bảo đảm chỉ gia sư đã được phụ huynh chọn ưu tiên mới tiếp cận thông tin liên hệ sau khi hoàn tất phí nhận lớp.',
  },
  {
    q: 'Nếu buổi dạy thử không phù hợp thì gia sư có được hoàn phí không?',
    a: 'Có. Trong vòng 14 ngày kể từ lúc mở thông tin lớp, cả hai phía xác nhận độc lập kết quả dạy thử kèm lý do cụ thể và minh chứng nhật ký buổi học để đội ngũ kiểm duyệt xử lý hoàn phí minh bạch.',
  },
  {
    q: 'Sinh viên năm nhất hoặc gia sư chưa có ảnh CCCD rõ nét xử lý thế nào?',
    a: 'Nếu ảnh chụp bị lóa hoặc hệ thống OCR trích xuất chưa khớp hoàn toàn, hồ sơ sẽ tự động chuyển sang hàng chờ kiểm duyệt thủ công để chuyên viên đối chiếu lại trong vòng 24 giờ.',
  },
];

export const EditorialProcessPage: React.FC = () => {
  const { navigate } = useTikTeach();
  const pageRef = useRef<HTMLDivElement>(null);
  const faqAnswerRef = useRef<HTMLDivElement>(null);
  const previewCardRef = useRef<HTMLDivElement>(null);
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [activeProcessIdx, setActiveProcessIdx] = useState<number>(0);

  useHeroChoreography(pageRef, []);
  useScrollChoreography(pageRef, []);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>('[data-gsap="process-step"]', root).forEach((stepEl, idx) => {
          ScrollTrigger.create({
            trigger: stepEl,
            start: 'top 52%',
            end: 'bottom 48%',
            onEnter: () => setActiveProcessIdx(idx),
            onEnterBack: () => setActiveProcessIdx(idx),
          });
        });
      }, root);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);

  const activeProcessStep = PROCESS_STEPS[activeProcessIdx] || PROCESS_STEPS[0];

  return (
    <div ref={pageRef} className="bg-white text-[#0F241D]">
      {/* Hero */}
      <section className="tt-editorial-grid-bg border-b border-[#D8DFDC] bg-gradient-to-br from-[#E8F2EE] via-[#F6F8F7] to-[#FDF0EA] py-14">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h1
                data-gsap="hero-title"
                className="text-[38px] font-bold leading-tight text-[#0F241D] sm:text-[52px]"
              >
                Hệ thống minh bạch và rõ ràng cho cả phụ huynh và gia sư
              </h1>
              <div data-gsap="hero-cta" className="mt-7 flex flex-wrap gap-4">
                <a
                  href="/phu-huynh/dang-bai"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/phu-huynh/dang-bai');
                  }}
                  data-gsap="magnetic"
                  className="tt-press inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
                >
                  <span>Bắt đầu đăng nhu cầu</span>
                  <ArrowRight className="h-4 w-4 text-[#E0633C]" aria-hidden="true" />
                </a>
                <a
                  href="/gia-su/xac-minh"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/gia-su/xac-minh');
                  }}
                  className="tt-press inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-[#D8DFDC] bg-white px-6 text-[15px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
                >
                  <span>Thử luồng xác minh OCR</span>
                </a>
              </div>
            </div>

            <div data-gsap="hero-media" className="lg:col-span-5">
              <div className="tt-surface-elevated overflow-hidden">
                <ResilientImage
                  src={IMAGE_ASSETS.ocrGuide}
                  alt="Quy chuẩn đặt căn cước công dân xác minh OCR trên TikTeach"
                  width={640}
                  height={420}
                  className="h-64 w-full object-cover sm:h-72"
                />
                <div className="border-t border-[#D8DFDC] bg-[#F6F8F7] p-5">
                  <p className="flex items-center gap-2 text-[14px] font-bold text-[#235699]">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>Bảo vệ dữ liệu cá nhân theo từng giai đoạn</span>
                  </p>
                  <p className="mt-1.5 text-[14px] text-[#51605A]">
                    Ảnh CCCD gốc được che mã hóa số giữa trên hồ sơ công khai và chỉ mở cho quản trị viên khi đối chiếu xác minh.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ScrollTrigger Pinned Split-Scroll Timeline */}
      <section className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
        <div data-gsap="reveal-up" className="max-w-2xl">
          <h2 className="tt-section-heading text-[#0F241D]">
            Quy trình kết nối và bảo vệ quyền lợi hai bên
          </h2>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: Vertical Scrubbed Progress Track + Steps */}
          <div className="relative lg:col-span-6">
            <div
              aria-hidden="true"
              className="absolute bottom-4 left-5 top-4 hidden w-[2px] bg-[#D8DFDC] md:block"
            >
              <div data-gsap="line-draw-y" className="h-full w-full bg-[#C84B28]" />
            </div>

            <div className="space-y-6">
              {PROCESS_STEPS.map((step, idx) => {
                const isActive = idx === activeProcessIdx;
                return (
                  <button
                    key={step.code}
                    type="button"
                    data-gsap="process-step"
                    onClick={() => {
                      setActiveProcessIdx(idx);
                      animatePanelSwap(previewCardRef.current);
                    }}
                    className={`w-full rounded-xl border p-5 text-left transition-all md:ml-12 md:w-[calc(100%-3rem)] ${
                      isActive
                        ? 'border-[#0F241D] bg-[#F6F8F7] shadow-[0_12px_28px_rgba(15,36,29,0.08)]'
                        : 'border-[#D8DFDC] bg-white hover:border-[#AEB9B4]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`tt-step-num text-[28px] leading-none ${
                          isActive ? 'text-[#C84B28]' : 'text-[#51605A]'
                        }`}
                      >
                        {step.code}
                      </span>
                      <span className="font-mono-tabular text-[12px] font-semibold text-[#235699]">
                        {step.rule}
                      </span>
                    </div>
                    <h3 className="font-display mt-2.5 text-[21px] font-bold text-[#0F241D]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#51605A]">{step.detail}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Pinned Visual Storytelling Stage */}
          <aside
            data-gsap="sticky-aside"
            className="tt-surface-elevated overflow-hidden lg:sticky lg:top-24 lg:col-span-6"
          >
            <div ref={previewCardRef}>
              <div className="overflow-hidden border-b border-[#D8DFDC] bg-[#ECEFED]">
                <ResilientImage
                  src={activeProcessStep.img}
                  alt={activeProcessStep.title}
                  width={680}
                  height={420}
                  className="h-64 w-full object-cover sm:h-72"
                />
              </div>
              <div className="p-6">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-mono-tabular font-bold text-[#C84B28]">
                    Bước {activeProcessStep.code} / 04
                  </span>
                  <span className="font-semibold text-[#1B5E4A]">{activeProcessStep.rule}</span>
                </div>
                <h3 className="font-display mt-2 text-[24px] font-bold text-[#0F241D]">
                  {activeProcessStep.title}
                </h3>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#51605A]">
                  {activeProcessStep.detail}
                </p>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-[#D8DFDC] pt-4">
                  {PROCESS_STEPS.map((s, idx) => (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => {
                        setActiveProcessIdx(idx);
                        animatePanelSwap(previewCardRef.current);
                      }}
                      className={`font-mono-tabular min-h-[34px] rounded-md px-3 text-[12px] font-bold ${
                        idx === activeProcessIdx
                          ? 'bg-[#0F241D] text-white'
                          : 'border border-[#D8DFDC] bg-[#F6F8F7] text-[#51605A] hover:text-[#0F241D]'
                      }`}
                    >
                      {s.code}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Interactive OCR Framing & Lighting Inspector */}
      <section className="border-t border-[#D8DFDC] bg-white py-14">
        <div className="mx-auto max-w-[1040px] px-4 sm:px-6" data-gsap="reveal-up">
          <div className="mb-6">
            <h2 className="font-display text-[30px] font-bold text-[#0F241D]">
              Kiểm tra khung hình &amp; ánh sáng ảnh CCCD
            </h2>
          </div>
          <OcrFrameInspectorWidget />
        </div>
      </section>

      {/* Interactive FAQ Accordions */}
      <section className="border-t border-[#D8DFDC] bg-[#F6F8F7] py-16">
        <div className="mx-auto max-w-[900px] px-4 sm:px-6">
          <div data-gsap="reveal-up">
            <h2 className="font-display text-[30px] font-bold text-[#0F241D]">
              Câu hỏi thường gặp
            </h2>
          </div>

          <div className="mt-8 divide-y divide-[#D8DFDC] rounded-xl border border-[#D8DFDC] bg-white px-6">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => {
                      setOpenFaq(idx);
                      animatePanelSwap(faqAnswerRef.current);
                    }}
                    className="flex min-h-[56px] w-full items-center justify-between gap-4 py-4 text-left text-[16px] font-bold text-[#0F241D]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#51605A] transition-transform ${
                        isOpen ? 'rotate-180 text-[#C84B28]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div ref={faqAnswerRef} className="pb-5 text-[15px] leading-relaxed text-[#51605A]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * ED-06 · TẠP CHÍ & CẨM NANG GIÁO DỤC (/tap-chi)
 * ========================================================================== */
const JOURNAL_ARTICLES = [
  {
    id: 'art-1',
    category: 'Phụ huynh',
    readTime: '4 phút đọc',
    date: '02/2026',
    title: 'Làm sao chọn gia sư Toán THPT phù hợp lực học của con tại Hà Nội?',
    excerpt:
      'Thay vì chỉ nhìn vào điểm thi đại học cũ của gia sư, phụ huynh nên đối chiếu phương pháp truyền đạt trong buổi dạy thử và giáo án tuần đầu.',
    body: 'Trong quá trình theo dõi hàng trăm lớp học tại Cầu Giấy và Đống Đa, đội ngũ chuyên môn nhận thấy yếu tố quyết định độ bền của lớp học nằm ở khả năng lắng nghe và chia nhỏ mục tiêu tuần đầu. Phụ huynh nên ưu tiên xem xét nhật ký 2 buổi dạy thử đầu tiên và thảo luận rõ kỳ vọng trước khi chốt học chính thức.',
    img: IMAGE_ASSETS.parentStudent,
  },
  {
    id: 'art-2',
    category: 'Xác minh OCR',
    readTime: '3 phút đọc',
    date: '02/2026',
    title: 'Chuẩn bị ảnh CCCD rõ nét để hệ thống OCR duyệt hồ sơ trong 1 lần',
    excerpt:
      'Đặt thẻ trên mặt bàn tối màu dưới ánh sáng tự nhiên giúp tỷ lệ nhận diện họ tên và mã số đạt trên 98%.',
    body: 'Ánh đèn tuýp chiếu thẳng thường gây lóa góc nhựa trên thẻ căn cước gắn chip. Gia sư chỉ cần đặt thẻ trên mặt bàn gỗ sẫm màu, chụp thẳng góc cách 20cm để toàn bộ 4 góc thẻ nằm gọn trong khung hình là hệ thống tự động đối chiếu khớp ngay với hồ sơ.',
    img: IMAGE_ASSETS.ocrGuide,
  },
  {
    id: 'art-3',
    category: 'Gia sư',
    readTime: '5 phút đọc',
    date: '01/2026',
    title: 'Ghi nhật ký dạy thử 14 ngày: Quyền lợi bảo vệ phí nhận lớp cho gia sư',
    excerpt:
      'Một bản ghi ngắn 3 dòng sau mỗi buổi dạy thử chính là căn cứ quan trọng nhất nếu cần đối chứng hoặc hoàn phí.',
    body: 'Nhiều gia sư thường bỏ qua bước cập nhật nhận xét sau buổi đầu tiên. Trên TikTeach, việc lưu nhanh nội dung giảng dạy và nhận xét học sinh ngay sau buổi học giúp cả phụ huynh và ban kiểm duyệt theo dõi tiến độ khách quan, bảo đảm công bằng tuyệt đối khi phát sinh điều chỉnh lịch.',
    img: IMAGE_ASSETS.emptyNotebook,
  },
  {
    id: 'art-4',
    category: 'Thị trường',
    readTime: '4 phút đọc',
    date: '01/2026',
    title: 'Bảng tham khảo học phí gia sư 1 kèm 1 theo khu vực Hà Nội năm 2026',
    excerpt:
      'Tổng hợp mức học phí phổ biến theo cấp học và hình thức dạy trực tiếp hoặc trực tuyến để phụ huynh dễ cân đối ngân sách.',
    body: 'Học phí lớp Tiểu học dao động từ 180.000 đến 230.000 đ/buổi; THCS từ 210.000 đến 260.000 đ/buổi; THPT và luyện thi chuyên từ 250.000 đến 340.000 đ/buổi. Với hình thức học trực tuyến có giáo án số hóa, mức phí thường tiết kiệm hơn khoảng 10 đến 15% chi phí đi lại.',
    img: IMAGE_ASSETS.onlineTutor,
  },
];

export const EditorialJournalPage: React.FC = () => {
  const { navigate, viewSimMode } = useTikTeach();
  const pageRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const readerRef = useRef<HTMLElement>(null);
  const [cat, setCat] = useState('Tất cả');
  const [activeArticleId, setActiveArticleId] = useState(JOURNAL_ARTICLES[0].id);
  const isJournalLoading = usePerceivedLoading([], 200) || viewSimMode === 'loading';

  useHeroChoreography(pageRef, [isJournalLoading]);
  useScrollChoreography(pageRef, [isJournalLoading]);
  useFilterStagger(gridRef, '[data-gsap="journal-card"]', [cat, isJournalLoading]);

  const categories = ['Tất cả', 'Phụ huynh', 'Gia sư', 'Xác minh OCR', 'Thị trường'];
  const visibleArticles = useMemo(
    () => (cat === 'Tất cả' ? JOURNAL_ARTICLES : JOURNAL_ARTICLES.filter((a) => a.category === cat)),
    [cat]
  );
  const activeArticle =
    JOURNAL_ARTICLES.find((a) => a.id === activeArticleId) || JOURNAL_ARTICLES[0];

  return (
    <div ref={pageRef} className="bg-white text-[#0F241D]">
      <section className="tt-editorial-grid-bg border-b border-[#D8DFDC] bg-gradient-to-br from-[#E8F2EE] via-[#F6F8F7] to-[#FDF0EA] py-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <h1
            data-gsap="hero-title"
            className="text-[38px] font-bold leading-tight text-[#0F241D] sm:text-[48px]"
          >
            Kinh nghiệm học tập và gia sư 1 kèm 1
          </h1>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Chuyên mục bài viết">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`tt-press min-h-[38px] rounded-lg px-4 text-[14px] font-semibold ${
                cat === c
                  ? 'bg-[#0F241D] text-white'
                  : 'border border-[#D8DFDC] bg-[#F6F8F7] text-[#0F241D] hover:bg-[#ECEFED]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {isJournalLoading ? (
          <div role="status" aria-busy="true" aria-label="Đang tải bài viết tạp chí" className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-start">
            <span className="sr-only">Đang tải bài viết tạp chí...</span>
            <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)]">
                  <div className="tt-editorial-skeleton h-44 w-full" />
                  <div className="p-5 space-y-3">
                    <div className="flex justify-between">
                      <div className="tt-editorial-skeleton h-3.5 w-20 rounded" />
                      <div className="tt-editorial-skeleton h-3.5 w-24 rounded" />
                    </div>
                    <div className="tt-editorial-skeleton h-5 w-full rounded" />
                    <div className="tt-editorial-skeleton h-5 w-4/5 rounded" />
                    <div className="tt-editorial-skeleton h-4 w-32 rounded" />
                  </div>
                </div>
              ))}
            </div>
            <div className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)] lg:col-span-5">
              <div className="tt-editorial-skeleton h-56 w-full" />
              <div className="p-6 space-y-3">
                <div className="tt-editorial-skeleton h-4 w-28 rounded" />
                <div className="tt-editorial-skeleton h-7 w-full rounded" />
                <div className="tt-editorial-skeleton h-4 w-full rounded" />
                <div className="tt-editorial-skeleton h-4 w-5/6 rounded" />
                <div className="tt-editorial-skeleton h-4 w-4/5 rounded" />
                <div className="tt-editorial-skeleton mt-4 h-11 w-48 rounded-lg" />
              </div>
            </div>
          </div>
        ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Article Grid */}
          <div ref={gridRef} className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
            {visibleArticles.map((art) => {
              const selected = art.id === activeArticle.id;
              return (
                <article
                  key={art.id}
                  data-gsap="journal-card"
                  className={`tt-surface-card group flex flex-col overflow-hidden ${
                    selected ? 'ring-2 ring-[#0F241D]' : ''
                  }`}
                >
                  <div className="overflow-hidden border-b border-[#D8DFDC] bg-[#ECEFED]">
                    <ResilientImage
                      src={art.img}
                      alt={art.title}
                      width={480}
                      height={320}
                      lazy
                      className="h-44 w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#51605A]">
                        <span className="font-semibold text-[#C84B28]">{art.category}</span>
                        <span className="font-mono-tabular">
                          {art.readTime}, {art.date}
                        </span>
                      </div>
                      <h2 className="font-display mt-2 text-[19px] font-bold leading-snug text-[#0F241D]">
                        {art.title}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveArticleId(art.id);
                        animatePanelSwap(readerRef.current);
                      }}
                      className="mt-4 inline-flex items-center gap-1.5 text-left text-[13px] font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{selected ? 'Đang đọc bên cạnh' : 'Đọc bài viết đầy đủ'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Sticky Inline Article Reader */}
          <article
            ref={readerRef}
            data-gsap="sticky-aside"
            className="tt-surface-elevated overflow-hidden lg:sticky lg:top-24 lg:col-span-5"
          >
            <ResilientImage
              src={activeArticle.img}
              alt={activeArticle.title}
              width={640}
              height={360}
              className="h-56 w-full object-cover"
            />
            <div className="p-6">
              <div className="flex items-center justify-between gap-2 text-[13px] text-[#51605A]">
                <span className="font-semibold text-[#C84B28]">{activeArticle.category}</span>
                <span>{activeArticle.readTime}</span>
              </div>
              <h2 className="font-display mt-2 text-[24px] font-bold leading-snug text-[#0F241D]">
                {activeArticle.title}
              </h2>
              <p className="mt-3 text-[15px] font-medium leading-relaxed text-[#0F241D]">
                {activeArticle.excerpt}
              </p>
              <p className="mt-3 text-[15px] leading-relaxed text-[#51605A]">{activeArticle.body}</p>
              <div className="mt-6 flex flex-wrap gap-3 border-t border-[#D8DFDC] pt-4">
                <a
                  href="/lop-hoc"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/lop-hoc');
                  }}
                  className="tt-press inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F241D] px-4 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                >
                  <span>Xem lớp học liên quan</span>
                  <ArrowRight className="h-4 w-4 text-[#E0633C]" aria-hidden="true" />
                </a>
              </div>
            </div>
          </article>
        </div>
        )}
      </section>
    </div>
  );
};

/* ============================================================================
 * ED-07 · VĂN PHÒNG & LIÊN HỆ HÀ NỘI (/van-phong)
 * ========================================================================== */
export const EditorialContactPage: React.FC = () => {
  const pageRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleType, setRoleType] = useState<'Phụ huynh' | 'Gia sư'>('Phụ huynh');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [submittedNote, setSubmittedNote] = useState('');

  useHeroChoreography(pageRef, []);
  useScrollChoreography(pageRef, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setFormError('Vui lòng nhập họ và tên tối thiểu 2 ký tự.');
      return;
    }
    if (!/^0\d{9,10}$/.test(phone.trim())) {
      setFormError('Vui lòng nhập số điện thoại Việt Nam hợp lệ (10 đến 11 chữ số).');
      return;
    }
    if (message.trim().length < 10) {
      setFormError('Vui lòng mô tả ngắn gọn nội dung cần hỗ trợ (tối thiểu 10 ký tự).');
      return;
    }
    setFormError('');
    setSubmittedNote(
      `Đã tiếp nhận yêu cầu từ ${roleType} ${name.trim()}. Kiểm duyệt viên tại Cầu Giấy sẽ liên hệ lại số ${phone.trim()} trong giờ làm việc.`
    );
    setName('');
    setPhone('');
    setMessage('');
    setTimeout(() => animatePanelSwap(confirmRef.current), 20);
  };

  return (
    <div ref={pageRef} className="bg-white text-[#0F241D]">
      <section className="tt-editorial-grid-bg border-b border-[#D8DFDC] bg-gradient-to-br from-[#E8F2EE] via-[#F6F8F7] to-[#FDF0EA] py-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <h1
            data-gsap="hero-title"
            className="text-[38px] font-bold leading-tight text-[#0F241D] sm:text-[48px]"
          >
            Liên hệ và hỗ trợ trực tiếp tại Hà Nội
          </h1>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Left: Office Info + Parallax Photo */}
          <div className="space-y-6 lg:col-span-6">
            <div
              data-gsap="hero-media"
              className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-[#ECEFED]"
            >
              <div data-gsap="parallax-img">
                <ResilientImage
                  src={IMAGE_ASSETS.operationsTeam}
                  alt="Văn phòng Kiểm duyệt TikTeach tại 118 Xuân Thủy, Cầu Giấy"
                  width={800}
                  height={480}
                  className="h-64 w-full object-cover sm:h-80"
                />
              </div>
            </div>

            <div data-gsap="reveal-up" className="tt-surface-secondary p-6">
              <h2 className="font-display text-[22px] font-bold text-[#0F241D]">
                Thông tin Văn phòng Hà Nội
              </h2>
              <div className="mt-4 space-y-3 text-[15px]">
                <p className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C84B28]" aria-hidden="true" />
                  <span>Tầng 5, 118 Xuân Thủy, Quận Cầu Giấy, Hà Nội</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                  <span className="font-mono-tabular font-semibold">024 7300 2026</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                  <span>hotro@tikteach.vn</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-[#C84B28]" aria-hidden="true" />
                  <span>Thứ 2 đến Thứ 6 (08:00 đến 20:00), Thứ 7 &amp; CN (08:30 đến 17:30)</span>
                </p>
              </div>
            </div>

            <div data-gsap="reveal-up">
              <HanoiDistrictMapCard />
            </div>
          </div>

          {/* Right: Direct Inquiry Form */}
          <div data-gsap="reveal-up" className="lg:col-span-6">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="tt-surface-elevated space-y-5 p-6 sm:p-8"
            >
              <div>
                <h2 className="font-display text-[26px] font-bold text-[#0F241D]">
                  Cần hỗ trợ nhanh về lớp học hoặc hồ sơ?
                </h2>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-3.5 text-[14px] font-medium text-[#C22E2E]"
                >
                  {formError}
                </div>
              )}

              {submittedNote && (
                <div
                  ref={confirmRef}
                  role="status"
                  className="flex items-start gap-2.5 rounded-lg border border-[#235699]/40 bg-[#EBF2FB] p-4 text-[14px] font-semibold text-[#235699]"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{submittedNote}</span>
                </div>
              )}

              <div>
                <span className="block text-[14px] font-semibold text-[#0F241D]">Bạn là</span>
                <div className="mt-2 grid grid-cols-2 gap-2.5">
                  {(['Phụ huynh', 'Gia sư'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRoleType(r)}
                      className={`tt-press min-h-[42px] rounded-lg border text-[14px] font-semibold ${
                        roleType === r
                          ? 'border-[#0F241D] bg-[#0F241D] text-white'
                          : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="block text-[14px] font-semibold text-[#0F241D]">
                    Họ và tên
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nguyễn Minh Anh"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3.5 text-[15px]"
                  />
                </div>
                <div>
                  <label htmlFor="contact-phone" className="block text-[14px] font-semibold text-[#0F241D]">
                    Số điện thoại liên hệ
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0912345678"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3.5 text-[15px]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-msg" className="block text-[14px] font-semibold text-[#0F241D]">
                  Nội dung cần hỗ trợ
                </label>
                <textarea
                  id="contact-msg"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ví dụ: Nhờ tư vấn ghép gia sư Toán 11 khu vực Cầu Giấy hoặc kiểm tra lại ảnh OCR..."
                  className="mt-1.5 w-full rounded-lg border border-[#D8DFDC] bg-white px-3.5 py-2.5 text-[15px]"
                />
              </div>

              <button
                type="submit"
                data-gsap="magnetic"
                className="tt-press inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
              >
                <Send className="h-4 w-4 text-[#E0633C]" aria-hidden="true" />
                <span>Gửi yêu cầu cho Văn phòng Hà Nội</span>
              </button>

              <p className="tt-caption flex items-center gap-2 text-[13px] text-[#51605A]">
                <FileCheck2 className="h-4 w-4 text-[#235699]" aria-hidden="true" />
                <span>Thông tin của bạn chỉ dùng để liên hệ hỗ trợ trực tiếp.</span>
              </p>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * ED-08 · HỒ SƠ GIA SƯ CÔNG KHAI BẢN BIÊN TẬP (/gia-su/:id)
 * ========================================================================== */
export const EditorialTutorProfilePage: React.FC<{ tutorId: string }> = ({ tutorId }) => {
  const { state, navigate, viewSimMode } = useTikTeach();
  const pageRef = useRef<HTMLDivElement>(null);
  const isProfileLoading = usePerceivedLoading([tutorId], 220) || viewSimMode === 'loading';

  useHeroChoreography(pageRef, [tutorId, isProfileLoading]);
  useScrollChoreography(pageRef, [tutorId, isProfileLoading]);

  const tutor = state.tutors.find((t) => t.id === tutorId) || state.tutors[0];
  const tutorReviews = state.reviews.filter((r) => r.targetTutorId === tutor.id);
  const isRestricted = tutor.restriction === 'Tạm hạn chế' || tutor.restriction === 'Chặn';
  const matchingClasses = useMemo(
    () =>
      state.classes.filter(
        (c) =>
          c.moderationStatus === 'Đã duyệt' &&
          c.status !== 'Đã hủy' &&
          tutor.subjects.includes(c.subject)
      ),
    [state.classes, tutor.subjects]
  );
  const [selectedMatchClassId, setSelectedMatchClassId] = useState<string>(
    matchingClasses[0]?.id || ''
  );
  const [parentDistrict, setParentDistrict] = useState<string>('Cầu Giấy');

  useEffect(() => {
    setSelectedMatchClassId(matchingClasses[0]?.id || '');
  }, [tutor.id]);

  const selectedMatchClass =
    matchingClasses.find((c) => c.id === selectedMatchClassId) || matchingClasses[0];
  const tutorHomeOrigin = tutor.homeDistrict || tutor.districts[0] || 'Cầu Giấy';
  const parentCommute = useMemo(
    () => calculateHanoiCommute(findHanoiPoint(tutorHomeOrigin), parentDistrict),
    [tutorHomeOrigin, parentDistrict]
  );

  if (isProfileLoading) {
    return <EditorialTutorProfileSkeleton />;
  }

  return (
    <div ref={pageRef} className="mx-auto max-w-[1280px] px-4 py-8 pb-16 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <a
          href="/doi-ngu-gia-su"
          onClick={(e) => {
            e.preventDefault();
            navigate('/doi-ngu-gia-su');
          }}
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1B5E4A] hover:text-[#C84B28]"
        >
          <span>← Quay lại Danh sách gia sư</span>
        </a>
        <span className="font-mono-tabular text-[13px] font-semibold text-[#235699]">
          Mã hồ sơ {tutor.id.toUpperCase()}
        </span>
      </div>

      {isRestricted && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#F0C4B4] bg-[#FDF0EA] p-4 text-[15px] text-[#9A3412]"
        >
          <p className="font-bold">Hồ sơ đang tạm hạn chế hiển thị</p>
          <p className="mt-1">
            Hồ sơ này đang trong quá trình rà soát lại thông tin. Vui lòng ưu tiên các gia sư đã xác minh đầy đủ.
          </p>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        {/* Left Column (60%): Portrait, OCR Verification, Interactive Availability & Reviews */}
        <div className="space-y-6 lg:col-span-7">
          <section data-gsap="hero-media" className="tt-surface-elevated overflow-hidden p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
              <ResilientImage
                src={tutor.avatarUrl || IMAGE_ASSETS.tutorAvatar}
                alt={`Chân dung gia sư ${tutor.fullName}`}
                width={160}
                height={160}
                className="h-36 w-36 shrink-0 rounded-xl border border-[#D8DFDC] object-cover"
              />
              <div className="min-w-0 flex-1">
                <h1
                  data-gsap="hero-title"
                  className="text-[34px] font-bold leading-tight text-[#0F241D]"
                >
                  {tutor.fullName}
                </h1>
                <p className="mt-2 flex items-center gap-2 text-[15px] font-medium text-[#51605A]">
                  <GraduationCap className="h-5 w-5 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                  <span>
                    {tutor.university}, {tutor.major} ({tutor.studyYear})
                  </span>
                </p>
                <p className="mt-3 text-[15px] leading-relaxed text-[#0F241D]">{tutor.bio}</p>
              </div>
            </div>

            <dl className="mt-6 grid gap-4 border-t border-[#D8DFDC] pt-5 text-[14px] sm:grid-cols-2">
              <div>
                <dt className="text-[#51605A]">Chuyên môn giảng dạy</dt>
                <dd className="mt-0.5 font-semibold text-[#0F241D]">{tutor.subjects.join(', ')}</dd>
              </div>
              <div>
                <dt className="text-[#51605A]">Cấp lớp phụ trách</dt>
                <dd className="mt-0.5 font-semibold text-[#0F241D]">{tutor.grades.join(', ')}</dd>
              </div>
              <div>
                <dt className="text-[#51605A]">Khu vực di chuyển Hà Nội</dt>
                <dd className="mt-0.5 font-semibold text-[#0F241D]">
                  {tutor.districts.join(', ')} (Xuất phát: {tutor.homeDistrict || tutor.districts[0] || 'Cầu Giấy'})
                </dd>
              </div>
              <div>
                <dt className="text-[#51605A]">Thành tích &amp; Chứng chỉ</dt>
                <dd className="mt-0.5 font-semibold text-[#0F241D]">{tutor.credentials}</dd>
              </div>
            </dl>
          </section>

          {/* Interactive Schedule Matrix + Live Class Matching Selector */}
          <section data-gsap="reveal-up" className="tt-surface-secondary space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[22px] font-bold text-[#0F241D]">
                  Khung giờ rảnh &amp; Đối chiếu lớp đang mở
                </h2>
              </div>
              {matchingClasses.length > 0 && (
                <select
                  value={selectedMatchClass?.id || ''}
                  onChange={(e) => setSelectedMatchClassId(e.target.value)}
                  aria-label="Chọn lớp đang mở để đối chiếu lịch rảnh"
                  className="min-h-[38px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[13px] font-semibold text-[#0F241D]"
                >
                  {matchingClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      Đối chiếu: {c.subject} {c.grade} ({c.district})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {selectedMatchClass && (() => {
              const tutorOrigin = tutor.homeDistrict || tutor.districts[0] || 'Cầu Giấy';
              const commute = calculateHanoiCommute(findHanoiPoint(tutorOrigin), selectedMatchClass.district);
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D8DFDC] bg-white px-4 py-2.5 text-[13px]">
                  <span className="text-[#51605A]">
                    Khoảng cách di chuyển từ <strong className="text-[#0F241D]">{tutorOrigin}</strong> tới{' '}
                    <strong className="text-[#0F241D]">{selectedMatchClass.district}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular font-bold text-[#1B5E4A]">
                    <MapPin className="h-3.5 w-3.5 text-[#C84B28]" aria-hidden="true" />
                    <span>
                      {commute.km} km · ~{commute.minutes} phút ({commute.band})
                    </span>
                  </span>
                </div>
              );
            })()}

            <WeeklyScheduleMatrix
              availableSlots={tutor.availability}
              requiredScheduleText={selectedMatchClass?.scheduleText}
            />
          </section>

          {/* OCR Verification Table */}
          <section data-gsap="reveal-up" className="tt-surface-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#235699]" aria-hidden="true" />
                <h2 className="font-display text-[22px] font-bold text-[#0F241D]">
                  Trạng thái xác minh căn cước OCR
                </h2>
              </div>
              <span className="font-mono-tabular text-[13px] font-semibold text-[#235699]">
                {tutor.ocrStatus} ({tutor.maskedCccd})
              </span>
            </div>

            <div className="divide-y divide-[#D8DFDC] rounded-lg border border-[#D8DFDC] bg-[#F6F8F7]">
              {tutor.ocrFields.map((field) => (
                <div
                  key={field.field}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[14px]"
                >
                  <span className="font-medium text-[#51605A]">{field.field}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#0F241D]">{field.declared}</span>
                    <span
                      className={`text-[12px] font-bold ${
                        field.matched ? 'text-[#1B5E4A]' : 'text-[#C84B28]'
                      }`}
                    >
                      {field.matched ? 'Khớp OCR' : 'Cần đối soát'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Parent Reviews */}
          <section data-gsap="reveal-up" className="space-y-4">
            <h2 className="font-display text-[24px] font-bold text-[#0F241D]">
              Đánh giá từ phụ huynh ({tutorReviews.length})
            </h2>
            {tutorReviews.length === 0 ? (
              <div className="tt-surface-secondary p-5 text-[14px] text-[#51605A]">
                Chưa có đánh giá công khai từ phụ huynh cho gia sư này.
              </div>
            ) : (
              <div className="space-y-3">
                {tutorReviews.map((rev) => (
                  <blockquote key={rev.id} className="tt-surface-secondary p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 text-[#C84B28]">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="h-4 w-4 fill-[#C84B28]" aria-hidden="true" />
                        ))}
                      </div>
                      <span className="font-mono-tabular text-[12px] font-semibold text-[#1B5E4A]">
                        {rev.classTitle.replace(' — ', ', ')}
                      </span>
                    </div>
                    <p className="mt-2.5 flex gap-2 text-[15px] text-[#0F241D]">
                      <Quote className="mt-1 h-4 w-4 shrink-0 text-[#C84B28]" aria-hidden="true" />
                      <span>{rev.comment}</span>
                    </p>
                    <footer className="mt-2 text-[13px] font-semibold text-[#51605A]">
                      {rev.fromName}
                    </footer>
                  </blockquote>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column (40%): Sticky Reputation, Distance Check & Actions */}
        <aside
          data-gsap="sticky-aside"
          className="rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)] sm:p-6 lg:sticky lg:top-24 lg:col-span-5"
        >
          <div className="grid grid-cols-3 gap-3 border-b border-[#D8DFDC] pb-5 text-center">
            <div>
              <p className="font-mono-tabular text-[24px] font-extrabold text-[#C84B28]">
                {tutor.reputationScore}
              </p>
              <p className="text-[13px] font-medium text-[#51605A]">Điểm uy tín</p>
            </div>
            <div className="border-x border-[#D8DFDC]">
              <p className="font-mono-tabular text-[24px] font-extrabold text-[#1B5E4A]">
                {tutor.completedClasses}
              </p>
              <p className="text-[13px] font-medium text-[#51605A]">Lớp hoàn tất</p>
            </div>
            <div>
              <p className="font-mono-tabular text-[20px] font-extrabold text-[#0F241D]">
                {formatVnd(tutor.expectedFee)}
              </p>
              <p className="text-[13px] font-medium text-[#51605A]">Đề xuất / buổi</p>
            </div>
          </div>

          {/* Mobile-First Parent Distance Checker */}
          <div className="mt-5 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="tutor-profile-parent-dist"
                className="text-[14px] font-bold text-[#0F241D]"
              >
                Khoảng cách đến nhà bạn
              </label>
              <select
                id="tutor-profile-parent-dist"
                value={parentDistrict}
                onChange={(e) => setParentDistrict(e.target.value)}
                className="min-h-[42px] rounded-lg border border-[#D8DFDC] bg-white px-3 text-[14px] font-semibold text-[#0F241D]"
              >
                {HANOI_GEO_POINTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    Quận {p.id}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[14px]">
              <span className="text-[#51605A]">
                Từ <strong className="text-[#0F241D]">{tutorHomeOrigin}</strong> →{' '}
                <strong className="text-[#0F241D]">{parentDistrict}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono-tabular font-bold text-[#1B5E4A]">
                <MapPin className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
                <span>
                  {parentCommute.km} km · ~{parentCommute.minutes} phút
                </span>
                <span
                  className={`rounded px-2 py-0.5 text-[12px] font-bold ${
                    parentCommute.band === 'Rất gần'
                      ? 'bg-[#E8F2EE] text-[#1B5E4A]'
                      : parentCommute.band === 'Thuận tiện'
                      ? 'bg-[#EBF2FB] text-[#235699]'
                      : 'bg-[#FDF0EA] text-[#9A3412]'
                  }`}
                >
                  {parentCommute.band}
                </span>
              </span>
            </div>
          </div>

          <div className="mt-5">
            <h2 className="font-display text-[19px] font-bold text-[#0F241D]">
              Cấu thành điểm uy tín
            </h2>
            <ul className="mt-3 divide-y divide-[#D8DFDC] rounded-lg border border-[#D8DFDC] bg-[#F6F8F7]">
              {tutor.reputationBreakdown.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between gap-4 px-4 py-3 text-[14px]"
                >
                  <span className="text-[#0F241D]">{item.label}</span>
                  <span className="font-mono-tabular font-bold text-[#235699]">{item.score}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => navigate('/phu-huynh/dang-bai')}
              className="tt-press inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F241D] px-5 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
            >
              <span>Đăng lớp mời gia sư phù hợp</span>
              <ArrowRight className="h-4 w-4 text-[#E0633C]" aria-hidden="true" />
            </button>

            {tutor.subjects[0] && (
              <button
                type="button"
                onClick={() => navigate(`/lop-hoc?mon=${encodeURIComponent(tutor.subjects[0])}`)}
                className="tt-press inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg border border-[#D8DFDC] bg-white px-5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
              >
                <span>Xem lớp môn {tutor.subjects[0]} đang tuyển</span>
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
