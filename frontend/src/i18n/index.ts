import i18n from 'i18next'
import { initReactI18next, useTranslation } from 'react-i18next'
import { storage } from '@/lib/utils'
import type { Lang, Tr, TrList } from '@/lib/types'
import en from './en'
import hi from './hi'
import ta from './ta'

export const LANGS: { code: Lang; native: string; english: string }[] = [
  { code: 'en', native: 'English', english: 'English' },
  { code: 'ta', native: 'தமிழ்', english: 'Tamil' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi' },
]

export const langStore = storage<Lang>('ingage.lang', 'en')

function initialLang(): Lang {
  const saved = langStore.get()
  if (saved && ['en', 'ta', 'hi'].includes(saved)) return saved
  const nav = navigator.language?.slice(0, 2)
  return nav === 'ta' || nav === 'hi' ? nav : 'en'
}

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ta: { translation: ta }, hi: { translation: hi } },
  lng: initialLang(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnObjects: true,
})

document.documentElement.lang = i18n.language
i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
  langStore.set(lng as Lang)
})

/** t() for UI strings plus pick() for server content that arrives in all languages. */
export function useT() {
  const { t, i18n: inst } = useTranslation()
  const lang = (inst.language || 'en') as Lang
  const pick = (v: Tr | null | undefined) => (v ? v[lang] || v.en || '' : '')
  const pickList = (v: TrList | null | undefined) => (v ? (v[lang]?.length ? v[lang] : v.en) || [] : [])
  const tl = <T,>(key: string) => t(key, { returnObjects: true }) as unknown as T
  return { t, tl, pick, pickList, lang }
}

export default i18n
