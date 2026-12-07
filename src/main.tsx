/// <reference types="vite-plugin-pwa/client" />
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'

registerSW({ immediate: true })

// StrictMode is intentionally not used: its dev-only mount/unmount/mount cycle makes drei's <Html>
// labels (each a separate React root) unmount synchronously during a commit, which flooded the
// console with "Attempted to synchronously unmount a root while React was already rendering".
createRoot(document.getElementById('root')!).render(<App />)

