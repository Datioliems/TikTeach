import React from 'react';
import { EditorialShortlistDrawer } from './components/EditorialShortlistDrawer';
import { AppShell, ShellVariant } from './components/shells/AppShell';
import {
  EditorialClassCatalogPage,
  EditorialClassDetailPage,
  EditorialHomePage,
  EditorialShell,
} from './pages/EditorialEditionPages';
import {
  EditorialContactPage,
  EditorialJournalPage,
  EditorialProcessPage,
  EditorialTutorProfilePage,
  EditorialTutorsDirectoryPage,
} from './pages/EditorialPagesExtended';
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
} from './pages/AdminPages';
import {
  ParentCreatePostPage,
  ParentMyPostsPage,
  ParentPostDetailPage,
  ParentTrialSchedulePage,
} from './pages/ParentPages';
import {
  ClassSearchPage,
  ForgotPasswordPage,
  HomePage,
  LoginPage,
  PublicTutorProfilePage,
  RegisterPage,
} from './pages/PublicPages';
import {
  AccountSettingsPage,
  ClassMessagingPage,
  DisputesPage,
  NotificationsPage,
  PostTrialConfirmationPage,
  RatingsAndReputationPage,
  SystemStatusErrorPage,
} from './pages/SharedWorkflowPages';
import {
  TutorClassApplyPage,
  TutorMyClassesPage,
  TutorOcrVerificationPage,
  TutorPaymentPage,
  TutorProfileEditPage,
  TutorTransactionsPage,
  TutorTrialAndLogPage,
} from './pages/TutorPages';
import { TikTeachProvider, useTikTeach } from './store/TikTeachContext';

interface RouteMatch {
  shell: ShellVariant;
  pageTitle: string;
  breadcrumbs?: { label: string; to?: string }[];
  node: React.ReactNode;
  isEditorial?: boolean;
}

