import { useEffect, useState } from 'react'
import type { ChartTheme } from '../render/chart'

const read = (): ChartTheme => {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name).trim()
  return { ink: v('--ink'), paper: v('--paper'), grid: v('--grid'), gridStrong: v('--grid-strong'), alert: v('--alert') }
}

/** Canvas colours, refreshed when the light/dark theme changes or the web font arrives. */
export function useChartTheme(): ChartTheme {
  const [theme, setTheme] = useState(read)
  useEffect(() => {
    const update = () => setTheme(read())
    const media = matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', update)
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    void document.fonts.load('700 16px "Nunito Variable"').then(update, () => {})
    return () => {
      media.removeEventListener('change', update)
      observer.disconnect()
    }
  }, [])
  return theme
}
