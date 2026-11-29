import { apiClient } from './apiClient'

export type AdPlacement = 'HomeHero' | 'HomeMiddle' | 'CatalogInline' | 'SideRail'
export type AdState = 'Running' | 'Scheduled' | 'Ended' | 'Paused'

export interface PublicAd {
  id: string; placement: AdPlacement; imageUrl: string; altText: string; advertiser: string; linkUrl: string; isExternal: boolean
}
export interface PublicAds { homeHero: PublicAd[]; homeMiddle: PublicAd[]; catalogInline: PublicAd[]; sideRail: PublicAd[] }

export interface AdminAd {
  id: string; title: string; advertiser: string; placement: AdPlacement; imageUrl: string; altText: string; linkUrl: string
  startsAt: string | null; endsAt: string | null; priority: number; isActive: boolean; state: AdState
  impressions: number; clicks: number; clickRate: number; createdAt: string; updatedAt: string | null
}
export interface AdStats { running: number; scheduled: number; total: number; impressions: number; clicks: number; clickRate: number; enabled: boolean; showSideRails: boolean }
export interface SaveAdInput {
  title: string; advertiser: string; placement: AdPlacement; imageUrl: string; altText: string; linkUrl: string
  startsAt: string | null; endsAt: string | null; priority: number; isActive: boolean
}

export const adPlacementLabel: Record<AdPlacement, string> = {
  HomeHero: 'Dải lớn trang chủ', HomeMiddle: 'Giữa trang chủ', CatalogInline: 'Trong danh sách khóa học', SideRail: 'Cột hai bên trang chủ',
}
export const adPlacementHint: Record<AdPlacement, string> = {
  HomeHero: 'Sau mục "Khóa học nổi bật". Tối đa 3 banner, tự chuyển 7 giây/lần. Ảnh 1280 × 240.',
  HomeMiddle: 'Giữa trang chủ, người xem đóng được. Tối đa 1 banner. Ảnh 1280 × 200.',
  CatalogInline: 'Một dải sau 6 khóa học đầu ở trang 1 danh sách. Tối đa 1 banner. Ảnh 1280 × 160.',
  SideRail: 'Hai cột trái, phải trang chủ, chỉ hiện trên màn hình rộng từ 1760px. Tối đa 2 banner. Ảnh 160 × 600.',
}
export const adStateLabel: Record<AdState, string> = { Running: 'Đang chạy', Scheduled: 'Đã lên lịch', Ended: 'Đã kết thúc', Paused: 'Tạm dừng' }
export const adStateStyle: Record<AdState, string> = {
  Running: 'bg-success-50 text-success', Scheduled: 'bg-brand-50 text-brand-700', Ended: 'bg-surface-3 text-ink-muted', Paused: 'bg-sun-100 text-accent-700',
}

const api = (path: string) => `${apiClient.defaults.baseURL ?? ''}${path}`

let cached: Promise<PublicAds> | null = null
const empty: PublicAds = { homeHero: [], homeMiddle: [], catalogInline: [], sideRail: [] }

export const adService = {
  /** Banner đang chạy, tải một lần cho mỗi lần mở trang (lỗi thì không hiện quảng cáo, không ảnh hưởng nội dung). */
  active: () => (cached ??= apiClient.get<PublicAds>('/api/ads').then((r) => r.data).catch(() => { cached = null; return empty })),
  /** Đường dẫn ghi lượt nhấn rồi chuyển hướng, dùng cho banner dẫn ra ngoài. */
  clickUrl: (id: string) => api(`/api/ads/${id}/click`),
  trackClick: (id: string) => { void apiClient.post(`/api/ads/${id}/click`).catch(() => undefined) },
  impressions: (ids: string[]) => { void apiClient.post('/api/ads/impressions', { ids }).catch(() => undefined) },
}

export const adminAdService = {
  list: (placement?: AdPlacement | '') => apiClient.get<AdminAd[]>('/api/admin/ads', { params: placement ? { placement } : {} }).then((r) => r.data),
  stats: () => apiClient.get<AdStats>('/api/admin/ads/stats').then((r) => r.data),
  create: (input: SaveAdInput) => apiClient.post<AdminAd>('/api/admin/ads', input).then((r) => r.data),
  update: (id: string, input: SaveAdInput) => apiClient.put<AdminAd>(`/api/admin/ads/${id}`, input).then((r) => r.data),
  remove: (id: string) => apiClient.delete(`/api/admin/ads/${id}`),
}
