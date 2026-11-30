import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Award, BarChart3, Gift, CreditCard, BookOpen, ClipboardList, FolderTree, IdCard, LayoutDashboard, LogOut, Menu, MessageSquare, MessagesSquare, Receipt, ShieldCheck, Tag, User, Users, X, type LucideIcon, Building2, CalendarClock, Wallet, Banknote, RotateCcw, Heart, Layers, MessageCircleQuestion, GraduationCap, LifeBuoy, Star, UserCheck, Megaphone, LineChart, History, Settings, Activity,
Presentation, Headset, Bell, Trophy, Flag, FileText, } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, Logo } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { NotificationBell } from '../components/notifications/NotificationBell'
import { useNotifications, type AdminPendingCounts } from '../contexts/NotificationContext'
import { messagingService } from '../services/api'
import { organizationService } from '../services/organizationApi'

type PendingKey = Exclude<keyof AdminPendingCounts, 'total'>
/** badge: số hiện bên phải mục menu (tin nhắn chưa đọc, thông báo chưa đọc, việc Admin cần xử lý). */
interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean; badge?: 'messages' | 'notifications' | PendingKey; group?: string }

type Area = 'student' | 'instructor' | 'admin' | 'organization'

/** Mục của khu vực quản lý đơn vị phụ thuộc mã đơn vị trên URL. */
const orgItems = (orgId: string): NavItem[] => orgId ? [
  { to: `/quan-ly-don-vi/${orgId}`, label: 'Tổng quan', icon: BarChart3, end: true },
  { to: `/quan-ly-don-vi/${orgId}/khoa-hoc`, label: 'Khóa học', icon: BookOpen },
  { to: `/quan-ly-don-vi/${orgId}/thanh-vien`, label: 'Thành viên', icon: Users },
  { to: `/quan-ly-don-vi/${orgId}/doanh-thu`, label: 'Doanh thu', icon: Wallet },
  { to: `/quan-ly-don-vi/${orgId}/ho-so`, label: 'Hồ sơ đơn vị', icon: IdCard },
] : []

