import type { Chart } from './chart'

/** Where the person is while knitting. */
export interface Progress {
  row: number
  /** Which repetition is being worked, from 1. */
  times: number
  /** Rows worked in all, for the length. */
  done: number
}

export const START: Progress = { row: 0, times: 1, done: 0 }

/** Rows worked again and again: the repeat frame, or the whole chart. */
export const loopOf = ({ repeat, rows }: Chart) =>
  repeat ? { first: repeat.row, last: repeat.row + repeat.height - 1 } : { first: 0, last: rows.length - 1 }

/** Keeps the place inside the chart, which may have been resized since. */
export const placeIn = (chart: Chart, p: Progress = START): Progress =>
  p.row < chart.rows.length ? p : { ...p, row: chart.rows.length - 1 }

/** Repeating an odd number of rows swaps the sides each time. */
export function onWrongSide(chart: Chart, { row, times }: Progress) {
  const { first, last } = loopOf(chart)
  return chart.construction === 'flat' && (row + (times - 1) * (last - first + 1)) % 2 === 1
}

/** After the last row of the loop there is a choice: `again` goes back to its first row. */
export function nextRow(chart: Chart, p: Progress, again: boolean): Progress {
  const { first, last } = loopOf(chart)
  if (again && p.row === last) return { row: first, times: p.times + 1, done: p.done + 1 }
  return p.row + 1 < chart.rows.length ? { ...p, row: p.row + 1, done: p.done + 1 } : p
}

export function previousRow(chart: Chart, p: Progress): Progress {
  const { first, last } = loopOf(chart)
  const done = Math.max(0, p.done - 1)
  if (p.row === first && p.times > 1) return { row: last, times: p.times - 1, done }
  return p.row > 0 ? { ...p, row: p.row - 1, done } : p
}
