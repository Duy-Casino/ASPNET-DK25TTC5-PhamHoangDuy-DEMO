import { apiClient } from './apiClient'
import type { CourseSummary } from '../types/api'
import type { CourseStatus, PagedResult } from '../types/common'
import type { EarningsApi } from '../pages/instructor/InstructorEarningsPage'
import type { Earning, EarningsSummary, Payout, RequestPayoutInput } from './revenueApi'

export type OrganizationType = 'TrainingCenter' | 'School' | 'University' | 'Enterprise' | 'Other'
export type OrganizationStatus = 'Pending' | 'Active' | 'Rejected' | 'Suspended'
export type OrganizationRole = 'Owner' | 'Manager' | 'Instructor'

export const orgTypeLabel: Record<OrganizationType, string> = {
  TrainingCenter: 'Trung tâm đào tạo', School: 'Trường phổ thông', University: 'Trường cao đẳng, đại học', Enterprise: 'Doanh nghiệp', Other: 'Đơn vị khác',
}
export const orgStatusLabel: Record<OrganizationStatus, string> = { Pending: 'Chờ duyệt', Active: 'Đang hoạt động', Rejected: 'Bị từ chối', Suspended: 'Tạm ngừng' }
export const orgStatusStyle: Record<OrganizationStatus, string> = {
  Pending: 'bg-warning-50 text-warning', Active: 'bg-success-50 text-success', Rejected: 'bg-danger-50 text-danger', Suspended: 'bg-surface-3 text-ink-soft',
}
export const orgRoleLabel: Record<OrganizationRole, string> = { Owner: 'Chủ đơn vị', Manager: 'Quản lý', Instructor: 'Giảng viên' }

export interface OrganizationCard {
  id: string; name: string; slug: string; type: OrganizationType; shortDescription: string | null; logoUrl: string | null; address: string | null
  courseCount: number; studentCount: number; instructorCount: number; averageRating: number
}
export interface OrganizationDetail {
  id: string; name: string; slug: string; type: OrganizationType; shortDescription: string | null; description: string | null
  logoUrl: string | null; coverUrl: string | null; website: string | null; contactEmail: string; contactPhone: string | null; address: string | null
  courseCount: number; studentCount: number; averageRating: number; reviewCount: number; approvedAt: string | null
  instructors: { id: string; fullName: string; avatarUrl: string | null; headline: string | null; title: string | null; role: OrganizationRole; courseCount: number }[]
  courses: CourseSummary[]
}
export interface OrganizationInput {
  name: string; type: OrganizationType; shortDescription: string | null; description: string | null; logoUrl: string | null; coverUrl: string | null
  website: string | null; contactEmail: string; contactPhone: string | null; address: string | null; taxCode: string | null
}
export interface MyOrganization {
  id: string; name: string; slug: string; logoUrl: string | null; type: OrganizationType; status: OrganizationStatus; role: OrganizationRole
  adminNote: string | null; createdAt: string
}
export interface OrganizationInvitation {
  id: string; organizationId: string; organizationName: string; organizationSlug: string; logoUrl: string | null; email: string
  role: OrganizationRole; message: string | null; invitedByName: string; createdAt: string; expiresAt: string
}
export interface OrganizationManage extends Omit<OrganizationInput, never> {
  id: string; slug: string; status: OrganizationStatus; sharePercent: number; adminNote: string | null; createdAt: string; approvedAt: string | null
  myRole: OrganizationRole
}
export interface OrganizationCourse {
  id: string; title: string; slug: string; thumbnailUrl: string | null; status: CourseStatus; instructorId: string; instructorName: string
  enrollmentCount: number; averageRating: number; reviewCount: number; price: number; grossSales: number; earned: number; publishedAt: string | null
}
export interface OrganizationDashboard {
  organization: OrganizationManage; courseCount: number; publishedCount: number; pendingReviewCount: number; studentCount: number; memberCount: number
  grossSales: number; earned: number; withdrawableAmount: number; averageRating: number
  monthly: { month: string; grossSales: number; earned: number; enrollments: number }[]
  topCourses: OrganizationCourse[]
}
export interface OrganizationMember {
  userId: string; fullName: string; email: string; avatarUrl: string | null; role: OrganizationRole; title: string | null; joinedAt: string; courseCount: number
}
export interface OrganizationMembers {
  members: OrganizationMember[]
  invitations: { id: string; email: string; role: OrganizationRole; createdAt: string; expiresAt: string }[]
}
export interface AdminOrganization {
  id: string; name: string; slug: string; type: OrganizationType; status: OrganizationStatus; ownerId: string; ownerName: string; ownerEmail: string
  contactEmail: string; contactPhone: string | null; taxCode: string | null; address: string | null; website: string | null; shortDescription: string | null
  memberCount: number; courseCount: number; grossSales: number; sharePercent: number; customSharePercent: number | null; adminNote: string | null
  createdAt: string; approvedAt: string | null
}

export interface AdminOrganizationDetail {
  summary: AdminOrganization; description: string | null; logoUrl: string | null; coverUrl: string | null
  processedAt: string | null; processedByName: string | null; earned: number; withdrawableAmount: number; paidOutAmount: number
  members: OrganizationMember[]; invitations: OrganizationMembers['invitations']; courses: OrganizationCourse[]
}

