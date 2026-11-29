import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ExternalLink, Loader2, MessagesSquare, RotateCcw, Search, Send, Wifi, WifiOff } from 'lucide-react'
import { toast } from 'sonner'
import type { HubConnection } from '@microsoft/signalr'
import { PageHeader, Panel } from '../../components/dashboard'
import { ErrorState, Skeleton } from '../../components/ui'
import { useDocumentTitle } from '../../hooks/useAsync'
import { getErrorMessage } from '../../services/apiClient'
import {
  agentChatService, createSupportConnection, startConnection,
  type AgentChat, type SupportChatStatus, type SupportChatSummary, type SupportMessage,
} from '../../services/supportApi'
import { formatRelative } from '../../utils/format'

const timeOf = (iso: string) => new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })

/** Trả lời chat tư vấn realtime: danh sách cuộc trò chuyện (chưa đọc lên đầu) và khung trả lời, có báo khách đang nhập. */
export default function AdminSupportChatPage() {
  useDocumentTitle('Chat tư vấn')
  const [status, setStatus] = useState<SupportChatStatus>('Open')
  const [keyword, setKeyword] = useState('')
  const [list, setList] = useState<SupportChatSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<AgentChat | null>(null)
  const [visitorTyping, setVisitorTyping] = useState<string | null>(null)
  const [live, setLive] = useState(false)
  const connRef = useRef<HubConnection | null>(null)
  const selectedId = useRef<string | null>(null)
  selectedId.current = selected?.chat.id ?? null

  const load = useCallback(() => {
    setError(null)
    agentChatService.list(status, keyword.trim()).then(setList).catch((e) => setError(getErrorMessage(e)))
  }, [status, keyword])
  useEffect(() => { load() }, [load])

  const open = useCallback(async (id: string) => {
    try {
      const c = await agentChatService.get(id)
      setSelected(c)
      setList((l) => l?.map((x) => (x.id === id ? { ...x, unreadByAgent: 0 } : x)) ?? l)
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }, [])

  // Realtime: nhận tin nhắn, cập nhật danh sách, báo khách đang nhập
  useEffect(() => {
    const conn = createSupportConnection()
    connRef.current = conn
    let typingTimer: number | undefined
    conn.on('message', (m: SupportMessage) => {
      if (m.chatId !== selectedId.current) return
      setSelected((s) => (s && !s.messages.some((x) => x.id === m.id) ? { ...s, messages: [...s.messages, m] } : s))
      if (m.sender === 'Visitor') { setVisitorTyping(null); void agentChatService.get(m.chatId).catch(() => undefined) } // đang mở → đánh dấu đã đọc
    })
    conn.on('chatUpdated', (c: SupportChatSummary) => {
      const summary = c.id === selectedId.current ? { ...c, unreadByAgent: 0 } : c
      setList((l) => {
        if (!l) return l
        const rest = l.filter((x) => x.id !== c.id)
        const fits = summary.status === status
        return (fits ? [summary, ...rest] : rest).sort((a, b) => Number(b.unreadByAgent > 0) - Number(a.unreadByAgent > 0) || b.lastMessageAt.localeCompare(a.lastMessageAt))
      })
      setSelected((s) => (s && s.chat.id === c.id ? { ...s, chat: summary } : s))
    })
    conn.on('typing', (t: { chatId: string; by: string }) => {
      if (t.by !== 'visitor') return
      setVisitorTyping(t.chatId)
      window.clearTimeout(typingTimer)
      typingTimer = window.setTimeout(() => setVisitorTyping(null), 3500)
    })
    const join = () => conn.invoke('JoinAgents').then(() => setLive(true)).catch(() => setLive(false))
    conn.onreconnected(() => void join())
    conn.onreconnecting(() => setLive(false))
    startConnection(conn).then(join).catch(() => setLive(false))
    return () => { window.clearTimeout(typingTimer); void conn.stop(); connRef.current = null }
  }, [status])

  // Dự phòng khi mất kết nối realtime
  useEffect(() => {
    if (live) return
    const t = window.setInterval(() => { load(); if (selectedId.current) void open(selectedId.current) }, 8000)
    return () => window.clearInterval(t)
  }, [live, load, open])

  const unread = list?.filter((c) => c.unreadByAgent > 0).length ?? 0

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Chat tư vấn" description="Trả lời khách đang chat trên web theo thời gian thực. Cuộc trò chuyện có tin chưa đọc hiện lên đầu."
        actions={<span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${live ? 'bg-success-50 text-success' : 'bg-sun-100 text-accent-700'}`}>
          {live ? <Wifi className="size-4" aria-hidden="true" /> : <WifiOff className="size-4" aria-hidden="true" />}{live ? 'Đang kết nối realtime' : 'Đang kết nối lại…'}
        </span>} />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <Panel className="flex flex-col gap-3 lg:h-[640px]">
          <div className="flex rounded-lg bg-surface-2 p-1" role="tablist" aria-label="Trạng thái">
            {(['Open', 'Closed'] as const).map((s) => (
              <button key={s} type="button" role="tab" aria-selected={status === s} onClick={() => { setStatus(s); setSelected(null) }}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm font-semibold ${status === s ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-soft'}`}>
                {s === 'Open' ? `Đang mở${status === 'Open' && unread ? ` (${unread} chưa đọc)` : ''}` : 'Đã kết thúc'}
              </button>
            ))}
          </div>
          <label className="relative">
            <span className="sr-only">Tìm cuộc trò chuyện</span>
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <input className="input min-h-10 pl-9 text-sm" placeholder="Tên, số điện thoại, nội dung…" value={keyword} onChange={(e) => setKeyword(e.target.value)} />
          </label>
          <div className="-mx-2 flex-1 overflow-y-auto">
            {error ? <ErrorState message={error} onRetry={load} /> : !list ? <Skeleton className="h-40" /> : list.length === 0 ? (
              <p className="p-4 text-center text-sm text-ink-muted">Không có cuộc trò chuyện nào.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {list.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => void open(c.id)} aria-current={selected?.chat.id === c.id}
                      className={`flex w-full flex-col gap-0.5 rounded-lg px-3 py-2.5 text-left transition-colors ${selected?.chat.id === c.id ? 'bg-brand-50' : 'hover:bg-surface-2'}`}>
                      <span className="flex items-center gap-2">
                        <span className={`min-w-0 flex-1 truncate ${c.unreadByAgent ? 'font-bold' : 'font-semibold'}`}>{c.visitorName}</span>
                        <span className="shrink-0 text-xs text-ink-muted">{formatRelative(c.lastMessageAt)}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className={`min-w-0 flex-1 truncate text-sm ${c.unreadByAgent ? 'text-ink' : 'text-ink-soft'}`}>
                          {visitorTyping === c.id ? <i className="text-brand-700">Đang nhập…</i> : c.lastMessagePreview}
                        </span>
                        {c.unreadByAgent > 0 && <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-danger text-[11px] font-bold text-white">{c.unreadByAgent}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>
        <Panel className="flex min-w-0 flex-col lg:h-[640px]">
          {selected
            ? <Thread key={selected.chat.id} data={selected} typing={visitorTyping === selected.chat.id} conn={connRef}
                onChanged={(c) => setSelected(c)} onReload={() => void open(selected.chat.id)} />
            : (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-ink-soft">
                <MessagesSquare className="size-10 text-brand-300" aria-hidden="true" />
                <p className="text-lg font-semibold text-ink">Chọn một cuộc trò chuyện</p>
                <p className="text-sm">Tin nhắn mới của khách hiện ngay trong danh sách bên trái.</p>
              </div>
            )}
        </Panel>
      </div>
    </div>
  )
}

function Thread({ data, typing, conn, onChanged, onReload }: {
  data: AgentChat; typing: boolean; conn: React.RefObject<HubConnection | null>; onChanged: (c: AgentChat) => void; onReload: () => void
}) {
  const { chat, messages } = data
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const lastTyping = useRef(0)
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }) }, [messages.length, typing])

  const send = async (e?: FormEvent) => {
    e?.preventDefault()
    const body = text.trim()
    if (!body || busy) return
    setBusy(true)
    try {
      const m = await agentChatService.send(chat.id, body)
      onChanged({ ...data, messages: messages.some((x) => x.id === m.id) ? messages : [...messages, m] })
      setText('')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() } }
  const onChange = (v: string) => {
    setText(v)
    if (Date.now() - lastTyping.current > 2000) { lastTyping.current = Date.now(); void conn.current?.invoke('AgentTyping', chat.id).catch(() => undefined) }
  }
  const toggle = async () => {
    try {
      if (chat.status === 'Open') await agentChatService.close(chat.id)
      else await agentChatService.reopen(chat.id)
      toast.success(chat.status === 'Open' ? 'Đã kết thúc cuộc trò chuyện' : 'Đã mở lại cuộc trò chuyện')
      onReload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-start gap-3 border-b border-line pb-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold">{chat.visitorName}</h2>
          <p className="text-sm text-ink-soft">
            {chat.visitorContact ?? 'Không để lại liên hệ'}{chat.userEmail && chat.userEmail !== chat.visitorContact && ` · ${chat.userEmail}`}
            {chat.userId ? ' · đã đăng nhập' : ' · khách'}
          </p>
          <p className="text-xs text-ink-muted">
            Bắt đầu {timeOf(chat.createdAt)}{chat.assignedAgentName && ` · phụ trách: ${chat.assignedAgentName}`}
            {chat.pageUrl && <> · từ trang <Link to={chat.pageUrl} target="_blank" className="inline-flex items-center gap-0.5 underline">{chat.pageUrl}<ExternalLink className="size-3" aria-hidden="true" /></Link></>}
          </p>
        </div>
        <button type="button" onClick={toggle} className={chat.status === 'Open' ? 'btn-outline min-h-10' : 'btn-soft min-h-10'}>
          {chat.status === 'Open' ? <><CheckCircle2 className="size-4" aria-hidden="true" />Kết thúc</> : <><RotateCcw className="size-4" aria-hidden="true" />Mở lại</>}
        </button>
      </div>
      <div ref={listRef} className="-mx-2 flex min-h-64 flex-1 flex-col gap-2 overflow-y-auto px-2 py-4" aria-live="polite" aria-label={`Tin nhắn với ${chat.visitorName}`}>
        {messages.map((m) => m.sender === 'System' ? (
          <p key={m.id} className="mx-auto max-w-[90%] rounded-lg bg-surface-2 px-3 py-1.5 text-center text-xs text-ink-soft">{m.body}</p>
        ) : (
          <div key={m.id} className={`flex max-w-[75%] flex-col ${m.sender === 'Agent' ? 'self-end items-end' : 'self-start items-start'}`}>
            <span className="mb-0.5 text-xs text-ink-muted">{m.sender === 'Agent' ? (m.agentName ?? 'Tư vấn viên') : chat.visitorName} · {timeOf(m.createdAt)}</span>
            <p className={`rounded-2xl px-3.5 py-2 text-sm whitespace-pre-line ${m.sender === 'Agent' ? 'rounded-br-md bg-brand-600 text-white' : 'rounded-bl-md bg-surface-2 text-ink'}`}>{m.body}</p>
          </div>
        ))}
        {typing && <p className="self-start rounded-2xl bg-surface-2 px-3.5 py-2 text-sm text-ink-muted" role="status">{chat.visitorName} đang nhập…</p>}
      </div>
      <form onSubmit={send} className="flex items-end gap-2 border-t border-line pt-3">
        <label htmlFor="agent-input" className="sr-only">Trả lời {chat.visitorName}</label>
        <textarea id="agent-input" value={text} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey} rows={2} maxLength={1000}
          placeholder="Nhập câu trả lời… (Enter để gửi, Shift + Enter xuống dòng)" className="input min-h-14 flex-1 resize-none py-2" />
        <button type="submit" className="btn-primary min-h-11" disabled={busy || !text.trim()}>
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}Gửi
        </button>
      </form>
    </>
  )
}
