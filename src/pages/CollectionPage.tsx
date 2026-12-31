import { useRef, useState, type ChangeEvent } from 'react'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { NoteSheet } from '../components/NoteSheet'
import { ShareSheet } from '../components/ShareSheet'
import { IconClose, IconNote } from '../components/Icons'
import type { CatalogAlbum } from '../lib/catalog'
import { AuthError, hasStoredSession, logout, startLogin } from '../lib/spotifyAuth'
import {
  exportStore,
  isExportPayload,
  listEntries,
  markHeard,
  mergeStore,
  readStore,
  removeEntry,
  restoreEntry,
  toggleQueued,
  updateNote,
  type Entry,
  type EntryStatus,
  type Rating,
  type Store,
} from '../lib/storage'
import { downloadBlob } from '../lib/share'
import { haptic, showToast } from '../lib/toast'

type Props = {
  onBack: () => void
  onExplore?: () => void
}

const RATING_LABEL: Record<Rating, string> = {
  like: 'Suka',
  ok: 'Biasa',
  dislike: 'Tidak',
}

type NoteTarget = {
  album: CatalogAlbum
  mode: 'heard' | 'edit'
  entry?: Entry
}

export function CollectionPage({ onBack, onExplore }: Props) {
  const [loggedIn, setLoggedIn] = useState<boolean>(() => hasStoredSession())
  const [loginError, setLoginError] = useState<string | null>(null)
  const [store, setStore] = useState<Store>(() => readStore())
  const [tab, setTab] = useState<EntryStatus>('queued')
  const [detailAlbum, setDetailAlbum] = useState<CatalogAlbum | null>(null)
  const [noteTarget, setNoteTarget] = useState<NoteTarget | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [shareEntry, setShareEntry] = useState<Entry | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const queuedEntries = listEntries(store, 'queued')
  const heardEntries = listEntries(store, 'heard')
  const entries = tab === 'queued' ? queuedEntries : heardEntries

  function confirmRemove(entry: Entry) {
    const targetTab = entry.status
    const next = removeEntry(entry.album.id)
    setStore(next)
    setConfirmId(null)
    haptic(8)
    showToast(targetTab === 'queued' ? 'Dihapus dari Antrean' : 'Dihapus dari Rak', {
      actionLabel: 'Urungkan',
      onAction: () => setStore(restoreEntry(entry)),
    })
  }

  function handleLogout() {
    logout()
    setLoggedIn(false)
    showToast('Sudah keluar dari Spotify')
  }

  async function handleLogin() {
    setLoginError(null)
    try {
      await startLogin()
    } catch (err) {
      setLoginError(err instanceof AuthError ? err.message : 'Gagal membuka login Spotify. Coba lagi.')
    }
  }

  const detailEntry = detailAlbum ? store.entries[detailAlbum.id] : undefined
  const detailQueued = detailEntry?.status === 'queued'
  const detailHeard = detailEntry?.status === 'heard'

  function handleDetailSave() {
    if (!detailAlbum) return
    const before = store.entries[detailAlbum.id]
    const next = toggleQueued(detailAlbum)
    setStore(next)
    haptic(8)
    if (before?.status === 'queued') {
      showToast('Dihapus dari Antrean', {
        actionLabel: 'Urungkan',
        onAction: () => setStore(restoreEntry(before)),
      })
    } else {
      showToast('Disimpan ke Antrean', {
        actionLabel: 'Urungkan',
        onAction: () => setStore(removeEntry(detailAlbum.id)),
      })
    }
  }

  function handleDetailHeard() {
    if (!detailAlbum) return
    const target = detailAlbum
    const entry = store.entries[target.id]
    setDetailAlbum(null)
    if (entry?.status === 'heard') {
      setNoteTarget({ album: target, mode: 'edit', entry })
    } else {
      setNoteTarget({ album: target, mode: 'heard' })
    }
  }

  function handleNoteSave(rating: Rating | undefined, note: string) {
    if (!noteTarget) return
    const { album, mode } = noteTarget
    if (mode === 'heard') {
      markHeard(album)
      const next = updateNote(album.id, rating, note)
      setStore(next)
      setNoteTarget(null)
      haptic(8)
      showToast('Masuk ke Rak')
      return
    }
    const before = store.entries[album.id]
    const next = updateNote(album.id, rating, note)
    setStore(next)
    setNoteTarget(null)
    haptic(8)
    showToast('Catatan disimpan', {
      actionLabel: 'Urungkan',
      onAction: () => setStore(updateNote(album.id, before?.rating, before?.note ?? '')),
    })
  }

  function handleNoteSkip() {
    if (!noteTarget) return
    const next = markHeard(noteTarget.album)
    setStore(next)
    setNoteTarget(null)
    haptic(8)
    showToast('Masuk ke Rak')
  }

  function openNoteEdit(entry: Entry) {
    haptic(6)
    setNoteTarget({ album: entry.album, mode: 'edit', entry })
  }

  function handleExport() {
    try {
      const blob = new Blob([exportStore()], { type: 'application/json' })
      downloadBlob(blob, `side-two-cadangan-${new Date().toISOString().slice(0, 10)}.json`)
      haptic(8)
      showToast('Cadangan diekspor')
    } catch {
      showToast('Cadangan gagal diekspor. Coba lagi.')
    }
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const parsed: unknown = JSON.parse(text)
      if (!isExportPayload(parsed)) throw new Error('invalid-export')
      const result = mergeStore(parsed)
      setStore(result.store)
      setImportError(null)
      haptic(8)
      showToast(`Cadangan digabung: ${result.added} baru, ${result.kept} sudah ada`)
    } catch {
      setImportError('File cadangan tidak valid. Pilih file JSON hasil ekspor Side Two.')
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
        <div className="topbar-actions">
          {loggedIn ? (
            <button className="topbar-link" type="button" onClick={handleLogout}>
              Keluar
            </button>
          ) : (
            <button className="topbar-link" type="button" onClick={() => void handleLogin()}>
              Masuk
            </button>
          )}
        </div>
      </header>

      <main className="main">
        {loginError && (
          <p className="notice" role="alert">
            {loginError}
          </p>
        )}
        <div className="today-head">
          <p className="eyebrow">Koleksi</p>
          <h1 className="page-title">Koleksi</h1>
        </div>

        <div className="tabs" role="tablist" aria-label="Tab koleksi">
          <button
            className={`tab${tab === 'queued' ? ' tab-active' : ''}`}
            type="button"
            role="tab"
            aria-selected={tab === 'queued'}
            onClick={() => {
              setTab('queued')
              setConfirmId(null)
            }}
          >
            Antrean
            <span className="tab-count">{queuedEntries.length}</span>
          </button>
          <button
            className={`tab${tab === 'heard' ? ' tab-active' : ''}`}
            type="button"
            role="tab"
            aria-selected={tab === 'heard'}
            onClick={() => {
              setTab('heard')
              setConfirmId(null)
            }}
          >
            Rak
            <span className="tab-count">{heardEntries.length}</span>
          </button>
        </div>

        {entries.length === 0 ? (
          <div className="empty">
            <h2 className="empty-title">{tab === 'queued' ? 'Antrean masih kosong' : 'Rak masih kosong'}</h2>
            <p className="empty-text">
              {tab === 'queued'
                ? 'Simpan album dari Hari ini atau Cari untuk mendengarkannya nanti.'
                : 'Tandai album yang sudah kamu dengar lewat tombol Aku sudah dengar.'}
            </p>
            {tab === 'queued' ? (
              <button className="btn btn-primary" type="button" onClick={onExplore ?? onBack}>
                Cari album
              </button>
            ) : (
              <button className="btn btn-primary" type="button" onClick={onBack}>
                Buka Hari ini
              </button>
            )}
          </div>
        ) : (
          <ul className="entry-list" role="tabpanel">
            {entries.map((entry) => {
              const album = entry.album
              const artistLine = album.artists.join(', ')
              const meta = [artistLine, album.year, album.kind === 'ep' ? 'EP' : 'Album']
                .filter(Boolean)
                .join(' · ')
              const confirming = confirmId === album.id
              return (
                <li className="entry-card card" key={album.id}>
                  <div className="entry-row">
                    <button
                      className="entry-main"
                      type="button"
                      onClick={() => setDetailAlbum(album)}
                      aria-label={`Lihat detail ${album.title} oleh ${artistLine}`}
                    >
                      {album.coverUrl ? (
                        <img className="entry-cover" src={album.coverUrl} alt="" width={64} height={64} loading="lazy" />
                      ) : (
                        <span className="entry-cover entry-cover-empty" aria-hidden="true">
                          <IconNote size={24} />
                        </span>
                      )}
                      <span className="entry-body">
                        <span className="entry-title">{album.title}</span>
                        <span className="entry-meta">{meta}</span>
                        {entry.rating && <span className="entry-rating">{RATING_LABEL[entry.rating]}</span>}
                        {entry.note && <span className="entry-note">{entry.note}</span>}
                      </span>
                    </button>
                    <button
                      className="entry-remove"
                      type="button"
                      onClick={() => {
                        haptic(6)
                        setConfirmId(album.id)
                      }}
                      aria-label={`Hapus ${album.title} dari ${tab === 'queued' ? 'Antrean' : 'Rak'}`}
                      title="Hapus"
                    >
                      <IconClose size={18} />
                    </button>
                  </div>

                  {tab === 'heard' && (
                    <div className="entry-actions">
                      <button className="btn btn-secondary btn-small" type="button" onClick={() => openNoteEdit(entry)}>
                        Ubah catatan
                      </button>
                      <button
                        className="btn btn-secondary btn-small"
                        type="button"
                        onClick={() => {
                          haptic(6)
                          setShareEntry(entry)
                        }}
                      >
                        Bagikan
                      </button>
                    </div>
                  )}

                  {confirming && (
                    <div className="entry-confirm" role="alert">
                      <p className="entry-confirm-text">
                        Hapus dari {tab === 'queued' ? 'Antrean' : 'Rak'}?
                      </p>
                      <div className="entry-confirm-actions">
                        <button className="btn btn-secondary btn-small" type="button" onClick={() => setConfirmId(null)}>
                          Batal
                        </button>
                        <button className="btn btn-danger btn-small" type="button" onClick={() => confirmRemove(entry)}>
                          Hapus
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <section className="backup card" aria-labelledby="backup-title">
          <h2 className="section-title" id="backup-title">Cadangan</h2>
          <p className="backup-text">
            Ekspor data Koleksi ke file JSON, atau gabungkan dari cadangan tanpa menimpa data yang sudah ada.
          </p>
          {importError && (
            <p className="notice" role="alert">
              {importError}
            </p>
          )}
          <div className="backup-actions">
            <button className="btn btn-secondary btn-small" type="button" onClick={handleExport}>
              Ekspor JSON
            </button>
            <button className="btn btn-secondary btn-small" type="button" onClick={() => fileInputRef.current?.click()}>
              Impor JSON
            </button>
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept="application/json,.json"
              onChange={(event) => void handleImportFile(event)}
              tabIndex={-1}
              aria-hidden="true"
            />
          </div>
        </section>
      </main>

      <footer className="footer">Data dari Spotify dan Deezer.</footer>

      {detailAlbum && (
        <AlbumDetail
          album={detailAlbum}
          queued={detailQueued}
          heard={detailHeard}
          onClose={() => setDetailAlbum(null)}
          onSave={handleDetailSave}
          onHeard={handleDetailHeard}
        />
      )}

      {noteTarget && (
        <NoteSheet
          album={noteTarget.album}
          mode={noteTarget.mode}
          initialRating={noteTarget.entry?.rating}
          initialNote={noteTarget.entry?.note ?? ''}
          onClose={() => setNoteTarget(null)}
          onSave={handleNoteSave}
          onSkip={noteTarget.mode === 'heard' ? handleNoteSkip : undefined}
        />
      )}

      {shareEntry && (
        <ShareSheet album={shareEntry.album} note={shareEntry.note ?? ''} onClose={() => setShareEntry(null)} />
      )}
    </div>
  )
}
