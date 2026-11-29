import { HubConnectionBuilder, HubConnectionState, LogLevel, type HubConnection } from '@microsoft/signalr'
import { apiClient, tokenStore } from './apiClient'

export type SupportSender = 'Visitor' | 'Agent' | 'System'
export type SupportChatStatus = 'Open' | 'Closed'

export interface SupportMessage { id: string; chatId: string; sender: SupportSender; agentName: string | null; body: string; createdAt: string }
export interface VisitorChat {
  id: string; key: string; status: SupportChatStatus; visitorName: string; agentName: string | null; unreadByVisitor: number; messages: SupportMessage[]
}
export interface SupportChatSummary {
  id: string; visitorName: string; visitorContact: string | null; userId: string | null; userEmail: string | null; status: SupportChatStatus
  lastMessagePreview: string | null; lastMessageAt: string; unreadByAgent: number; assignedAgentName: string | null; pageUrl: string | null; createdAt: string
}
export interface AgentChat { chat: SupportChatSummary; messages: SupportMessage[] }

const KEY_STORAGE = 'eduviet.supportChat.key'
export const supportKey = {
  get: (): string | null => { try { return localStorage.getItem(KEY_STORAGE) } catch { return null } },
  set: (k: string | null) => { try { if (k) localStorage.setItem(KEY_STORAGE, k); else localStorage.removeItem(KEY_STORAGE) } catch { /* trình duyệt chặn lưu trữ */ } },
}

const withKey = (key: string) => ({ headers: { 'X-Support-Key': key } })

export const visitorChatService = {
  start: (input: { name?: string; contact?: string; message: string; pageUrl?: string }) =>
    apiClient.post<VisitorChat>('/api/support-chat', input).then((r) => r.data),
  current: (key: string) => apiClient.get<VisitorChat>('/api/support-chat', withKey(key)).then((r) => r.data),
  send: (key: string, body: string) => apiClient.post<SupportMessage>('/api/support-chat/messages', { body }, withKey(key)).then((r) => r.data),
  read: (key: string) => apiClient.post('/api/support-chat/read', null, withKey(key)).catch(() => undefined),
  close: (key: string) => apiClient.post('/api/support-chat/close', null, withKey(key)),
}

export const agentChatService = {
  list: (status?: SupportChatStatus | '', keyword?: string) =>
    apiClient.get<SupportChatSummary[]>('/api/admin/support-chats', { params: { status: status || undefined, keyword: keyword || undefined } }).then((r) => r.data),
  unread: () => apiClient.get<{ count: number }>('/api/admin/support-chats/unread-count').then((r) => r.data.count),
  get: (id: string) => apiClient.get<AgentChat>(`/api/admin/support-chats/${id}`).then((r) => r.data),
  send: (id: string, body: string) => apiClient.post<SupportMessage>(`/api/admin/support-chats/${id}/messages`, { body }).then((r) => r.data),
  close: (id: string) => apiClient.post(`/api/admin/support-chats/${id}/close`),
  reopen: (id: string) => apiClient.post(`/api/admin/support-chats/${id}/reopen`),
}

/** Kết nối realtime tới /hubs/support; tự kết nối lại khi mạng chập chờn. Người đã đăng nhập gửi kèm access token. */
export function createSupportConnection(): HubConnection {
  return new HubConnectionBuilder()
    .withUrl(`${apiClient.defaults.baseURL ?? ''}/hubs/support`, { accessTokenFactory: () => tokenStore.get() ?? '' })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 20000])
    // Lỗi kết nối đã hiện trên giao diện (trạng thái realtime, tự tải lại); không ghi thêm vào console
    .configureLogging(LogLevel.Critical)
    .build()
}

export async function startConnection(conn: HubConnection) {
  if (conn.state === HubConnectionState.Disconnected) await conn.start()
}

export const zaloUrl = (v: string) => `https://zalo.me/${encodeURIComponent(v.replace(/\s+/g, ''))}`
export const messengerUrl = (v: string) => `https://m.me/${encodeURIComponent(v.trim())}`
export const telUrl = (v: string) => `tel:${v.replace(/[^\d+]/g, '')}`
