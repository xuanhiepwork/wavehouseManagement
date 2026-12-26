import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// import App from './App.tsx'
import App from './workspace/WorkspaceApp'
import { cleanAttributionPath } from './utils/clean-attribution'

const cleanPath = cleanAttributionPath(window.location.href)
if (cleanPath !== null) {
  window.history.replaceState(window.history.state, '', window.location.origin + cleanPath)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
