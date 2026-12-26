import { useEffect, useMemo, useState } from 'react'
import { isColorwork, rowTerms, validate } from '../core/chart'
import { cm, heightInCm } from '../core/gauge'
import { castOnText, chains, groupsText, rowInstructions, rowText, turningChains } from '../core/instructions'
import { loopOf, nextRow, onWrongSide, placeIn, previousRow, START, type Progress } from '../core/progress'
import { Icon } from '../ui/Icon'
import { InstructionsDialog } from './InstructionsDialog'
import { useStore } from './store'

/** Keeps the screen on while knitting, where the browser allows it. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let over = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const got = await navigator.wakeLock?.request('screen')
        if (over) await got?.release()
        else lock = got
      } catch {
        // Low battery or an older browser: the screen turns off as usual.
      }
    }
    void ask()
    // The lock is lost whenever the page is hidden.
    document.addEventListener('visibilitychange', ask)
    return () => {
      over = true
      document.removeEventListener('visibilitychange', ask)
      void lock?.release()
    }
  }, [])
}

export function WorkPanel() {
  const { project, setProgress, setWorking } = useStore()
  const { chart, gauge, color } = project
  const [all, setAll] = useState(false)
  const [confirming, setConfirming] = useState(false)
  useWakeLock()
  const issues = useMemo(() => validate(chart), [chart])

  const place = placeIn(chart, project.progress)
  const { row, times, done } = place
  const loop = loopOf(chart)
  const { One: word, Many, to, done: finished, dones } = rowTerms(chart)
  const first = row === 0 && times === 1
  const turn = first ? 0 : turningChains(chart, row)
  const wrongSide = onWrongSide(chart, place)
  const r = useMemo(() => rowInstructions(chart, row, wrongSide), [chart, row, wrongSide])
  const colored = isColorwork(chart)
  const issue = issues.find((i) => i.row === row)
  const atLoopEnd = row === loop.last
  const atTop = row === chart.rows.length - 1
  const used = new Set([...r.before, ...(r.repeat ?? []), ...r.after].flatMap((g) => g.steps.map((s) => s.color)))

  const go = (p: Progress) => {
    setConfirming(false)
    setProgress(p)
  }
  return (
    <section className="work" aria-label="Lavoro in corso">
      <header>
        <div aria-live="polite">
          <h2>
            {word} {row + 1} <small>di {chart.rows.length}</small>
          </h2>
          <p className="side">
            {chart.construction === 'flat' ? (wrongSide ? 'Rovescio del lavoro, da sinistra →' : 'Diritto del lavoro, da destra ←') : 'Leggi da destra ←'}
          </p>
        </div>
        <button className="exit" onClick={() => setWorking(false)}>
          <Icon name="close" />
          Esci
        </button>
      </header>
      {issue && <p className="error">{issue.message}</p>}
      <p className="row-text">
        {first && chart.craft && `${castOnText(chart)} `}
        {turn > 0 && `${chains(turn)}, `}
        {r.repeat ? (
          <>
            {r.before.length > 0 && `${groupsText(r.before, colored)}, `}
            <mark>ripeti [{groupsText(r.repeat, colored)}]</mark>
            {r.after.length > 0 && `, ${groupsText(r.after, colored)}`}
          </>
        ) : (
          rowText(chart, r)
        )}
      </p>
      {colored && (
        <div className="yarn-key">
          {[color, ...(chart.accents ?? [])].map((hex, i) =>
            used.has(i) ? (
              <span key={i}>
                <i style={{ background: hex }} />
                Filo {i + 1}
              </span>
            ) : null,
          )}
        </div>
      )}
      <p className="side">
        {Many} {dones}: {done}
        {gauge && done > 0 && `, circa ${cm(heightInCm(gauge, done))}`}
        {times > 1 && ` · Ripetizione ${times}`}
      </p>
      <div className="steps">
        <button className="secondary" disabled={row === 0 && times === 1} onClick={() => go(previousRow(chart, place))}>
          Indietro
        </button>
        <button className="primary" onClick={() => go(nextRow(chart, place, atLoopEnd))}>
          {atLoopEnd ? `Fatto, ripeti da ${loop.first + 1}` : `${word} ${finished}`}
        </button>
        {atLoopEnd && !atTop && (
          <button className="secondary wide-step" onClick={() => go(nextRow(chart, place, false))}>
            Fatto, basta ripetere: vai {to} {row + 2}
          </button>
        )}
      </div>
      <div className="links">
        <button onClick={() => setAll(true)}>
          <Icon name="list" />
          Tutte le istruzioni
        </button>
        <button
          disabled={!done && !row}
          onClick={() => {
            if (confirming) go(START)
            setConfirming(!confirming)
          }}
        >
          {confirming ? 'Sicuro? Azzera tutto' : 'Azzera'}
        </button>
      </div>
      {all && <InstructionsDialog onClose={() => setAll(false)} />}
    </section>
  )
}
