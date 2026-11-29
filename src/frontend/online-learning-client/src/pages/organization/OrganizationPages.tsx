import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { BadgeCheck, Building2, Globe, Mail, MapPin, Phone, Search, Users, Wallet, BookOpen, Mails } from 'lucide-react'
import { toast } from 'sonner'
import { CourseCard } from '../../components/course/CourseCard'
import { FileUpload } from '../../components/upload/FileUpload'
import { Avatar, EmptyState, ErrorState, Field, PageHeader, Pagination, RatingStars, Skeleton, Spinner, TextArea } from '../../components/ui'
import { useAsync, useDebounce, useDocumentTitle } from '../../hooks/useAsync'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage, getFieldErrors, refreshSession } from '../../services/apiClient'
import { publicSettingsService } from '../../services/adminToolsApi'
import {
  organizationService, orgRoleLabel, orgStatusLabel, orgStatusStyle, orgTypeLabel,
  type OrganizationCard, type OrganizationInput, type OrganizationType,
} from '../../services/organizationApi'
import { formatDate, formatNumber } from '../../utils/format'
import NotFoundPage from '../NotFoundPage'

const types = Object.keys(orgTypeLabel) as OrganizationType[]

export function OrgLogo({ name, src, size = 56 }: { name: string; src: string | null; size?: number }) {
  return src
    ? <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-2xl bg-white object-cover" style={{ width: size, height: size }} />
    : (
      <span className="flex shrink-0 items-center justify-center rounded-2xl bg-brand-50 font-bold text-brand-700" style={{ width: size, height: size, fontSize: size / 2.6 }} aria-hidden="true">
        {name.split(/\s+/).filter(Boolean).slice(-2).map((w) => w[0]).join('').toUpperCase()}
      </span>
    )
}

// =====================================================================
// Danh sách đơn vị liên kết
// =====================================================================
export function OrganizationsPage() {
  useDocumentTitle('Đơn vị đào tạo liên kết')
  const [keyword, setKeyword] = useState('')
  const [type, setType] = useState<OrganizationType | ''>('')
  const [page, setPage] = useState(1)
  const q = useDebounce(keyword)
  const { data, loading, error, reload } = useAsync(() => organizationService.list({ keyword: q || undefined, type, page }), [q, type, page])

  return (
    <>
      <PageHeader eyebrow="Đối tác" title="Đơn vị đào tạo liên kết" crumbs={[{ label: 'Đơn vị đào tạo' }]}
        description="Trung tâm, trường học và doanh nghiệp phát hành khóa học trên EduViet. Học viên học trực tuyến với giảng viên của đơn vị, nhận chứng chỉ có mã xác minh."
        actions={<Link to="/dang-ky-don-vi" className="btn-primary"><Building2 className="size-4" aria-hidden="true" />Đăng ký đơn vị liên kết</Link>} />
      <div className="container-page py-12">
        <div className="mb-8 flex flex-col gap-4 xl:flex-row xl:items-end">
          <div className="relative w-full xl:max-w-md">
            <Field label="Tìm đơn vị" type="search" value={keyword} placeholder="Tên trung tâm, trường, tỉnh/thành…"
              onChange={(e) => { setKeyword(e.target.value); setPage(1) }} />
            <Search className="pointer-events-none absolute right-4 bottom-3.5 size-5 text-ink-muted" aria-hidden="true" />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Loại đơn vị">
            {(['', ...types] as const).map((t) => (
              <button key={t || 'all'} type="button" aria-pressed={type === t} onClick={() => { setType(t); setPage(1) }}
                className={`rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${type === t ? 'bg-brand-600 text-white' : 'bg-surface-2 text-ink-soft hover:bg-surface-3'}`}>
                {t ? orgTypeLabel[t] : 'Tất cả'}
              </button>
            ))}
          </div>
        </div>
        {error ? <ErrorState message={error} onRetry={reload} />
          : loading && !data ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-56" />)}</div>
          : data?.items.length === 0 ? (
            <EmptyState title="Chưa có đơn vị phù hợp" action={<Link to="/dang-ky-don-vi" className="btn-primary">Đăng ký đơn vị của bạn</Link>}>
              Thử từ khóa khác, hoặc đưa trung tâm của bạn lên EduViet.
            </EmptyState>
          ) : (
            <>
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {data?.items.map((o) => <li key={o.id}><OrganizationCardView org={o} /></li>)}
              </ul>
              <div className="mt-10"><Pagination page={page} totalPages={data?.totalPages ?? 1} onChange={setPage} /></div>
            </>
          )}
      </div>
    </>
  )
}

