import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight, Award, BadgeCheck, BarChart3, BookOpen, Briefcase, Building2, CheckCircle2, ChevronRight, Code2, CreditCard, FileSpreadsheet, Languages, Lock,
  Megaphone, MessagesSquare, Palette, Play, PlayCircle, QrCode, Quote, Radio, RefreshCw, Search, ShieldCheck, Users, type LucideIcon,
} from 'lucide-react'
import { HomeHeroAds, SideRails, WideAd, useAds } from '../components/ads/AdSlots'
import { CourseGrid } from '../components/course/CourseCard'
import { ResponsiveImg, Avatar, DecorBlobs, ErrorState, RatingStars, SectionHeading, Skeleton } from '../components/ui'
import { site } from '../config/site'
import { useAsync } from '../hooks/useAsync'
import { useSeo } from '../hooks/useSeo'
import { useReveal } from '../hooks/useReveal'
import { catalogService } from '../services/api'
import { platformLabel } from '../services/classApi'
import { organizationService } from '../services/organizationApi'
import type { CourseSummary, HomeData } from '../types/api'
import { formatDayMonth, formatNumber, formatPrice } from '../utils/format'

const categoryIcons: Record<string, LucideIcon> = {
  'lap-trinh': Code2,
  'thiet-ke': Palette,
  'kinh-doanh': Briefcase,
  marketing: Megaphone,
  'ngoai-ngu': Languages,
  'tin-hoc-van-phong': FileSpreadsheet,
  'ky-nang-mem': MessagesSquare,
  'du-lieu-ai': BarChart3,
}
const iconFor = (slug: string) => categoryIcons[slug] ?? BookOpen

function uniqueCourses(data: HomeData): CourseSummary[] {
  const seen = new Map<string, CourseSummary>()
  for (const c of [...data.featured, ...data.bestSelling, ...data.newest]) if (!seen.has(c.id)) seen.set(c.id, c)
  return [...seen.values()]
}

/* ------------------------------------------------------------------ */
/* Hero: thông điệp bên trái, thẻ khóa học thật + nhãn nổi bên phải     */
/* ------------------------------------------------------------------ */
function FloatChip({ className, icon: Icon, tone, children }: { className: string; icon: LucideIcon; tone: string; children: ReactNode }) {
  return (
    <div className={`card absolute z-20 flex items-center gap-2.5 rounded-full py-2 pr-4 pl-2 text-sm font-semibold shadow-(--shadow-lift) ${className}`}>
      <span className={`flex size-8 items-center justify-center rounded-full ${tone}`}><Icon className="size-4" aria-hidden="true" /></span>
      {children}
    </div>
  )
}

function HeroVisual({ data }: { data: HomeData }) {
  const main = data.bestSelling[0] ?? data.featured[0]
  const back = data.featured.find((c) => c.id !== main?.id)
  if (!main) return null
  return (
    <div className="relative mx-auto h-[420px] w-full max-w-[520px] sm:h-[480px]" aria-hidden="true">
      <span className="absolute top-1/2 left-1/2 size-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-(--shadow-soft) sm:size-[420px]" />
      <span className="absolute top-1/2 left-1/2 size-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-brand-200 sm:size-[320px]" />

      {back?.thumbnailUrl && (
        <div className="card absolute top-6 right-2 w-[210px] rotate-6 p-2 sm:right-0 sm:w-[240px]">
          <ResponsiveImg url={back.thumbnailUrl} sizes="240px" maxWidth={480} width={480} height={270} className="aspect-video w-full rounded-lg object-cover" />
        </div>
      )}

      <div className="card absolute top-1/2 left-1/2 z-10 w-[290px] -translate-x-1/2 -translate-y-1/2 p-3 shadow-(--shadow-lift) sm:w-[330px]">
        {main.thumbnailUrl && (
          <ResponsiveImg url={main.thumbnailUrl} sizes="330px" maxWidth={640} width={660} height={371} eager fetchPriority="high" className="aspect-video w-full rounded-xl object-cover" />
        )}
        <div className="flex flex-col gap-1.5 px-1 pt-3 pb-1">
          <span className="chip self-start">{main.category.name}</span>
          <p className="line-clamp-2 font-display font-semibold">{main.title}</p>
          <p className="text-sm text-ink-soft">{main.instructor.fullName}</p>
          <div className="flex items-center justify-between pt-1">
            {main.reviewCount > 0 ? <RatingStars value={main.averageRating} size={13} /> : <span className="text-sm text-ink-muted">Mới</span>}
            <span className="font-bold text-brand-700">{formatPrice(main.effectivePrice)}</span>
          </div>
        </div>
      </div>

      <FloatChip className="float-slow top-10 left-0" icon={QrCode} tone="bg-mint-100 text-mint-700">Chứng chỉ có mã QR</FloatChip>
      <FloatChip className="float-slow-delay right-0 bottom-3" icon={CreditCard} tone="bg-brand-50 text-brand-700">VNPay · MoMo</FloatChip>
      {data.stats.totalStudents >= site.statThresholds.students ? (
        <FloatChip className="float-slow bottom-20 left-0 sm:-left-4" icon={Users} tone="bg-accent-50 text-accent-700">
          {formatNumber(data.stats.totalStudents)} học viên
        </FloatChip>
      ) : (
        <FloatChip className="float-slow bottom-3 left-0" icon={PlayCircle} tone="bg-accent-50 text-accent-700">Học thử miễn phí</FloatChip>
      )}
    </div>
  )
}

/**
 * Dải số liệu dưới hero. Chỉ khoe con số khi đã đủ lớn (ngưỡng trong config/site.ts);
 * khi còn nhỏ thì hiện ba cam kết của nền tảng để không làm khách mới mất niềm tin.
 */
