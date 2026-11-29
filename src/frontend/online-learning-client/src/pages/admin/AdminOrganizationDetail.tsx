import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { DataTable, Modal, StatusBadge } from '../../components/dashboard'
import { Avatar, EmptyState, ErrorState, Field, Skeleton, Spinner, TextArea } from '../../components/ui'
import { useAsync } from '../../hooks/useAsync'
import { getErrorMessage } from '../../services/apiClient'
import { adminOrganizationService, orgRoleLabel, orgStatusLabel, orgStatusStyle, orgTypeLabel } from '../../services/organizationApi'
import { formatDate, formatDateTime, formatNumber, formatPrice } from '../../utils/format'
import { OrganizationForm, OrgLogo } from '../organization/OrganizationPages'

type Tab = 'info' | 'members' | 'courses' | 'edit' | 'owner'
const money = (v: number) => formatPrice(v, '0đ')

/** Hồ sơ đầy đủ để Admin xác minh, kèm thành viên, khóa học, số dư; sửa hồ sơ và chuyển quyền Chủ đơn vị. */
export function OrganizationDetailModal({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { data, loading, error, reload } = useAsync(() => adminOrganizationService.detail(id), [id])
  const [tab, setTab] = useState<Tab>('info')
  const [slug, setSlug] = useState<string | null>(null)
  const [ownerEmail, setOwnerEmail] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  const done = (msg: string) => { toast.success(msg); reload(); onChanged() }

  const transfer = async (e: FormEvent) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(ownerEmail.trim()) || reason.trim().length < 5) { toast.error('Nhập email hợp lệ và lý do (ít nhất 5 ký tự).'); return }
    if (!window.confirm(`Chuyển quyền Chủ đơn vị cho ${ownerEmail.trim()}? Chủ hiện tại sẽ trở thành Quản lý.`)) return
    setSaving(true)
    try {
      await adminOrganizationService.transferOwner(id, ownerEmail.trim(), reason.trim())
      setOwnerEmail('')
      setReason('')
      done('Đã chuyển quyền Chủ đơn vị')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const tabs: [Tab, string][] = [['info', 'Hồ sơ'], ['members', 'Thành viên'], ['courses', 'Khóa học'], ['edit', 'Sửa hồ sơ'], ['owner', 'Người đại diện']]
  const o = data?.summary

  return (
    <Modal title={o ? o.name : 'Chi tiết đơn vị'} onClose={onClose} wide>
      {error ? <ErrorState message={error} onRetry={reload} /> : loading || !data || !o ? <Skeleton className="h-64" /> : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-4">
            <OrgLogo name={o.name} src={data.logoUrl} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-ink-muted">{orgTypeLabel[o.type]} · /don-vi/{o.slug}</p>
              <span className={`mt-1 inline-flex rounded-(--radius-control) px-2.5 py-0.5 text-sm font-semibold ${orgStatusStyle[o.status]}`}>{orgStatusLabel[o.status]}</span>
            </div>
            {o.status === 'Active' && <Link to={`/don-vi/${o.slug}`} className="btn-soft" target="_blank" rel="noopener">Trang công khai</Link>}
          </div>

          <div className="flex gap-1 overflow-x-auto rounded-(--radius-control) bg-surface-2 p-1" role="tablist" aria-label="Chi tiết đơn vị">
            {tabs.map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`flex-1 rounded-(--radius-control) px-3 py-1.5 text-sm font-semibold whitespace-nowrap ${tab === k ? 'bg-white shadow-sm' : 'text-ink-soft'}`}>
                {label}
              </button>
            ))}
          </div>

          {tab === 'info' && (
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[180px_1fr]">
              <dt className="text-ink-soft">Người đại diện</dt><dd>{o.ownerName} · {o.ownerEmail}</dd>
              <dt className="text-ink-soft">Mã số thuế / quyết định</dt><dd className="font-semibold">{o.taxCode ?? '—'}</dd>
              <dt className="text-ink-soft">Email liên hệ</dt><dd>{o.contactEmail}</dd>
              <dt className="text-ink-soft">Điện thoại</dt><dd>{o.contactPhone ?? '—'}</dd>
              <dt className="text-ink-soft">Địa chỉ</dt><dd>{o.address ?? '—'}</dd>
              <dt className="text-ink-soft">Website</dt>
              <dd>{o.website ? <a href={o.website} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-brand-700 underline">{o.website}</a> : '—'}</dd>
              <dt className="text-ink-soft">Giới thiệu ngắn</dt><dd>{o.shortDescription ?? '—'}</dd>
              <dt className="text-ink-soft">Giới thiệu chi tiết</dt><dd>{data.description ? data.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '—'}</dd>
              <dt className="text-ink-soft">Ảnh bìa</dt><dd>{data.coverUrl ? <img src={data.coverUrl} alt="Ảnh bìa đơn vị" className="h-24 rounded-lg object-cover" /> : '—'}</dd>
              <dt className="text-ink-soft">Tỷ lệ chia doanh thu</dt><dd>{formatNumber(o.sharePercent)}%{o.customSharePercent === null && ' (mặc định)'}</dd>
              <dt className="text-ink-soft">Doanh số / đơn vị nhận</dt><dd>{money(o.grossSales)} / {money(data.earned)}</dd>
              <dt className="text-ink-soft">Đã chi / có thể rút</dt><dd>{money(data.paidOutAmount)} / {money(data.withdrawableAmount)}</dd>
              <dt className="text-ink-soft">Đăng ký / duyệt</dt><dd>{formatDate(o.createdAt)}{o.approvedAt && ` · duyệt ${formatDate(o.approvedAt)}`}</dd>
              <dt className="text-ink-soft">Xử lý gần nhất</dt>
              <dd>{data.processedAt ? `${formatDateTime(data.processedAt)}${data.processedByName ? ` bởi ${data.processedByName}` : ''}` : '—'}{o.adminNote && ` · ${o.adminNote}`}</dd>
            </dl>
          )}

          {tab === 'members' && (
            <div className="flex flex-col gap-3">
              <ul className="flex flex-col gap-2">
                {data.members.map((m) => (
                  <li key={m.userId} className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 px-4 py-3">
                    <Avatar name={m.fullName} src={m.avatarUrl} size={36} />
                    <span className="min-w-0 flex-1"><span className="block font-semibold">{m.fullName}</span><span className="block truncate text-sm text-ink-muted">{m.email}</span></span>
                    <span className="text-sm">{orgRoleLabel[m.role]}{m.title && ` · ${m.title}`}</span>
                    <span className="text-sm text-ink-muted tabular-nums">{m.courseCount} khóa · từ {formatDate(m.joinedAt)}</span>
                  </li>
                ))}
              </ul>
              {data.invitations.length > 0 && (
                <p className="text-sm text-ink-soft">Lời mời đang chờ: {data.invitations.map((i) => `${i.email} (${orgRoleLabel[i.role]})`).join(', ')}</p>
              )}
            </div>
          )}

          {tab === 'courses' && (data.courses.length === 0 ? <EmptyState title="Đơn vị chưa có khóa học" /> : (
            <DataTable minWidth={640} head={<><th>Khóa học</th><th>Giảng viên</th><th>Trạng thái</th><th className="text-right">Học viên</th><th className="text-right">Doanh số</th></>}>
              {data.courses.map((c) => (
                <tr key={c.id}>
                  <td className="font-medium">{c.title}</td><td>{c.instructorName}</td><td><StatusBadge status={c.status} /></td>
                  <td className="text-right tabular-nums">{formatNumber(c.enrollmentCount)}</td><td className="text-right tabular-nums">{money(c.grossSales)}</td>
                </tr>
              ))}
            </DataTable>
          ))}

          {tab === 'edit' && (
            <div className="flex flex-col gap-4">
              <Field label="Đường dẫn trang đơn vị" value={slug ?? o.slug} onChange={(e) => setSlug(e.target.value)}
                hint="Chữ thường không dấu, số và dấu gạch ngang. Đổi đường dẫn làm hỏng liên kết đã chia sẻ trước đó." />
              <OrganizationForm key={o.slug + o.name} submitLabel="Lưu hồ sơ (Admin)"
                initial={{
                  name: o.name, type: o.type, shortDescription: o.shortDescription, description: data.description, logoUrl: data.logoUrl, coverUrl: data.coverUrl,
                  website: o.website, contactEmail: o.contactEmail, contactPhone: o.contactPhone, address: o.address, taxCode: o.taxCode,
                }}
                onSubmit={async (input) => {
                  await adminOrganizationService.update(id, input, (slug ?? o.slug).trim())
                  setSlug(null)
                  done('Đã lưu hồ sơ đơn vị; người đại diện được thông báo')
                }} />
            </div>
          )}

          {tab === 'owner' && (
            <form className="flex flex-col gap-4" onSubmit={transfer} noValidate>
              <p className="text-ink-soft">
                Chủ đơn vị hiện tại: <b className="text-ink">{o.ownerName}</b> ({o.ownerEmail}). Dùng khi đơn vị thay người đại diện pháp lý; chủ cũ trở thành Quản lý.
              </p>
              <Field label="Email tài khoản người đại diện mới" type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} hint="Người này cần có tài khoản EduViet." />
              <TextArea label="Lý do (hai bên đều thấy)" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
              <button type="submit" className="btn-primary self-start" disabled={saving}>{saving && <Spinner className="size-4" />}Chuyển quyền Chủ đơn vị</button>
            </form>
          )}
        </div>
      )}
    </Modal>
  )
}
