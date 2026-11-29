import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Info, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { DataTable, Modal, PageHeader, Panel, SelectField, StatCard, Toggle } from '../../components/dashboard'
import { FileUpload } from '../../components/upload/FileUpload'
import { EmptyState, ErrorState, Field, Skeleton, Spinner } from '../../components/ui'
import { useAsync, useDocumentTitle } from '../../hooks/useAsync'
import {
  adminAdService, adPlacementHint, adPlacementLabel, adStateLabel, adStateStyle, type AdPlacement, type AdminAd, type SaveAdInput,
} from '../../services/adApi'
import { getErrorMessage, getFieldErrors } from '../../services/apiClient'
import { formatDateTime, formatNumber } from '../../utils/format'

const placements = Object.keys(adPlacementLabel) as AdPlacement[]

/** Ô datetime-local ↔ ISO UTC. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null)

/** Quản lý banner quảng cáo của nhãn hàng, đối tác: vị trí, lịch chạy, độ ưu tiên, thống kê lượt xem và lượt nhấn. */
export default function AdminAdsPage() {
  useDocumentTitle('Quảng cáo')
  const [placement, setPlacement] = useState<AdPlacement | ''>('')
  const { data, loading, error, reload } = useAsync(() => adminAdService.list(placement), [placement])
  const stats = useAsync(() => adminAdService.stats(), [data])
  const [editing, setEditing] = useState<AdminAd | 'new' | null>(null)

  const remove = async (a: AdminAd) => {
    if (!window.confirm(`Xóa banner "${a.title}"? Thống kê của banner cũng bị xóa. Nếu chỉ muốn dừng hiển thị, hãy tắt "Đang bật".`)) return
    try {
      await adminAdService.remove(a.id)
      toast.success('Đã xóa banner')
      reload()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const s = stats.data
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Quảng cáo" description="Banner của nhãn hàng, đối tác. Mỗi vị trí có giới hạn số banner để quảng cáo không lấn át nội dung học."
        actions={<button type="button" className="btn-primary" onClick={() => setEditing('new')}><Plus className="size-4" aria-hidden="true" />Thêm banner</button>} />

      {s && !s.enabled && (
        <p className="flex items-start gap-2 rounded-(--radius-card) bg-sun-100 p-4 text-sm">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Quảng cáo đang tắt nên học viên không thấy banner nào. Bật lại ở <Link to="/quan-tri/cai-dat" className="font-semibold underline">Cài đặt</Link>, nhóm "Quảng cáo".
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Đang chạy" value={s ? String(s.running) : '…'} sub={s ? `${s.scheduled} banner đã lên lịch` : undefined} tone="brand" />
        <StatCard label="Lượt hiển thị" value={s ? formatNumber(s.impressions) : '…'} sub="Banner hiện ít nhất 1 giây trên màn hình" />
        <StatCard label="Lượt nhấn" value={s ? formatNumber(s.clicks) : '…'} />
        <StatCard label="Tỷ lệ nhấn (CTR)" value={s ? `${s.clickRate.toLocaleString('vi-VN')}%` : '…'} tone="accent" />
      </div>

      <Panel>
        <details className="mb-5 rounded-(--radius-card) bg-surface-2 p-4 text-sm">
          <summary className="cursor-pointer font-semibold">Vị trí và quy tắc hiển thị</summary>
          <ul className="mt-3 flex flex-col gap-1.5 text-ink-soft">
            {placements.map((p) => <li key={p}><b className="text-ink">{adPlacementLabel[p]}:</b> {adPlacementHint[p]}</li>)}
            <li>Không có quảng cáo ở trang học, bài kiểm tra, giỏ hàng, thanh toán và trang tài khoản. Mọi banner có nhãn "Quảng cáo" kèm tên nhãn hàng; không bật lên, không âm thanh.</li>
          </ul>
        </details>
        <div className="mb-4 max-w-xs">
          <SelectField label="Vị trí" value={placement} onChange={(v) => setPlacement(v as AdPlacement | '')}>
            <option value="">Mọi vị trí</option>
            {placements.map((p) => <option key={p} value={p}>{adPlacementLabel[p]}</option>)}
          </SelectField>
        </div>
        {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <Skeleton className="h-40" /> : data?.length === 0 ? <EmptyState title="Chưa có banner" /> : (
          <DataTable minWidth={1040} head={<><th>Banner</th><th>Vị trí</th><th>Lịch chạy</th><th className="text-right">Hiển thị</th><th className="text-right">Nhấn</th><th className="text-right">CTR</th><th>Trạng thái</th><th /></>}>
            {data?.map((a) => (
              <tr key={a.id}>
                <td>
                  <div className="flex items-center gap-3">
                    <img src={a.imageUrl} alt="" className={`shrink-0 rounded-md bg-surface-3 object-cover ${a.placement === 'SideRail' ? 'h-16 w-[27px]' : 'h-10 w-36'}`} />
                    <div className="min-w-0">
                      <p className="font-semibold">{a.title}</p>
                      <p className="text-sm text-ink-soft">{a.advertiser} · ưu tiên {a.priority}</p>
                    </div>
                  </div>
                </td>
                <td className="text-sm">{adPlacementLabel[a.placement]}</td>
                <td className="text-sm text-ink-soft">{a.startsAt ? formatDateTime(a.startsAt) : 'Ngay'} → {a.endsAt ? formatDateTime(a.endsAt) : 'Không hạn'}</td>
                <td className="text-right tabular-nums">{formatNumber(a.impressions)}</td>
                <td className="text-right tabular-nums">{formatNumber(a.clicks)}</td>
                <td className="text-right tabular-nums">{a.clickRate.toLocaleString('vi-VN')}%</td>
                <td><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${adStateStyle[a.state]}`}>{adStateLabel[a.state]}</span></td>
                <td>
                  <div className="flex gap-1">
                    <a href={a.linkUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-9 px-3" aria-label={`Mở đích đến của ${a.title}`}><ExternalLink className="size-4" /></a>
                    <button type="button" className="btn-ghost min-h-9 px-3" onClick={() => setEditing(a)} aria-label={`Sửa ${a.title}`}><Pencil className="size-4" /></button>
                    <button type="button" className="btn-ghost min-h-9 px-3 text-danger" onClick={() => remove(a)} aria-label={`Xóa ${a.title}`}><Trash2 className="size-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </Panel>
      {editing && <AdModal ad={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function AdModal({ ad, onClose, onSaved }: { ad: AdminAd | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    title: ad?.title ?? '', advertiser: ad?.advertiser ?? '', placement: ad?.placement ?? 'HomeHero' as AdPlacement,
    imageUrl: ad?.imageUrl ?? '', altText: ad?.altText ?? '', linkUrl: ad?.linkUrl ?? '',
    startsAt: toLocalInput(ad?.startsAt ?? null), endsAt: toLocalInput(ad?.endsAt ?? null), priority: String(ad?.priority ?? 50), isActive: ad?.isActive ?? true,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    const input: SaveAdInput = {
      title: f.title.trim(), advertiser: f.advertiser.trim(), placement: f.placement, imageUrl: f.imageUrl.trim(), altText: f.altText.trim(),
      linkUrl: f.linkUrl.trim(), startsAt: fromLocalInput(f.startsAt), endsAt: fromLocalInput(f.endsAt), priority: Number(f.priority) || 0, isActive: f.isActive,
    }
    try {
      if (ad) await adminAdService.update(ad.id, input)
      else await adminAdService.create(input)
      toast.success(ad ? 'Đã lưu banner' : 'Đã thêm banner')
      onSaved()
    } catch (err) {
      const fe = getFieldErrors(err)
      setErrors(fe)
      if (!Object.keys(fe).length) toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const rail = f.placement === 'SideRail'
  return (
    <Modal title={ad ? `Sửa banner: ${ad.title}` : 'Thêm banner'} onClose={onClose} wide>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tên chiến dịch" value={f.title} onChange={(e) => set('title', e.target.value)} maxLength={150} error={errors.title} hint="Chỉ Admin thấy" />
          <Field label="Nhãn hàng, đơn vị quảng cáo" value={f.advertiser} onChange={(e) => set('advertiser', e.target.value)} maxLength={150} error={errors.advertiser} hint='Hiện cạnh nhãn "Quảng cáo"' />
        </div>
        <SelectField label="Vị trí" value={f.placement} onChange={(v) => set('placement', v as AdPlacement)}>
          {placements.map((p) => <option key={p} value={p}>{adPlacementLabel[p]}</option>)}
        </SelectField>
        <p className="-mt-2 text-sm text-ink-soft">{adPlacementHint[f.placement]}</p>

        <div className="flex flex-col gap-2">
          <Field label="Ảnh banner" value={f.imageUrl} onChange={(e) => set('imageUrl', e.target.value)} maxLength={500} error={errors.imageUrl}
            hint="Tải ảnh lên hoặc dán đường dẫn https://" placeholder="https://..." />
          <FileUpload kind="image" label="Tải ảnh banner lên" onUploaded={(r) => r.url && set('imageUrl', r.url)} />
          {f.imageUrl && (
            <div className="rounded-(--radius-card) border border-line bg-surface-2 p-3">
              <p className="mb-2 text-xs font-semibold text-ink-muted">Xem trước</p>
              <img src={f.imageUrl} alt="" className={rail ? 'h-[300px] w-[80px] rounded-md object-cover' : 'w-full rounded-md object-cover object-left'} />
            </div>
          )}
        </div>
        <Field label="Mô tả nội dung banner" value={f.altText} onChange={(e) => set('altText', e.target.value)} maxLength={250} error={errors.altText}
          hint="Trình đọc màn hình đọc nội dung này; ghi đúng chữ trên banner" />
        <Field label="Liên kết đích" value={f.linkUrl} onChange={(e) => set('linkUrl', e.target.value)} maxLength={500} error={errors.linkUrl}
          hint="https://... (mở tab mới) hoặc đường dẫn trong trang như /khoa-hoc/ten-khoa-hoc" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Bắt đầu" type="datetime-local" value={f.startsAt} onChange={(e) => set('startsAt', e.target.value)} hint="Để trống: chạy ngay" />
          <Field label="Kết thúc" type="datetime-local" value={f.endsAt} onChange={(e) => set('endsAt', e.target.value)} error={errors.endsAt} hint="Để trống: không hạn" />
          <Field label="Độ ưu tiên (0–100)" type="number" min={0} max={100} value={f.priority} onChange={(e) => set('priority', e.target.value)} error={errors.priority} hint="Số lớn hiện trước" />
        </div>
        <Toggle checked={f.isActive} onChange={(v) => set('isActive', v)} label="Đang bật" />
        <button type="submit" className="btn-primary" disabled={saving}>{saving && <Spinner className="size-4" />}Lưu banner</button>
      </form>
    </Modal>
  )
}
