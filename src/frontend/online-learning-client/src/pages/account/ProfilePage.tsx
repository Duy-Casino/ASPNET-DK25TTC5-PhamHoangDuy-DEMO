import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Camera, CheckCircle2, Copy, ExternalLink, Eye, Globe, Lock, MapPin, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, Field, Spinner, TextArea } from '../../components/ui'
import { Toggle } from '../../components/dashboard'
import { useAsync, useDocumentTitle } from '../../hooks/useAsync'
import { useAuth } from '../../hooks/useAuth'
import { accountService } from '../../services/api'
import { getErrorMessage, getFieldErrors } from '../../services/apiClient'
import { reminderSettingsService } from '../../services/learnerApi'
import { uploadService } from '../../services/paymentApi'
import { profileService, publicProfileUrl, type ProfileSettings } from '../../services/profileApi'
import type { User } from '../../types/api'
import { formatDate } from '../../utils/format'
import { PASSWORD_HINT, validatePassword } from '../auth/RegisterPage'

const roleLabel: Record<string, string> = { Admin: 'Quản trị viên', Instructor: 'Giảng viên', Student: 'Học viên' }
type Tab = 'thong-tin' | 'nang-luc' | 'bao-mat'
const tabs: { key: Tab; label: string }[] = [
  { key: 'thong-tin', label: 'Thông tin cá nhân' },
  { key: 'nang-luc', label: 'Hồ sơ năng lực' },
  { key: 'bao-mat', label: 'Bảo mật và email' },
]

const profileInput = (u: User, patch: Partial<{ avatarUrl: string | null }> = {}) => ({
  fullName: u.fullName, phoneNumber: u.phoneNumber ?? null, headline: u.headline ?? null, bio: u.bio ?? null, avatarUrl: u.avatarUrl ?? null, ...patch,
})

/** Trang hồ sơ cá nhân: đổi ảnh đại diện nhanh, độ hoàn thiện hồ sơ, thông tin cá nhân, hồ sơ năng lực (công khai/riêng tư), bảo mật. */
export default function ProfilePage() {
  useDocumentTitle('Hồ sơ cá nhân')
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab = (tabs.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'thong-tin') as Tab
  const settings = useAsync(() => profileService.settings(), [user?.id])
  if (!user) return null

  return (
    <div className="container-page py-10 md:py-14">
      <ProfileHeader user={user} settings={settings.data} />
      <div role="tablist" aria-label="Hồ sơ" className="no-scrollbar mt-8 flex gap-2 overflow-x-auto border-b border-line">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} aria-controls={`panel-${t.key}`}
            onClick={() => setParams({ tab: t.key }, { replace: true })}
            className={`relative min-h-12 shrink-0 px-4 font-medium whitespace-nowrap after:absolute after:inset-x-3 after:-bottom-px after:h-[3px] after:rounded-full ${tab === t.key ? 'text-brand-700 after:bg-brand-600' : 'text-ink-soft hover:text-ink after:bg-transparent'}`}>
            {t.label}
          </button>
        ))}
      </div>
      <div id={`panel-${tab}`} role="tabpanel" className="mt-8">
        {tab === 'thong-tin' && <ProfileForm />}
        {tab === 'nang-luc' && (settings.data ? <PortfolioSettingsForm initial={settings.data} onSaved={settings.setData} /> : <Spinner className="size-6" />)}
        {tab === 'bao-mat' && (
          <div className="grid gap-8 lg:grid-cols-2">
            <PasswordForm />
            <ReminderSettings />
          </div>
        )}
      </div>
    </div>
  )
}

