import type { CatalogAlbum } from './catalog'
import { getImageDataUrl } from './deezer'

const W = 1080
const H = 1920
const BG = '#f7f5f0'
const INK = '#14233b'
const BLUE = '#27446b'
const GOLD = '#e3b866'
const LINE = '#dcd6c8'
const MUTED = '#565f70'

export type ShareCardInput = {
  album: CatalogAlbum
  note?: string
}

async function ensureFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return
  try {
    await Promise.all([
      document.fonts.load('800 56px Nunito'),
      document.fonts.load('800 68px Nunito'),
      document.fonts.load('700 46px Nunito'),
      document.fonts.load('600 42px Nunito'),
      document.fonts.load('600 28px Nunito'),
    ])
  } catch {
    // pakai fallback font
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image-load-failed'))
    img.src = src
  })
}

async function loadDirect(url: string): Promise<HTMLImageElement | null> {
  try {
    const response = await fetch(url, { mode: 'cors' })
    if (!response.ok) return null
    const blob = await response.blob()
    const objectUrl = URL.createObjectURL(blob)
    try {
      return await loadImage(objectUrl)
    } finally {
      URL.revokeObjectURL(objectUrl)
    }
  } catch {
    return null
  }
}

async function loadCover(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return null
  const direct = await loadDirect(url)
  if (direct) return direct
  try {
    const dataUrl = await getImageDataUrl(url)
    return await loadImage(dataUrl)
  } catch {
    return null
  }
}

async function loadLogo(): Promise<HTMLImageElement | null> {
  try {
    return await loadImage('/logo.svg')
  } catch {
    return null
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate
      continue
    }
    lines.push(current)
    current = word
    if (lines.length === maxLines) break
  }
  if (lines.length < maxLines && current) lines.push(current)
  if (lines.length === maxLines) {
    let last = lines[maxLines - 1]
    if (ctx.measureText(last).width > maxWidth) {
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1)
      lines[maxLines - 1] = `${last}…`
    }
  }
  return lines.slice(0, maxLines)
}

export async function drawShareCard(canvas: HTMLCanvasElement, { album, note }: ShareCardInput): Promise<void> {
  await ensureFonts()
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas-unavailable')

  ctx.fillStyle = BG
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = '#ffffff'
  roundRect(ctx, 60, 60, W - 120, H - 120, 56)
  ctx.fill()
  ctx.strokeStyle = LINE
  ctx.lineWidth = 4
  ctx.stroke()

  // Logo + wordmark
  const logo = await loadLogo()
  if (logo) ctx.drawImage(logo, 120, 112, 96, 96)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'start'
  ctx.font = "800 56px Nunito, sans-serif"
  ctx.fillStyle = INK
  ctx.fillText('Side', 244, 164)
  const sideWidth = ctx.measureText('Side').width
  ctx.fillStyle = GOLD
  ctx.fillText('·', 244 + sideWidth + 14, 164)
  const dotWidth = ctx.measureText('·').width
  ctx.fillStyle = GOLD
  ctx.fillText('Two', 244 + sideWidth + 14 + dotWidth + 14, 164)

  // Cover 1:1
  const coverSize = 808
  const coverX = (W - coverSize) / 2
  const coverY = 268
  ctx.save()
  roundRect(ctx, coverX, coverY, coverSize, coverSize, 44)
  ctx.clip()
  const cover = await loadCover(album.coverUrl)
  if (cover) {
    const side = Math.min(cover.width, cover.height)
    const sx = (cover.width - side) / 2
    const sy = (cover.height - side) / 2
    ctx.drawImage(cover, sx, sy, side, side, coverX, coverY, coverSize, coverSize)
  } else {
    ctx.fillStyle = '#ebe5d8'
    ctx.fillRect(coverX, coverY, coverSize, coverSize)
    const cx = W / 2
    const cy = coverY + coverSize / 2
    ctx.fillStyle = BLUE
    ctx.beginPath()
    ctx.arc(cx, cy, 230, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#41618c'
    ctx.lineWidth = 16
    ctx.beginPath()
    ctx.arc(cx, cy, 164, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = GOLD
    ctx.beginPath()
    ctx.arc(cx, cy, 108, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = INK
    ctx.beginPath()
    ctx.arc(cx - 34, cy - 18, 16, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(cx + 34, cy - 18, 16, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 12
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(cx, cy + 16, 42, 0.15 * Math.PI, 0.85 * Math.PI)
    ctx.stroke()
  }
  ctx.restore()

  let y = coverY + coverSize + 72

  // Title
  ctx.textAlign = 'start'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = INK
  ctx.font = "800 68px Nunito, sans-serif"
  const titleLines = wrapLines(ctx, album.title, W - 240, 2)
  for (const line of titleLines) {
    ctx.fillText(line, 120, y + 34)
    y += 78
  }
  y += 16

  // Artist
  ctx.font = "700 46px Nunito, sans-serif"
  ctx.fillStyle = BLUE
  const artistLine = album.artists.join(', ')
  const artistLines = wrapLines(ctx, artistLine, W - 240, 1)
  if (artistLines[0]) ctx.fillText(artistLines[0], 120, y + 24)
  y += 72

  // Note
  const cleanNote = (note ?? '').trim()
  if (cleanNote) {
    ctx.font = "600 42px Nunito, sans-serif"
    const noteLines = wrapLines(ctx, cleanNote, W - 320, 3)
    const boxHeight = noteLines.length * 58 + 64
    ctx.fillStyle = BG
    roundRect(ctx, 120, y + 8, W - 240, boxHeight, 32)
    ctx.fill()
    ctx.strokeStyle = LINE
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.fillStyle = INK
    let noteY = y + 8 + 32 + 29
    for (const line of noteLines) {
      ctx.fillText(line, 164, noteY)
      noteY += 58
    }
  }

  // Footer
  ctx.font = "600 28px Nunito, sans-serif"
  ctx.fillStyle = MUTED
  ctx.textAlign = 'center'
  ctx.fillText('Data dari Spotify dan Deezer.', W / 2, H - 124)
  ctx.textAlign = 'start'
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('blob-failed'))
    }, 'image/png')
  })
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}
