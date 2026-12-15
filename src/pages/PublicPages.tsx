import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  MapPin,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import { IMAGE_ASSETS } from '../data/seedData';
import { useTikTeach } from '../store/TikTeachContext';
import {
  useFilterStagger,
  useHeroChoreography,
  useScrollChoreography,
} from '../utils/gsapAnimations';
import { MascotScene } from '../components/three/MascotScene';
import { OsmClassMap } from '../components/OsmClassMap';
import { usePerceivedLoading } from '../components/ui/EditorialSkeletons';
import { ResilientImage, StateGuard, StatusBadge } from '../components/ui/SharedUI';
import { formatDateVi, formatVnd } from '../utils/format';
import { HANOI_GEO_POINTS, calculateHanoiCommute, findHanoiPoint } from '../utils/hanoiMap';
import { getClassCoverImage } from '../utils/textbookCovers';

/* ============================================================================
 * PG-01 · TRANG CHỦ (MARKETING MODE)
 * ========================================================================== */
export const HomePage: React.FC = () => {
  const { state, navigate } = useTikTeach();
  const homeRef = useRef<HTMLDivElement>(null);
  useHeroChoreography(homeRef, []);
  useScrollChoreography(homeRef, []);

  const isLoggedIn = state.currentRole !== 'guest';
  const dashboardPath =
    state.currentRole === 'parent'
      ? '/phu-huynh/bai-dang'
      : state.currentRole === 'tutor'
      ? '/gia-su/lop-cua-toi'
      : '/quan-tri';

  return (
    <div ref={homeRef} className="bg-white text-[#0F241D]">
      {/* Hero Section with Architectural Grid + 3D Mascot */}
      <section className="tt-editorial-grid-bg border-b border-[#D8DFDC] bg-gradient-to-br from-[#E8F2EE] via-[#F6F8F7] to-[#FDF0EA]">
        <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:py-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h1 data-gsap="hero-title" translate="no" className="tt-hero-wordmark text-[#0F241D]">
                TikTeach
              </h1>
              <p
                data-gsap="hero-copy"
                className="mt-6 max-w-xl text-[20px] font-light leading-snug text-[#0F241D] sm:text-[24px]"
              >
                Kết nối phụ huynh với gia sư{' '}
                <span className="font-display italic font-semibold text-[#C84B28]">đã xác minh căn cước</span>. Đồng hành trọn vẹn từ lúc tìm lớp đến buổi dạy chính thức.
              </p>

              <div data-gsap="hero-cta" className="mt-8 flex flex-wrap items-center gap-3.5">
                {isLoggedIn ? (
                  <a
                    href={dashboardPath}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(dashboardPath);
                    }}
                    className="group tt-press inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#0F241D] px-7 text-[16px] font-semibold text-white shadow-sm hover:bg-[#1B5E4A]"
                  >
                    <span>Vào bảng điều khiển</span>
                    <ArrowRight className="h-4 w-4 text-[#E0633C] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </a>
                ) : (
                  <>
                    <a
                      href="/dang-ky?vaiTro=parent"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/dang-ky?vaiTro=parent');
                      }}
                      className="group tt-press inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#0F241D] px-7 text-[16px] font-semibold text-white shadow-sm hover:bg-[#1B5E4A]"
                    >
                      <span>Đăng nhu cầu</span>
                      <ArrowRight className="h-4 w-4 text-[#E0633C] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </a>
                    <a
                      href="/lop-hoc"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/lop-hoc');
                      }}
                      className="tt-press inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-[#C84B28] bg-[#FDF0EA] px-7 text-[16px] font-semibold text-[#9A3412] hover:bg-[#FDF0EA]"
                    >
                      <span>Nhận lớp</span>
                    </a>
                  </>
                )}
              </div>
            </div>

            {/* Interactive Three.js 3D Mascot */}
            <div data-gsap="hero-media" className="lg:col-span-5">
              <MascotScene variant="hero" className="w-full" />
            </div>
          </div>
        </div>
      </section>

      {/* Horizontal-Ruled Benefits */}
      <section className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
        <h2 data-gsap="reveal-up" className="tt-section-heading text-[#0F241D]">
          Hệ thống minh bạch và rõ ràng cho cả phụ huynh và gia sư
        </h2>
        <div data-gsap="line-draw" className="mt-10 h-px w-full bg-[#D8DFDC]" />
        <div data-gsap="stagger-group" className="divide-y divide-[#D8DFDC] border-b border-[#D8DFDC]">
          {[
            {
              num: '01',
              title: 'Xác minh căn cước công dân bằng OCR',
              desc: 'Mọi gia sư trước khi ứng tuyển đều đối chiếu căn cước và hoàn thiện hồ sơ chuẩn. Trường hợp có sai lệch được kiểm duyệt thủ công cẩn thận.',
            },
            {
              num: '02',
              title: 'Không trùng lịch, khóa chốt một gia sư',
              desc: 'Phụ huynh chọn tối đa 3 gia sư theo thứ tự ưu tiên. Hệ thống chốt đúng một gia sư cho mỗi lớp, tránh nhận chồng chéo.',
            },
            {
              num: '03',
              title: 'Thanh toán minh bạch, bảo vệ số điện thoại',
              desc: 'Số điện thoại phụ huynh được giữ kín hoàn toàn và chỉ mở cho gia sư đã hoàn tất phí nhận lớp trong thời hạn quy định.',
            },
            {
              num: '04',
              title: 'Đồng hành sau bàn giao và dạy thử',
              desc: 'Ghi lịch dạy thử, nhắc mốc 14 ngày, xác nhận độc lập từ hai phía và hỗ trợ hoàn tiền hoặc giải quyết khiếu nại có đối chứng rõ ràng.',
            },
          ].map((item) => (
            <div
              key={item.num}
              data-gsap="stagger-item"
              className="grid gap-4 px-2 py-7 transition-colors hover:bg-[#F6F8F7] md:grid-cols-12 md:items-baseline"
            >
              <span className="tt-step-num text-[28px] leading-none text-[#C84B28] md:col-span-2">
                {item.num}
              </span>
              <h3 className="font-display text-[20px] font-bold text-[#0F241D] md:col-span-4">{item.title}</h3>
              <p className="text-[16px] font-normal text-[#51605A] md:col-span-6">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3-Block Band: Parent | Real Photo | Tutor */}
      <section className="border-y border-[#D8DFDC] bg-[#F6F8F7] py-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div data-gsap="reveal-up" className="grid gap-0 overflow-hidden rounded-xl border border-[#D8DFDC] shadow-[var(--shadow-surface)] lg:grid-cols-3">
            {/* Block 1: For Parents */}
            <div className="flex flex-col justify-between border-b border-[#D8DFDC] bg-white p-8 lg:border-b-0 lg:border-r">
              <div>
                <p className="tt-kicker text-[#C84B28]">Dành cho phụ huynh</p>
                <h3 className="font-display mt-3 text-[26px] font-bold leading-tight text-[#0F241D]">
                  Đăng nhu cầu trong 3 bước, chọn gia sư có lý do rõ ràng
                </h3>
                <p className="mt-4 text-[16px] text-[#51605A]">
                  Bài đăng được duyệt trong 24 giờ. Khi có ứng viên, hệ thống hiển thị điểm phù hợp kèm các tiêu chí cụ thể để gia đình yên tâm lựa chọn.
                </p>
              </div>
              <div className="mt-8">
                <a
                  href="/phu-huynh/dang-bai"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/phu-huynh/dang-bai');
                  }}
                  className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
                >
                  Đăng nhu cầu tìm gia sư
                </a>
              </div>
            </div>

            {/* Block 2: IMG-02 Real Editorial Photo */}
            <div className="border-b border-[#D8DFDC] bg-[#FDF0EA] lg:border-b-0 lg:border-r">
              <ResilientImage
                src={IMAGE_ASSETS.parentStudent}
                alt="Phụ huynh và học sinh cùng học bài tại nhà ở Hà Nội"
                width={640}
                height={800}
                lazy
                className="h-full max-h-[460px] w-full rounded-none object-cover"
              />
            </div>

            {/* Block 3: For Tutors */}
            <div className="flex flex-col justify-between bg-[#0F241D] p-8 text-white">
              <div>
                <p className="tt-kicker text-[#E0633C]">Dành cho gia sư</p>
                <h3 className="font-display mt-3 text-[26px] font-bold leading-tight">
                  Tìm lớp phù hợp, rõ mức phí và quyền lợi hoàn phí
                </h3>
                <div className="mt-5 grid grid-cols-3 gap-2.5 overflow-hidden rounded-lg border border-white/15 bg-[#0E1F19] p-3">
                  {[
                    getClassCoverImage('Toán', 'Lớp 12'),
                    getClassCoverImage('Tiếng Anh', 'Lớp 12'),
                    getClassCoverImage('Ngữ văn', 'Lớp 12'),
                  ].map((item) => (
                    <ResilientImage
                      key={item.src}
                      src={item.src}
                      alt={item.alt}
                      width={180}
                      height={240}
                      lazy
                      className="h-32 w-full rounded bg-white/5 object-contain p-0.5"
                    />
                  ))}
                </div>
              </div>
              <div className="mt-6">
                <a
                  href="/lop-hoc"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/lop-hoc');
                  }}
                  className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#E0633C] px-6 text-[15px] font-bold text-[#0F241D] hover:bg-[#E0633C]"
                >
                  Xem danh sách lớp đang tuyển
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* IMG-04 & IMG-05 Product Workspace Previews */}
      <section className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div data-gsap="reveal-up" className="lg:col-span-5">
            <h2 className="tt-section-heading text-[#0F241D]">
              Rõ ràng trên máy tính, thao tác gọn trên điện thoại
            </h2>
            <p className="mt-4 text-[16px] text-[#51605A]">
              Phụ huynh dùng điện thoại dễ dàng xác nhận lịch dạy thử và chọn gia sư; gia sư theo dõi hạn thanh toán và nhật ký buổi học tại một nơi duy nhất.
            </p>
          </div>
          <div data-gsap="stagger-group" className="grid gap-6 sm:grid-cols-3 lg:col-span-7 lg:items-center">
            {/* Desktop Frame Preview (IMG-04) */}
            <div data-gsap="stagger-item" className="overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[0_12px_28px_rgba(15,36,29,0.08)] sm:col-span-2">
              <div className="flex items-center gap-3 border-b border-[#D8DFDC] bg-[#ECEFED] px-3.5 py-2.5">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#C22E2E]/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E0633C]/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#235699]/75" />
                </div>
                <span className="flex-1 rounded-md border border-[#D8DFDC] bg-white px-2.5 py-0.5 text-[12px] font-medium text-[#51605A]">
                  tikteach.vn/phu-huynh/bai-dang
                </span>
              </div>
              <div className="p-4">
                <div className="space-y-3 rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0F241D]">Toán Lớp 11 · Cầu Giấy</span>
                    <StatusBadge status="Đã ứng tuyển" />
                  </div>
                  <p className="text-[14px] text-[#51605A]">4 gia sư đã xác minh OCR đang chờ bạn chọn ưu tiên.</p>
                  <div className="flex justify-between border-t border-[#D8DFDC] pt-3 text-[14px]">
                    <span className="font-mono-tabular font-bold text-[#0F241D]">250.000 đ/buổi</span>
                    <span className="font-semibold text-[#C84B28]">Chọn tối đa 3 gia sư</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile Frame Preview (IMG-05) */}
            <div data-gsap="stagger-item" className="rounded-[20px] border-2 border-[#0F241D] bg-[#0E1F19] p-4 text-white shadow-[0_12px_28px_rgba(15,36,29,0.14)]">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25" aria-hidden="true" />
              <p className="tt-caption text-[12px] text-[#E0633C]">Di động · Phụ huynh</p>
              <p className="font-display mt-2 text-[17px] font-bold">Lịch dạy thử Hóa 12</p>
              <p className="mt-1 text-[14px] text-[#BAC4C0]">19:00 · Phố Bạch Mai</p>
              <div className="mt-4 rounded-lg bg-[#E0633C] px-3 py-2 text-center text-[14px] font-bold text-[#0F241D]">
                Xác nhận lịch
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Big Statement: 1-2 Days Matching */}
      <section className="border-t border-[#D8DFDC] bg-gradient-to-r from-[#FDF0EA] via-[#F6F8F7] to-[#E8F2EE] py-16">
        <div data-gsap="reveal-up" className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <h2 className="tt-hero-statement text-[#0F241D]">
            Mục tiêu 1–2 ngày ghép lớp{' '}
            <span className="italic text-[#C84B28]">đúng người, đúng nhu cầu</span>.
          </h2>
          <div className="mt-8 flex flex-wrap gap-3.5">
            <a
              href="/dang-ky"
              onClick={(e) => {
                e.preventDefault();
                navigate('/dang-ky');
              }}
              className="tt-press inline-flex min-h-[48px] items-center rounded-lg bg-[#0F241D] px-7 text-[16px] font-semibold text-white shadow-sm hover:bg-[#1B5E4A]"
            >
              Tạo tài khoản ngay
            </a>
            <a
              href="/lop-hoc"
              onClick={(e) => {
                e.preventDefault();
                navigate('/lop-hoc');
              }}
              className="tt-press inline-flex min-h-[48px] items-center rounded-lg border border-[#0F241D] bg-white px-7 text-[16px] font-semibold text-[#0F241D] hover:bg-[#ECEFED]"
            >
              Khám phá lớp đang tuyển
            </a>
          </div>
        </div>
      </section>

      {/* IMG-11 Team / Operations */}
      <section className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6">
        <div data-gsap="reveal-up" className="grid gap-8 overflow-hidden rounded-xl border border-[#D8DFDC] bg-white shadow-[var(--shadow-surface)] lg:grid-cols-12 lg:items-center">
          <div className="overflow-hidden lg:col-span-7">
            <div data-gsap="parallax-img">
              <ResilientImage
                src={IMAGE_ASSETS.operationsTeam}
                alt="Đội ngũ vận hành và kiểm duyệt TikTeach làm việc tại văn phòng"
                width={960}
                height={480}
                lazy
                className="h-64 w-full rounded-none object-cover sm:h-80"
              />
            </div>
          </div>
          <div className="p-6 sm:p-8 lg:col-span-5">
            <h2 className="font-display text-[25px] font-bold leading-snug text-[#0F241D]">
              Đội ngũ kiểm duyệt và hỗ trợ phụ huynh, gia sư
            </h2>
            <p className="mt-3 text-[16px] text-[#51605A]">
              Mọi bài đăng, hồ sơ căn cước cần đối chiếu lại và yêu cầu hoàn tiền đều có người thật kiểm tra và lưu nhật ký minh bạch.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * PG-02 · TÌM KIẾM VÀ DANH SÁCH BÀI ĐĂNG
 * ========================================================================== */
