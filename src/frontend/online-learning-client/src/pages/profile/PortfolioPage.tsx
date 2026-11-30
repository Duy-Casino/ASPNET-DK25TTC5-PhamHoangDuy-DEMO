import { Link, useParams } from 'react-router-dom'
import {
  Award, BadgeCheck, BookOpen, CalendarCheck, CheckCircle2, Clock, Compass, Copy, ExternalLink, Flag, Footprints, Globe, GraduationCap,
  Link2, Lock, MapPin, Medal, MessageSquare, Pencil, PlayCircle, ShieldCheck, Sparkles, Star, Target, Trophy, type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { ReportButton } from '../../components/moderation/ReportButton'
import { Avatar, ErrorState, ResponsiveImg, Skeleton } from '../../components/ui'
import { useAsync, useDocumentTitle } from '../../hooks/useAsync'
import { useSeo } from '../../hooks/useSeo'
import { profileService, publicProfileUrl, type Achievement, type Portfolio, type PortfolioCourse, type TimelineItem } from '../../services/profileApi'
import { courseLevelLabel } from '../../types/common'
import { formatDate, formatNumber } from '../../utils/format'

const icons: Record<string, LucideIcon> = {
  footprints: Footprints, flag: Flag, medal: Medal, trophy: Trophy, award: Award, 'badge-check': BadgeCheck, star: Star, target: Target,
  clock: Clock, 'calendar-check': CalendarCheck, compass: Compass, 'message-square': MessageSquare,
}
const timelineIcon: Record<TimelineItem['kind'], LucideIcon> = { Started: PlayCircle, Completed: CheckCircle2, Certificate: Award, Achievement: Sparkles }

const hours = (min: number) => (min < 60 ? `${min} phút` : `${formatNumber(Math.round(min / 6) / 10)} giờ`)

/** Hồ sơ năng lực công khai: /ho-so/:slug. */
export function PublicPortfolioPage() {
  const { slug = '' } = useParams()
  const { data, loading, error, status, reload } = useAsync(() => profileService.bySlug(slug), [slug])
  useSeo({ title: data ? `${data.fullName} · Hồ sơ năng lực` : 'Hồ sơ năng lực', description: data?.headline ?? data?.bio ?? undefined, noindex: true })
  if (status === 404) {
    return (
      <div className="container-page flex flex-col items-center gap-3 py-24 text-center">
        <Lock className="size-10 text-ink-muted" aria-hidden="true" />
        <h1 className="text-2xl font-semibold">Hồ sơ không tồn tại hoặc đang ở chế độ riêng tư</h1>
        <Link to="/" className="btn-primary mt-2">Về trang chủ</Link>
      </div>
    )
  }
  return <div className="container-page py-10 md:py-14">{error ? <ErrorState message={error} onRetry={reload} /> : loading || !data ? <PortfolioSkeleton /> : <PortfolioView p={data} />}</div>
}

/** Hồ sơ năng lực của chính mình (xem trước, kể cả khóa đang học): /hoc-vien/ho-so. */
export default function MyPortfolioPage() {
  useDocumentTitle('Hồ sơ năng lực')
  const { data, loading, error, reload } = useAsync(() => profileService.mine(), [])
  return error ? <ErrorState message={error} onRetry={reload} /> : loading || !data ? <PortfolioSkeleton /> : <PortfolioView p={data} />
}

function PortfolioSkeleton() {
  return <div className="flex flex-col gap-6"><Skeleton className="h-56" /><Skeleton className="h-32" /><Skeleton className="h-72" /></div>
}

// eslint-disable-next-line react-refresh/only-export-components
export function PortfolioView({ p }: { p: Portfolio }) {
  const s = p.stats
  const earned = p.achievements.filter((a) => a.earned)
  const links = [
    { url: p.linkedInUrl, label: 'LinkedIn', icon: Link2 }, { url: p.gitHubUrl, label: 'GitHub', icon: Link2 },
    { url: p.websiteUrl, label: 'Website', icon: Globe }, { url: p.facebookUrl, label: 'Facebook', icon: Link2 },
  ].filter((l) => l.url)
  const share = () => p.slug && navigator.clipboard.writeText(publicProfileUrl(p.slug)).then(() => toast.success('Đã sao chép đường dẫn hồ sơ'), () => toast.error('Không sao chép được'))

  return (
    <div className="flex flex-col gap-8">
      {p.isOwner && p.hiddenByAdmin && (
        <div className="rounded-(--radius-card) bg-danger-50 px-4 py-3 text-sm text-danger" role="alert">
          <b>Hồ sơ năng lực đang bị Admin ẩn</b>{p.hiddenReason && `: ${p.hiddenReason}`}. Người khác không xem được hồ sơ cho đến khi Admin hiện lại.
          Hãy chỉnh sửa nội dung rồi liên hệ hỗ trợ (chat tư vấn) để được xem xét.
        </div>
      )}
      {!p.isOwner && p.slug && (
        <div className="-mb-4 flex justify-end"><ReportButton targetType="Profile" targetId={p.userId} label="Báo cáo hồ sơ" /></div>
      )}
      {p.isOwner && (
        <div className={`flex flex-wrap items-center gap-3 rounded-(--radius-card) px-4 py-3 text-sm ${p.isPublic ? 'bg-success-50' : 'bg-sun-100'}`}>
          {p.isPublic ? <Globe className="size-4 text-success" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
          <span className="flex-1">{p.isPublic ? 'Hồ sơ đang công khai. Người khác thấy hồ sơ này (trừ khóa đang học).' : 'Hồ sơ đang riêng tư, chỉ bạn xem được.'}</span>
          {p.isPublic && p.slug && <button type="button" onClick={share} className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"><Copy className="size-4" aria-hidden="true" />Sao chép đường dẫn</button>}
          <Link to="/tai-khoan?tab=nang-luc" className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"><Pencil className="size-4" aria-hidden="true" />Chỉnh sửa hồ sơ</Link>
        </div>
      )}

      {/* Giới thiệu */}
      <section className="card overflow-hidden" aria-labelledby="pf-name">
        <div className="h-24 bg-[linear-gradient(120deg,var(--color-brand-700),var(--color-brand-500)_55%,var(--color-mint-500,var(--color-brand-300)))] sm:h-28" aria-hidden="true" />
        <div className="grid gap-6 px-6 pb-6 sm:px-8 lg:grid-cols-[1fr_auto]">
          <div className="-mt-12 flex flex-col gap-3">
            <span className="w-fit rounded-full ring-4 ring-white"><Avatar name={p.fullName} src={p.avatarUrl} size={104} /></span>
            <div>
              <h1 id="pf-name" className="text-2xl font-semibold sm:text-3xl">{p.fullName}</h1>
              {p.headline && <p className="text-lg text-ink-soft">{p.headline}</p>}
              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
                {p.location && <span className="inline-flex items-center gap-1"><MapPin className="size-4" aria-hidden="true" />{p.location}</span>}
                <span className="inline-flex items-center gap-1"><GraduationCap className="size-4" aria-hidden="true" />Học viên EduViet từ {formatDate(p.memberSince)}</span>
              </p>
            </div>
            {p.bio && <p className="max-w-3xl whitespace-pre-line text-ink-soft">{p.bio}</p>}
            {links.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {links.map(({ url, label, icon: Icon }) => (
                  <a key={label} href={url!} target="_blank" rel="noopener noreferrer me" className="btn-soft min-h-9 px-3 text-sm"><Icon className="size-4" aria-hidden="true" />{label}</a>
                ))}
              </div>
            )}
          </div>
          {p.learningGoals && (
            <div className="self-end rounded-(--radius-card) bg-brand-50 p-4 lg:max-w-xs">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-800"><Target className="size-4" aria-hidden="true" />Mục tiêu</p>
              <p className="mt-1 text-sm">{p.learningGoals}</p>
            </div>
          )}
        </div>
      </section>

      {/* Số liệu */}
      <section aria-label="Số liệu học tập" className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          { label: 'Khóa học hoàn thành', value: formatNumber(s.completedCourses), icon: CheckCircle2 },
          { label: 'Chứng chỉ', value: formatNumber(s.certificates), icon: Award },
          { label: 'Thời gian học', value: hours(s.learningMinutes), icon: Clock },
          { label: 'Bài kiểm tra đạt', value: `${formatNumber(s.quizzesPassed)}${s.averageQuizScore !== null ? ` · ${s.averageQuizScore}%` : ''}`, icon: Target },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="card flex items-center gap-3 p-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon className="size-5" aria-hidden="true" /></span>
            <div className="min-w-0"><p className="text-xl font-bold tabular-nums">{value}</p><p className="text-sm text-ink-soft">{label}</p></div>
          </div>
        ))}
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-8">
          {/* Khóa học đã hoàn thành */}
          <section aria-labelledby="pf-done">
            <h2 id="pf-done" className="text-xl font-bold">Khóa học đã hoàn thành <span className="font-normal text-ink-muted">({p.completedCourses.length})</span></h2>
            {p.completedCourses.length === 0
              ? <p className="mt-3 rounded-(--radius-card) bg-surface-2 p-4 text-ink-soft">{p.isOwner ? 'Hoàn thành khóa học đầu tiên để thêm vào hồ sơ năng lực.' : 'Chưa có khóa học hoàn thành.'}</p>
              : <ul className="mt-4 grid gap-4 sm:grid-cols-2">{p.completedCourses.map((c) => <CourseItem key={c.courseId} c={c} />)}</ul>}
          </section>

          {p.isOwner && p.inProgressCourses.length > 0 && (
            <section aria-labelledby="pf-doing">
              <h2 id="pf-doing" className="text-xl font-bold">Đang học <span className="text-sm font-normal text-ink-muted">(chỉ bạn thấy)</span></h2>
              <ul className="mt-4 flex flex-col gap-3">
                {p.inProgressCourses.map((c) => (
                  <li key={c.courseId}>
                    <Link to={`/hoc/${c.slug}`} className="card card-hover flex items-center gap-4 p-3">
                      <ResponsiveImg url={c.thumbnailUrl} sizes="96px" width={192} height={108} className="aspect-video w-24 shrink-0 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{c.title}</p>
                        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
                          <span className="block h-full rounded-full bg-brand-600" style={{ width: `${Math.round(c.progressPercent)}%` }} />
                        </span>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-brand-700 tabular-nums">{Math.round(c.progressPercent)}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Thành tích */}
          <section aria-labelledby="pf-ach">
            <h2 id="pf-ach" className="text-xl font-bold">Thành tích <span className="font-normal text-ink-muted">({earned.length}/{p.achievements.length})</span></h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(p.isOwner ? p.achievements : earned).map((a) => <AchievementItem key={a.key} a={a} />)}
            </ul>
            {!p.isOwner && earned.length === 0 && <p className="mt-3 text-ink-soft">Chưa có thành tích.</p>}
          </section>
        </div>

        <aside className="flex flex-col gap-6">
          {/* Kỹ năng */}
          <section className="card p-5" aria-labelledby="pf-skills">
            <h2 id="pf-skills" className="font-bold">Kỹ năng</h2>
            {p.skills.length === 0 && p.skillAreas.length === 0 && <p className="mt-2 text-sm text-ink-soft">Chưa có kỹ năng.</p>}
            {p.skillAreas.length > 0 && (
              <>
                <p className="mt-3 text-xs font-semibold tracking-wide text-ink-muted uppercase">Đã học tại EduViet</p>
                <ul className="mt-2 flex flex-col gap-2">
                  {p.skillAreas.map((a) => (
                    <li key={a.slug} className="flex items-center gap-2 text-sm">
                      <ShieldCheck className="size-4 shrink-0 text-success" aria-hidden="true" />
                      <span className="flex-1 font-medium">{a.name}</span>
                      <span className="text-ink-muted">{a.courses} khóa{a.certificates > 0 && ` · ${a.certificates} chứng chỉ`}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {p.skills.length > 0 && (
              <>
                <p className="mt-4 text-xs font-semibold tracking-wide text-ink-muted uppercase">Tự giới thiệu</p>
                <ul className="mt-2 flex flex-wrap gap-2">{p.skills.map((k) => <li key={k} className="rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-800">{k}</li>)}</ul>
              </>
            )}
          </section>

          {/* Hành trình */}
          <section className="card p-5" aria-labelledby="pf-time">
            <h2 id="pf-time" className="font-bold">Hành trình học tập</h2>
            {p.timeline.length === 0 ? <p className="mt-2 text-sm text-ink-soft">Chưa có hoạt động.</p> : (
              <ol className="mt-4 flex flex-col gap-4 border-l-2 border-brand-100 pl-5">
                {p.timeline.map((t, i) => {
                  const Icon = timelineIcon[t.kind]
                  const body = <><span className="block text-sm font-medium">{t.title}</span><span className="text-xs text-ink-muted">{formatDate(t.at)}</span></>
                  return (
                    <li key={i} className="relative">
                      <span className="absolute top-0.5 -left-[31px] flex size-5 items-center justify-center rounded-full bg-white text-brand-600 ring-2 ring-brand-100"><Icon className="size-3" aria-hidden="true" /></span>
                      {t.link ? <Link to={t.link} className="hover:text-brand-700">{body}</Link> : body}
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}

function CourseItem({ c }: { c: PortfolioCourse }) {
  return (
    <li className="card flex flex-col overflow-hidden">
      <Link to={`/khoa-hoc/${c.slug}`} className="block"><ResponsiveImg url={c.thumbnailUrl} sizes="(min-width: 640px) 360px, 92vw" width={720} height={405} className="aspect-[16/7] w-full object-cover" /></Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs font-semibold text-brand-700">{c.categoryName} · {courseLevelLabel[c.level]}</p>
        <Link to={`/khoa-hoc/${c.slug}`} className="line-clamp-2 font-semibold hover:text-brand-700">{c.title}</Link>
        <p className="text-sm text-ink-soft">{c.organizationName ?? c.instructorName}{c.completedAt && ` · hoàn thành ${formatDate(c.completedAt)}`}</p>
        {c.outcomes.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm">
            {c.outcomes.map((o) => <li key={o} className="flex gap-1.5"><CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" /><span className="line-clamp-1">{o}</span></li>)}
          </ul>
        )}
        {c.certificateCode && (
          <Link to={`/xac-minh/${c.certificateCode}`} className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-full bg-success-50 px-3 py-1 text-sm font-semibold text-success hover:underline">
            <BadgeCheck className="size-4" aria-hidden="true" />Chứng chỉ {c.certificateCode}<ExternalLink className="size-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
    </li>
  )
}

function AchievementItem({ a }: { a: Achievement }) {
  const Icon = icons[a.icon] ?? BookOpen
  return (
    <li className={`flex gap-3 rounded-(--radius-card) p-4 ${a.earned ? 'bg-white shadow-(--shadow-soft) ring-1 ring-sun-300' : 'bg-surface-2'}`}>
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${a.earned ? 'bg-sun-100 text-accent-600' : 'bg-surface-3 text-ink-muted'}`}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className={`font-semibold ${a.earned ? '' : 'text-ink-soft'}`}>{a.title}<span className="sr-only">{a.earned ? ' (đã đạt)' : ' (chưa đạt)'}</span></p>
        <p className="text-sm text-ink-soft">{a.description}</p>
        {a.earned
          ? a.earnedAt && <p className="mt-1 text-xs text-ink-muted">Đạt ngày {formatDate(a.earnedAt)}</p>
          : a.target > 1 && (
            <div className="mt-2 flex items-center gap-2">
              <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
                <span className="block h-full rounded-full bg-brand-500" style={{ width: `${(a.progress / a.target) * 100}%` }} />
              </span>
              <span className="text-xs text-ink-muted tabular-nums">{a.progress}/{a.target}</span>
            </div>
          )}
      </div>
    </li>
  )
}
