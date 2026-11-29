import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { DataTable, Modal, PageHeader, Panel, SelectField, StatCard } from '../../components/dashboard'
import { EmptyState, ErrorState, Field, Pagination, Skeleton, Spinner, TextArea } from '../../components/ui'
import { toast } from 'sonner'
import { getErrorMessage } from '../../services/apiClient'
import { useAsync, useDebounce, useDocumentTitle } from '../../hooks/useAsync'
import { adminClassService, classStatusLabel, classStatusStyle, deliveryModeShort, formatSessionTime, instructorClassService, platformLabel, type AdminClass } from '../../services/classApi'
import type { ClassStatus, DeliveryMode } from '../../types/api'

/** Admin theo dõi các lớp học: tình trạng tuyển sinh, lớp sắp đến hạn chưa đủ học viên, buổi học tiếp theo. */
export default function AdminClassesPage() {
  useDocumentTitle('Lớp học')
  const [status, setStatus] = useState<ClassStatus | ''>('')
  const [mode, setMode] = useState<DeliveryMode | ''>('')
  const [atRisk, setAtRisk] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [cancelling, setCancelling] = useState<AdminClass | null>(null)
  const q = useDebounce(keyword)
  const stats = useAsync(() => adminClassService.stats(), [])
  const { data, loading, error, reload } = useAsync(() => adminClassService.list({ status, mode, atRisk, keyword: q || undefined, page }), [status, mode, atRisk, q, page])
  const refresh = () => { reload(); stats.reload() }
  const confirm = async (c: AdminClass) => {
    if (!window.confirm(`Xác nhận mở lớp "${c.name}" ngay (hiện có ${c.seatsTaken}/${c.minStudents} học viên tối thiểu)?`)) return
    try {
      await instructorClassService.confirm(c.id)
      toast.success('Đã xác nhận mở lớp')
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }
  const day = (iso: string) => new Date(iso).toLocaleDateString('vi-VN')

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Lớp học" description="Lớp của các khóa học trực tuyến, kết hợp và học tại địa điểm. Lớp tự mở khi đủ tối thiểu; đến hạn chưa đủ thì mở hoặc hủy theo cài đặt của lớp (công việc nền chạy mỗi 15 phút)." />
      {stats.data && (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatCard label="Đang tuyển sinh" value={String(stats.data.open)} sub={`${stats.data.confirmed} lớp đã đủ điều kiện mở`} tone="brand" />
          <StatCard label="Có nguy cơ không đủ học viên" value={String(stats.data.atRisk)} sub={`Còn ≤ ${stats.data.atRiskDays} ngày đến hạn đăng ký`} tone="accent" />
          <StatCard label="Đang học" value={String(stats.data.ongoing)} sub={`${stats.data.studentsInActiveClasses} học viên trong các lớp đang hoạt động`} />
          <StatCard label="Buổi học 7 ngày tới" value={String(stats.data.sessionsNext7Days)} sub={`Hoàn thành khi dự ≥ ${stats.data.minAttendancePercent}% buổi (chỉnh trong Cài đặt)`} />
        </div>
      )}
      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className={`flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold ${atRisk ? 'bg-accent-600 text-white' : 'bg-accent-50 text-accent-700'}`}>
            <input type="checkbox" className="sr-only" checked={atRisk} onChange={(e) => { setAtRisk(e.target.checked); setPage(1) }} />
            Chỉ lớp có nguy cơ không đủ học viên{stats.data ? ` (${stats.data.atRisk})` : ''}
          </label>
        </div>
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <Field label="Tìm lớp" type="search" value={keyword} placeholder="Tên lớp, khóa học, giảng viên, đơn vị" onChange={(e) => { setKeyword(e.target.value); setPage(1) }} />
          <SelectField label="Tình trạng" value={status} onChange={(v) => { setStatus(v as ClassStatus | ''); setPage(1) }}>
            <option value="">Tất cả</option>
            {(Object.keys(classStatusLabel) as ClassStatus[]).map((s) => <option key={s} value={s}>{classStatusLabel[s]}</option>)}
          </SelectField>
          <SelectField label="Hình thức" value={mode} onChange={(v) => { setMode(v as DeliveryMode | ''); setPage(1) }}>
            <option value="">Tất cả</option>
            {(['LiveOnline', 'Blended', 'InPerson'] as DeliveryMode[]).map((m) => <option key={m} value={m}>{deliveryModeShort[m]}</option>)}
          </SelectField>
        </div>
        {error ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <Skeleton className="h-48" /> : data?.items.length === 0 ? (
          <EmptyState title="Chưa có lớp học">Giảng viên tạo lớp trong trang soạn khóa học, tab "Lớp học".</EmptyState>
        ) : (
          <>
            <DataTable minWidth={1160} head={<><th>Lớp</th><th>Khóa học</th><th>Hình thức</th><th>Khai giảng</th><th className="w-44">Sĩ số</th><th>Buổi tiếp theo</th><th>Tình trạng</th><th className="text-right">Thao tác</th></>}>
              {data?.items.map((c) => {
                const fill = Math.min(100, Math.round((c.seatsTaken / c.capacity) * 100))
                const below = c.status === 'Open' && c.seatsTaken < c.minStudents
                return (
                  <tr key={c.id}>
                    <td className="font-semibold">{c.name}</td>
                    <td className="max-w-64"><Link to={`/khoa-hoc/${c.courseSlug}`} className="font-medium hover:text-brand-700">{c.courseTitle}</Link>
                      <p className="text-xs text-ink-muted">{c.instructorName}{c.organizationName && ` · ${c.organizationName}`}</p></td>
                    <td className="text-sm">{deliveryModeShort[c.deliveryMode]}<span className="block text-ink-muted">{platformLabel[c.platform]}</span></td>
                    <td className="text-sm">{day(c.startDate)}<span className="block text-ink-muted">hạn ĐK {day(c.registrationDeadline)}</span></td>
                    <td>
                      <span className="block h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true"><span className={`block h-full rounded-full ${below ? 'bg-warning' : 'bg-brand-600'}`} style={{ width: `${fill}%` }} /></span>
                      <span className="mt-1 block text-xs tabular-nums">{c.seatsTaken}/{c.capacity} · tối thiểu {c.minStudents}</span>
                    </td>
                    <td className="text-sm">{c.nextSessionAt ? formatSessionTime(c.nextSessionAt) : '—'}<span className="block text-ink-muted">{c.sessionCount} buổi</span></td>
                    <td><span className={`inline-flex rounded-(--radius-control) px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap ${classStatusStyle[c.status]}`}>{classStatusLabel[c.status]}</span></td>
                    <td>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Link to={`/giang-day/khoa-hoc/${c.courseId}?tab=lop-hoc`} className="btn-soft min-h-9 px-3 text-sm">Quản lý lớp</Link>
                        {c.status === 'Open' && <button type="button" className="btn-ghost min-h-9 px-3 text-sm" onClick={() => confirm(c)}>Mở lớp</button>}
                        {(c.status === 'Open' || c.status === 'Confirmed' || c.status === 'Ongoing') && (
                          <button type="button" className="btn-ghost min-h-9 px-3 text-sm text-danger" onClick={() => setCancelling(c)}>Hủy lớp</button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </DataTable>
            <div className="mt-6"><Pagination page={page} totalPages={data?.totalPages ?? 1} onChange={setPage} /></div>
          </>
        )}
      </Panel>
      {cancelling && <CancelClassModal cls={cancelling} onClose={() => setCancelling(null)} onDone={() => { setCancelling(null); refresh() }} />}
    </div>
  )
}

function CancelClassModal({ cls, onClose, onDone }: { cls: AdminClass; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (reason.trim().length < 5) { toast.error('Ghi lý do hủy lớp (ít nhất 5 ký tự).'); return }
    setSaving(true)
    try {
      await instructorClassService.cancel(cls.id, reason.trim())
      toast.success(`Đã hủy lớp ${cls.name}`)
      onDone()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal title={`Hủy lớp: ${cls.name}`} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <p className="text-ink-soft">{cls.courseTitle}. {cls.seatsTaken} học viên sẽ được thông báo; học viên đã thanh toán được tạo yêu cầu hoàn tiền (xử lý ở trang Yêu cầu hoàn tiền) hoặc tự chuyển lớp.</p>
        <TextArea label="Lý do (học viên và giảng viên sẽ thấy)" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-ghost" onClick={onClose}>Không hủy</button>
          <button type="submit" className="btn bg-danger text-white hover:opacity-90" disabled={saving}>{saving && <Spinner className="size-4" />}Hủy lớp</button>
        </div>
      </form>
    </Modal>
  )
}
