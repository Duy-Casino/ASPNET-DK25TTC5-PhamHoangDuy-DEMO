import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Award, Bell, BellRing, Building2, CalendarClock, CalendarPlus, CheckCircle2, Circle, Copy, Download, ExternalLink, Info,
  Mail, MapPin, MonitorPlay, Phone, PlayCircle, Receipt, Video,
} from 'lucide-react'
import { toast } from 'sonner'
import { ClassInfo, ClassPicker } from '../../components/course/ClassPicker'
import { MessageInstructorButton } from '../../components/messaging/MessageInstructorButton'
import { Avatar, ErrorState, Skeleton, Spinner } from '../../components/ui'
import { useAsync, useDocumentTitle } from '../../hooks/useAsync'
import { catalogService } from '../../services/api'
import { getErrorMessage } from '../../services/apiClient'
import {
  deliveryModeLabel, formatSessionTime, googleCalendarUrl, learnerClassService, platformLabel,
  type JoinInfo, type LearnerSession,
} from '../../services/classApi'
import { organizationService } from '../../services/organizationApi'
import { formatDateTime, formatPrice, formatRelative } from '../../utils/format'
import { useLearn } from './LearnPage'

const copy = async (text: string, what: string) => {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`Đã sao chép ${what}`)
  } catch {
    toast.error('Trình duyệt không cho sao chép, hãy chọn và sao chép thủ công.')
  }
}

/** "còn 2 ngày 3 giờ", "còn 25 phút", cập nhật mỗi 30 giây. */
function useCountdown(target: string | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!target) return
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [target])
  if (!target) return null
  const ms = new Date(target).getTime() - now
  if (ms <= 0) return 'đang diễn ra'
  const m = Math.floor(ms / 60000)
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  return d > 0 ? `còn ${d} ngày ${h} giờ` : h > 0 ? `còn ${h} giờ ${m % 60} phút` : `còn ${m} phút`
}

/**
 * Trang Lịch học của khóa theo lớp: link học online (luôn có cho học viên đã đăng ký), vào lớp để điểm danh, đếm ngược buổi tới,
 * thêm vào lịch cá nhân, thông báo của lớp, nhắn tin với giảng viên, thông tin khóa học và đăng ký của học viên.
 */
