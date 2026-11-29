import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { deliveryModeShort } from '../services/classApi'
import type { DeliveryMode } from '../types/api'
import { SlidersHorizontal, X } from 'lucide-react'
import { WideAd, useAds } from '../components/ads/AdSlots'
import { CourseGrid } from '../components/course/CourseCard'
import { EmptyState, ErrorState, PageHeader, Pagination } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { useSeo } from '../hooks/useSeo'
import { useReveal } from '../hooks/useReveal'
import { catalogService, type CourseSearchParams } from '../services/api'
import { courseLevelLabel, type CourseLevel } from '../types/common'
import { formatNumber } from '../utils/format'

const sorts: { value: NonNullable<CourseSearchParams['sort']>; label: string }[] = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'popular', label: 'Phổ biến' },
  { value: 'rating', label: 'Đánh giá cao' },
  { value: 'price_asc', label: 'Giá thấp → cao' },
  { value: 'price_desc', label: 'Giá cao → thấp' },
]

const priceRanges = [
  { key: '', label: 'Mọi mức giá' },
  { key: 'free', label: 'Miễn phí' },
  { key: '0-500000', label: 'Dưới 500.000đ' },
  { key: '500000-1000000', label: '500.000đ – 1.000.000đ' },
  { key: '1000000-', label: 'Trên 1.000.000đ' },
]

