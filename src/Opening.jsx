import { useEffect, useRef, useState } from 'react'
import { keyboardSound } from './keyboardSound'
import './opening.css'

const cards = [['Hello.'], ['Welcome to', 'The experience.']]
const pauses = [119, 93, 80, 117, 71, 88, 94, 68, 98]
const motion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function EnterMark() {
  return (
    <span className="entry-mark">
      <svg viewBox="0 0 300 84" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="entry-edge" x1="0" y1=".3" x2="1" y2=".7">
            <stop stopColor="#d3f7ff" />
            <stop offset=".25" stopColor="#507888" />
            <stop offset=".65" stopColor="#36566c" />
            <stop offset="1" stopColor="#d3f7ff" />
          </linearGradient>
          <linearGradient id="entry-glass" x1=".5" y1="0" x2=".5" y2="1">
            <stop stopColor="#12252e" />
            <stop offset=".48" stopColor="#060d13" />
            <stop offset="1" stopColor="#0c161e" />
          </linearGradient>
        </defs>
        <path
          d="M2 21 21 2H266L272 8H298V63L279 82H34L28 76H2Z"
          fill="url(#entry-glass)"
          stroke="url(#entry-edge)"
          strokeWidth="1.15"
        />
        <path
          d="M7 24 24 7H264 M293 60 276 77H36"
          stroke="#79bad8"
          strokeOpacity=".24"
        />
        <path
          className="entry-trace"
          pathLength="100"
          d="M2 21 21 2H266L272 8H298V63L279 82H34L28 76H2Z"
          stroke="#a8f2ff"
          strokeWidth="1.5"
        />
        <path
          d="M26 34 35 42 26 50 M274 34 265 42 274 50"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M16 34 25 42 16 50 M284 34 275 42 284 50"
          stroke="currentColor"
          strokeOpacity=".44"
          strokeWidth="1.3"
        />
        <path
          d="M278 2H284L289 6H283Z M288 2H294L299 6H293Z M1 78H7L12 82H6Z M11 78H17L22 82H16Z"
          fill="currentColor"
        />
      </svg>
      <span>Enter</span>
    </span>
  )
}

// Keep the final line width throughout the typing animation, including spaces.
function Line({ line, count, cursor }) {
  return (
    <span className="type-line">
      <span>
        {line.slice(0, Math.max(0, count - 1))}
        {count > 0 && (
          <span className="new-letter" key={count}>
            {line[count - 1]}
          </span>
        )}
      </span>
      {cursor && <i className="type-cursor" />}
      <span style={{ visibility: 'hidden' }}>{line.slice(count)}</span>
    </span>
  )
}

export function Opening({ onEnter, handoff }) {
  const [frame, setFrame] = useState({ card: handoff ? 0 : -1, count: 0 })
  const button = useRef(null)
  const audio = useRef(handoff?.audio)
  const started = useRef(!!handoff)
  const mounted = useRef(false)
  const { card, count, fade } = frame
  const waiting = card < 0

  useEffect(() => {
    mounted.current = true
    function key(e) {
      if (
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.target.closest?.('.exit-experience')
      )
        return
      if (e.key === 'Escape' && started.current) {
        onEnter(true)
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        if (!e.repeat) button.current?.click()
      }
    }
    function followLink() {
      if (location.hash && location.hash !== '#top') onEnter(true)
    }
    if (handoff) import('./universe').catch(() => {})
    window.addEventListener('keydown', key)
    window.addEventListener('hashchange', followLink)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('hashchange', followLink)
      // Strict Mode reattaches the same intro before the next microtask.
      mounted.current = false
      const sound = audio.current
      queueMicrotask(() => {
        if (!mounted.current) sound?.close()
      })
    }
  }, [onEnter, handoff])

  useEffect(() => {
    if (waiting) return
    const lines = cards[card]
    const text = lines.join('')
    const reduced = motion()
    let delay
    if (fade) delay = reduced ? 0 : card === 0 ? 340 : 500
    else if (count === text.length)
      delay = reduced ? (card === 0 ? 420 : 840) : card === 0 ? 535 : 860
    else if (reduced) delay = 0
    else if (count === 0) delay = card === 0 ? 230 : 90
    else if (count === lines[0].length) delay = 205
    else if (text[count] === '.') delay = 171
    else delay = (card === 0 ? 1.28 : 0.79) * pauses[count % pauses.length]
    const timer = setTimeout(() => {
      if (fade) {
        if (card === cards.length - 1) onEnter(true)
        else setFrame({ card: card + 1, count: 0 })
      } else if (count === text.length) {
        setFrame({ card, count, fade: true })
      } else {
        audio.current?.play(text[count] === ' ' || text[count] === '.')
        setFrame({ card, count: reduced ? text.length : count + 1 })
      }
    }, delay)
    return () => clearTimeout(timer)
  }, [card, count, fade, onEnter, waiting])

  function enter() {
    if (started.current) {
      onEnter(true)
      return
    }
    started.current = true
    audio.current = keyboardSound()
    audio.current?.play(true)
    // Fetch the renderer while the opening types. No WebGL loop runs here.
    import('./universe').catch(() => {})
    setFrame({ card: 0, count: 0 })
  }

  return (
    <div className="opening">
      <button
        type="button"
        ref={button}
        className={waiting ? 'entry-button' : 'opening-skip'}
        onClick={enter}
        aria-label={waiting ? 'Enter' : 'Skip introduction'}
      >
        {waiting ? (
          <EnterMark />
        ) : (
          <span
            key={card}
            aria-hidden="true"
            className={
              'type-card ' +
              (card === 0 ? 'salutation' : 'welcome') +
              (fade ? ' dissolving' : '')
            }
          >
            {cards[card].map((line, index) => {
              const offset = index === 0 ? 0 : cards[card][0].length
              const n = Math.max(0, Math.min(line.length, count - offset))
              return (
                <Line
                  key={line}
                  line={line}
                  count={n}
                  cursor={
                    count >= offset &&
                    (n < line.length || index === cards[card].length - 1)
                  }
                />
              )
            })}
          </span>
        )}
      </button>
      <span role="status" className="opening-status">
        {waiting ? '' : cards[card].join(' ')}
      </span>
    </div>
  )
}