const TikTeachRouter: React.FC = () => {
  const { state, currentPath, webEdition } = useTikTeach();

  const roleShell: ShellVariant =
    state.currentRole === 'parent'
      ? 'parent'
      : state.currentRole === 'tutor'
      ? 'tutor'
      : state.currentRole === 'admin'
      ? 'admin'
      : 'public';

  const resolveRoute = (): RouteMatch => {
    // ED-01..ED-03: Tuyến đường trực tiếp cho Ấn phẩm Biên tập (DESIGN.md)
    if (currentPath === '/an-pham') {
      return {
        shell: 'public',
        pageTitle: 'Trang chủ Biên tập',
        node: <EditorialHomePage />,
        isEditorial: true,
      };
    }
    if (currentPath === '/an-pham/lop-hoc') {
      return {
        shell: 'public',
        pageTitle: 'Tuyển chọn lớp học',
        node: <EditorialClassCatalogPage />,
        isEditorial: true,
      };
    }
    const editorialDetailMatch = currentPath.match(/^\/an-pham\/lop\/([^/]+)$/);
    if (editorialDetailMatch) {
      return {
        shell: 'public',
        pageTitle: 'Chi tiết lớp học',
        node: <EditorialClassDetailPage classId={editorialDetailMatch[1]} />,
        isEditorial: true,
      };
    }

    // ED-04..ED-07: Các trang Biên tập mở rộng (Đội ngũ Gia sư, Quy trình, Tạp chí, Văn phòng)
    if (currentPath === '/doi-ngu-gia-su' || currentPath === '/an-pham/gia-su') {
      return {
        shell: 'public',
        pageTitle: 'Đội ngũ gia sư xác minh',
        node: <EditorialTutorsDirectoryPage />,
        isEditorial: true,
      };
    }
    if (currentPath === '/quy-trinh' || currentPath === '/an-pham/quy-trinh') {
      return {
        shell: 'public',
        pageTitle: 'Quy trình & Tiêu chuẩn kiểm duyệt',
        node: <EditorialProcessPage />,
        isEditorial: true,
      };
    }
    if (currentPath === '/tap-chi' || currentPath === '/an-pham/tap-chi') {
      return {
        shell: 'public',
        pageTitle: 'Tạp chí Giáo dục Hà Nội',
        node: <EditorialJournalPage />,
        isEditorial: true,
      };
    }
    if (currentPath === '/van-phong' || currentPath === '/an-pham/van-phong') {
      return {
        shell: 'public',
        pageTitle: 'Văn phòng Điều phối & Liên hệ',
        node: <EditorialContactPage />,
        isEditorial: true,
      };
    }

    // PG-01: Trang chủ
    if (currentPath === '/' || currentPath === '') {
      if (webEdition === 'editorial') {
        return {
          shell: 'public',
          pageTitle: 'Trang chủ',
          node: <EditorialHomePage />,
          isEditorial: true,
        };
      }
      return { shell: 'public', pageTitle: 'Trang chủ', node: <HomePage /> };
    }
    // PG-02: Tìm kiếm lớp học
    if (currentPath === '/lop-hoc') {
      if (webEdition === 'editorial') {
        return {
          shell: state.currentRole === 'tutor' ? 'tutor' : 'public',
          pageTitle: 'Tuyển chọn lớp học',
          node: <EditorialClassCatalogPage />,
          isEditorial: true,
        };
      }
      return {
        shell: state.currentRole === 'tutor' ? 'tutor' : 'public',
        pageTitle: 'Tìm lớp học',
        node: <ClassSearchPage />,
      };
    }
    // PG-03: Hồ sơ gia sư công khai (/gia-su/:id)
    const publicTutorMatch = currentPath.match(/^\/gia-su\/([^/]+)$/);
    if (
      publicTutorMatch &&
      !['ho-so', 'xac-minh', 'lop-cua-toi', 'giao-dich'].includes(publicTutorMatch[1])
    ) {
      if (webEdition === 'editorial') {
        return {
          shell: roleShell,
          pageTitle: 'Hồ sơ gia sư',
          node: <EditorialTutorProfilePage tutorId={publicTutorMatch[1]} />,
          isEditorial: true,
        };
      }
      return {
        shell: roleShell,
        pageTitle: 'Hồ sơ gia sư',
        breadcrumbs: [
          { label: 'Trang chủ', to: '/' },
          { label: 'Tìm lớp học', to: '/lop-hoc' },
          { label: 'Hồ sơ gia sư' },
        ],
        node: <PublicTutorProfilePage tutorId={publicTutorMatch[1]} />,
      };
    }
    // PG-04, PG-05, PG-06
    if (currentPath === '/dang-ky') {
      return { shell: 'public', pageTitle: 'Đăng ký tài khoản', node: <RegisterPage /> };
    }
    if (currentPath === '/dang-nhap') {
      return { shell: 'public', pageTitle: 'Đăng nhập', node: <LoginPage /> };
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
      };
    }

    // PG-08: Đăng bài tìm gia sư
    if (currentPath === '/phu-huynh/dang-bai') {
      return {
        shell: 'parent',
        pageTitle: 'Đăng nhu cầu tìm gia sư',
        node: <ParentCreatePostPage />,
      };
    }
    // PG-09: Quản lý bài đăng của tôi
    if (currentPath === '/phu-huynh/bai-dang') {
      return {
        shell: 'parent',
        pageTitle: 'Bài đăng của tôi',
        node: <ParentMyPostsPage />,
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
        node: <ParentTrialSchedulePage classId={parentTrialMatch[1]} />,
      };
    }

    // PG-12: Xác nhận sau dạy thử (2 phía độc lập)
    const postTrialConfirmMatch = currentPath.match(/^\/lop\/([^/]+)\/xac-nhan$/);
    if (postTrialConfirmMatch) {
      return {
        shell: roleShell === 'public' ? 'parent' : roleShell,
        pageTitle: 'Xác nhận sau dạy thử',
        breadcrumbs: [
          { label: 'Lớp học', to: state.currentRole === 'tutor' ? '/gia-su/lop-cua-toi' : '/phu-huynh/bai-dang' },
          { label: 'Sau dạy thử' },
          { label: 'Xác nhận kết quả' },
        ],
        node: <PostTrialConfirmationPage classId={postTrialConfirmMatch[1]} />,
      };
    }

    // PG-13, PG-14: Hồ sơ & OCR gia sư
    if (currentPath === '/gia-su/ho-so') {
      return { shell: 'tutor', pageTitle: 'Hồ sơ gia sư', node: <TutorProfileEditPage /> };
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
      };
    }
    // PG-15: Chi tiết lớp & Ứng tuyển (/lop-hoc/:id)
    const classApplyMatch = currentPath.match(/^\/lop-hoc\/([^/]+)$/);
    if (classApplyMatch) {
      if (webEdition === 'editorial') {
        return {
          shell: state.currentRole === 'tutor' ? 'tutor' : roleShell,
          pageTitle: 'Chi tiết lớp học',
          node: <EditorialClassDetailPage classId={classApplyMatch[1]} />,
          isEditorial: true,
        };
      }
      return {
        shell: state.currentRole === 'tutor' ? 'tutor' : roleShell,
        pageTitle: 'Chi tiết lớp & Ứng tuyển',
        breadcrumbs: [
          { label: 'Tìm lớp học', to: '/lop-hoc' },
          { label: 'Chi tiết lớp' },
          { label: 'Ứng tuyển' },
        ],
        node: <TutorClassApplyPage classId={classApplyMatch[1]} />,
      };
    }
    // PG-16: Lớp của tôi
    if (currentPath === '/gia-su/lop-cua-toi') {
      return { shell: 'tutor', pageTitle: 'Lớp của tôi', node: <TutorMyClassesPage /> };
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
        node: <TutorPaymentPage classId={tutorPayMatch[1]} />,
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
        node: <TutorTrialAndLogPage classId={tutorTrialMatch[1]} />,
      };
    }
    // PG-19: Lịch sử giao dịch & Hoàn tiền (Gia sư)
    if (currentPath === '/gia-su/giao-dich') {
      return { shell: 'tutor', pageTitle: 'Giao dịch & Hoàn tiền', node: <TutorTransactionsPage /> };
    }

    // PG-20..PG-23: Shared Workflows
    if (currentPath === '/thong-bao') {
      return {
        shell: roleShell === 'public' ? 'parent' : roleShell,
        pageTitle: 'Thông báo',
        node: <NotificationsPage />,
      };
    }
    const msgMatch = currentPath.match(/^\/lop\/([^/]+)\/tin-nhan$/);
    if (msgMatch) {
      return {
        shell: roleShell === 'public' ? 'tutor' : roleShell,
        pageTitle: 'Nhắn tin trong lớp',
        breadcrumbs: [
          { label: 'Lớp học', to: state.currentRole === 'tutor' ? '/gia-su/lop-cua-toi' : '/phu-huynh/bai-dang' },
          { label: 'Trao đổi' },
          { label: 'Tin nhắn trong lớp' },
        ],
        node: <ClassMessagingPage classId={msgMatch[1]} />,
      };
    }
    if (currentPath === '/khieu-nai') {
      return {
        shell: roleShell === 'public' ? 'parent' : roleShell,
        pageTitle: 'Khiếu nại & Minh chứng',
        node: <DisputesPage />,
      };
    }
    if (currentPath === '/danh-gia') {
      return {
        shell: roleShell === 'public' ? 'parent' : roleShell,
        pageTitle: 'Đánh giá & Điểm uy tín',
        node: <RatingsAndReputationPage />,
      };
    }

    // PG-24..PG-33: Admin Pages
    if (currentPath === '/quan-tri') {
      return {
        shell: 'admin',
        pageTitle: 'Tổng quan',
        breadcrumbs: [{ label: 'Quản trị', to: '/quan-tri' }, { label: 'Tổng quan' }],
        node: <AdminDashboardPage />,
      };
    }
    if (currentPath === '/quan-tri/bai-dang') {
      return {
        shell: 'admin',
        pageTitle: 'Duyệt bài đăng',
        node: <AdminModeratePostsPage />,
      };
    }
    if (currentPath === '/quan-tri/ho-so') {
      return {
        shell: 'admin',
        pageTitle: 'Duyệt hồ sơ & OCR',
        node: <AdminOcrReviewPage />,
      };
    }
    if (currentPath === '/quan-tri/sau-day-thu') {
      return {
        shell: 'admin',
        pageTitle: 'Xử lý sau dạy thử',
        node: <AdminPostTrialSettlePage />,
      };
    }
    if (currentPath === '/quan-tri/giao-dich') {
      return {
        shell: 'admin',
        pageTitle: 'Giao dịch & Hoàn tiền',
        node: <AdminTransactionsPage />,
      };
    }
    if (currentPath === '/quan-tri/khieu-nai') {
      return {
        shell: 'admin',
        pageTitle: 'Xử lý khiếu nại',
        node: <AdminDisputesPage />,
      };
    }
    if (currentPath === '/quan-tri/tai-khoan') {
      return {
        shell: 'admin',
        pageTitle: 'Quản lý tài khoản',
        node: <AdminAccountsPage />,
      };
    }
    if (currentPath === '/quan-tri/bao-cao') {
      return {
        shell: 'admin',
        pageTitle: 'Báo cáo & Thống kê',
        node: <AdminReportsPage />,
      };
    }
    if (currentPath === '/quan-tri/nhat-ky') {
      return {
        shell: 'admin',
        pageTitle: 'Nhật ký hệ thống',
        node: <AdminAuditLogsPage />,
      };
    }
    if (currentPath === '/quan-tri/cau-hinh') {
      return {
        shell: 'admin',
        pageTitle: 'Cấu hình hệ thống',
        node: <AdminConfigPage />,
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
      {match.isEditorial ? (
        <EditorialShell>{match.node}</EditorialShell>
      ) : (
        <AppShell shell={match.shell} pageTitle={match.pageTitle} breadcrumbs={match.breadcrumbs}>
          {match.node}
        </AppShell>
      )}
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

