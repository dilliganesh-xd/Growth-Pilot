import { Generator } from './generator'
import { Card, IconTile } from './ui/primitives'
import { useT } from '@/i18n'
import { AI_KIND_META } from '@/lib/icons'
import type { AiKind } from '@/lib/types'
import { cn } from '@/lib/utils'

/** "Write with AI": pick what to write in one row of tabs, the writer opens right under it. */
export function WriterTabs({ kinds, selected, onSelect, source, optional }: {
  kinds: AiKind[]; selected: AiKind; onSelect: (k: AiKind) => void; source: string; optional?: boolean
}) {
  const { t } = useT()
  return (
    <Card className="overflow-hidden p-0">
      <div className="scrollbar-none flex gap-2 overflow-x-auto border-b border-line p-3" role="tablist">
        {kinds.map((kind) => {
          const on = kind === selected
          const Icon = AI_KIND_META[kind].icon
          return (
            <button key={kind} type="button" role="tab" aria-selected={on} onClick={() => onSelect(kind)}
              className={cn('flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[14px] font-semibold transition-colors duration-200',
                on ? 'border-transparent bg-contrast text-contrast-fg' : 'border-line bg-surface text-fg hover:border-line-strong')}>
              <Icon weight="fill" className="h-[18px] w-[18px]" style={{ color: on ? undefined : AI_KIND_META[kind].color }} />
              {t(`studio.kinds.${kind}.t`)}
            </button>
          )
        })}
      </div>
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-3">
          <IconTile icon={AI_KIND_META[selected].icon} color={AI_KIND_META[selected].color} size="sm" />
          <div className="min-w-0">
            <h3 className="text-[17px] font-bold leading-tight text-fg">{t(`studio.kinds.${selected}.t`)}</h3>
            <p className="text-[13px] text-muted">{t(`studio.kinds.${selected}.d`)}</p>
          </div>
        </div>
        <Generator key={selected} kind={selected} source={source} placeholder={t(`studio.kinds.${selected}.p`)} optional={optional} />
      </div>
    </Card>
  )
}
