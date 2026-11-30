import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr'
import { toast } from 'sonner'
import { useAuth } from '../hooks/useAuth'
import { apiClient, tokenStore } from '../services/apiClient'
import { notificationService } from '../services/api'
import type { Notification } from '../types/api'

/** Số việc Admin cần xử lý (huy hiệu menu quản trị). */
export interface AdminPendingCounts {
  coursesPendingReview: number; instructorApplications: number; organizations: number; refundRequests: number
  payoutRequests: number; supportRequests: number; supportChats: number; reports: number; total: number
}

interface NotificationState {
  unread: number
  /** Thông báo mới nhận realtime trong phiên này (chuông gộp vào danh sách khi mở). */
  incoming: Notification[]
  live: boolean
  pending: AdminPendingCounts | null
  browserPermission: NotificationPermission | 'unsupported'
  refreshUnread: () => void
  refreshPending: () => void
  setUnread: (n: number | ((n: number) => number)) => void
  requestBrowserPermission: () => Promise<void>
  open: (n: Notification) => void
}

const Ctx = createContext<NotificationState | null>(null)

const permissionOf = (): NotificationPermission | 'unsupported' =>
  typeof window !== 'undefined' && 'Notification' in window ? window.Notification.permission : 'unsupported'

/** Gắn "(3) " trước tiêu đề tab khi có thông báo chưa đọc, giữ nguyên tiêu đề trang đặt. */
function useTitleBadge(count: number) {
  useEffect(() => {
    const strip = (t: string) => t.replace(/^\(\d+\+?\) /, '')
    const apply = () => {
      const base = strip(document.title)
      const next = count > 0 ? `(${count > 99 ? '99+' : count}) ${base}` : base
      if (document.title !== next) document.title = next
    }
    apply()
    const el = document.querySelector('title')
    if (!el) return
    const mo = new MutationObserver(apply)
    mo.observe(el, { childList: true })
    return () => { mo.disconnect(); document.title = strip(document.title) }
  }, [count])
}

/**
 * Thông báo realtime cho người đã đăng nhập: nhận qua SignalR (/hubs/notifications) ngay khi có cập nhật,
 * hiện popup nhắc (kèm nút "Xem"), thông báo trình duyệt khi tab đang ẩn (nếu người dùng cho phép), số chưa đọc trên chuông và tiêu đề tab.
 * Admin nhận thêm tín hiệu cập nhật số việc cần xử lý. Mất kết nối thì tự nối lại và tạm hỏi lại mỗi phút.
 */
export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, hasRole } = useAuth()
  const navigate = useNavigate()
  const isAdmin = hasRole('Admin')
  const [unread, setUnread] = useState(0)
  const [incoming, setIncoming] = useState<Notification[]>([])
  const [live, setLive] = useState(false)
  const [pending, setPending] = useState<AdminPendingCounts | null>(null)
  const [browserPermission, setBrowserPermission] = useState(permissionOf)
  const pendingTimer = useRef<number | undefined>(undefined)

  const refreshUnread = useCallback(() => {
    if (!isAuthenticated) return
    notificationService.unreadCount().then((r) => setUnread(r.count)).catch(() => undefined)
  }, [isAuthenticated])

  const refreshPending = useCallback(() => {
    if (!isAdmin) return
    window.clearTimeout(pendingTimer.current)
    // Gộp nhiều tín hiệu liên tiếp (ví dụ thông báo tới nhiều Admin) thành một lần gọi
    pendingTimer.current = window.setTimeout(() => {
      apiClient.get<AdminPendingCounts>('/api/admin/pending-counts').then((r) => setPending(r.data)).catch(() => undefined)
    }, 300)
  }, [isAdmin])

  const open = useCallback((n: Notification) => {
    if (!n.isRead) {
      setUnread((c) => Math.max(0, c - 1))
      setIncoming((list) => list.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)))
      notificationService.markRead(n.id).catch(() => undefined)
    }
    if (n.link) {
      if (/^https?:\/\//i.test(n.link)) window.location.assign(n.link)
      else navigate(n.link)
    }
  }, [navigate])
  const openRef = useRef(open)
  openRef.current = open

  // Trạng thái ban đầu và khi đổi tài khoản
  useEffect(() => {
    setIncoming([])
    if (!isAuthenticated) { setUnread(0); setPending(null); return }
    refreshUnread()
    refreshPending()
  }, [isAuthenticated, user?.id, refreshUnread, refreshPending])

  // Kết nối realtime
  useEffect(() => {
    if (!isAuthenticated) return
    const conn: HubConnection = new HubConnectionBuilder()
      .withUrl(`${apiClient.defaults.baseURL ?? ''}/hubs/notifications`, { accessTokenFactory: () => tokenStore.get() ?? '' })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(LogLevel.Critical)
      .build()

    conn.on('notification', (n: Notification) => {
      setUnread((c) => c + 1)
      setIncoming((list) => (list.some((x) => x.id === n.id) ? list : [n, ...list].slice(0, 20)))
      const important = !!n.link && /lich-hoc|thanh-toan|don-hang|hoan-tien/.test(n.link)
      toast(n.title, {
        id: n.id,
        description: n.message,
        duration: important ? 15000 : 8000,
        action: n.link ? { label: 'Xem', onClick: () => openRef.current(n) } : undefined,
      })
      if (document.hidden && permissionOf() === 'granted') {
        try {
          const bn = new window.Notification(n.title, { body: n.message, tag: n.id, icon: '/favicon.svg' })
          bn.onclick = () => { window.focus(); openRef.current(n); bn.close() }
        } catch { /* một số trình duyệt chỉ cho thông báo qua service worker */ }
      }
    })
    conn.on('pendingChanged', () => refreshPending())
    conn.onreconnecting(() => setLive(false))
    conn.onreconnected(() => { setLive(true); refreshUnread(); refreshPending() })
    conn.onclose(() => setLive(false))
    conn.start().then(() => setLive(true)).catch(() => setLive(false))
    return () => { void conn.stop(); setLive(false) }
  }, [isAuthenticated, user?.id, refreshUnread, refreshPending])

  // Dự phòng: hỏi lại mỗi phút khi không có kết nối realtime, và khi quay lại tab
  useEffect(() => {
    if (!isAuthenticated) return
    const onFocus = () => { refreshUnread(); refreshPending() }
    window.addEventListener('focus', onFocus)
    const t = live ? undefined : window.setInterval(onFocus, 60_000)
    return () => { window.removeEventListener('focus', onFocus); window.clearInterval(t) }
  }, [isAuthenticated, live, refreshUnread, refreshPending])

  useTitleBadge(isAuthenticated ? unread : 0)

  const requestBrowserPermission = useCallback(async () => {
    if (permissionOf() === 'unsupported') return
    const p = await window.Notification.requestPermission()
    setBrowserPermission(p)
    if (p === 'granted') toast.success('Đã bật thông báo trên trình duyệt')
    else if (p === 'denied') toast.info('Trình duyệt đang chặn thông báo. Bạn có thể bật lại trong phần cài đặt trang web của trình duyệt.')
  }, [])

  const value = useMemo<NotificationState>(() => ({
    unread, incoming, live, pending, browserPermission, refreshUnread, refreshPending, setUnread, requestBrowserPermission, open,
  }), [unread, incoming, live, pending, browserPermission, refreshUnread, refreshPending, requestBrowserPermission, open])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNotifications() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useNotifications phải nằm trong NotificationProvider')
  return ctx
}
