import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute'
import { Spinner } from './components/ui'
import AuthLayout from './layouts/AuthLayout'
import MainLayout from './layouts/MainLayout'
import HomePage from './pages/HomePage'

// Tách bundle theo trang để trang chủ tải nhanh
const CoursesPage = lazy(() => import('./pages/CoursesPage'))
const CourseDetailPage = lazy(() => import('./pages/CourseDetailPage'))
const InstructorPage = lazy(() => import('./pages/InstructorPage'))
const LoginPage = lazy(() => import('./pages/auth/LoginPage'))
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'))
const ConfirmEmailPage = lazy(() => import('./pages/auth/ConfirmEmailPage'))
const CartPage = lazy(() => import('./pages/checkout/CartPage'))
const CheckoutPage = lazy(() => import('./pages/checkout/CheckoutPage'))
const OrderDetailPage = lazy(() => import('./pages/checkout/OrderDetailPage'))
const PaymentResultPage = lazy(() => import('./pages/checkout/PaymentResultPage'))
const ProfilePage = lazy(() => import('./pages/account/ProfilePage'))
const OrdersPage = lazy(() => import('./pages/account/OrdersPage'))
const VerifyCertificatePage = lazy(() => import('./pages/VerifyCertificatePage'))
const AdminCertificatesPage = lazy(() => import('./pages/admin/AdminCertificatesPage'))
const AdminRewardsPage = lazy(() => import('./pages/admin/AdminRewardsPage').then((m) => ({ default: m.AdminRewardsPage })))
const RewardsPage = lazy(() => import('./pages/student/RewardsPage').then((m) => ({ default: m.RewardsPage })))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))
const info = () => import('./pages/info/InfoPages')
const AboutPage = lazy(() => info().then((m) => ({ default: m.AboutPage })))
const ContactPage = lazy(() => info().then((m) => ({ default: m.ContactPage })))
const PolicyPage = lazy(() => info().then((m) => ({ default: m.PolicyPage })))

// Học tập
const LearnPage = lazy(() => import('./pages/learn/LearnPage'))
const LearnIndex = lazy(() => import('./pages/learn/LearnPage').then((m) => ({ default: m.LearnIndex })))
const LessonView = lazy(() => import('./pages/learn/LessonView'))
const QuizView = lazy(() => import('./pages/learn/QuizView'))
const ClassSchedule = lazy(() => import('./pages/learn/ClassSchedule'))

