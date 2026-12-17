import { EditorialClassDetailPage } from './pages/detail/EditorialClassDetailPage';
import React from 'react';
import { EditorialShortlistDrawer } from './components/EditorialShortlistDrawer';
import {
  EditorialClassCatalogPage,
  EditorialHomePage,
  EditorialShell,
  ShellVariant,
} from './pages/menu/EditorialEditionPages';
import {
  EditorialContactPage,
  EditorialJournalPage,
  EditorialProcessPage,
  EditorialTutorProfilePage,
  EditorialTutorsDirectoryPage,
} from './pages/menu/EditorialPagesExtended';
import {
  AdminAccountsPage,
  AdminAuditLogsPage,
  AdminConfigPage,
  AdminDashboardPage,
  AdminDisputesPage,
  AdminModeratePostsPage,
  AdminOcrReviewPage,
  AdminPostTrialSettlePage,
  AdminReportsPage,
  AdminTransactionsPage,
} from './pages/workspace/admin/AdminPages';
import { ParentCreatePostPage } from './pages/workspace/parent/create-post';
import { ParentMyPostsPage } from './pages/workspace/parent/my-posts';
import { ParentPostDetailPage } from './pages/workspace/parent/post-detail';
import { ParentTrialSchedulePage } from './pages/workspace/parent/trial-schedule';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  StaffPortalLoginPage,
} from './pages/auth/PublicPages';
import {
  AccountSettingsPage,
  ClassMessagingPage,
  DisputesPage,
  NotificationsPage,
  PostTrialConfirmationPage,
  RatingsAndReputationPage,
  SystemStatusErrorPage,
} from './pages/shared/SharedWorkflowPages';
import {
  TutorMyClassesPage,
  TutorOcrVerificationPage,
  TutorPaymentPage,
  TutorProfileEditPage,
  TutorTransactionsPage,
  TutorTrialAndLogPage,
} from './pages/workspace/tutor/TutorPages';
import { TikTeachProvider, useTikTeach } from './store/TikTeachContext';

import type { ClassPosting, TikTeachState } from './types/tikteach';
import { isClassParticipant } from './utils/classAccess';

function classWorkspacePage(state: TikTeachState, classId: string, render: (cls: ClassPosting) => React.ReactNode, role?: 'parent' | 'tutor') {
  const cls = state.classes.find((item) => item.id === classId && isClassParticipant(state, item));
  if (!cls || (role && state.currentRole !== role)) {
    return <p role="status" className="mx-auto max-w-[960px] px-6 py-10">Không tìm thấy lớp hoặc bạn không có quyền xem lớp này.</p>;
  }
  return render(cls);
}

interface RouteMatch {
  shell: ShellVariant;
  pageTitle: string;
  breadcrumbs?: { label: string; to?: string }[];
  node: React.ReactNode;
  isWorkspaceRoute?: boolean;
  hideMobileBottomTabs?: boolean;
}

