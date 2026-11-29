import { useState, type FormEvent } from 'react'
import { CalendarPlus, CheckCircle2, Megaphone, ClipboardCheck, Pencil, Plus, Repeat, Trash2, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { ClassInfo } from '../../components/course/ClassPicker'
import { DataTable, Modal, Panel, SelectField, Toggle } from '../../components/dashboard'
import { Avatar, EmptyState, ErrorState, Field, Skeleton, Spinner, TextArea } from '../../components/ui'
import { useAsync } from '../../hooks/useAsync'
import { getErrorMessage, getFieldErrors } from '../../services/apiClient'
import {
  formatSessionTime, instructorClassService, platformLabel,
  type ClassInput, type InstructorClass, type InstructorSession, type SessionInput,
} from '../../services/classApi'
import type { MeetingPlatform } from '../../types/api'
import type { CourseEdit } from '../../types/dashboard'

/** Giá trị cho ô datetime-local theo giờ máy người dùng và ngược lại. */
const toLocal = (iso: string | null | undefined) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const fromLocal = (v: string) => new Date(v).toISOString()
const plusDays = (days: number, hour = 19, minute = 30) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}
const weekdayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

/**
 * Lớp học của khóa không phải tự học: tạo lớp (sĩ số, tối thiểu, hạn đăng ký, nền tảng), lịch các buổi học kèm link phòng học,
 * điểm danh và mở/hủy lớp. Học viên chỉ thấy link phòng học trong khung giờ vào lớp.
 */