function HeroFacts({ data }: { data: HomeData | null }) {
  const box = 'mt-2 grid w-full max-w-lg grid-cols-3 divide-x divide-line rounded-2xl bg-white/80 py-4 shadow-(--shadow-soft)'
  if (!data) return <div className={box}><div className="col-span-3 px-4"><Skeleton className="h-10 w-full" /></div></div>
  const t = site.statThresholds
  const s = data.stats
  const showNumbers = s.totalStudents >= t.students && s.totalCourses >= t.courses && s.totalInstructors >= t.instructors
  if (showNumbers) {
    return (
      <dl className={box}>
        {([[s.totalCourses, 'khóa học'], [s.totalInstructors, 'giảng viên'], [s.totalStudents, 'học viên']] as const).map(([n, label]) => (
          <div key={label} className="flex flex-col items-center gap-0.5 px-2">
            <dt className="order-2 text-sm text-ink-soft">{label}</dt>
            <dd className="order-1 font-display text-2xl font-semibold text-brand-700 tabular-nums">{formatNumber(n)}</dd>
          </div>
        ))}
      </dl>
    )
  }
  const facts: { icon: LucideIcon; label: string }[] = [
    { icon: PlayCircle, label: 'Học thử miễn phí' },
    { icon: CreditCard, label: 'VNPay · MoMo' },
    { icon: QrCode, label: 'Chứng chỉ có QR' },
  ]
  return (
    <ul className={box}>
      {facts.map(({ icon: Icon, label }) => (
        <li key={label} className="flex flex-col items-center gap-1.5 px-2 text-center">
          <Icon className="size-6 text-brand-600" aria-hidden="true" />
          <span className="text-sm font-medium text-ink-soft">{label}</span>
        </li>
      ))}
    </ul>
  )
}

/** Nền hero hướng A: lưới chấm mờ và các tấm kính xanh nhạt (trang trí). */
function HeroBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,var(--color-brand-50)_0%,#fff_70%)]" />
      <div className="absolute inset-0 opacity-60 [background-image:radial-gradient(var(--color-brand-200)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(180deg,#000_0%,transparent_75%)]" />
      <span className="absolute -top-24 right-[-8%] size-[520px] rounded-full bg-brand-200/40 blur-3xl" />
      <span className="absolute top-40 left-[-10%] size-[380px] rounded-full bg-sky-100/70 blur-3xl" />
    </div>
  )
}

function HeroSearch() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    navigate(q.trim() ? `/khoa-hoc?keyword=${encodeURIComponent(q.trim())}` : '/khoa-hoc')
  }
  return (
    <form role="search" onSubmit={submit} className="flex w-full max-w-xl items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-(--shadow-lift) ring-1 ring-line">
      <Search className="size-5 shrink-0 text-ink-muted" aria-hidden="true" />
      <label htmlFor="hero-q" className="sr-only">Tìm khóa học</label>
      <input id="hero-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Excel, IELTS, Python..."
        className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-ink-muted" />
      <button type="submit" className="btn-primary min-h-11 shrink-0 rounded-full px-5">Tìm khóa học</button>
    </form>
  )
}

