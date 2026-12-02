import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config'

/**
 * Quay video demo hướng dẫn sử dụng theo 3 vai trò (thesis/abs/video-demo/).
 * Dùng chung API + Vite + DB mới với kiểm thử E2E (cổng 5081/5174, dữ liệu mẫu).
 *
 * Chạy:  npx playwright test -c playwright.demo.config.ts
 */
export default defineConfig({
  ...base,
  testDir: './demo-video',
  timeout: 40 * 60_000,
  retries: 2,
  reporter: [['list']],
  projects: [
    {
      name: 'demo',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 }, channel: process.env.E2E_CHANNEL || undefined },
    },
  ],
})