export default function ClassesTab({ course }: { course: CourseEdit }) {
  const { data, loading, error, reload } = useAsync(() => instructorClassService.list(course.id), [course.id])
  const [editing, setEditing] = useState<InstructorClass | 'new' | null>(null)
  const [sessionFor, setSessionFor] = useState<{ cls: InstructorClass; session: InstructorSession | null } | null>(null)
  const [generateFor, setGenerateFor] = useState<InstructorClass | null>(null)
  const [rosterFor, setRosterFor] = useState<InstructorClass | null>(null)
  const [cancelFor, setCancelFor] = useState<InstructorClass | null>(null)
  const [announceFor, setAnnounceFor] = useState<InstructorClass | null>(null)

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn()
      toast.success(ok)
      reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  if (error) return <ErrorState message={error} onRetry={reload} />
  if (loading || !data) return <Skeleton className="h-64" />

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-ink-soft">
          Mỗi lớp giới hạn sĩ số. Lớp tự <b>xác nhận mở</b> khi đủ số học viên tối thiểu; đến hạn đăng ký mà chưa đủ thì lớp vẫn mở hoặc bị hủy (tạo yêu cầu hoàn tiền) theo lựa chọn của bạn.
        </p>
        <button type="button" className="btn-primary" onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden="true" />Tạo lớp mới</button>
      </div>

      {data.length === 0 ? (
        <EmptyState title="Chưa có lớp học" action={<button type="button" className="btn-primary" onClick={() => setEditing('new')}>Tạo lớp đầu tiên</button>}>
          Khóa học theo lớp cần ít nhất một lớp trước khi gửi duyệt.
        </EmptyState>
      ) : data.map((cls) => {
        const s = cls.summary
        const closed = s.status === 'Cancelled' || s.status === 'Completed'
        return (
          <Panel key={s.id}>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
              <ClassInfo c={s} />
              <div className="flex flex-wrap gap-2 lg:justify-end">
                {!closed && <button type="button" className="btn-soft min-h-9 px-3 text-sm" onClick={() => setEditing(cls)}><Pencil className="size-4" aria-hidden="true" />Sửa lớp</button>}
                {s.status === 'Open' && (
                  <button type="button" className="btn-soft min-h-9 px-3 text-sm"
                    onClick={() => window.confirm(`Xác nhận mở lớp "${s.name}" ngay (dù chưa đủ ${s.minStudents} học viên)?`) && run(() => instructorClassService.confirm(s.id), 'Đã xác nhận mở lớp')}>
                    <CheckCircle2 className="size-4" aria-hidden="true" />Xác nhận mở lớp
                  </button>
                )}
                <button type="button" className="btn-soft min-h-9 px-3 text-sm" onClick={() => setRosterFor(cls)}>
                  <ClipboardCheck className="size-4" aria-hidden="true" />Học viên ({cls.students.length})
                </button>
                {!closed && <button type="button" className="btn-ghost min-h-9 px-3 text-sm text-danger" onClick={() => setCancelFor(cls)}><XCircle className="size-4" aria-hidden="true" />Hủy lớp</button>}
              </div>
            </div>
            {cls.cancelReason && <p className="mt-3 rounded-lg bg-danger-50 p-3 text-sm text-danger">Lý do hủy: {cls.cancelReason}</p>}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold">Lịch học ({cls.sessions.length} buổi)</h3>
              {s.status !== 'Cancelled' && (
                <div className="flex gap-2">
                  <button type="button" className="btn-soft min-h-9 px-3 text-sm" onClick={() => setSessionFor({ cls, session: null })}><CalendarPlus className="size-4" aria-hidden="true" />Thêm buổi</button>
                  <button type="button" className="btn-soft min-h-9 px-3 text-sm" onClick={() => setGenerateFor(cls)}><Repeat className="size-4" aria-hidden="true" />Tạo nhiều buổi</button>
                  <button type="button" className="btn-soft min-h-9 px-3 text-sm" disabled={cls.students.length === 0} title={cls.students.length === 0 ? 'Lớp chưa có học viên' : undefined} onClick={() => setAnnounceFor(cls)}><Megaphone className="size-4" aria-hidden="true" />Gửi thông báo cho lớp</button>
                </div>
              )}
            </div>
            {cls.sessions.length === 0 ? <p className="mt-3 text-sm text-ink-muted">Chưa có buổi học. Dùng "Tạo nhiều buổi" để xếp lịch theo tuần.</p> : (
              <div className="mt-3">
                <DataTable minWidth={760} head={<><th>Buổi học</th><th>Thời gian</th><th>Phòng học</th><th className="text-right">Điểm danh</th><th /></>}>
                  {cls.sessions.map((x) => (
                    <tr key={x.id}>
                      <td><p className="font-medium">{x.title}</p>{!x.isRequired && <p className="text-xs text-ink-muted">Không bắt buộc</p>}</td>
                      <td className="text-sm">{formatSessionTime(x.startsAt)}<span className="block text-ink-muted">{x.durationMinutes} phút{x.reminderSent && ' · đã nhắc lịch'}</span></td>
                      <td className="max-w-56 text-sm">
                        {s.platform === 'InPerson' ? s.location : x.meetingUrl
                          ? <a href={x.meetingUrl} target="_blank" rel="noopener noreferrer" className="block truncate text-brand-700 underline">{x.meetingUrl}</a>
                          : <span className="text-warning">Chưa có link</span>}
                        {x.recordingUrl && <span className="block text-success">Đã có bản ghi</span>}
                      </td>
                      <td className="text-right tabular-nums">{x.attendedCount}/{cls.students.length}</td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button type="button" className="rounded-full p-2 hover:bg-surface-2" aria-label={`Sửa ${x.title}`} onClick={() => setSessionFor({ cls, session: x })}><Pencil className="size-4" /></button>
                          <button type="button" className="rounded-full p-2 text-danger hover:bg-danger-50" aria-label={`Xóa ${x.title}`}
                            onClick={() => window.confirm(`Xóa "${x.title}"?`) && run(() => instructorClassService.deleteSession(x.id), 'Đã xóa buổi học')}><Trash2 className="size-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </DataTable>
              </div>
            )}
          </Panel>
        )
      })}

      {editing && <ClassModal course={course} cls={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
      {sessionFor && <SessionModal cls={sessionFor.cls} session={sessionFor.session} onClose={() => setSessionFor(null)} onSaved={() => { setSessionFor(null); reload() }} />}
      {generateFor && <GenerateModal cls={generateFor} onClose={() => setGenerateFor(null)} onSaved={() => { setGenerateFor(null); reload() }} />}
      {rosterFor && <RosterModal cls={data.find((c) => c.summary.id === rosterFor.summary.id) ?? rosterFor} onClose={() => setRosterFor(null)} onChanged={reload} />}
      {announceFor && <AnnounceModal cls={announceFor} onClose={() => setAnnounceFor(null)} />}
      {cancelFor && <CancelModal cls={cancelFor} onClose={() => setCancelFor(null)} onDone={() => { setCancelFor(null); reload() }} />}
    </div>
  )
}

function ClassModal({ course, cls, onClose, onSaved }: { course: CourseEdit; cls: InstructorClass | null; onClose: () => void; onSaved: () => void }) {
  const s = cls?.summary
  const inPersonOnly = course.deliveryMode === 'InPerson'
  const [f, setF] = useState({
    name: s?.name ?? '', scheduleNote: s?.scheduleNote ?? '', startDate: toLocal(s?.startDate ?? plusDays(14)), endDate: toLocal(s?.endDate ?? plusDays(60)),
    registrationDeadline: toLocal(s?.registrationDeadline ?? plusDays(12, 23, 59)), capacity: String(s?.capacity ?? 30), minStudents: String(s?.minStudents ?? 10),
    runIfBelowMinimum: s?.runIfBelowMinimum ?? true, platform: (s?.platform ?? (inPersonOnly ? 'InPerson' : 'Zoom')) as MeetingPlatform, location: s?.location ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    const input: ClassInput = {
      name: f.name.trim(), scheduleNote: f.scheduleNote.trim() || null, startDate: fromLocal(f.startDate), endDate: fromLocal(f.endDate),
      registrationDeadline: fromLocal(f.registrationDeadline), capacity: Number(f.capacity), minStudents: Number(f.minStudents),
      runIfBelowMinimum: f.runIfBelowMinimum, platform: f.platform, location: f.location.trim() || null,
    }
    try {
      if (cls) await instructorClassService.update(cls.summary.id, input)
      else await instructorClassService.create(course.id, input)
      toast.success(cls ? 'Đã lưu lớp học' : 'Đã tạo lớp học')
      onSaved()
    } catch (err) {
      setErrors(getFieldErrors(err))
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const platforms: MeetingPlatform[] = inPersonOnly ? ['InPerson'] : ['Zoom', 'GoogleMeet', 'MicrosoftTeams', 'Other']
  return (
    <Modal title={cls ? `Sửa lớp: ${cls.summary.name}` : 'Tạo lớp mới'} onClose={onClose} wide>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tên lớp" value={f.name} onChange={set('name')} error={errors.name} maxLength={150} placeholder="K01 – Tối thứ 3, 5" />
          <Field label="Mô tả lịch học" value={f.scheduleNote} onChange={set('scheduleNote')} maxLength={300} placeholder="19:30–21:00 thứ 3 và thứ 5" />
          <Field label="Ngày khai giảng" type="datetime-local" value={f.startDate} onChange={set('startDate')} error={errors.startDate} />
          <Field label="Ngày kết thúc" type="datetime-local" value={f.endDate} onChange={set('endDate')} error={errors.endDate} />
          <Field label="Hạn đăng ký" type="datetime-local" value={f.registrationDeadline} onChange={set('registrationDeadline')} error={errors.registrationDeadline} hint="Hết hạn này lớp được mở hoặc hủy." />
          <SelectField label="Nền tảng học" value={f.platform} onChange={(v) => setF((x) => ({ ...x, platform: v as MeetingPlatform }))}>
            {platforms.map((p) => <option key={p} value={p}>{platformLabel[p]}</option>)}
          </SelectField>
          <Field label="Sĩ số tối đa" type="number" min={1} max={1000} value={f.capacity} onChange={set('capacity')} error={errors.capacity} />
          <Field label="Số học viên tối thiểu để mở lớp" type="number" min={1} value={f.minStudents} onChange={set('minStudents')} error={errors.minStudents} />
        </div>
        {f.platform === 'InPerson' && <Field label="Địa điểm học" value={f.location} onChange={set('location')} error={errors.location} maxLength={300} placeholder="Phòng 201, 45 Phạm Thái Bường, TP. Vĩnh Long" />}
        <Toggle checked={f.runIfBelowMinimum} onChange={(v) => setF((x) => ({ ...x, runIfBelowMinimum: v }))}
          label="Đến hạn đăng ký mà chưa đủ số tối thiểu vẫn mở lớp đúng lịch (tắt: hủy lớp và tạo yêu cầu hoàn tiền)" />
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-ghost" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn-primary" disabled={saving}>{saving && <Spinner className="size-4" />}{cls ? 'Lưu lớp' : 'Tạo lớp'}</button>
        </div>
      </form>
    </Modal>
  )
}

function SessionModal({ cls, session, onClose, onSaved }: { cls: InstructorClass; session: InstructorSession | null; onClose: () => void; onSaved: () => void }) {
  const last = cls.sessions.at(-1)
  const [f, setF] = useState({
    title: session?.title ?? `Buổi ${cls.sessions.length + 1}`, description: session?.description ?? '',
    startsAt: toLocal(session?.startsAt ?? cls.summary.startDate), durationMinutes: String(session?.durationMinutes ?? 90),
    meetingUrl: session?.meetingUrl ?? last?.meetingUrl ?? '', meetingId: session?.meetingId ?? last?.meetingId ?? '', passcode: session?.passcode ?? last?.passcode ?? '',
    recordingUrl: session?.recordingUrl ?? '', isRequired: session?.isRequired ?? true,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const online = cls.summary.platform !== 'InPerson'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    const input: SessionInput = {
      title: f.title.trim(), description: f.description.trim() || null, startsAt: fromLocal(f.startsAt), durationMinutes: Number(f.durationMinutes),
      meetingUrl: f.meetingUrl.trim() || null, meetingId: f.meetingId.trim() || null, passcode: f.passcode.trim() || null,
      recordingUrl: f.recordingUrl.trim() || null, isRequired: f.isRequired,
    }
    try {
      if (session) await instructorClassService.updateSession(session.id, input)
      else await instructorClassService.addSession(cls.summary.id, input)
      toast.success('Đã lưu buổi học')
      onSaved()
    } catch (err) {
      setErrors(getFieldErrors(err))
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={session ? `Sửa: ${session.title}` : `Thêm buổi học · ${cls.summary.name}`} onClose={onClose} wide>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-[1fr_220px_140px]">
          <Field label="Tên buổi" value={f.title} onChange={set('title')} error={errors.title} maxLength={200} />
          <Field label="Bắt đầu" type="datetime-local" value={f.startsAt} onChange={set('startsAt')} error={errors.startsAt} />
          <Field label="Thời lượng (phút)" type="number" min={15} max={600} value={f.durationMinutes} onChange={set('durationMinutes')} error={errors.durationMinutes} />
        </div>
        <TextArea label="Nội dung buổi học (không bắt buộc)" rows={2} maxLength={1000} value={f.description} onChange={set('description')} />
        {online && (
          <div className="grid gap-4 sm:grid-cols-[1fr_180px_140px]">
            <Field label={`Link phòng học ${platformLabel[cls.summary.platform]}`} type="url" placeholder="https://" value={f.meetingUrl} onChange={set('meetingUrl')} error={errors.meetingUrl} />
            <Field label="Mã phòng (ID)" value={f.meetingId} onChange={set('meetingId')} maxLength={100} />
            <Field label="Mật khẩu" value={f.passcode} onChange={set('passcode')} maxLength={50} />
          </div>
        )}
        <Field label="Link bản ghi buổi học (sau buổi học)" type="url" placeholder="https://" value={f.recordingUrl} onChange={set('recordingUrl')} error={errors.recordingUrl} />
        <Toggle checked={f.isRequired} onChange={(v) => setF((x) => ({ ...x, isRequired: v }))} label="Buổi bắt buộc (tính vào điều kiện hoàn thành)" />
        <p className="text-sm text-ink-muted">Học viên chỉ thấy link phòng học trong khung giờ vào lớp (15 phút trước đến 15 phút sau buổi học). Đổi giờ học thì học viên được thông báo.</p>
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-ghost" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn-primary" disabled={saving}>{saving && <Spinner className="size-4" />}Lưu buổi học</button>
        </div>
      </form>
    </Modal>
  )
}

function GenerateModal({ cls, onClose, onSaved }: { cls: InstructorClass; onClose: () => void; onSaved: () => void }) {
  const last = cls.sessions.at(-1)
  const [f, setF] = useState({
    firstStartsAt: toLocal(cls.summary.startDate), count: '12', durationMinutes: '90', titlePrefix: 'Buổi',
    meetingUrl: last?.meetingUrl ?? '', meetingId: last?.meetingId ?? '', passcode: last?.passcode ?? '',
  })
  const [days, setDays] = useState<number[]>(() => [new Date(cls.summary.startDate).getDay()])
  const [saving, setSaving] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const r = await instructorClassService.generate(cls.summary.id, {
        firstStartsAt: fromLocal(f.firstStartsAt), count: Number(f.count), weekdays: days, durationMinutes: Number(f.durationMinutes),
        titlePrefix: f.titlePrefix.trim(), meetingUrl: f.meetingUrl.trim() || null, meetingId: f.meetingId.trim() || null, passcode: f.passcode.trim() || null,
      })
      toast.success(`Đã tạo ${r.created} buổi học`)
      onSaved()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={`Tạo nhiều buổi · ${cls.summary.name}`} onClose={onClose} wide>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Buổi đầu tiên (ngày và giờ học)" type="datetime-local" value={f.firstStartsAt} onChange={set('firstStartsAt')} />
          <Field label="Số buổi" type="number" min={1} max={60} value={f.count} onChange={set('count')} />
          <Field label="Thời lượng mỗi buổi (phút)" type="number" min={15} max={600} value={f.durationMinutes} onChange={set('durationMinutes')} />
        </div>
        <fieldset>
          <legend className="mb-2 font-semibold">Học vào các ngày</legend>
          <div className="flex flex-wrap gap-2">
            {weekdayNames.map((n, i) => (
              <label key={n} className={`flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${days.includes(i) ? 'bg-brand-600 text-white' : 'bg-surface-2'}`}>
                <input type="checkbox" className="sr-only" checked={days.includes(i)} onChange={() => setDays((d) => d.includes(i) ? d.filter((x) => x !== i) : [...d, i])} />{n}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Tên buổi (đánh số tự động)" value={f.titlePrefix} onChange={set('titlePrefix')} maxLength={150} />
        {cls.summary.platform !== 'InPerson' && (
          <div className="grid gap-4 sm:grid-cols-[1fr_180px_140px]">
            <Field label="Link phòng học dùng chung" type="url" placeholder="https://" value={f.meetingUrl} onChange={set('meetingUrl')} />
            <Field label="Mã phòng (ID)" value={f.meetingId} onChange={set('meetingId')} />
            <Field label="Mật khẩu" value={f.passcode} onChange={set('passcode')} />
          </div>
        )}
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-ghost" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn-primary" disabled={saving || days.length === 0}>{saving && <Spinner className="size-4" />}Tạo các buổi học</button>
        </div>
      </form>
    </Modal>
  )
}

function RosterModal({ cls, onClose, onChanged }: { cls: InstructorClass; onClose: () => void; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const now = Date.now()
  const markable = cls.sessions.filter((s) => new Date(s.startsAt).getTime() <= now + 15 * 60000)
  const toggle = async (sessionId: string, enrollmentId: string, present: boolean) => {
    setBusy(`${sessionId}-${enrollmentId}`)
    try {
      await instructorClassService.attendance(sessionId, enrollmentId, present)
      onChanged()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }
  const required = cls.sessions.filter((s) => s.isRequired).length
  return (
    <Modal title={`Học viên và điểm danh · ${cls.summary.name}`} onClose={onClose} wide>
      {cls.students.length === 0 ? <EmptyState title="Chưa có học viên đăng ký" /> : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink-soft">Học viên bấm "Vào lớp" được điểm danh tự động. Đánh dấu tay cho học viên học trực tiếp hoặc vào lớp bằng link khác.</p>
          <DataTable minWidth={420 + markable.length * 70} head={<><th>Học viên</th><th className="text-right">Đã dự</th>{markable.map((s) => <th key={s.id} className="text-center text-xs" title={formatSessionTime(s.startsAt)}>{s.title}</th>)}</>}>
            {cls.students.map((st) => (
              <tr key={st.enrollmentId}>
                <td><div className="flex items-center gap-2"><Avatar name={st.fullName} src={st.avatarUrl} size={32} /><span className="min-w-0"><span className="block font-medium">{st.fullName}</span><span className="block truncate text-xs text-ink-muted">{st.email}</span></span></div></td>
                <td className="text-right tabular-nums">{st.attendedRequired}/{required}</td>
                {markable.map((s) => {
                  const present = st.attendedSessionIds.includes(s.id)
                  return (
                    <td key={s.id} className="text-center">
                      <input type="checkbox" className="size-4 accent-brand-600" checked={present} disabled={busy === `${s.id}-${st.enrollmentId}`}
                        aria-label={`${st.fullName} có mặt ${s.title}`} onChange={() => toggle(s.id, st.enrollmentId, !present)} />
                    </td>
                  )
                })}
              </tr>
            ))}
          </DataTable>
          {markable.length === 0 && <p className="text-sm text-ink-muted">Chưa có buổi nào đến giờ học để điểm danh.</p>}
        </div>
      )}
    </Modal>
  )
}

function CancelModal({ cls, onClose, onDone }: { cls: InstructorClass; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (reason.trim().length < 5) { toast.error('Ghi lý do hủy lớp (ít nhất 5 ký tự).'); return }
    setSaving(true)
    try {
      await instructorClassService.cancel(cls.summary.id, reason.trim())
      toast.success('Đã hủy lớp')
      onDone()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal title={`Hủy lớp: ${cls.summary.name}`} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <p className="text-ink-soft">{cls.students.length} học viên sẽ nhận thông báo. Học viên đã thanh toán được tạo yêu cầu hoàn tiền tự động, hoặc tự chuyển sang lớp khác còn chỗ.</p>
        <TextArea label="Lý do (học viên sẽ thấy)" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-ghost" onClick={onClose}>Không hủy</button>
          <button type="submit" className="btn bg-danger text-white hover:opacity-90" disabled={saving}>{saving && <Spinner className="size-4" />}Hủy lớp</button>
        </div>
      </form>
    </Modal>
  )
}

function AnnounceModal({ cls, onClose }: { cls: InstructorClass; onClose: () => void }) {
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [sendEmail, setSendEmail] = useState(true)
  const [saving, setSaving] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (title.trim().length < 3) { toast.error('Nhập tiêu đề thông báo.'); return }
    if (message.trim().length < 5) { toast.error('Nhập nội dung thông báo (ít nhất 5 ký tự).'); return }
    setSaving(true)
    try {
      const r = await instructorClassService.announce(cls.summary.id, title.trim(), message.trim(), sendEmail)
      toast.success(`Đã gửi thông báo tới ${r.recipients} học viên`)
      onClose()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal title={`Gửi thông báo cho lớp · ${cls.summary.name}`} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <p className="text-ink-soft">{cls.students.length} học viên sẽ thấy thông báo trên trang Lịch học và trong chuông thông báo.</p>
        <Field label="Tiêu đề" maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ví dụ: Đổi phòng Zoom buổi 3" />
        <TextArea label="Nội dung" rows={4} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />
        <Toggle checked={sendEmail} onChange={setSendEmail} label="Gửi kèm email cho học viên" />
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-ghost" onClick={onClose}>Đóng</button>
          <button type="submit" className="btn-primary" disabled={saving}>{saving && <Spinner className="size-4" />}Gửi thông báo</button>
        </div>
      </form>
    </Modal>
  )
}
