import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Browser, BrowserContext, Locator, Page } from '@playwright/test'

/** Thư mục xuất video demo và phụ đề. */
export const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../thesis/abs/video-demo')
fs.mkdirSync(path.join(OUT, 'raw'), { recursive: true })

export const SIZE = { width: 1366, height: 768 }

/**
 * Lớp phủ trong trang: thanh phụ đề ở đáy, con trỏ chuột giả (video của Playwright không ghi con trỏ),
 * hiệu ứng vòng tròn khi bấm và thẻ tiêu đề. Phụ đề lưu ở sessionStorage nên giữ nguyên khi chuyển trang.
 */
const OVERLAY = () => {
  const css = `
    #demo-cap{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);max-width:88vw;z-index:2147483646;
      background:rgba(11,27,58,.86);color:#fff;font:600 23px/1.38 'Segoe UI',Arial,sans-serif;padding:10px 22px;
      border-radius:10px;text-align:center;pointer-events:none;box-shadow:0 6px 24px rgba(0,0,0,.25)}
    #demo-cap:empty{display:none}
    #demo-cur{position:fixed;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;
      transform:translate(-3px,-2px);transition:left .05s linear,top .05s linear}
    .demo-ring{position:fixed;width:34px;height:34px;margin:-17px 0 0 -17px;border:3px solid #EF8000;border-radius:50%;
      z-index:2147483647;pointer-events:none;animation:demoRing .6s ease-out forwards}
    @keyframes demoRing{from{transform:scale(.4);opacity:1}to{transform:scale(1.6);opacity:0}}
    #demo-card{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;
      justify-content:center;background:linear-gradient(135deg,#0B1B3A,#123a8a);color:#fff;font-family:'Segoe UI',Arial,sans-serif}
    #demo-card .k{color:#EF8000;letter-spacing:6px;font-weight:700;font-size:20px;margin-bottom:18px}
    #demo-card .t{font-size:46px;font-weight:700;margin-bottom:14px;text-align:center}
    #demo-card .s{font-size:22px;color:#D8E2F5;text-align:center;max-width:80vw}`
  const mount = () => {
    if (document.getElementById('demo-cap')) return
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st)
    const cap = document.createElement('div'); cap.id = 'demo-cap'
    cap.textContent = sessionStorage.getItem('__cap') ?? ''
    document.body.appendChild(cap)
    const cur = document.createElement('div'); cur.id = 'demo-cur'
    cur.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M3 2l7 19 2.6-7.4L20 11z" fill="#111" stroke="#fff" stroke-width="1.6"/></svg>'
    const pos = sessionStorage.getItem('__cur')?.split(',') ?? ['683', '384']
    cur.style.left = pos[0] + 'px'; cur.style.top = pos[1] + 'px'
    document.body.appendChild(cur)
    addEventListener('mousemove', (e) => {
      cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px'
      sessionStorage.setItem('__cur', `${e.clientX},${e.clientY}`)
    }, true)
    addEventListener('mousedown', (e) => {
      const r = document.createElement('div'); r.className = 'demo-ring'
      r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'
      document.body.appendChild(r); setTimeout(() => r.remove(), 700)
    }, true)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount)
  else mount()
}

export type Cue = { start: number; end: number; text: string }

export class Studio {
  cues: Cue[] = []
  private t0 = 0
  ctx!: BrowserContext
  page!: Page

  constructor(private browser: Browser, readonly name: string) {}

  async open() {
    this.ctx = await this.browser.newContext({
      viewport: SIZE, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh',
      recordVideo: { dir: path.join(OUT, 'raw'), size: SIZE },
    })
    await this.ctx.addInitScript(OVERLAY)
    this.page = await this.ctx.newPage()
    this.t0 = Date.now()
    this.page.setDefaultTimeout(20_000)
    await this.page.goto('/')
    await this.settle()
    return this.page
  }

  now() { return Date.now() - this.t0 }

  /** Thời gian đọc: khoảng 3,3 tiếng/giây, tối thiểu 3 giây. */
  static hold(text: string) { return Math.max(3000, text.split(/\s+/).length * 300 + 900) }

