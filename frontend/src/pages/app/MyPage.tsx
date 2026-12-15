import { ArrowSquareOut as POpen, Copy as PCopy, Link as PLink, ShareNetwork as PShare, WhatsappLogo as PWhatsapp } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Card, Chip, Field, Input, Skeleton, Textarea } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, useLinks, usePage } from '@/lib/queries'
import type { LinkChannel, LinkData, PageData } from '@/lib/types'
import { copyText } from '@/lib/utils'

const CHANNELS: LinkChannel[] = ['bio', 'instagram', 'facebook', 'whatsapp', 'youtube', 'x', 'other']

function CopyButton({ text, label, iconOnly }: { text: string; label?: string; iconOnly?: boolean }) {
  const { t } = useT()
  const [done, setDone] = useState(false)
  return (
    <Button size="sm" variant="secondary" aria-label={iconOnly ? t('v2.page.copy') : undefined} onClick={async () => { if (await copyText(text)) { setDone(true); setTimeout(() => setDone(false), 1500) } }}>
      {done ? <Check className="h-4 w-4 text-success" /> : <PCopy weight="bold" className="h-4 w-4" />}{iconOnly ? null : done ? t('v2.page.copied') : label ?? t('v2.page.copy')}
    </Button>
  )
}

async function shareUrl(url: string, title: string) {
  try {
    if (navigator.share) {
      await navigator.share({ url, title })
      return
    }
  } catch {
    return
  }
  await copyText(url)
  toast.success(title)
}

function PageCard({ page }: { page: PageData }) {
  const { t } = useT()
  const errText = useErrorText()
  const [d, setD] = useState(page)
  useEffect(() => setD(page), [page])
  const save = useMutation({
    mutationFn: () => api.patch<PageData>('page', { headline: d.headline, about: d.about, offer: d.offer, enabled: d.enabled, slug: d.slug }),
    onSuccess: (r) => {
      queryClient.setQueryData(['page'], r)
      toast.success(t('v2.page.saved'))
    },
    onError: (e) => toast.error(errText(e)),
  })
  return (
    <Card className="space-y-4 p-5">
      <div>
        <h2 className="text-lg font-extrabold text-fg">{t('v2.page.pageTitle')}</h2>
        <p className="text-sm text-muted">{t('v2.page.pageSub')}</p>
      </div>
      <div className="rounded-2xl bg-surface-2 p-3">
        <p className="break-all font-semibold text-fg">{page.url}</p>
        <p className="mt-0.5 text-xs text-muted">{t('v2.page.views', { count: page.views })} · {t('v2.page.leads', { count: page.leads })}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <CopyButton text={page.url} />
          <Button size="sm" variant="secondary" onClick={() => shareUrl(page.url, t('v2.page.copied'))}><PShare weight="bold" className="h-4 w-4" />{t('v2.page.share')}</Button>
          <a href={page.url} target="_blank" rel="noopener" className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary hover:underline"><POpen weight="bold" className="h-4 w-4" />{t('v2.page.open')}</a>
        </div>
      </div>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" checked={d.enabled} onChange={(e) => setD({ ...d, enabled: e.target.checked })} className="h-5 w-5 accent-[var(--primary)]" />
        <span className="font-semibold text-fg">{t('v2.page.enabled')}</span>
      </label>
      <Field label={t('v2.page.address')} htmlFor="pg-slug"><Input id="pg-slug" value={d.slug} maxLength={40} onChange={(e) => setD({ ...d, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} /></Field>
      <Field label={t('v2.page.headline')} htmlFor="pg-h"><Input id="pg-h" value={d.headline} maxLength={80} placeholder={t('v2.page.headlinePh')} onChange={(e) => setD({ ...d, headline: e.target.value })} /></Field>
      <Field label={t('v2.page.offer')} htmlFor="pg-o"><Input id="pg-o" value={d.offer} maxLength={80} onChange={(e) => setD({ ...d, offer: e.target.value })} /></Field>
      <Field label={t('v2.page.about')} htmlFor="pg-a"><Textarea id="pg-a" rows={3} value={d.about} maxLength={400} onChange={(e) => setD({ ...d, about: e.target.value })} /></Field>
      <Button onClick={() => save.mutate()} loading={save.isPending}>{t('v2.page.save')}</Button>
    </Card>
  )
}

function LinksCard({ links }: { links: LinkData[] }) {
  const { t } = useT()
  const errText = useErrorText()
  const [label, setLabel] = useState('')
  const [channel, setChannel] = useState<LinkChannel>('bio')
  const [text, setText] = useState('')
  const make = useMutation({
    mutationFn: () => api.post<LinkData>('links', { label, channel, text }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['links'] })
      setLabel('')
      setText('')
    },
    onError: (e) => toast.error(errText(e)),
  })
  return (
    <Card className="space-y-4 p-5">
      <div>
        <h2 className="text-lg font-extrabold text-fg">{t('v2.page.linksTitle')}</h2>
        <p className="text-sm text-muted">{t('v2.page.linksSub')}</p>
      </div>
      {links.length === 0 ? <p className="text-sm text-muted">{t('v2.page.linksEmpty')}</p> : (
        <ul className="divide-y divide-line">
          {links.map((l) => (
            <li key={l.id} className="flex items-center gap-3 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#25D366]/15 text-[#128C7E]"><PWhatsapp weight="fill" className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-fg">{l.label}</span>
                <span className="block truncate text-xs text-muted">{l.url}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-display text-lg font-bold tabular text-fg">{l.clicks}</span>
                <span className="block text-[11px] text-muted">{t('v2.page.clicksLabel')}</span>
              </span>
              <CopyButton text={l.url} iconOnly />
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-3 rounded-2xl border border-line p-4">
        <Field label={t('v2.page.label')} htmlFor="ln-l"><Input id="ln-l" value={label} maxLength={80} placeholder={t('v2.page.labelPh')} onChange={(e) => setLabel(e.target.value)} /></Field>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-fg">{t('v2.page.channel')}</legend>
          <div className="flex flex-wrap gap-1.5">{CHANNELS.map((c) => <Chip key={c} selected={channel === c} onClick={() => setChannel(c)} className="min-h-9 px-3 py-1 text-sm">{t(`v2.page.channels.${c}`)}</Chip>)}</div>
        </fieldset>
        <Field label={t('v2.page.text')} htmlFor="ln-t"><Input id="ln-t" value={text} maxLength={200} placeholder={t('v2.page.textPh')} onChange={(e) => setText(e.target.value)} /></Field>
        <Button onClick={() => make.mutate()} loading={make.isPending} disabled={!label.trim()}><PLink weight="bold" className="h-4 w-4" />{t('v2.page.make')}</Button>
      </div>
    </Card>
  )
}

/** v2 "My page & links": the public enquiry page and WhatsApp links that count clicks. */
export default function MyPage() {
  const { t } = useT()
  const page = usePage()
  const links = useLinks()
  return (
    <div className="space-y-5">
      <PageHeader title={t('v2.page.title')} sub={t('v2.page.sub')} />
      {page.isLoading ? <Skeleton className="h-80" /> : page.isError || !page.data ? <ErrorState onRetry={() => page.refetch()} /> : <PageCard page={page.data} />}
      {links.isLoading ? <Skeleton className="h-60" /> : links.data ? <LinksCard links={links.data.links} /> : null}
    </div>
  )
}
