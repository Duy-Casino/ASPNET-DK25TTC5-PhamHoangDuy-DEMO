import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { Ban, Check, Eye, EyeOff, Globe, Lock, RotateCcw, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Modal, PageHeader, Panel, SelectField } from '../../components/dashboard'
import { ErrorState, Field, Pagination, Skeleton, Spinner } from '../../components/ui'
import { useAsync, useDocumentTitle } from '../../hooks/useAsync'
import { getErrorMessage } from '../../services/apiClient'
import {
  adminModerationService, reportReasons, reportStatusLabel, reportTargetLabel,
  type ContentReport, type ReportStatus, type ReportTarget, type SitePage,
} from '../../services/moderationApi'
import { PortfolioView } from '../profile/PortfolioPage'
import { formatDateTime, formatRelative } from '../../utils/format'

const statusStyle: Record<ReportStatus, string> = { Open: 'bg-danger-50 text-danger', Resolved: 'bg-success-50 text-success', Dismissed: 'bg-surface-3 text-ink-soft' }
const removeLabel: Record<ReportTarget, string> = { LessonQuestion: 'Xóa câu hỏi', LessonAnswer: 'Xóa câu trả lời', Message: 'Gỡ tin nhắn', Profile: 'Ẩn hồ sơ' }

/** Báo cáo vi phạm: người dùng báo cáo hỏi đáp, tin nhắn, hồ sơ công khai; Admin gỡ nội dung hoặc bỏ qua, hai bên được thông báo. */
export function AdminReportsPage() {
  useDocumentTitle('Báo cáo vi phạm')
  const [status, setStatus] = useState<ReportStatus | ''>('Open')
  const [type, setType] = useState<ReportTarget | ''>('')
  const [page, setPage] = useState(1)
  const { data, loading, error, reload } = useAsync(() => adminModerationService.reports({ status, type, page }), [status, type, page])
  const [acting, setActing] = useState<{ report: ContentReport; remove: boolean } | null>(null)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Báo cáo vi phạm" description="Người dùng báo cáo câu hỏi, câu trả lời trong bài học, tin nhắn và hồ sơ năng lực công khai. Xử lý một báo cáo sẽ đóng mọi báo cáo cùng nội dung." />
      <Panel>
        <div className="mb-4 grid max-w-xl gap-3 sm:grid-cols-2">
          <SelectField label="Trạng thái" value={status} onChange={(v) => { setStatus(v as ReportStatus | ''); setPage(1) }}>
            <option value="">Tất cả</option>
            {(Object.keys(reportStatusLabel) as ReportStatus[]).map((s) => <option key={s} value={s}>{reportStatusLabel[s]}</option>)}
          </SelectField>
          <SelectField label="Loại nội dung" value={type} onChange={(v) => { setType(v as ReportTarget | ''); setPage(1) }}>
            <option value="">Tất cả</option>
            {(Object.keys(reportTargetLabel) as ReportTarget[]).map((t) => <option key={t} value={t}>{reportTargetLabel[t]}</option>)}
          </SelectField>
        </div>
        {error ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <Skeleton className="h-48" /> : data?.items.length === 0 ? (
          <p className="rounded-(--radius-card) bg-surface-2 p-6 text-center text-ink-soft">Không có báo cáo nào.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {data?.items.map((r) => (
              <li key={r.id} className="rounded-(--radius-card) border border-line/70 p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusStyle[r.status]}`}>{reportStatusLabel[r.status]}</span>
                  <span className="font-semibold">{reportTargetLabel[r.targetType]}</span>
                  <span className="text-ink-muted">· {reportReasons[r.reason] ?? r.reason} · {formatRelative(r.createdAt)}</span>
                  {r.reportsOnTarget > 1 && <span className="rounded-full bg-sun-100 px-2 py-0.5 text-xs font-semibold text-accent-700">{r.reportsOnTarget} lượt báo cáo</span>}
                </div>
                <blockquote className="mt-2 rounded-lg bg-surface-2 p-3 text-sm whitespace-pre-line">{r.snapshot}</blockquote>
                {r.details && <p className="mt-2 text-sm"><b>Mô tả của người báo cáo:</b> {r.details}</p>}
                <p className="mt-2 text-xs text-ink-muted">
                  Người báo cáo: {r.reporterName} · Tác giả nội dung: {r.targetUserName ?? 'không rõ'}{r.targetUserEmail && ` (${r.targetUserEmail})`}
                  {r.link && <> · <Link to={r.link} target="_blank" className="underline">Xem nơi đăng</Link></>}
                </p>
                {r.status === 'Open' ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="btn min-h-9 bg-danger px-3 text-sm text-white hover:opacity-90" onClick={() => setActing({ report: r, remove: true })}>
                      <Ban className="size-4" aria-hidden="true" />{removeLabel[r.targetType]}
                    </button>
                    <button type="button" className="btn-soft min-h-9 px-3 text-sm" onClick={() => setActing({ report: r, remove: false })}>
                      <Check className="size-4" aria-hidden="true" />Không vi phạm
                    </button>
                    {r.targetUserEmail && <Link to={`/quan-tri/nguoi-dung?q=${encodeURIComponent(r.targetUserEmail)}`} className="btn-ghost min-h-9 px-3 text-sm">Mở tài khoản tác giả</Link>}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-ink-muted">Xử lý {r.resolvedAt && formatDateTime(r.resolvedAt)}{r.adminNote && ` · Ghi chú: ${r.adminNote}`}</p>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4"><Pagination page={page} totalPages={data?.totalPages ?? 1} onChange={setPage} /></div>
      </Panel>
      {acting && <ResolveModal {...acting} onClose={() => setActing(null)} onDone={() => { setActing(null); reload() }} />}
    </div>
  )
}

function ResolveModal({ report, remove, onClose, onDone }: { report: ContentReport; remove: boolean; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const submit = async () => {
    setSaving(true)
    try {
      await adminModerationService.resolve(report.id, remove, note.trim() || undefined)
      toast.success(remove ? 'Đã gỡ nội dung vi phạm' : 'Đã đánh dấu không vi phạm')
      onDone()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal title={remove ? removeLabel[report.targetType] : 'Đánh dấu không vi phạm'} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-ink-soft">
          {remove
            ? report.targetType === 'Profile' ? 'Hồ sơ năng lực sẽ bị ẩn khỏi công khai; người dùng nhận thông báo kèm ghi chú.' : 'Nội dung sẽ bị gỡ; tác giả nhận thông báo kèm ghi chú.'
            : 'Báo cáo được đóng, nội dung giữ nguyên.'} Người báo cáo được thông báo kết quả.
        </p>
        <Field label="Ghi chú (tác giả và người báo cáo thấy)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Hủy</button>
          <button type="button" className={remove ? 'btn bg-danger text-white hover:opacity-90' : 'btn-primary'} onClick={submit} disabled={saving}>
            {saving && <Spinner className="size-4" />}Xác nhận
          </button>
        </div>
      </div>
    </Modal>
  )
}

/** Admin xem hồ sơ năng lực của người dùng và ẩn/hiện khi nội dung không phù hợp. */
export function UserPortfolioModal({ userId, name, onClose }: { userId: string; name: string; onClose: () => void }) {
  const { data, loading, error, reload } = useAsync(() => adminModerationService.portfolio(userId), [userId])
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const toggle = async (hidden: boolean) => {
    if (hidden && !reason.trim()) { toast.error('Ghi lý do ẩn hồ sơ để người dùng biết cần sửa gì.'); return }
    setSaving(true)
    try {
      await adminModerationService.setProfileHidden(userId, hidden, reason.trim())
      toast.success(hidden ? 'Đã ẩn hồ sơ năng lực' : 'Đã hiện lại hồ sơ năng lực')
      setReason('')
      reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal title={`Hồ sơ năng lực · ${name}`} onClose={onClose} wide>
      {error ? <ErrorState message={error} onRetry={reload} /> : loading || !data ? <Skeleton className="h-60" /> : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-3 rounded-(--radius-card) bg-surface-2 p-4 text-sm">
            {data.hiddenByAdmin ? <EyeOff className="size-4 text-danger" aria-hidden="true" /> : data.isPublic ? <Globe className="size-4 text-success" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
            <span className="flex-1">
              {data.hiddenByAdmin ? <><b className="text-danger">Đang bị Admin ẩn</b>{data.hiddenReason && `: ${data.hiddenReason}`}</> : data.isPublic ? <>Đang công khai tại <Link to={`/ho-so/${data.slug}`} target="_blank" className="underline">/ho-so/{data.slug}</Link></> : 'Người dùng để riêng tư'}
            </span>
            {data.hiddenByAdmin
              ? <button type="button" className="btn-soft min-h-9 px-3" disabled={saving} onClick={() => toggle(false)}><Eye className="size-4" aria-hidden="true" />Hiện lại</button>
              : (
                <div className="flex flex-wrap items-center gap-2">
                  <input className="input min-h-9 w-64 py-1.5 text-sm" placeholder="Lý do ẩn (bắt buộc)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} aria-label="Lý do ẩn hồ sơ" />
                  <button type="button" className="btn min-h-9 bg-danger px-3 text-white hover:opacity-90" disabled={saving} onClick={() => toggle(true)}><EyeOff className="size-4" aria-hidden="true" />Ẩn hồ sơ</button>
                </div>
              )}
          </div>
          <div className="max-h-[60vh] overflow-y-auto"><PortfolioView p={data} /></div>
        </div>
      )}
    </Modal>
  )
}

/** Admin sửa trang Giới thiệu, Chính sách; trống thì website dùng nội dung mặc định. */
export function AdminSitePagesPage() {
  useDocumentTitle('Trang nội dung')
  const { data, loading, error, reload } = useAsync(() => adminModerationService.pages(), [])
  const [slug, setSlug] = useState('gioi-thieu')
  const cur = data?.find((p) => p.slug === slug)
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Trang nội dung" description="Sửa trang Giới thiệu và Chính sách. Trang chưa sửa dùng nội dung mặc định có sẵn; nội dung được lọc an toàn trước khi lưu." />
      <div role="tablist" aria-label="Trang" className="flex gap-2">
        {data?.map((p) => (
          <button key={p.slug} type="button" role="tab" aria-selected={slug === p.slug} onClick={() => setSlug(p.slug)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${slug === p.slug ? 'bg-brand-600 text-white' : 'bg-white text-ink-soft hover:bg-surface-3'}`}>
            {p.title}{p.isCustomized && ' · đã sửa'}
          </button>
        ))}
      </div>
      {error ? <ErrorState message={error} onRetry={reload} /> : loading || !cur ? <Skeleton className="h-80" /> : <PageEditor key={cur.slug} page={cur} onSaved={reload} />}
    </div>
  )
}

const starter = (title: string) => `<h2>${title}</h2>\n<p>Nội dung đoạn văn...</p>\n<h3>Mục nhỏ</h3>\n<ul>\n  <li>Ý thứ nhất</li>\n  <li>Ý thứ hai</li>\n</ul>`

function PageEditor({ page, onSaved }: { page: SitePage; onSaved: () => void }) {
  const [title, setTitle] = useState(page.title)
  const [html, setHtml] = useState(page.contentHtml ?? '')
  const [saving, setSaving] = useState(false)
  const [preview, setPreview] = useState('')
  useEffect(() => { const t = window.setTimeout(() => setPreview(DOMPurify.sanitize(html)), 250); return () => window.clearTimeout(t) }, [html])
  const path = page.slug === 'gioi-thieu' ? '/gioi-thieu' : `/chinh-sach/${page.slug}`

  const save = async () => {
    setSaving(true)
    try {
      await adminModerationService.savePage(page.slug, title.trim(), html)
      toast.success('Đã lưu trang, website hiển thị ngay')
      onSaved()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }
  const reset = async () => {
    if (!window.confirm('Khôi phục nội dung mặc định? Nội dung đã sửa sẽ bị xóa.')) return
    try {
      await adminModerationService.resetPage(page.slug)
      toast.success('Đã khôi phục nội dung mặc định')
      onSaved()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink-soft">
            {page.isCustomized ? <>Đang dùng nội dung đã sửa{page.updatedAt && ` (cập nhật ${formatDateTime(page.updatedAt)})`}.</> : 'Đang dùng nội dung mặc định của website.'}{' '}
            <Link to={path} target="_blank" className="font-semibold text-brand-700 underline">Xem trang</Link>
          </p>
          <Field label="Tiêu đề trang" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Nội dung (HTML: h2, h3, p, ul, li, a, strong...)
            <textarea className="input min-h-[420px] py-3 font-mono text-sm font-normal" value={html} onChange={(e) => setHtml(e.target.value)} spellCheck={false} />
          </label>
          {!html && <button type="button" className="btn-ghost w-fit text-sm" onClick={() => setHtml(starter(title))}>Chèn mẫu bố cục</button>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={save} disabled={saving || html.trim().length < 20 || title.trim().length < 2}>
              {saving ? <Spinner className="size-4" /> : <Save className="size-4" aria-hidden="true" />}Lưu và xuất bản
            </button>
            {page.isCustomized && <button type="button" className="btn-soft" onClick={reset}><RotateCcw className="size-4" aria-hidden="true" />Khôi phục mặc định</button>}
          </div>
        </div>
      </Panel>
      <Panel title="Xem trước">
        {preview ? <div className="prose-content" dangerouslySetInnerHTML={{ __html: preview }} /> : <p className="text-ink-soft">Nhập nội dung để xem trước.</p>}
      </Panel>
    </div>
  )
}