// Dashboard
const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'))
const student = () => import('./pages/student/StudentPages')
const MyCoursesPage = lazy(() => student().then((m) => ({ default: m.MyCoursesPage })))
const QuizResultsPage = lazy(() => student().then((m) => ({ default: m.QuizResultsPage })))
const CertificatesPage = lazy(() => student().then((m) => ({ default: m.CertificatesPage })))
const instructor = () => import('./pages/instructor/InstructorPages')
const InstructorOverviewPage = lazy(() => instructor().then((m) => ({ default: m.InstructorOverviewPage })))
const InstructorCoursesPage = lazy(() => instructor().then((m) => ({ default: m.InstructorCoursesPage })))
const InstructorStudentsPage = lazy(() => instructor().then((m) => ({ default: m.InstructorStudentsPage })))
const InstructorReviewsPage = lazy(() => instructor().then((m) => ({ default: m.InstructorReviewsPage })))
const InstructorProfilePage = lazy(() => import('./pages/instructor/InstructorProfilePage').then((m) => ({ default: m.InstructorProfilePage })))
const MessagesPage = lazy(() => import('./pages/messages/MessagesPage').then((m) => ({ default: m.MessagesPage })))
const CourseEditorPage = lazy(() => import('./pages/instructor/CourseEditorPage'))
const admin = () => import('./pages/admin/AdminPages')
const AdminOverviewPage = lazy(() => admin().then((m) => ({ default: m.AdminOverviewPage })))
const AdminCoursesPage = lazy(() => admin().then((m) => ({ default: m.AdminCoursesPage })))
const AdminUsersPage = lazy(() => admin().then((m) => ({ default: m.AdminUsersPage })))
const AdminCategoriesPage = lazy(() => admin().then((m) => ({ default: m.AdminCategoriesPage })))
const AdminOrdersPage = lazy(() => admin().then((m) => ({ default: m.AdminOrdersPage })))
const AdminCouponsPage = lazy(() => admin().then((m) => ({ default: m.AdminCouponsPage })))
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage'))
const revenueAdmin = () => import('./pages/admin/AdminRevenuePages')
const AdminPayoutsPage = lazy(() => revenueAdmin().then((m) => ({ default: m.AdminPayoutsPage })))
const AdminRefundRequestsPage = lazy(() => revenueAdmin().then((m) => ({ default: m.AdminRefundRequestsPage })))
const growth = () => import('./pages/growth/GrowthPages')
const BundlesPage = lazy(() => growth().then((m) => ({ default: m.BundlesPage })))
const BundleDetailPage = lazy(() => growth().then((m) => ({ default: m.BundleDetailPage })))
const GiftRedeemPage = lazy(() => growth().then((m) => ({ default: m.GiftRedeemPage })))
const WishlistPage = lazy(() => growth().then((m) => ({ default: m.WishlistPage })))
const learningAdmin = () => import('./pages/admin/AdminLearningPages')
const AdminLearningPage = lazy(() => learningAdmin().then((m) => ({ default: m.AdminLearningPage })))
const AdminEnrollmentDetailPage = lazy(() => learningAdmin().then((m) => ({ default: m.AdminEnrollmentDetailPage })))
const AdminSupportRequestsPage = lazy(() => learningAdmin().then((m) => ({ default: m.AdminSupportRequestsPage })))
const AdminBundlesPage = lazy(() => import('./pages/admin/AdminBundlesPage'))
const AdminAdsPage = lazy(() => import('./pages/admin/AdminAdsPage'))
const MyPortfolioPage = lazy(() => import('./pages/profile/PortfolioPage'))
const PublicPortfolioPage = lazy(() => import('./pages/profile/PortfolioPage').then((m) => ({ default: m.PublicPortfolioPage })))
const AdminContentReportsPage = lazy(() => import('./pages/admin/AdminModerationPages').then((m) => ({ default: m.AdminReportsPage })))
const AdminSitePagesPage = lazy(() => import('./pages/admin/AdminModerationPages').then((m) => ({ default: m.AdminSitePagesPage })))
const NotificationsPage = lazy(() => import('./pages/account/NotificationsPage'))
const AdminSupportChatPage = lazy(() => import('./pages/admin/AdminSupportChatPage'))
const adminTools = () => import('./pages/admin/AdminToolsPages')
const AdminReviewsPage = lazy(() => adminTools().then((m) => ({ default: m.AdminReviewsPage })))
const AdminInstructorApplicationsPage = lazy(() => adminTools().then((m) => ({ default: m.AdminInstructorApplicationsPage })))
const AdminAuditLogPage = lazy(() => adminTools().then((m) => ({ default: m.AdminAuditLogPage })))
const AdminSettingsPage = lazy(() => adminTools().then((m) => ({ default: m.AdminSettingsPage })))
const AdminAnnouncementsPage = lazy(() => adminTools().then((m) => ({ default: m.AdminAnnouncementsPage })))
const AdminReportsPage = lazy(() => adminTools().then((m) => ({ default: m.AdminReportsPage })))
const AdminSystemPage = lazy(() => adminTools().then((m) => ({ default: m.AdminSystemPage })))
const orgPages = () => import('./pages/organization/OrganizationPages')
const OrganizationsPage = lazy(() => orgPages().then((m) => ({ default: m.OrganizationsPage })))
const OrganizationDetailPage = lazy(() => orgPages().then((m) => ({ default: m.OrganizationDetailPage })))
const PartnerApplyPage = lazy(() => orgPages().then((m) => ({ default: m.PartnerApplyPage })))
const OrganizationInvitationsPage = lazy(() => orgPages().then((m) => ({ default: m.OrganizationInvitationsPage })))
const orgManagePages = () => import('./pages/organization/OrgManagePages')
const OrgIndexRedirect = lazy(() => orgManagePages().then((m) => ({ default: m.OrgIndexRedirect })))
const OrgOverviewPage = lazy(() => orgManagePages().then((m) => ({ default: m.OrgOverviewPage })))
const OrgCoursesPage = lazy(() => orgManagePages().then((m) => ({ default: m.OrgCoursesPage })))
const OrgMembersPage = lazy(() => orgManagePages().then((m) => ({ default: m.OrgMembersPage })))
const OrgEarningsPage = lazy(() => orgManagePages().then((m) => ({ default: m.OrgEarningsPage })))
const OrgProfilePage = lazy(() => orgManagePages().then((m) => ({ default: m.OrgProfilePage })))
const AdminOrganizationsPage = lazy(() => import('./pages/admin/AdminOrganizationsPage'))
const AdminClassesPage = lazy(() => import('./pages/admin/AdminClassesPage'))
const BecomeInstructorPage = lazy(() => import('./pages/account/BecomeInstructorPage').then((m) => ({ default: m.BecomeInstructorPage })))
const InstructorQuestionsPage = lazy(() => import('./pages/instructor/InstructorQuestionsPage').then((m) => ({ default: m.InstructorQuestionsPage })))
const InstructorEarningsPage = lazy(() => import('./pages/instructor/InstructorEarningsPage').then((m) => ({ default: m.InstructorEarningsPage })))

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status">
      <Spinner className="size-8 text-brand-600" />
      <span className="sr-only">Đang tải trang…</span>
    </div>
  )
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route index element={<HomePage />} />
          <Route path="khoa-hoc" element={<CoursesPage />} />
          <Route path="khoa-hoc/:slug" element={<CourseDetailPage />} />
          <Route path="giang-vien/:id" element={<InstructorPage />} />
          <Route path="combo" element={<BundlesPage />} />
          <Route path="combo/:slug" element={<BundleDetailPage />} />
          <Route path="qua-tang/:code" element={<GiftRedeemPage />} />
          <Route path="gio-hang" element={<ProtectedRoute><CartPage /></ProtectedRoute>} />
          <Route path="thanh-toan" element={<ProtectedRoute><CheckoutPage /></ProtectedRoute>} />
          <Route path="thanh-toan/ket-qua" element={<ProtectedRoute><PaymentResultPage /></ProtectedRoute>} />
          <Route path="don-hang/:id" element={<ProtectedRoute><OrderDetailPage /></ProtectedRoute>} />
          <Route path="tai-khoan" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="tai-khoan/don-hang" element={<ProtectedRoute><OrdersPage /></ProtectedRoute>} />
          <Route path="dang-ky-giang-day" element={<ProtectedRoute><BecomeInstructorPage /></ProtectedRoute>} />
          <Route path="don-vi" element={<OrganizationsPage />} />
          <Route path="don-vi/:slug" element={<OrganizationDetailPage />} />
          <Route path="dang-ky-don-vi" element={<PartnerApplyPage />} />
          <Route path="loi-moi-don-vi" element={<ProtectedRoute><OrganizationInvitationsPage /></ProtectedRoute>} />
          <Route path="xac-nhan-email" element={<ConfirmEmailPage />} />
          <Route path="xac-minh" element={<VerifyCertificatePage />} />
          <Route path="xac-minh/:code" element={<VerifyCertificatePage />} />
          <Route path="ho-so/:slug" element={<PublicPortfolioPage />} />
          <Route path="gioi-thieu" element={<AboutPage />} />
          <Route path="lien-he" element={<ContactPage />} />
          <Route path="chinh-sach/:slug" element={<PolicyPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route element={<AuthLayout />}>
          <Route path="dang-nhap" element={<LoginPage />} />
          <Route path="dang-ky" element={<RegisterPage />} />
          <Route path="quen-mat-khau" element={<ForgotPasswordPage />} />
          <Route path="dat-lai-mat-khau" element={<ResetPasswordPage />} />
        </Route>

        {/* Trình học (toàn màn hình) */}
        <Route path="hoc/:slug" element={<ProtectedRoute><LearnPage /></ProtectedRoute>}>
          <Route index element={<LearnIndex />} />
          <Route path="bai/:lessonId" element={<LessonView />} />
          <Route path="kiem-tra/:quizId" element={<QuizView />} />
          <Route path="lich-hoc" element={<ClassSchedule />} />
        </Route>

        <Route path="hoc-vien" element={<ProtectedRoute><DashboardLayout area="student" /></ProtectedRoute>}>
          <Route index element={<MyCoursesPage />} />
          <Route path="ket-qua" element={<QuizResultsPage />} />
          <Route path="chung-chi" element={<CertificatesPage />} />
          <Route path="diem-thuong" element={<RewardsPage />} />
          <Route path="yeu-thich" element={<WishlistPage />} />
          <Route path="thong-bao" element={<NotificationsPage />} />
          <Route path="ho-so" element={<MyPortfolioPage />} />
          <Route path="tin-nhan" element={<MessagesPage area="student" />} />
          <Route path="tin-nhan/:id" element={<MessagesPage area="student" />} />
        </Route>

        <Route path="giang-day" element={<ProtectedRoute roles={['Instructor', 'Admin']}><DashboardLayout area="instructor" /></ProtectedRoute>}>
          <Route index element={<InstructorOverviewPage />} />
          <Route path="khoa-hoc" element={<InstructorCoursesPage />} />
          <Route path="khoa-hoc/:id" element={<CourseEditorPage />} />
          <Route path="hoc-vien" element={<InstructorStudentsPage />} />
          <Route path="doanh-thu" element={<InstructorEarningsPage />} />
          <Route path="hoi-dap" element={<InstructorQuestionsPage />} />
          <Route path="danh-gia" element={<InstructorReviewsPage />} />
          <Route path="ho-so" element={<InstructorProfilePage />} />
          <Route path="tin-nhan" element={<MessagesPage area="instructor" />} />
          <Route path="tin-nhan/:id" element={<MessagesPage area="instructor" />} />
        </Route>

        <Route path="quan-ly-don-vi" element={<ProtectedRoute><DashboardLayout area="organization" /></ProtectedRoute>}>
          <Route index element={<OrgIndexRedirect />} />
          <Route path=":orgId" element={<OrgOverviewPage />} />
          <Route path=":orgId/khoa-hoc" element={<OrgCoursesPage />} />
          <Route path=":orgId/thanh-vien" element={<OrgMembersPage />} />
          <Route path=":orgId/doanh-thu" element={<OrgEarningsPage />} />
          <Route path=":orgId/ho-so" element={<OrgProfilePage />} />
        </Route>

        <Route path="quan-tri" element={<ProtectedRoute roles={['Admin']}><DashboardLayout area="admin" /></ProtectedRoute>}>
          <Route index element={<AdminOverviewPage />} />
          <Route path="khoa-hoc" element={<AdminCoursesPage />} />
          <Route path="nguoi-dung" element={<AdminUsersPage />} />
          <Route path="danh-muc" element={<AdminCategoriesPage />} />
          <Route path="don-hang" element={<AdminOrdersPage />} />
          <Route path="ma-giam-gia" element={<AdminCouponsPage />} />
          <Route path="giao-dich" element={<AdminPaymentsPage />} />
          <Route path="hoan-tien" element={<AdminRefundRequestsPage />} />
          <Route path="chi-tra" element={<AdminPayoutsPage />} />
          <Route path="combo" element={<AdminBundlesPage />} />
          <Route path="quang-cao" element={<AdminAdsPage />} />
          <Route path="chat-tu-van" element={<AdminSupportChatPage />} />
          <Route path="bao-cao-vi-pham" element={<AdminContentReportsPage />} />
          <Route path="trang-noi-dung" element={<AdminSitePagesPage />} />
          <Route path="hoc-tap" element={<AdminLearningPage />} />
          <Route path="hoc-tap/:id" element={<AdminEnrollmentDetailPage />} />
          <Route path="ho-tro-hoc-tap" element={<AdminSupportRequestsPage />} />
          <Route path="chung-chi" element={<AdminCertificatesPage />} />
          <Route path="diem-thuong" element={<AdminRewardsPage />} />
          <Route path="danh-gia" element={<AdminReviewsPage />} />
          <Route path="dang-ky-giang-vien" element={<AdminInstructorApplicationsPage />} />
          <Route path="thong-bao" element={<AdminAnnouncementsPage />} />
          <Route path="bao-cao" element={<AdminReportsPage />} />
          <Route path="nhat-ky" element={<AdminAuditLogPage />} />
          <Route path="cai-dat" element={<AdminSettingsPage />} />
          <Route path="he-thong" element={<AdminSystemPage />} />
          <Route path="don-vi" element={<AdminOrganizationsPage />} />
          <Route path="lop-hoc" element={<AdminClassesPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
