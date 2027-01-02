// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import { fullScreenOnTap } from './lib/fullScreen'
import { guard } from './lib/guard'
import { loadWords } from './lib/lang'
import { loadWeather } from './lib/weather'
import { useUi } from './state/store'
import './styles.css'
import './styles/choose.css'
import './styles/compare.css'
import './styles/enquire.css'
import './styles/staff.css'
import './styles/compass.css'
import './styles/nearby.css'
import './styles/symbols.css'

if (import.meta.env.PROD) guard()
fullScreenOnTap()
void loadWeather().then((weather) => weather && useUi.setState({ weather }))

void loadWords().then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <App />
      </BrowserRouter>
    </StrictMode>,
  ),
)

if (import.meta.env.PROD && 'serviceWorker' in navigator)
  window.addEventListener('load', () => void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}))

if (import.meta.env.PROD) {
  let quiet = 0
  const wait = setInterval(() => {
    quiet = document.readyState === 'complete' && !document.querySelector('.intro, .poster') ? quiet + 1 : 0
    if (quiet < 3) return
    clearInterval(wait)
    void import('./lib/ahead').then((a) => a.prepareNext()).catch(() => {})
  }, 1000)
}
