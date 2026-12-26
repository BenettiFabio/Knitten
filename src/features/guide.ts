import readme from '../../README.md?raw'

export interface Block {
  kind: 'text' | 'list' | 'steps'
  /** Lines with **button names** in bold. */
  lines: string[]
}

export interface Topic {
  title: string
  blocks: Block[]
}

/** Reads the small part of Markdown the guide uses: headings, paragraphs and lists. */
export function readGuide(text: string): Topic[] {
  const guide = text.replace(/\r/g, '').split(/<!-- (?:fine )?guida.*?-->/)[1] ?? ''
  return guide
    .split(/^## /m)
    .slice(1)
    .map((part) => {
      const [title, ...rest] = part.split('\n')
      const blocks: Block[] = []
      for (const paragraph of rest.join('\n').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)) {
        const kind = paragraph.startsWith('- ') ? 'list' : /^\d+\. /.test(paragraph) ? 'steps' : 'text'
        blocks.push({ kind, lines: paragraph.split('\n').map((l) => (kind === 'text' ? l : l.replace(/^(- |\d+\. )/, ''))) })
      }
      return { title: title!.trim(), blocks }
    })
}

export const GUIDE = readGuide(readme)
