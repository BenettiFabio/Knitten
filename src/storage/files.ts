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

export interface TextLine {
  text: string
  title?: boolean
}

/** The sheet on one A4 page, then the text on as many as it takes. */
export async function canvasToPdf(canvas: HTMLCanvasElement, lines: TextLine[] = []): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ format: 'a4', unit: 'mm', orientation: canvas.width > canvas.height ? 'landscape' : 'portrait' })
  const margin = 8
  const pageW = pdf.internal.pageSize.getWidth() - margin * 2
  const pageH = pdf.internal.pageSize.getHeight() - margin * 2
  const scale = Math.min(pageW / canvas.width, pageH / canvas.height)
  const w = canvas.width * scale
  pdf.addImage(canvas, 'PNG', margin + (pageW - w) / 2, margin, w, canvas.height * scale, undefined, 'FAST')
  if (lines.length) {
    const [side, bottom] = [18, 279]
    pdf.addPage('a4', 'portrait')
    let y = 22
    for (const { text, title } of lines) {
      pdf.setFont('helvetica', title ? 'bold' : 'normal').setFontSize(title ? 15 : 11)
      if (title) y += 4
      // Standard PDF fonts only have western characters.
      const printable = text.replace(/[‘’]/g, "'").replace(/[^\x20-\xff]/g, '')
      for (const part of pdf.splitTextToSize(printable, 210 - side * 2) as string[]) {
        if (y > bottom) {
          pdf.addPage('a4', 'portrait')
          y = 22
        }
        pdf.text(part, side, y)
        y += title ? 8 : 5.4
      }
      y += 1.6
    }
  }
  return pdf.output('blob')
}
