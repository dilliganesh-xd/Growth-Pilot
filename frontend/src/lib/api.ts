/** Thin fetch wrapper: session cookie + CSRF header, one error shape. */

export class ApiError extends Error {
  status: number
  code: string
  data: Record<string, unknown>
  constructor(status: number, code: string, message: string, data: Record<string, unknown> = {}) {
    super(message)
    this.status = status
    this.code = code
    this.data = data
  }
}

function getCookie(name: string) {
  return document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${name}=`))
    ?.split('=')[1]
}

let csrfReady: Promise<void> | null = null
export function ensureCsrf() {
  if (import.meta.env.VITE_DEMO === '1') return Promise.resolve()
  if (!csrfReady) {
    csrfReady = fetch('/api/auth/csrf', { credentials: 'include' }).then(() => undefined).catch(() => {
      csrfReady = null
    })
  }
  return csrfReady
}

const SERVER_DOWN = 'We cannot reach Growth Pilot right now. Please try again in a minute.'

/** The request never reached us: "no internet" only when the phone really is offline, else our server is down. */
function unreachable() {
  return navigator.onLine === false
    ? new ApiError(0, 'network', 'No internet connection. Please check and try again.')
    : new ApiError(0, 'server_down', SERVER_DOWN)
}

export async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  // Static demo build: the API runs in the browser (src/demo). Removed from normal builds.
  if (import.meta.env.VITE_DEMO === '1') {
    const { demoRequest } = await import('@/demo/server')
    return demoRequest(method, url, body) as Promise<T>
  }
  if (method !== 'GET') await ensureCsrf()
  let res: Response
  try {
    res = await fetch(`/api/${url}`, {
      method,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(method !== 'GET' ? { 'X-CSRFToken': getCookie('csrftoken') ?? '' } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw unreachable()
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string } }).error ?? {}
    // A gateway error without our JSON means the server itself is down, not the owner's internet.
    if (!err.code && [502, 503, 504].includes(res.status)) throw new ApiError(res.status, 'server_down', SERVER_DOWN)
    throw new ApiError(res.status, err.code ?? 'error', err.message ?? 'Something went wrong.', err as Record<string, unknown>)
  }
  return data as T
}

/** Sends files (multipart). Photos, posters and reels for ads; the static demo keeps them in the browser. */
export async function upload<T>(url: string, form: FormData): Promise<T> {
  if (import.meta.env.VITE_DEMO === '1') {
    const { demoRequest } = await import('@/demo/server')
    return demoRequest('POST', url, Object.fromEntries(form.entries())) as Promise<T>
  }
  await ensureCsrf()
  let res: Response
  try {
    res = await fetch(`/api/${url}`, { method: 'POST', credentials: 'include', headers: { 'X-CSRFToken': getCookie('csrftoken') ?? '' }, body: form })
  } catch {
    throw unreachable()
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string } }).error ?? {}
    if (res.status === 413) throw new ApiError(413, 'too_big', 'This file is too big. Please choose a smaller one.')
    throw new ApiError(res.status, err.code ?? 'error', err.message ?? 'Something went wrong.', err as Record<string, unknown>)
  }
  return data as T
}

export const api = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, body: unknown = {}) => request<T>('POST', url, body),
  patch: <T>(url: string, body: unknown) => request<T>('PATCH', url, body),
  del: <T>(url: string, body?: unknown) => request<T>('DELETE', url, body),
}

/** POSTs and reads a server-sent event stream (used by the coach chat). */
export async function streamPost(
  url: string,
  body: unknown,
  onEvent: (event: string, data: Record<string, unknown>) => void,
  signal?: AbortSignal,
) {
  if (import.meta.env.VITE_DEMO === '1') {
    const { demoStream } = await import('@/demo/server')
    return demoStream(url, body, onEvent, signal)
  }
  await ensureCsrf()
  let res: Response
  try {
    res = await fetch(`/api/${url}`, {
      method: 'POST',
      credentials: 'include',
      signal,
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': getCookie('csrftoken') ?? '' },
      body: JSON.stringify(body),
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') return
    throw unreachable()
  }
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}))
    const err = (data as { error?: { code?: string; message?: string } }).error ?? {}
    throw new ApiError(res.status, err.code ?? 'error', err.message ?? 'Something went wrong.', err as Record<string, unknown>)
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let idx
    while ((idx = buffer.indexOf('\n\n')) >= 0) {
      const chunk = buffer.slice(0, idx)
      buffer = buffer.slice(idx + 2)
      let event = 'message'
      let data = ''
      for (const line of chunk.split('\n')) {
        if (line.startsWith('event: ')) event = line.slice(7)
        else if (line.startsWith('data: ')) data += line.slice(6)
      }
      try {
        onEvent(event, JSON.parse(data || '{}'))
      } catch {
        /* ignore malformed chunk */
      }
    }
  }
}
