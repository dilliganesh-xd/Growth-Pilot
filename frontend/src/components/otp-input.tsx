import { useRef } from 'react'
import { cn } from '@/lib/utils'

/** Six boxes that behave like one field: typing, backspace, paste and SMS autofill all work. */
export function OtpInput({ value, onChange, invalid, autoFocus }: { value: string; onChange: (v: string) => void; invalid?: boolean; autoFocus?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const digits = value.padEnd(6, ' ').slice(0, 6).split('')

  function setAt(i: number, d: string) {
    const arr = value.padEnd(6, ' ').slice(0, 6).split('')
    arr[i] = d
    onChange(arr.join('').replace(/\s+$/g, '').replace(/\s/g, ''))
  }

  return (
    <div className="flex justify-between gap-2" role="group" aria-label="One-time code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          value={d.trim()}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          autoFocus={autoFocus && i === 0}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={invalid || undefined}
          maxLength={i === 0 ? 6 : 1}
          className={cn(
            'h-15 w-full min-w-0 rounded-2xl border bg-surface-2 text-center font-display text-2xl font-bold text-fg transition-[border-color,box-shadow,background-color] focus:bg-surface focus:outline-none focus:ring-4',
            invalid ? 'border-danger focus:ring-danger/20' : 'border-line focus:border-primary focus:ring-primary/20',
          )}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, '')
            if (raw.length > 1) {
              onChange(raw.slice(0, 6))
              refs.current[Math.min(raw.length, 6) - 1]?.focus()
              return
            }
            setAt(i, raw)
            if (raw && i < 5) refs.current[i + 1]?.focus()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !d.trim() && i > 0) refs.current[i - 1]?.focus()
            if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus()
            if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus()
          }}
          onPaste={(e) => {
            const raw = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
            if (raw) {
              e.preventDefault()
              onChange(raw)
              refs.current[Math.min(raw.length, 6) - 1]?.focus()
            }
          }}
        />
      ))}
    </div>
  )
}
