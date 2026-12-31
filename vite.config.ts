import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'node:http'
import deezerHandler from './netlify/functions/deezer.ts'

function registerDeezerProxy(server: {
  middlewares: { use: (path: string, handler: (req: IncomingMessage, res: ServerResponse) => void) => void }
}) {
  server.middlewares.use('/api/deezer', (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const request = new Request(url, { method: req.method ?? 'GET' })
    void deezerHandler(request)
      .then(async (response) => {
        res.statusCode = response.status
        response.headers.forEach((value, key) => res.setHeader(key, value))
        res.end(await response.text())
      })
      .catch(() => {
        res.statusCode = 500
        res.setHeader('content-type', 'application/json; charset=utf-8')
        res.end(JSON.stringify({ error: 'INTERNAL_ERROR', message: 'An error occurred on the server.' }))
      })
  })
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'deezer-dev-proxy',
      configureServer: registerDeezerProxy,
      configurePreviewServer: registerDeezerProxy,
    },
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
})