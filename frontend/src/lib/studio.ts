/**
 * AI Studio: posters and short videos made on the server by Gemini from the owner's photos, logo and business
 * (backend apps/marketing/studio.py). When it is off (no key, or the sample demo) the app draws posters on the phone.
 */
import { useQuery } from '@tanstack/react-query'
import { api, upload } from './api'
import { queryClient, useMe } from './queries'

export interface StudioStatus { ai: boolean; video: boolean; video_units: number; video_seconds: number
  /** AI videos in this plan period (apps/billing/allowance.py). */
  videos: { limit: number; used: number; left: number } }
export interface StudioJob { id: number; kind: 'poster' | 'video'; status: 'queued' | 'running' | 'done' | 'failed'; look: number; url: string; creative_id: number | null; error: string }

export function useStudio() {
  const { data: me } = useMe()
  return useQuery({
    queryKey: ['studio'],
    queryFn: () => api.get<StudioStatus>('studio').catch(() => ({ ai: false, video: false, video_units: 0, video_seconds: 0, videos: { limit: 0, used: 0, left: 0 } })),
    enabled: !!me,
    staleTime: 5 * 60_000,
  })
}

/** After an AI video: how many are left. */
export const refreshStudio = () => queryClient.invalidateQueries({ queryKey: ['studio'] })

type Fields = Record<string, string | number | boolean | undefined | null>

function form(fields: Fields, files: [string, Blob, string][] = []) {
  const f = new FormData()
  Object.entries(fields).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') f.append(k, String(v)) })
  files.forEach(([k, b, name]) => f.append(k, b, name))
  return f
}

export const startPosters = (fields: Fields, photo?: Blob | null) =>
  upload<{ jobs: StudioJob[] }>('studio/posters', form(fields, photo ? [['photo', photo, 'photo.jpg']] : [])).then((r) => r.jobs)

export const startVideo = (fields: Fields, photos: Blob[] = []) =>
  upload<{ job: StudioJob }>('studio/video', form(fields, photos.map((b, i) => ['photos', b, `photo-${i + 1}.jpg`] as [string, Blob, string]))).then((r) => r.job)

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Asks every few seconds until every job is done or failed. onTick gets the share finished (0..1) and the jobs so far. */
export async function waitForJobs(jobs: StudioJob[], onTick?: (share: number, jobs: StudioJob[]) => void, maxMinutes = 10) {
  let now = jobs
  const until = Date.now() + maxMinutes * 60_000
  while (now.some((j) => j.status === 'queued' || j.status === 'running') && Date.now() < until) {
    await sleep(3000)
    now = await Promise.all(now.map((j) => (j.status === 'done' || j.status === 'failed' ? j : api.get<StudioJob>(`studio/jobs/${j.id}`).catch(() => j))))
    onTick?.(now.filter((j) => j.status === 'done' || j.status === 'failed').length / now.length, now)
  }
  return now
}

/** An <img> or canvas picture as a JPEG file to send to the server. */
export async function imageToBlob(img: HTMLImageElement, max = 1600) {
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
  const c = document.createElement('canvas')
  c.width = Math.round(img.naturalWidth * scale)
  c.height = Math.round(img.naturalHeight * scale)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('no blob'))), 'image/jpeg', 0.9))
}

export async function urlToBlob(url: string) {
  const r = await fetch(url, { credentials: 'include' })
  return r.blob()
}
