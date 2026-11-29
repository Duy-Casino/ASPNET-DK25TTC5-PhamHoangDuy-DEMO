import { useEffect, useState } from 'react'
import { Bell, BellRing, CheckCheck, Wifi, WifiOff } from 'lucide-react'
import { PageHeader, Panel } from '../../components/dashboard'
import { ErrorState, Pagination, Skeleton } from '../../components/ui'
import { useNotifications } from '../../contexts/NotificationContext'
import { useAsync, useDocumentTitle } from '../../hooks/useAsync'
import { notificationService } from '../../services/api'
import type { Notification } from '../../types/api'
import { formatDateTime, formatRelative } from '../../utils/format'

/** Toàn bộ thông báo của người dùng: thông báo mới hiện ngay đầu danh sách (realtime), đánh dấu đã đọc, bật thông báo trình duyệt. */
export default function NotificationsPage() {
  useDocumentTitle('Thông báo')
  const { unread, incoming, setUnread, open, live, browserPermission, requestBrowserPermission } = useNotifications()
  const [page, setPage] = useState(1)
  const { data, loading, error, reload } = useAsync(() => notificationService.mine(page), [page])
  const [read, setRead] = useState<Set<string>>(new Set())
  useEffect(() => { setRead(new Set()) }, [data])

  const items: Notification[] = [
    ...(page === 1 ? incoming.filter((n) => !data?.items.some((x) => x.id === n.id)) : []),
    ...(data?.items ?? []),
  ].map((n) => (read.has(n.id) ? { ...n, isRead: true } : n))

  const markAll = async () => {
    setUnread(0)
    setRead(new Set(items.map((n) => n.id)))
    await notificationService.markAllRead().catch(() => reload())
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Thông báo" description="Cập nhật về đơn hàng, lịch học, lớp học, khóa học và chứng chỉ. Thông báo mới hiện ngay khi có."
        actions={<button type="button" className="btn-soft" onClick={markAll} disabled={unread === 0}><CheckCheck className="size-4" aria-hidden="true" />Đánh dấu đã đọc tất cả</button>} />

      <div className="flex flex-wrap gap-3 text-sm">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold ${live ? 'bg-success-50 text-success' : 'bg-sun-100 text-accent-700'}`}>
          {live ? <Wifi className="size-4" aria-hidden="true" /> : <WifiOff className="size-4" aria-hidden="true" />}
          {live ? 'Đang nhận thông báo tức thời' : 'Đang kết nối lại, thông báo vẫn được lưu'}
        </span>
        {browserPermission === 'default' && (
          <button type="button" onClick={() => void requestBrowserPermission()} className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 font-semibold text-brand-700 hover:bg-brand-100">
            <BellRing className="size-4" aria-hidden="true" />Bật thông báo trên trình duyệt
          </button>
        )}
        {browserPermission === 'granted' && <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-3 px-3 py-1.5 text-ink-soft">Đã bật thông báo trình duyệt</span>}
        {browserPermission === 'denied' && <span className="rounded-full bg-surface-3 px-3 py-1.5 text-ink-soft">Trình duyệt đang chặn thông báo (bật lại trong cài đặt trang web)</span>}
      </div>

      <Panel>
        {error ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <Skeleton className="h-60" /> : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center">
            <Bell className="size-10 text-ink-muted" aria-hidden="true" />
            <p className="text-lg font-semibold">Chưa có thông báo</p>
          </div>
        ) : (
          <ul className="-mx-2 flex flex-col">
            {items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => { setRead((s) => new Set(s).add(n.id)); open(n) }}
                  className={`flex w-full gap-3 rounded-xl px-3 py-3.5 text-left transition-colors hover:bg-surface-2 ${n.isRead ? '' : 'bg-brand-50/60'}`}>
                  <span className={`mt-2 size-2.5 shrink-0 rounded-full ${n.isRead ? 'bg-line' : 'bg-brand-600'}`} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className={n.isRead ? 'font-semibold' : 'font-bold'}>{n.title}<span className="sr-only">{n.isRead ? '' : ' (chưa đọc)'}</span></span>
                      <time className="text-xs text-ink-muted" dateTime={n.createdAt} title={formatDateTime(n.createdAt)}>{formatRelative(n.createdAt)}</time>
                    </span>
                    <span className="mt-0.5 block text-sm text-ink-soft">{n.message}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4"><Pagination page={page} totalPages={data?.totalPages ?? 1} onChange={setPage} /></div>
      </Panel>
    </div>
  )
}
