import './probe.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ProbeControl } from './ProbeControl'
import { ProbeOverlay } from './ProbeOverlay'

const view = new URLSearchParams(window.location.search).get('view')
document.body.classList.add(view === 'overlay' ? 'overlay' : 'control')

createRoot(document.getElementById('root')!).render(
  <StrictMode>{view === 'overlay' ? <ProbeOverlay /> : <ProbeControl />}</StrictMode>
)
