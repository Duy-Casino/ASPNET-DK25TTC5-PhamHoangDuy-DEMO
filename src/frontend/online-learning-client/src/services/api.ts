import { apiClient } from './apiClient'
import type {
  AuthResponse, Cart, Category, ChatMessage, ConversationDetail, ConversationListItem, CourseDetail, CourseSummary, HomeData,
  InstructorDetail, Notification, Order,
  OrderListItem, PriceQuote, Review, User,
} from '../types/api'
import type { CourseLevel, OrderStatus, PagedResult } from '../types/common'

const get = <T,>(url: string, params?: object) => apiClient.get<T>(url, { params }).then((r) => r.data)
const post = <T,>(url: string, body?: unknown) => apiClient.post<T>(url, body).then((r) => r.data)
const put = <T,>(url: string, body?: unknown) => apiClient.put<T>(url, body).then((r) => r.data)
const del = <T,>(url: string) => apiClient.delete<T>(url).then((r) => r.data)

export const authService = {
  login: (email: string, password: string) => post<AuthResponse>('/api/auth/login', { email, password }),
  google: (credential: string, referralCode?: string | null) => post<AuthResponse>('/api/auth/google', { credential, referralCode: referralCode || null }),
  register: (fullName: string, email: string, password: string, referralCode?: string | null) =>
    post<AuthResponse>('/api/auth/register', { fullName, email, password, referralCode: referralCode || null }),
  logout: () => post<void>('/api/auth/logout'),
  forgotPassword: (email: string) => post<void>('/api/auth/forgot-password', { email }),
  resetPassword: (email: string, token: string, newPassword: string) =>
    post<void>('/api/auth/reset-password', { email, token, newPassword }),
  confirmEmail: (userId: string, token: string) => post<void>('/api/auth/confirm-email', { userId, token }),
}

export const accountService = {
  profile: () => get<User>('/api/account/profile'),
  updateProfile: (data: { fullName: string; phoneNumber: string | null; headline: string | null; bio: string | null; avatarUrl: string | null }) =>
    put<User>('/api/account/profile', data),
  changePassword: (currentPassword: string, newPassword: string) =>
    post<void>('/api/account/change-password', { currentPassword, newPassword }),
}

export interface CourseSearchParams {
  keyword?: string
  category?: string
  level?: CourseLevel
  minPrice?: number
  maxPrice?: number
  minRating?: number
  free?: boolean
  sort?: 'newest' | 'popular' | 'rating' | 'price_asc' | 'price_desc'
  page?: number
  pageSize?: number
  instructorId?: string
  /** Slug đơn vị phát hành */
  organization?: string
  mode?: 'SelfPaced' | 'LiveOnline' | 'Blended' | 'InPerson'
  /** Chỉ khóa học theo lớp (mọi hình thức có lớp) */
  byClass?: boolean
}

export const catalogService = {
  home: () => get<HomeData>('/api/home'),
  categories: () => get<Category[]>('/api/categories'),
  search: (params: CourseSearchParams) => get<PagedResult<CourseSummary>>('/api/courses', params),
  detail: (slug: string) => get<CourseDetail>(`/api/courses/${encodeURIComponent(slug)}`),
  reviews: (courseId: string, page = 1, pageSize = 6) =>
    get<PagedResult<Review>>(`/api/courses/${courseId}/reviews`, { page, pageSize }),
  instructor: (id: string) => get<InstructorDetail>(`/api/instructors/${id}`),
  classes: (courseId: string) => get<import('../types/api').ClassSummary[]>(`/api/courses/${courseId}/classes`),
  suggest: (q: string, signal?: AbortSignal) =>
    apiClient.get<SearchSuggestions>('/api/courses/suggest', { params: { q }, signal }).then((r) => r.data),
}

export interface SearchSuggestions {
  courses: { id: string; title: string; slug: string; thumbnailUrl: string | null; instructorName: string }[]
  instructors: { id: string; fullName: string; avatarUrl: string | null; headline: string | null; courseCount: number }[]
  categories: { name: string; slug: string }[]
  organizations?: { name: string; slug: string; logoUrl: string | null; type: string; courseCount: number }[]
}

export const reviewService = {
  mine: (courseId: string) => get<Review>(`/api/courses/${courseId}/reviews/me`),
  create: (courseId: string, rating: number, comment: string) =>
    post<Review>(`/api/courses/${courseId}/reviews`, { rating, comment }),
  update: (courseId: string, rating: number, comment: string) =>
    put<Review>(`/api/courses/${courseId}/reviews/me`, { rating, comment }),
}

export const cartService = {
  get: () => get<Cart>('/api/cart'),
  add: (courseId: string, classId?: string | null) => post<Cart>('/api/cart/items', { courseId, classId: classId ?? null }),
  remove: (courseId: string) => del<Cart>(`/api/cart/items/${courseId}`),
}

export const orderService = {
  /** points: null = không dùng điểm; số = dùng đúng số điểm đó; 'max' = dùng tối đa cho phép. */
  /** bundleId: báo giá cả combo; isGift: mua tặng (không chặn khóa đã sở hữu). */
  quote: (courseIds: string[], couponCode?: string, points: number | 'max' | null = null, extra: { bundleId?: string; isGift?: boolean } = {}) =>
    post<PriceQuote>('/api/orders/quote', {
      courseIds: extra.bundleId ? null : courseIds, couponCode: couponCode || null,
      usePoints: points !== null, points: typeof points === 'number' ? points : null,
      bundleId: extra.bundleId ?? null, isGift: !!extra.isGift,
    }),
  create: (input: {
    courseIds?: string[]; fromCart?: boolean; couponCode?: string; note?: string; points?: number | null
    bundleId?: string; gift?: { recipientEmail: string; recipientName: string; message: string | null } | null
    classIds?: Record<string, string> | null
  }) =>
    post<Order>('/api/orders', {
      courseIds: input.courseIds ?? null,
      fromCart: input.fromCart ?? false,
      couponCode: input.couponCode || null,
      note: input.note || null,
      usePoints: !!input.points, points: input.points || null,
      bundleId: input.bundleId ?? null,
      gift: input.gift ?? null,
      classIds: input.classIds ?? null,
    }),
  mine: (page = 1, status?: OrderStatus) => get<PagedResult<OrderListItem>>('/api/orders', { page, pageSize: 10, status }),
  get: (id: string) => get<Order>(`/api/orders/${id}`),
  cancel: (id: string) => post<void>(`/api/orders/${id}/cancel`),
}

export const messagingService = {
  list: (page = 1) => get<PagedResult<ConversationListItem>>('/api/conversations', { page, pageSize: 30 }),
  unreadCount: () => get<{ count: number }>('/api/conversations/unread-count'),
  start: (instructorId: string, message: string, courseId?: string | null) =>
    post<ConversationDetail>('/api/conversations', { instructorId, courseId: courseId ?? null, message }),
  get: (id: string, before?: string) => get<ConversationDetail>(`/api/conversations/${id}`, before ? { before } : undefined),
  send: (id: string, body: string) => post<ChatMessage>(`/api/conversations/${id}/messages`, { body }),
}

export const notificationService = {
  mine: (page = 1) => get<PagedResult<Notification>>('/api/notifications', { page, pageSize: 10 }),
  unreadCount: () => get<{ count: number }>('/api/notifications/unread-count'),
  markRead: (id: string) => post<void>(`/api/notifications/${id}/read`),
  markAllRead: () => post<void>('/api/notifications/read-all'),
}
