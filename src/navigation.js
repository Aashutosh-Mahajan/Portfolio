// A wheel gesture or a vertical swipe owns one crossing. Browser scroll
// remains the source of progress, including when the 3D renderer is absent.
export function gestures(
  root,
  dialog,
  signal,
  distance,
  travelTo,
  last,
  rendered,
) {
  let lastWheel = -Infinity,
    direction = 0,
    amount = 0,
    consumed = false,
    previousDelta = 0
  let swipe = null
  const fingers = new Set()
  const clamp = (x) => Math.max(0, Math.min(last, x))
  function wheel(e) {
    if (
      e.ctrlKey ||
      e.metaKey ||
      dialog.open ||
      Math.abs(e.deltaY) < Math.abs(e.deltaX) ||
      !e.deltaY
    )
      return
    e.preventDefault()
    const dy =
      e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1)
    const now = performance.now(),
      sign = Math.sign(dy)
    // Ignore trackpad momentum. A change of direction takes effect at once.
    if (
      now - lastWheel > 185 ||
      sign !== direction ||
      (Math.abs(dy) > 55 && previousDelta < 12)
    ) {
      consumed = false
      amount = 0
    }
    lastWheel = now
    previousDelta = Math.abs(dy)
    direction = sign
    if (consumed) return
    amount += Math.abs(dy)
    if (amount < 10) return
    consumed = true
    const from = Math.round(distance())
    const next = clamp(from + sign)
    if (Math.abs(rendered() - next) > 1.36) return
    travelTo(next, true)
  }
  root.addEventListener('wheel', wheel, { signal, passive: false })
  const options = { signal, capture: true }
  root.addEventListener(
    'pointerdown',
    (e) => {
      if (dialog.open || e.pointerType !== 'touch') return
      fingers.add(e.pointerId)
      if (fingers.size !== 1) {
        if (swipe?.axis === 'y') travelTo(swipe.from, true)
        swipe = null
        return
      }
      if (e.target.tagName !== 'CANVAS') return
      e.target.setPointerCapture(e.pointerId)
      swipe = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        from: Math.round(distance()),
        axis: null,
        offset: 0,
      }
    },
    options,
  )
  root.addEventListener(
    'pointermove',
    (e) => {
      if (swipe?.id !== e.pointerId) return
      const dx = e.clientX - swipe.x,
        dy = swipe.y - e.clientY
      if (!swipe.axis) {
        if (Math.hypot(dx, dy) < 7) {
          e.stopPropagation()
          return
        }
        swipe.axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'
      }
      if (swipe.axis === 'x') return
      e.stopPropagation()
      swipe.offset = Math.max(-1, Math.min(1, dy / (innerHeight * 0.63)))
      travelTo(clamp(swipe.from + swipe.offset), true)
    },
    options,
  )
  function finish(e) {
    fingers.delete(e.pointerId)
    if (swipe?.id !== e.pointerId) return
    if (swipe.axis === 'y') {
      e.stopPropagation()
      const offset = swipe.offset
      const commit = e.type === 'pointerup' && Math.abs(offset) > 0.14
      travelTo(clamp(swipe.from + (commit ? Math.sign(offset) : 0)), true)
    }
    swipe = null
  }
  root.addEventListener('pointerup', finish, options)
  root.addEventListener('pointercancel', finish, options)
}
