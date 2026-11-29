import { useMemo, useState, type FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { AlertTriangle, Clock, ExternalLink, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { CountChart, DataTable, PageHeader, Panel, RevenueChart, SelectField, StatCard, StatusBadge } from '../../components/dashboard'
import { Avatar, EmptyState, ErrorState, Field, Skeleton, Spinner } from '../../components/ui'
import { useAsync, useDocumentTitle } from '../../hooks/useAsync'
import { getErrorMessage } from '../../services/apiClient'
import {
  organizationService, orgEarnings, orgManage, orgRoleLabel, orgStatusLabel, orgStatusStyle,
  type OrganizationManage, type OrganizationRole,
} from '../../services/organizationApi'
import { formatDate, formatNumber, formatPrice } from '../../utils/format'
import { EarningsView } from '../instructor/InstructorEarningsPage'
import { OrganizationForm } from './OrganizationPages'

const money = (v: number) => formatPrice(v, '0đ')

/** /quan-ly-don-vi: chuyển tới đơn vị đầu tiên mà người dùng là Chủ đơn vị/Quản lý. */
export function OrgIndexRedirect() {
  useDocumentTitle('Quản lý đơn vị')
  const { data, loading, error, reload } = useAsync(() => organizationService.mine(), [])
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (loading || !data) return <Skeleton className="h-40" />
  const managed = data.find((m) => m.role !== 'Instructor')
  if (managed) return <Navigate to={`/quan-ly-don-vi/${managed.id}`} replace />
  return (
    <EmptyState title="Bạn chưa quản lý đơn vị nào" action={<Link to="/dang-ky-don-vi" className="btn-primary">Đăng ký đơn vị liên kết</Link>}>
      {data.length > 0 ? 'Bạn là giảng viên của đơn vị; Chủ đơn vị và Quản lý mới vào được trang này.' : 'Trung tâm, trường học, doanh nghiệp có thể đăng ký để bán khóa học trên EduViet.'}
    </EmptyState>
  )
}

function useOrgId() {
  const { orgId = '' } = useParams()
  return orgId
}

function StatusBanner({ org }: { org: OrganizationManage }) {
  if (org.status === 'Active') return null
  const text = org.status === 'Pending' ? 'Hồ sơ đang chờ EduViet duyệt. Sau khi duyệt bạn mới mời giảng viên và đưa khóa học vào đơn vị được.'
    : org.status === 'Rejected' ? `Hồ sơ chưa được duyệt${org.adminNote ? `: ${org.adminNote}` : ''}. Hãy bổ sung ở mục "Hồ sơ đơn vị" để gửi lại.`
    : `Đơn vị đang tạm ngừng${org.adminNote ? `: ${org.adminNote}` : ''}. Khóa học đã bán vẫn học bình thường.`
  return (
    <div className={`flex items-start gap-3 rounded-(--radius-card) p-4 ${org.status === 'Pending' ? 'bg-warning-50' : 'bg-danger-50'}`} role="status">
      {org.status === 'Pending' ? <Clock className="mt-0.5 size-5 text-warning" aria-hidden="true" /> : <AlertTriangle className="mt-0.5 size-5 text-danger" aria-hidden="true" />}
      <p className="flex-1">{text}</p>
      {org.status === 'Rejected' && <Link to={`/quan-ly-don-vi/${org.id}/ho-so`} className="btn-soft">Bổ sung hồ sơ</Link>}
    </div>
  )
}

// =====================================================================
// Tổng quan
// =====================================================================
export function OrgOverviewPage() {
  const orgId = useOrgId()
  const api = useMemo(() => orgManage(orgId), [orgId])
  const { data, loading, error, reload, status } = useAsync(() => api.dashboard(), [api])
  useDocumentTitle(data?.organization.name ?? 'Quản lý đơn vị')

  if (status === 403 || status === 404) return <ErrorState message={error ?? 'Bạn không có quyền quản lý đơn vị này.'} />
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (loading || !data) return <div className="grid gap-4 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>
  const o = data.organization

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={o.name}
        description={`${orgRoleLabel[o.myRole]} · đơn vị hưởng ${formatNumber(o.sharePercent)}% số tiền học viên thực trả cho khóa học của đơn vị.`}
        actions={<>
          <span className={`rounded-(--radius-control) px-2.5 py-1 text-sm font-semibold ${orgStatusStyle[o.status]}`}>{orgStatusLabel[o.status]}</span>
          {o.status === 'Active' && <Link to={`/don-vi/${o.slug}`} className="btn-soft"><ExternalLink className="size-4" aria-hidden="true" />Trang công khai</Link>}
        </>} />
      <StatusBanner org={o} />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Doanh số" value={money(data.grossSales)} sub={`Đơn vị nhận ${money(data.earned)}`} tone="brand" />
        <StatCard label="Có thể rút" value={money(data.withdrawableAmount)} sub="Sau thời hạn hoàn tiền" />
        <StatCard label="Học viên" value={formatNumber(data.studentCount)} sub={data.averageRating > 0 ? `Đánh giá trung bình ${data.averageRating.toFixed(1)}★` : 'Chưa có đánh giá'} />
        <StatCard label="Khóa học" value={`${data.publishedCount}/${data.courseCount}`} sub={`đang bán · ${data.memberCount} thành viên${data.pendingReviewCount ? ` · ${data.pendingReviewCount} chờ duyệt` : ''}`} tone="accent" />
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Doanh số 6 tháng"><RevenueChart data={data.monthly.map((m) => ({ month: m.month, revenue: m.grossSales }))} /></Panel>
        <Panel title="Lượt ghi danh 6 tháng"><CountChart data={data.monthly.map((m) => ({ month: m.month, enrollments: m.enrollments }))} dataKey="enrollments" label="Ghi danh" /></Panel>
      </div>
      <Panel title="Khóa học nổi bật" actions={<Link to={`/quan-ly-don-vi/${orgId}/khoa-hoc`} className="text-sm font-semibold text-brand-700 hover:underline">Xem tất cả</Link>}>
        {data.topCourses.length === 0 ? (
          <EmptyState title="Chưa có khóa học">Mời giảng viên tham gia, sau đó giảng viên chọn "Đơn vị phát hành" trong trang soạn khóa học.</EmptyState>
        ) : (
          <DataTable head={<><th>Khóa học</th><th>Giảng viên</th><th>Học viên</th><th className="text-right">Doanh số</th></>}>
            {data.topCourses.map((c) => (
              <tr key={c.id}><td className="font-medium">{c.title}</td><td>{c.instructorName}</td><td className="tabular-nums">{formatNumber(c.enrollmentCount)}</td><td className="text-right tabular-nums">{money(c.grossSales)}</td></tr>
            ))}
          </DataTable>
        )}
      </Panel>
    </div>
  )
}

// =====================================================================
// Khóa học của đơn vị
// =====================================================================
export function OrgCoursesPage() {
  useDocumentTitle('Khóa học của đơn vị')
  const orgId = useOrgId()
  const api = useMemo(() => orgManage(orgId), [orgId])
  const { data, loading, error, reload } = useAsync(() => api.courses(), [api])

  const detach = async (id: string, title: string) => {
    if (!window.confirm(`Gỡ "${title}" khỏi đơn vị? Khóa học trở về giảng viên tự bán và doanh thu mới sẽ ghi cho giảng viên.`)) return
    try {
      await api.detachCourse(id)
      toast.success('Đã gỡ khóa học khỏi đơn vị')
      reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Khóa học của đơn vị" description="Giảng viên của đơn vị đưa khóa học vào đơn vị ở trang soạn khóa học (mục Đơn vị phát hành). Khóa học vẫn qua bước duyệt nội dung của EduViet." />
      <Panel>
        {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <Skeleton className="h-48" /> : data?.length === 0 ? (
          <EmptyState title="Chưa có khóa học nào">Mời giảng viên ở mục "Thành viên", rồi đề nghị họ đưa khóa học vào đơn vị.</EmptyState>
        ) : (
          <DataTable minWidth={880} head={<><th>Khóa học</th><th>Giảng viên</th><th>Trạng thái</th><th>Học viên</th><th className="text-right">Doanh số</th><th className="text-right">Đơn vị nhận</th><th /></>}>
            {data?.map((c) => (
              <tr key={c.id}>
                <td className="max-w-xs"><p className="font-medium">{c.title}</p><p className="text-xs text-ink-muted">{c.publishedAt ? `Xuất bản ${formatDate(c.publishedAt)}` : 'Chưa xuất bản'}</p></td>
                <td>{c.instructorName}</td>
                <td><StatusBadge status={c.status} /></td>
                <td className="tabular-nums">{formatNumber(c.enrollmentCount)}</td>
                <td className="text-right tabular-nums">{money(c.grossSales)}</td>
                <td className="text-right tabular-nums">{money(c.earned)}</td>
                <td className="text-right">
                  <div className="flex justify-end gap-2">
                    {c.status === 'Published' && <Link to={`/khoa-hoc/${c.slug}`} className="btn-ghost min-h-9 px-3 text-sm">Xem</Link>}
                    <button type="button" className="btn-ghost min-h-9 px-3 text-sm text-danger" onClick={() => detach(c.id, c.title)}>Gỡ khỏi đơn vị</button>
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </Panel>
    </div>
  )
}

// =====================================================================
// Thành viên và lời mời
// =====================================================================
export function OrgMembersPage() {
  useDocumentTitle('Thành viên đơn vị')
  const orgId = useOrgId()
  const api = useMemo(() => orgManage(orgId), [orgId])
  const { data, loading, error, reload } = useAsync(() => api.members(), [api])
  const dash = useAsync(() => api.dashboard(), [api])
  const myRole = dash.data?.organization.myRole
  const active = dash.data?.organization.status === 'Active'

  const [email, setEmail] = useState('')
  const [role, setRole] = useState<OrganizationRole>('Instructor')
  const [message, setMessage] = useState('')
  const [inviting, setInviting] = useState(false)
  const [emailError, setEmailError] = useState<string | null>(null)

  const invite = async (e: FormEvent) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setEmailError('Email không hợp lệ'); return }
    setInviting(true)
    try {
      await api.invite(email.trim(), role, message.trim() || null)
      toast.success(`Đã gửi lời mời tới ${email.trim()}`)
      setEmail('')
      setMessage('')
      reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setInviting(false)
    }
  }

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn()
      toast.success(ok)
      reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const remove = async (userId: string, name: string, courses: number) => {
    const warn = courses > 0 ? ` ${courses} khóa học của người này sẽ trở về khóa tự bán.` : ''
    if (!window.confirm(`Xóa ${name} khỏi đơn vị?${warn}`)) return
    try {
      const r = await api.removeMember(userId)
      toast.success(r.detachedCourses > 0 ? `Đã xóa ${name}; ${r.detachedCourses} khóa học trở về giảng viên` : `Đã xóa ${name} khỏi đơn vị`)
      reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Thành viên" description="Chủ đơn vị và Quản lý quản lý thành viên, khóa học, doanh thu. Giảng viên đưa khóa học của mình vào đơn vị." />
      <Panel title="Mời thành viên">
        {!active ? <p className="text-ink-soft">Mời thành viên được sau khi đơn vị được duyệt.</p> : (
          <form className="grid gap-4 lg:grid-cols-[1.2fr_200px_1.5fr_auto] lg:items-end" onSubmit={invite} noValidate>
            <Field label="Email người được mời" type="email" value={email} error={emailError ?? undefined} onChange={(e) => { setEmail(e.target.value); setEmailError(null) }} />
            <SelectField label="Vai trò" value={role} onChange={(v) => setRole(v as OrganizationRole)}>
              <option value="Instructor">Giảng viên</option>
              {myRole === 'Owner' && <option value="Manager">Quản lý</option>}
            </SelectField>
            <Field label="Lời nhắn (không bắt buộc)" maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} />
            <button type="submit" className="btn-primary min-h-12" disabled={inviting}>{inviting ? <Spinner className="size-4" /> : <UserPlus className="size-4" aria-hidden="true" />}Gửi lời mời</button>
          </form>
        )}
        <p className="mt-3 text-sm text-ink-muted">Người được mời đăng nhập bằng đúng email này (đã xác nhận) để chấp nhận tại trang "Lời mời tham gia đơn vị". Lời mời hết hạn sau 14 ngày.</p>
      </Panel>

      {error ? <ErrorState message={error} onRetry={reload} /> : loading || !data ? <Skeleton className="h-48" /> : (
        <>
          <Panel title={`Thành viên (${data.members.length})`}>
            <DataTable minWidth={760} head={<><th>Thành viên</th><th>Vai trò</th><th>Chức danh</th><th>Khóa học</th><th>Tham gia</th><th /></>}>
              {data.members.map((m) => (
                <MemberRow key={m.userId} member={m} canEditManagers={myRole === 'Owner'}
                  onSave={(r, t) => run(() => api.updateMember(m.userId, r, t), `Đã cập nhật ${m.fullName}`)}
                  onRemove={() => remove(m.userId, m.fullName, m.courseCount)} />
              ))}
            </DataTable>
          </Panel>
          {data.invitations.length > 0 && (
            <Panel title={`Lời mời đang chờ (${data.invitations.length})`}>
              <ul className="flex flex-col gap-2">
                {data.invitations.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 px-4 py-3">
                    <span className="flex-1 font-medium">{i.email}</span>
                    <span className="text-sm text-ink-soft">{orgRoleLabel[i.role]} · hết hạn {formatDate(i.expiresAt)}</span>
                    <button type="button" className="btn-ghost min-h-9 px-3 text-sm text-danger" onClick={() => run(() => api.revoke(i.id), 'Đã thu hồi lời mời')}>Thu hồi</button>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}
    </div>
  )
}

function MemberRow({ member: m, canEditManagers, onSave, onRemove }: {
  member: { userId: string; fullName: string; email: string; avatarUrl: string | null; role: OrganizationRole; title: string | null; joinedAt: string; courseCount: number }
  canEditManagers: boolean
  onSave: (role: OrganizationRole, title: string | null) => void
  onRemove: () => void
}) {
  const [role, setRole] = useState(m.role)
  const [title, setTitle] = useState(m.title ?? '')
  const locked = m.role === 'Owner' || (m.role === 'Manager' && !canEditManagers)
  const dirty = role !== m.role || title.trim() !== (m.title ?? '')
  return (
    <tr>
      <td>
        <div className="flex items-center gap-3">
          <Avatar name={m.fullName} src={m.avatarUrl} size={36} />
          <div className="min-w-0"><p className="font-semibold">{m.fullName}</p><p className="truncate text-ink-muted">{m.email}</p></div>
        </div>
      </td>
      <td>
        {locked ? <span className="font-medium">{orgRoleLabel[m.role]}</span> : (
          <select className="input min-h-10 py-1.5" value={role} onChange={(e) => setRole(e.target.value as OrganizationRole)} aria-label={`Vai trò của ${m.fullName}`}>
            <option value="Instructor">Giảng viên</option>
            {canEditManagers && <option value="Manager">Quản lý</option>}
          </select>
        )}
      </td>
      <td>
        <input className="input min-h-10 py-1.5" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} placeholder="Ví dụ: Trưởng bộ môn"
          aria-label={`Chức danh của ${m.fullName}`} disabled={m.role === 'Manager' && !canEditManagers} />
      </td>
      <td className="tabular-nums">{m.courseCount}</td>
      <td className="text-ink-soft">{formatDate(m.joinedAt)}</td>
      <td>
        <div className="flex justify-end gap-2">
          {dirty && <button type="button" className="btn-soft min-h-9 px-3 text-sm" onClick={() => onSave(role, title.trim() || null)}>Lưu</button>}
          {!locked && <button type="button" className="btn-ghost min-h-9 px-3 text-sm text-danger" onClick={onRemove}>Xóa</button>}
        </div>
      </td>
    </tr>
  )
}

// =====================================================================
// Doanh thu và hồ sơ
// =====================================================================
export function OrgEarningsPage() {
  useDocumentTitle('Doanh thu đơn vị')
  const orgId = useOrgId()
  const svc = useMemo(() => orgEarnings(orgId), [orgId])
  const dash = useAsync(() => orgManage(orgId).dashboard(), [orgId])
  const isOwner = dash.data?.organization.myRole === 'Owner'
  return (
    <EarningsView svc={svc} who="Đơn vị" canWithdraw={isOwner}
      note={isOwner ? 'Tiền chuyển vào tài khoản của đơn vị; đơn vị tự chia cho giảng viên theo thỏa thuận nội bộ.' : 'Chỉ Chủ đơn vị được yêu cầu rút tiền.'} />
  )
}

export function OrgProfilePage() {
  useDocumentTitle('Hồ sơ đơn vị')
  const orgId = useOrgId()
  const api = useMemo(() => orgManage(orgId), [orgId])
  const { data, loading, error, reload, setData } = useAsync(() => api.dashboard(), [api])
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (loading || !data) return <Skeleton className="h-96" />
  const o = data.organization
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Hồ sơ đơn vị" description={o.status === 'Active' ? 'Thông tin hiển thị trên trang công khai của đơn vị. Đổi tên không đổi đường dẫn đã chia sẻ.' : 'Cập nhật hồ sơ; nếu hồ sơ từng bị từ chối, lưu lại sẽ gửi duyệt lại.'} />
      <StatusBanner org={o} />
      <Panel>
        <OrganizationForm key={o.id + o.status} submitLabel={o.status === 'Rejected' ? 'Lưu và gửi duyệt lại' : 'Lưu hồ sơ'}
          initial={{ name: o.name, type: o.type, shortDescription: o.shortDescription, description: o.description, logoUrl: o.logoUrl, coverUrl: o.coverUrl,
            website: o.website, contactEmail: o.contactEmail, contactPhone: o.contactPhone, address: o.address, taxCode: o.taxCode }}
          onSubmit={async (input) => {
            const updated = await api.updateProfile(input)
            setData({ ...data, organization: updated })
            toast.success(updated.status === 'Pending' && o.status === 'Rejected' ? 'Đã gửi hồ sơ duyệt lại' : 'Đã lưu hồ sơ đơn vị')
          }} />
      </Panel>
      <Panel title="Mã số thuế và tỷ lệ chia doanh thu">
        <p className="text-ink-soft">Tỷ lệ hiện hành: <b className="text-ink">{formatNumber(o.sharePercent)}%</b> số tiền học viên thực trả. Tỷ lệ do EduViet thỏa thuận với đơn vị; đơn đã bán giữ tỷ lệ tại thời điểm bán.</p>
      </Panel>
    </div>
  )
}
