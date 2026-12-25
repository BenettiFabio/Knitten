import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/fredoka/index.css'
import '@fontsource-variable/nunito/index.css'
import './ui/styles.css'
import { App } from './features/App'
import { applyAppearance, readAppearance } from './ui/appearance'

applyAppearance(readAppearance())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