export default function CoursesPage() {
  const [params, setParams] = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const ref = useReveal<HTMLDivElement>()

  const keyword = params.get('keyword') ?? ''
  const category = params.get('category') ?? ''
  const organization = params.get('don-vi') ?? ''
  // mode=lop: mọi khóa học theo lớp (lớp trực tuyến, kết hợp, học tại địa điểm)
  const mode = (params.get('mode') ?? '') as DeliveryMode | 'lop' | ''
  const level = (params.get('level') ?? '') as CourseLevel | ''
  const sort = (params.get('sort') ?? 'newest') as NonNullable<CourseSearchParams['sort']>
  const minRating = params.get('minRating') ?? ''
  const page = Number(params.get('page') ?? '1') || 1
  const price = params.get('free') === 'true' ? 'free' : params.get('price') ?? ''

  useSeo({
    title: keyword ? `Tìm "${keyword}"` : 'Tất cả khóa học',
    description: 'Khóa học trực tuyến về lập trình, thiết kế, dữ liệu, kinh doanh, marketing, ngoại ngữ và tin học văn phòng, có chứng chỉ xác minh.',
    // Trang kết quả tìm kiếm không cần lập chỉ mục
    noindex: !!keyword,
  })

  const categories = useAsync(() => catalogService.categories(), [])
  const ads = useAds()

  const query: CourseSearchParams = {
    keyword: keyword || undefined,
    category: category || undefined,
    organization: organization || undefined,
    mode: mode && mode !== 'lop' ? mode : undefined,
    byClass: mode === 'lop' ? true : undefined,
    level: level || undefined,
    sort,
    minRating: minRating ? Number(minRating) : undefined,
    page,
    pageSize: 12,
    free: price === 'free' ? true : undefined,
  }
  if (price && price !== 'free') {
    const [min, max] = price.split('-')
    if (min) query.minPrice = Number(min)
    if (max) query.maxPrice = Number(max)
  }

  const result = useAsync(() => catalogService.search(query), [params.toString()], { retries: 2 })
  const items = result.data?.items ?? []
  const inlineAd = page === 1 && !result.loading ? ads?.catalogInline[0] : undefined

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  const setPrice = (key: string) =>
    update(key === 'free' ? { free: 'true', price: null } : { free: null, price: key || null })

  const activeCategory = categories.data?.flatMap((c) => [c, ...c.children]).find((c) => c.slug === category)
  const hasFilters = !!(category || level || minRating || price || keyword || organization || mode)

  const filters = (
    <div className="flex flex-col gap-8">
      <fieldset>
        <legend className="mb-3 font-bold">Lĩnh vực</legend>
        <div className="flex flex-col gap-1">
          <FilterOption checked={!category} onChange={() => update({ category: null })} name="category">Tất cả</FilterOption>
          {categories.data?.map((c) => (
            <FilterOption key={c.id} checked={category === c.slug} onChange={() => update({ category: c.slug })} name="category">
              {c.name} <span className="text-ink-muted">({c.courseCount})</span>
            </FilterOption>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 font-bold">Hình thức học</legend>
        <div className="flex flex-col gap-1">
          <FilterOption checked={!mode} onChange={() => update({ mode: null })} name="mode">Mọi hình thức</FilterOption>
          <FilterOption checked={mode === 'lop'} onChange={() => update({ mode: 'lop' })} name="mode">Mọi khóa học theo lớp</FilterOption>
          {(Object.keys(deliveryModeShort) as DeliveryMode[]).map((m) => (
            <FilterOption key={m} checked={mode === m} onChange={() => update({ mode: m })} name="mode">{deliveryModeShort[m]}</FilterOption>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 font-bold">Cấp độ</legend>
        <div className="flex flex-col gap-1">
          <FilterOption checked={!level} onChange={() => update({ level: null })} name="level">Mọi cấp độ</FilterOption>
          {(Object.keys(courseLevelLabel) as CourseLevel[]).map((l) => (
            <FilterOption key={l} checked={level === l} onChange={() => update({ level: l })} name="level">{courseLevelLabel[l]}</FilterOption>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 font-bold">Giá</legend>
        <div className="flex flex-col gap-1">
          {priceRanges.map((p) => (
            <FilterOption key={p.key} checked={price === p.key} onChange={() => setPrice(p.key)} name="price">{p.label}</FilterOption>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 font-bold">Đánh giá</legend>
        <div className="flex flex-col gap-1">
          <FilterOption checked={!minRating} onChange={() => update({ minRating: null })} name="rating">Tất cả</FilterOption>
          {['4.5', '4', '3.5'].map((r) => (
            <FilterOption key={r} checked={minRating === r} onChange={() => update({ minRating: r })} name="rating">Từ {r} sao</FilterOption>
          ))}
        </div>
      </fieldset>
    </div>
  )

  return (
    <div ref={ref}>
      <PageHeader
        eyebrow="Thư viện khóa học"
        title={keyword ? `Kết quả cho “${keyword}”` : activeCategory ? activeCategory.name : 'Tất cả khóa học'}
        crumbs={activeCategory ? [{ label: 'Khóa học', to: '/khoa-hoc' }, { label: activeCategory.name }] : [{ label: 'Khóa học' }]}
        description={<p aria-live="polite">{result.data ? `${formatNumber(result.data.totalCount)} khóa học` : 'Đang tìm…'}</p>}
      />
      <div className="container-page py-10 md:py-12">
      <div className="card flex flex-wrap items-center justify-between gap-4 px-4 py-3">
        <p className="text-sm text-ink-soft">Lọc theo lĩnh vực, trình độ, giá và đánh giá để tìm khóa phù hợp.</p>
        <div className="flex items-center gap-3">
          <button type="button" className="btn-soft lg:hidden" onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal className="size-4" aria-hidden="true" /> Bộ lọc
          </button>
          <label className="flex items-center gap-2">
            <span className="text-sm font-semibold">Sắp xếp</span>
            <select value={sort} onChange={(e) => update({ sort: e.target.value })} className="input min-h-11 w-auto pr-10">
              {sorts.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      {organization && (
        <p className="mt-4 flex flex-wrap items-center gap-2 text-sm" role="status">
          Đang xem khóa học của đơn vị
          <Link to={`/don-vi/${organization}`} className="font-semibold text-brand-700 hover:underline">{result.data?.items[0]?.organization?.name ?? organization}</Link>
          <button type="button" className="btn-ghost min-h-8 px-2 text-sm" onClick={() => update({ 'don-vi': null })}><X className="size-4" aria-hidden="true" />Bỏ lọc đơn vị</button>
        </p>
      )}
      {hasFilters && (
        <button type="button" onClick={() => setParams(new URLSearchParams())} className="btn-ghost mt-4 px-3 text-brand-700">
          <X className="size-4" aria-hidden="true" /> Xóa bộ lọc
        </button>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="card hidden self-start p-5 lg:block" aria-label="Bộ lọc">{filters}</aside>

        {filtersOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Bộ lọc">
            <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Đóng bộ lọc" onClick={() => setFiltersOpen(false)} />
            <div className="rise-in absolute inset-x-0 bottom-0 max-h-[85svh] overflow-y-auto rounded-t-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-bold">Bộ lọc</h2>
                <button type="button" className="btn-ghost px-3" onClick={() => setFiltersOpen(false)}>Xong</button>
              </div>
              {filters}
            </div>
          </div>
        )}

        <section aria-label="Danh sách khóa học">
          {result.error ? (
            <ErrorState message={result.error} onRetry={result.reload} />
          ) : !result.loading && result.data?.items.length === 0 ? (
            <EmptyState
              title="Không tìm thấy khóa học phù hợp"
              action={<button type="button" className="btn-primary" onClick={() => setParams(new URLSearchParams())}>Xem tất cả khóa học</button>}
            >
              Thử từ khóa ngắn hơn hoặc bỏ bớt bộ lọc.
            </EmptyState>
          ) : (
            <>
              {/* Trang 1 có từ 7 khóa trở lên: chèn một dải quảng cáo sau 6 khóa đầu (không chen giữa các thẻ khóa học) */}
              {inlineAd && items.length > 6 ? (
                <>
                  <CourseGrid courses={items.slice(0, 6)} columns={3} />
                  <WideAd ad={inlineAd} aspect="aspect-[4/1] sm:aspect-[8/1]" className="my-8" />
                  <CourseGrid courses={items.slice(6)} columns={3} eagerCount={0} />
                </>
              ) : (
                <CourseGrid courses={items} loading={result.loading} skeletons={6} columns={3} />
              )}
              <div className="mt-12">
                <Pagination page={page} totalPages={result.data?.totalPages ?? 1} onChange={(p) => { update({ page: String(p) }); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
              </div>
            </>
          )}
        </section>
      </div>
      </div>
    </div>
  )
}

function FilterOption({ checked, onChange, name, children }: { checked: boolean; onChange: () => void; name: string; children: React.ReactNode }) {
  return (
    <label className={`flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-3 transition-colors ${checked ? 'bg-brand-50 font-semibold text-brand-800' : 'hover:bg-surface-2'}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} className="size-4 accent-brand-600" />
      <span>{children}</span>
    </label>
  )
}
