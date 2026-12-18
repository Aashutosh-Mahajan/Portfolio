import { lightDevice } from './performance'
import { useEffect, useRef } from 'react'

// A single full-screen triangle runs the original liquid type shader.
// Touch screens and reduced motion use just the 2D lettering.
const N = 10
const vertex = `#version 300 es
  out vec2 vUv;
  void main() {
    vUv = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
    gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
  }
`
const fragment = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uTex;
  uniform vec2 uRes;
  uniform vec4 uP[${N}];
  void main() {
    float asp = uRes.x / uRes.y;
    vec2 disp = vec2(0.0);
    for (int i = 0; i < ${N}; i++) {
      vec4 p = uP[i];
      if (p.w > 0.0) {
        vec2 d = (vUv - p.xy) * vec2(asp, 1.0);
        float r = length(d);
        vec2 dir = d / (r + 1e-4);
        float env = exp(-r * 3.0) * exp(-p.z * 1.5) * p.w;
        float wave = sin(r * 30.0 - p.z * 9.0) * env;
        disp += dir * wave * vec2(1.0 / asp, 1.0) * 0.014;
      }
    }
    fragColor = texture(uTex, vUv + disp);
  }
`

function ripple(host, text) {
  const output = document.createElement('canvas')
  const gl = output.getContext('webgl2', {
    alpha: true,
    depth: false,
    antialias: false,
  })
  if (!gl) return
  const program = gl.createProgram()
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, src)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return
  }
  gl.useProgram(program)
  const image = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, image)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  const resolution = gl.getUniformLocation(program, 'uRes')
  const points = gl.getUniformLocation(program, 'uP[0]')
  const drops = new Float32Array(4 * N)
  let frame,
    lastDrop = 0,
    head = 0,
    lastPoint
  output.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;display:none'
  host.appendChild(output)

  function stop() {
    cancelAnimationFrame(frame)
    frame = 0
    text.style.visibility = ''
    output.style.display = 'none'
  }
  function update() {
    stop()
    const scale = Math.min(1, Math.sqrt(1050000 / (text.width * text.height)))
    output.width = Math.round(text.width * scale)
    output.height = Math.round(text.height * scale)
    gl.viewport(0, 0, output.width, output.height)
    gl.uniform2f(resolution, output.width, output.height)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, text)
  }
  function tick(now) {
    if (now - lastDrop > 2400 || gl.isContextLost()) return stop()
    for (let i = 0; i < drops.length; i += 4) {
      if (!drops[i + 3]) continue
      drops[i + 2] = Math.max(0, (now - times[i / 4]) / 1000)
      if (drops[i + 2] > 2.4) drops[i + 3] = 0
    }
    gl.uniform4fv(points, drops)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    text.style.visibility = 'hidden'
    output.style.display = 'block'
    frame = requestAnimationFrame(tick)
  }
  const times = new Float64Array(N)
  function move(e) {
    const r = host.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width,
      y = 1 - (e.clientY - r.top) / r.height
    const distance = lastPoint
      ? Math.hypot(((x - lastPoint.x) * r.width) / r.height, y - lastPoint.y)
      : 0
    if (lastPoint && distance < 0.045 && e.type === 'pointermove') return
    lastPoint = { x, y }
    drops.set(
      [
        x,
        y,
        0,
        e.type === 'pointerdown' ? 1 : Math.min(1, 0.45 + distance * 6),
      ],
      head * 4,
    )
    times[head] = lastDrop = performance.now()
    head = (head + 1) % N
    if (!frame) frame = requestAnimationFrame(tick)
  }
  host.addEventListener('pointermove', move)
  host.addEventListener('pointerdown', move)
  return {
    update,
    dispose() {
      stop()
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerdown', move)
      gl.deleteTexture(image)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      output.remove()
    },
  }
}

export default function Name({ lines, ink, onStatus, onLayout }) {
  const host = useRef(null)
  const words = lines.join('\n')
  useEffect(() => {
    const el = host.current
    const c = document.createElement('canvas')
    const g = c.getContext('2d')
    let disposed = false,
      observer,
      effect
    const lines = words.split('\n')
    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, lightDevice ? 1.35 : 2)
      const W = Math.max(2, Math.round(el.clientWidth * dpr))
      g.font = '500 100px "Cormorant Garamond"'
      g.letterSpacing = '-1.6px'
      const widest = Math.max(...lines.map((l) => g.measureText(l).width))
      // Reserve space with CSS before the font finishes loading.
      const H = Math.max(1, Math.round(el.clientHeight * dpr))
      const fs = Math.min((W * 97) / widest, H / (lines.length * 0.94 + 0.32))
      const lh = fs * 0.94
      c.width = W
      c.height = H
      g.font = `500 ${fs}px "Cormorant Garamond"`
      g.letterSpacing = `${-0.016 * fs}px`
      g.fillStyle = ink
      lines.forEach((l, i) =>
        g.fillText(l, fs * 0.012, lh * (i + 1) - fs * 0.02),
      )

      effect?.update()
      onLayout({ w: W / dpr, h: H / dpr, textW: (widest * fs) / 100 / dpr })
    }
    function startEffect() {
      effect = ripple(el, c)
      effect?.update()
    }
    document.fonts
      .load('500 100px "Cormorant Garamond"')
      .catch(() => {})
      .then(() => {
        if (disposed) return
        if (!g) return onStatus('fail')
        c.style.cssText = 'display:block;width:100%;height:100%'
        el.appendChild(c)
        build()
        onStatus('ready')
        if (
          !lightDevice &&
          matchMedia(
            '(pointer:fine) and (prefers-reduced-motion:no-preference)',
          ).matches
        ) {
          el.addEventListener('pointerenter', startEffect, { once: true })
        }
        observer = new ResizeObserver(() => {
          const dpr = Math.min(
            window.devicePixelRatio || 1,
            lightDevice ? 1.35 : 2,
          )
          if (
            c.width !== Math.round(el.clientWidth * dpr) ||
            c.height !== Math.round(el.clientHeight * dpr)
          )
            build()
        })
        observer.observe(el)
      })
    return () => {
      disposed = true
      observer?.disconnect()
      el.removeEventListener('pointerenter', startEffect)
      effect?.dispose()
      c.remove()
    }
  }, [words, ink, onLayout, onStatus])
  return (
    <div
      ref={host}
      style={{ position: 'relative' }}
      className="name-canvas"
      aria-hidden="true"
    />
  )
}
