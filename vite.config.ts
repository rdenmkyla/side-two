import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import lastfmHandler from './netlify/functions/lastfm.ts'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if (env.LASTFM_API_KEY && !process.env.LASTFM_API_KEY) {
    process.env.LASTFM_API_KEY = env.LASTFM_API_KEY
  }

  return {
    plugins: [
      react(),
      {
        name: 'lastfm-dev-proxy',
        configureServer(server) {
          server.middlewares.use('/api/lastfm', (req, res) => {
            const url = new URL(req.url ?? '/', 'http://127.0.0.1')
            const request = new Request(url, { method: req.method ?? 'GET' })
            void lastfmHandler(request)
              .then(async (response) => {
                res.statusCode = response.status
                response.headers.forEach((value, key) => res.setHeader(key, value))
                res.end(await response.text())
              })
              .catch(() => {
                res.statusCode = 500
                res.setHeader('content-type', 'application/json; charset=utf-8')
                res.end(JSON.stringify({ error: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server.' }))
              })
          })
        },
      },
    ],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
    },
  }
})