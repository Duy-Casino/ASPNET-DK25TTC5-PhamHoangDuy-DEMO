import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowUp, Headset, Loader2, Phone, Send, X } from 'lucide-react'
import { toast } from 'sonner'
import type { HubConnection } from '@microsoft/signalr'
import { useAuth } from '../../hooks/useAuth'
import { loadPublicSettings } from '../../hooks/useContactInfo'
import type { PublicSettings } from '../../services/adminToolsApi'
import { getErrorMessage } from '../../services/apiClient'
import {
  createSupportConnection, messengerUrl, startConnection, supportKey, telUrl, visitorChatService, zaloUrl,
  type SupportChatStatus, type SupportMessage, type VisitorChat,
} from '../../services/supportApi'

type Support = NonNullable<PublicSettings['support']>

function ZaloIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-full" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#0068ff" />
      <text x="24" y="29" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff" fontFamily="Arial, sans-serif">Zalo</text>
    </svg>
  )
}

function MessengerIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-full" aria-hidden="true">
      <defs><linearGradient id="msg-g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#0866ff" /><stop offset="1" stopColor="#a033ff" /></linearGradient></defs>
      <circle cx="24" cy="24" r="24" fill="url(#msg-g)" />
      <path d="M24 11c-7.3 0-13 5.4-13 12.6 0 3.8 1.6 7.1 4.2 9.3v4.6l4.3-2.4c1.4.4 2.9.6 4.5.6 7.3 0 13-5.4 13-12.6S31.3 11 24 11Zm1.3 16.9-3.3-3.5-6.4 3.5 7.1-7.5 3.4 3.5 6.3-3.5-7.1 7.5Z" fill="#fff" />
    </svg>
  )
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })

/**
 * Cụm nút liên hệ nổi góc phải dưới: lên đầu trang, gọi hotline, Zalo, Messenger (Fanpage) và chat trực tuyến với tư vấn viên.
 * Kênh nào Admin để trống trong Cài đặt thì nút đó ẩn. Không tự bật lên, không che nội dung.
 */
export function ContactDock() {
  const [support, setSupport] = useState<Support | null>(null)
  const [showTop, setShowTop] = useState(false)
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    let alive = true
    void loadPublicSettings().then((s) => alive && s && setSupport(s.support ?? null))
    return () => { alive = false }
  }, [])
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  if (!support) return null
  const btn = 'flex size-12 items-center justify-center rounded-full shadow-(--shadow-lift) transition-transform hover:scale-105 active:scale-95'
  return (
    <>
      <div className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6" role="region" aria-label="Liên hệ EduViet">
        {showTop && (
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Lên đầu trang" className={`${btn} bg-ink/85 text-white`}>
            <ArrowUp className="size-5" aria-hidden="true" />
          </button>
        )}
        {support.hotline && (
          <a href={telUrl(support.hotline)} className="group flex items-center gap-2" aria-label={`Gọi hotline ${support.hotline}`}>
            <span className="hidden rounded-full bg-white px-3 py-1.5 text-sm font-bold text-danger shadow-(--shadow-soft) tabular-nums sm:inline">{support.hotline}</span>
            <span className={`${btn} bg-brand-600 text-white`}><Phone className="size-5" aria-hidden="true" /></span>
          </a>
        )}
        {support.zalo && (
          <a href={zaloUrl(support.zalo)} target="_blank" rel="noopener noreferrer" aria-label="Chat qua Zalo (mở tab mới)" className={`${btn} overflow-hidden`}><ZaloIcon /></a>
        )}
        {support.facebookPage && (
          <a href={messengerUrl(support.facebookPage)} target="_blank" rel="noopener noreferrer" aria-label="Chat qua Messenger của Fanpage (mở tab mới)" className={`${btn} overflow-hidden`}><MessengerIcon /></a>
        )}
        {support.liveChatEnabled && !open && (
          <button type="button" onClick={() => setOpen(true)} className="group flex items-center gap-2" aria-haspopup="dialog" aria-label={`Chat với tư vấn viên${unread ? ` (${unread} tin mới)` : ''}`}>
            <span className="hidden rounded-full bg-white px-3 py-1.5 text-sm font-bold text-brand-700 shadow-(--shadow-soft) sm:inline">Chat với tư vấn viên</span>
            <span className={`${btn} relative size-14 bg-accent-500 text-white`}>
              <Headset className="size-6" aria-hidden="true" />
              {unread > 0 && <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-danger text-[11px] font-bold">{unread}</span>}
            </span>
          </button>
        )}
      </div>
      {support.liveChatEnabled && <ChatPanel open={open} onClose={() => setOpen(false)} support={support} onUnread={setUnread} />}
    </>
  )
}

