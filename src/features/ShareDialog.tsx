import qrcode from 'qrcode-generator'
import { useEffect, useMemo, useState } from 'react'
import { LONG_LINK, QR_LIMIT, toLink } from '../storage/link'
import { Dialog } from '../ui/Dialog'
import { Choice } from './Choice'
import { useStore } from './store'

/** Always dark on white, whatever the theme: cameras need the contrast. */
function QrCode({ text }: { text: string }) {
  const { path, size } = useMemo(() => {
    const code = qrcode(0, 'L')
    code.addData(text, 'Byte')
    code.make()
    const n = code.getModuleCount()
    let d = ''
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`
    return { path: d, size: n + 8 }
  }, [text])
  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Codice QR con lo schema" shapeRendering="crispEdges">
      <path fill="#fff" d={`M0 0h${size}v${size}H0z`} />
      <path fill="#000" d={path} />
    </svg>
  )
}

export function ShareDialog({ onClose }: { onClose(): void }) {
  const project = useStore((s) => s.project)
  const [who, setWho] = useState<'me' | 'other'>('me')
  const [link, setLink] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    let current = true
    setLink('')
    toLink(project, who === 'me', location.origin + location.pathname).then(
      (made) => current && setLink(made),
      () => current && setMessage('Questo browser non riesce a creare il link. Usa Scarica ricetta.'),
    )
    return () => {
      current = false
    }
  }, [project, who])

  const copy = () =>
    navigator.clipboard.writeText(link).then(
      () => setMessage('Link copiato: incollalo in un messaggio.'),
      () => setMessage('Non riesco a copiare il link. Usa Scarica ricetta.'),
    )
  const send = async () => {
    try {
      await navigator.share({ title: project.name, url: link })
    } catch (e) {
      // Closing the share sheet is not a problem to report.
      if ((e as Error).name !== 'AbortError') await copy()
    }
  }
  return (
    <Dialog title="Condividi" onClose={onClose}>
      <p>Il link contiene tutto lo schema: chi lo apre lo trova nell’app, senza file e senza account.</p>
      <Choice<'me' | 'other'>
        legend="Per chi è?"
        value={who}
        onChange={(w) => {
          setMessage('')
          setWho(w)
        }}
        options={[
          ['me', 'Per me, su un altro dispositivo'],
          ['other', 'Per un’altra persona'],
        ]}
      />
      <p className="hint">{who === 'me' ? 'Porta con sé anche le note e il punto a cui è arrivato il lavoro.' : 'Le note e il punto raggiunto restano fuori.'}</p>
      <div className="actions">
        {'share' in navigator && (
          <button className="primary" disabled={!link} onClick={() => void send()}>
            Manda il link
          </button>
        )}
        <button className={'share' in navigator ? 'secondary' : 'primary'} disabled={!link} onClick={() => void copy()}>
          Copia il link
        </button>
      </div>
      <p role="status" className="hint">
        {message}
      </p>
      {link.length > LONG_LINK && <p className="notice">Lo schema è grande e il link è molto lungo: qualche app potrebbe tagliarlo. Se non si apre, usa Scarica ricetta.</p>}
      {link &&
        (link.length <= QR_LIMIT ? (
          <section>
            <h3>Dal computer al telefono</h3>
            <p className="hint">Inquadra il codice con la fotocamera del telefono.</p>
            <QrCode text={link} />
          </section>
        ) : (
          <p className="hint">Questo schema è troppo grande per un codice QR: mandati il link in un messaggio.</p>
        ))}
      <p className="hint">Il link è una copia di adesso: se poi cambi lo schema, mandane uno nuovo.</p>
    </Dialog>
  )
}