export const ClassSearchPage: React.FC = () => {
  const { state, queryParams, navigate, switchRole } = useTikTeach();
  const [visibleCount, setVisibleCount] = useState(12);
  const [showDistanceMap, setShowDistanceMap] = useState(true);
  const searchListRef = useRef<HTMLDivElement>(null);

  const keyword = queryParams.get('tuKhoa') || '';
  const subject = queryParams.get('mon') || '';
  const grade = queryParams.get('cap') || '';
  const district = queryParams.get('khuvuc') || '';
  const mode = queryParams.get('hinhthuc') || '';
  const feeTier = queryParams.get('hocphi') || '';
  const originDistrict = queryParams.get('xuatPhat') || 'Cầu Giấy';
  const maxRadiusParam = queryParams.get('banKinh');
  const maxDistanceKm =
    maxRadiusParam && Number.isFinite(Number(maxRadiusParam)) && Number(maxRadiusParam) > 0
      ? Number(maxRadiusParam)
      : null;
  const sortBy = queryParams.get('sapXep') || 'newest';

  const isSearchLoading = usePerceivedLoading(
    [keyword, subject, grade, district, mode, feeTier, originDistrict, maxDistanceKm, sortBy],
    180
  );

  useFilterStagger(searchListRef, '[data-gsap="search-card"]', [
    keyword,
    subject,
    grade,
    district,
    mode,
    feeTier,
    originDistrict,
    maxDistanceKm,
    sortBy,
    visibleCount,
    isSearchLoading,
  ]);

  const updateFilter = (key: string, val: string) => {
    const next = new URLSearchParams(queryParams.toString());
    if (val) next.set(key, val);
    else next.delete(key);
    const qs = next.toString();
    navigate(qs ? `/lop-hoc?${qs}` : '/lop-hoc');
  };

  const clearAllFilters = () => navigate('/lop-hoc');
  const originGeo = useMemo(() => findHanoiPoint(originDistrict), [originDistrict]);

  const publicClasses = useMemo(() => {
    const filtered = state.classes
      .filter((c) => c.moderationStatus === 'Đã duyệt' && c.status !== 'Đã hủy')
      .map((c) => ({
        cls: c,
        commute:
          c.mode === 'Trực tuyến'
            ? { km: 0, minutes: 0, band: 'Rất gần' as const }
            : calculateHanoiCommute(originGeo, c.district),
      }))
      .filter(({ cls: c, commute }) => {
        if (keyword) {
          const q = keyword.toLowerCase();
          const hit =
            c.subject.toLowerCase().includes(q) ||
            c.grade.toLowerCase().includes(q) ||
            c.district.toLowerCase().includes(q) ||
            c.requirements.toLowerCase().includes(q) ||
            c.code.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (subject && c.subject !== subject) return false;
        if (grade && c.grade !== grade) return false;
        if (district && c.district !== district) return false;
        if (mode && c.mode !== mode) return false;
        if (maxDistanceKm !== null && c.mode !== 'Trực tuyến' && commute.km > maxDistanceKm) {
          return false;
        }
        if (feeTier === 'duoi200' && c.feePerSession >= 200000) return false;
        if (feeTier === '200den250' && (c.feePerSession < 200000 || c.feePerSession > 250000)) return false;
        if (feeTier === 'tren250' && c.feePerSession <= 250000) return false;
        return true;
      });

    if (sortBy === 'distance') {
      return [...filtered].sort((a, b) => a.commute.km - b.commute.km);
    }
    return filtered;
  }, [state.classes, keyword, subject, grade, district, mode, feeTier, originGeo, maxDistanceKm, sortBy]);

  const activeChips: { key: string; label: string }[] = [
    ...(keyword ? [{ key: 'tuKhoa', label: `Từ khóa: ${keyword}` }] : []),
    ...(subject ? [{ key: 'mon', label: `Môn: ${subject}` }] : []),
    ...(grade ? [{ key: 'cap', label: `Cấp: ${grade}` }] : []),
    ...(district ? [{ key: 'khuvuc', label: `Khu vực: ${district}` }] : []),
    ...(mode ? [{ key: 'hinhthuc', label: `Hình thức: ${mode}` }] : []),
    ...(maxDistanceKm !== null
      ? [{ key: 'banKinh', label: `Bán kính ≤ ${maxDistanceKm} km từ ${originDistrict}` }]
      : []),
    ...(feeTier
      ? [
          {
            key: 'hocphi',
            label:
              feeTier === 'duoi200'
                ? 'Dưới 200.000 đ'
                : feeTier === '200den250'
                ? '200.000 – 250.000 đ'
                : 'Trên 250.000 đ',
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8DFDC] pb-6">
        <div>
          <h1 className="text-[32px] font-bold leading-tight text-[#0F241D]">
            Tìm lớp học đang tuyển gia sư
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowDistanceMap((v) => !v)}
          className={`tt-press inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg border px-4 text-[14px] font-semibold sm:w-auto ${
            showDistanceMap
              ? 'border-[#1B5E4A] bg-[#E8F2EE] text-[#1B5E4A]'
              : 'border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
          }`}
        >
          <MapPin className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
          <span>{showDistanceMap ? 'Thu gọn bản đồ lớp' : 'Mở bản đồ lớp quanh đây'}</span>
        </button>
      </div>

      {showDistanceMap && (
        <div className="mt-6">
          <OsmClassMap
            originDistrict={originDistrict}
            onOriginChange={(d) => updateFilter('xuatPhat', d)}
            maxDistanceKm={maxDistanceKm}
            onMaxDistanceChange={(km) => updateFilter('banKinh', km ? String(km) : '')}
            activeSubject={subject || 'Tất cả'}
            onSubjectChange={(sub) => updateFilter('mon', sub === 'Tất cả' ? '' : sub)}
            classes={state.classes.filter((c) => {
              if (c.moderationStatus !== 'Đã duyệt' || c.status === 'Đã hủy') return false;
              if (grade && c.grade !== grade) return false;
              if (district && c.district !== district) return false;
              if (mode && c.mode !== mode) return false;
              return true;
            })}
          />
        </div>
      )}

      {/* Filter Bar (Secondary Surface) */}
      <section aria-label="Bộ lọc tìm lớp" className="mt-6 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-5 shadow-[var(--shadow-surface)]">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="f-keyword" className="block text-[14px] font-semibold text-[#0F241D]">
              Từ khóa
            </label>
            <input
              id="f-keyword"
              type="search"
              value={keyword}
              onChange={(e) => updateFilter('tuKhoa', e.target.value)}
              placeholder="Ví dụ: Toán, Cầu Giấy..."
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
            />
          </div>
          <div>
            <label htmlFor="f-subject" className="block text-[14px] font-semibold text-[#0F241D]">
              Môn học
            </label>
            <select
              id="f-subject"
              value={subject}
              onChange={(e) => updateFilter('mon', e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
            >
              <option value="">Tất cả môn</option>
              {['Toán', 'Tiếng Anh', 'Vật lý', 'Hóa học', 'Ngữ văn', 'Tin học'].map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-grade" className="block text-[14px] font-semibold text-[#0F241D]">
              Cấp lớp
            </label>
            <select
              id="f-grade"
              value={grade}
              onChange={(e) => updateFilter('cap', e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
            >
              <option value="">Tất cả lớp</option>
              {['Lớp 7', 'Lớp 8', 'Lớp 9', 'Lớp 10', 'Lớp 11', 'Lớp 12'].map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-district" className="block text-[14px] font-semibold text-[#0F241D]">
              Khu vực
            </label>
            <select
              id="f-district"
              value={district}
              onChange={(e) => updateFilter('khuvuc', e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
            >
              <option value="">Tất cả quận</option>
              {HANOI_GEO_POINTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-mode" className="block text-[14px] font-semibold text-[#0F241D]">
              Hình thức học
            </label>
            <select
              id="f-mode"
              value={mode}
              onChange={(e) => updateFilter('hinhthuc', e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
            >
              <option value="">Mọi hình thức</option>
              <option value="Trực tiếp">Trực tiếp</option>
              <option value="Trực tuyến">Trực tuyến</option>
            </select>
          </div>
          <div>
            <label htmlFor="f-fee" className="block text-[14px] font-semibold text-[#0F241D]">
              Học phí / buổi
            </label>
            <select
              id="f-fee"
              value={feeTier}
              onChange={(e) => updateFilter('hocphi', e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
            >
              <option value="">Mọi mức phí</option>
              <option value="duoi200">Dưới 200.000 đ</option>
              <option value="200den250">200.000 – 250.000 đ</option>
              <option value="tren250">Trên 250.000 đ</option>
            </select>
          </div>
          <div>
            <label htmlFor="f-origin" className="block text-[14px] font-semibold text-[#0F241D]">
              Vị trí xuất phát
            </label>
            <select
              id="f-origin"
              value={originDistrict}
              onChange={(e) => updateFilter('xuatPhat', e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
            >
              {HANOI_GEO_POINTS.map((p) => (
                <option key={p.id} value={p.id}>
                  Từ {p.id}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-sort" className="block text-[14px] font-semibold text-[#0F241D]">
              Sắp xếp
            </label>
            <select
              id="f-sort"
              value={sortBy}
              onChange={(e) => updateFilter('sapXep', e.target.value === 'newest' ? '' : e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px]"
            >
              <option value="newest">Mới nhất</option>
              <option value="distance">Gần nhất</option>
            </select>
          </div>
        </div>

        {/* Mobile-First Quick Radius Filter */}
        <div
          className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#D8DFDC] pt-4"
          role="group"
          aria-label="Lọc nhanh theo bán kính"
        >
          <span className="text-[14px] font-semibold text-[#51605A]">
            Bán kính từ {originDistrict}:
          </span>
          {[
            { label: 'Mọi khoảng cách', value: '' },
            { label: '≤ 3 km', value: '3' },
            { label: '≤ 5 km', value: '5' },
            { label: '≤ 8 km', value: '8' },
          ].map((opt) => {
            const active =
              (opt.value === '' && maxDistanceKm === null) ||
              (opt.value !== '' && maxDistanceKm === Number(opt.value));
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => updateFilter('banKinh', opt.value)}
                className={`tt-press min-h-[40px] rounded-lg px-3.5 text-[14px] font-semibold ${
                  active
                    ? 'bg-[#1B5E4A] text-white'
                    : 'border border-[#D8DFDC] bg-white text-[#0F241D] hover:bg-[#ECEFED]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Active filter chips */}
        {activeChips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#D8DFDC] pt-4">
            <span className="text-[14px] font-semibold text-[#51605A]">Đang lọc:</span>
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => updateFilter(chip.key, '')}
                className="tt-press inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#F0C4B4] bg-[#FDF0EA] px-3 text-[14px] font-semibold text-[#9A3412] hover:bg-[#FDF0EA]"
              >
                <span>{chip.label}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="tt-press min-h-[38px] rounded-lg px-3 text-[14px] font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
            >
              Xóa bộ lọc
            </button>
          </div>
        )}
      </section>

      {/* Class Results */}
      <div ref={searchListRef} className="mt-6">
        <StateGuard
          isLoading={isSearchLoading}
          loadingVariant="cards-2col"
          skeletonCount={4}
          isEmpty={publicClasses.length === 0}
          emptyTitle="Chưa có lớp phù hợp. Thử bỏ bớt bộ lọc."
          emptyActionLabel="Xóa bộ lọc"
          onEmptyAction={clearAllFilters}
        >
          <p className="mb-4 text-[15px] font-medium text-[#51605A] tabular-nums">
            Hiển thị {Math.min(visibleCount, publicClasses.length)} / {publicClasses.length} bài đăng đã duyệt (tính từ {originDistrict})
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {publicClasses.slice(0, visibleCount).map(({ cls, commute }) => {
              const appCount = state.applications.filter((a) => a.classId === cls.id).length;
              const isOpenForApply = cls.status === 'Đang tuyển' || cls.status === 'Đã ứng tuyển';
              const cover = getClassCoverImage(cls.subject, cls.grade);
              return (
                <article
                  key={cls.id}
                  data-gsap="search-card"
                  className="tt-card-list-item tt-surface-card flex flex-col justify-between p-5 transition-transform duration-300 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3.5">
                        <ResilientImage
                          src={cover.src}
                          alt={cover.alt}
                          width={72}
                          height={96}
                          lazy
                          className="h-24 w-[72px] shrink-0 rounded-md border border-[#D8DFDC] bg-[#F6F8F7] p-1 object-contain"
                        />
                        <div className="min-w-0">
                          <p className="font-mono-tabular text-[14px] font-medium text-[#51605A]">
                            {cls.code} · {cls.mode}
                          </p>
                          <h2 className="mt-1 text-[20px] font-bold text-[#0F241D]">
                            {cls.subject} — {cls.grade} ({cls.district})
                          </h2>
                          <p className="mt-1 text-[13px] font-medium text-[#1B5E4A]">
                            {cover.bookTitle}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={cls.status} />
                    </div>

                    <p className="mt-3 line-clamp-2 text-[15px] text-[#51605A]">
                      {cls.requirements}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#D8DFDC] pt-3 text-[14px]">
                      <span className="font-mono-tabular font-bold text-[#0F241D]">
                        {formatVnd(cls.feePerSession)}/buổi
                      </span>
                      <span className="text-[#51605A]">{cls.scheduleText}</span>
                      {cls.mode !== 'Trực tuyến' && (
                        <span className="inline-flex flex-wrap items-center gap-1.5 font-mono-tabular font-semibold text-[#1B5E4A]">
                          <MapPin className="h-4 w-4 text-[#C84B28]" aria-hidden="true" />
                          <span>
                            {commute.km} km · ~{commute.minutes} phút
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
                        </span>
                      )}
                      <span className="font-semibold text-[#C84B28] tabular-nums">
                        {appCount} ứng viên
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <a
                      href={`/lop-hoc/${cls.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/lop-hoc/${cls.id}`);
                      }}
                      className="inline-flex min-h-[42px] items-center text-[15px] font-semibold text-[#1B5E4A] underline-offset-4 hover:text-[#C84B28] hover:underline"
                    >
                      Xem chi tiết lớp
                    </a>
                    {isOpenForApply && (
                      <button
                        type="button"
                        onClick={() => {
                          if (state.currentRole === 'guest') {
                            navigate(`/dang-nhap?tiepTuc=${encodeURIComponent(`/lop-hoc/${cls.id}`)}`);
                            return;
                          }
                          if (state.currentRole !== 'tutor') {
                            switchRole('tutor');
                          }
                          navigate(`/lop-hoc/${cls.id}`);
                        }}
                        className="tt-press min-h-[46px] w-full rounded-lg bg-[#0F241D] px-5 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] sm:w-auto"
                      >
                        Ứng tuyển
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {visibleCount < publicClasses.length && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + 12)}
                className="tt-press min-h-[44px] rounded-lg border border-[#D8DFDC] bg-white px-6 text-[15px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
              >
                Xem thêm lớp học
              </button>
            </div>
          )}
        </StateGuard>
      </div>
    </div>
  );
};

/* ============================================================================
 * PG-03 · HỒ SƠ CÔNG KHAI CỦA GIA SƯ
 * ========================================================================== */
export const PublicTutorProfilePage: React.FC<{ tutorId: string }> = ({ tutorId }) => {
  const { state, navigate } = useTikTeach();
  const isProfileLoading = usePerceivedLoading([tutorId], 200);
  const tutor = state.tutors.find((t) => t.id === tutorId) || state.tutors[0];
  const tutorReviews = state.reviews.filter((r) => r.targetTutorId === tutor.id);
  const isRestricted = tutor.restriction === 'Tạm hạn chế' || tutor.restriction === 'Chặn';

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6">
      <button
        type="button"
        onClick={() => window.history.back()}
        className="tt-press mb-4 min-h-[42px] rounded-lg border border-[#D8DFDC] bg-white px-4 text-[14px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
      >
        Quay lại trang trước
      </button>

      {isRestricted && (
        <div role="alert" className="mb-6 rounded-xl border border-[#F0C4B4] bg-[#FDF0EA] p-4 text-[15px] text-[#9A3412]">
          <p className="font-bold">Hồ sơ đang tạm hạn chế hiển thị</p>
          <p className="mt-1">
            Hồ sơ này đang trong quá trình rà soát lại thông tin. Vui lòng ưu tiên các gia sư đã xác minh đầy đủ.
          </p>
        </div>
      )}

      <StateGuard isLoading={isProfileLoading} loadingVariant="profile">
        <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <ResilientImage
              src={tutor.avatarUrl || IMAGE_ASSETS.tutorAvatar}
              alt={`Ảnh đại diện gia sư ${tutor.fullName}`}
              width={144}
              height={144}
              className="h-36 w-36 shrink-0 rounded-lg border border-[#D8DFDC] object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[32px] font-bold leading-tight text-[#0F241D]">{tutor.fullName}</h1>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#235699]/45 bg-[#EBF2FB] px-3 py-1 text-[14px] font-semibold text-[#235699]">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {tutor.ocrStatus === 'Đã xác minh'
                      ? 'Đã xác minh căn cước'
                      : `Trạng thái xác minh: ${tutor.ocrStatus}`}
                  </span>
                </span>
              </div>
              <p className="mt-2 flex items-center gap-2 text-[16px] font-medium text-[#51605A]">
                <GraduationCap className="h-5 w-5 shrink-0 text-[#1B5E4A]" aria-hidden="true" />
                <span>
                  {tutor.university} · {tutor.major} ({tutor.studyYear})
                </span>
              </p>
              <p className="mt-3 text-[16px] text-[#0F241D]">{tutor.bio}</p>

              <div className="tt-surface-secondary mt-5 grid gap-4 p-4 sm:grid-cols-3">
                <div>
                  <p className="tt-label-subtle">Điểm uy tín</p>
                  <p className="font-mono-tabular mt-0.5 text-[22px] font-bold text-[#C84B28]">
                    {tutor.reputationScore}/100
                  </p>
                </div>
                <div>
                  <p className="tt-label-subtle">Số lớp đã hoàn thành</p>
                  <p className="font-mono-tabular mt-0.5 text-[22px] font-bold text-[#0F241D]">
                    {tutor.completedClasses} lớp
                  </p>
                </div>
                <div>
                  <p className="tt-label-subtle">Học phí mong muốn</p>
                  <p className="font-mono-tabular mt-0.5 text-[22px] font-bold text-[#1B5E4A]">
                    {formatVnd(tutor.expectedFee)}/buổi
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 grid gap-6 border-t border-[#D8DFDC] pt-6 md:grid-cols-2">
            <div>
              <h2 className="font-display text-[20px] font-bold text-[#0F241D]">Chuyên môn và lịch rảnh</h2>
              <dl className="mt-3 space-y-2.5 text-[15px]">
                <div>
                  <dt className="font-semibold text-[#51605A]">Môn dạy</dt>
                  <dd className="text-[#0F241D]">{tutor.subjects.join(', ') || 'Đang cập nhật'}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#51605A]">Cấp lớp nhận dạy</dt>
                  <dd className="text-[#0F241D]">{tutor.grades.join(', ') || 'Đang cập nhật'}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#51605A]">Khu vực di chuyển</dt>
                  <dd className="text-[#0F241D]">{tutor.districts.join(', ') || 'Đang cập nhật'}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#51605A]">Khung giờ rảnh</dt>
                  <dd className="text-[#0F241D]">{tutor.availability.join(' · ') || 'Đang cập nhật'}</dd>
                </div>
              </dl>
            </div>

            <div>
              <h2 className="font-display text-[20px] font-bold text-[#0F241D]">Yếu tố cấu thành điểm uy tín</h2>
              <ul className="mt-3 divide-y divide-[#D8DFDC] overflow-hidden rounded-lg border border-[#D8DFDC]">
                {tutor.reputationBreakdown.map((item, idx) => (
                  <li key={idx} className="flex items-center justify-between gap-4 px-4 py-2.5 text-[14px]">
                    <span className="text-[#0F241D]">{item.label}</span>
                    <span className="font-mono-tabular font-semibold text-[#235699]">{item.score}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-8 border-t border-[#D8DFDC] pt-6">
            <h2 className="font-display text-[21px] font-bold text-[#0F241D]">Đánh giá từ phụ huynh</h2>
            {tutorReviews.length === 0 ? (
              <p className="mt-3 text-[16px] text-[#51605A]">Chưa có đánh giá nào.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {tutorReviews.map((rev) => (
                  <div key={rev.id} className="rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#0F241D]">
                        {rev.fromName} · {rev.classTitle}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-[14px] font-bold text-[#C84B28]">
                        <Star className="h-4 w-4 fill-[#E0633C] text-[#C84B28]" aria-hidden="true" />
                        <span>{rev.rating}/5</span>
                      </span>
                    </div>
                    <p className="mt-2 text-[15px] text-[#0F241D]">{rev.comment}</p>
                    <p className="mt-1 text-[14px] text-[#51605A]">{formatDateVi(rev.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </StateGuard>
    </div>
  );
};

/* ============================================================================
 * PG-04 · ĐĂNG KÝ CỔNG KHÁCH (PHỤ HUYNH & GIA SƯ — DÙNG CHUNG 1 EMAIL)
 * ========================================================================== */
const useGoogleEnabled = () => {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch('/api/auth/google/config', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && setEnabled(Boolean(d?.enabled)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return enabled;
};

export const RegisterPage: React.FC = () => {
  const {
    queryParams,
    navigate,
    currentAccount,
    peerCustomerRole,
    hasPeerCustomerAccount,
    registerAccount,
    activatePeerRole,
    switchCustomerRole,
    verifyEmailOtp,
    resendEmailOtp,
  } = useTikTeach();
  const initialRole =
    queryParams.get('vaiTro') === 'tutor' || queryParams.get('tab') === 'gia-su'
      ? 'tutor'
      : 'parent';

  const [role, setRole] = useState<'parent' | 'tutor'>(initialRole);
  const [fullName, setFullName] = useState(() =>
    currentAccount && currentAccount.role !== 'admin' ? currentAccount.fullName : ''
  );
  const [email, setEmail] = useState(() =>
    currentAccount && currentAccount.role !== 'admin' ? currentAccount.email : ''
  );
  const [phone, setPhone] = useState(() =>
    currentAccount && currentAccount.role !== 'admin' ? currentAccount.phone : ''
  );
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [duplicateEmail, setDuplicateEmail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activatingPeer, setActivatingPeer] = useState(false);

  // Email OTP verification step after registration
  const [pendingVerify, setPendingVerify] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpPreview, setOtpPreview] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const summaryRef = useRef<HTMLDivElement | null>(null);

  const isSignedCustomer = Boolean(
    currentAccount && (currentAccount.role === 'parent' || currentAccount.role === 'tutor')
  );
  const canInstantPeerAction = isSignedCustomer && currentAccount?.role !== role;

  const validateField = (field: string, value: string | boolean): string => {
    if (field === 'fullName' && String(value).trim().length < 2) {
      return 'Vui lòng nhập họ và tên đầy đủ.';
    }
    if (field === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim())) {
      return 'Email chưa đúng định dạng (ví dụ: ten@example.vn).';
    }
    if (field === 'phone' && !/^(0|\+?84)[35789]\d{8}$/.test(String(value).replace(/\s+/g, ''))) {
      return 'Số điện thoại cần có 10 chữ số hợp lệ tại Việt Nam.';
    }
    const pw = String(value);
    if (field === 'password' && (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw))) {
      return 'Mật khẩu cần tối thiểu 8 ký tự gồm cả chữ cái và chữ số.';
    }
    if (field === 'agreed' && !value) {
      return 'Vui lòng đồng ý điều khoản sử dụng và quy định bảo mật thông tin.';
    }
    return '';
  };

  const handleBlur = (field: string, value: string) => {
    if (!value.trim() && !touched[field]) return;
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateField(field, value);
    setErrors((prev) => ({ ...prev, [field]: err }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDuplicateEmail(false);
    setServerError('');
    const nextErrors: Record<string, string> = {
      fullName: validateField('fullName', fullName),
      email: validateField('email', email),
      phone: validateField('phone', phone),
      password: validateField('password', password),
      agreed: validateField('agreed', agreed),
    };
    setErrors(nextErrors);
    const activeErrorKeys = Object.keys(nextErrors).filter((k) => Boolean(nextErrors[k]));
    if (activeErrorKeys.length > 0) {
      setTimeout(() => summaryRef.current?.focus(), 20);
      return;
    }

    setSubmitting(true);
    const res = await registerAccount({ role, fullName, email, phone, password });
    setSubmitting(false);
    if (!res.ok) {
      if (
        res.code === 'DUPLICATE_ROLE_EMAIL' ||
        res.error?.toLowerCase().includes('đã được đăng ký') ||
        res.error?.toLowerCase().includes('đã có tài khoản')
      ) {
        setDuplicateEmail(true);
      } else {
        setServerError(res.error || 'Không thể tạo tài khoản.');
      }
      return;
    }
    setOtpPreview(res.verificationOtpPreview || '');
    setPendingVerify(true);
  };

  const handleInstantPeerAction = async () => {
    if (!canInstantPeerAction || activatingPeer) return;
    setServerError('');
    setDuplicateEmail(false);
    setActivatingPeer(true);
    const res = hasPeerCustomerAccount
      ? await switchCustomerRole(role)
      : await activatePeerRole(role);
    setActivatingPeer(false);
    if (!res.ok) {
      setServerError(res.error || 'Không thể chuyển hoặc kích hoạt vai trò.');
      return;
    }
    navigate(role === 'parent' ? '/phu-huynh/dang-bai' : '/gia-su/ho-so');
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError('');
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setOtpError('Vui lòng nhập đủ 6 chữ số mã xác thực email.');
      return;
    }
    setOtpSubmitting(true);
    const res = await verifyEmailOtp(otpCode.trim());
    setOtpSubmitting(false);
    if (!res.ok) {
      setOtpError(res.error || 'Mã xác thực chưa đúng hoặc đã hết hạn.');
      return;
    }
    navigate(role === 'parent' ? '/phu-huynh/dang-bai' : '/gia-su/ho-so');
  };

  const handleResendOtp = async () => {
    setOtpError('');
    const res = await resendEmailOtp();
    if (!res.ok) {
      setOtpError(res.error || 'Không thể gửi lại mã.');
      return;
    }
    if (res.verificationOtpPreview) setOtpPreview(res.verificationOtpPreview);
  };

  const activeErrorList = Object.entries(errors).filter(([, msg]) => Boolean(msg));
  const roleLabel = role === 'parent' ? 'Phụ huynh' : 'Gia sư';
  const peerLabel = role === 'parent' ? 'Gia sư' : 'Phụ huynh';

  if (pendingVerify) {
    return (
      <div className="mx-auto max-w-[600px] px-4 py-10 sm:px-6">
        <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] sm:p-8">
          <h1 className="text-[28px] font-bold text-[#0F241D]">Nhập mã xác thực email (6 số)</h1>
          <p className="mt-2 text-[15px] text-[#51605A]">
            Hồ sơ <strong className="text-[#0F241D]">{roleLabel}</strong> cho email{' '}
            <strong className="text-[#0F241D]">{email}</strong> đã được tạo. Nhập mã OTP 6 chữ số để hoàn tất xác thực.
          </p>

          {otpPreview && (
            <div role="status" className="mt-4 rounded-lg border border-[#235699]/40 bg-[#EBF2FB] p-4 text-[14px] text-[#0F241D]">
              <p className="font-semibold text-[#235699]">Mã xác thực đã tạo:</p>
              <p className="mt-1">
                Mã xác thực email của bạn là:{' '}
                <strong className="font-mono-tabular text-[18px] tracking-widest text-[#0F241D]">
                  {otpPreview}
                </strong>
              </p>
            </div>
          )}

          {otpError && (
            <div role="alert" className="mt-4 rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-3.5 text-[14px] font-semibold text-[#C22E2E]">
              {otpError}
            </div>
          )}

          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
            <div>
              <label htmlFor="reg-otp" className="block text-[14px] font-semibold text-[#0F241D]">
                Mã xác thực 6 chữ số
              </label>
              <input
                id="reg-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="font-mono-tabular mt-1.5 min-h-[48px] w-full rounded-lg border border-[#D8DFDC] px-4 text-center text-[22px] font-bold tracking-[0.35em]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="submit"
                disabled={otpSubmitting}
                className="tt-press min-h-[46px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
              >
                {otpSubmitting ? 'Đang xác thực…' : 'Xác thực & Bắt đầu'}
              </button>
              <button
                type="button"
                onClick={handleResendOtp}
                className="text-[14px] font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
              >
                Gửi lại mã mới
              </button>
            </div>

            <div className="border-t border-[#D8DFDC] pt-4 text-right">
              <button
                type="button"
                onClick={() => navigate(role === 'parent' ? '/phu-huynh/dang-bai' : '/gia-su/ho-so')}
                className="text-[14px] font-medium text-[#51605A] hover:text-[#0F241D]"
              >
                Xác thực sau trong Cài đặt →
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[780px] px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] sm:p-8">
        <p className="tt-kicker text-[#1B5E4A]">TikTeach Demo · Cổng khách</p>
        <h1 className="mt-1.5 text-[32px] font-bold text-[#0F241D]">Đăng ký tài khoản TikTeach</h1>
        <p className="mt-2 text-[15px] text-[#51605A]">
          Chọn vai trò phù hợp và dùng một địa chỉ email thử mà bạn có thể mở để nhận mã xác thực.
        </p>

        {/* 2 Customer Role Tabs */}
        <div role="tablist" aria-label="Chọn vai trò đăng ký" className="mt-5 grid grid-cols-2 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-1">
          {(
            [
              { id: 'parent', label: 'Đăng ký Phụ huynh' },
              { id: 'tutor', label: 'Đăng ký Gia sư' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={role === t.id}
              onClick={() => {
                setRole(t.id);
                setDuplicateEmail(false);
                setServerError('');
              }}
              className={`min-h-[44px] whitespace-nowrap rounded-lg px-3 text-[15px] font-bold transition-colors ${
                role === t.id
                  ? t.id === 'parent'
                    ? 'bg-[#C84B28] text-white'
                    : 'bg-[#0F241D] text-white'
                  : 'text-[#51605A] hover:text-[#0F241D]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {canInstantPeerAction && currentAccount && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1B5E4A]/35 bg-[#E8F2EE] p-4">
            <div className="min-w-0 flex-1 text-[14px] text-[#0F241D]">
              <p className="font-bold">
                Đang đăng nhập với email {currentAccount.email} ({currentAccount.role === 'parent' ? 'Phụ huynh' : 'Gia sư'})
              </p>
              <p className="mt-0.5 text-[#51605A]">
                {hasPeerCustomerAccount && peerCustomerRole === role
                  ? `Email này đã có hồ sơ ${roleLabel}. Bạn có thể chuyển ngay sang vai trò này.`
                  : `Bạn có thể kích hoạt thêm vai trò ${roleLabel} ngay bằng email đang đăng nhập mà không cần nhập lại thông tin.`}
              </p>
            </div>
            <button
              type="button"
              disabled={activatingPeer}
              onClick={handleInstantPeerAction}
              className="tt-press inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#0F241D] px-4 text-[14px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
            >
              <ArrowLeftRight className="h-4 w-4 text-[#E0633C]" aria-hidden="true" />
              <span>
                {activatingPeer
                  ? 'Đang xử lý…'
                  : hasPeerCustomerAccount && peerCustomerRole === role
                  ? `Chuyển sang ${roleLabel}`
                  : `Kích hoạt thêm ${roleLabel}`}
              </span>
            </button>
          </div>
        )}

        {activeErrorList.length > 0 && (
          <div
            ref={summaryRef}
            tabIndex={-1}
            role="alert"
            className="mt-5 rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-4"
          >
            <p className="text-[15px] font-bold text-[#C22E2E]">
              Vui lòng kiểm tra lại {activeErrorList.length} mục sau:
            </p>
            <ul className="mt-2 list-disc pl-5 text-[14px] text-[#0F241D]">
              {activeErrorList.map(([key, msg]) => (
                <li key={key}>
                  <a
                    href={`#reg-${key}`}
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById(`reg-${key}`)?.focus();
                    }}
                    className="underline underline-offset-2"
                  >
                    {msg}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {serverError && (
          <div role="alert" className="mt-5 rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-4 text-[15px] font-semibold text-[#C22E2E]">
            {serverError}
          </div>
        )}

        {duplicateEmail && (
          <div role="alert" className="mt-5 space-y-2 rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-4 text-[15px]">
            <p className="font-semibold text-[#C22E2E]">
              Email này đã đăng ký tài khoản {roleLabel}.
            </p>
            <div className="flex flex-wrap items-center gap-4 text-[14px]">
              <a
                href={`/dang-nhap?vaiTro=${role}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/dang-nhap?vaiTro=${role}`);
                }}
                className="font-bold text-[#0F241D] underline"
              >
                Đăng nhập tab {roleLabel}
              </a>
              <button
                type="button"
                onClick={() => {
                  setRole(role === 'parent' ? 'tutor' : 'parent');
                  setDuplicateEmail(false);
                }}
                className="font-bold text-[#1B5E4A] underline"
              >
                Hoặc dùng email này đăng ký thêm vai trò {peerLabel}
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
          {/* Selected Role Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setRole('parent');
                setDuplicateEmail(false);
              }}
              className={`flex items-center gap-4 rounded-xl border p-4 text-left ${
                role === 'parent'
                  ? 'border-[#C84B28] bg-[#FDF0EA]/70'
                  : 'border-[#D8DFDC] bg-white hover:bg-[#ECEFED]'
              }`}
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[#F0C4B4] bg-[#FDF0EA]">
                <Users className="h-6 w-6 text-[#C84B28]" aria-hidden="true" />
              </div>
              <div>
                <span className="block text-[16px] font-bold text-[#0F241D]">Phụ huynh / Học sinh</span>
                <span className="block text-[13px] text-[#51605A]">Đăng nhu cầu và chọn gia sư</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setRole('tutor');
                setDuplicateEmail(false);
              }}
              className={`flex items-center gap-4 rounded-xl border p-4 text-left ${
                role === 'tutor'
                  ? 'border-[#0F241D] bg-[#E8F2EE]/70'
                  : 'border-[#D8DFDC] bg-white hover:bg-[#ECEFED]'
              }`}
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[#0F241D] bg-[#0F241D]">
                <GraduationCap className="h-6 w-6 text-[#E0633C]" aria-hidden="true" />
              </div>
              <div>
                <span className="block text-[16px] font-bold text-[#0F241D]">Gia sư</span>
                <span className="block text-[13px] text-[#51605A]">Xác minh OCR và nhận lớp</span>
              </div>
            </button>
          </div>

          <div className="space-y-4 border-t border-[#D8DFDC] pt-6">
            <h2 className="text-[18px] font-bold text-[#0F241D]">
              Thông tin tài khoản {roleLabel}
            </h2>

            <div>
              <label htmlFor="reg-fullName" className="block text-[14px] font-semibold text-[#0F241D]">
                Họ và tên
              </label>
              <input
                id="reg-fullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                onBlur={(e) => handleBlur('fullName', e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
              {errors.fullName && <p className="mt-1 text-[14px] text-[#C22E2E]">{errors.fullName}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-email" className="block text-[14px] font-semibold text-[#0F241D]">
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={(e) => handleBlur('email', e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
                />
                {errors.email && <p className="mt-1 text-[14px] text-[#C22E2E]">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-[14px] font-semibold text-[#0F241D]">
                  Số điện thoại
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onBlur={(e) => handleBlur('phone', e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
                />
                <p className="mt-1 text-[14px] text-[#51605A]">
                  Số điện thoại luôn được bảo mật và không công khai trên bài đăng.
                </p>
                {errors.phone && <p className="mt-1 text-[14px] text-[#C22E2E]">{errors.phone}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-[14px] font-semibold text-[#0F241D]">
                Mật khẩu
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={(e) => handleBlur('password', e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
              <p className="mt-1 text-[14px] text-[#51605A]">
                Yêu cầu: tối thiểu 8 ký tự gồm chữ cái và chữ số.
              </p>
              {errors.password && <p className="mt-1 text-[14px] text-[#C22E2E]">{errors.password}</p>}
            </div>

            <div className="pt-2">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  id="reg-agreed"
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => {
                    setAgreed(e.target.checked);
                    if (e.target.checked) setErrors((prev) => ({ ...prev, agreed: '' }));
                  }}
                  className="mt-1 h-5 w-5 accent-[#0F241D]"
                />
                <span className="text-[15px] text-[#0F241D]">
                  Tôi đồng ý với quy trình xác minh, bảo vệ thông tin liên hệ và chính sách hoàn tiền minh bạch của TikTeach.
                </span>
              </label>
              {errors.agreed && <p className="mt-1 text-[14px] text-[#C22E2E]">{errors.agreed}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="tt-press min-h-[48px] rounded-lg bg-[#0F241D] px-7 text-[16px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
            >
              {submitting ? 'Đang tạo tài khoản…' : `Tạo tài khoản ${roleLabel}`}
            </button>
            <a
              href={`/dang-nhap?vaiTro=${role}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/dang-nhap?vaiTro=${role}`);
              }}
              className="text-[15px] font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
            >
              Đã có tài khoản {roleLabel}? Đăng nhập
            </a>
          </div>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#D8DFDC] pt-4 text-[13px] text-[#51605A]">
          <span>Bạn là điều phối viên hoặc nhân viên hệ thống?</span>
          <a
            href="/nhan-vien/dang-nhap"
            onClick={(e) => {
              e.preventDefault();
              navigate('/nhan-vien/dang-nhap');
            }}
            className="inline-flex items-center gap-1.5 font-semibold text-[#0F241D] underline underline-offset-4 hover:text-[#C84B28]"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mở Cổng Nhân viên hệ thống</span>
          </a>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * PG-05 · CỔNG KHÁCH — ĐĂNG NHẬP 2 TAB (PHỤ HUYNH & GIA SƯ)
 * ========================================================================== */
export const LoginPage: React.FC = () => {
  const { queryParams, navigate, loginAccount } = useTikTeach();
  const initialTab: 'parent' | 'tutor' =
    queryParams.get('vaiTro') === 'tutor' || queryParams.get('tab') === 'gia-su'
      ? 'tutor'
      : 'parent';

  const googleEnabled = useGoogleEnabled();
  const [activeTab, setActiveTab] = useState<'parent' | 'tutor'>(initialTab);
  const [identifier, setIdentifier] = useState(
    initialTab === 'tutor' ? 'minhkhoi.gs@example.vn' : 'lananh.ph@example.vn'
  );
  const [password, setPassword] = useState('TikTeach2026');
  const [showPw, setShowPw] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [restrictedMsg, setRestrictedMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const nextUrl = queryParams.get('tiepTuc');

  const handleTabSwitch = (tab: 'parent' | 'tutor') => {
    setActiveTab(tab);
    setErrorMsg('');
    setRestrictedMsg('');
    if (
      !identifier.trim() ||
      identifier === 'lananh.ph@example.vn' ||
      identifier === 'minhkhoi.gs@example.vn' ||
      identifier === 'ngocbich.gs@example.vn'
    ) {
      setIdentifier(tab === 'tutor' ? 'minhkhoi.gs@example.vn' : 'lananh.ph@example.vn');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setRestrictedMsg('');
    if (!identifier.trim() || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ email hoặc số điện thoại và mật khẩu.');
      return;
    }
    setSubmitting(true);
    const res = await loginAccount(identifier.trim(), password, activeTab);
    setSubmitting(false);
    if (!res.ok) {
      if (res.restrictedMsg) setRestrictedMsg(res.restrictedMsg);
      else setErrorMsg(res.error || 'Email hoặc mật khẩu chưa đúng.');
      return;
    }
    navigate(nextUrl || res.redirectTo || '/');
  };

  const tabLabel = activeTab === 'parent' ? 'Phụ huynh' : 'Gia sư';

  return (
    <div className="mx-auto max-w-[580px] px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] sm:p-8">
        <p className="tt-kicker text-[#1B5E4A]">Cổng Khách · Phụ huynh &amp; Gia sư</p>
        <h1 className="mt-1.5 text-[30px] font-bold text-[#0F241D]">Đăng nhập tài khoản</h1>
        <p className="mt-1.5 text-[14px] text-[#51605A]">
          Một địa chỉ email có thể đăng ký và đăng nhập riêng ở cả hai tab Phụ huynh và Gia sư.
        </p>

        {/* 2 Customer Role Tabs */}
        <div
          role="tablist"
          aria-label="Chọn cổng đăng nhập khách"
          className="mt-5 grid grid-cols-2 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'parent'}
            onClick={() => handleTabSwitch('parent')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-[15px] font-bold transition-colors ${
              activeTab === 'parent'
                ? 'bg-[#C84B28] text-white'
                : 'text-[#51605A] hover:text-[#0F241D]'
            }`}
          >
            <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Phụ huynh</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tutor'}
            onClick={() => handleTabSwitch('tutor')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-[15px] font-bold transition-colors ${
              activeTab === 'tutor'
                ? 'bg-[#0F241D] text-white'
                : 'text-[#51605A] hover:text-[#0F241D]'
            }`}
          >
            <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Gia sư</span>
          </button>
        </div>

        {restrictedMsg && (
          <div role="alert" className="mt-5 rounded-lg border border-[#F0C4B4] bg-[#FDF0EA] p-4 text-[15px] text-[#9A3412]">
            <p className="font-bold">Tài khoản đang bị tạm hạn chế</p>
            <p className="mt-1 text-[#0F241D]">{restrictedMsg}</p>
            <p className="mt-2 text-[14px]">
              Liên hệ bộ phận rà soát: quantri@tikteach.vn để cung cấp thông tin bổ sung.
            </p>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="mt-5 rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-4 text-[15px] text-[#C22E2E]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleLogin} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-user" className="block text-[14px] font-semibold text-[#0F241D]">
              Email hoặc số điện thoại ({tabLabel})
            </label>
            <input
              id="login-user"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>

          <div>
            <label htmlFor="login-pw" className="block text-[14px] font-semibold text-[#0F241D]">
              Mật khẩu
            </label>
            <div className="relative mt-1.5 flex items-center">
              <input
                id="login-pw"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[#D8DFDC] pl-3 pr-12 text-[16px]"
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="tt-press absolute right-1 inline-flex h-9 w-9 items-center justify-center rounded-md text-[#0F241D] hover:bg-[#ECEFED]"
              >
                {showPw ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <a
              href={`/quen-mat-khau?vaiTro=${activeTab}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/quen-mat-khau?vaiTro=${activeTab}`);
              }}
              className="text-[14px] font-semibold text-[#1B5E4A] underline-offset-4 hover:text-[#C84B28] hover:underline"
            >
              Quên mật khẩu?
            </a>
            <a
              href={`/dang-ky?vaiTro=${activeTab}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/dang-ky?vaiTro=${activeTab}`);
              }}
              className="text-[14px] font-semibold text-[#0F241D] underline-offset-4 hover:underline"
            >
              Đăng ký làm {tabLabel}
            </a>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`tt-press mt-2 min-h-[48px] w-full rounded-lg px-6 text-[16px] font-semibold text-white disabled:opacity-60 ${
              activeTab === 'parent'
                ? 'bg-[#C84B28] hover:bg-[#A33A1C]'
                : 'bg-[#0F241D] hover:bg-[#1B5E4A]'
            }`}
          >
            {submitting ? 'Đang xác thực…' : `Đăng nhập với vai trò ${tabLabel}`}
          </button>
        </form>

        {googleEnabled && (
          <a
            href={`/api/auth/google?vaiTro=${activeTab}`}
            className="mt-4 flex min-h-[48px] items-center justify-center rounded-lg border border-[#D8DFDC] font-semibold"
          >
            Tiếp tục với Google
          </a>
        )}

        {/* Customer-only Quick demo fill */}
        <div className="mt-6 border-t border-[#D8DFDC] pt-4">
          <p className="text-[14px] font-semibold text-[#51605A]">
            Tài khoản mẫu {tabLabel} (mật khẩu: TikTeach2026):
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(activeTab === 'parent'
              ? [{ label: 'Phụ huynh Lan Anh', email: 'lananh.ph@example.vn' }]
              : [
                  { label: 'Gia sư Minh Khôi', email: 'minhkhoi.gs@example.vn' },
                  { label: 'Gia sư tạm hạn chế (Ngọc Bích)', email: 'ngocbich.gs@example.vn' },
                ]
            ).map((item) => (
              <button
                key={item.email}
                type="button"
                onClick={() => {
                  setIdentifier(item.email);
                  setPassword('TikTeach2026');
                  setErrorMsg('');
                  setRestrictedMsg('');
                }}
                className="tt-press min-h-[38px] rounded-lg border border-[#D8DFDC] bg-[#ECEFED] px-3.5 text-[14px] font-medium text-[#0F241D] hover:border-[#C84B28] hover:bg-[#FDF0EA]"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dedicated Staff Portal Link */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#D8DFDC] pt-4 text-[13px] text-[#51605A]">
          <span>Cổng Nhân viên vận hành &amp; kiểm duyệt:</span>
          <a
            href="/nhan-vien/dang-nhap"
            onClick={(e) => {
              e.preventDefault();
              navigate('/nhan-vien/dang-nhap');
            }}
            className="inline-flex items-center gap-1.5 font-semibold text-[#0F241D] underline underline-offset-4 hover:text-[#C84B28]"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đăng nhập Nhân viên hệ thống</span>
          </a>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * PG-05B · CỔNG NHÂN VIÊN HỆ THỐNG (RIÊNG BIỆT VỚI CỔNG KHÁCH)
 * ========================================================================== */
export const StaffPortalLoginPage: React.FC<{ redirectTo?: string }> = ({ redirectTo }) => {
  const { navigate, loginAccount } = useTikTeach();
  const [identifier, setIdentifier] = useState('quantri@tikteach.vn');
  const [password, setPassword] = useState('TikTeach2026');
  const [showPw, setShowPw] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!identifier.trim() || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ email nhân viên và mật khẩu.');
      return;
    }
    setSubmitting(true);
    const res = await loginAccount(identifier.trim(), password, 'admin');
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Tài khoản hoặc mật khẩu nhân viên chưa đúng.');
      return;
    }
    navigate(redirectTo || res.redirectTo || '/quan-tri');
  };

  return (
    <div className="mx-auto max-w-[540px] px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-[#0F241D]/25 bg-white p-6 shadow-[var(--shadow-surface)] sm:p-8">
        <div className="flex items-center gap-2 text-[#C84B28]">
          <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="tt-kicker text-[#C84B28]">Cổng 1 · Nội bộ hệ thống</span>
        </div>
        <h1 className="mt-2 text-[30px] font-bold text-[#0F241D]">Cổng Nhân viên hệ thống</h1>
        <p className="mt-1.5 text-[15px] text-[#51605A]">
          Dành riêng cho nhân viên vận hành, kiểm duyệt bài đăng, đối chiếu CCCD OCR và xử lý sau dạy thử.
        </p>

        {errorMsg && (
          <div role="alert" className="mt-5 rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-4 text-[15px] text-[#C22E2E]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleStaffLogin} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="staff-user" className="block text-[14px] font-semibold text-[#0F241D]">
              Email công vụ nhân viên
            </label>
            <input
              id="staff-user"
              type="email"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
            />
          </div>

          <div>
            <label htmlFor="staff-pw" className="block text-[14px] font-semibold text-[#0F241D]">
              Mật khẩu
            </label>
            <div className="relative mt-1.5 flex items-center">
              <input
                id="staff-pw"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[#D8DFDC] pl-3 pr-12 text-[16px]"
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="tt-press absolute right-1 inline-flex h-9 w-9 items-center justify-center rounded-md text-[#0F241D] hover:bg-[#ECEFED]"
              >
                {showPw ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <a
              href="/quen-mat-khau?vaiTro=admin"
              onClick={(e) => {
                e.preventDefault();
                navigate('/quen-mat-khau?vaiTro=admin');
              }}
              className="text-[14px] font-semibold text-[#1B5E4A] underline-offset-4 hover:text-[#C84B28] hover:underline"
            >
              Quên mật khẩu nhân viên?
            </a>
            <button
              type="button"
              onClick={() => {
                setIdentifier('quantri@tikteach.vn');
                setPassword('TikTeach2026');
                setErrorMsg('');
              }}
              className="text-[13px] font-semibold text-[#51605A] underline-offset-4 hover:text-[#0F241D] hover:underline"
            >
              Điền tài khoản mẫu
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="tt-press mt-2 min-h-[48px] w-full rounded-lg bg-[#0F241D] px-6 text-[16px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
          >
            {submitting ? 'Đang xác thực nhân viên…' : 'Vào bàn làm việc nhân viên'}
          </button>
        </form>

        <div className="mt-6 border-t border-[#D8DFDC] pt-4 text-[14px]">
          <a
            href="/dang-nhap"
            onClick={(e) => {
              e.preventDefault();
              navigate('/dang-nhap');
            }}
            className="font-semibold text-[#1B5E4A] underline underline-offset-4 hover:text-[#C84B28]"
          >
            ← Quay lại Cổng Khách (Phụ huynh &amp; Gia sư)
          </a>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * PG-06 · QUÊN VÀ ĐẶT LẠI MẬT KHẨU (MÃ OTP THỰC TẾ 15 PHÚT)
 * ========================================================================== */
export const ForgotPasswordPage: React.FC = () => {
  const { queryParams, navigate, forgotPasswordRequest, resetPasswordWithOtp } = useTikTeach();
  const qRole = queryParams.get('vaiTro');
  const initialRole: 'auto' | 'parent' | 'tutor' | 'admin' =
    qRole === 'parent' || qRole === 'tutor' || qRole === 'admin' ? qRole : 'auto';

  const [step, setStep] = useState<'request' | 'reset' | 'expired' | 'done'>('request');
  const [targetRole, setTargetRole] = useState<'auto' | 'parent' | 'tutor' | 'admin'>(initialRole);
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [previewInboxOtp, setPreviewInboxOtp] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!expiresAt || step !== 'reset') return;
    const tick = () => {
      const remain = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(remain);
      if (remain === 0) {
        setStep('expired');
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt, step]);

  const formatMmSs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const roleArg = targetRole;

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Vui lòng nhập email hợp lệ.');
      return;
    }
    setError('');
    setSubmitting(true);
    const res = await forgotPasswordRequest(email.trim(), roleArg);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Không thể gửi mã đặt lại mật khẩu.');
      return;
    }
    setStatusMessage(
      res.message || 'Nếu email tồn tại trong hệ thống, mã OTP 6 chữ số đã được tạo (hiệu lực 15 phút).'
    );
    setPreviewInboxOtp(res.previewInboxOtp || '');
    setExpiresAt(res.expiresAt || new Date(Date.now() + 15 * 60 * 1000).toISOString());
    setOtpCode('');
    setStep('reset');
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError('Vui lòng nhập đủ 6 chữ số mã OTP.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError('Mật khẩu mới cần tối thiểu 8 ký tự gồm cả chữ cái và chữ số.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận chưa trùng khớp.');
      return;
    }
    setError('');
    setSubmitting(true);
    const res = await resetPasswordWithOtp({
      email: email.trim(),
      code: otpCode.trim(),
      newPassword,
      role: roleArg,
    });
    setSubmitting(false);
    if (!res.ok) {
      if (res.expired) {
        setStep('expired');
        return;
      }
      setError(res.error || 'Mã OTP không đúng hoặc đã hết hạn.');
      return;
    }
    setStep('done');
  };

  const loginReturnPath =
    targetRole === 'admin'
      ? '/nhan-vien/dang-nhap'
      : targetRole === 'tutor'
      ? '/dang-nhap?vaiTro=tutor'
      : '/dang-nhap';

  return (
    <div className="mx-auto max-w-[540px] px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-[#D8DFDC] bg-white p-6 shadow-[var(--shadow-surface)] sm:p-8">
        <p className="tt-kicker text-[#1B5E4A]">TikTeach Demo</p>
        <h1 className="text-[32px] font-bold text-[#0F241D]">Khôi phục mật khẩu</h1>

        {step === 'request' && (
          <form onSubmit={handleRequestOtp} className="mt-5 space-y-4">
            <p className="text-[16px] text-[#51605A]">
              Nhập email của tài khoản thử. Nếu tài khoản tồn tại và kênh email đã sẵn sàng, hệ thống sẽ gửi mã 6 chữ số có hiệu lực trong 15 phút.
            </p>
            <div>
              <label htmlFor="fp-role" className="block text-[14px] font-semibold text-[#0F241D]">
                Vai trò tài khoản cần khôi phục
              </label>
              <select
                id="fp-role"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value as typeof targetRole)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 text-[15px] font-medium"
              >
                <option value="auto">Tất cả vai trò dùng chung email (Khách)</option>
                <option value="parent">Phụ huynh</option>
                <option value="tutor">Gia sư</option>
                <option value="admin">Nhân viên hệ thống</option>
              </select>
            </div>
            <div>
              <label htmlFor="fp-email" className="block text-[14px] font-semibold text-[#0F241D]">
                Email tài khoản
              </label>
              <input
                id="fp-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
              {error && <p className="mt-1 text-[14px] text-[#C22E2E]">{error}</p>}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
            >
              {submitting ? 'Đang gửi mã OTP…' : 'Gửi mã OTP đặt lại'}
            </button>
          </form>
        )}

        {step === 'expired' && (
          <div className="mt-5 space-y-4">
            <div role="alert" className="rounded-lg border border-[#C22E2E]/40 bg-[#FDECEC] p-4 text-[15px] text-[#0F241D]">
              <p className="font-bold text-[#C22E2E]">Mã xác thực đặt lại mật khẩu đã hết hạn</p>
              <p className="mt-1">
                Vì lý do bảo mật, mã OTP chỉ có hiệu lực trong 15 phút và tối đa 5 lần nhập sai. Vui lòng yêu cầu mã mới.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setError('');
                setStep('request');
              }}
              className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
            >
              Yêu cầu mã OTP mới
            </button>
          </div>
        )}

        {step === 'reset' && (
          <form onSubmit={handleResetSubmit} className="mt-5 space-y-4">
            <div role="status" className="rounded-lg border border-[#C1DBD1] bg-[#E8F2EE]/60 p-4 text-[14px] text-[#0F241D]">
              <p className="font-semibold">{statusMessage}</p>
              {secondsLeft > 0 && (
                <p className="mt-1 font-mono-tabular font-bold text-[#1B5E4A]">
                  Thời gian hiệu lực còn lại: {formatMmSs(secondsLeft)}
                </p>
              )}
            </div>

            {previewInboxOtp && (
              <div className="rounded-lg border border-[#235699]/40 bg-[#EBF2FB] p-3.5 text-[14px] text-[#0F241D]">
                <span className="font-semibold text-[#235699]">Mã OTP đã tạo: </span>
                <span>Dành cho {email}: </span>
                <strong className="font-mono-tabular text-[17px] tracking-widest">{previewInboxOtp}</strong>
              </div>
            )}

            <div>
              <label htmlFor="fp-otp" className="block text-[14px] font-semibold text-[#0F241D]">
                Mã OTP 6 chữ số
              </label>
              <input
                id="fp-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-center text-[20px] font-bold tracking-[0.3em]"
              />
            </div>

            <div>
              <label htmlFor="fp-newpw" className="block text-[14px] font-semibold text-[#0F241D]">
                Mật khẩu mới
              </label>
              <input
                id="fp-newpw"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
              <p className="mt-1 text-[14px] text-[#51605A]">Tối thiểu 8 ký tự gồm chữ cái và chữ số.</p>
            </div>
            <div>
              <label htmlFor="fp-confirmpw" className="block text-[14px] font-semibold text-[#0F241D]">
                Nhập lại mật khẩu mới
              </label>
              <input
                id="fp-confirmpw"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
              />
            </div>
            {error && <p className="text-[14px] font-semibold text-[#C22E2E]">{error}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A] disabled:opacity-60"
              >
                {submitting ? 'Đang cập nhật…' : 'Cập nhật mật khẩu mới'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('request');
                }}
                className="text-[14px] font-semibold text-[#1B5E4A] underline underline-offset-4"
              >
                Đổi email / gửi lại
              </button>
            </div>
          </form>
        )}

        {step === 'done' && (
          <div className="mt-5 space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-[#235699]/40 bg-[#EBF2FB] p-4 text-[#235699]">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="text-[16px] font-medium">
                Đã cập nhật mật khẩu mới thành công. Bạn có thể đăng nhập lại ngay bây giờ.
              </p>
            </div>
            <a
              href={loginReturnPath}
              onClick={(e) => {
                e.preventDefault();
                navigate(loginReturnPath);
              }}
              className="tt-press inline-flex min-h-[44px] items-center rounded-lg bg-[#0F241D] px-6 text-[15px] font-semibold text-white hover:bg-[#1B5E4A]"
            >
              Đi tới trang Đăng nhập
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
