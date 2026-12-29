import { createCodeChallenge, randomString } from './pkce'

const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID
const SCOPES = ['user-top-read']
const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize'
const TOKEN_URL = 'https://accounts.spotify.com/api/token'
const PENDING_KEY = 'side-two:pkce'
const TOKEN_KEY = 'side-two:token'

export type AuthErrorCode =
  | 'NOT_CONFIGURED'
  | 'STATE_MISMATCH'
  | 'ACCESS_DENIED'
  | 'NOT_LOGGED_IN'
  | 'SESSION_EXPIRED'
  | 'FORBIDDEN'
  | 'TOKEN_FAILED'

export class AuthError extends Error {
  code: AuthErrorCode

  constructor(message: string, code: AuthErrorCode) {
    super(message)
    this.name = 'AuthError'
    this.code = code
  }
}

type StoredToken = {
  accessToken: string
  refreshToken: string | null
  expiresAt: number
}

type TokenResponse = {
  access_token: string
  expires_in: number
  refresh_token?: string
}

type PendingAuth = {
  verifier: string
  state: string
}

export function isSpotifyConfigured(): boolean {
  return Boolean(CLIENT_ID)
}

export function getRedirectUri(): string {
  return import.meta.env.VITE_SPOTIFY_REDIRECT_URI || `${window.location.origin}/callback`
}

function readPending(): PendingAuth | null {
  const raw = sessionStorage.getItem(PENDING_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as PendingAuth
  } catch {
    return null
  }
}

function readToken(): StoredToken | null {
  const raw = localStorage.getItem(TOKEN_KEY)
  if (!raw) return null
  try {
    const token = JSON.parse(raw) as StoredToken
    if (!token.accessToken || typeof token.expiresAt !== 'number') return null
    return token
  } catch {
    return null
  }
}

function writeToken(token: StoredToken): void {
  localStorage.setItem(TOKEN_KEY, JSON.stringify(token))
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

export function hasStoredSession(): boolean {
  return readToken() !== null
}

export async function buildAuthorizeUrl(): Promise<string> {
  if (!CLIENT_ID) {
    throw new AuthError('VITE_SPOTIFY_CLIENT_ID belum diatur. Isi file .env terlebih dahulu.', 'NOT_CONFIGURED')
  }
  const verifier = randomString(64)
  const state = randomString(24)
  const challenge = await createCodeChallenge(verifier)
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ verifier, state } satisfies PendingAuth))
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    redirect_uri: getRedirectUri(),
    state,
    scope: SCOPES.join(' '),
    code_challenge_method: 'S256',
    code_challenge: challenge,
  })
  return `${AUTHORIZE_URL}?${params.toString()}`
}

export async function startLogin(): Promise<void> {
  const url = await buildAuthorizeUrl()
  window.location.assign(url)
}

async function requestToken(body: URLSearchParams): Promise<TokenResponse> {
  let res: Response
  try {
    res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    })
  } catch {
    throw new AuthError('Tidak dapat terhubung ke Spotify. Periksa koneksi internet Anda.', 'TOKEN_FAILED')
  }
  if (!res.ok) {
    throw new AuthError('Gagal memproses sesi Spotify. Silakan masuk kembali.', 'TOKEN_FAILED')
  }
  return (await res.json()) as TokenResponse
}

export async function completeLogin(code: string, state: string): Promise<void> {
  if (!CLIENT_ID) {
    throw new AuthError('VITE_SPOTIFY_CLIENT_ID belum diatur. Isi file .env terlebih dahulu.', 'NOT_CONFIGURED')
  }
  const pending = readPending()
  sessionStorage.removeItem(PENDING_KEY)
  if (!pending || pending.state !== state) {
    throw new AuthError('Permintaan masuk tidak valid atau sudah kedaluwarsa. Silakan coba lagi.', 'STATE_MISMATCH')
  }
  const token = await requestToken(
    new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: getRedirectUri(),
      client_id: CLIENT_ID,
      code_verifier: pending.verifier,
    }),
  )
  writeToken({
    accessToken: token.access_token,
    refreshToken: token.refresh_token ?? null,
    expiresAt: Date.now() + token.expires_in * 1000,
  })
}

async function refreshToken(refresh: string): Promise<StoredToken> {
  const token = await requestToken(
    new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refresh,
      client_id: CLIENT_ID ?? '',
    }),
  )
  const next: StoredToken = {
    accessToken: token.access_token,
    refreshToken: token.refresh_token ?? refresh,
    expiresAt: Date.now() + token.expires_in * 1000,
  }
  writeToken(next)
  return next
}

export async function getAccessToken(): Promise<string | null> {
  const token = readToken()
  if (!token) return null
  if (Date.now() < token.expiresAt - 30_000) return token.accessToken
  if (!token.refreshToken) {
    clearToken()
    throw new AuthError('Sesi berakhir. Silakan masuk kembali.', 'SESSION_EXPIRED')
  }
  try {
    const next = await refreshToken(token.refreshToken)
    return next.accessToken
  } catch {
    clearToken()
    throw new AuthError('Sesi berakhir. Silakan masuk kembali.', 'SESSION_EXPIRED')
  }
}

export function logout(): void {
  clearToken()
}
