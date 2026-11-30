import { useEffect, useState } from 'react'
import { site } from '../config/site'
import { publicSettingsService, type PublicSettings } from '../services/adminToolsApi'

/** Cài đặt công khai, tải một lần cho cả trang (chân trang, Liên hệ, cụm nút liên hệ dùng chung). */
let cached: Promise<PublicSettings | null> | null = null
export function loadPublicSettings() {
  return (cached ??= publicSettingsService.get().catch(() => { cached = null; return null }))
}

export interface ContactInfo {
  name: string; email: string; phone: string; phoneHref: string; address: string; hours: string
  zalo: string | null; facebookPage: string | null
}

const fallback: ContactInfo = {
  name: site.name, email: site.email, phone: site.phone, phoneHref: site.phoneHref, address: site.address, hours: site.supportHours,
  zalo: null, facebookPage: null,
}

/**
 * Thông tin liên hệ lấy từ Cài đặt của Admin (một nguồn duy nhất cho chân trang, trang Liên hệ, nút gọi, biên nhận).
 * Khi chưa tải xong hoặc Admin để trống thì dùng giá trị mặc định trong config/site.ts.
 */
export function useContactInfo(): ContactInfo {
  const [info, setInfo] = useState<ContactInfo>(fallback)
  useEffect(() => {
    let alive = true
    void loadPublicSettings().then((s) => {
      if (!alive || !s) return
      const c = s.contact
      const phone = c?.phone ?? s.support?.hotline ?? fallback.phone
      setInfo({
        name: c?.name ?? fallback.name,
        email: c?.email ?? fallback.email,
        phone,
        phoneHref: `tel:${phone.replace(/[^\d+]/g, '')}`,
        address: c?.address ?? fallback.address,
        hours: c?.hours ?? fallback.hours,
        zalo: s.support?.zalo ?? null,
        facebookPage: s.support?.facebookPage ?? null,
      })
    })
    return () => { alive = false }
  }, [])
  return info
}