export default function ClassSchedule() {
  const { course, refresh } = useLearn()
  useDocumentTitle(`Lịch học · ${course.title}`)
  const { data, loading, error, reload, status } = useAsync(() => learnerClassService.mine(course.courseId), [course.courseId])
  const detail = useAsync(() => catalogService.detail(course.slug), [course.slug])
  const org = useAsync(() => (detail.data?.organization ? organizationService.detail(detail.data.organization.slug) : Promise.resolve(null)), [detail.data?.organization?.slug])
  const [joining, setJoining] = useState<string | null>(null)
  const [joined, setJoined] = useState<{ session: LearnerSession; info: JoinInfo } | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [moving, setMoving] = useState(false)
  const next = data?.sessions.find((s) => s.state !== 'ended') ?? null
  const countdown = useCountdown(next?.startsAt ?? null)

  if (course.isPreviewMode) return <div className="mx-auto max-w-3xl p-8"><p className="bg-sun-100 p-6">Chế độ xem trước không có lịch học. Quản lý lớp tại trang soạn khóa học, mục "Lớp học".</p></div>
  if (status === 404) return <div className="mx-auto max-w-3xl p-8"><ErrorState message={error ?? 'Bạn chưa được xếp lớp.'} /></div>
  if (error) return <div className="p-6 sm:p-10"><ErrorState message={error} onRetry={reload} /></div>
  if (loading || !data) return <div className="p-6 sm:p-10"><Skeleton className="h-64 max-w-3xl" /></div>

  const c = data.class
  const online = c.platform !== 'InPerson'
  const cancelled = c.status === 'Cancelled'
  const reminders = data.reminders
  // Link dùng chung của lớp (thường mọi buổi cùng một phòng học)
  const shared = data.sessions.find((s) => s.meetingUrl)
  const sameLink = !!shared && data.sessions.filter((s) => s.meetingUrl).every((s) => s.meetingUrl === shared.meetingUrl)

  const join = async (s: LearnerSession) => {
    setJoining(s.id)
    try {
      const info = await learnerClassService.join(s.id)
      setJoined({ session: s, info })
      if (info.meetingUrl) window.open(info.meetingUrl, '_blank', 'noopener,noreferrer')
      toast.success('Đã điểm danh buổi học')
      reload()
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setJoining(null)
    }
  }

  const transfer = async () => {
    if (!target) return
    setMoving(true)
    try {
      await learnerClassService.transfer(course.courseId, target)
      toast.success('Đã chuyển lớp')
      setTarget(null)
      reload()
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setMoving(false)
    }
  }

  const calendarLink = (s: LearnerSession) => googleCalendarUrl(`${s.title} – ${course.title}`, s.startsAt, s.durationMinutes,
    `Lớp ${c.name}. Vào lớp và điểm danh tại ${window.location.origin}/hoc/${course.slug}/lich-hoc${s.meetingId ? `. Mã phòng: ${s.meetingId}` : ''}${s.passcode ? `. Mật khẩu: ${s.passcode}` : ''}`,
    online ? s.meetingUrl ?? platformLabel[c.platform] : c.location ?? '')

  const pct = data.requiredSessions === 0 ? 0 : Math.round((data.attendedRequired / data.requiredSessions) * 100)
  const d = detail.data

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-8 sm:py-10 xl:grid-cols-[1fr_340px]">
      <div className="flex min-w-0 flex-col gap-8">
        <header className="flex flex-col gap-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-brand-700"><CalendarClock className="size-4" aria-hidden="true" />Lịch học · {course.deliveryMode && deliveryModeLabel[course.deliveryMode]}</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{course.title}</h1>
          <div className="card flex p-5"><ClassInfo c={c} /></div>
          {cancelled && (
            <p className="rounded-(--radius-card) bg-danger-50 p-4 text-danger" role="alert">
              Lớp này đã bị hủy. EduViet đã tạo yêu cầu hoàn tiền cho bạn; hoặc bạn có thể chuyển sang lớp khác bên dưới.
            </p>
          )}
        </header>

        {/* Buổi học tiếp theo */}
        {next && !cancelled && (
          <section className={`flex flex-col gap-4 rounded-(--radius-card) p-5 sm:flex-row sm:items-center ${next.state === 'live' ? 'bg-success-50 ring-1 ring-success/30' : 'bg-brand-50'}`} aria-labelledby="next-h">
            <BellRing className={`size-8 shrink-0 ${next.state === 'live' ? 'text-success' : 'text-brand-600'}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p id="next-h" className="text-sm font-semibold text-ink-soft">{next.state === 'live' ? 'Đang trong giờ học' : 'Buổi học tiếp theo'}</p>
              <p className="text-lg font-semibold">{next.title} · {formatSessionTime(next.startsAt)}</p>
              <p className="text-sm text-ink-soft">
                {next.state === 'live' ? 'Bấm "Vào lớp" để mở phòng học và được điểm danh.' : `${countdown}. Nút "Vào lớp" mở ${reminders?.joinOpensMinutesBefore ?? 15} phút trước giờ học.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {next.canJoin
                ? <button type="button" className="btn-primary" disabled={joining === next.id} onClick={() => join(next)}>{joining === next.id ? <Spinner className="size-4" /> : <Video className="size-4" aria-hidden="true" />}{online ? 'Vào lớp' : 'Điểm danh tại lớp'}</button>
                : <a href={calendarLink(next)} target="_blank" rel="noopener noreferrer" className="btn-soft"><CalendarPlus className="size-4" aria-hidden="true" />Thêm vào Google Calendar</a>}
            </div>
          </section>
        )}

        {joined && (
          <section className="rounded-(--radius-card) bg-brand-50 p-5" aria-live="polite" aria-labelledby="joined-h">
            <h2 id="joined-h" className="font-semibold">Đã điểm danh: {joined.session.title}</h2>
            {joined.info.platform === 'InPerson'
              ? <p className="mt-1 flex items-center gap-2"><MapPin className="size-4" aria-hidden="true" />{joined.info.location}</p>
              : <p className="mt-1 text-sm">Phòng học {platformLabel[joined.info.platform]} đã mở trong tab mới. Nếu trình duyệt chặn, dùng link phòng học bên dưới.</p>}
          </section>
        )}

        {/* Link học online / địa điểm */}
        <section className="card flex flex-col gap-4 p-5" aria-labelledby="room-h">
          <h2 id="room-h" className="flex items-center gap-2 text-lg font-bold">
            {online ? <MonitorPlay className="size-5 text-brand-600" aria-hidden="true" /> : <MapPin className="size-5 text-brand-600" aria-hidden="true" />}
            {online ? `Phòng học trực tuyến · ${platformLabel[c.platform]}` : 'Địa điểm học'}
          </h2>
          {cancelled ? <p className="text-ink-soft">Lớp đã hủy, phòng học không còn sử dụng.</p> : online ? (
            shared ? (
              <div className="flex flex-col gap-3">
                {sameLink ? <RoomLink url={shared.meetingUrl!} id={shared.meetingId} pass={shared.passcode} /> : <p className="text-sm text-ink-soft">Mỗi buổi học có link riêng, xem ở danh sách buổi học bên dưới.</p>}
                <p className="flex items-start gap-2 rounded-lg bg-surface-2 p-3 text-sm text-ink-soft">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  Để được điểm danh, hãy vào phòng học bằng nút "Vào lớp" trên trang này trong giờ học. Không chia sẻ link và mật khẩu cho người khác.
                </p>
              </div>
            ) : <p className="text-ink-soft">Giảng viên chưa cập nhật link phòng học. Bạn sẽ nhận thông báo khi có link, hoặc nhắn tin cho giảng viên ở cột bên phải.</p>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="font-semibold">{c.location}</p>
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.location ?? '')}`} target="_blank" rel="noopener noreferrer"
                className="flex w-fit items-center gap-1.5 text-sm font-semibold text-brand-700 underline">Xem bản đồ<ExternalLink className="size-4" aria-hidden="true" /></a>
              <p className="text-sm text-ink-soft">Giảng viên điểm danh trực tiếp tại lớp.</p>
            </div>
          )}
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            <button type="button" className="btn-soft" onClick={() => void learnerClassService.calendar(course.courseId).catch((e) => toast.error(getErrorMessage(e)))}>
              <Download className="size-4" aria-hidden="true" />Tải lịch học (.ics)
            </button>
            <span className="self-center text-sm text-ink-muted">Mở tệp để thêm toàn bộ buổi học vào Google Calendar, Outlook hoặc lịch điện thoại (có nhắc trước 30 phút).</span>
          </div>
        </section>

        {/* Danh sách buổi học */}
        <section aria-labelledby="sessions-h">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="sessions-h" className="text-xl font-bold">Các buổi học</h2>
            {data.requiredSessions > 0 && <p className="text-sm text-ink-soft">Đã tham dự <b className="text-ink">{data.attendedRequired}/{data.requiredSessions}</b> buổi bắt buộc · cần ít nhất {data.requiredToComplete} buổi</p>}
          </div>
          {data.requiredSessions > 0 && (
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
              <span className="block h-full rounded-full bg-success transition-[width]" style={{ width: `${pct}%` }} />
            </span>
          )}
          {data.sessions.length === 0 ? <p className="mt-4 rounded-(--radius-card) bg-surface-2 p-4 text-ink-soft">Giảng viên chưa xếp lịch các buổi học. Bạn sẽ nhận thông báo khi có lịch.</p> : (
            <ol className="mt-4 flex flex-col gap-3">
              {data.sessions.map((s) => (
                <li key={s.id} className={`flex flex-col gap-3 rounded-(--radius-card) p-4 ${s.state === 'live' ? 'bg-success-50 ring-1 ring-success/30' : 'bg-surface-2'}`}>
                  <div className="flex flex-wrap items-center gap-4">
                    {s.attended ? <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Đã tham dự" /> : <Circle className="size-5 shrink-0 text-ink-muted" aria-label="Chưa tham dự" />}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{s.title}{!s.isRequired && <span className="ml-2 text-xs font-normal text-ink-muted">(không bắt buộc)</span>}</p>
                      <p className="text-sm text-ink-soft">{formatSessionTime(s.startsAt)} · {s.durationMinutes} phút</p>
                      {s.description && <p className="mt-1 text-sm text-ink-soft">{s.description}</p>}
                    </div>
                    {s.state === 'live' && s.canJoin && (
                      <button type="button" className="btn-primary" disabled={joining === s.id} onClick={() => join(s)}>
                        {joining === s.id ? <Spinner className="size-4" /> : online ? <Video className="size-4" aria-hidden="true" /> : <MapPin className="size-4" aria-hidden="true" />}
                        {online ? 'Vào lớp' : 'Xem địa điểm'}
                      </button>
                    )}
                    {s.state === 'upcoming' && !cancelled && (
                      <a href={calendarLink(s)} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-9 px-3 text-sm" aria-label={`Thêm ${s.title} vào Google Calendar`}>
                        <CalendarPlus className="size-4" aria-hidden="true" />Thêm vào lịch
                      </a>
                    )}
                    {s.state === 'ended' && (s.recordingUrl
                      ? <a href={s.recordingUrl} target="_blank" rel="noopener noreferrer" className="btn-soft"><PlayCircle className="size-4" aria-hidden="true" />Xem bản ghi</a>
                      : <span className="text-sm text-ink-muted">{s.attended ? 'Đã tham dự' : 'Đã kết thúc'}</span>)}
                  </div>
                  {!sameLink && s.meetingUrl && s.state !== 'ended' && <RoomLink url={s.meetingUrl} id={s.meetingId ?? null} pass={s.passcode ?? null} compact />}
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* Thông tin khóa học */}
        {d && (
          <section className="flex flex-col gap-5" aria-labelledby="about-h">
            <h2 id="about-h" className="text-xl font-bold">Thông tin khóa học</h2>
            {d.shortDescription && <p className="text-ink-soft">{d.shortDescription}</p>}
            {d.outcomes.length > 0 && (
              <div>
                <h3 className="font-semibold">Bạn sẽ học được</h3>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">{d.outcomes.map((o) => <li key={o} className="flex gap-2 text-sm"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />{o}</li>)}</ul>
              </div>
            )}
            {d.requirements.length > 0 && (
              <div>
                <h3 className="font-semibold">Chuẩn bị trước khi học</h3>
                <ul className="mt-2 list-disc space-y-1 pl-6 text-sm">{d.requirements.map((r) => <li key={r}>{r}</li>)}{online && <li>Máy tính hoặc điện thoại có camera, micro và cài sẵn {platformLabel[c.platform]}</li>}</ul>
              </div>
            )}
            <div className="flex items-start gap-3 rounded-(--radius-card) bg-surface-2 p-4 text-sm">
              <Award className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
              <p>
                <b>Điều kiện nhận chứng chỉ:</b> tham dự ít nhất {reminders?.minAttendancePercent ?? 80}% số buổi bắt buộc ({data.requiredToComplete}/{data.requiredSessions} buổi)
                {course.requiredLessons > 0 && `, hoàn thành ${course.requiredLessons} bài video bắt buộc`}{course.courseQuizzes.length > 0 && ', đạt bài kiểm tra bắt buộc'} và lớp đã kết thúc.
                Chứng chỉ có mã xác minh, tải PDF trong mục Chứng chỉ.
              </p>
            </div>
          </section>
        )}

        {data.canTransfer && data.transferOptions.length > 0 && (
          <section className="flex flex-col gap-3" aria-labelledby="transfer-h">
            <h2 id="transfer-h" className="text-xl font-bold">Chuyển lớp</h2>
            <p className="text-sm text-ink-soft">Lịch không phù hợp? Chuyển sang lớp khác còn chỗ trước ngày khai giảng (không mất phí).</p>
            <ClassPicker classes={data.transferOptions} value={target} onChange={setTarget} name="transfer" />
            <button type="button" className="btn-soft self-start" disabled={!target || moving} onClick={transfer}>{moving && <Spinner className="size-4" />}Chuyển sang lớp đã chọn</button>
          </section>
        )}
      </div>

      {/* Cột phải: liên hệ, thông báo, đăng ký */}
      <aside className="flex flex-col gap-6" aria-label="Hỗ trợ và thông báo">
        <section className="card flex flex-col gap-3 p-5" aria-labelledby="contact-h">
          <h2 id="contact-h" className="font-bold">Người phụ trách lớp</h2>
          {d ? (
            <>
              <div className="flex items-center gap-3">
                <Avatar name={d.instructor.fullName} src={d.instructor.avatarUrl} size={48} />
                <div className="min-w-0">
                  <p className="font-semibold">{d.instructor.fullName}</p>
                  <p className="truncate text-sm text-ink-soft">{d.instructor.headline ?? 'Giảng viên'}</p>
                </div>
              </div>
              <MessageInstructorButton instructor={d.instructor} course={{ id: d.id, title: d.title }} label="Nhắn tin cho giảng viên" className="btn-primary w-full" />
              <Link to="/hoc-vien/tin-nhan" className="text-center text-sm font-semibold text-brand-700 hover:underline">Xem các cuộc trò chuyện</Link>
            </>
          ) : <Skeleton className="h-24" />}
          {org.data && (
            <div className="mt-2 flex flex-col gap-1.5 border-t border-line pt-3 text-sm">
              <p className="flex items-center gap-2 font-semibold"><Building2 className="size-4 text-brand-600" aria-hidden="true" />{org.data.name}</p>
              <a href={`mailto:${org.data.contactEmail}`} className="flex items-center gap-2 text-ink-soft hover:underline"><Mail className="size-4" aria-hidden="true" />{org.data.contactEmail}</a>
              {org.data.contactPhone && <a href={`tel:${org.data.contactPhone.replace(/\s/g, '')}`} className="flex items-center gap-2 text-ink-soft hover:underline"><Phone className="size-4" aria-hidden="true" />{org.data.contactPhone}</a>}
            </div>
          )}
        </section>

        <section className="card flex flex-col gap-3 p-5" aria-labelledby="notice-h">
          <h2 id="notice-h" className="flex items-center gap-2 font-bold"><Bell className="size-4 text-brand-600" aria-hidden="true" />Thông báo của lớp</h2>
          {reminders && (
            <p className="text-xs text-ink-muted">Bạn được nhắc trước {reminders.reminderHoursBefore} giờ (thông báo và email) và trước {reminders.soonReminderMinutes} phút mỗi buổi học; đổi lịch học cũng được thông báo ngay.</p>
          )}
          {(data.notices ?? []).length === 0 ? <p className="text-sm text-ink-soft">Chưa có thông báo nào.</p> : (
            <ul className="flex flex-col gap-3">
              {data.notices!.map((n, i) => (
                <li key={i} className="border-l-2 border-brand-200 pl-3">
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="text-sm text-ink-soft">{n.message}</p>
                  <p className="text-xs text-ink-muted">{formatRelative(n.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {data.enrollment && (
          <section className="card flex flex-col gap-2 p-5 text-sm" aria-labelledby="enroll-h">
            <h2 id="enroll-h" className="flex items-center gap-2 font-bold"><Receipt className="size-4 text-brand-600" aria-hidden="true" />Đăng ký của bạn</h2>
            <p>Lớp: <b>{c.name}</b></p>
            <p>Ghi danh: {formatDateTime(data.enrollment.enrolledAt)} ({data.enrollment.source})</p>
            {data.enrollment.paidAmount !== null && <p>Đã thanh toán: <b>{formatPrice(data.enrollment.paidAmount, 'Miễn phí')}</b></p>}
            {data.enrollment.orderId && <Link to={`/don-hang/${data.enrollment.orderId}`} className="font-semibold text-brand-700 hover:underline">Xem đơn hàng {data.enrollment.orderCode}</Link>}
            <div className="mt-2 rounded-lg bg-surface-2 p-3 text-xs text-ink-soft">
              <p><b>Chuyển lớp:</b> miễn phí trước ngày khai giảng nếu lớp khác còn chỗ.</p>
              <p className="mt-1"><b>Lớp bị hủy</b> (không đủ học viên tối thiểu): EduViet tự tạo yêu cầu hoàn tiền, hoặc bạn chuyển sang lớp khác.</p>
              <p className="mt-1">Gặp sự cố khi vào lớp? Bấm "Báo sự cố" ở đầu trang.</p>
            </div>
          </section>
        )}
      </aside>
    </div>
  )
}

function RoomLink({ url, id, pass, compact = false }: { url: string; id?: string | null; pass?: string | null; compact?: boolean }) {
  return (
    <div className={`flex flex-col gap-2 ${compact ? 'rounded-lg bg-white p-3 text-sm' : ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        <a href={url} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate font-semibold text-brand-700 underline">{url}</a>
        <button type="button" className="btn-ghost min-h-8 px-2 text-sm" onClick={() => copy(url, 'link phòng học')} aria-label="Sao chép link phòng học"><Copy className="size-4" aria-hidden="true" />Sao chép</button>
      </div>
      {(id || pass) && (
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {id && <span>Mã phòng: <b className="tabular-nums">{id}</b> <button type="button" className="text-brand-700 underline" onClick={() => copy(id, 'mã phòng')}>sao chép</button></span>}
          {pass && <span>Mật khẩu: <b>{pass}</b> <button type="button" className="text-brand-700 underline" onClick={() => copy(pass, 'mật khẩu')}>sao chép</button></span>}
        </p>
      )}
    </div>
  )
}
