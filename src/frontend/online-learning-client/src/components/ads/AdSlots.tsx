import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { adService, type PublicAd, type PublicAds } from '../../services/adApi'

/*
 * Quy tắc hiển thị quảng cáo (để không làm phiền học viên):
 * - Chỉ ở trang chủ và danh sách khóa học; không có ở trang học, kiểm tra, giỏ hàng, thanh toán, tài khoản.
 * - Mỗi vị trí giới hạn số banner (máy chủ áp dụng); luôn có nhãn "Quảng cáo" và tên nhãn hàng.
 * - Không bật lên, không che nội dung, không âm thanh; tự chuyển banner tắt khi người dùng chọn giảm chuyển động.
 * - Banner giữa trang và cột hai bên đóng được (nhớ trong phiên).
 */

export function useAds(): PublicAds | null {
  const [ads, setAds] = useState<PublicAds | null>(null)
  useEffect(() => {
    let alive = true
    void adService.active().then((a) => alive && setAds(a))
    return () => { alive = false }
  }, [])
  return ads
}

const SEEN_KEY = 'eduviet.ads.seen'
const DISMISS_KEY = 'eduviet.ads.dismissed'
function readSet(key: string): Set<string> {
  try { return new Set(JSON.parse(sessionStorage.getItem(key) ?? '[]') as string[]) } catch { return new Set() }
}
function addToSet(key: string, id: string) {
  try { const s = readSet(key); s.add(id); sessionStorage.setItem(key, JSON.stringify([...s])) } catch { /* bỏ qua khi trình duyệt chặn lưu trữ */ }
}

/** Ghi một lượt hiển thị khi banner hiện ít nhất một nửa trong 1 giây; mỗi banner một lần mỗi phiên. */
function useImpression(id: string | undefined) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !id || readSet(SEEN_KEY).has(id) || typeof IntersectionObserver === 'undefined') return
    let timer: number | undefined
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        timer = window.setTimeout(() => {
          if (readSet(SEEN_KEY).has(id)) return
          addToSet(SEEN_KEY, id)
          adService.impressions([id])
          io.disconnect()
        }, 1000)
      } else window.clearTimeout(timer)
    }, { threshold: 0.5 })
    io.observe(el)
    return () => { io.disconnect(); window.clearTimeout(timer) }
  }, [id])
  return ref
}

function useDismissed(id: string | undefined) {
  const [dismissed, setDismissed] = useState(() => !!id && readSet(DISMISS_KEY).has(id))
  useEffect(() => { setDismissed(!!id && readSet(DISMISS_KEY).has(id)) }, [id])
  return [dismissed, () => { if (id) addToSet(DISMISS_KEY, id); setDismissed(true) }] as const
}

export function AdLabel({ ad, className = '' }: { ad: PublicAd; className?: string }) {
  return (
    <span className={`pointer-events-none rounded bg-ink/55 px-1.5 py-0.5 text-[11px] leading-none font-medium text-white backdrop-blur-sm ${className}`}>
      Quảng cáo · {ad.advertiser}
    </span>
  )
}

/** Liên kết banner: trong trang → chuyển trang bằng router và ghi lượt nhấn; ra ngoài → qua máy chủ ghi lượt nhấn, mở tab mới. */
function AdLink({ ad, className, children }: { ad: PublicAd; className?: string; children: ReactNode }) {
  if (ad.isExternal) {
    return (
      <a href={adService.clickUrl(ad.id)} target="_blank" rel="sponsored noopener noreferrer" className={className} aria-label={`${ad.altText} (quảng cáo của ${ad.advertiser}, mở tab mới)`}>
        {children}
      </a>
    )
  }
  return (
    <Link to={ad.linkUrl} onClick={() => adService.trackClick(ad.id)} className={className} aria-label={`${ad.altText} (quảng cáo của ${ad.advertiser})`}>
      {children}
    </Link>
  )
}

function AdImage({ ad, className }: { ad: PublicAd; className: string }) {
  return <img src={ad.imageUrl} alt="" loading="lazy" decoding="async" className={className} />
}

