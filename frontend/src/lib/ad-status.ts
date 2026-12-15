import type { Tone } from '@/components/ui/primitives'
import type { AdStatus } from '@/lib/types'

const TONE: Record<AdStatus | 'review', Tone> = { draft: 'muted', launched: 'leaf', review: 'info', paused: 'sun', ended: 'info' }
const IN_REVIEW = new Set(['IN_PROCESS', 'PENDING_REVIEW'])

/** The badge for an ad: a launched ad that Meta is still checking says "In review", not "Running". */
export function adBadge(ad: { status: AdStatus; meta_status?: string }) {
  const key = ad.status === 'launched' && IN_REVIEW.has(ad.meta_status ?? '') ? 'review' : ad.status
  return { label: `v2.ads.status.${key}`, tone: TONE[key] }
}
