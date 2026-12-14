import { Microphone as PMic, Stop as PStop } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

/* The phone's own speech-to-text (Web Speech API: Chrome on Android, Edge, Safari). Owners tap, speak in
   Tamil, Hindi or English, and the words go into the box. Where the phone cannot do it, the mic is not shown. */

interface SpeechResult { isFinal: boolean; 0: { transcript: string } }
interface SpeechEvent { resultIndex: number; results: ArrayLike<SpeechResult> }
interface Recognition {
  lang: string; interimResults: boolean; continuous: boolean
  onresult: ((e: SpeechEvent) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null
  start: () => void; stop: () => void; abort: () => void
}
type RecognitionCtor = new () => Recognition

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const canSpeak = () => typeof window !== 'undefined' && !!recognitionCtor()

const SPEECH_LANG: Record<string, string> = { en: 'en-IN', ta: 'ta-IN', hi: 'hi-IN' }

/**
 * Tap to speak, tap again (or pause) to stop. `onText(text, final)` gets the words heard so far: the field shows
 * them live, and the final words stay. `base` is what was in the field before the owner started speaking.
 */
export function MicButton({ value, onChange, className }: { value: string; onChange: (v: string) => void; className?: string }) {
  const { t, lang } = useT()
  const [on, setOn] = useState(false)
  const rec = useRef<Recognition | null>(null)
  const base = useRef('')
  const supported = canSpeak()

  useEffect(() => () => rec.current?.abort(), [])

  if (!supported) return null

  function start() {
    const Ctor = recognitionCtor()
    if (!Ctor) return
    const r = new Ctor()
    r.lang = SPEECH_LANG[lang] ?? 'en-IN'
    r.interimResults = true
    r.continuous = false
    base.current = value.trim()
    r.onresult = (e) => {
      let heard = ''
      for (let i = 0; i < e.results.length; i++) heard += e.results[i][0].transcript
      onChange([base.current, heard.trim()].filter(Boolean).join(' '))
    }
    r.onerror = (e) => {
      setOn(false)
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast.error(t('mic.blocked'))
      else if (e.error !== 'aborted' && e.error !== 'no-speech') toast.error(t('mic.failed'))
    }
    r.onend = () => setOn(false)
    rec.current = r
    try {
      r.start()
      setOn(true)
    } catch {
      setOn(false)
    }
  }

  function stop() {
    rec.current?.stop()
    setOn(false)
  }

  return (
    <button type="button" onClick={on ? stop : start} aria-pressed={on} aria-label={on ? t('mic.stop') : t('mic.start')} title={on ? t('mic.stop') : t('mic.start')}
      className={cn('relative grid h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-full text-white shadow-primary transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        on ? 'bg-danger' : 'bg-primary hover:brightness-110', className)}>
      {on && <span className="absolute inset-0 animate-ping rounded-full bg-danger/40 motion-reduce:animate-none" aria-hidden />}
      {on ? <PStop weight="fill" className="relative h-5 w-5" /> : <PMic weight="fill" className="relative h-6 w-6" />}
    </button>
  )
}
