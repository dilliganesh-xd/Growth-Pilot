import { AREA_KEYS, type AreaKey } from './types'

/**
 * Same rule as backend/apps/growth/report.py: weak "focus" areas can gain ~25 points in
 * 4 weeks of following the plan, AI usage ~35 (the plan uses AI daily), others ~8.
 * Used for the landing sample; real reports get the numbers from the API.
 */
export function projectScore(areas: Record<AreaKey, number>, focus: AreaKey[], weeks = 4) {
  const target = Object.fromEntries(
    AREA_KEYS.map((k) => [k, Math.min(95, areas[k] + (k === 'ai_usage' ? 35 : focus.includes(k) ? 25 : 8))]),
  ) as Record<AreaKey, number>
  const mean = (o: Record<AreaKey, number>) => Math.round(AREA_KEYS.reduce((s, k) => s + o[k], 0) / AREA_KEYS.length)
  return Array.from({ length: weeks + 1 }, (_, w) => {
    const p = 1 - (1 - w / weeks) ** 2
    return mean(Object.fromEntries(AREA_KEYS.map((k) => [k, areas[k] + (target[k] - areas[k]) * p])) as Record<AreaKey, number>)
  })
}
