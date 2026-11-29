import { useState } from 'react'
import { CalendarClock, CheckCircle2, Circle, ExternalLink, MapPin, PlayCircle, Video } from 'lucide-react'
import { toast } from 'sonner'
import { ClassInfo, ClassPicker } from '../../components/course/ClassPicker'
import { ErrorState, Skeleton, Spinner } from '../../components/ui'
import { useAsync, useDocumentTitle } from '../../hooks/useAsync'
import { getErrorMessage } from '../../services/apiClient'
import { formatSessionTime, learnerClassService, platformLabel, type JoinInfo, type LearnerSession } from '../../services/classApi'
import { useLearn } from './LearnPage'

/**
 * Lịch học của lớp: các buổi học, nút "Vào lớp" (mở 15 phút trước giờ học, tự điểm danh), bản ghi sau buổi học,
 * tiến độ điểm danh và chuyển sang lớp khác khi lớp chưa khai giảng hoặc bị hủy.
 */
export default function ClassSchedule() {
  const { course, refresh } = useLearn()
  useDocumentTitle(`Lịch học · ${course.title}`)
  const { data, loading, error, reload, status } = useAsync(() => learnerClassService.mine(course.courseId), [course.courseId])
  const [joining, setJoining] = useState<string | null>(null)
  const [joined, setJoined] = useState<{ session: LearnerSession; info: JoinInfo } | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [moving, setMoving] = useState(false)

  if (course.isPreviewMode) return <div className="mx-auto max-w-3xl p-8"><p className="bg-sun-100 p-6">Chế độ xem trước không có lịch học. Quản lý lớp tại trang soạn khóa học, mục "Lớp học".</p></div>
  if (status === 404) return <div className="mx-auto max-w-3xl p-8"><ErrorState message={error ?? 'Bạn chưa được xếp lớp.'} /></div>
  if (error) return <div className="p-6 sm:p-10"><ErrorState message={error} onRetry={reload} /></div>
  if (loading || !data) return <div className="p-6 sm:p-10"><Skeleton className="h-64 max-w-3xl" /></div>

  const c = data.class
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

  const pct = data.requiredSessions === 0 ? 0 : Math.round((data.attendedRequired / data.requiredSessions) * 100)
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-8 sm:px-8 sm:py-10">
      <header className="flex flex-col gap-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-brand-700"><CalendarClock className="size-4" aria-hidden="true" />Lịch học</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{course.title}</h1>
        <div className="card flex p-5"><ClassInfo c={c} /></div>
        {c.status === 'Cancelled' && (
          <p className="rounded-(--radius-card) bg-danger-50 p-4 text-danger" role="alert">
            Lớp này đã bị hủy. EduViet đã tạo yêu cầu hoàn tiền cho bạn; hoặc bạn có thể chuyển sang lớp khác bên dưới.
          </p>
        )}
        {data.requiredSessions > 0 && (
          <div>
            <p className="text-sm text-ink-soft">
              Đã tham dự <b className="text-ink">{data.attendedRequired}/{data.requiredSessions}</b> buổi bắt buộc · cần ít nhất {data.requiredToComplete} buổi để hoàn thành khóa học
            </p>
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
              <span className="block h-full rounded-full bg-success transition-[width]" style={{ width: `${pct}%` }} />
            </span>
          </div>
        )}
      </header>

      {joined && (
        <section className="rounded-(--radius-card) bg-brand-50 p-5" aria-live="polite" aria-labelledby="joined-h">
          <h2 id="joined-h" className="font-semibold">{joined.session.title}</h2>
          {joined.info.platform === 'InPerson'
            ? <p className="mt-1 flex items-center gap-2"><MapPin className="size-4" aria-hidden="true" />{joined.info.location}</p>
            : (
              <div className="mt-2 flex flex-col gap-1 text-sm">
                <p>Phòng học {platformLabel[joined.info.platform]} đã mở trong tab mới. Nếu trình duyệt chặn, bấm liên kết bên dưới.</p>
                {joined.info.meetingUrl && <a href={joined.info.meetingUrl} target="_blank" rel="noopener noreferrer" className="flex w-fit items-center gap-1.5 font-semibold text-brand-700 underline">Mở phòng học<ExternalLink className="size-4" aria-hidden="true" /></a>}
                {joined.info.meetingId && <p>Mã phòng: <b className="tabular-nums">{joined.info.meetingId}</b></p>}
                {joined.info.passcode && <p>Mật khẩu: <b>{joined.info.passcode}</b></p>}
              </div>
            )}
        </section>
      )}

      <section aria-labelledby="sessions-h">
        <h2 id="sessions-h" className="text-xl font-bold">Các buổi học</h2>
        {data.sessions.length === 0 ? <p className="mt-4 rounded-(--radius-card) bg-surface-2 p-4 text-ink-soft">Giảng viên chưa xếp lịch các buổi học. Bạn sẽ nhận thông báo khi có lịch.</p> : (
          <ol className="mt-4 flex flex-col gap-3">
            {data.sessions.map((s) => (
              <li key={s.id} className={`flex flex-wrap items-center gap-4 rounded-(--radius-card) p-4 ${s.state === 'live' ? 'bg-success-50 ring-1 ring-success/30' : 'bg-surface-2'}`}>
                {s.attended
                  ? <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Đã tham dự" />
                  : <Circle className="size-5 shrink-0 text-ink-muted" aria-label="Chưa tham dự" />}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{s.title}{!s.isRequired && <span className="ml-2 text-xs font-normal text-ink-muted">(không bắt buộc)</span>}</p>
                  <p className="text-sm text-ink-soft">{formatSessionTime(s.startsAt)} · {s.durationMinutes} phút</p>
                  {s.description && <p className="mt-1 text-sm text-ink-soft">{s.description}</p>}
                </div>
                {s.state === 'live' && s.canJoin && (
                  <button type="button" className="btn-primary" disabled={joining === s.id} onClick={() => join(s)}>
                    {joining === s.id ? <Spinner className="size-4" /> : c.platform === 'InPerson' ? <MapPin className="size-4" aria-hidden="true" /> : <Video className="size-4" aria-hidden="true" />}
                    {c.platform === 'InPerson' ? 'Xem địa điểm' : 'Vào lớp'}
                  </button>
                )}
                {s.state === 'upcoming' && <span className="text-sm text-ink-muted">Mở 15 phút trước giờ học</span>}
                {s.state === 'ended' && (s.recordingUrl
                  ? <a href={s.recordingUrl} target="_blank" rel="noopener noreferrer" className="btn-soft"><PlayCircle className="size-4" aria-hidden="true" />Xem bản ghi</a>
                  : <span className="text-sm text-ink-muted">Đã kết thúc</span>)}
              </li>
            ))}
          </ol>
        )}
      </section>

      {data.canTransfer && data.transferOptions.length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="transfer-h">
          <h2 id="transfer-h" className="text-xl font-bold">Chuyển lớp</h2>
          <p className="text-sm text-ink-soft">Lịch không phù hợp? Chuyển sang lớp khác còn chỗ trước ngày khai giảng (không mất phí).</p>
          <ClassPicker classes={data.transferOptions} value={target} onChange={setTarget} name="transfer" />
          <button type="button" className="btn-soft self-start" disabled={!target || moving} onClick={transfer}>{moving && <Spinner className="size-4" />}Chuyển sang lớp đã chọn</button>
        </section>
      )}
    </div>
  )
}
