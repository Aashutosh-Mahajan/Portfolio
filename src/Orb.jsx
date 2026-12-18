import { lightDevice } from './performance'
import { useEffect, useRef } from 'react'

// Project the original armillary sphere onto a single transparent canvas.
// The rings only need line strokes, no mesh tessellation or depth buffer.
const turn = Math.PI * 2
const samples = Array.from({ length: 81 }, (_, i) => {
  const a = (i * turn) / 80
  return [Math.cos(a), Math.sin(a)]
})

export default function Orb({ reduce, visible, theme }) {
  const host = useRef(null)
  useEffect(() => {
    if (!visible) return
    const canvas = host.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const ink = theme === 'dark' ? '#f1f1ee' : '#0a0a0a'
    const red = theme === 'dark' ? '#ff4655' : '#e0283a'
    let yaw = 0,
      pitch = 0.2,
      targetYaw = 0,
      targetPitch = 0.2
    let frame,
      last = 0,
      clock = 0,
      radius
    function draw() {
      ctx.clearRect(
        -canvas.width,
        -canvas.height,
        canvas.width * 2,
        canvas.height * 2,
      )
      const c = Math.cos(yaw + clock * 0.16),
        s = Math.sin(yaw + clock * 0.16)
      const cp = Math.cos(pitch),
        sp = Math.sin(pitch)
      function project(x, y, z) {
        const u = x * c - z * s,
          v = x * s + z * c
        const scale = radius / (1 - (y * sp + v * cp) * 0.24)
        return [u * scale, (y * cp - v * sp) * scale]
      }
      function ring(map, opacity, color = ink) {
        ctx.beginPath()
        for (const [u, v] of samples) ctx.lineTo(...map(u, v))
        ctx.globalAlpha = opacity
        ctx.strokeStyle = color
        ctx.stroke()
      }
      function dot(x, y, size, color) {
        ctx.beginPath()
        ctx.arc(x, y, size, 0, turn)
        ctx.fillStyle = color
        ctx.fill()
      }
      for (const angle of [0, turn / 6, turn / 3]) {
        ring(
          (u, v) => project(u * Math.cos(angle), v, u * Math.sin(angle)),
          angle ? 0.7 : 0.9,
        )
      }
      for (const y of [-0.62, 0, 0.62]) {
        const r = Math.sqrt(1 - y * y)
        ring((u, v) => project(u * r, y, v * r), y ? 0.5 : 0.9)
      }
      const orbit = (u, v) => project(u * 1.12, v * 0.446, v * 1.027)
      ring(orbit, 1, red)
      dot(0, 0, radius * 0.06, ink)
      dot(
        ...orbit(Math.cos(clock * 0.55), Math.sin(clock * 0.55)),
        radius * 0.056,
        red,
      )
    }
    function resize() {
      const dpr = Math.min(devicePixelRatio, lightDevice ? 1.25 : 2)
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr))
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr))
      radius = Math.min(canvas.width, canvas.height) * 0.395
      ctx.translate(canvas.width / 2, canvas.height / 2)
      ctx.rotate(-0.12)
      ctx.lineWidth = Math.max(0.75 * dpr, radius * 0.009)
      draw()
    }
    function animate(t) {
      if (t - last >= 32) {
        clock += Math.min(0.07, (t - last) / 1000)
        last = t
        yaw += (targetYaw - yaw) * 0.09
        pitch += (targetPitch - pitch) * 0.09
        draw()
      }
      if (
        clock > 4.8 &&
        Math.abs(yaw - targetYaw) + Math.abs(pitch - targetPitch) < 0.002
      ) {
        frame = 0
        return
      }
      frame = requestAnimationFrame(animate)
    }
    function steer(e) {
      if (e.pointerType !== 'mouse') return
      targetYaw = (e.clientX / innerWidth - 0.5) * 0.88
      targetPitch = 0.2 + (e.clientY / innerHeight - 0.5) * 0.38
      if (!frame) {
        last = performance.now()
        frame = requestAnimationFrame(animate)
      }
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()
    if (!reduce && !lightDevice) {
      frame = requestAnimationFrame(animate)
      window.addEventListener('pointermove', steer, { passive: true })
    }
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', steer)
    }
  }, [theme, reduce, visible])
  return <canvas ref={host} aria-hidden="true" />
}
