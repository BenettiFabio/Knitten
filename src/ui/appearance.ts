export const MOODS = [
  { id: 'berry', name: 'Frutti di bosco' },
  { id: 'forest', name: 'Bosco' },
  { id: 'sea', name: 'Mare' },
  { id: 'lavender', name: 'Lavanda' },
  { id: 'honey', name: 'Miele' },
  { id: 'slate', name: 'Ardesia' },
] as const

export interface Appearance {
  mood: (typeof MOODS)[number]['id']
  mode: 'auto' | 'light' | 'dark'
}

const KEY = 'appearance'

export function readAppearance(): Appearance {
  let saved: Partial<Appearance> = {}
  try {
    saved = (JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}) as Partial<Appearance>
  } catch {
    // Storage blocked or damaged: fall back to the defaults.
  }
  return {
    mood: MOODS.find((m) => m.id === saved.mood)?.id ?? 'berry',
    mode: saved.mode === 'light' || saved.mode === 'dark' ? saved.mode : 'auto',
  }
}

export function applyAppearance({ mood, mode }: Appearance) {
  const root = document.documentElement
  root.dataset.mood = mood
  if (mode === 'auto') delete root.dataset.mode
  else root.dataset.mode = mode
  const bar = getComputedStyle(root).getPropertyValue('--berry')
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', bar.trim())
  try {
    localStorage.setItem(KEY, JSON.stringify({ mood, mode }))
  } catch {
    // Still applied for this visit.
  }
}
