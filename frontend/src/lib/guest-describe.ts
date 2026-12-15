/**
 * Guest first (v2): people describe their business and see their first ad before giving a phone number.
 * What they typed and the ad they saw wait on the phone until sign-up, then become their profile and first ad.
 */
import { loadAdDesign, saveAdDesign } from './ad-design'
import { api } from './api'
import { uploadGuestMedia } from './guest-media'
import type { AdData, Lang, Me } from './types'

const KEY = 'gp.guestDescribe'

export interface GuestForm {
  line: string; category: string; shop_name: string; products: string; city: string; whatsapp: string; instagram: string; language: Lang
  /** The owner's own words for the business type, when they picked Other. */
  business_type?: string
  /** Who buys from them: the AI writes and designs for these people. */
  customers?: string
}
export type AdPreview = Pick<AdData, 'headline' | 'primary_text' | 'poster_headline' | 'poster_cta' | 'whatsapp_text' | 'interests' | 'age_min' | 'age_max' | 'gender'
  | 'line' | 'product' | 'offer' | 'location' | 'radius_km' | 'daily_budget' | 'days' | 'total_budget' | 'platforms' | 'language'>

export interface GuestDescribe { form: GuestForm; ad: AdPreview }

export function saveGuestDescribe(g: GuestDescribe) {
  try {
    localStorage.setItem(KEY, JSON.stringify(g))
  } catch {
    // Private mode: they describe it again after sign-up.
  }
}

export function loadGuestDescribe(): GuestDescribe | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as GuestDescribe) : null
  } catch {
    return null
  }
}

export function clearGuestDescribe() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing saved.
  }
}

/** Right after sign-up or sign-in: save the business, the logo and photos, keep the ad they saw, start the free trial
 * (only if they never had one). Returns the ad id. */
export async function finishGuestDescribe(g: GuestDescribe, me: Me): Promise<number> {
  const { form, ad } = g
  await api.post<{ me: Me }>('describe', { ...form, whatsapp: form.whatsapp || me.phone })
  await uploadGuestMedia().catch(() => undefined) // the logo and photos they added; they can add them again later
  const saved = await api.post<AdData>('ads', { line: form.line, product: ad.product, offer: ad.offer, language: form.language, words: ad })
  saveAdDesign(saved.id, loadAdDesign('new')) // the design they tapped on the preview
  saveAdDesign('new', null)
  await api.post('trial/start').catch(() => undefined)
  clearGuestDescribe()
  return saved.id
}
