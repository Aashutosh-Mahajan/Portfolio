import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { keyboardSound } from './keyboardSound'
import { curtain } from './curtain'

const container = document.getElementById('root')
const root = createRoot(container)
const inExperience = () =>
  /^\/experience(?:\/index\.html|\/)?$/.test(location.pathname)
const pageFor = (immersive) =>
  immersive ? import('./App') : import('./Professional')
let active = inExperience()
let moving = false
let savedY = 0

function render(Page, immersive, handoff) {
  active = immersive
  document.title = immersive
    ? 'Immersive experience | Aashutosh Mahajan'
    : 'Aashutosh Mahajan | AI & Backend Engineer'
  flushSync(() =>
    root.render(
      <StrictMode>
        <Page onExplore={explore} onExit={exit} handoff={handoff} />
      </StrictMode>,
    ),
  )
}

function explore(e) {
  if (e.button !== 0 || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
  e.preventDefault()
  if (moving) return
  savedY = window.scrollY
  const audio = keyboardSound()
  audio?.play(true)
  switchPage(true, { audio })
}

function exit() {
  if (moving) return
  if (history.state?.fromPortfolio) history.back()
  else {
    history.replaceState(null, '', '/')
    switchPage(false)
  }
}

async function switchPage(immersive, handoff) {
  if (moving) return
  moving = true
  const transition = curtain()
  container.inert = true
  try {
    const [{ default: Page }] = await Promise.all([
      pageFor(immersive),
      transition.close(immersive),
    ])
    if (handoff) {
      history.scrollRestoration = 'manual'
      history.pushState({ fromPortfolio: true }, '', '/experience/')
    }
    // A second Back/Forward while loading may have reversed the navigation.
    if (inExperience() !== immersive) {
      handoff?.audio?.close()
      return
    }
    render(Page, immersive, handoff)
    if (!immersive) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 350)),
      ])
      await new Promise(requestAnimationFrame)
      window.scrollTo({ top: savedY, behavior: 'instant' })
      history.scrollRestoration = 'auto'
    }
    await transition.open(immersive)
  } catch (error) {
    handoff?.audio?.close()
    console.error('Could not switch portfolios', error)
    if (handoff) location.assign('/experience/')
    else location.reload()
  } finally {
    transition.remove()
    container.inert = false
    moving = false
    if (active !== inExperience()) switchPage(inExperience())
    else if (!active)
      document.querySelector('.experience-link')?.focus({ preventScroll: true })
  }
}

window.addEventListener('popstate', () => {
  if (active !== inExperience()) switchPage(inExperience())
})

export function start(home) {
  if (!active && !['/', '/index.html'].includes(location.pathname)) {
    location.replace('/404.html')
  } else
    (home && !active ? Promise.resolve({ default: home }) : pageFor(active))
      .then(({ default: Page }) => {
        render(Page, active)
        if (!active && location.hash) {
          document
            .getElementById(location.hash.slice(1))
            ?.scrollIntoView({ behavior: 'instant' })
        }
      })
      .catch((error) => {
        console.error(error)
        const retry = document.createElement('a')
        retry.href = location.href
        retry.textContent = 'Could not load portfolio. Try again.'
        retry.style.cssText =
          'display:block;padding:3rem;color:white;font:16px system-ui'
        container.replaceChildren(retry)
      })
}
