import React, { useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  PlusCircle,
  Scale,
  ScrollText,
  Search,
  Settings,
  Sliders,
  Star,
  User,
  Users,
  X,
} from 'lucide-react';
import { useTikTeach } from '../../store/TikTeachContext';
import { usePageTransition, useScrollProgressBar } from '../../utils/gsapAnimations';
import { Breadcrumbs } from '../ui/SharedUI';

export type ShellVariant = 'public' | 'parent' | 'tutor' | 'admin';

interface AppShellProps {
  shell: ShellVariant;
  pageTitle: string;
  breadcrumbs?: { label: string; to?: string }[];
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  shell,
  pageTitle,
  breadcrumbs,
  children,
}) => {
  const { state, currentPath, navigate, logout, liveMessage } = useTikTeach();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  useScrollProgressBar(progressBarRef, [currentPath, shell]);
  usePageTransition(mainRef, `${shell}:${currentPath}`);

  const unreadCount = state.notifications.filter(
    (n) =>
      !n.read &&
      (state.currentRole === 'guest' ? false : n.targetRole === state.currentRole)
  ).length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/lop-hoc?tuKhoa=${encodeURIComponent(q)}` : '/lop-hoc');
    setMobileMenuOpen(false);
  };

  const navLinkClass = (target: string) => {
    const active = currentPath === target || (target !== '/' && currentPath.startsWith(target));
    return `whitespace-nowrap shrink-0 text-[15px] font-semibold py-2 border-b-2 ${
      active
        ? 'border-[#C84B28] text-[#0F241D]'
        : 'border-transparent text-[#51605A] hover:text-[#0F241D]'
    }`;
  };

  const renderLink = (to: string, label: string, onClickExtra?: () => void) => (
    <a
      href={to}
      aria-current={currentPath === to ? 'page' : undefined}
      onClick={(e) => {
        e.preventDefault();
        navigate(to);
        onClickExtra?.();
      }}
      className={navLinkClass(to)}
    >
      {label}
    </a>
  );

  // ADMIN SHELL
  if (shell === 'admin') {
    const adminItems = [
      { to: '/quan-tri', label: 'Tổng quan', icon: LayoutDashboard },
      { to: '/quan-tri/bai-dang', label: 'Duyệt bài', icon: FileCheck2 },
      { to: '/quan-tri/ho-so', label: 'Duyệt hồ sơ', icon: ClipboardCheck },
      { to: '/quan-tri/sau-day-thu', label: 'Sau dạy thử', icon: Scale },
      { to: '/quan-tri/giao-dich', label: 'Giao dịch', icon: CreditCard },
      { to: '/quan-tri/khieu-nai', label: 'Khiếu nại', icon: MessageSquareWarning },
      { to: '/quan-tri/tai-khoan', label: 'Tài khoản', icon: Users },
      { to: '/quan-tri/bao-cao', label: 'Báo cáo', icon: FileText },
      { to: '/quan-tri/nhat-ky', label: 'Nhật ký', icon: ScrollText },
      { to: '/quan-tri/cau-hinh', label: 'Cấu hình', icon: Sliders },
    ];

    return (
      <div className="min-h-screen bg-[#F6F8F7] text-[#0F241D]">
        <div aria-live="polite" className="sr-only">
          {liveMessage}
        </div>

        {/* Admin Top Header */}
        <header className="sticky top-0 z-30 border-b border-[#D8DFDC] bg-white">
          <div
            ref={progressBarRef}
            aria-hidden="true"
            className="h-[2.5px] w-full bg-gradient-to-r from-[#1B5E4A] via-[#C84B28] to-[#235699]"
          />
          <div className="flex items-center justify-between gap-4 px-4 py-3 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Đóng danh mục quản trị' : 'Mở danh mục quản trị'}
              aria-expanded={mobileMenuOpen}
              className="tt-press inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#D8DFDC] text-[#0F241D] hover:bg-[#ECEFED] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
            <a
              href="/"
              translate="no"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="font-display whitespace-nowrap shrink-0 text-[24px] font-bold tracking-tight text-[#0F241D]"
            >
              TikTeach
            </a>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/thong-bao"
              onClick={(e) => {
                e.preventDefault();
                navigate('/thong-bao');
              }}
              className="tt-press inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#D8DFDC] px-3.5 text-[14px] font-semibold text-[#0F241D] hover:border-[#C84B28]/45 hover:bg-[#FDF0EA]/60"
            >
              <Bell className="h-4 w-4 shrink-0 text-[#C84B28]" aria-hidden="true" />
              <span>Thông báo</span>
              <span className="font-mono-tabular font-bold text-[#1B5E4A]" aria-live="polite">
                ({unreadCount})
              </span>
            </a>
            <button
              type="button"
              onClick={logout}
              className="tt-press inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#D8DFDC] px-4 text-[14px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED]"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
          </div>
        </header>

        <div className="mx-auto flex max-w-[1440px]">
          {/* Sidebar */}
          <aside
            className={`${
              mobileMenuOpen ? 'fixed inset-y-0 left-0 top-[69px] z-20 block w-[260px]' : 'hidden'
            } shrink-0 border-r border-[#D8DFDC] bg-white lg:static lg:block lg:w-[250px]`}
          >
            <nav aria-label="Điều hướng quản trị viên" className="flex flex-col gap-1 p-3.5">
              {adminItems.map((item) => {
                const Icon = item.icon;
                const active = currentPath === item.to;
                return (
                  <a
                    key={item.to}
                    href={item.to}
                    aria-current={active ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(item.to);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3.5 text-[15px] font-semibold ${
                      active
                        ? 'bg-[#0F241D] text-white shadow-xs'
                        : 'text-[#0F241D] hover:bg-[#ECEFED]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#E0633C]' : ''}`} aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </a>
                );
              })}
            </nav>
          </aside>

          {/* Main Admin Workspace */}
          <main ref={mainRef} className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
            <Breadcrumbs
              items={
                breadcrumbs || [
                  { label: 'Quản trị', to: '/quan-tri' },
                  { label: pageTitle },
                ]
              }
            />
            {children}
          </main>
        </div>
      </div>
    );
  }

  // PUBLIC / PARENT / TUTOR SHELLS
  const isParent = shell === 'parent';
  const isTutor = shell === 'tutor';

  return (
    <div className={`min-h-screen flex flex-col ${currentPath === '/' ? 'bg-white' : 'bg-[#F6F8F7]'}`}>
      <div aria-live="polite" className="sr-only">
        {liveMessage}
      </div>

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#D8DFDC] bg-white/95 backdrop-blur-xs">
        <div
          ref={progressBarRef}
          aria-hidden="true"
          className="h-[2.5px] w-full bg-gradient-to-r from-[#1B5E4A] via-[#C84B28] to-[#235699]"
        />
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-6 px-4 py-3 sm:px-6">
          {/* Zone 1: Wordmark */}
          <a
            href="/"
            translate="no"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="font-display whitespace-nowrap shrink-0 text-[26px] font-bold tracking-tight text-[#0F241D]"
          >
            TikTeach
          </a>

          {/* Zone 2: Navigation links */}
          {shell === 'public' && (
            <nav aria-label="Điều hướng công khai" className="hidden items-center gap-6 md:flex">
              {renderLink('/lop-hoc', 'Tìm lớp')}
              {renderLink('/phu-huynh/bai-dang', 'Phụ huynh')}
              {renderLink('/gia-su/lop-cua-toi', 'Gia sư')}
              <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                <label htmlFor="public-header-search" className="sr-only">
                  Tìm kiếm lớp học theo môn hoặc khu vực
                </label>
                <input
                  id="public-header-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm môn, quận..."
                  className="h-[40px] w-44 rounded-lg border border-[#D8DFDC] bg-[#ECEFED] pl-3.5 pr-10 text-[14px] text-[#0F241D] placeholder:text-[#51605A] focus:border-[#1B5E4A] focus:bg-white lg:w-56"
                />
                <button
                  type="submit"
                  aria-label="Tìm kiếm lớp học"
                  className="tt-press absolute right-1 inline-flex h-8 w-8 items-center justify-center rounded-md text-[#0F241D] hover:bg-[#FDF0EA] hover:text-[#C84B28]"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </nav>
          )}

          {isParent && (
            <nav aria-label="Điều hướng phụ huynh" className="hidden items-center gap-6 md:flex">
              {renderLink('/phu-huynh/bai-dang', 'Bài đăng của tôi')}
              {renderLink('/phu-huynh/dang-bai', 'Đăng nhu cầu')}
              {renderLink('/danh-gia', 'Đánh giá')}
              {renderLink('/khieu-nai', 'Khiếu nại')}
            </nav>
          )}

          {isTutor && (
            <nav aria-label="Điều hướng gia sư" className="hidden items-center gap-5 lg:flex">
              {renderLink('/lop-hoc', 'Tìm lớp')}
              {renderLink('/gia-su/lop-cua-toi', 'Lớp của tôi')}
              {renderLink('/gia-su/giao-dich', 'Giao dịch')}
              {renderLink('/gia-su/ho-so', 'Hồ sơ')}
              {renderLink('/danh-gia', 'Uy tín')}
            </nav>
          )}

          {/* Zone 3: Actions */}
          <div className="flex items-center gap-3 shrink-0">
            {shell === 'public' ? (
              <>
                <a
                  href="/dang-nhap"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/dang-nhap');
                  }}
                  className="tt-press hidden min-h-[42px] items-center whitespace-nowrap rounded-lg border border-[#D8DFDC] bg-white px-4 text-[14px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED] sm:inline-flex"
                >
                  Đăng nhập
                </a>
                <a
                  href="/dang-ky"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/dang-ky');
                  }}
                  className="tt-press inline-flex min-h-[42px] items-center whitespace-nowrap rounded-lg bg-[#0F241D] px-5 text-[14px] font-semibold text-white hover:bg-[#1B5E4A]"
                >
                  Đăng ký
                </a>
              </>
            ) : (
              <>
                <a
                  href="/thong-bao"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/thong-bao');
                  }}
                  className="tt-press inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#D8DFDC] px-3.5 text-[14px] font-semibold text-[#0F241D] hover:border-[#C84B28]/45 hover:bg-[#FDF0EA]/60"
                >
                  <Bell className="h-4 w-4 shrink-0 text-[#C84B28]" aria-hidden="true" />
                  <span className="hidden sm:inline">Thông báo</span>
                  <span className="font-mono-tabular font-bold text-[#1B5E4A]" aria-live="polite">
                    {unreadCount}
                  </span>
                </a>
                <a
                  href="/cai-dat"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/cai-dat');
                  }}
                  className="tt-press hidden min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#D8DFDC] px-4 text-[14px] font-semibold text-[#0F241D] hover:border-[#0F241D] hover:bg-[#ECEFED] sm:inline-flex"
                >
                  <User className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Tài khoản</span>
                </a>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
              className="tt-press inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#D8DFDC] px-3.5 text-[14px] font-semibold text-[#0F241D] hover:bg-[#ECEFED] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
              <span>Menu</span>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="tt-popover-in border-t border-[#D8DFDC] bg-white px-4 py-4 md:hidden">
            {shell === 'public' && (
              <form onSubmit={handleSearchSubmit} className="mb-4 flex gap-2">
                <label htmlFor="mobile-search" className="sr-only">
                  Tìm kiếm lớp học
                </label>
                <input
                  id="mobile-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm môn, cấp lớp, quận..."
                  className="min-h-[44px] flex-1 rounded-lg border border-[#D8DFDC] px-3 text-[16px]"
                />
                <button
                  type="submit"
                  className="tt-press min-h-[44px] rounded-lg bg-[#0F241D] px-4 text-[14px] font-semibold text-white"
                >
                  Tìm
                </button>
              </form>
            )}
            <nav aria-label="Menu di động" className="flex flex-col gap-2">
              {shell === 'public' && (
                <>
                  {renderLink('/lop-hoc', 'Tìm lớp', () => setMobileMenuOpen(false))}
                  {renderLink('/phu-huynh/bai-dang', 'Dành cho Phụ huynh', () => setMobileMenuOpen(false))}
                  {renderLink('/gia-su/lop-cua-toi', 'Dành cho Gia sư', () => setMobileMenuOpen(false))}
                  {renderLink('/dang-nhap', 'Đăng nhập', () => setMobileMenuOpen(false))}
                </>
              )}
              {isParent && (
                <>
                  {renderLink('/phu-huynh/bai-dang', 'Bài đăng của tôi', () => setMobileMenuOpen(false))}
                  {renderLink('/phu-huynh/dang-bai', 'Đăng nhu cầu', () => setMobileMenuOpen(false))}
                  {renderLink('/danh-gia', 'Đánh giá & Uy tín', () => setMobileMenuOpen(false))}
                  {renderLink('/khieu-nai', 'Khiếu nại', () => setMobileMenuOpen(false))}
                  {renderLink('/cai-dat', 'Cài đặt tài khoản', () => setMobileMenuOpen(false))}
                </>
              )}
              {isTutor && (
                <>
                  {renderLink('/lop-hoc', 'Tìm lớp', () => setMobileMenuOpen(false))}
                  {renderLink('/gia-su/lop-cua-toi', 'Lớp của tôi', () => setMobileMenuOpen(false))}
                  {renderLink('/gia-su/giao-dich', 'Giao dịch', () => setMobileMenuOpen(false))}
                  {renderLink('/gia-su/ho-so', 'Hồ sơ gia sư', () => setMobileMenuOpen(false))}
                  {renderLink('/gia-su/xac-minh', 'Xác minh OCR', () => setMobileMenuOpen(false))}
                  {renderLink('/khieu-nai', 'Khiếu nại', () => setMobileMenuOpen(false))}
                  {renderLink('/cai-dat', 'Cài đặt tài khoản', () => setMobileMenuOpen(false))}
                </>
              )}
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main ref={mainRef} className={`flex-1 ${isParent || isTutor ? 'pb-20 md:pb-12' : ''}`}>
        {breadcrumbs && breadcrumbs.length >= 3 && (
          <div className="mx-auto max-w-[1280px] px-4 pt-6 sm:px-6">
            <Breadcrumbs items={breadcrumbs} />
          </div>
        )}
        {children}
      </main>

      {/* Mobile Bottom Tab Bar (<= 5 items) */}
      {(isParent || isTutor) && (
        <nav
          aria-label="Thanh điều hướng nhanh di động"
          className="fixed bottom-0 left-0 right-0 z-20 flex border-t border-[#D8DFDC] bg-white md:hidden"
        >
          {(isParent
            ? [
                { to: '/phu-huynh/bai-dang', label: 'Bài đăng', icon: BookOpen },
                { to: '/phu-huynh/dang-bai', label: 'Đăng bài', icon: PlusCircle },
                { to: '/thong-bao', label: 'Thông báo', icon: Bell },
                { to: '/danh-gia', label: 'Đánh giá', icon: Star },
                { to: '/cai-dat', label: 'Tài khoản', icon: Settings },
              ]
            : [
                { to: '/lop-hoc', label: 'Tìm lớp', icon: Search },
                { to: '/gia-su/lop-cua-toi', label: 'Lớp tôi', icon: BookOpen },
                { to: '/gia-su/giao-dich', label: 'Giao dịch', icon: CreditCard },
                { to: '/gia-su/ho-so', label: 'Hồ sơ', icon: User },
                { to: '/thong-bao', label: 'Thông báo', icon: Bell },
              ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = currentPath === tab.to;
            return (
              <a
                key={tab.to}
                href={tab.to}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(tab.to);
                }}
                className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[12px] font-semibold ${
                  active ? 'text-[#0F241D] bg-[#FDF0EA]/70' : 'text-[#51605A]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#C84B28]' : ''}`} aria-hidden="true" />
                <span className="truncate">{tab.label}</span>
              </a>
            );
          })}
        </nav>
      )}

      {/* Dark Footer */}
      <footer className="border-t-2 border-[#E0633C] bg-[#0F241D] text-white">
        <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6">
          <div className="grid gap-8 md:grid-cols-4">
            <div>
              <p translate="no" className="font-display text-[30px] font-bold tracking-tight">
                TikTeach
              </p>
              <p className="tt-caption mt-3 text-[#BAC4C0]">
                Kết nối phụ huynh và gia sư xác minh căn cước, đồng hành từ lúc tìm lớp đến buổi học chính thức.
              </p>
            </div>
            <div>
              <h2 className="text-[14px] font-bold text-white">Dành cho Phụ huynh</h2>
              <ul className="mt-3 space-y-2 text-[14px] text-[#BAC4C0]">
                <li>
                  <a href="/phu-huynh/dang-bai" onClick={(e) => { e.preventDefault(); navigate('/phu-huynh/dang-bai'); }} className="hover:text-white">
                    Đăng nhu cầu tìm gia sư
                  </a>
                </li>
                <li>
                  <a href="/phu-huynh/bai-dang" onClick={(e) => { e.preventDefault(); navigate('/phu-huynh/bai-dang'); }} className="hover:text-white">
                    Quản lý bài đăng
                  </a>
                </li>
                <li>
                  <a href="/khieu-nai" onClick={(e) => { e.preventDefault(); navigate('/khieu-nai'); }} className="hover:text-white">
                    Gửi khiếu nại và bảo vệ quyền lợi
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h2 className="text-[14px] font-bold text-white">Dành cho Gia sư</h2>
              <ul className="mt-3 space-y-2 text-[14px] text-[#BAC4C0]">
                <li>
                  <a href="/lop-hoc" onClick={(e) => { e.preventDefault(); navigate('/lop-hoc'); }} className="hover:text-white">
                    Tìm lớp đang tuyển
                  </a>
                </li>
                <li>
                  <a href="/gia-su/ho-so" onClick={(e) => { e.preventDefault(); navigate('/gia-su/ho-so'); }} className="hover:text-white">
                    Hoàn thiện hồ sơ gia sư
                  </a>
                </li>
                <li>
                  <a href="/gia-su/xac-minh" onClick={(e) => { e.preventDefault(); navigate('/gia-su/xac-minh'); }} className="hover:text-white">
                    Xác minh căn cước OCR
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h2 className="text-[14px] font-bold text-white">Hỗ trợ &amp; Điều hướng</h2>
              <ul className="mt-3 space-y-2 text-[14px] text-[#BAC4C0]">
                <li>
                  <a href="/quan-tri" onClick={(e) => { e.preventDefault(); navigate('/quan-tri'); }} className="hover:text-white">
                    Bảng điều khiển quản trị
                  </a>
                </li>
                <li>
                  <a href="/bao-tri" onClick={(e) => { e.preventDefault(); navigate('/bao-tri'); }} className="hover:text-white">
                    Trạng thái hệ thống
                  </a>
                </li>
                <li>
                  <a href="/" onClick={(e) => { e.preventDefault(); navigate('/'); }} className="inline-flex items-center gap-1.5 hover:text-white">
                    <Home className="h-4 w-4" aria-hidden="true" />
                    <span>Trang chủ</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-10 border-t border-white/15 pt-6 text-[14px] text-[#BAC4C0]">
            © 2026 <span translate="no">TikTeach</span>. Minh bạch từ bước đăng nhu cầu đến buổi học chính thức.
          </div>
        </div>
      </footer>
    </div>
  );
};
