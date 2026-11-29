import { apiClient } from './apiClient'
import type { ClassStatus, ClassSummary, DeliveryMode, MeetingPlatform } from '../types/api'
import type { PagedResult } from '../types/common'
import { downloadFile } from './revenueApi'

export const deliveryModeLabel: Record<DeliveryMode, string> = {
  SelfPaced: 'Tự học (E-learning)', LiveOnline: 'Lớp trực tuyến', Blended: 'Kết hợp tự học và lớp trực tuyến', InPerson: 'Học tại địa điểm',
}
export const deliveryModeShort: Record<DeliveryMode, string> = {
  SelfPaced: 'Tự học', LiveOnline: 'Lớp trực tuyến', Blended: 'Kết hợp', InPerson: 'Học trực tiếp',
}
export const deliveryModeHint: Record<DeliveryMode, string> = {
  SelfPaced: 'Học video mọi lúc, không giới hạn thời gian.',
  LiveOnline: 'Học trực tiếp với giảng viên theo lịch qua Zoom, Google Meet hoặc Microsoft Teams.',
  Blended: 'Tự học video kết hợp các buổi học trực tuyến theo lịch để hỏi đáp, thực hành.',
  InPerson: 'Học trực tiếp tại địa điểm của đơn vị theo lịch khai giảng.',
}
export const platformLabel: Record<MeetingPlatform, string> = {
  Zoom: 'Zoom', GoogleMeet: 'Google Meet', MicrosoftTeams: 'Microsoft Teams', Other: 'Nền tảng khác', InPerson: 'Học trực tiếp',
}
export const classStatusLabel: Record<ClassStatus, string> = {
  Open: 'Đang tuyển sinh', Confirmed: 'Đã đủ điều kiện mở lớp', Ongoing: 'Đang học', Completed: 'Đã kết thúc', Cancelled: 'Đã hủy',
}
export const classStatusStyle: Record<ClassStatus, string> = {
  Open: 'bg-brand-50 text-brand-800', Confirmed: 'bg-success-50 text-success', Ongoing: 'bg-sun-100 text-ink',
  Completed: 'bg-surface-3 text-ink-soft', Cancelled: 'bg-danger-50 text-danger',
}

export interface LearnerSession {
  id: string; title: string; description: string | null; startsAt: string; durationMinutes: number; isRequired: boolean
  state: 'upcoming' | 'live' | 'ended'; canJoin: boolean; attended: boolean; recordingUrl: string | null
  meetingUrl?: string | null; meetingId?: string | null; passcode?: string | null
}
export interface MyClass {
  class: ClassSummary; sessions: LearnerSession[]; attendedRequired: number; requiredSessions: number; requiredToComplete: number
  transferOptions: ClassSummary[]; canTransfer: boolean
  enrollment?: { enrolledAt: string; orderId: string | null; orderCode: string | null; paidAmount: number | null; paidAt: string | null; source: string } | null
  notices?: { title: string; message: string; createdAt: string }[] | null
  reminders?: { reminderHoursBefore: number; soonReminderMinutes: number; joinOpensMinutesBefore: number; minAttendancePercent: number } | null
}
export interface JoinInfo { platform: MeetingPlatform; meetingUrl: string | null; meetingId: string | null; passcode: string | null; location: string | null }

export interface ClassInput {
  name: string; scheduleNote: string | null; startDate: string; endDate: string; registrationDeadline: string
  capacity: number; minStudents: number; runIfBelowMinimum: boolean; platform: MeetingPlatform; location: string | null
}
export interface SessionInput {
  title: string; description: string | null; startsAt: string; durationMinutes: number; meetingUrl: string | null
  meetingId: string | null; passcode: string | null; recordingUrl: string | null; isRequired: boolean
}
export interface InstructorSession extends SessionInput { id: string; attendedCount: number; reminderSent: boolean }
export interface ClassStudent {
  enrollmentId: string; userId: string; fullName: string; email: string; avatarUrl: string | null; enrolledAt: string
  attendedRequired: number; attendedSessionIds: string[]
}
export interface InstructorClass {
  summary: ClassSummary; confirmedAt: string | null; cancelledAt: string | null; cancelReason: string | null
  sessions: InstructorSession[]; students: ClassStudent[]
}
export interface AdminClass {
  id: string; name: string; courseId: string; courseTitle: string; courseSlug: string; instructorName: string; organizationName: string | null
  deliveryMode: DeliveryMode; platform: MeetingPlatform; startDate: string; registrationDeadline: string; capacity: number; minStudents: number
  seatsTaken: number; status: ClassStatus; sessionCount: number; nextSessionAt: string | null
}