const areas: Record<Area, { title: string; items: NavItem[] }> = {
  student: {
    title: 'Học viên',
    items: [
      { to: '/hoc-vien', label: 'Khóa học của tôi', icon: BookOpen, end: true },
      { to: '/hoc-vien/ket-qua', label: 'Kết quả kiểm tra', icon: ClipboardList },
      { to: '/hoc-vien/ho-so', label: 'Hồ sơ năng lực', icon: Trophy },
      { to: '/hoc-vien/chung-chi', label: 'Chứng chỉ', icon: Award },
      { to: '/hoc-vien/diem-thuong', label: 'Điểm thưởng', icon: Gift },
      { to: '/hoc-vien/yeu-thich', label: 'Yêu thích', icon: Heart },
      { to: '/hoc-vien/thong-bao', label: 'Thông báo', icon: Bell, badge: 'notifications' },
      { to: '/hoc-vien/tin-nhan', label: 'Tin nhắn', icon: MessagesSquare, badge: 'messages' },
      { to: '/tai-khoan/don-hang', label: 'Lịch sử thanh toán', icon: Receipt },
      { to: '/tai-khoan', label: 'Hồ sơ cá nhân', icon: User, end: true },
    ],
  },
  instructor: {
    title: 'Giảng dạy',
    items: [
      { to: '/giang-day', label: 'Tổng quan', icon: BarChart3, end: true },
      { to: '/giang-day/khoa-hoc', label: 'Khóa học', icon: BookOpen },
      { to: '/giang-day/hoc-vien', label: 'Học viên', icon: Users },
      { to: '/giang-day/doanh-thu', label: 'Doanh thu', icon: Wallet },
      { to: '/giang-day/hoi-dap', label: 'Hỏi đáp', icon: MessageCircleQuestion },
      { to: '/giang-day/danh-gia', label: 'Đánh giá', icon: MessageSquare },
      { to: '/giang-day/tin-nhan', label: 'Tin nhắn', icon: MessagesSquare, badge: 'messages' },
      { to: '/giang-day/ho-so', label: 'Hồ sơ giảng viên', icon: IdCard },
    ],
  },
  admin: {
    title: 'Quản trị',
    items: [
      { to: '/quan-tri', label: 'Tổng quan', icon: LayoutDashboard, end: true },
      { to: '/quan-tri/bao-cao', label: 'Báo cáo', icon: LineChart },
      { to: '/quan-tri/khoa-hoc', label: 'Duyệt khóa học', icon: ShieldCheck, group: 'Nội dung & người dùng', badge: 'coursesPendingReview' },
      { to: '/quan-tri/danh-muc', label: 'Danh mục', icon: FolderTree },
      { to: '/quan-tri/danh-gia', label: 'Đánh giá', icon: Star },
      { to: '/quan-tri/nguoi-dung', label: 'Người dùng', icon: Users },
      { to: '/quan-tri/dang-ky-giang-vien', label: 'Đăng ký giảng viên', icon: UserCheck, badge: 'instructorApplications' },
      { to: '/quan-tri/don-vi', label: 'Đơn vị liên kết', icon: Building2, badge: 'organizations' },
      { to: '/quan-tri/chat-tu-van', label: 'Chat tư vấn', icon: Headset, badge: 'supportChats' },
      { to: '/quan-tri/bao-cao-vi-pham', label: 'Báo cáo vi phạm', icon: Flag, badge: 'reports' },
      { to: '/quan-tri/hoc-tap', label: 'Tiến độ học tập', icon: GraduationCap, group: 'Học tập' },
      { to: '/quan-tri/lop-hoc', label: 'Lớp học', icon: CalendarClock },
      { to: '/quan-tri/ho-tro-hoc-tap', label: 'Hỗ trợ học tập', icon: LifeBuoy, badge: 'supportRequests' },
      { to: '/quan-tri/chung-chi', label: 'Chứng chỉ', icon: Award },
      { to: '/quan-tri/don-hang', label: 'Đơn hàng', icon: Receipt, group: 'Bán hàng' },
      { to: '/quan-tri/giao-dich', label: 'Giao dịch', icon: CreditCard },
      { to: '/quan-tri/hoan-tien', label: 'Yêu cầu hoàn tiền', icon: RotateCcw, badge: 'refundRequests' },
      { to: '/quan-tri/chi-tra', label: 'Chi trả giảng viên', icon: Banknote, badge: 'payoutRequests' },
      { to: '/quan-tri/ma-giam-gia', label: 'Mã giảm giá', icon: Tag },
      { to: '/quan-tri/combo', label: 'Combo', icon: Layers },
      { to: '/quan-tri/quang-cao', label: 'Quảng cáo', icon: Presentation },
      { to: '/quan-tri/diem-thuong', label: 'Điểm thưởng', icon: Gift },
      { to: '/quan-tri/thong-bao', label: 'Gửi thông báo', icon: Megaphone, group: 'Hệ thống' },
      { to: '/quan-tri/trang-noi-dung', label: 'Trang nội dung', icon: FileText },
      { to: '/quan-tri/nhat-ky', label: 'Nhật ký quản trị', icon: History },
      { to: '/quan-tri/cai-dat', label: 'Cài đặt', icon: Settings },
      { to: '/quan-tri/he-thong', label: 'Trạng thái hệ thống', icon: Activity },
    ],
  },
  organization: { title: 'Đơn vị', items: [] },
}

