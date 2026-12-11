import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Same pattern as the QA Activity Tracker: the dev server runs at '/', the production build
// uses VITE_BASE (set by a GitHub Pages workflow) so the app can live under a repo subpath.
// The hash router keeps in-app routing working under any base.
const repoBase = process.env.VITE_BASE ?? '/original-idea-hub/'

export default defineConfig(({ command }) => ({
  base: command === 'serve' ? '/' : repoBase,
  plugins: [tailwindcss(), react()],
  build: {
    // Recharts is the largest dependency (~400 kB); it only loads with pages that use charts.
    chunkSizeWarningLimit: 600,
  },
}))
