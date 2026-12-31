import { useEffect, useRef, useState } from 'react'
import type { CatalogAlbum } from '../lib/catalog'
import { canvasToPngBlob, downloadBlob, drawShareCard } from '../lib/share'
import { useOverlayBack } from '../lib/useBack'
import { haptic, showToast } from '../lib/toast'
import { IconArrowLeft } from './Icons'

type Props = {
  album: CatalogAlbum
  note?: string
  onClose: () => void
}

function fileNameFor(album: CatalogAlbum): string {
  const slug =
    album.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'album'
  return `side-two-${slug}.png`
}

export function ShareSheet({ album, note, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const requestClose = useOverlayBack(true, onClose)
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        requestClose()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const items = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null)
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = previousOverflow
    }
  }, [requestClose])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      await Promise.resolve()
      if (cancelled) return
      setLoading(true)
      setError(null)
      try {
        const canvas = canvasRef.current
        if (!canvas) throw new Error('canvas-missing')
        await drawShareCard(canvas, { album, note })
        if (!cancelled) setLoading(false)
      } catch {
        if (!cancelled) {
          setError('Kartu belum bisa dibuat. Coba lagi.')
          setLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [album, note, retry])

  async function handleSave() {
    const canvas = canvasRef.current
    if (!canvas || loading) return
    try {
      const blob = await canvasToPngBlob(canvas)
      downloadBlob(blob, fileNameFor(album))
      haptic(8)
      showToast('Gambar disimpan')
    } catch {
      showToast('Gambar gagal disimpan. Coba lagi.')
    }
  }

  async function handleShare() {
    const canvas = canvasRef.current
    if (!canvas || loading || !canShare) return
    try {
      const blob = await canvasToPngBlob(canvas)
      const file = new File([blob], fileNameFor(album), { type: 'image/png' })
      const shareData = { files: [file], title: `${album.title} — ${album.artists.join(', ')}`, text: note ?? '' }
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share(shareData)
        haptic(8)
      } else {
        downloadBlob(blob, fileNameFor(album))
        showToast('Gambar disimpan')
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        showToast('Gagal membagikan gambar. Coba lagi.')
      }
    }
  }

  return (
    <div className="sheet-backdrop" role="presentation" onClick={requestClose}>
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Kartu bagikan ${album.title}`}
        ref={dialogRef}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-top">
          <button className="icon-btn" type="button" onClick={requestClose} aria-label="Kembali" title="Kembali">
            <IconArrowLeft size={18} />
          </button>
          <p className="sheet-label">Kartu bagikan</p>
          <span className="album-detail-spacer" aria-hidden="true" />
        </div>

        <div className="share-preview">
          {loading && <div className="skeleton share-loading" aria-hidden="true" />}
          {error ? (
            <div className="empty" role="alert">
              <h2 className="empty-title">Belum bisa membuat kartu</h2>
              <p className="empty-text">{error}</p>
              <button className="btn btn-primary" type="button" onClick={() => setRetry((n) => n + 1)}>
                Coba lagi
              </button>
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              className="share-canvas"
              width={1080}
              height={1920}
              style={{ display: loading ? 'none' : 'block' }}
              aria-label={`Pratinjau kartu bagikan ${album.title}`}
            />
          )}
        </div>

        <div className="share-actions">
          <button
            className="btn btn-primary btn-block"
            type="button"
            onClick={() => void handleSave()}
            disabled={loading || Boolean(error)}
          >
            Simpan gambar
          </button>
          {canShare && (
            <button
              className="btn btn-secondary btn-block"
              type="button"
              onClick={() => void handleShare()}
              disabled={loading || Boolean(error)}
            >
              Bagikan
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
