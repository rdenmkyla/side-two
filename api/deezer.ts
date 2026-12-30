import type { IncomingMessage, ServerResponse } from 'node:http'
import deezerHandler from '../netlify/functions/deezer.js'

export default async function vercelHandler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const host = req.headers.host ?? 'localhost'
  const url = new URL(req.url ?? '/', `https://${host}`)
  const request = new Request(url, { method: req.method ?? 'GET' })
  const response = await deezerHandler(request)

  res.statusCode = response.status
  response.headers.forEach((value, key) => res.setHeader(key, value))
  res.end(await response.text())
}