  private async setCaption(text: string) {
    await this.page.evaluate((t) => {
      sessionStorage.setItem('__cap', t)
      const el = document.getElementById('demo-cap'); if (el) el.textContent = t
    }, text).catch(() => {})
  }

  /**
   * Một cảnh: hiện phụ đề, chạy thao tác, rồi giữ phụ đề cho đủ thời gian đọc.
   * Thao tác lỗi không làm dừng video (ghi vào log để xem lại).
   */
  async scene(text: string, act?: () => Promise<void>) {
    const start = this.now()
    await this.setCaption(text)
    if (act) {
      try { await act() } catch (e) {
        const msg = `[${this.name}] Lỗi cảnh "${text.slice(0, 50)}": ${(e as Error).message.split('\n')[0]}`
        console.log(msg)
        fs.appendFileSync(path.join(OUT, 'raw', 'loi-canh.log'), msg + '\n', 'utf8')
      }
      await this.setCaption(text) // trang mới có thể vừa tải
    }
    // giữ ít nhất 2 giây sau thao tác để người xem thấy kết quả
    const rest = Math.max(act ? 2000 : 0, Studio.hold(text) - (this.now() - start))
    if (rest > 0) await this.page.waitForTimeout(rest)
    this.cues.push({ start, end: this.now(), text })
  }

  /** Thẻ tiêu đề toàn màn hình (cũng là một dòng phụ đề để đọc). */
  async card(kicker: string, title: string, sub: string, ms = 5000) {
    const start = this.now()
    await this.setCaption('')
    await this.page.evaluate(([k, t, s]) => {
      const c = document.createElement('div'); c.id = 'demo-card'
      c.innerHTML = `<div class="k">${k}</div><div class="t">${t}</div><div class="s">${s}</div>`
      document.body.appendChild(c)
    }, [kicker, title, sub])
    await this.page.waitForTimeout(Math.max(ms, Studio.hold(`${title}. ${sub}`)))
    await this.page.evaluate(() => document.getElementById('demo-card')?.remove())
    this.cues.push({ start, end: this.now(), text: `${title}. ${sub}` })
  }

  async settle() {
    await this.page.waitForLoadState('networkidle').catch(() => {})
    await this.page.waitForTimeout(500)
  }

  async go(url: string) { await this.page.goto(url); await this.settle() }

  /** Di chuột mượt tới phần tử rồi bấm. */
  async click(loc: Locator) {
    await loc.scrollIntoViewIfNeeded().catch(() => {})
    const box = await loc.boundingBox()
    if (box) await this.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 })
    await this.page.waitForTimeout(250)
    await loc.click()
    await this.page.waitForTimeout(400)
  }

  async type(loc: Locator, text: string) {
    await this.click(loc)
    await loc.fill('')
    await loc.pressSequentially(text, { delay: 55 })
  }

  /** Cuộn trang chậm để người xem kịp nhìn. */
  async scroll(dy: number, steps = 6) {
    for (let i = 0; i < steps; i++) { await this.page.mouse.wheel(0, dy / steps); await this.page.waitForTimeout(140) }
    await this.page.waitForTimeout(300)
  }

  async close() {
    await this.setCaption('')
    await this.page.waitForTimeout(600)
    const video = this.page.video()
    await this.ctx.close()
    if (video) await video.saveAs(path.join(OUT, 'raw', `${this.name}.webm`))
    fs.writeFileSync(path.join(OUT, `${this.name}.srt`), toSrt(this.cues), 'utf8')
    fs.writeFileSync(path.join(OUT, `${this.name}.cues.json`), JSON.stringify(this.cues, null, 1), 'utf8')
  }
}

function ts(ms: number) {
  const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60, x = ms % 1000
  const p = (n: number, w = 2) => String(n).padStart(w, '0')
  return `${p(h)}:${p(m)}:${p(s)},${p(x, 3)}`
}

export function toSrt(cues: Cue[]) {
  return cues.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join('\n')
}