function OrganizationCardView({ org }: { org: OrganizationCard }) {
  return (
    <Link to={`/don-vi/${org.slug}`} className="card flex h-full flex-col gap-4 p-6 transition-shadow hover:shadow-(--shadow-lift)">
      <div className="flex items-center gap-4">
        <OrgLogo name={org.name} src={org.logoUrl} />
        <div className="min-w-0">
          <p className="text-sm text-ink-muted">{orgTypeLabel[org.type]}</p>
          <h2 className="line-clamp-2 text-lg leading-snug font-semibold">{org.name}</h2>
        </div>
      </div>
      {org.shortDescription && <p className="line-clamp-2 text-ink-soft">{org.shortDescription}</p>}
      <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-line pt-4 text-center text-sm">
        <div><dt className="text-ink-muted">Khóa học</dt><dd className="font-bold tabular-nums">{org.courseCount}</dd></div>
        <div><dt className="text-ink-muted">Học viên</dt><dd className="font-bold tabular-nums">{formatNumber(org.studentCount)}</dd></div>
        <div><dt className="text-ink-muted">Đánh giá</dt><dd className="font-bold tabular-nums">{org.averageRating > 0 ? org.averageRating.toFixed(1) : '—'}</dd></div>
      </dl>
      {org.address && <p className="flex items-center gap-1.5 text-sm text-ink-muted"><MapPin className="size-4 shrink-0" aria-hidden="true" /><span className="truncate">{org.address}</span></p>}
    </Link>
  )
}

