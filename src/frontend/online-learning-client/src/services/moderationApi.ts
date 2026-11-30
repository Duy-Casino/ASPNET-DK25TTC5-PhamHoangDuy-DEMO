import { apiClient } from './apiClient'
import type { PagedResult } from '../types/common'
import type { Portfolio } from './profileApi'

export type ReportTarget = 'LessonQuestion' | 'LessonAnswer' | 'Message' | 'Profile'
export type ReportStatus = 'Open' | 'Resolved' | 'Dismissed'
export const reportReasons: Record<string, string> = {
  Spam: 'Spam, quảng cáo', Offensive: 'Xúc phạm, quấy rối', Scam: 'Lừa đảo', Privacy: 'Lộ thông tin cá nhân', Other: 'Lý do khác',
}
export const reportTargetLabel: Record<ReportTarget, string> = {
  LessonQuestion: 'Câu hỏi trong bài học', LessonAnswer: 'Câu trả lời trong bài học', Message: 'Tin nhắn', Profile: 'Hồ sơ năng lực',
}
export const reportStatusLabel: Record<ReportStatus, string> = { Open: 'Chờ xử lý', Resolved: 'Đã gỡ nội dung', Dismissed: 'Không vi phạm' }

export interface ContentReport {
  id: string; targetType: ReportTarget; targetId: string; reason: string; details: string | null; snapshot: string; link: string | null
  status: ReportStatus; adminNote: string | null; reporterId: string; reporterName: string; targetUserId: string | null; targetUserName: string | null
  targetUserEmail: string | null; reportsOnTarget: number; createdAt: string; resolvedAt: string | null
}
export interface SitePage { slug: string; title: string; contentHtml: string | null; isCustomized: boolean; updatedAt: string | null }

export const reportService = {
  create: (input: { targetType: ReportTarget; targetId: string; reason: string; details?: string }) => apiClient.post('/api/reports', input),
}

export const adminModerationService = {
  reports: (q: { status?: ReportStatus | ''; type?: ReportTarget | ''; page?: number }) =>
    apiClient.get<PagedResult<ContentReport>>('/api/admin/content-reports', { params: { status: q.status || undefined, type: q.type || undefined, page: q.page, pageSize: 15 } }).then((r) => r.data),
  resolve: (id: string, removeContent: boolean, note?: string) => apiClient.post(`/api/admin/content-reports/${id}/resolve`, { removeContent, note: note || null }),
  portfolio: (userId: string) => apiClient.get<Portfolio>(`/api/admin/users/${userId}/portfolio`).then((r) => r.data),
  setProfileHidden: (userId: string, hidden: boolean, reason?: string) => apiClient.put(`/api/admin/users/${userId}/profile-visibility`, { hidden, reason: reason || null }),
  pages: () => apiClient.get<SitePage[]>('/api/admin/pages').then((r) => r.data),
  savePage: (slug: string, title: string, contentHtml: string) => apiClient.put<SitePage>(`/api/admin/pages/${slug}`, { title, contentHtml }).then((r) => r.data),
  resetPage: (slug: string) => apiClient.delete(`/api/admin/pages/${slug}`),
}

export const sitePageService = {
  get: (slug: string) => apiClient.get<SitePage>(`/api/pages/${slug}`).then((r) => r.data),
}
