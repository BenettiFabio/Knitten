import { useEffect, useState } from 'react'
import { chartWidth } from '../core/chart'
import type { Shared } from '../storage/link'
import { listProjects } from '../storage/projects'
import type { Project } from '../storage/recipe'
import { Dialog } from '../ui/Dialog'
import { Swatch } from './Swatch'
import { saveNow, useStore } from './store'

const when = (time: number) => new Date(time).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

/** What to do with a chart that came with a link. Nothing is touched before the person chooses. */
export function IncomingDialog({ shared, problem, onClose }: { shared: Shared | null; problem: string; onClose(): void }) {
  const { open, create } = useStore()
  const [mine, setMine] = useState<Project | null>()
  const own = shared?.own
  useEffect(() => {
    void saveNow()
      .then(listProjects)
      .then((all) => setMine(all.find((p) => p.id === own?.id) ?? null), () => setMine(null))
  }, [own])
  if (!shared) {
    return (
      <Dialog title="Schema ricevuto" onClose={onClose}>
        <p className="error" role="alert">
          {problem}
        </p>
      </Dialog>
    )
  }
  const { recipe } = shared
  const done = (act: () => void) => () => {
    act()
    onClose()
  }
  const arrive = () => useStore.getState().adopt({ ...recipe, ...own! })
  const same = mine && mine.updatedAt === own?.updatedAt
  const newer = mine && own && own.updatedAt > mine.updatedAt
  return (
    <Dialog title="Schema ricevuto" onClose={onClose}>
      <div className="project">
        <Swatch chart={recipe.chart} color={recipe.color} />
        <span>
          <strong>{recipe.name}</strong>
          <small>
            {chartWidth(recipe.chart)} × {recipe.chart.rows.length}
          </small>
        </span>
      </div>
      {mine && !same && (
        <p className="notice">
          {newer
            ? `Hai già questo progetto, modificato qui il ${when(mine.updatedAt)}. Quello del link è più recente: ${when(own!.updatedAt)}.`
            : `Attenzione: la copia su questo dispositivo è più recente (${when(mine.updatedAt)}) di quella del link (${when(own!.updatedAt)}).`}
        </p>
      )}
      {same && <p>Questo progetto è già qui, identico.</p>}
      {mine !== undefined && (
        <div className="actions">
          {same ? (
            <button className="primary" onClick={done(() => open(mine))}>
              Apri
            </button>
          ) : mine ? (
            <>
              <button className={newer ? 'primary' : 'secondary'} onClick={done(arrive)}>
                Sostituisci il mio
              </button>
              <button className={newer ? 'secondary' : 'primary'} onClick={done(() => create({ ...recipe, name: `${recipe.name.slice(0, 72)} (copia)` }))}>
                Tieni tutti e due
              </button>
            </>
          ) : (
            <button className="primary" onClick={done(own ? arrive : () => create(recipe))}>
              Aggiungi ai miei progetti
            </button>
          )}
          <button className="text-button" onClick={onClose}>
            Lascia stare
          </button>
        </div>
      )}
      <p className="hint">Il progetto aperto adesso resta salvato.</p>
    </Dialog>
  )
}
