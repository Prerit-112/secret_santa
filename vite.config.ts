import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vite'
import { viteApiPlugin } from './server/viteApiPlugin.ts'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  process.env.GEMINI_API_KEY ??= env.GEMINI_API_KEY
  process.env.RESEND_API_KEY ??= env.RESEND_API_KEY
  process.env.NOTIFY_FROM_EMAIL ??= env.NOTIFY_FROM_EMAIL

  return {
    plugins: [react(), viteApiPlugin()],
  }
})