// =====================================================================
// Trang công khai của một đơn vị
// =====================================================================
export function OrganizationDetailPage() {
  const { slug = '' } = useParams()
  const { data: o, error, status, reload } = useAsync(() => organizationService.detail(slug), [slug])
  useDocumentTitle(o?.name)

  if (status === 404) return <NotFoundPage />
  if (error) return <div className="container-page py-24"><ErrorState message={error} onRetry={reload} /></div>
  if (!o) return <div className="container-page py-16"><Skeleton className="h-48" /><Skeleton className="mt-8 h-96" /></div>

  return (
    <>
      <section className="border-b border-line bg-surface-2">
        {o.coverUrl && <img src={o.coverUrl} alt="" className="h-40 w-full object-cover sm:h-56" />}
        <div className={`container-page flex flex-col gap-6 md:flex-row md:items-center ${o.coverUrl ? 'pt-0 pb-12' : 'py-12'}`}>
          <div className={o.coverUrl ? '-mt-12 rounded-3xl bg-white p-1.5 shadow-(--shadow-soft)' : ''}><OrgLogo name={o.name} src={o.logoUrl} size={96} /></div>
          <div className={`min-w-0 flex-1 ${o.coverUrl ? 'md:pt-6' : ''}`}>
            <nav className="text-sm text-ink-muted" aria-label="Breadcrumb"><Link to="/don-vi" className="hover:underline">Đơn vị đào tạo</Link> / {orgTypeLabel[o.type]}</nav>
            <h1 className="mt-1 flex flex-wrap items-center gap-2 text-title font-semibold">
              {o.name}
              <span className="inline-flex items-center gap-1 rounded-full bg-success-50 px-2.5 py-0.5 text-sm font-semibold text-success"><BadgeCheck className="size-4" aria-hidden="true" />Đối tác đã xác minh</span>
            </h1>
            {o.shortDescription && <p className="mt-2 max-w-3xl text-lg text-ink-soft">{o.shortDescription}</p>}
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-ink-soft">
              <span>{o.courseCount} khóa học</span>
              <span>{formatNumber(o.studentCount)} học viên</span>
              {o.reviewCount > 0 && <RatingStars value={o.averageRating} count={o.reviewCount} />}
              {o.approvedAt && <span>Liên kết từ {formatDate(o.approvedAt)}</span>}
            </div>
          </div>
        </div>
      </section>

      <div className="container-page grid gap-12 py-12 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="flex flex-col gap-12">
          <section aria-labelledby="org-courses">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="org-courses" className="text-2xl font-semibold">Khóa học của {o.name}</h2>
              {o.courses.length > 0 && <Link to={`/khoa-hoc?don-vi=${o.slug}`} className="text-sm font-semibold text-brand-700 hover:underline">Lọc và sắp xếp khóa học của đơn vị</Link>}
            </div>
            {o.courses.length === 0
              ? <p className="mt-4 text-ink-soft">Đơn vị đang chuẩn bị khóa học đầu tiên.</p>
              : <ul className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{o.courses.map((c) => <li key={c.id}><CourseCard course={c} /></li>)}</ul>}
          </section>
          {o.description && (
            <section aria-labelledby="org-about">
              <h2 id="org-about" className="text-2xl font-semibold">Giới thiệu</h2>
              <div className="mt-4 max-w-[70ch] space-y-4 text-lg leading-relaxed text-ink-soft" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(o.description) }} />
            </section>
          )}
          {o.instructors.length > 0 && (
            <section aria-labelledby="org-team">
              <h2 id="org-team" className="text-2xl font-semibold">Đội ngũ giảng viên</h2>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                {o.instructors.map((i) => (
                  <li key={i.id}>
                    <Link to={`/giang-vien/${i.id}`} className="card flex items-center gap-4 p-4 hover:bg-brand-50">
                      <Avatar name={i.fullName} src={i.avatarUrl} size={56} />
                      <span className="min-w-0">
                        <span className="block font-semibold">{i.fullName}</span>
                        <span className="block truncate text-sm text-ink-soft">{i.title ?? i.headline ?? orgRoleLabel[i.role]}</span>
                        <span className="block text-sm text-ink-muted">{i.courseCount} khóa học</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <aside className="card flex flex-col gap-3 p-6 lg:sticky lg:top-24" aria-label="Thông tin liên hệ">
          <h2 className="font-semibold">Liên hệ đơn vị</h2>
          <p className="flex items-start gap-2 text-ink-soft"><Mail className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><a href={`mailto:${o.contactEmail}`} className="break-all hover:underline">{o.contactEmail}</a></p>
          {o.contactPhone && <p className="flex items-start gap-2 text-ink-soft"><Phone className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><a href={`tel:${o.contactPhone.replace(/\s/g, '')}`} className="hover:underline">{o.contactPhone}</a></p>}
          {o.address && <p className="flex items-start gap-2 text-ink-soft"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{o.address}</p>}
          {o.website && <p className="flex items-start gap-2 text-ink-soft"><Globe className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><a href={o.website} target="_blank" rel="noopener noreferrer nofollow" className="break-all hover:underline">{o.website.replace(/^https?:\/\//, '')}</a></p>}
        </aside>
      </div>
    </>
  )
}

// =====================================================================
// Biểu mẫu hồ sơ đơn vị (đăng ký và cập nhật)
// =====================================================================
export const emptyOrgInput: OrganizationInput = {
  name: '', type: 'TrainingCenter', shortDescription: '', description: '', logoUrl: '', coverUrl: '', website: '', contactEmail: '', contactPhone: '', address: '', taxCode: '',
}

export function OrganizationForm({ initial, submitLabel, onSubmit }: {
  initial: OrganizationInput; submitLabel: string; onSubmit: (input: OrganizationInput) => Promise<void>
}) {
  const [f, setF] = useState<OrganizationInput>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const set = (k: keyof OrganizationInput) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const v = (s: string | null) => (s ?? '').trim()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (v(f.name).length < 3) errs.name = 'Nhập tên đơn vị (ít nhất 3 ký tự)'
    if (!/^\S+@\S+\.\S+$/.test(v(f.contactEmail))) errs.contactEmail = 'Email liên hệ không hợp lệ'
    if (v(f.website) && !/^https?:\/\//i.test(v(f.website))) errs.website = 'Website bắt đầu bằng http:// hoặc https://'
    if (v(f.contactPhone) && !/^[0-9+ .()-]{8,20}$/.test(v(f.contactPhone))) errs.contactPhone = 'Số điện thoại không hợp lệ'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    const n = (s: string | null) => v(s) || null
    try {
      await onSubmit({
        name: v(f.name), type: f.type, shortDescription: n(f.shortDescription), description: n(f.description), logoUrl: n(f.logoUrl), coverUrl: n(f.coverUrl),
        website: n(f.website), contactEmail: v(f.contactEmail), contactPhone: n(f.contactPhone), address: n(f.address), taxCode: n(f.taxCode),
      })
    } catch (err) {
      setErrors(getFieldErrors(err))
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
        <Field label="Tên đơn vị" maxLength={200} value={f.name} error={errors.name} onChange={set('name')} placeholder="Ví dụ: Trung tâm Ngoại ngữ – Tin học ABC" />
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">Loại đơn vị</span>
          <select className="input" value={f.type} onChange={set('type')}>
            {types.map((t) => <option key={t} value={t}>{orgTypeLabel[t]}</option>)}
          </select>
        </label>
      </div>
      <Field label="Giới thiệu ngắn" maxLength={300} value={f.shortDescription ?? ''} onChange={set('shortDescription')} hint="Một câu hiện trên thẻ đơn vị và đầu trang đơn vị." />
      <TextArea label="Giới thiệu chi tiết (không bắt buộc)" rows={4} maxLength={4000} value={f.description ?? ''} onChange={set('description')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email liên hệ" type="email" value={f.contactEmail} error={errors.contactEmail} onChange={set('contactEmail')} />
        <Field label="Số điện thoại" type="tel" value={f.contactPhone ?? ''} error={errors.contactPhone} onChange={set('contactPhone')} />
        <Field label="Mã số thuế / số quyết định thành lập" value={f.taxCode ?? ''} error={errors.taxCode} onChange={set('taxCode')} hint="Để EduViet xác minh pháp nhân trước khi duyệt." />
        <Field label="Website (không bắt buộc)" type="url" placeholder="https://" value={f.website ?? ''} error={errors.website} onChange={set('website')} />
      </div>
      <Field label="Địa chỉ" maxLength={300} value={f.address ?? ''} onChange={set('address')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset className="flex flex-col gap-3 rounded-(--radius-card) bg-surface-2 p-4">
          <legend className="sr-only">Logo</legend>
          <span className="font-semibold">Logo</span>
          <div className="flex items-center gap-3">
            <OrgLogo name={f.name || 'Đơn vị'} src={v(f.logoUrl) || null} size={64} />
            <div className="flex flex-col gap-1">
              <FileUpload kind="image" label={v(f.logoUrl) ? 'Đổi logo' : 'Tải logo lên'} onUploaded={(r) => r.url && setF((x) => ({ ...x, logoUrl: r.url }))} />
              {v(f.logoUrl) && <button type="button" className="w-fit text-sm text-danger underline" onClick={() => setF((x) => ({ ...x, logoUrl: '' }))}>Gỡ logo</button>}
            </div>
          </div>
          {errors.logoUrl && <p className="text-sm text-danger">{errors.logoUrl}</p>}
        </fieldset>
        <fieldset className="flex flex-col gap-3 rounded-(--radius-card) bg-surface-2 p-4">
          <legend className="sr-only">Ảnh bìa</legend>
          <span className="font-semibold">Ảnh bìa trang đơn vị</span>
          {v(f.coverUrl)
            ? <img src={v(f.coverUrl)} alt="Ảnh bìa đã chọn" className="aspect-[4/1] w-full rounded-lg object-cover" />
            : <span className="flex aspect-[4/1] w-full items-center justify-center rounded-lg bg-surface-3 text-sm text-ink-muted">Chưa có ảnh bìa (khuyên dùng 1600×400)</span>}
          <div className="flex flex-wrap items-center gap-3">
            <FileUpload kind="image" label={v(f.coverUrl) ? 'Đổi ảnh bìa' : 'Tải ảnh bìa lên'} onUploaded={(r) => r.url && setF((x) => ({ ...x, coverUrl: r.url }))} />
            {v(f.coverUrl) && <button type="button" className="text-sm text-danger underline" onClick={() => setF((x) => ({ ...x, coverUrl: '' }))}>Gỡ ảnh bìa</button>}
          </div>
          {errors.coverUrl && <p className="text-sm text-danger">{errors.coverUrl}</p>}
        </fieldset>
      </div>
      <button type="submit" className="btn-primary self-start" disabled={saving}>{saving && <Spinner className="size-4" />}{submitLabel}</button>
    </form>
  )
}

// =====================================================================
// Đăng ký đơn vị liên kết
// =====================================================================
export function PartnerApplyPage() {
  useDocumentTitle('Đăng ký đơn vị liên kết')
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const mine = useAsync(() => (isAuthenticated ? organizationService.mine() : Promise.resolve([])), [isAuthenticated])
  const settings = useAsync(() => publicSettingsService.get(), [])
  const owned = mine.data?.find((m) => m.role === 'Owner' && m.status !== 'Rejected')

  const benefits = [
    { icon: Wallet, title: 'Hưởng phần lớn doanh thu', text: 'Doanh thu khóa học của đơn vị ghi vào một sổ riêng; đơn vị rút tiền về tài khoản pháp nhân và tự chia cho giảng viên.' },
    { icon: Users, title: 'Quản lý đội ngũ giảng viên', text: 'Mời giảng viên bằng email, phân vai trò Quản lý/Giảng viên, theo dõi khóa học và học viên của cả đơn vị.' },
    { icon: BookOpen, title: 'Trang đơn vị riêng', text: 'Khóa học mang tên đơn vị, có trang giới thiệu, đội ngũ và thông tin liên hệ để học viên tìm đến.' },
  ]

  return (
    <>
      <PageHeader eyebrow="Hợp tác" title="Đăng ký đơn vị liên kết" crumbs={[{ label: 'Đơn vị đào tạo', to: '/don-vi' }, { label: 'Đăng ký' }]}
        description={`Dành cho trung tâm đào tạo, trường học và doanh nghiệp muốn bán khóa học trực tuyến trên EduViet${settings.data ? `. Tỷ lệ chia doanh thu chuẩn được thỏa thuận khi duyệt hồ sơ` : ''}.`} />
      <div className="container-page grid gap-10 py-14 lg:grid-cols-[1fr_1.4fr] lg:items-start">
        <ul className="flex flex-col gap-4">
          {benefits.map(({ icon: Icon, title, text }) => (
            <li key={title} className="card flex gap-4 p-5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon className="size-5" aria-hidden="true" /></span>
              <span><span className="block font-semibold">{title}</span><span className="text-sm text-ink-soft">{text}</span></span>
            </li>
          ))}
          <li className="rounded-(--radius-card) bg-surface-2 p-5 text-sm text-ink-soft">
            <b className="text-ink">Quy trình:</b> gửi hồ sơ → EduViet xác minh pháp nhân (1–3 ngày làm việc) → mời giảng viên → giảng viên đưa khóa học vào đơn vị → khóa học được duyệt nội dung như thường lệ.
          </li>
        </ul>
        <section className="card p-6 sm:p-8" aria-labelledby="apply-org">
          {!isAuthenticated ? (
            <div className="flex flex-col items-start gap-4">
              <h2 id="apply-org" className="text-title font-semibold">Đăng nhập để đăng ký</h2>
              <p className="text-ink-soft">Người đại diện đơn vị dùng tài khoản EduViet của mình để gửi hồ sơ và quản lý đơn vị.</p>
              <div className="flex gap-3">
                <Link to="/dang-nhap?next=/dang-ky-don-vi" className="btn-primary">Đăng nhập</Link>
                <Link to="/dang-ky?next=/dang-ky-don-vi" className="btn-soft">Tạo tài khoản</Link>
              </div>
            </div>
          ) : mine.loading ? <Skeleton className="h-96" /> : owned ? (
            <div className="flex flex-col items-start gap-4" role="status">
              <h2 id="apply-org" className="text-title font-semibold">{owned.name}</h2>
              <span className={`rounded-(--radius-control) px-2.5 py-0.5 text-sm font-semibold ${orgStatusStyle[owned.status]}`}>{orgStatusLabel[owned.status]}</span>
              <p className="text-ink-soft">
                {owned.status === 'Pending' ? 'Hồ sơ đang được xem xét. Bạn sẽ nhận thông báo khi có kết quả.'
                  : owned.status === 'Suspended' ? `Đơn vị đang tạm ngừng${owned.adminNote ? `: ${owned.adminNote}` : ''}.`
                  : 'Đơn vị đang hoạt động. Vào trang quản lý để mời giảng viên và theo dõi doanh thu.'}
              </p>
              <Link to={`/quan-ly-don-vi/${owned.id}`} className="btn-primary">Vào trang quản lý đơn vị</Link>
            </div>
          ) : (
            <>
              <h2 id="apply-org" className="mb-4 text-title font-semibold">Hồ sơ đơn vị</h2>
              <OrganizationForm initial={emptyOrgInput} submitLabel="Gửi hồ sơ" onSubmit={async (input) => {
                const created = await organizationService.apply(input)
                toast.success('Đã gửi hồ sơ đơn vị. EduViet sẽ phản hồi qua thông báo.')
                navigate(`/quan-ly-don-vi/${created.id}`)
              }} />
            </>
          )}
        </section>
      </div>
    </>
  )
}

// =====================================================================
// Lời mời tham gia đơn vị
// =====================================================================
export function OrganizationInvitationsPage() {
  useDocumentTitle('Lời mời tham gia đơn vị')
  const navigate = useNavigate()
  const { data, loading, error, reload } = useAsync(() => organizationService.invitations(), [])
  const [busy, setBusy] = useState<string | null>(null)

  const act = async (id: string, accept: boolean) => {
    setBusy(id)
    try {
      if (accept) {
        const org = await organizationService.accept(id)
        await refreshSession()   // nhận vai trò Giảng viên mới vào phiên đăng nhập
        toast.success(`Bạn đã tham gia ${org.name}`)
        navigate(org.role === 'Instructor' ? '/giang-day/khoa-hoc' : `/quan-ly-don-vi/${org.id}`)
      } else {
        await organizationService.decline(id)
        toast.success('Đã từ chối lời mời')
        reload()
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeader eyebrow="Đơn vị" title="Lời mời tham gia đơn vị" crumbs={[{ label: 'Lời mời' }]}
        description="Lời mời gửi tới email tài khoản của bạn. Tham gia đơn vị thì khóa học bạn đưa vào đơn vị sẽ mang tên đơn vị và doanh thu do đơn vị nhận." />
      <div className="container-page max-w-3xl py-12">
        {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <Skeleton className="h-40" /> : data?.length === 0 ? (
          <EmptyState title="Không có lời mời nào" action={<Link to="/don-vi" className="btn-soft">Xem các đơn vị đào tạo</Link>}>Khi một đơn vị mời bạn, lời mời sẽ hiện ở đây và trong chuông thông báo.</EmptyState>
        ) : (
          <ul className="flex flex-col gap-4">
            {data?.map((i) => (
              <li key={i.id} className="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
                <OrgLogo name={i.organizationName} src={i.logoUrl} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold"><Link to={`/don-vi/${i.organizationSlug}`} className="hover:underline">{i.organizationName}</Link></p>
                  <p className="text-sm text-ink-soft">{i.invitedByName} mời bạn làm <b>{orgRoleLabel[i.role]}</b> · hết hạn {formatDate(i.expiresAt)}</p>
                  {i.message && <p className="mt-2 flex gap-2 text-ink-soft"><Mails className="mt-1 size-4 shrink-0" aria-hidden="true" />“{i.message}”</p>}
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn-primary" disabled={busy === i.id} onClick={() => act(i.id, true)}>{busy === i.id && <Spinner className="size-4" />}Tham gia</button>
                  <button type="button" className="btn-ghost" disabled={busy === i.id} onClick={() => act(i.id, false)}>Từ chối</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
