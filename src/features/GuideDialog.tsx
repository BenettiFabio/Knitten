import { Dialog } from '../ui/Dialog'
import { Icon } from '../ui/Icon'
import { GUIDE, type Block } from './guide'

const rich = (line: string) => line.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))

function Lines({ kind, lines }: Block) {
  if (kind === 'text') return <p>{rich(lines.join(' '))}</p>
  const List = kind === 'steps' ? 'ol' : 'ul'
  return (
    <List>
      {lines.map((l) => (
        <li key={l}>{rich(l)}</li>
      ))}
    </List>
  )
}

export function GuideDialog({ onClose }: { onClose(): void }) {
  return (
    <Dialog title="Guida" onClose={onClose}>
      <p className="hint">Tocca un argomento per aprirlo. Le parole in grassetto sono i nomi dei pulsanti.</p>
      <div>
        {GUIDE.map(({ title, blocks }, i) => (
          <details className="guide" key={title} open={i === 0}>
            <summary>
              {title}
              <Icon name="plus" />
            </summary>
            <div>
              {blocks.map((b, n) => (
                <Lines key={n} {...b} />
              ))}
            </div>
          </details>
        ))}
      </div>
    </Dialog>
  )
}