export const learnerClassService = {
  mine: (courseId: string) => apiClient.get<MyClass>(`/api/learning/courses/${courseId}/class`).then((r) => r.data),
  join: (sessionId: string) => apiClient.post<JoinInfo>(`/api/learning/sessions/${sessionId}/join`).then((r) => r.data),
  transfer: (courseId: string, classId: string) => apiClient.post(`/api/learning/courses/${courseId}/class/transfer`, { classId }),
  calendar: (courseId: string) => downloadFile(`/api/learning/courses/${courseId}/class/calendar.ics`, 'lich-hoc-eduviet.ics'),
}

/** Liên kết "Thêm vào Google Calendar" cho một buổi học. */
export function googleCalendarUrl(title: string, startsAt: string, minutes: number, details: string, location: string) {
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const start = new Date(startsAt)
  const end = new Date(start.getTime() + minutes * 60000)
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${f(start)}/${f(end)}`, details, location })
  return `https://calendar.google.com/calendar/render?${q.toString()}`
}

export const instructorClassService = {
  list: (courseId: string) => apiClient.get<InstructorClass[]>(`/api/instructor/courses/${courseId}/classes`).then((r) => r.data),
  create: (courseId: string, input: ClassInput) => apiClient.post<InstructorClass>(`/api/instructor/courses/${courseId}/classes`, input).then((r) => r.data),
  update: (classId: string, input: ClassInput) => apiClient.put<InstructorClass>(`/api/instructor/classes/${classId}`, input).then((r) => r.data),
  confirm: (classId: string) => apiClient.post(`/api/instructor/classes/${classId}/confirm`),
  cancel: (classId: string, reason: string) => apiClient.post(`/api/instructor/classes/${classId}/cancel`, { reason }),
  addSession: (classId: string, input: SessionInput) => apiClient.post(`/api/instructor/classes/${classId}/sessions`, input),
  generate: (classId: string, input: { firstStartsAt: string; count: number; weekdays: number[]; durationMinutes: number; titlePrefix: string; meetingUrl: string | null; meetingId: string | null; passcode: string | null }) =>
    apiClient.post<{ created: number }>(`/api/instructor/classes/${classId}/sessions/generate`, input).then((r) => r.data),
  updateSession: (sessionId: string, input: SessionInput) => apiClient.put(`/api/instructor/sessions/${sessionId}`, input),
  deleteSession: (sessionId: string) => apiClient.delete(`/api/instructor/sessions/${sessionId}`),
  attendance: (sessionId: string, enrollmentId: string, present: boolean) => apiClient.put(`/api/instructor/sessions/${sessionId}/attendance`, { enrollmentId, present }),
  announce: (classId: string, title: string, message: string, sendEmail: boolean) =>
    apiClient.post<{ recipients: number }>(`/api/instructor/classes/${classId}/announcements`, { title, message, sendEmail }).then((r) => r.data),
}

export interface AdminClassStats {
  open: number; confirmed: number; ongoing: number; completed: number; cancelled: number; atRisk: number
  sessionsNext7Days: number; studentsInActiveClasses: number; atRiskDays: number; minAttendancePercent: number
}

export const adminClassService = {
  stats: () => apiClient.get<AdminClassStats>('/api/admin/classes/stats').then((r) => r.data),
  list: (q: { status?: ClassStatus | ''; mode?: DeliveryMode | ''; atRisk?: boolean; keyword?: string; page?: number }) =>
    apiClient.get<PagedResult<AdminClass>>('/api/admin/classes', {
      params: Object.fromEntries(Object.entries({ ...q, pageSize: 15 }).filter(([, v]) => v !== '' && v !== undefined && v !== false)),
    }).then((r) => r.data),
}

/** Giờ Việt Nam dạng "19:30 thứ Ba, 02/12/2026" */
export function formatSessionTime(iso: string) {
  return new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })
}