const TikTeachRouter: React.FC = () => {
  const { state, currentPath } = useTikTeach();

  const roleShell: ShellVariant =
    state.currentRole === 'parent'
      ? 'parent'
      : state.currentRole === 'tutor'
      ? 'tutor'
      : state.currentRole === 'admin'
      ? 'admin'
      : 'public';

  const resolveRoute = (): RouteMatch => {
    // Tuyến đường trực tiếp
    if (currentPath === '/an-pham' || currentPath === '/' || currentPath === '') {
      return {
        shell: 'public',
        pageTitle: 'Trang chủ',
        node: <EditorialHomePage />,
      };
    }
    if (currentPath === '/an-pham/lop-hoc' || currentPath === '/lop-hoc') {
      return {
        shell: state.currentRole === 'tutor' ? 'tutor' : 'public',
        pageTitle: 'Tìm lớp học',
        node: <EditorialClassCatalogPage />,
      };
    }
    const editorialDetailMatch = currentPath.match(/^\/an-pham\/lop\/([^/]+)$/);
    if (editorialDetailMatch) {
      return {
        shell: state.currentRole === 'tutor' ? 'tutor' : roleShell,
        pageTitle: 'Chi tiết lớp học',
        node: <EditorialClassDetailPage classId={editorialDetailMatch[1]} />,
        hideMobileBottomTabs: true,
      };
    }

    if (currentPath === '/doi-ngu-gia-su' || currentPath === '/an-pham/gia-su') {
      return {
        shell: 'public',
        pageTitle: 'Danh sách gia sư',
        node: <EditorialTutorsDirectoryPage />,
      };
    }
    if (currentPath === '/quy-trinh' || currentPath === '/an-pham/quy-trinh') {
      return {
        shell: 'public',
        pageTitle: 'Quy trình & Tiêu chuẩn kiểm duyệt',
        node: <EditorialProcessPage />,
      };
    }
    if (currentPath === '/tap-chi' || currentPath === '/an-pham/tap-chi') {
      return {
        shell: 'public',
        pageTitle: 'Kinh nghiệm dạy & học',
        node: <EditorialJournalPage />,
      };
    }
    if (currentPath === '/van-phong' || currentPath === '/an-pham/van-phong') {
      return {
        shell: 'public',
        pageTitle: 'Hỗ trợ & Liên hệ',
        node: <EditorialContactPage />,
      };
    }

    // PG-03: Hồ sơ gia sư công khai (/gia-su/:id)
    const publicTutorMatch = currentPath.match(/^\/gia-su\/([^/]+)$/);
    if (
      publicTutorMatch &&
      !['ho-so', 'xac-minh', 'lop-cua-toi', 'giao-dich'].includes(publicTutorMatch[1])
    ) {
      return {
        shell: roleShell,
        pageTitle: 'Hồ sơ gia sư',
        breadcrumbs: [
          { label: 'Trang chủ', to: '/' },
          { label: 'Đội ngũ gia sư', to: '/doi-ngu-gia-su' },
          { label: 'Hồ sơ gia sư' },
        ],
        node: <EditorialTutorProfilePage tutorId={publicTutorMatch[1]} />,
      };
    }

    // PG-04, PG-05, PG-06
    if (currentPath === '/dang-ky') {
      return { shell: 'public', pageTitle: 'Đăng ký tài khoản', node: <RegisterPage /> };
    }
    if (currentPath === '/dang-nhap') {
      return { shell: 'public', pageTitle: 'Đăng nhập Cổng Khách', node: <LoginPage /> };
    }
    if (currentPath === '/nhan-vien/dang-nhap') {
      return {
        shell: 'public',
        pageTitle: 'Cổng Nhân viên hệ thống',
        node: <StaffPortalLoginPage />,
      };
    }
    if (currentPath === '/quen-mat-khau') {
      return { shell: 'public', pageTitle: 'Quên mật khẩu', node: <ForgotPasswordPage /> };
    }

    // PG-07: Cài đặt tài khoản
    if (currentPath === '/cai-dat') {
      return {
        shell: roleShell === 'public' ? 'parent' : roleShell,
        pageTitle: 'Cài đặt tài khoản',
        node: <AccountSettingsPage />,
        isWorkspaceRoute: true,
      };
    }

    // PG-08: Đăng bài tìm gia sư
    if (currentPath === '/phu-huynh/dang-bai') {
      if (state.currentRole !== 'parent') {
        return {
          shell: 'public',
          pageTitle: 'Đăng nhập để đăng nhu cầu',
          node: <LoginPage parentPostIntent />,
        };
      }
      return {
        shell: 'parent',
        pageTitle: 'Đăng nhu cầu tìm gia sư',
        node: <ParentCreatePostPage />,
        isWorkspaceRoute: true,
      };
    }
    // PG-09: Quản lý bài đăng của tôi
    if (currentPath === '/phu-huynh/bai-dang') {
      return {
        shell: 'parent',
        pageTitle: 'Bài đăng của tôi',
        node: <ParentMyPostsPage />,
        isWorkspaceRoute: true,
      };
    }
    // PG-10: Chi tiết bài đăng & chọn tối đa 3 gia sư
    const parentDetailMatch = currentPath.match(/^\/phu-huynh\/bai-dang\/([^/]+)$/);
    if (parentDetailMatch) {
      return {
        shell: 'parent',
        pageTitle: 'Chi tiết bài đăng & chọn gia sư',
        breadcrumbs: [
          { label: 'Phụ huynh', to: '/phu-huynh/bai-dang' },
          { label: 'Bài đăng của tôi', to: '/phu-huynh/bai-dang' },
          { label: 'Chọn gia sư' },
        ],
        node: <ParentPostDetailPage classId={parentDetailMatch[1]} />,
        isWorkspaceRoute: true,
      };
    }
    // PG-11: Xác nhận lịch dạy thử (Phụ huynh)
    const parentTrialMatch = currentPath.match(/^\/phu-huynh\/lop\/([^/]+)\/day-thu$/);
    if (parentTrialMatch) {
      return {
        shell: 'parent',
        pageTitle: 'Lịch dạy thử',
        breadcrumbs: [
          { label: 'Bài đăng của tôi', to: '/phu-huynh/bai-dang' },
          { label: 'Lịch dạy thử' },
          { label: 'Xác nhận lịch' },
        ],
        node: classWorkspacePage(state, parentTrialMatch[1], (cls) => <ParentTrialSchedulePage key={cls.id} cls={cls} />, 'parent'),
        isWorkspaceRoute: true,
      };
    }

    // PG-12: Xác nhận sau dạy thử (2 phía độc lập)
    const postTrialConfirmMatch = currentPath.match(/^\/lop\/([^/]+)\/xac-nhan$/);
    if (postTrialConfirmMatch) {
      return {
        shell: roleShell === 'public' ? 'parent' : roleShell,
        pageTitle: 'Xác nhận sau dạy thử',
        breadcrumbs: [
          {
            label: 'Lớp học',
            to: state.currentRole === 'tutor' ? '/gia-su/lop-cua-toi' : '/phu-huynh/bai-dang',
          },
          { label: 'Sau dạy thử' },
          { label: 'Xác nhận kết quả' },
        ],
        node: classWorkspacePage(state, postTrialConfirmMatch[1], (cls) => <PostTrialConfirmationPage key={cls.id} cls={cls} />),
        isWorkspaceRoute: true,
      };
    }

    // PG-13, PG-14: Hồ sơ & OCR gia sư
    if (currentPath === '/gia-su/ho-so') {
      return {
        shell: 'tutor',
        pageTitle: 'Hồ sơ gia sư',
        node: <TutorProfileEditPage />,
        isWorkspaceRoute: true,
      };
    }
    if (currentPath === '/gia-su/xac-minh') {
      return {
        shell: 'tutor',
        pageTitle: 'Xác minh căn cước OCR',
        breadcrumbs: [
          { label: 'Gia sư', to: '/gia-su/lop-cua-toi' },
          { label: 'Hồ sơ', to: '/gia-su/ho-so' },
          { label: 'Xác minh OCR' },
        ],
        node: <TutorOcrVerificationPage />,
        isWorkspaceRoute: true,
      };
    }
    // PG-15: Chi tiết lớp & Ứng tuyển (/lop-hoc/:id)
    const classApplyMatch = currentPath.match(/^\/lop-hoc\/([^/]+)$/);
    if (classApplyMatch) {
      return {
        shell: state.currentRole === 'tutor' ? 'tutor' : roleShell,
        pageTitle: 'Chi tiết lớp học',
        node: <EditorialClassDetailPage classId={classApplyMatch[1]} />,
        hideMobileBottomTabs: true,
      };
    }
    // PG-16: Lớp của tôi
    if (currentPath === '/gia-su/lop-cua-toi') {
      return {
        shell: 'tutor',
        pageTitle: 'Lớp của tôi',
        node: <TutorMyClassesPage />,
        isWorkspaceRoute: true,
      };
    }
    // PG-17: Thanh toán phí nhận lớp
    const tutorPayMatch = currentPath.match(/^\/gia-su\/lop\/([^/]+)\/thanh-toan$/);
    if (tutorPayMatch) {
      return {
        shell: 'tutor',
        pageTitle: 'Thanh toán phí nhận lớp',
        breadcrumbs: [
          { label: 'Lớp của tôi', to: '/gia-su/lop-cua-toi' },
          { label: 'Nhận lớp' },
          { label: 'Thanh toán' },
        ],
        node: <TutorPaymentPage key={tutorPayMatch[1]} classId={tutorPayMatch[1]} />,
        isWorkspaceRoute: true,
      };
    }
    // PG-18: Thông tin phụ huynh, Lịch & Nhật ký dạy thử
    const tutorTrialMatch = currentPath.match(/^\/gia-su\/lop\/([^/]+)\/day-thu$/);
    if (tutorTrialMatch) {
      return {
        shell: 'tutor',
        pageTitle: 'Dạy thử & Nhật ký buổi học',
        breadcrumbs: [
          { label: 'Lớp của tôi', to: '/gia-su/lop-cua-toi' },
          { label: 'Liên hệ' },
          { label: 'Lịch & Nhật ký dạy thử' },
        ],
        node: classWorkspacePage(state, tutorTrialMatch[1], (cls) => <TutorTrialAndLogPage key={cls.id} cls={cls} />, 'tutor'),
        isWorkspaceRoute: true,
      };
    }
    // PG-19: Lịch sử giao dịch & Hoàn tiền (Gia sư)
    if (currentPath === '/gia-su/giao-dich') {
      return {
        shell: 'tutor',
        pageTitle: 'Giao dịch & Hoàn tiền',
        node: <TutorTransactionsPage />,
        isWorkspaceRoute: true,
      };
    }

    // PG-20..PG-23: Shared Workflows
    if (currentPath === '/thong-bao') {
      return {
        shell: roleShell === 'public' ? 'parent' : roleShell,
        pageTitle: 'Thông báo',
        node: <NotificationsPage />,
        isWorkspaceRoute: true,
      };
    }
    const msgMatch = currentPath.match(/^\/lop\/([^/]+)\/tin-nhan$/);
    if (msgMatch) {
      return {
        shell: roleShell === 'public' ? 'tutor' : roleShell,
        pageTitle: 'Nhắn tin trong lớp',
        breadcrumbs: [
          {
            label: 'Lớp học',
            to: state.currentRole === 'tutor' ? '/gia-su/lop-cua-toi' : '/phu-huynh/bai-dang',
          },
          { label: 'Trao đổi' },
          { label: 'Tin nhắn trong lớp' },
        ],
        node: classWorkspacePage(state, msgMatch[1], (cls) => <ClassMessagingPage key={cls.id} cls={cls} />),
        isWorkspaceRoute: true,
      };
    }
    if (currentPath === '/khieu-nai') {
      return {
        shell: roleShell === 'public' ? 'parent' : roleShell,
        pageTitle: 'Khiếu nại & Minh chứng',
        node: <DisputesPage />,
        isWorkspaceRoute: true,
      };
    }
    if (currentPath === '/danh-gia') {
      return {
        shell: roleShell === 'public' ? 'parent' : roleShell,
        pageTitle: 'Đánh giá & Điểm uy tín',
        node: <RatingsAndReputationPage />,
        isWorkspaceRoute: true,
      };
    }

    // PG-24..PG-33: Staff / Admin Portal (requires staff authentication)
    if (currentPath === '/quan-tri' || currentPath.startsWith('/quan-tri/')) {
      if (state.currentRole !== 'admin') {
        return {
          shell: 'public',
          pageTitle: 'Cổng Nhân viên hệ thống',
          node: <StaffPortalLoginPage redirectTo={currentPath} />,
        };
      }
    }
    if (currentPath === '/quan-tri') {
      return {
        shell: 'admin',
        pageTitle: 'Tổng quan',
        breadcrumbs: [{ label: 'Quản trị', to: '/quan-tri' }, { label: 'Tổng quan' }],
        node: <AdminDashboardPage />,
        isWorkspaceRoute: true,
      };
    }
    if (currentPath === '/quan-tri/bai-dang') {
      return {
        shell: 'admin',
        pageTitle: 'Duyệt bài đăng',
        breadcrumbs: [{ label: 'Quản trị', to: '/quan-tri' }, { label: 'Duyệt bài đăng' }],
        node: <AdminModeratePostsPage />,
        isWorkspaceRoute: true,
      };
    }
    if (currentPath === '/quan-tri/ho-so') {
      return {
        shell: 'admin',
        pageTitle: 'Duyệt hồ sơ & OCR',
        breadcrumbs: [{ label: 'Quản trị', to: '/quan-tri' }, { label: 'Duyệt hồ sơ & OCR' }],
        node: <AdminOcrReviewPage />,
        isWorkspaceRoute: true,
      };
    }
    if (currentPath === '/quan-tri/sau-day-thu') {
      return {
        shell: 'admin',
        pageTitle: 'Xử lý sau dạy thử',
        breadcrumbs: [{ label: 'Quản trị', to: '/quan-tri' }, { label: 'Sau dạy thử' }],
        node: <AdminPostTrialSettlePage />,
        isWorkspaceRoute: true,
      };
    }
    if (currentPath === '/quan-tri/giao-dich') {
      return {
        shell: 'admin',
        pageTitle: 'Giao dịch & Hoàn tiền',
        breadcrumbs: [{ label: 'Quản trị', to: '/quan-tri' }, { label: 'Giao dịch & Hoàn tiền' }],
        node: <AdminTransactionsPage />,
        isWorkspaceRoute: true,
      };
    }
    if (currentPath === '/quan-tri/khieu-nai') {
      return {
        shell: 'admin',
        pageTitle: 'Xử lý khiếu nại',
        breadcrumbs: [{ label: 'Quản trị', to: '/quan-tri' }, { label: 'Khiếu nại' }],
        node: <AdminDisputesPage />,
        isWorkspaceRoute: true,
      };
    }
    if (currentPath === '/quan-tri/tai-khoan') {
      return {
        shell: 'admin',
        pageTitle: 'Quản lý tài khoản',
        breadcrumbs: [{ label: 'Quản trị', to: '/quan-tri' }, { label: 'Quản lý tài khoản' }],
        node: <AdminAccountsPage />,
        isWorkspaceRoute: true,
      };
    }
    if (currentPath === '/quan-tri/bao-cao') {
      return {
        shell: 'admin',
        pageTitle: 'Báo cáo & Thống kê',
        breadcrumbs: [{ label: 'Quản trị', to: '/quan-tri' }, { label: 'Báo cáo & Thống kê' }],
        node: <AdminReportsPage />,
        isWorkspaceRoute: true,
      };
    }
    if (currentPath === '/quan-tri/nhat-ky') {
      return {
        shell: 'admin',
        pageTitle: 'Nhật ký hệ thống',
        breadcrumbs: [{ label: 'Quản trị', to: '/quan-tri' }, { label: 'Nhật ký hệ thống' }],
        node: <AdminAuditLogsPage />,
        isWorkspaceRoute: true,
      };
    }
    if (currentPath === '/quan-tri/cau-hinh') {
      return {
        shell: 'admin',
        pageTitle: 'Cấu hình hệ thống',
        breadcrumbs: [{ label: 'Quản trị', to: '/quan-tri' }, { label: 'Cấu hình hệ thống' }],
        node: <AdminConfigPage />,
        isWorkspaceRoute: true,
      };
    }

    // PG-34: System Status / Error Pages
    if (currentPath === '/403') {
      return {
        shell: roleShell,
        pageTitle: 'Không có quyền truy cập',
        node: <SystemStatusErrorPage code="403" />,
      };
    }
    if (currentPath === '/500') {
      return {
        shell: roleShell,
        pageTitle: 'Lỗi hệ thống',
        node: <SystemStatusErrorPage code="500" />,
      };
    }
    if (currentPath === '/bao-tri') {
      return {
        shell: roleShell,
        pageTitle: 'Bảo trì hệ thống',
        node: <SystemStatusErrorPage code="bao-tri" />,
      };
    }

    return {
      shell: roleShell,
      pageTitle: 'Không tìm thấy trang',
      node: <SystemStatusErrorPage code="404" />,
    };
  };

  const match = resolveRoute();

  return (
    <>
      <EditorialShell
        shell={match.shell}
        pageTitle={match.pageTitle}
        breadcrumbs={match.breadcrumbs}
        isWorkspaceRoute={match.isWorkspaceRoute}
        hideMobileBottomTabs={match.hideMobileBottomTabs}
      >
        {match.node}
      </EditorialShell>
      <EditorialShortlistDrawer />
    </>
  );
};

export default function App() {
  return (
    <TikTeachProvider>
      <TikTeachRouter />
    </TikTeachProvider>
  );
}

