/** Client-side PDF export: each [data-pdf-block] becomes an image on A4 pages (keeps Tamil/Hindi shaping exact). */

/**
 * The embedded font CSS covers every subset of every font (~2 MB with Tamil and Hindi), and it is
 * copied into each section image. Keep only @font-face blocks whose unicode-range covers a character
 * that actually appears in the report, which is usually under a tenth of that.
 */
function onlyFontsUsed(css: string, text: string) {
  const codes = new Set(Array.from(text, (ch) => ch.codePointAt(0)!))
  const used = (range: string) =>
    range.split(',').some((part) => {
      const [a, b] = part.trim().replace(/^U\+/i, '').split('-')
      if (a.includes('?')) {
        const lo = parseInt(a.replace(/\?/g, '0'), 16)
        const hi = parseInt(a.replace(/\?/g, 'F'), 16)
        for (const c of codes) if (c >= lo && c <= hi) return true
        return false
      }
      const lo = parseInt(a, 16)
      const hi = b ? parseInt(b, 16) : lo
      for (const c of codes) if (c >= lo && c <= hi) return true
      return false
    })
  return css.replace(/@font-face\s*\{[^}]*\}/g, (block) => {
    const m = block.match(/unicode-range:\s*([^;}]+)/i)
    return !m || used(m[1]) ? block : ''
  })
}

export async function downloadPdf(root: HTMLElement, fileName: string) {
  const [{ toCanvas, getFontEmbedCSS }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')])
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#ffffff'
  const fontEmbedCSS = onlyFontsUsed(await getFontEmbedCSS(root).catch(() => ''), root.innerText)
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' })
  const W = pdf.internal.pageSize.getWidth()
  const H = pdf.internal.pageSize.getHeight()
  const M = 28
  const width = W - M * 2
  let y = M
  pdf.setFillColor(bg)
  pdf.rect(0, 0, W, H, 'F')
  const blocks = Array.from(root.querySelectorAll<HTMLElement>('[data-pdf-block]'))
  // Charts and bars animate in when first scrolled into view. Pass over every block so they
  // all draw, give the animations time to finish, then put the owner back where they were.
  const startY = window.scrollY
  for (const block of blocks) {
    block.scrollIntoView({ block: 'center' })
    await new Promise((r) => setTimeout(r, 90))
  }
  await new Promise((r) => setTimeout(r, 1800))
  window.scrollTo({ top: startY })
  document.documentElement.classList.add('pdf-capture')
  try {
    for (const block of blocks) {
      const canvas = await toCanvas(block, {
        pixelRatio: 2, backgroundColor: bg, fontEmbedCSS, cacheBust: true,
        filter: (n) => !(n instanceof HTMLElement && n.dataset.pdfSkip !== undefined),
      })
      const h = (canvas.height / canvas.width) * width
      if (y + h > H - M && y > M) {
        pdf.addPage()
        pdf.setFillColor(bg)
        pdf.rect(0, 0, W, H, 'F')
        y = M
      }
      if (h <= H - M * 2) {
        pdf.addImage(canvas, 'JPEG', M, y, width, h, undefined, 'FAST')
        y += h + 14
        continue
      }
      // Taller than a page: slice it.
      const slicePx = Math.floor(((H - M * 2) / width) * canvas.width)
      for (let top = 0; top < canvas.height; top += slicePx) {
        const part = document.createElement('canvas')
        part.width = canvas.width
        part.height = Math.min(slicePx, canvas.height - top)
        part.getContext('2d')!.drawImage(canvas, 0, -top)
        if (top > 0) {
          pdf.addPage()
          pdf.setFillColor(bg)
          pdf.rect(0, 0, W, H, 'F')
          y = M
        }
        const ph = (part.height / part.width) * width
        pdf.addImage(part, 'JPEG', M, y, width, ph, undefined, 'FAST')
        y += ph + 14
      }
    }
  } finally {
    document.documentElement.classList.remove('pdf-capture')
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(pdf.output('blob'))
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
