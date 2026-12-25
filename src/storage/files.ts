interface ClaudeHost {
  use(name: 'downloads'): Promise<{ save(file: { filename: string; data: Blob }): Promise<unknown> } | null>
}

const slug = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase() || 'schema'

export const fileName = (name: string, extension: string) => `${slug(name)}.${extension}`

export async function saveFile(filename: string, data: Blob) {
  // Preview pages hosted on claude.ai block normal downloads and offer their own.
  const host = (window as { claude?: ClaudeHost }).claude
  if (host?.use) {
    const downloads = await host.use('downloads')
    if (!downloads) throw new Error('downloads unavailable')
    await downloads.save({ filename, data })
    return
  }
  const url = URL.createObjectURL(data)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export const canvasToPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png'),
  )

/** Fits the sheet on one A4 page. */
export async function canvasToPdf(canvas: HTMLCanvasElement): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ format: 'a4', unit: 'mm', orientation: canvas.width > canvas.height ? 'landscape' : 'portrait' })
  const margin = 8
  const pageW = pdf.internal.pageSize.getWidth() - margin * 2
  const pageH = pdf.internal.pageSize.getHeight() - margin * 2
  const scale = Math.min(pageW / canvas.width, pageH / canvas.height)
  const w = canvas.width * scale
  pdf.addImage(canvas, 'PNG', margin + (pageW - w) / 2, margin, w, canvas.height * scale, undefined, 'FAST')
  return pdf.output('blob')
}