/** Khung dashboard: thanh bên theo vai trò (học viên / giảng viên / admin), nền surface-2. */
export default function DashboardLayout({ area }: { area: Area }) {
  const { user, hasRole, logout } = useAuth()
  const { unread: unreadNotifications, pending, refreshPending } = useNotifications()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
  }, [pathname])

  // Admin: cập nhật số việc cần xử lý khi đổi trang (sau khi duyệt, hoàn tiền...)
  useEffect(() => { if (area === 'admin') refreshPending() }, [area, pathname, refreshPending])

  // Số cuộc trao đổi chưa đọc cho mục "Tin nhắn" (cập nhật khi đổi trang và mỗi phút)
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    const load = () => messagingService.unreadCount().then((r) => setUnread(r.count)).catch(() => {})
    load()
    const id = window.setInterval(load, 60_000)
    return () => window.clearInterval(id)
  }, [pathname])

  // Đơn vị mà người dùng là Chủ đơn vị/Quản lý → hiện tab "Đơn vị"
  const [managesOrg, setManagesOrg] = useState(area === 'organization')
  useEffect(() => {
    if (!user) return
    organizationService.mine().then((list) => setManagesOrg(list.some((m) => m.role !== 'Instructor'))).catch(() => {})
  }, [user])
  const orgId = /^\/quan-ly-don-vi\/([0-9a-f-]{36})/i.exec(pathname)?.[1] ?? ''
  const items = area === 'organization' ? orgItems(orgId) : areas[area].items

  const switchers = [
    { key: 'student', to: '/hoc-vien', label: 'Học viên', show: true },
    { key: 'instructor', to: '/giang-day', label: 'Giảng dạy', show: hasRole('Instructor', 'Admin') },
    { key: 'organization', to: '/quan-ly-don-vi', label: 'Đơn vị', show: managesOrg },
    { key: 'admin', to: '/quan-tri', label: 'Quản trị', show: hasRole('Admin') },
  ].filter((s) => s.show)

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-5">
      <div className="flex items-center justify-between"><Logo /></div>
      {switchers.length > 1 && (
        <div className="flex gap-1 rounded-(--radius-control) bg-surface-2 p-1" role="tablist" aria-label="Khu vực">
          {switchers.map((s) => (
            <Link key={s.key} to={s.to} role="tab" aria-selected={s.key === area}
              className={`flex-1 rounded-(--radius-control) px-1 py-1.5 text-center text-[13px] font-semibold whitespace-nowrap transition-colors ${s.key === area ? 'bg-white text-brand-700' : 'text-ink-soft hover:text-ink'}`}>
              {s.label}
            </Link>
          ))}
        </div>
      )}
      <nav aria-label={areas[area].title} className="-mx-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2">
        {items.map(({ to, label, icon: Icon, end, badge, group }) => [
          group && <p key={`g-${group}`} className="mt-3 px-3 pb-1 text-xs font-semibold tracking-wide text-ink-muted uppercase">{group}</p>,
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition-colors ${isActive ? 'bg-brand-50 font-semibold text-brand-700' : 'text-ink-soft hover:bg-surface-2 hover:text-ink'}`}>
            <Icon className="size-5" aria-hidden="true" />{label}
            {badge && (() => {
              const n = badge === 'messages' ? unread : badge === 'notifications' ? unreadNotifications : pending?.[badge] ?? 0
              if (n <= 0) return null
              const label = badge === 'messages' ? 'cuộc trao đổi chưa đọc' : badge === 'notifications' ? 'thông báo chưa đọc' : 'việc cần xử lý'
              return (
                <span className={`ml-auto min-w-6 rounded-full px-1.5 text-center text-xs leading-6 font-bold text-white tabular-nums ${badge === 'messages' || badge === 'notifications' ? 'bg-brand-600' : 'bg-danger'}`}>
                  {n > 99 ? '99+' : n}<span className="sr-only"> {label}</span>
                </span>
              )
            })()}
          </NavLink>,
        ])}
      </nav>
      <div className="mt-auto flex flex-col gap-3">
        <Link to="/khoa-hoc" className="btn-soft">Xem trang khóa học</Link>
        {user && (
          <div className="flex items-center gap-3">
            <Avatar name={user.fullName} src={user.avatarUrl} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{user.fullName}</p>
              <p className="truncate text-sm text-ink-muted">{user.email}</p>
            </div>
            <button type="button" className="rounded-full p-2 text-ink-soft hover:bg-danger-50 hover:text-danger" aria-label="Đăng xuất"
              onClick={async () => { await logout(); toast.success('Đã đăng xuất'); navigate('/') }}>
              <LogOut className="size-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="min-h-svh bg-surface-2 lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 hidden h-svh border-r border-line/70 bg-white lg:block">{sidebar}</aside>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line/70 bg-white px-4 lg:hidden">
        <button type="button" className="rounded-(--radius-control) p-2 hover:bg-surface-2" onClick={() => setOpen(true)} aria-label="Mở menu">
          <Menu className="size-6" />
        </button>
        <Logo />
        <span className="ml-auto text-sm font-semibold text-ink-soft">{areas[area].title}</span>
        <NotificationBell />
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-ink/50" aria-label="Đóng menu" onClick={() => setOpen(false)} />
          <div className="rise-in absolute inset-y-0 left-0 w-[min(300px,85vw)] bg-white" style={{ animationDuration: '200ms' }}>
            <button type="button" className="absolute top-4 right-4 rounded-full p-2 hover:bg-surface-2" onClick={() => setOpen(false)} aria-label="Đóng"><X className="size-5" /></button>
            {sidebar}
          </div>
        </div>
      )}
      <main id="main" className="min-w-0 px-4 py-8 sm:px-8 lg:px-10 lg:pt-4 lg:pb-10">
        {/* Thanh trên (máy tính): việc cần xử lý của Admin và chuông thông báo realtime */}
        <div className="mx-auto mb-4 hidden max-w-6xl items-center justify-end gap-3 lg:flex">
          {area === 'admin' && pending && pending.total > 0 && (
            <span className="rounded-full bg-danger-50 px-3 py-1.5 text-sm font-semibold text-danger" role="status">{pending.total} việc cần xử lý</span>
          )}
          <NotificationBell />
        </div>
        <div className="mx-auto max-w-6xl"><Outlet /></div>
      </main>
    </div>
  )
}
