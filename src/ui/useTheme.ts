import { useEffect, useState } from 'react'
import type { ChartTheme } from '../render/chart'

/** Resolves a colour token to a plain value: canvas does not understand every CSS colour function. */
function resolve(names: string[]): string[] {
  const probe = document.createElement('i')
  document.body.append(probe)
  const values = names.map((n) => {
    probe.style.color = `var(${n})`
    return getComputedStyle(probe).color
  })
  probe.remove()
  return values
}

const read = (): ChartTheme => {
  const [ink, paper, grid, gridStrong, alert, accent] = resolve(['--ink', '--paper', '--grid', '--grid-strong', '--alert', '--accent']) as [string, string, string, string, string, string]
  return { ink, paper, grid, gridStrong, alert, accent }
}

/** Canvas colours, refreshed when the light/dark theme changes or the web font arrives. */
export function useChartTheme(): ChartTheme {
  const [theme, setTheme] = useState(read)
  useEffect(() => {
    const update = () => setTheme(read())
    const media = matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', update)
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributeFilter: ['data-theme', 'data-mode', 'data-mood'] })
    void document.fonts.load('700 16px "Nunito Variable"').then(update, () => {})
    return () => {
      media.removeEventListener('change', update)
      observer.disconnect()
    }
  }, [])
  return theme
}
