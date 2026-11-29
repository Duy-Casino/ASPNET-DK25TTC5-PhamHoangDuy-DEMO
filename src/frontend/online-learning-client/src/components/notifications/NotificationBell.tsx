import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell, BellRing } from 'lucide-react'
import { Spinner } from '../ui'
import { useNotifications } from '../../contexts/NotificationContext'
import { notificationService } from '../../services/api'
import type { Notification } from '../../types/api'
import { formatRelative } from '../../utils/format'

/**
 * Chuông thông báo dùng chung (trang công khai, trang học viên, giảng viên, quản trị): số chưa đọc cập nhật realtime,
 * chuông rung nhẹ khi có thông báo mới, danh sách 10 thông báo mới nhất, gợi ý bật thông báo trình duyệt.
 */
export function NotificationBell({ align = 'right' }: { align?: 'left' | 'right' }) {
  const { unread, incoming, setUnread, open: openItem, browserPermission, requestBrowserPermission, refreshUnread } = useNotifications()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Notification[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [ring, setRing] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()

  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  // Chuông rung khi có thông báo mới (tắt khi người dùng chọn giảm chuyển động)
  const latest = incoming[0]?.id
  useEffect(() => {
    if (!latest || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setRing(true)
    const t = window.setTimeout(() => setRing(false), 1200)
    return () => window.clearTimeout(t)
  }, [latest])

  useEffect(() => {
    if (!open) return
    setFailed(false)
    refreshUnread()
    notificationService.mine(1).then((r) => setItems(r.items)).catch(() => setFailed(true))
  }, [open, refreshUnread])

  // Gộp thông báo realtime vào danh sách đang mở
  const list = items === null ? null : [...incoming.filter((n) => !items.some((x) => x.id === n.id)), ...items].slice(0, 10)

  const click = (n: Notification) => {
    setItems((l) => l?.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)) ?? l)
    setOpen(false)
    openItem(n)
  }
  const markAll = async () => {
    setItems((l) => l?.map((x) => ({ ...x, isRead: true })) ?? l)
    setUnread(0)
    try { await notificationService.markAllRead() } catch { refreshUnread() }
  }

  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
        className="relative flex size-11 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink active:scale-95">
        {ring ? <BellRing className="bell-ring size-5 text-brand-600" aria-hidden="true" /> : <Bell className="size-5" aria-hidden="true" />}
        {unread > 0 && (
          <span className="absolute top-1 right-1 flex min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] leading-5 font-bold text-white tabular-nums">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label="Thông báo"
          className={`rise-in card absolute z-50 mt-2 w-[min(380px,calc(100vw-2rem))] overflow-hidden shadow-(--shadow-lift) ${align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left'}`}
          style={{ animationDuration: '180ms' }}>
          <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3">
            <p className="font-display font-semibold">Thông báo</p>
            <button type="button" className="text-sm font-semibold text-brand-700 hover:underline disabled:text-ink-muted disabled:no-underline"
              onClick={markAll} disabled={unread === 0 && !list?.some((n) => !n.isRead)}>
              Đánh dấu đã đọc tất cả
            </button>
          </div>
          {browserPermission === 'default' && (
            <div className="flex items-center gap-3 border-b border-line/70 bg-brand-50 px-4 py-2.5 text-sm">
              <BellRing className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
              <span className="flex-1">Nhận thông báo cả khi đang ở tab khác.</span>
              <button type="button" onClick={() => void requestBrowserPermission()} className="font-semibold text-brand-700 hover:underline">Bật</button>
            </div>
          )}
          <div className="max-h-[420px] overflow-y-auto">
            {failed ? (
              <p className="p-6 text-center text-ink-soft">Không tải được thông báo. Thử lại sau.</p>
            ) : list === null ? (
              <div className="flex justify-center p-8"><Spinner className="size-5 text-brand-600" /></div>
            ) : list.length === 0 ? (
              <div className="flex flex-col items-center gap-2 p-8 text-center">
                <Bell className="size-8 text-ink-muted" aria-hidden="true" />
                <p className="font-semibold">Chưa có thông báo</p>
                <p className="text-sm text-ink-soft">Thông báo về đơn hàng, lịch học, khóa học và chứng chỉ sẽ hiện ở đây ngay khi có.</p>
              </div>
            ) : (
              <ul>
                {list.map((n) => (
                  <li key={n.id}>
                    <button type="button" onClick={() => click(n)}
                      className={`flex w-full gap-3 border-b border-line/50 px-4 py-3 text-left transition-colors hover:bg-surface-2 ${n.isRead ? '' : 'bg-brand-50/60'}`}>
                      <span className={`mt-2 size-2 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-brand-600'}`} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{n.title}<span className="sr-only">{n.isRead ? '' : ' (chưa đọc)'}</span></span>
                        <span className="mt-0.5 line-clamp-2 block text-sm text-ink-soft">{n.message}</span>
                        <span className="mt-1 block text-xs text-ink-muted">{formatRelative(n.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link to="/hoc-vien/thong-bao" className="block border-t border-line/70 px-4 py-2.5 text-center text-sm font-semibold text-brand-700 hover:bg-surface-2">Xem tất cả thông báo</Link>
        </div>
      )}
    </div>
  )
}