/** Dải banner lớn ở trang chủ: tối đa 3 banner, tự chuyển 7 giây (dừng khi rê chuột, khi đang thao tác bàn phím hoặc khi giảm chuyển động). */
export function HomeHeroAds({ ads }: { ads: PublicAd[] }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const n = ads.length
  const cur = ads[Math.min(i, n - 1)]
  const ref = useImpression(cur?.id)
  useEffect(() => {
    if (n < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => setI((x) => (x + 1) % n), 7000)
    return () => window.clearInterval(t)
  }, [n, paused])
  if (!cur) return null
  return (
    <section className="container-page pb-16 md:pb-20" aria-label="Ưu đãi từ đối tác" aria-roledescription="băng chuyền">
      <div ref={ref} className="group relative overflow-hidden rounded-(--radius-card) bg-surface-3 shadow-(--shadow-soft)"
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
        <AdLink ad={cur} className="block outline-offset-4">
          <AdImage ad={cur} className="aspect-[3/1] w-full object-cover object-left sm:aspect-[16/3]" />
        </AdLink>
        <AdLabel ad={cur} className="absolute top-2.5 right-2.5" />
        {n > 1 && (
          <>
            <button type="button" onClick={() => setI((i - 1 + n) % n)} aria-label="Banner trước"
              className="absolute top-1/2 left-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100">
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => setI((i + 1) % n)} aria-label="Banner tiếp theo"
              className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100">
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
            <div className="absolute right-3 bottom-2.5 flex gap-1.5">
              {ads.map((a, k) => (
                <button key={a.id} type="button" onClick={() => setI(k)} aria-label={`Banner ${k + 1} / ${n}`} aria-current={k === i}
                  className={`h-2 rounded-full transition-[width,background-color] ${k === i ? 'w-6 bg-white' : 'w-2 bg-white/55 hover:bg-white/80'}`} />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  )
}

/** Một banner rộng (giữa trang chủ, trong danh sách khóa học). `dismissible`: người xem đóng được, nhớ trong phiên. */
export function WideAd({ ad, aspect, dismissible = false, className = '' }: { ad: PublicAd | undefined; aspect: string; dismissible?: boolean; className?: string }) {
  const ref = useImpression(ad?.id)
  const [dismissed, dismiss] = useDismissed(ad?.id)
  if (!ad || dismissed) return null
  return (
    <aside className={className} aria-label={`Quảng cáo của ${ad.advertiser}`}>
      <div ref={ref} className="relative overflow-hidden rounded-(--radius-card) bg-surface-3">
        <AdLink ad={ad} className="block outline-offset-4">
          <AdImage ad={ad} className={`w-full object-cover object-left ${aspect}`} />
        </AdLink>
        <AdLabel ad={ad} className={`absolute top-2.5 ${dismissible ? 'right-12' : 'right-2.5'}`} />
        {dismissible && (
          <button type="button" onClick={dismiss} aria-label="Ẩn quảng cáo này"
            className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-white/85 text-ink shadow-sm hover:bg-white">
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </aside>
  )
}

function RailAd({ ad, side }: { ad: PublicAd; side: 'left' | 'right' }) {
  const ref = useImpression(ad.id)
  const [dismissed, dismiss] = useDismissed(ad.id)
  if (dismissed) return null
  return (
    <aside aria-label={`Quảng cáo của ${ad.advertiser}`}
      className={`fixed top-28 z-20 hidden w-[160px] min-[1760px]:block ${side === 'left' ? 'left-[calc((100vw-1280px)/4-80px)]' : 'right-[calc((100vw-1280px)/4-80px)]'}`}>
      <div ref={ref} className="relative overflow-hidden rounded-xl shadow-(--shadow-soft)">
        <AdLink ad={ad} className="block outline-offset-4"><AdImage ad={ad} className="h-[600px] w-[160px] object-cover" /></AdLink>
        <button type="button" onClick={dismiss} aria-label="Ẩn quảng cáo này"
          className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-white/85 text-ink shadow-sm hover:bg-white">
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      <p className="mt-1.5 truncate text-center text-[11px] text-ink-muted">Quảng cáo · {ad.advertiser}</p>
    </aside>
  )
}

/** Hai cột quảng cáo hai bên, chỉ trên màn hình rất rộng (khoảng trống ngoài vùng nội dung 1280px). */
export function SideRails({ ads }: { ads: PublicAd[] }) {
  if (ads.length === 0) return null
  return (
    <>
      <RailAd ad={ads[0]} side="left" />
      {ads[1] && <RailAd ad={ads[1]} side="right" />}
    </>
  )
}
