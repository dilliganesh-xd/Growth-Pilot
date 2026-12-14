import type { TFunction } from 'i18next'
import type { LeadData } from './types'
import { toast } from 'sonner'
import i18n from '@/i18n'

/** A WhatsApp chat with the lead, with a friendly follow-up message ready. */
export function waLink(lead: Pick<LeadData, 'name' | 'phone' | 'need'>, t: TFunction | ((k: string, o?: Record<string, unknown>) => string)) {
  const first = lead.name.split(' ')[0]
  const text = lead.need ? t('v2.leads.followUpMsg', { name: first, need: lead.need }) : t('v2.leads.followUpMsgNoNeed', { name: first })
  return `https://wa.me/91${lead.phone}?text=${encodeURIComponent(String(text))}`
}

export function isoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addDays(n: number) {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return isoDay(d)
}

/** Demo build: sample customers are not real people, so their chat and call buttons only explain what would happen. */
export const demoOnly = (lead: LeadData) => (e: { preventDefault(): void }) => {
  if (import.meta.env.VITE_DEMO !== '1' || !(lead as LeadData & { sample?: boolean }).sample) return
  e.preventDefault()
  toast(i18n.t('demo.waToast', { name: lead.name || i18n.t('demo.theCustomer') }))
}