const clean = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null))

export const organizationService = {
  list: (q: { keyword?: string; type?: OrganizationType | ''; page?: number }) =>
    apiClient.get<PagedResult<OrganizationCard>>('/api/organizations', { params: clean({ ...q, pageSize: 12 }) }).then((r) => r.data),
  detail: (slug: string) => apiClient.get<OrganizationDetail>(`/api/organizations/${encodeURIComponent(slug)}`).then((r) => r.data),

  mine: () => apiClient.get<MyOrganization[]>('/api/organizations/me').then((r) => r.data),
  apply: (input: OrganizationInput) => apiClient.post<MyOrganization>('/api/organizations/me', input).then((r) => r.data),
  invitations: () => apiClient.get<OrganizationInvitation[]>('/api/organizations/me/invitations').then((r) => r.data),
  accept: (id: string) => apiClient.post<MyOrganization>(`/api/organizations/me/invitations/${id}/accept`).then((r) => r.data),
  decline: (id: string) => apiClient.post(`/api/organizations/me/invitations/${id}/decline`),
  leave: (orgId: string) => apiClient.post(`/api/organizations/me/${orgId}/leave`),
  setCourseOrganization: (courseId: string, organizationId: string | null) =>
    apiClient.put(`/api/instructor/courses/${courseId}/organization`, { organizationId }),
}

/** API quản lý một đơn vị (Chủ đơn vị/Quản lý). */
export const orgManage = (orgId: string) => {
  const base = `/api/organizations/${orgId}/manage`
  return {
    dashboard: () => apiClient.get<OrganizationDashboard>(base).then((r) => r.data),
    updateProfile: (input: OrganizationInput) => apiClient.put<OrganizationManage>(`${base}/profile`, input).then((r) => r.data),
    members: () => apiClient.get<OrganizationMembers>(`${base}/members`).then((r) => r.data),
    invite: (email: string, role: OrganizationRole, message: string | null) => apiClient.post(`${base}/invitations`, { email, role, message }),
    revoke: (id: string) => apiClient.delete(`${base}/invitations/${id}`),
    updateMember: (userId: string, role: OrganizationRole, title: string | null) => apiClient.put(`${base}/members/${userId}`, { role, title }),
    removeMember: (userId: string) => apiClient.delete<{ detachedCourses: number }>(`${base}/members/${userId}`).then((r) => r.data),
    courses: () => apiClient.get<OrganizationCourse[]>(`${base}/courses`).then((r) => r.data),
    detachCourse: (courseId: string) => apiClient.post(`${base}/courses/${courseId}/detach`),
  }
}

/** Sổ thu nhập và rút tiền của đơn vị, cùng dạng với API giảng viên để dùng chung trang Doanh thu. */
export const orgEarnings = (orgId: string): EarningsApi => {
  const base = `/api/organizations/${orgId}/manage`
  return {
    summary: () => apiClient.get<EarningsSummary>(`${base}/earnings/summary`).then((r) => r.data),
    list: (page = 1, type?: string) =>
      apiClient.get<PagedResult<Earning>>(`${base}/earnings`, { params: clean({ page, pageSize: 10, type }) }).then((r) => r.data),
    payouts: (page = 1) => apiClient.get<PagedResult<Payout>>(`${base}/payouts`, { params: { page, pageSize: 10 } }).then((r) => r.data),
    requestPayout: (input: RequestPayoutInput) => apiClient.post<Payout>(`${base}/payouts`, input).then((r) => r.data),
    cancelPayout: (id: string) => apiClient.post(`${base}/payouts/${id}/cancel`),
  } as EarningsApi
}

export const adminOrganizationService = {
  list: (q: { status?: OrganizationStatus | ''; type?: OrganizationType | ''; keyword?: string; page?: number }) =>
    apiClient.get<PagedResult<AdminOrganization>>('/api/admin/organizations', { params: clean({ ...q, pageSize: 15 }) }).then((r) => r.data),
  detail: (id: string) => apiClient.get<AdminOrganizationDetail>(`/api/admin/organizations/${id}`).then((r) => r.data),
  update: (id: string, profile: OrganizationInput, slug: string) => apiClient.put(`/api/admin/organizations/${id}`, { profile, slug }),
  transferOwner: (id: string, email: string, reason: string) => apiClient.post(`/api/admin/organizations/${id}/owner`, { email, reason }),
  approve: (id: string, revenueSharePercent: number | null, adminNote: string | null) =>
    apiClient.post(`/api/admin/organizations/${id}/approve`, { revenueSharePercent, adminNote }),
  reject: (id: string, adminNote: string) => apiClient.post(`/api/admin/organizations/${id}/reject`, { adminNote }),
  suspend: (id: string, adminNote: string) => apiClient.post(`/api/admin/organizations/${id}/suspend`, { adminNote }),
  reactivate: (id: string) => apiClient.post(`/api/admin/organizations/${id}/reactivate`),
  setShare: (id: string, revenueSharePercent: number | null) => apiClient.put(`/api/admin/organizations/${id}/share`, { revenueSharePercent }),
}
