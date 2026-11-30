import { apiClient } from './apiClient'
import type { CourseLevel } from '../types/common'

export interface PortfolioStats {
  completedCourses: number; inProgressCourses: number; certificates: number; learningMinutes: number
  quizzesPassed: number; averageQuizScore: number | null; attendedSessions: number; points: number
}
export interface Achievement { key: string; title: string; description: string; icon: string; earned: boolean; progress: number; target: number; earnedAt: string | null }
export interface PortfolioCourse {
  courseId: string; title: string; slug: string; thumbnailUrl: string | null; categoryName: string; instructorName: string; organizationName: string | null
  level: CourseLevel; progressPercent: number; enrolledAt: string; completedAt: string | null; certificateCode: string | null; outcomes: string[]
}
export interface SkillArea { name: string; slug: string; courses: number; certificates: number }
export interface TimelineItem { kind: 'Started' | 'Completed' | 'Certificate' | 'Achievement'; title: string; link: string | null; at: string }
export interface Portfolio {
  userId: string; fullName: string; avatarUrl: string | null; headline: string | null; bio: string | null; location: string | null
  skills: string[]; learningGoals: string | null; websiteUrl: string | null; linkedInUrl: string | null; gitHubUrl: string | null; facebookUrl: string | null
  memberSince: string; slug: string | null; isPublic: boolean; isOwner: boolean; stats: PortfolioStats; achievements: Achievement[]
  completedCourses: PortfolioCourse[]; inProgressCourses: PortfolioCourse[]; skillAreas: SkillArea[]; timeline: TimelineItem[]
  hiddenByAdmin?: boolean; hiddenReason?: string | null
}
export interface ProfileSettings {
  slug: string | null; suggestedSlug: string; isPublic: boolean; location: string | null; skills: string[]; learningGoals: string | null
  websiteUrl: string | null; linkedInUrl: string | null; gitHubUrl: string | null; facebookUrl: string | null
  hiddenByAdmin?: boolean; hiddenReason?: string | null
}
export type SaveProfileSettings = Omit<ProfileSettings, 'suggestedSlug' | 'hiddenByAdmin' | 'hiddenReason'>

export const profileService = {
  mine: () => apiClient.get<Portfolio>('/api/profiles/me').then((r) => r.data),
  bySlug: (slug: string) => apiClient.get<Portfolio>(`/api/profiles/${encodeURIComponent(slug)}`).then((r) => r.data),
  settings: () => apiClient.get<ProfileSettings>('/api/profiles/me/settings').then((r) => r.data),
  saveSettings: (input: SaveProfileSettings) => apiClient.put<ProfileSettings>('/api/profiles/me/settings', input).then((r) => r.data),
  slugAvailable: (slug: string) => apiClient.get<{ available: boolean }>('/api/profiles/slug-available', { params: { slug } }).then((r) => r.data.available),
}

export const publicProfileUrl = (slug: string) => `${window.location.origin}/ho-so/${slug}`
