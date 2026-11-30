import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Flag } from 'lucide-react'
import { toast } from 'sonner'
import { Modal } from '../dashboard'
import { Spinner } from '../ui'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage } from '../../services/apiClient'
import { reportReasons, reportService, type ReportTarget } from '../../services/moderationApi'

/** Nút "Báo cáo" vi phạm cho hỏi đáp, tin nhắn, hồ sơ công khai. Chỉ hiện khi đã đăng nhập; Admin nhận thông báo và xử lý. */
export function ReportButton({ targetType, targetId, label = 'Báo cáo', className = '' }: { targetType: ReportTarget; targetId: string; label?: string; className?: string }) {
  const { isAuthenticated } = useAuth()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [sending, setSending] = useState(false)
  if (!isAuthenticated) return null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!reason) { toast.error('Chọn lý do báo cáo.'); return }
    if (reason === 'Other' && !details.trim()) { toast.error('Mô tả vi phạm khi chọn "Lý do khác".'); return }
    setSending(true)
    try {
      await reportService.create({ targetType, targetId, reason, details: details.trim() || undefined })
      toast.success('Đã gửi báo cáo. Admin sẽ xem xét sớm.')
      setOpen(false); setReason(''); setDetails('')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`inline-flex items-center gap-1 text-xs text-ink-muted hover:text-danger ${className}`} aria-label={label}>
        <Flag className="size-3.5" aria-hidden="true" />{label}
      </button>
      {open && createPortal(
        <Modal title="Báo cáo vi phạm" onClose={() => setOpen(false)}>
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-semibold">Lý do</legend>
              {Object.entries(reportReasons).map(([k, v]) => (
                <label key={k} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-3 hover:bg-surface-2">
                  <input type="radio" name="report-reason" value={k} checked={reason === k} onChange={() => setReason(k)} className="size-4 accent-brand-600" />{v}
                </label>
              ))}
            </fieldset>
            <label className="flex flex-col gap-1 text-sm font-semibold">Mô tả thêm <span className="font-normal text-ink-muted">(không bắt buộc, trừ "Lý do khác")</span>
              <textarea className="input min-h-20 py-2 font-normal" maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} />
            </label>
            <p className="text-xs text-ink-muted">Người bị báo cáo không biết ai đã báo cáo. Báo cáo sai sự thật nhiều lần có thể bị hạn chế tài khoản.</p>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Hủy</button>
              <button type="submit" className="btn-primary" disabled={sending}>{sending && <Spinner className="size-4" />}Gửi báo cáo</button>
            </div>
          </form>
        </Modal>,
        document.body,
      )}
    </>
  )
}
