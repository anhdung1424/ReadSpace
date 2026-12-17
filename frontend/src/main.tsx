import '@fontsource-variable/literata/opsz.css'
import '@fontsource-variable/literata/opsz-italic.css'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import './styles/index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'

import { AppProviders } from './app/providers'
import { router } from './app/router'

// Hover effects stay off while the page scrolls (html.is-scrolling) and come back 300 ms after it stops
// (wheel notches arrive ~200 ms apart), or at once when the mouse really moves, so a quick click still lands.
let scrollEnd: number | undefined
const endScrolling = () => {
  clearTimeout(scrollEnd)
  scrollEnd = undefined
  document.documentElement.classList.remove('is-scrolling')
}
window.addEventListener(
  'scroll',
  () => {
    if (scrollEnd === undefined) document.documentElement.classList.add('is-scrolling')
    clearTimeout(scrollEnd)
    scrollEnd = window.setTimeout(endScrolling, 300)
  },
  { passive: true },
)
window.addEventListener(
  'mousemove',
  (e) => {
    if (scrollEnd !== undefined && (e.movementX || e.movementY)) endScrolling()
  },
  { passive: true },
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
)
