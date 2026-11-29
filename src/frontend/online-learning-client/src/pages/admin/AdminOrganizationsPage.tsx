import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { DataTable, Modal, PageHeader, Panel, SelectField } from '../../components/dashboard'
import { EmptyState, ErrorState, Field, Pagination, Skeleton, Spinner, TextArea } from '../../components/ui'
import { useAsync, useDebounce, useDocumentTitle } from '../../hooks/useAsync'
import { getErrorMessage } from '../../services/apiClient'
import {
  adminOrganizationService, orgStatusLabel, orgStatusStyle, orgTypeLabel, type AdminOrganization, type OrganizationStatus, type OrganizationType,
} from '../../services/organizationApi'
import { formatDate, formatNumber, formatPrice } from '../../utils/format'
import { OrganizationDetailModal } from './AdminOrganizationDetail'

type Action = 'approve' | 'reject' | 'suspend' | 'share'

/** Admin duyệt đơn vị liên kết, tạm ngừng/mở lại và đặt tỷ lệ chia doanh thu riêng. */
export default function AdminOrganizationsPage() {
  useDocumentTitle('Đơn vị liên kết')
  const [status, setStatus] = useState<OrganizationStatus | ''>('')
  const [type, setType] = useState<OrganizationType | ''>('')
  const [params, setParams] = useSearchParams()
  const detailId = params.get('id')
  const openDetail = (id: string | null) => setParams(id ? { id } : {}, { replace: true })
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounce(keyword)
  const { data, loading, error, reload } = useAsync(() => adminOrganizationService.list({ status, type, keyword: q || undefined, page }), [status, type, q, page])
  const [action, setAction] = useState<{ type: Action; org: AdminOrganization } | null>(null)

  const reactivate = async (o: AdminOrganization) => {
    try {
      await adminOrganizationService.reactivate(o.id)
      toast.success(`Đã mở lại ${o.name}`)
      reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Đơn vị liên kết" description="Trung tâm, trường học, doanh nghiệp bán khóa học trên EduViet. Xác minh pháp nhân trước khi duyệt; doanh thu khóa học của đơn vị ghi vào sổ riêng của đơn vị." />
      <Panel>
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <Field label="Tìm đơn vị" type="search" value={keyword} placeholder="Tên, email, mã số thuế, người đại diện" onChange={(e) => { setKeyword(e.target.value); setPage(1) }} />
          <SelectField label="Trạng thái" value={status} onChange={(v) => { setStatus(v as OrganizationStatus | ''); setPage(1) }}>
            <option value="">Tất cả</option>
            {(Object.keys(orgStatusLabel) as OrganizationStatus[]).map((s) => <option key={s} value={s}>{orgStatusLabel[s]}</option>)}
          </SelectField>
          <SelectField label="Loại đơn vị" value={type} onChange={(v) => { setType(v as OrganizationType | ''); setPage(1) }}>
            <option value="">Tất cả loại</option>
            {(Object.keys(orgTypeLabel) as OrganizationType[]).map((t) => <option key={t} value={t}>{orgTypeLabel[t]}</option>)}
          </SelectField>
        </div>
        {error ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <Skeleton className="h-48" /> : data?.items.length === 0 ? (
          <EmptyState title="Không có đơn vị nào">Đơn vị đăng ký tại trang "Đăng ký đơn vị liên kết" sẽ hiện ở đây.</EmptyState>
        ) : (
          <>
            <DataTable minWidth={1000} head={<><th>Đơn vị</th><th>Người đại diện</th><th>Pháp lý / liên hệ</th><th>Quy mô</th><th>Tỷ lệ</th><th>Trạng thái</th><th className="text-right">Thao tác</th></>}>
              {data?.items.map((o) => (
                <tr key={o.id}>
                  <td className="max-w-xs">
                    <button type="button" className="text-left font-semibold text-brand-700 hover:underline" onClick={() => openDetail(o.id)}>{o.name}</button>
                    <p className="text-xs text-ink-muted">{orgTypeLabel[o.type]} · đăng ký {formatDate(o.createdAt)}</p>
                    {o.shortDescription && <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{o.shortDescription}</p>}
                  </td>
                  <td><p className="font-medium">{o.ownerName}</p><p className="text-ink-muted">{o.ownerEmail}</p></td>
                  <td className="text-sm">
                    <p>MST: <b>{o.taxCode ?? '—'}</b></p>
                    <p className="text-ink-soft">{o.contactEmail}{o.contactPhone && ` · ${o.contactPhone}`}</p>
                    {o.address && <p className="text-ink-muted">{o.address}</p>}
                  </td>
                  <td className="text-sm tabular-nums">{o.memberCount} thành viên<br />{o.courseCount} khóa học<br />{formatPrice(o.grossSales, '0đ')}</td>
                  <td className="tabular-nums">{formatNumber(o.sharePercent)}%{o.customSharePercent === null && <span className="block text-xs text-ink-muted">mặc định</span>}</td>
                  <td>
                    <span className={`inline-flex rounded-(--radius-control) px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap ${orgStatusStyle[o.status]}`}>{orgStatusLabel[o.status]}</span>
                    {o.adminNote && <p className="mt-1 max-w-48 text-xs text-ink-soft">{o.adminNote}</p>}
                  </td>
                  <td>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button type="button" className="btn-ghost min-h-9 px-3 text-sm" onClick={() => openDetail(o.id)}>Chi tiết</button>
                      {o.status === 'Pending' && <>
                        <button type="button" className="btn-primary min-h-9 px-3 text-sm" onClick={() => setAction({ type: 'approve', org: o })}>Duyệt</button>
                        <button type="button" className="btn-ghost min-h-9 px-3 text-sm text-danger" onClick={() => setAction({ type: 'reject', org: o })}>Từ chối</button>
                      </>}
                      {o.status === 'Active' && <>
                        <button type="button" className="btn-soft min-h-9 px-3 text-sm" onClick={() => setAction({ type: 'share', org: o })}>Tỷ lệ</button>
                        <button type="button" className="btn-ghost min-h-9 px-3 text-sm text-danger" onClick={() => setAction({ type: 'suspend', org: o })}>Tạm ngừng</button>
                      </>}
                      {o.status === 'Suspended' && <button type="button" className="btn-soft min-h-9 px-3 text-sm" onClick={() => reactivate(o)}>Mở lại</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </DataTable>
            <div className="mt-6"><Pagination page={page} totalPages={data?.totalPages ?? 1} onChange={setPage} /></div>
          </>
        )}
      </Panel>
      {action && <ActionModal {...action} onClose={() => setAction(null)} onDone={() => { setAction(null); reload() }} />}
      {detailId && <OrganizationDetailModal id={detailId} onClose={() => openDetail(null)} onChanged={reload} />}
    </div>
  )
}

const titles: Record<Action, string> = { approve: 'Duyệt đơn vị', reject: 'Từ chối hồ sơ đơn vị', suspend: 'Tạm ngừng đơn vị', share: 'Tỷ lệ chia doanh thu' }

function ActionModal({ type, org, onClose, onDone }: { type: Action; org: AdminOrganization; onClose: () => void; onDone: () => void }) {
  const [share, setShare] = useState(org.customSharePercent === null ? '' : String(org.customSharePercent))
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const shareValue = share.trim() === '' ? null : Number(share)
    if (shareValue !== null && (Number.isNaN(shareValue) || shareValue < 0 || shareValue > 100)) { setError('Tỷ lệ từ 0 đến 100%'); return }
    if ((type === 'reject' || type === 'suspend') && note.trim().length < 5) { setError('Ghi lý do (ít nhất 5 ký tự), đơn vị sẽ thấy nội dung này.'); return }
    setSaving(true)
    try {
      if (type === 'approve') await adminOrganizationService.approve(org.id, shareValue, note.trim() || null)
      else if (type === 'reject') await adminOrganizationService.reject(org.id, note.trim())
      else if (type === 'suspend') await adminOrganizationService.suspend(org.id, note.trim())
      else await adminOrganizationService.setShare(org.id, shareValue)
      toast.success(type === 'approve' ? `Đã duyệt ${org.name}` : type === 'share' ? 'Đã cập nhật tỷ lệ' : type === 'reject' ? 'Đã từ chối hồ sơ' : `Đã tạm ngừng ${org.name}`)
      onDone()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={`${titles[type]}: ${org.name}`} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        {(type === 'approve' || type === 'share') && (
          <Field label="Tỷ lệ đơn vị được hưởng (%)" type="number" min={0} max={100} step={0.5} value={share} error={type === 'share' ? error ?? undefined : undefined}
            onChange={(e) => { setShare(e.target.value); setError(null) }} hint="Để trống để dùng tỷ lệ mặc định trong Cài đặt. Áp dụng cho đơn bán từ nay." />
        )}
        {type !== 'share' && (
          <TextArea label={type === 'approve' ? 'Ghi chú (không bắt buộc)' : 'Lý do (đơn vị sẽ thấy)'} rows={3} maxLength={500} value={note}
            error={type !== 'approve' ? error ?? undefined : undefined} onChange={(e) => { setNote(e.target.value); setError(null) }} />
        )}
        {type === 'approve' && <p className="text-sm text-ink-soft">Người đại diện {org.ownerName} được cấp vai trò Giảng viên để soạn khóa học, và mời được thành viên.</p>}
        {type === 'suspend' && <p className="text-sm text-ink-soft">Trang đơn vị bị ẩn và đơn vị không quản lý được; học viên đã mua vẫn học bình thường.</p>}
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-ghost" onClick={onClose}>Hủy</button>
          <button type="submit" className={type === 'reject' || type === 'suspend' ? 'btn bg-danger text-white hover:opacity-90' : 'btn-primary'} disabled={saving}>
            {saving && <Spinner className="size-4" />}{type === 'approve' ? 'Duyệt đơn vị' : type === 'reject' ? 'Từ chối' : type === 'suspend' ? 'Tạm ngừng' : 'Lưu tỷ lệ'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
