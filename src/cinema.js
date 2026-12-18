// Ignore intentionally spaced idle frames and isolated shader or upload stalls.
// Restore detail more slowly than we remove it to avoid resolution oscillation.
export function frameBudget(compact) {
  const ceiling = compact ? 440000 : 1650000
  let limit = ceiling,
    pressure = 0,
    fast = 0
  return {
    get pixels() {
      return limit
    },
    sample(ms, pixels, busy) {
      if (ms > 450 || ms < 1) return false
      const late = ms > (busy ? (compact ? 42 : 36) : compact ? 75 : 59)
      pressure = Math.max(0, pressure + (late ? 1 : -1))
      if (busy) fast = ms < 21 ? fast + ms : Math.max(0, fast - ms * 2)
      if (pressure >= 7 && pixels > 239000) {
        limit = Math.max(232000, pixels * 0.72)
      } else if (fast > 2800 && limit < ceiling && pixels >= limit * 0.98) {
        limit = Math.min(ceiling, limit * 1.16)
      } else return false
      fast = pressure = 0
      return true
    },
  }
}

// Stage one group per idle slice. Never compile the entire universe on boot.
export function warmup(renderer, camera, scene, groups) {
  const warmed = new WeakSet()
  let queue = [],
    handle = null,
    closed = false
  const schedule = () => {
    if (closed || handle !== null || !queue.length || document.hidden) return
    handle = window.requestIdleCallback
      ? window.requestIdleCallback(run, { timeout: 650 })
      : setTimeout(run, 120)
  }
  function run() {
    handle = null
    const group = queue.shift()
    if (closed || !group || document.hidden) return
    warmed.add(group)
    renderer
      .compileAsync(group, camera, scene)
      .catch(() => warmed.delete(group))
      .finally(schedule)
  }
  return {
    next(index) {
      queue = (groups[index] || []).filter((group) => !warmed.has(group))
      schedule()
    },
    close() {
      closed = true
      if (handle !== null) {
        if (window.cancelIdleCallback) window.cancelIdleCallback(handle)
        else clearTimeout(handle)
      }
    },
  }
}