function ChatPanel({ open, onClose, support, onUnread }: { open: boolean; onClose: () => void; support: Support; onUnread: (n: number) => void }) {
  const { user } = useAuth()
  const [chat, setChat] = useState<VisitorChat | null>(null)
  const [loading, setLoading] = useState(false)
  const [agentTyping, setAgentTyping] = useState(false)
  const [live, setLive] = useState(false)
  const connRef = useRef<HubConnection | null>(null)
  const openRef = useRef(open)
  openRef.current = open

  // Khôi phục phiên đã có (mã lưu ở trình duyệt)
  useEffect(() => {
    const key = supportKey.get()
    if (!key) return
    visitorChatService.current(key).then((c) => { setChat(c); onUnread(c.unreadByVisitor) }).catch(() => supportKey.set(null))
  }, [onUnread])

  const append = useCallback((m: SupportMessage) => {
    setChat((c) => (!c || c.id !== m.chatId || c.messages.some((x) => x.id === m.id) ? c : { ...c, messages: [...c.messages, m] }))
    if (m.sender === 'Agent') {
      setAgentTyping(false)
      if (!openRef.current) setChat((c) => { if (c) onUnread(c.unreadByVisitor + 1); return c ? { ...c, unreadByVisitor: c.unreadByVisitor + 1 } : c })
    }
  }, [onUnread])

  // Kết nối realtime khi đã có phiên
  const key = chat?.key
  useEffect(() => {
    if (!key) return
    const conn = createSupportConnection()
    connRef.current = conn
    let typingTimer: number | undefined
    conn.on('message', append)
    conn.on('status', (s: { status: SupportChatStatus; agentName: string | null }) => setChat((c) => (c ? { ...c, status: s.status, agentName: s.agentName ?? c.agentName } : c)))
    conn.on('typing', (t: { by: string }) => {
      if (t.by !== 'agent') return
      setAgentTyping(true)
      window.clearTimeout(typingTimer)
      typingTimer = window.setTimeout(() => setAgentTyping(false), 3500)
    })
    const join = () => conn.invoke('JoinChat', key).then(() => setLive(true)).catch(() => setLive(false))
    conn.onreconnected(() => void join())
    conn.onreconnecting(() => setLive(false))
    startConnection(conn).then(join).catch(() => setLive(false))
    return () => { window.clearTimeout(typingTimer); void conn.stop(); connRef.current = null; setLive(false) }
  }, [key, append])

  // Dự phòng khi không kết nối được realtime: tải lại mỗi 5 giây lúc khung chat đang mở
  useEffect(() => {
    if (!open || !key || live) return
    const t = window.setInterval(() => { visitorChatService.current(key).then(setChat).catch(() => undefined) }, 5000)
    return () => window.clearInterval(t)
  }, [open, key, live])

  // Mở khung chat → đánh dấu đã đọc
  useEffect(() => {
    if (open && key && (chat?.unreadByVisitor ?? 0) > 0) {
      void visitorChatService.read(key)
      setChat((c) => (c ? { ...c, unreadByVisitor: 0 } : c))
      onUnread(0)
    }
  }, [open, key, chat?.unreadByVisitor, onUnread])

  useEffect(() => {
    if (!open) return
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const start = async (input: { name?: string; contact?: string; message: string }) => {
    setLoading(true)
    try {
      const c = await visitorChatService.start({ ...input, pageUrl: window.location.pathname })
      supportKey.set(c.key)
      setChat(c)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const send = async (body: string) => {
    if (!chat) return false
    try {
      const m = await visitorChatService.send(chat.key, body)
      append(m)
      if (chat.status === 'Closed') setChat((c) => (c ? { ...c, status: 'Open' } : c))
      return true
    } catch (err) {
      toast.error(getErrorMessage(err))
      return false
    }
  }

  const end = async () => {
    if (!chat || !window.confirm('Kết thúc cuộc trò chuyện này?')) return
    await visitorChatService.close(chat.key).catch(() => undefined)
    setChat((c) => (c ? { ...c, status: 'Closed' } : c))
  }

  const newChat = () => { supportKey.set(null); setChat(null) }

  if (!open) return null
  return (
    <div role="dialog" aria-modal="false" aria-label="Chat với tư vấn viên"
      className="fixed inset-x-0 bottom-0 z-50 flex h-[min(620px,100dvh)] flex-col overflow-hidden rounded-t-2xl bg-white shadow-(--shadow-lift) ring-1 ring-line sm:inset-x-auto sm:right-6 sm:bottom-6 sm:h-[560px] sm:w-[380px] sm:rounded-2xl">
      <header className="flex items-center gap-3 bg-brand-600 px-4 py-3 text-white">
        <span className="flex size-10 items-center justify-center rounded-full bg-white/15"><Headset className="size-5" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Tư vấn EduViet</p>
          <p className="truncate text-xs text-white/85">
            {chat?.agentName ? `${chat.agentName} đang hỗ trợ bạn` : support.workingHours ? `Giờ làm việc: ${support.workingHours}` : 'Thường trả lời trong vài phút'}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Thu nhỏ khung chat" className="flex size-9 items-center justify-center rounded-full hover:bg-white/15">
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>
      {chat
        ? <Conversation chat={chat} agentTyping={agentTyping} onSend={send} onTyping={() => void connRef.current?.invoke('VisitorTyping').catch(() => undefined)} onEnd={end} onNew={newChat} />
        : <StartForm signedInName={user?.fullName ?? null} loading={loading} onStart={start} support={support} />}
    </div>
  )
}

function StartForm({ signedInName, loading, onStart, support }: {
  signedInName: string | null; loading: boolean; onStart: (i: { name?: string; contact?: string; message: string }) => void; support: Support
}) {
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [message, setMessage] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!signedInName && name.trim().length < 2) { toast.error('Nhập tên để tư vấn viên tiện xưng hô.'); return }
    if (message.trim().length < 2) { toast.error('Nhập nội dung cần tư vấn.'); return }
    onStart({ name: signedInName ? undefined : name.trim(), contact: contact.trim() || undefined, message: message.trim() })
  }
  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4" noValidate>
      <p className="rounded-xl bg-brand-50 p-3 text-sm">
        Xin chào{signedInName ? ` ${signedInName}` : ''}! Bạn cần tư vấn khóa học, lịch khai giảng, thanh toán hay chứng chỉ? Để lại lời nhắn, tư vấn viên sẽ trả lời ngay tại đây.
      </p>
      {!signedInName && (
        <>
          <label className="flex flex-col gap-1 text-sm font-medium">Tên của bạn
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">Số điện thoại hoặc email <span className="font-normal text-ink-muted">(không bắt buộc, để tư vấn viên liên hệ lại)</span>
            <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={150} autoComplete="tel" />
          </label>
        </>
      )}
      <label className="flex flex-col gap-1 text-sm font-medium">Nội dung cần tư vấn
        <textarea className="input min-h-24 py-2" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={4} />
      </label>
      <button type="submit" className="btn-primary" disabled={loading}>{loading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}Bắt đầu chat</button>
      {(support.zalo || support.facebookPage || support.hotline) && (
        <div className="mt-auto border-t border-line pt-3 text-center text-sm text-ink-soft">
          <p>Hoặc liên hệ qua</p>
          <div className="mt-2 flex justify-center gap-3">
            {support.hotline && <a href={telUrl(support.hotline)} className="font-semibold text-brand-700 hover:underline">Hotline {support.hotline}</a>}
            {support.zalo && <a href={zaloUrl(support.zalo)} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 hover:underline">Zalo</a>}
            {support.facebookPage && <a href={messengerUrl(support.facebookPage)} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 hover:underline">Messenger</a>}
          </div>
        </div>
      )}
    </form>
  )
}

function Conversation({ chat, agentTyping, onSend, onTyping, onEnd, onNew }: {
  chat: VisitorChat; agentTyping: boolean; onSend: (body: string) => Promise<boolean>; onTyping: () => void; onEnd: () => void; onNew: () => void
}) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const lastTyping = useRef(0)

  useEffect(() => { inputRef.current?.focus() }, [])
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }) }, [chat.messages.length, agentTyping])

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    const body = text.trim()
    if (!body || sending) return
    setSending(true)
    if (await onSend(body)) setText('')
    setSending(false)
    inputRef.current?.focus()
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submit() }
  }
  const onChange = (v: string) => {
    setText(v)
    if (Date.now() - lastTyping.current > 2000) { lastTyping.current = Date.now(); onTyping() }
  }

  return (
    <>
      <div ref={listRef} className="flex flex-1 flex-col gap-2 overflow-y-auto bg-surface-2 p-4" aria-live="polite" aria-label="Tin nhắn">
        {chat.messages.map((m) => m.sender === 'System' ? (
          <p key={m.id} className="mx-auto max-w-[90%] rounded-lg bg-white/70 px-3 py-1.5 text-center text-xs text-ink-soft">{m.body}</p>
        ) : (
          <div key={m.id} className={`flex max-w-[82%] flex-col ${m.sender === 'Visitor' ? 'self-end items-end' : 'self-start items-start'}`}>
            {m.sender === 'Agent' && <span className="mb-0.5 text-xs font-semibold text-ink-soft">{m.agentName ?? 'Tư vấn viên'}</span>}
            <p className={`rounded-2xl px-3.5 py-2 text-sm whitespace-pre-line ${m.sender === 'Visitor' ? 'rounded-br-md bg-brand-600 text-white' : 'rounded-bl-md bg-white text-ink shadow-sm'}`}>{m.body}</p>
            <span className="mt-0.5 text-[11px] text-ink-muted">{timeOf(m.createdAt)}</span>
          </div>
        ))}
        {agentTyping && <p className="self-start rounded-2xl bg-white px-3.5 py-2 text-sm text-ink-muted shadow-sm" role="status">Tư vấn viên đang nhập…</p>}
      </div>
      {chat.status === 'Closed' && (
        <p className="border-t border-line bg-sun-100 px-4 py-2 text-xs">
          Cuộc trò chuyện đã kết thúc. Nhắn tiếp để mở lại, hoặc <button type="button" onClick={onNew} className="font-semibold underline">bắt đầu cuộc trò chuyện mới</button>.
        </p>
      )}
      <form onSubmit={submit} className="flex items-end gap-2 border-t border-line p-3">
        <label htmlFor="support-input" className="sr-only">Nhập tin nhắn</label>
        <textarea id="support-input" ref={inputRef} value={text} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey} rows={1} maxLength={1000}
          placeholder="Nhập tin nhắn…" className="input max-h-28 min-h-11 flex-1 resize-none py-2.5" />
        <button type="submit" className="btn-primary min-h-11 px-3" disabled={sending || !text.trim()} aria-label="Gửi tin nhắn">
          {sending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
        </button>
      </form>
      {chat.status === 'Open' && (
        <button type="button" onClick={onEnd} className="pb-2 text-center text-xs text-ink-muted hover:text-danger">Kết thúc cuộc trò chuyện</button>
      )}
    </>
  )
}
