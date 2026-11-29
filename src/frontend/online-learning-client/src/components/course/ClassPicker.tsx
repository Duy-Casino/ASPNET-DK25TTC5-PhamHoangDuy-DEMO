import { useId } from 'react'
import { CalendarDays, MapPin, MonitorPlay, Users } from 'lucide-react'
import type { ClassSummary } from '../../types/api'
import { classStatusLabel, classStatusStyle, platformLabel } from '../../services/classApi'

const day = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })

/** Thông tin một lớp: lịch, nền tảng, sĩ số, trạng thái; dùng trong chọn lớp và danh sách lịch khai giảng. */
export function ClassInfo({ c, compact = false }: { c: ClassSummary; compact?: boolean }) {
  const fill = Math.min(100, Math.round((c.seatsTaken / c.capacity) * 100))
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{c.name}</span>
        <span className={`rounded-(--radius-control) px-2 py-0.5 text-xs font-semibold ${classStatusStyle[c.status]}`}>{classStatusLabel[c.status]}</span>
      </span>
      <span className="flex items-center gap-1.5 text-sm text-ink-soft"><CalendarDays className="size-4 shrink-0" aria-hidden="true" />Khai giảng {day(c.startDate)} · {c.sessionCount} buổi</span>
      {c.scheduleNote && <span className="text-sm text-ink-soft">{c.scheduleNote}</span>}
      <span className="flex items-center gap-1.5 text-sm text-ink-soft">
        {c.platform === 'InPerson'
          ? <><MapPin className="size-4 shrink-0" aria-hidden="true" />{c.location}</>
          : <><MonitorPlay className="size-4 shrink-0" aria-hidden="true" />Học qua {platformLabel[c.platform]}</>}
      </span>
      {!compact && <span className="text-sm text-ink-muted">Hạn đăng ký {day(c.registrationDeadline)} · mở lớp khi đủ {c.minStudents} học viên{c.runIfBelowMinimum ? ' hoặc đến ngày khai giảng' : ''}</span>}
      <span className="flex items-center gap-2 text-sm">
        <Users className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
        <span className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-3" aria-hidden="true"><span className="block h-full rounded-full bg-brand-600" style={{ width: `${fill}%` }} /></span>
        <span className={c.seatsLeft <= 3 && c.seatsLeft > 0 ? 'font-semibold text-accent-700' : 'text-ink-soft'}>
          {c.seatsLeft > 0 ? `Còn ${c.seatsLeft}/${c.capacity} chỗ` : 'Đã đủ sĩ số'}
        </span>
      </span>
    </span>
  )
}

/** Chọn lớp khi đăng ký khóa học theo lớp. Lớp hết chỗ, hết hạn đăng ký thì không chọn được. */
export function ClassPicker({ classes, value, onChange, name }: { classes: ClassSummary[]; value: string | null; onChange: (id: string) => void; name: string }) {
  // Tên nhóm radio riêng cho từng bản (trang có thể hiện 2 thẻ mua hàng cùng lúc)
  const groupName = `${name}-${useId()}`
  if (classes.length === 0) return <p className="rounded-(--radius-card) bg-surface-2 p-4 text-sm text-ink-soft">Hiện chưa có lớp nào mở đăng ký. Thêm vào yêu thích để nhận tin khi có lớp mới.</p>
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-semibold">Chọn lớp học</legend>
      {classes.map((c) => (
        <label key={c.id} className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors ${!c.isRegistrationOpen ? 'cursor-not-allowed border-line opacity-60'
          : value === c.id ? 'border-brand-600 bg-brand-50' : 'border-line hover:bg-surface-2'}`}>
          <input type="radio" name={groupName} className="mt-1 size-4 accent-brand-600" checked={value === c.id} disabled={!c.isRegistrationOpen} onChange={() => onChange(c.id)} />
          <ClassInfo c={c} compact />
        </label>
      ))}
    </fieldset>
  )
}
