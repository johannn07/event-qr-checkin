import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // In dev, forward /api to Spring Boot so the browser sees one origin:
    // no CORS setup needed and the JSESSIONID cookie just works.
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
