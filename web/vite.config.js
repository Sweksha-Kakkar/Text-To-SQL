import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // While developing (npm run dev), send /api calls to the Python server.
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:8000' } },
})
