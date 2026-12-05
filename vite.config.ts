import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Vite's default host check stays on. Set PREVIEW_HOST to allow one extra hostname (e.g. a tunnel).
const allowedHosts = process.env.PREVIEW_HOST ? [process.env.PREVIEW_HOST] : undefined

export default defineConfig({
  plugins: [react()],
  server: { allowedHosts },
  preview: { allowedHosts },
})
