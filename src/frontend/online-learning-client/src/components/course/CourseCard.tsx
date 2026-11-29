import { Link } from 'react-router-dom'
import { BookOpen, Clock, Users, Building2, Radio } from 'lucide-react'
import { deliveryModeShort } from '../../services/classApi'
import type { CourseSummary } from '../../types/api'
import { courseLevelLabel } from '../../types/common'
import { discountPercent, formatDayMonth, formatDuration, formatNumber, formatPrice } from '../../utils/format'
import { RatingStars, ResponsiveImg, Skeleton } from '../ui'
import { FlashSaleCountdown, WishlistButton } from '../growth'

/** Thẻ khóa học: ảnh trong khung bo góc, lĩnh vực, tên, giảng viên, đánh giá, giá. Cả thẻ là một liên kết. */
export function CourseCard({ course, eager = false }: { course: CourseSummary; eager?: boolean }) {
  const off = discountPercent(course.price, course.discountPrice)
  return (
    <div className="relative flex" data-reveal>
    <Link
      to={`/khoa-hoc/${course.slug}`}
      className="group card card-hover flex w-full flex-col p-3 outline-offset-4"
    >
      <div className="relative aspect-video overflow-hidden rounded-xl bg-surface-3">
        <ResponsiveImg
          url={course.thumbnailUrl}
          sizes="(min-width: 1280px) 290px, (min-width: 1024px) 30vw, (min-width: 640px) 46vw, 92vw"
          width={800}
          height={450}
          eager={eager}
          className="size-full object-cover transition-transform duration-500 ease-(--ease-out-strong) group-hover:scale-[1.04]"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {course.enrollmentCount >= 5 && (
            <span className="rounded-md bg-brand-600 px-2 py-1 text-xs font-bold text-white shadow-sm">Bán chạy</span>
          )}
          {off !== null && (
            <span className="rounded-md bg-danger px-2 py-1 text-xs font-bold text-white shadow-sm">Giảm {off}%</span>
          )}
          {course.deliveryMode && course.deliveryMode !== 'SelfPaced' && (
            <span className="rounded-md bg-white/95 px-2 py-1 text-xs font-bold text-accent-700 shadow-sm">{deliveryModeShort[course.deliveryMode]}</span>
          )}
          {course.discountEndsAt && <FlashSaleCountdown endsAt={course.discountEndsAt} compact />}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 px-2 pt-4 pb-1">
        <span className="chip self-start">{course.category.name}</span>
        <h3 className="line-clamp-2 text-[17px] leading-snug font-semibold group-hover:text-brand-700">{course.title}</h3>
        <p className="text-sm text-ink-soft">{course.instructor.fullName} · {courseLevelLabel[course.level]}</p>
        {course.deliveryMode && course.deliveryMode !== 'SelfPaced' && (
          <p className="-mt-1 flex items-center gap-1.5 text-sm font-medium text-accent-700">
            <Radio className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{course.nextClassStartsAt ? `Khai giảng ${formatDayMonth(course.nextClassStartsAt)}` : 'Chưa có lịch khai giảng'}</span>
          </p>
        )}
        {course.organization && (
          <p className="-mt-1 flex items-center gap-1.5 text-sm font-medium text-brand-700">
            <Building2 className="size-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{course.organization.name}</span>
          </p>
        )}
        {course.reviewCount > 0 ? (
          <RatingStars value={course.averageRating} size={14} count={course.reviewCount} />
        ) : (
          <span className="text-sm text-ink-muted">Chưa có đánh giá</span>
        )}
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
          <span className="inline-flex items-center gap-1"><BookOpen className="size-4" aria-hidden="true" />{course.totalLessons} bài</span>
          <span className="inline-flex items-center gap-1"><Clock className="size-4" aria-hidden="true" />{formatDuration(course.totalDurationSeconds)}</span>
          <span className="inline-flex items-center gap-1"><Users className="size-4" aria-hidden="true" />{formatNumber(course.enrollmentCount)}</span>
        </p>
        <div className="mt-auto flex items-baseline gap-2 border-t border-line/70 pt-3">
          <span className="text-xl font-bold text-brand-700">{formatPrice(course.effectivePrice)}</span>
          {off !== null && <span className="text-sm text-ink-muted line-through">{formatPrice(course.price)}</span>}
        </div>
      </div>
    </Link>
    {/* Nút yêu thích nằm ngoài liên kết (không lồng nút trong thẻ a) */}
    <WishlistButton courseId={course.id} title={course.title} className="absolute top-6 right-6 z-[1]" />
    </div>
  )
}

export function CourseCardSkeleton() {
  return (
    <div className="card flex flex-col gap-3 p-3" aria-hidden="true">
      <Skeleton className="aspect-video w-full rounded-xl" />
      <Skeleton className="h-5 w-4/5" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-6 w-1/3" />
    </div>
  )
}

/** `eagerCount`: số ảnh đầu tiên tải ngay (lưới nằm ở đầu trang); lưới ở giữa/cuối trang nên để 0. */
export function CourseGrid({ courses, loading, skeletons = 8, columns = 4, eagerCount = 4 }: { courses: CourseSummary[]; loading?: boolean; skeletons?: number; columns?: 3 | 4; eagerCount?: number }) {
  return (
    <div className={`grid grid-cols-1 gap-6 sm:grid-cols-2 ${columns === 4 ? 'lg:grid-cols-3 xl:grid-cols-4' : 'lg:grid-cols-2 xl:grid-cols-3'}`}>
      {loading
        ? Array.from({ length: skeletons }, (_, i) => <CourseCardSkeleton key={i} />)
        : courses.map((c, i) => <CourseCard key={c.id} course={c} eager={i < eagerCount} />)}
    </div>
  )
}
