import { cn } from '@/lib/utils'

/** YouTube video id from a watch, youtu.be, embed or Shorts link. */
function youtube(url: string): { id: string; vertical: boolean } | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/)
  return m ? { id: m[1], vertical: url.includes('/shorts/') } : null
}

/** A lesson video: YouTube (privacy-enhanced, no autoplay) or a plain video file. */
export function LessonVideo({ url, title, className }: { url: string; title: string; className?: string }) {
  const yt = youtube(url)
  if (yt) {
    return (
      <div className={cn('mx-auto overflow-hidden rounded-card bg-black shadow-card', yt.vertical ? 'aspect-[9/16] max-w-[320px]' : 'aspect-video', className)}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${yt.id}?rel=0&modestbranding=1&playsinline=1`}
          title={title}
          className="h-full w-full"
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
    )
  }
  return (
    <video src={url} controls playsInline preload="metadata" className={cn('w-full rounded-card bg-black shadow-card', className)}>
      <track kind="captions" />
    </video>
  )
}

/** A lesson picture: rounded, lazy, never wider than the screen. */
export function LessonImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={cn('w-full rounded-card border border-line object-cover shadow-card', className)} />
}
