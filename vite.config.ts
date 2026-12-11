import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GITHUB_REPOSITORY is set automatically by GitHub Actions (e.g. "user/jsor")
// When building for GitHub Pages the base must be "/<repo-name>/"
// For local dev (no env var) base defaults to "/" which is correct
const base = process.env.GITHUB_REPOSITORY
  ? `/${process.env.GITHUB_REPOSITORY.split('/')[1]}/`
  : '/'

export default defineConfig({
  plugins: [react()],
  base,
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true },
})
