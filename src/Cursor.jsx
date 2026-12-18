import { useRef, useEffect } from 'react'

const LINK = 'a, button, [role="button"], .skill, summary'

function describe(t) {
  if (!(t instanceof Element)) return 'idle'
  if (t.closest('.name-canvas')) return 'name'
  if (t.closest('.cell')) return 'tiny'
  if (t.closest(LINK) || t.closest('.row-head')) return 'link'
  return 'idle'
}

export default function Cursor() {
  const ref = useRef(null)
  useEffect(() => {
    if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return
    const el = ref.current,
      root = document.documentElement
    const events = new AbortController()
    const opts = { passive: true, signal: events.signal }
    let x, y, tx, ty, frame, magnet, box
    function tick() {
      x += (tx - x) * 0.33
      y += (ty - y) * 0.33
      el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
      frame =
        Math.abs(tx - x) + Math.abs(ty - y) > 0.18
          ? requestAnimationFrame(tick)
          : 0
    }
    function move(e) {
      if (e.pointerType !== 'mouse') return
      const link = e.target.closest?.('.view-all,.bar-mark,.experience-link,.u')
      if (link !== magnet) {
        magnet = link
        box = link?.getBoundingClientRect()
      }
      const dx = box ? (box.left + box.width * 0.5 - e.clientX) * 0.11 : 0
      const dy = box ? (box.top + box.height * 0.5 - e.clientY) * 0.11 : 0
      tx = e.clientX + Math.max(-5, Math.min(5, dx))
      ty = e.clientY + Math.max(-4, Math.min(4, dy))
      if (x == null) {
        x = tx
        y = ty
        root.classList.add('has-cursor')
        el.dataset.on = 'true'
      }
      const mode = describe(e.target)
      if (el.dataset.mode !== mode) el.dataset.mode = mode
      if (!frame) frame = requestAnimationFrame(tick)
    }
    function leave() {
      cancelAnimationFrame(frame)
      frame = 0
      x = undefined
      root.classList.remove('has-cursor')
      el.dataset.on = 'false'
    }
    window.addEventListener('pointermove', move, opts)
    window.addEventListener(
      'pointerdown',
      () => {
        el.dataset.down = 'true'
      },
      opts,
    )
    window.addEventListener(
      'pointerup',
      () => {
        el.dataset.down = 'false'
      },
      opts,
    )
    window.addEventListener(
      'scroll',
      () => {
        magnet = null
        box = null
      },
      opts,
    )
    window.addEventListener('blur', leave, opts)
    root.addEventListener('pointerleave', leave, opts)
    return () => {
      events.abort()
      leave()
    }
  }, [])
  return <div ref={ref} className="cur" aria-hidden="true" />
}