/** Dải lĩnh vực dạng viên thuốc có biểu tượng, ngay dưới hero. */
function CategoryStrip({ data }: { data: HomeData | null }) {
  if (!data) return <div className="container-page"><Skeleton className="h-12 w-full rounded-full" /></div>
  const cats = data.categories.filter((c) => c.courseCount > 0).sort((a, b) => b.courseCount - a.courseCount).slice(0, 8)
  return (
    <nav aria-label="Lĩnh vực nổi bật" className="container-page">
      <ul className="no-scrollbar flex gap-3 overflow-x-auto pb-1 lg:flex-wrap lg:justify-center">
        {cats.map((c) => {
          const Icon = iconFor(c.slug)
          return (
            <li key={c.id} className="shrink-0">
              <Link to={`/khoa-hoc?category=${c.slug}`}
                className="flex min-h-12 items-center gap-2.5 rounded-full border border-line bg-white px-5 font-medium shadow-(--shadow-soft) transition-[color,border-color,box-shadow] hover:border-brand-300 hover:text-brand-700 hover:shadow-(--shadow-lift)">
                <Icon className="size-[18px] text-brand-600" aria-hidden="true" />{c.name}
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700 tabular-nums">{c.courseCount}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** Dải "Đơn vị đào tạo liên kết": logo, tên, số khóa học và học viên của các trung tâm, trường, doanh nghiệp đối tác. */
function PartnerStrip() {
  const { data } = useAsync(() => organizationService.list({}), [])
  const orgs = (data?.items ?? []).filter((o) => o.courseCount > 0).sort((a, b) => b.studentCount - a.studentCount).slice(0, 4)
  if (orgs.length === 0) return null
  const totalCourses = (data?.items ?? []).reduce((n, o) => n + o.courseCount, 0)
  return (
    <section className="container-page mt-10" aria-labelledby="partner-title">
      <div className="card flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:gap-8">
        <div className="flex shrink-0 flex-col gap-1 lg:w-48">
          <p className="eyebrow">Đối tác đào tạo</p>
          <h2 id="partner-title" className="text-lg font-semibold leading-snug">{data!.totalCount} đơn vị liên kết, {totalCourses} khóa học</h2>
          <Link to="/don-vi" className="inline-flex min-h-9 w-fit items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
            Xem tất cả đơn vị <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <ul className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {orgs.map((o) => (
            <li key={o.id} className="min-w-0">
              <Link to={`/don-vi/${o.slug}`} className="group flex items-center gap-3 rounded-xl border border-line/70 p-3 transition-[border-color,box-shadow] hover:border-brand-300 hover:shadow-(--shadow-soft)">
                {o.logoUrl
                  ? <img src={o.logoUrl} alt="" className="size-11 shrink-0 rounded-lg object-contain" />
                  : <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><Building2 className="size-5" aria-hidden="true" /></span>}
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm leading-snug font-semibold group-hover:text-brand-700">{o.name}</span>
                  <span className="block truncate text-xs text-ink-soft">{o.courseCount} khóa · {formatNumber(o.studentCount)} học viên</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Hero({ data }: { data: HomeData | null }) {
  return (
    <section className="relative isolate overflow-hidden pb-12 md:pb-16" aria-labelledby="hero-title">
      <HeroBackdrop />
      <div className="container-page grid items-center gap-10 pt-12 pb-10 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pb-12">
        <div className="rise-in flex flex-col items-start gap-6">
          <span className="chip bg-white py-1.5 text-sm shadow-(--shadow-soft)">
            <ShieldCheck className="size-4" aria-hidden="true" /> Chứng chỉ có mã xác minh cho mọi khóa học
          </span>
          <h1 id="hero-title" className="text-display font-semibold text-balance">
            Học kỹ năng mới, <span className="text-brand-600">nhận chứng chỉ xác minh</span>
          </h1>
          <p className="max-w-xl text-lg text-ink-soft">
            Khóa học tự học và lớp trực tuyến qua Zoom, Google Meet, Teams từ giảng viên và trung tâm đào tạo uy tín.
            Học thử miễn phí, nhận chứng chỉ PDF nhà tuyển dụng tự kiểm tra được.
          </p>
          <HeroSearch />
          <div className="flex flex-wrap gap-3">
            <Link to="/khoa-hoc" className="btn-primary min-h-12 px-6 text-base">
              Khám phá khóa học <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
            <Link to="/khoa-hoc?mode=lop" className="btn-outline min-h-12 bg-white px-6 text-base">
              <Radio className="size-5" aria-hidden="true" /> Lớp học theo lịch
            </Link>
          </div>
          <HeroFacts data={data} />
        </div>
        <div className="min-w-0">
          {data ? <HeroVisual data={data} /> : <Skeleton className="mx-auto h-[420px] w-full max-w-[520px]" />}
        </div>
      </div>
      <CategoryStrip data={data} />
      <PartnerStrip />
    </section>
  )
}

/** "Khóa học nổi bật": khóa bán chạy và được chọn lọc, đặt ngay dưới hero. */
function FeaturedCourses({ data }: { data: HomeData }) {
  const ref = useReveal<HTMLElement>()
  const seen = new Set<string>()
  const list = [...data.bestSelling, ...data.featured].filter((c) => !seen.has(c.id) && seen.add(c.id)).slice(0, 8)
  if (list.length === 0) return null
  return (
    <section ref={ref} className="container-page pt-6 pb-16 md:pt-8 md:pb-20" aria-labelledby="hot-title">
      <SectionHeading id="hot-title" eyebrow="Nổi bật" title="Khóa học nổi bật" lead="Được học viên chọn nhiều nhất và đánh giá cao."
        action={<Link to="/khoa-hoc?sort=popular" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand-700 hover:underline">Xem tất cả <ArrowRight className="size-4" aria-hidden="true" /></Link>} />
      <CourseGrid courses={list.length >= 4 ? list.slice(0, Math.floor(list.length / 4) * 4) : list} eagerCount={0} />
    </section>
  )
}

/** "Lớp sắp khai giảng": lớp còn nhận đăng ký và còn chỗ (API trang chủ trả sẵn), xếp theo ngày khai giảng. */
function UpcomingClasses({ data }: { data: HomeData }) {
  const ref = useReveal<HTMLElement>()
  const list = data.upcomingClasses ?? []
  if (list.length === 0) return null
  return (
    <section ref={ref} className="bg-surface-2 py-16 md:py-20" aria-labelledby="upcoming-title">
      <div className="container-page">
        <SectionHeading id="upcoming-title" eyebrow="Đăng ký giữ chỗ" title="Lớp sắp khai giảng" lead="Lớp học giới hạn sĩ số, có giảng viên đứng lớp và điểm danh từng buổi."
          action={<Link to="/khoa-hoc?mode=lop" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand-700 hover:underline">Xem tất cả lớp <ArrowRight className="size-4" aria-hidden="true" /></Link>} />
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {list.map(({ class: k, course: c }) => {
            const taken = Math.round(((k.capacity - k.seatsLeft) / k.capacity) * 100)
            return (
              <li key={k.id} className="flex min-w-0" data-reveal>
                <Link to={`/khoa-hoc/${c.slug}`} className="group card card-hover flex w-full min-w-0 flex-col gap-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex w-16 shrink-0 flex-col items-center rounded-xl bg-brand-50 py-2 text-brand-700">
                      <span className="text-xs font-semibold">Khai giảng</span>
                      <span className="font-display text-xl font-bold tabular-nums">{formatDayMonth(k.startDate)}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-2.5 py-1 text-xs font-semibold text-accent-700">
                      <Radio className="size-3.5" aria-hidden="true" />{k.platform === 'InPerson' ? 'Học trực tiếp' : platformLabel[k.platform]}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <h3 className="line-clamp-2 font-semibold leading-snug group-hover:text-brand-700">{c.title}</h3>
                    <p className="truncate text-sm text-ink-soft">{k.name} · {c.organization?.name ?? c.instructor.fullName}</p>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="block h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
                      <span className={`block h-full rounded-full ${k.seatsLeft <= 3 ? 'bg-danger' : 'bg-brand-600'}`} style={{ width: `${taken}%` }} />
                    </span>
                    <span className={`text-sm font-semibold ${k.seatsLeft <= 3 ? 'text-danger' : 'text-ink-soft'}`}>Còn {k.seatsLeft}/{k.capacity} chỗ</span>
                  </div>
                  <div className="mt-auto flex items-center justify-between border-t border-line/70 pt-3">
                    <span className="text-lg font-bold text-brand-700">{formatPrice(c.effectivePrice)}</span>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft group-hover:text-brand-700">Chọn lớp <ChevronRight className="size-4" aria-hidden="true" /></span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* ---------- Hình minh họa cho 3 lợi ích (trang trí, aria-hidden; nội dung đã có trong chữ bên dưới) ---------- */

/** Học thử: trình phát video với bài 1 mở miễn phí, các bài sau khóa lại. */
function TrialVisual({ course }: { course?: CourseSummary }) {
  return (
    <div className="relative flex h-full items-center justify-center p-5" aria-hidden="true">
      <div className="w-full max-w-[280px] transition-transform duration-500 ease-(--ease-out-strong) group-hover:-translate-y-1">
        <div className="overflow-hidden rounded-xl bg-white shadow-(--shadow-lift)">
          <div className="relative aspect-video bg-ink">
            {course?.thumbnailUrl && (
              <ResponsiveImg url={course.thumbnailUrl} sizes="280px" maxWidth={640} width={560} height={315} className="size-full object-cover opacity-70" />
            )}
            <span className="absolute top-2 left-2 rounded-full bg-mint-300 px-2 py-0.5 text-[11px] font-bold text-ink">Học thử miễn phí</span>
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="relative flex size-12 items-center justify-center rounded-full bg-white text-brand-600 shadow-(--shadow-lift)">
                <span className="absolute inset-0 animate-ping rounded-full bg-white/60 [animation-duration:2.4s] motion-reduce:hidden" />
                <Play className="relative ml-0.5 size-5 fill-current" />
              </span>
            </span>
            <span className="absolute inset-x-0 bottom-0 h-1 bg-white/30"><span className="block h-full w-2/5 bg-brand-500" /></span>
          </div>
          <ul className="divide-y divide-line/70 text-[12px]">
            <li className="flex items-center gap-2 px-3 py-2">
              <PlayCircle className="size-4 shrink-0 text-mint-700" />
              <span className="truncate font-semibold">Bài 1 · Giới thiệu khóa học</span>
              <span className="ml-auto shrink-0 rounded bg-mint-50 px-1.5 font-semibold text-mint-700">Mở</span>
            </li>
            <li className="flex items-center gap-2 px-3 py-2 text-ink-muted">
              <Lock className="size-4 shrink-0" />
              <span className="truncate">Bài 2 · Nội dung chính</span>
            </li>
          </ul>
        </div>
      </div>
      <span className="float-slow absolute top-3 right-3 hidden rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-brand-700 shadow-(--shadow-lift) sm:block">
        Xem trước, mua sau
      </span>
    </div>
  )
}

/** Vòng tròn tiến độ (SVG). */
function ProgressRing({ percent, size = 44 }: { percent: number; size?: number }) {
  const r = (size - 6) / 2
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="5" className="stroke-mint-100" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="5" strokeLinecap="round" className="stroke-mint-500"
        strokeDasharray={c} strokeDashoffset={c * (1 - percent / 100)} />
    </svg>
  )
}

/** Học mọi lúc: máy tính và điện thoại cùng hiển thị một tiến độ đã đồng bộ. */
function ProgressVisual({ course }: { course?: CourseSummary }) {
  const title = course?.title ?? 'Khóa học của bạn'
  return (
    <div className="relative flex h-full items-center justify-center p-5" aria-hidden="true">
      {/* Máy tính */}
      <div className="w-full max-w-[250px] -translate-x-5 transition-transform duration-500 ease-(--ease-out-strong) group-hover:-translate-x-6">
        <div className="rounded-t-xl border-[5px] border-b-0 border-ink bg-white p-3">
          <p className="truncate text-[11px] font-bold">{title}</p>
          <div className="mt-2 h-1.5 rounded-full bg-mint-100"><div className="h-full w-3/5 rounded-full bg-mint-500" /></div>
          <ul className="mt-2.5 flex flex-col gap-1.5 text-[10px]">
            {['Bài 1', 'Bài 2', 'Bài 3'].map((l) => (
              <li key={l} className="flex items-center gap-1.5 text-ink-soft"><CheckCircle2 className="size-3.5 text-mint-700" />{l} · đã xong</li>
            ))}
            <li className="flex items-center gap-1.5 font-semibold text-brand-700"><PlayCircle className="size-3.5" />Bài 4 · đang học</li>
          </ul>
        </div>
        <div className="mx-auto h-2.5 w-[115%] -translate-x-[6.5%] rounded-b-lg bg-ink/85" />
      </div>
      {/* Điện thoại */}
      <div className="absolute right-[12%] bottom-4 w-[92px] rounded-[18px] border-[4px] border-ink bg-white p-2 shadow-(--shadow-lift) transition-transform duration-500 ease-(--ease-out-strong) group-hover:-translate-y-1">
        <span className="mx-auto mb-1.5 block h-1 w-6 rounded-full bg-ink/20" />
        <div className="flex flex-col items-center gap-1">
          <span className="relative flex items-center justify-center">
            <ProgressRing percent={60} />
            <span className="absolute text-[10px] font-bold">60%</span>
          </span>
          <span className="w-full rounded-md bg-brand-600 py-1 text-center text-[9px] font-semibold text-white">Học tiếp bài 4</span>
        </div>
      </div>
      {/* Đồng bộ */}
      <span className="float-slow absolute top-4 right-4 flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-mint-700 shadow-(--shadow-soft)">
        <RefreshCw className="size-3.5" /> Đã đồng bộ
      </span>
    </div>
  )
}

/** Mã QR minh họa (ô vuông cố định, không mã hóa dữ liệu thật). */
function QrMock() {
  const rows = ['1110101', '1010011', '1110110', '0001010', '1101101', '0110001', '1011011']
  return (
    <span className="grid size-14 grid-cols-7 gap-px rounded bg-white p-1">
      {rows.join('').split('').map((b, i) => <span key={i} className={b === '1' ? 'bg-ink' : 'bg-transparent'} />)}
    </span>
  )
}

/** Chứng chỉ: tấm chứng chỉ có mã QR, khung quét và dấu "hợp lệ". */
function CertVisual({ course }: { course?: CourseSummary }) {
  return (
    <div className="relative flex h-full items-center justify-center p-5" aria-hidden="true">
      <div className="w-full max-w-[260px] rotate-[-3deg] rounded-xl bg-white p-2 shadow-(--shadow-lift) transition-transform duration-500 ease-(--ease-out-strong) group-hover:rotate-0">
        <div className="rounded-lg border-2 border-accent-200 p-3">
          <div className="flex items-center justify-between text-[9px] font-bold tracking-wide text-ink-muted uppercase">
            <span>EduViet</span><span>Chứng nhận</span>
          </div>
          <p className="mt-2 text-[10px] text-ink-muted">Trao cho</p>
          <span className="mt-1 block h-2.5 w-3/4 rounded bg-brand-200" />
          <p className="mt-2 line-clamp-1 text-[10px] font-semibold">{course?.title ?? 'Tên khóa học'}</p>
          <div className="mt-2.5 flex items-end justify-between gap-2">
            <span>
              <span className="block text-[8px] text-ink-muted">Mã xác minh</span>
              <span className="text-[10px] font-bold tracking-wide tabular-nums">EDV-2026-•••</span>
            </span>
            {/* Khung quét quanh mã QR */}
            <span className="relative p-1">
              <QrMock />
              {['top-0 left-0 border-t-2 border-l-2', 'top-0 right-0 border-t-2 border-r-2', 'bottom-0 left-0 border-b-2 border-l-2', 'right-0 bottom-0 border-r-2 border-b-2'].map((c) => (
                <span key={c} className={`absolute size-3 border-brand-600 ${c}`} />
              ))}
            </span>
          </div>
        </div>
      </div>
      <span className="float-slow absolute right-4 bottom-4 flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-success shadow-(--shadow-lift)">
        <ShieldCheck className="size-4" /> Hợp lệ · do EduViet cấp
      </span>
    </div>
  )
}

function Benefits({ data }: { data: HomeData }) {
  const ref = useReveal<HTMLElement>()
  const pool = uniqueCourses(data).filter((c) => c.thumbnailUrl)
  const items: { visual: ReactNode; tone: string; title: string; text: string; points: string[]; to: string; cta: string }[] = [
    {
      visual: <TrialVisual course={pool[0]} />, tone: 'bg-brand-50',
      title: 'Học thử trước khi mua',
      text: 'Mỗi khóa có bài học thử miễn phí để bạn xem cách giảng trước khi quyết định.',
      points: ['Xem video giới thiệu và bài học thử', 'Không cần đăng nhập hay thanh toán'],
      to: '/khoa-hoc', cta: 'Xem khóa học',
    },
    {
      visual: <ProgressVisual course={pool[1] ?? pool[0]} />, tone: 'bg-mint-50',
      title: 'Học mọi lúc, lưu tiến độ',
      text: 'Video, tài liệu và bài kiểm tra trên điện thoại hay máy tính; hệ thống nhớ bạn đang học tới đâu.',
      points: ['Tiếp tục đúng bài, đúng giây đã dừng', 'Bài kiểm tra cuối chương để chắc kiến thức'],
      to: '/hoc-vien', cta: 'Vào khu học tập',
    },
    {
      visual: <CertVisual course={pool[2] ?? pool[0]} />, tone: 'bg-accent-50',
      title: 'Chứng chỉ có mã xác minh',
      text: 'Hoàn thành khóa là có chứng chỉ PDF kèm mã QR, ai cũng kiểm tra được trên EduViet.',
      points: ['Mã riêng dạng EDV-YYYY-XXXXXXXX', 'Nhà tuyển dụng quét QR để kiểm tra'],
      to: '/xac-minh', cta: 'Xác minh chứng chỉ',
    },
  ]
  return (
    <section ref={ref} className="container-page py-20 md:py-24" aria-labelledby="benefit-title">
      <SectionHeading
        id="benefit-title"
        eyebrow="Vì sao chọn EduViet"
        title="Học trực tuyến nghiêm túc, có kết quả rõ ràng"
        action={<Link to="/khoa-hoc" className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:gap-2 transition-[gap]">Tìm hiểu thêm <ChevronRight className="size-4" aria-hidden="true" /></Link>}
      />
      <div className="grid gap-6 md:grid-cols-3">
        {items.map(({ visual, tone, title, text, points, to, cta }) => (
          <article key={title} className="group card card-hover flex flex-col gap-5 p-4" data-reveal>
            <div className={`relative h-[230px] overflow-hidden rounded-xl ${tone}`}>
              <span className="absolute -top-8 -left-8 size-28 rounded-full bg-white/50" aria-hidden="true" />
              <span className="absolute -right-6 -bottom-10 size-32 rounded-full bg-white/40" aria-hidden="true" />
              {visual}
            </div>
            <div className="flex flex-1 flex-col gap-3 px-2">
              <h3 className="text-heading font-semibold">{title}</h3>
              <p className="text-ink-soft">{text}</p>
              <ul className="flex flex-col gap-1.5 text-sm text-ink-soft">
                {points.map((p) => (
                  <li key={p} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-mint-700" aria-hidden="true" />{p}</li>
                ))}
              </ul>
            </div>
            <Link to={to} className="btn-soft mx-2 mb-2 self-start">{cta} <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </article>
        ))}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Tab lĩnh vực: mỗi tab là một thẻ chia đôi chữ / ảnh                   */
/* ------------------------------------------------------------------ */
function CategoryTabs({ data }: { data: HomeData }) {
  const ref = useReveal<HTMLElement>()
  const groups = new Map<string, { name: string; slug: string; items: CourseSummary[] }>()
  for (const c of uniqueCourses(data)) {
    const g = groups.get(c.category.slug) ?? { name: c.category.name, slug: c.category.slug, items: [] }
    g.items.push(c)
    groups.set(c.category.slug, g)
  }
  const tabs = [...groups.values()].sort((a, b) => b.items.length - a.items.length).slice(0, 6)
  const [active, setActive] = useState(0)
  if (tabs.length === 0) return null
  const cur = tabs[Math.min(active, tabs.length - 1)]
  const top = [...cur.items].sort((a, b) => b.enrollmentCount - a.enrollmentCount)
  const hero = top[0]
  const total = data.categories.find((c) => c.slug === cur.slug)?.courseCount ?? cur.items.length
  const CurIcon = iconFor(cur.slug)

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const next = (active + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length
    setActive(next)
    document.getElementById(`cat-tab-${next}`)?.focus()
  }

  return (
    <section ref={ref} className="container-page pb-20 md:pb-24" aria-labelledby="cat-title">
      <SectionHeading id="cat-title" align="center" title="Khóa học cho mọi lĩnh vực" lead="Chọn lĩnh vực bạn quan tâm để xem các khóa học được học nhiều nhất." />
      <div role="tablist" aria-label="Lĩnh vực" onKeyDown={onKey} className="no-scrollbar mb-8 flex gap-2 overflow-x-auto border-b border-line md:justify-center">
        {tabs.map((t, i) => {
          const Icon = iconFor(t.slug)
          const selected = i === active
          return (
            <button
              key={t.slug}
              id={`cat-tab-${i}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="cat-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(i)}
              className={`relative flex min-h-12 shrink-0 items-center gap-2 px-4 font-medium whitespace-nowrap transition-colors after:absolute after:inset-x-3 after:-bottom-px after:h-[3px] after:rounded-full ${selected ? 'text-brand-700 after:bg-brand-600' : 'text-ink-soft hover:text-ink after:bg-transparent'}`}
            >
              <Icon className="size-[18px]" aria-hidden="true" /> {t.name}
            </button>
          )
        })}
      </div>
      <div id="cat-panel" role="tabpanel" aria-labelledby={`cat-tab-${active}`} className="card relative isolate grid gap-8 overflow-hidden p-6 sm:p-10 lg:grid-cols-2 lg:items-center">
        <DecorBlobs variant="right" />
        <div className="flex flex-col gap-5">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><CurIcon className="size-7" aria-hidden="true" /></span>
          <h3 className="text-2xl font-semibold sm:text-3xl">{cur.name}</h3>
          <p className="text-lg text-ink-soft">{formatNumber(total)} khóa học đang mở trong lĩnh vực {cur.name.toLowerCase()}.</p>
          <ul className="flex flex-col divide-y divide-line/70">
            {top.slice(0, 3).map((c) => (
              <li key={c.id}>
                <Link to={`/khoa-hoc/${c.slug}`} className="group flex items-center justify-between gap-4 py-3">
                  <span className="font-medium group-hover:text-brand-700">{c.title}</span>
                  <span className="shrink-0 font-semibold text-brand-700">{formatPrice(c.effectivePrice)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link to={`/khoa-hoc?category=${cur.slug}`} className="btn-primary self-start">Xem khóa học {cur.name} <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>
        {hero && (
          <Link to={`/khoa-hoc/${hero.slug}`} className="group relative block">
            <div className="overflow-hidden rounded-2xl bg-surface-3">
              {hero.thumbnailUrl && (
                <ResponsiveImg url={hero.thumbnailUrl} sizes="(min-width: 1024px) 560px, 92vw" ratio={16 / 10} width={800} height={500}
                  className="aspect-[16/10] w-full object-cover transition-transform duration-700 ease-(--ease-out-strong) group-hover:scale-[1.03]" />
              )}
            </div>
            <div className="card absolute right-4 -bottom-5 left-4 flex items-center justify-between gap-4 px-5 py-3.5 shadow-(--shadow-lift) sm:left-auto sm:w-[320px]">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{hero.title}</span>
                <span className="text-sm text-ink-soft">{formatNumber(hero.enrollmentCount)} học viên</span>
              </span>
              <span className="shrink-0 font-bold text-brand-700">{formatPrice(hero.effectivePrice)}</span>
            </div>
          </Link>
        )}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
function CourseBlock({ id, eyebrow, title, lead, courses, link }: { id: string; eyebrow: string; title: string; lead: string; courses: CourseSummary[]; link: string }) {
  const ref = useReveal<HTMLElement>()
  if (courses.length === 0) return null
  const shown = courses.length >= 4 ? courses.slice(0, Math.min(8, Math.floor(courses.length / 4) * 4)) : courses
  return (
    <section ref={ref} className="container-page pb-20 md:pb-24" aria-labelledby={id}>
      <SectionHeading id={id} eyebrow={eyebrow} title={title} lead={lead}
        action={<Link to={link} className="btn-outline">Xem tất cả <ArrowRight className="size-4" aria-hidden="true" /></Link>} />
      <CourseGrid courses={shown} eagerCount={0} />
    </section>
  )
}

/** Hành trình học: 4 bước nối nhau bằng đường gạch. */
function Journey() {
  const ref = useReveal<HTMLElement>()
  const steps: { icon: LucideIcon; title: string; text: string }[] = [
    { icon: Search, title: 'Chọn khóa học', text: 'Tìm theo lĩnh vực, trình độ, giá; xem bài học thử miễn phí.' },
    { icon: CreditCard, title: 'Thanh toán an toàn', text: 'Thanh toán qua VNPay hoặc MoMo, vào học ngay sau khi thanh toán.' },
    { icon: PlayCircle, title: 'Học và làm bài kiểm tra', text: 'Học theo tiến độ riêng, làm quiz cuối chương để chắc kiến thức.' },
    { icon: Award, title: 'Nhận chứng chỉ', text: 'Chứng chỉ PDF có mã và QR, xác minh công khai trên EduViet.' },
  ]
  return (
    <section ref={ref} className="relative isolate overflow-hidden bg-surface-2 py-20 md:py-24" aria-labelledby="journey-title">
      <DecorBlobs variant="center" />
      <div className="container-page">
        <SectionHeading id="journey-title" align="center" eyebrow="Hành trình học tập" title="Từ lúc chọn khóa đến khi có chứng chỉ"
          lead="Mọi bước diễn ra trên EduViet, liền mạch trên cả điện thoại và máy tính." />
        <ol className="relative grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <span className="absolute top-10 right-[12%] left-[12%] hidden border-t-2 border-dashed border-brand-200 lg:block" aria-hidden="true" />
          {steps.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="card card-hover relative flex flex-col items-center gap-3 p-6 text-center" data-reveal>
              <span className="relative flex size-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-(--shadow-brand)">
                <Icon className="size-6" aria-hidden="true" />
                <span className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-mint-300 text-xs font-bold text-ink">{i + 1}</span>
              </span>
              <h3 className="text-heading font-semibold">{title}</h3>
              <p className="text-ink-soft">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Testimonials({ data }: { data: HomeData }) {
  const ref = useReveal<HTMLElement>()
  const items = data.testimonials.slice(0, 3)
  if (items.length === 0) return null
  return (
    <section ref={ref} className="container-page py-20 md:py-24" aria-labelledby="quote-title">
      <SectionHeading id="quote-title" align="center" eyebrow="Đánh giá" title="Học viên nói gì về EduViet" lead="Đánh giá thật từ học viên đã mua và học khóa học." />
      <ul className="grid gap-6 md:grid-cols-3">
        {items.map((t) => (
          <li key={t.id} data-reveal className="min-w-0">
            <figure className="card card-hover flex h-full flex-col gap-4 p-7">
              <Quote className="size-8 text-mint-500" aria-hidden="true" />
              <RatingStars value={t.rating} size={16} showValue={false} />
              <blockquote className="text-lg leading-relaxed">“{t.comment}”</blockquote>
              <figcaption className="mt-auto flex items-center gap-3 border-t border-line/70 pt-4">
                <Avatar name={t.userFullName} src={t.userAvatarUrl} size={44} />
                <span className="min-w-0">
                  <span className="block font-semibold">{t.userFullName}</span>
                  <Link to={`/khoa-hoc/${t.courseSlug}`} className="block truncate text-sm text-ink-soft hover:text-brand-700">{t.courseTitle}</Link>
                </span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Instructors({ data }: { data: HomeData }) {
  const ref = useReveal<HTMLElement>()
  if (data.featuredInstructors.length === 0) return null
  return (
    <section ref={ref} className="container-page pb-20 md:pb-24" aria-labelledby="ins-title">
      <SectionHeading id="ins-title" eyebrow="Giảng viên" title="Đội ngũ đứng lớp" lead="Giảng viên đang làm nghề, dạy từ chính dự án họ đã làm." />
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {data.featuredInstructors.slice(0, 6).map((ins, i) => {
          const tone = ['bg-brand-50', 'bg-accent-50', 'bg-mint-50'][i % 3]
          return (
            <li key={ins.id} data-reveal className="min-w-0">
              <Link to={`/giang-vien/${ins.id}`} className="group card card-hover flex h-full flex-col overflow-hidden text-center">
                {/* Dải màu phía trên, ảnh đại diện lớn đè lên mép */}
                <span className={`relative block h-24 overflow-hidden ${tone}`} aria-hidden="true">
                  <span className="absolute -top-10 -left-6 size-28 rounded-full bg-white/50" />
                  <span className="absolute -right-8 -bottom-12 size-32 rounded-full bg-white/40" />
                </span>
                <span className="relative mx-auto -mt-16 block">
                  <span className="block rounded-full bg-white p-1.5 shadow-(--shadow-lift) transition-transform duration-500 ease-(--ease-out-strong) group-hover:scale-[1.04]">
                    <Avatar name={ins.fullName} src={ins.avatarUrl} size={128} />
                  </span>
                  {ins.isVerified && (
                    <span className="absolute right-1.5 bottom-2 flex size-8 items-center justify-center rounded-full bg-white shadow-(--shadow-soft)" title="Giảng viên đã xác minh">
                      <BadgeCheck className="size-6 fill-brand-600 text-white" aria-hidden="true" />
                      <span className="sr-only">Giảng viên đã xác minh</span>
                    </span>
                  )}
                </span>
                <span className="flex flex-1 flex-col items-center gap-1.5 px-6 pt-4 pb-6">
                  <span className="font-display text-lg font-semibold group-hover:text-brand-700">{ins.fullName}</span>
                  {ins.headline && <span className="line-clamp-2 min-h-[3em] text-sm text-ink-soft">{ins.headline}</span>}
                  <span className="mt-3 grid w-full grid-cols-3 divide-x divide-line rounded-xl bg-surface-2 py-3">
                    <span className="flex flex-col"><b className="font-display text-lg tabular-nums">{ins.totalCourses}</b><span className="text-xs text-ink-soft">khóa học</span></span>
                    <span className="flex flex-col"><b className="font-display text-lg tabular-nums">{formatNumber(ins.totalStudents)}</b><span className="text-xs text-ink-soft">học viên</span></span>
                    <span className="flex flex-col">
                      <b className="font-display text-lg tabular-nums">{ins.totalReviews > 0 ? ins.averageRating.toFixed(1) : '—'}</b>
                      <span className="text-xs text-ink-soft">{ins.totalReviews > 0 ? 'đánh giá' : 'chưa có đ.giá'}</span>
                    </span>
                  </span>
                  <span className="btn-soft mt-4 w-full">Xem hồ sơ giảng viên <ArrowRight className="size-4" aria-hidden="true" /></span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Xác minh chứng chỉ: hình chứng chỉ mẫu bên trái, ô nhập mã bên phải. */
function VerifySplit({ data }: { data: HomeData }) {
  const ref = useReveal<HTMLElement>()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = code.trim().toUpperCase()
    navigate(v ? `/xac-minh/${encodeURIComponent(v)}` : '/xac-minh')
  }
  const sampleCourse = data.bestSelling[0]?.title ?? data.featured[0]?.title
  return (
    <section ref={ref} className="container-page" aria-labelledby="verify-title">
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="relative isolate px-4 py-6 sm:px-10" data-reveal>
          <DecorBlobs variant="left" />
          <div className="card mx-auto max-w-md rotate-[-2deg] p-3 shadow-(--shadow-lift)">
            <div className="flex flex-col gap-4 rounded-xl border-2 border-brand-100 p-6 sm:p-8">
              <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-ink-muted uppercase">
                <span>EduViet</span><span>Mẫu chứng chỉ</span>
              </div>
              <p className="text-sm text-ink-soft">Chứng nhận</p>
              <p className="font-display text-2xl font-semibold text-brand-700">Tên học viên</p>
              {sampleCourse && <p className="text-ink-soft">đã hoàn thành khóa học <span className="font-semibold text-ink">{sampleCourse}</span></p>}
              <div className="flex items-end justify-between border-t border-line/70 pt-4">
                <span>
                  <span className="block text-xs text-ink-muted">Mã xác minh</span>
                  <span className="font-semibold tracking-wide tabular-nums">EDV-YYYY-XXXXXXXX</span>
                </span>
                <QrCode className="size-12" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col items-start gap-5" data-reveal>
          <span className="chip bg-mint-50 text-mint-700"><ShieldCheck className="size-3.5" aria-hidden="true" /> Chứng chỉ</span>
          <h2 id="verify-title" className="text-title font-semibold">Chứng chỉ ai cũng kiểm tra được</h2>
          <p className="text-lg text-ink-soft">
            Mỗi chứng chỉ EduViet có một mã riêng dạng EDV-YYYY-XXXXXXXX và mã QR. Nhập mã bên dưới để xem chứng chỉ còn hiệu lực,
            cấp cho ai và cho khóa học nào.
            {data.stats.totalCertificates >= site.statThresholds.certificates && <> Đã có <b className="text-ink">{formatNumber(data.stats.totalCertificates)}</b> chứng chỉ được cấp.</>}
          </p>
          <form onSubmit={submit} className="flex w-full max-w-lg flex-col gap-2 sm:flex-row">
            <label htmlFor="home-verify" className="sr-only">Mã chứng chỉ</label>
            <input id="home-verify" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Nhập mã, ví dụ EDV-2026-…" className="input min-w-0 flex-1" />
            <button type="submit" className="btn-primary min-h-12 px-6">Kiểm tra</button>
          </form>
        </div>
      </div>
    </section>
  )
}

function HomeSkeleton() {
  return (
    <div className="container-page py-20" aria-hidden="true">
      <Skeleton className="mb-10 h-10 w-72" />
      <CourseGrid courses={[]} loading skeletons={4} />
    </div>
  )
}

export default function HomePage() {
  useSeo({
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: site.name,
      url: window.location.origin,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${window.location.origin}/khoa-hoc?keyword={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  })
  // Tự thử lại 2 lần khi API chưa sẵn sàng (vừa khởi động, mạng chập chờn) trước khi báo lỗi
  const { data, loading, error, reload } = useAsync(() => catalogService.home(), [], { retries: 2 })
  const ads = useAds()

  return (
    <>
      {ads && <SideRails ads={ads.sideRail} />}
      <Hero data={data} />
      {loading && <HomeSkeleton />}
      {error && <div className="container-page py-24"><ErrorState message={error} onRetry={reload} /></div>}
      {data && (
        <>
          <FeaturedCourses data={data} />
          {ads && <HomeHeroAds ads={ads.homeHero} />}
          <UpcomingClasses data={data} />
          <Benefits data={data} />
          <CategoryTabs data={data} />
          <Journey />
          <Testimonials data={data} />
          {ads && <WideAd ad={ads.homeMiddle[0]} aspect="aspect-[16/5] sm:aspect-[32/5]" dismissible className="container-page pb-20 md:pb-24" />}
          <Instructors data={data} />
          <CourseBlock id="newest-title" eyebrow="Mới cập nhật" title="Mới xuất bản" lead="Những khóa học vừa qua kiểm duyệt."
            courses={data.newest} link="/khoa-hoc?sort=newest" />
          <VerifySplit data={data} />
        </>
      )}
    </>
  )
}