function ProfileHeader({ user, settings }: { user: User; settings: ProfileSettings | null }) {
  const { setUser } = useAuth()
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState<number | null>(null)

  const saveAvatar = async (avatarUrl: string | null) => {
    try {
      setUser(await accountService.updateProfile(profileInput(user, { avatarUrl })))
      toast.success(avatarUrl ? 'Đã đổi ảnh đại diện' : 'Đã gỡ ảnh đại diện')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }
  const pick = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) { toast.error('Hãy chọn tệp ảnh (JPG, PNG, WEBP).'); return }
    if (file.size > 5 * 1024 * 1024) { toast.error('Ảnh tối đa 5 MB.'); return }
    setUploading(0)
    try {
      const r = await uploadService.upload('image', file, setUploading)
      if (r.url) await saveAvatar(r.url)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Tải ảnh lên thất bại.'))
    } finally {
      setUploading(null)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  // Độ hoàn thiện hồ sơ: mỗi mục một phần, gợi ý mục còn thiếu
  const checks = [
    { label: 'Ảnh đại diện', done: !!user.avatarUrl, tab: 'thong-tin' },
    { label: 'Chức danh', done: !!user.headline, tab: 'thong-tin' },
    { label: 'Giới thiệu bản thân', done: !!user.bio, tab: 'thong-tin' },
    { label: 'Số điện thoại', done: !!user.phoneNumber, tab: 'thong-tin' },
    { label: 'Nơi sống, làm việc', done: !!settings?.location, tab: 'nang-luc' },
    { label: 'Kỹ năng', done: (settings?.skills.length ?? 0) > 0, tab: 'nang-luc' },
    { label: 'Mục tiêu học tập', done: !!settings?.learningGoals, tab: 'nang-luc' },
    { label: 'Liên kết (LinkedIn, GitHub, website)', done: !!(settings?.linkedInUrl || settings?.gitHubUrl || settings?.websiteUrl), tab: 'nang-luc' },
  ]
  const percent = Math.round((checks.filter((c) => c.done).length / checks.length) * 100)
  const missing = checks.filter((c) => !c.done)

  return (
    <section aria-label="Tóm tắt hồ sơ" className="card overflow-hidden">
      <div className="h-24 bg-[linear-gradient(120deg,var(--color-brand-600),var(--color-brand-400)_60%,var(--color-accent-400))] sm:h-32" aria-hidden="true" />
      <div className="flex flex-col gap-6 px-6 pb-6 sm:px-8 lg:flex-row lg:items-end">
        <div className="-mt-12 flex flex-wrap items-end gap-5 sm:-mt-14">
          <div className="relative">
            <span className="block rounded-full ring-4 ring-white"><Avatar name={user.fullName} src={user.avatarUrl} size={104} /></span>
            <input id={inputId} ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
            <label htmlFor={inputId} title="Đổi ảnh đại diện"
              className={`absolute right-0 bottom-0 flex size-9 cursor-pointer items-center justify-center rounded-full bg-brand-600 text-white shadow-(--shadow-lift) hover:bg-brand-700 ${uploading !== null ? 'pointer-events-none opacity-70' : ''}`}>
              {uploading !== null ? <Spinner className="size-4" /> : <Camera className="size-4" aria-hidden="true" />}
              <span className="sr-only">Đổi ảnh đại diện</span>
            </label>
          </div>
          <div className="min-w-0 pb-1">
            <h1 className="text-2xl font-semibold sm:text-3xl">{user.fullName}</h1>
            {user.headline && <p className="text-ink-soft">{user.headline}</p>}
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
              <span>{user.roles.map((r) => roleLabel[r] ?? r).join(', ')}</span>
              <span>Tham gia {formatDate(user.createdAt)}</span>
              {settings?.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden="true" />{settings.location}</span>}
            </p>
            <div className="mt-2 flex flex-wrap gap-2 text-sm">
              {uploading !== null && <span className="text-brand-700" role="status">Đang tải ảnh… {uploading}%</span>}
              {user.avatarUrl && uploading === null && (
                <button type="button" onClick={() => void saveAvatar(null)} className="inline-flex items-center gap-1 text-ink-muted hover:text-danger">
                  <Trash2 className="size-3.5" aria-hidden="true" />Gỡ ảnh
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 lg:ml-auto">
          <Link to="/hoc-vien/ho-so" className="btn-primary"><Eye className="size-4" aria-hidden="true" />Xem hồ sơ năng lực</Link>
          <Link to="/tai-khoan/don-hang" className="btn-soft">Lịch sử mua hàng</Link>
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-line/70 bg-surface-2 px-6 py-4 sm:px-8 md:flex-row md:items-center">
        <div className="flex min-w-48 items-center gap-3">
          <span className="text-sm font-semibold whitespace-nowrap">Hồ sơ hoàn thiện {percent}%</span>
          <span className="block h-2 w-32 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
            <span className={`block h-full rounded-full ${percent === 100 ? 'bg-success' : 'bg-brand-600'}`} style={{ width: `${percent}%` }} />
          </span>
        </div>
        {missing.length > 0 ? (
          <p className="text-sm text-ink-soft">Bổ sung: {missing.slice(0, 4).map((m, i) => (
            <span key={m.label}>{i > 0 && ', '}<Link to={`/tai-khoan?tab=${m.tab}`} className="font-medium text-brand-700 hover:underline">{m.label.toLowerCase()}</Link></span>
          ))}{missing.length > 4 && ` và ${missing.length - 4} mục khác`} để hồ sơ nổi bật hơn với nhà tuyển dụng.</p>
        ) : <p className="flex items-center gap-1.5 text-sm font-medium text-success"><CheckCircle2 className="size-4" aria-hidden="true" />Hồ sơ đã đầy đủ thông tin.</p>}
        {settings && (
          <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold md:ml-auto ${settings.isPublic ? 'bg-success-50 text-success' : 'bg-surface-3 text-ink-soft'}`}>
            {settings.isPublic ? <Globe className="size-3.5" aria-hidden="true" /> : <Lock className="size-3.5" aria-hidden="true" />}
            {settings.isPublic ? 'Hồ sơ năng lực công khai' : 'Hồ sơ năng lực riêng tư'}
          </span>
        )}
      </div>
    </section>
  )
}

function ProfileForm() {
  const { user, setUser } = useAuth()
  const [form, setForm] = useState({ fullName: user?.fullName ?? '', phoneNumber: user?.phoneNumber ?? '', headline: user?.headline ?? '', bio: user?.bio ?? '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    setSaving(true)
    setErrors({})
    try {
      setUser(await accountService.updateProfile({
        fullName: form.fullName, phoneNumber: form.phoneNumber || null, headline: form.headline || null, bio: form.bio || null, avatarUrl: user.avatarUrl ?? null,
      }))
      toast.success('Đã cập nhật thông tin cá nhân')
    } catch (err) {
      setErrors(getFieldErrors(err))
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  return (
    <form onSubmit={submit} className="card grid max-w-3xl gap-5 p-6 sm:grid-cols-2 sm:p-8">
      <Field label="Email" value={user?.email ?? ''} disabled hint="Email dùng để đăng nhập, không thể thay đổi." className="sm:col-span-2" />
      <Field label="Họ và tên" value={form.fullName} onChange={set('fullName')} error={errors.fullName} autoComplete="name" />
      <Field label="Số điện thoại" type="tel" value={form.phoneNumber} onChange={set('phoneNumber')} error={errors.phoneNumber} autoComplete="tel" />
      <Field label="Chức danh" value={form.headline} onChange={set('headline')} error={errors.headline} maxLength={200}
        placeholder="Ví dụ: Sinh viên CNTT, Chuyên viên kế toán" className="sm:col-span-2" />
      <div className="sm:col-span-2">
        <TextArea label="Giới thiệu bản thân" value={form.bio} onChange={set('bio')} error={errors.bio} maxLength={4000} rows={5} />
        <p className="mt-1 text-xs text-ink-muted">Kinh nghiệm, điểm mạnh, định hướng nghề nghiệp. Hiện trên hồ sơ năng lực.</p>
      </div>
      <button type="submit" className="btn-primary w-fit" disabled={saving}>{saving && <Spinner className="size-4" />}Lưu thay đổi</button>
    </form>
  )
}

/** Cài đặt hồ sơ năng lực: đường dẫn, công khai/riêng tư, nơi ở, kỹ năng, mục tiêu, liên kết mạng xã hội. */
function PortfolioSettingsForm({ initial, onSaved }: { initial: ProfileSettings; onSaved: (s: ProfileSettings) => void }) {
  const [f, setF] = useState({
    slug: initial.slug ?? initial.suggestedSlug, isPublic: initial.isPublic, location: initial.location ?? '', skills: initial.skills,
    learningGoals: initial.learningGoals ?? '', websiteUrl: initial.websiteUrl ?? '', linkedInUrl: initial.linkedInUrl ?? '',
    gitHubUrl: initial.gitHubUrl ?? '', facebookUrl: initial.facebookUrl ?? '',
  })
  const [skill, setSkill] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [available, setAvailable] = useState<boolean | null>(null)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))

  // Kiểm tra đường dẫn còn trống (sau khi ngừng gõ 400ms)
  useEffect(() => {
    const s = f.slug.trim().toLowerCase()
    if (!s || s === initial.slug) { setAvailable(null); return }
    const t = window.setTimeout(() => { profileService.slugAvailable(s).then(setAvailable).catch(() => setAvailable(null)) }, 400)
    return () => window.clearTimeout(t)
  }, [f.slug, initial.slug])

  const addSkill = () => {
    const v = skill.trim().replace(/;/g, ',')
    if (!v) return
    if (f.skills.some((s) => s.toLowerCase() === v.toLowerCase())) { setSkill(''); return }
    if (f.skills.length >= 20) { toast.error('Tối đa 20 kỹ năng.'); return }
    set('skills', [...f.skills, v.slice(0, 40)])
    setSkill('')
  }
  const onSkillKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addSkill() }
    else if (e.key === 'Backspace' && !skill && f.skills.length) set('skills', f.skills.slice(0, -1))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    try {
      const saved = await profileService.saveSettings({
        slug: f.slug.trim().toLowerCase() || null, isPublic: f.isPublic, location: f.location || null, skills: f.skills, learningGoals: f.learningGoals || null,
        websiteUrl: f.websiteUrl || null, linkedInUrl: f.linkedInUrl || null, gitHubUrl: f.gitHubUrl || null, facebookUrl: f.facebookUrl || null,
      })
      onSaved(saved)
      toast.success(saved.isPublic ? 'Đã lưu. Hồ sơ năng lực đang công khai.' : 'Đã lưu hồ sơ năng lực')
    } catch (err) {
      const fe = getFieldErrors(err)
      setErrors(fe)
      if (!Object.keys(fe).length) toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const url = publicProfileUrl(f.slug.trim().toLowerCase() || initial.suggestedSlug)
  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_320px]" noValidate>
      <div className="card flex flex-col gap-5 p-6 sm:p-8">
        {initial.hiddenByAdmin && (
          <p className="rounded-(--radius-card) bg-danger-50 p-4 text-sm text-danger" role="alert">
            <b>Admin đang ẩn hồ sơ năng lực của bạn</b>{initial.hiddenReason && `: ${initial.hiddenReason}`}. Hồ sơ không hiện công khai dù bạn bật chế độ công khai.
            Chỉnh sửa nội dung rồi liên hệ hỗ trợ để được hiện lại.
          </p>
        )}
        <div className="rounded-(--radius-card) bg-surface-2 p-4">
          <Toggle checked={f.isPublic} onChange={(v) => set('isPublic', v)} label="Công khai hồ sơ năng lực" />
          <p className="mt-2 text-sm text-ink-soft">
            Khi công khai, ai có đường dẫn đều xem được thông tin giới thiệu, kỹ năng, khóa học đã hoàn thành, chứng chỉ và thành tích.
            Khóa đang học, email và số điện thoại luôn được ẩn.
          </p>
        </div>
        <Field label="Đường dẫn hồ sơ" value={f.slug} onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/\s+/g, '-'))} maxLength={60} error={errors.slug}
          hint={available === false ? 'Đường dẫn này đã có người dùng.' : available ? 'Đường dẫn còn trống.' : `Chữ thường không dấu, số, dấu gạch ngang. Hồ sơ: ${url}`} />
        <Field label="Nơi sống, làm việc" value={f.location} onChange={(e) => set('location', e.target.value)} maxLength={100} placeholder="Ví dụ: TP. Vĩnh Long" />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="skill-input" className="text-sm font-semibold">Kỹ năng <span className="font-normal text-ink-muted">({f.skills.length}/20)</span></label>
          <div className="flex min-h-12 flex-wrap items-center gap-2 rounded-(--radius-control) border border-line bg-white p-2 focus-within:ring-2 focus-within:ring-brand-200">
            {f.skills.map((s) => (
              <span key={s} className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pr-1 pl-3 text-sm font-medium text-brand-800">
                {s}
                <button type="button" onClick={() => set('skills', f.skills.filter((x) => x !== s))} aria-label={`Bỏ kỹ năng ${s}`} className="rounded-full p-0.5 hover:bg-brand-100"><X className="size-3.5" /></button>
              </span>
            ))}
            <input id="skill-input" value={skill} onChange={(e) => setSkill(e.target.value)} onKeyDown={onSkillKey} onBlur={addSkill} maxLength={40}
              placeholder={f.skills.length ? 'Thêm kỹ năng…' : 'Ví dụ: Excel, Giao tiếp tiếng Anh, Power BI'} className="min-w-40 flex-1 bg-transparent px-1 py-1 outline-none" />
          </div>
          <p className="text-xs text-ink-muted">Nhấn Enter hoặc dấu phẩy để thêm. Kỹ năng từ các khóa đã hoàn thành được tự thêm vào hồ sơ.</p>
          {errors.skills && <p className="text-sm font-medium text-danger">{errors.skills}</p>}
        </div>
        <TextArea label="Mục tiêu học tập, nghề nghiệp" value={f.learningGoals} onChange={(e) => set('learningGoals', e.target.value)} maxLength={500} rows={3} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="LinkedIn" value={f.linkedInUrl} onChange={(e) => set('linkedInUrl', e.target.value)} placeholder="https://linkedin.com/in/..." error={errors.linkedInUrl} />
          <Field label="GitHub" value={f.gitHubUrl} onChange={(e) => set('gitHubUrl', e.target.value)} placeholder="https://github.com/..." error={errors.gitHubUrl} />
          <Field label="Website" value={f.websiteUrl} onChange={(e) => set('websiteUrl', e.target.value)} placeholder="https://..." error={errors.websiteUrl} />
          <Field label="Facebook" value={f.facebookUrl} onChange={(e) => set('facebookUrl', e.target.value)} placeholder="https://facebook.com/..." error={errors.facebookUrl} />
        </div>
        <button type="submit" className="btn-primary w-fit" disabled={saving || available === false}>{saving && <Spinner className="size-4" />}Lưu hồ sơ năng lực</button>
      </div>
      <aside className="flex flex-col gap-4">
        <div className="card flex flex-col gap-3 p-5">
          <p className="font-semibold">Chia sẻ hồ sơ</p>
          {initial.isPublic && initial.slug ? (
            <>
              <p className="text-sm break-all text-ink-soft">{publicProfileUrl(initial.slug)}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-soft min-h-10" onClick={() => navigator.clipboard.writeText(publicProfileUrl(initial.slug!)).then(() => toast.success('Đã sao chép đường dẫn hồ sơ'), () => toast.error('Không sao chép được'))}>
                  <Copy className="size-4" aria-hidden="true" />Sao chép
                </button>
                <a href={`/ho-so/${initial.slug}`} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-10"><ExternalLink className="size-4" aria-hidden="true" />Mở</a>
              </div>
              <p className="text-xs text-ink-muted">Gắn vào CV, LinkedIn hoặc gửi nhà tuyển dụng. Chứng chỉ trên hồ sơ có mã để kiểm tra.</p>
            </>
          ) : <p className="text-sm text-ink-soft">Bật "Công khai hồ sơ năng lực" và lưu để có đường dẫn chia sẻ.</p>}
        </div>
        <Link to="/hoc-vien/ho-so" className="btn-outline"><Eye className="size-4" aria-hidden="true" />Xem trước hồ sơ năng lực</Link>
      </aside>
    </form>
  )
}

function PasswordForm() {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const local: Record<string, string> = {}
    if (!form.current) local.current = 'Vui lòng nhập mật khẩu hiện tại.'
    const pw = validatePassword(form.next)
    if (pw) local.next = pw
    if (form.confirm !== form.next) local.confirm = 'Mật khẩu nhập lại không khớp.'
    setErrors(local)
    if (Object.keys(local).length) return

    setSaving(true)
    try {
      await accountService.changePassword(form.current, form.next)
      setForm({ current: '', next: '', confirm: '' })
      toast.success('Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="pw-h" className="card self-start p-6 sm:p-8">
      <h2 id="pw-h" className="text-xl font-semibold">Đổi mật khẩu</h2>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-5" noValidate>
        <Field label="Mật khẩu hiện tại" type="password" autoComplete="current-password" value={form.current}
          onChange={(e) => setForm((f) => ({ ...f, current: e.target.value }))} error={errors.current} />
        <Field label="Mật khẩu mới" type="password" autoComplete="new-password" value={form.next}
          onChange={(e) => setForm((f) => ({ ...f, next: e.target.value }))} error={errors.next} hint={PASSWORD_HINT} />
        <Field label="Nhập lại mật khẩu mới" type="password" autoComplete="new-password" value={form.confirm}
          onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))} error={errors.confirm} />
        <button type="submit" className="btn-primary w-fit" disabled={saving}>{saving && <Spinner className="size-4" />}Đổi mật khẩu</button>
      </form>
    </section>
  )
}

/** Bật/tắt email nhắc nhở: nhắc học khi bỏ dở khóa học, nhắc giỏ hàng chưa thanh toán. */
function ReminderSettings() {
  const { data, setData } = useAsync(() => reminderSettingsService.get(), [])
  const [saving, setSaving] = useState(false)
  const change = async (enabled: boolean) => {
    setSaving(true)
    try {
      setData(await reminderSettingsService.set(enabled))
      toast.success(enabled ? 'Đã bật email nhắc nhở' : 'Đã tắt email nhắc nhở')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }
  return (
    <section aria-labelledby="remind-h" className="card self-start p-6 sm:p-8">
      <h2 id="remind-h" className="text-xl font-semibold">Email nhắc nhở</h2>
      <p className="mt-2 text-ink-soft">Nhắc bạn quay lại khi bỏ dở khóa học 7 ngày, và nhắc khóa học còn trong giỏ hàng. Email giao dịch (thanh toán, hoàn tiền) vẫn được gửi.</p>
      <div className="mt-6">
        {data ? <fieldset disabled={saving}><Toggle checked={data.reminderEmailsEnabled} onChange={change} label="Nhận email nhắc nhở" /></fieldset> : <Spinner className="size-5" />}
      </div>
    </section>
  )
}

