/**
 * The poster design an owner tapped on their ad preview. It waits on the phone (under "new" until the ad is saved,
 * then under the ad's id) and leads when the ad's pictures are made.
 */
import { POSTER_TEMPLATES, type PosterStyle, type PosterTemplate } from './poster'

export type AdDesignKey = number | 'new'
const key = (id: AdDesignKey) => `gp.adDesign.${id}`

export function loadAdDesign(id: AdDesignKey): PosterTemplate | null {
  try {
    const v = localStorage.getItem(key(id)) as PosterTemplate | null
    return v && POSTER_TEMPLATES.includes(v) ? v : null
  } catch {
    return null
  }
}

export function saveAdDesign(id: AdDesignKey, design: PosterTemplate | null) {
  try {
    if (design) localStorage.setItem(key(id), design)
    else localStorage.removeItem(key(id))
  } catch {
    // Private mode: the ad starts with the brand kit's design instead.
  }
}

/** The AI Studio style closest to each design, so AI posters follow what the owner picked. */
export const DESIGN_STYLE: Record<PosterTemplate, PosterStyle> = {
  cover: 'minimal', royal: 'elegant', scrapbook: 'festive', sale: 'bold', blush: 'elegant', bloom: 'festive',
}
