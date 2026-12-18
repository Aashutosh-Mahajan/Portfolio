import { frameBudget, warmup } from './cinema'
import { flightObjects, fragments } from './flightObjects'
import { createHeart } from './pulse'
import { journey } from './journey'
import { release } from './models'
import { mission } from './mission'
import { destinations } from './worlds'
import * as T from 'three'
import { resources, water, grade, passVertex } from './light'
import { valley } from './valley'
import { chapters, palette } from './chapters'

const mix = T.MathUtils.lerp
const smooth = (x, a = 0, b = 1) => T.MathUtils.smootherstep(x, a, b)

export function createWorld(
  canvas,
  initial,
  ready,
  onPosition,
  onLook,
  onSelect,
  inspect,
  spatial,
) {
  const compact =
    navigator.connection?.saveData === true ||
    (navigator.deviceMemory ?? 8) <= 4 ||
    (navigator.hardwareConcurrency || 8) <= 4
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: compact ? 'low-power' : 'default',
  })
  if (!context) return
  const renderer = new T.WebGLRenderer({ canvas, context })
  renderer.autoClear = false
  const scene = new T.Scene()
  const picker = new T.Raycaster()
  const camera = new T.PerspectiveCamera(45, 1, 0.12, 280)
  let seed = 84
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const uniforms = resources(random)
  uniforms.economy.value = Number(compact)
  let disposed = false
  const loader = new T.TextureLoader()
  function texture(url, key, flag) {
    loader.load(compact ? url.replace('.webp', '-lite.webp') : url, (map) => {
      if (disposed) {
        map.dispose()
        return
      }
      map.wrapS = map.wrapT = T.RepeatWrapping
      map.anisotropy = Math.min(
        compact ? 1 : 4,
        renderer.capabilities.getMaxAnisotropy(),
      )
      uniforms[key].value = map
      if (flag) uniforms[flag].value = 1
      request()
    })
  }
  texture('/rock.webp', 'strata', 'mineral')
  uniforms.terrainMap = { value: uniforms.grain.value }
  uniforms.terrainReady = { value: 0 }
  let terrainLoaded = false
  function loadTerrain() {
    if (terrainLoaded) return
    terrainLoaded = true
    texture('/relief.webp', 'terrainMap', 'terrainReady')
  }
  if (initial < 1.26) loadTerrain()
  let nightRequested = false
  uniforms.cityLights = { value: uniforms.grain.value }
  const basin = new T.Group()
  scene.add(basin)
  const landscape = valley(basin, uniforms, random, compact)
  uniforms.globe = { value: uniforms.grain.value }
  uniforms.vapor = { value: uniforms.grain.value }
  const environments = destinations(scene, uniforms, random, compact)
  uniforms.acquisition = { value: 0 }
  let acquiredAt = 0,
    enteredAt = 0,
    driftClock = 0,
    speed = 0,
    sleepTimer = 0,
    cleanTimer = 0,
    lastInput = 0
  const spacecraft = mission(scene, uniforms, compact)
  let earthRequested = false
  const models = {}
  function prepare(key, create) {
    if (key in models) return
    models[key] = null
    create(uniforms, events.signal, compact)
      .then((mesh) => {
        if (disposed) {
          release(mesh)
          return
        }
        models[key] = mesh
        // Start shader compilation while the destination is still off screen.
        if (!reduce.matches && !paused)
          renderer.compileAsync(mesh, camera, scene).catch(() => {})
        mesh.visible = false
        scene.add(mesh)
        request()
      })
      .catch((error) => {
        if (!disposed) console.warn('Using scene still', error)
      })
  }
  const { roots, books, update, labels, map, blueprint, facades, crowns } =
    chapters(scene, uniforms, random, compact)
  const mirror = new T.WebGLRenderTarget(1, 1)
  const film = new T.WebGLRenderTarget(1, 1, {
    depthTexture: compact ? null : new T.DepthTexture(1, 1),
    generateMipmaps: !compact,
    minFilter: compact ? T.LinearFilter : T.LinearMipmapLinearFilter,
  })
  Object.assign(uniforms, {
    focusDepth: { value: film.depthTexture },
    focalPlane: { value: new T.Vector2() },
    mirror: { value: mirror.texture },
    film: { value: film.texture },
    pulse: { value: 0 },
    passage: { value: 0 },
    impact: { value: new T.Vector3(0, 0, -100) },
    center: { value: 0.5 },
    lens: { value: 1.2 },
    aspect: { value: 1 },
    level: { value: 1 },
    horizon: { value: 1 },
    origin: { value: new T.Vector2() },
  })
  function quad(fragmentShader) {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        vertexShader: passVertex,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      }),
    )
    mesh.frustumCulled = false
    return mesh
  }
  uniforms.resolution = { value: new T.Vector2() }
  const ocean = new T.Mesh(
    new T.PlaneGeometry(360, 320),
    new T.ShaderMaterial({
      uniforms,
      vertexShader:
        'varying vec2 plane;void main(){plane=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: water,
    }),
  )
  ocean.rotation.x = -Math.PI / 2
  ocean.renderOrder = 9
  scene.add(ocean)
  const gradePass = quad(grade)
  uniforms.section = { value: 0 }
  const transient = flightObjects(gradePass, uniforms, compact)
  const trail = fragments(gradePass, uniforms, compact)
  let mode = -1,
    unfold = 0,
    modeStep = -1
  const flash = (t) => Math.exp(-Math.abs(t) * 8)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')

  let position = initial,
    target = initial,
    active = journey[Math.round(initial)].scene
  let phone = false,
    paused = false,
    suspended = false,
    raf = 0,
    last = 0,
    clock = 0,
    visible = false
  const budget = frameBudget(compact)
  const groups = journey.map(({ scene: i }) => [
    ...environments.layers[i],
    ...[
      [basin, roots[0]],
      [roots[1]],
      [roots[2]],
      [],
      [roots[3]],
      [roots[4]],
      [],
      [spacecraft.root],
    ][i],
  ])
  const warm = warmup(renderer, camera, scene, groups)
  // Hold neighbouring assets for reversals. Keep the decoded maps available
  // in system memory, and give back video memory after a long stop.
  function trim() {
    if (disposed) return
    if (travelling()) {
      cleanTimer = setTimeout(trim, 3500)
      return
    }
    if (!floors[active]) mirror.setSize(1, 1)
    if (models.heart && Math.abs(position - 4) >= 1.85) {
      models.heart.removeFromParent()
      release(models.heart)
      delete models.heart
    }
    if (position > 2.5 && position < 5.5) {
      for (const key of ['cityLights', 'globe', 'vapor']) {
        const texture = uniforms[key].value
        if (texture !== uniforms.grain.value) texture.dispose()
      }
    }
  }
  let focus = 0,
    selected = 0
  let alignment = null
  let yaw = 0,
    pitch = 0,
    heading = 0,
    tilt = 0,
    lens = 0,
    zoom = 0,
    mx = 0,
    my = 0,
    cursorX = 0,
    cursorY = 0
  let hover = null
  let debut = initial === 0,
    epoch = 0,
    looking = false,
    dragging = false
  const pointers = new Map()
  let gap = 0
  const dir = new T.Vector3()
  const tint = new T.Vector3()
  const focusHeight = [7.37, 7, 6, 6.67, 7, 7, 7, 6.6]
  const distance = [24.45, 22.7, 17.4, 23.2, 22, 25, 23, 24]
  const sweeps = [0.1, -0.73, 0.64, -0.79, 0.94, -0.49, 1.15, -0.25]
  const lifts = [0.08, 0.23, 0.43, 0.77, -0.18, 0.97, 0.38, 0.35]
  const floors = [true, false, false, true, true, false, false, false]
  function request() {
    clearTimeout(sleepTimer)
    if (!raf && !suspended && !disposed) raf = requestAnimationFrame(draw)
  }
  function wake() {
    lastInput = performance.now()
    request()
  }
  function sizeMirror() {
    const scale = uniforms.economy.value ? 0.31 : 0.44
    mirror.setSize(
      Math.ceil(film.width * scale),
      Math.ceil(film.height * scale),
    )
  }
  let mirrorScene = -1,
    lastReflection = -Infinity
  function resize() {
    mirrorScene = -1
    const width = canvas.clientWidth || 1,
      height = canvas.clientHeight || 1
    phone = width / height < 0.95
    const ratio = Math.min(
      devicePixelRatio,
      compact ? 1.15 : 1.65,
      Math.sqrt(budget.pixels / (width * height)),
    )
    const w = Math.ceil(width * ratio),
      h = Math.ceil(height * ratio)
    camera.aspect = uniforms.aspect.value = w / h
    renderer.setSize(w, h, false)
    film.setSize(w, h)
    if (floors[active]) sizeMirror()
    uniforms.resolution.value.set(w, h)
    request()
  }
  function view(reflect, x, y) {
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = -x
    camera.projectionMatrix.elements[9] = reflect ? y : -y
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    if (reflect) {
      camera.position.y *= -1
      camera.rotation.x *= -1
    }
    renderer.setRenderTarget(reflect ? mirror : film)
    renderer.clear()
    renderer.render(scene, camera)
    if (reflect) {
      camera.position.y *= -1
      camera.rotation.x *= -1
    }
  }
  function draw(now) {
    raf = 0
    if (suspended || document.hidden || context.isContextLost()) return
    const still = paused || reduce.matches
    const ms = Math.max(0, now - last)
    const busy =
      debut ||
      dragging ||
      alignment ||
      travelling() ||
      Math.abs(heading - yaw) + Math.abs(tilt - pitch) + Math.abs(lens - zoom) >
        0.002 ||
      Math.abs(cursorX - mx) + Math.abs(cursorY - my) > 0.01 ||
      now - lastInput < 530 ||
      (active === 7 && clock - acquiredAt < 3.6)
    // Avoid pushing 120+ frames per second through the mobile render path.
    const interval = busy ? (compact ? 13 : 0) : compact ? 39 : 30
    if (!still && ms < interval) {
      request()
      return
    }
    if (!still && budget.sample(ms, film.width * film.height, busy)) {
      const economy = compact || budget.pixels < 540000
      uniforms.economy.value = +economy
      film.texture.generateMipmaps = !economy
      film.texture.minFilter = economy
        ? T.LinearFilter
        : T.LinearMipmapLinearFilter
      resize()
    }
    const dt = Math.min(0.064, ms * 0.001)
    last = now
    if (!still) clock += dt
    const follow = still ? 1 : 1 - Math.exp(-dt * 9)
    // Follow the native scroll track. Bound travel per frame so a flick or
    // slow shader compilation cannot teleport the camera through a landmark.
    // A manual orbit belongs to just one chapter. Finish the return before
    // moving along the authored path, even if a swipe keeps changing target.
    if (alignment) {
      alignment.elapsed += dt
      const remaining = still
        ? 0
        : 1 - smooth(alignment.elapsed / alignment.duration)
      yaw = alignment.yaw * remaining
      pitch = alignment.pitch * remaining
      zoom = alignment.zoom * remaining
      if (!remaining) alignment = null
    } else {
      yaw = mix(yaw, heading, follow)
      pitch = mix(pitch, tilt, follow)
      zoom = mix(zoom, lens, follow)
    }
    const delta = alignment ? 0 : target - position
    // Let the crossing breathe, with the slowest dolly at the scene handoff.
    const crossing = smooth(
      Math.abs(position - Math.round(position)),
      0.22,
      0.49,
    )
    // Ease into a dolly, brake before a landmark and shed momentum immediately
    // on direction changes so reversing the gesture always retraces the shot.
    const cap = 1.14 - 0.59 * crossing
    const aimSpeed = Math.min(cap, Math.sqrt(5.6 * Math.abs(delta)))
    if (speed * delta <= 0) speed = 0
    speed = mix(speed, Math.sign(delta) * aimSpeed, 1 - Math.exp(-dt * 12))
    const distanceLeft = Math.abs(delta)
    position += still
      ? delta
      : Math.sign(delta) *
        Math.min(Math.abs(speed) * dt, distanceLeft * (1 - Math.exp(-dt * 12)))
    if (Math.abs(target - position) < 0.001) {
      position = target
      speed = 0
    }
    // Ease only the ambient cursor drift. Direct steering keeps its own timing.
    mx = mix(mx, cursorX, follow)
    my = mix(my, cursorY, follow)
    selected = mix(selected, focus, follow)
    const stepIndex = Math.round(position)
    const i = (active = journey[stepIndex].scene)
    if (stepIndex !== modeStep) {
      const direct = modeStep < 0 || Math.abs(stepIndex - modeStep) > 1
      enteredAt = clock - (direct ? 1.5 : 0)
      if (i === 7) acquiredAt = clock
      if (!still) warm.next(stepIndex + (stepIndex < modeStep ? -1 : 1))
      clearTimeout(cleanTimer)
      cleanTimer = setTimeout(trim, compact ? 11000 : 32000)
      modeStep = stepIndex
      mode = -1
      unfold = 0
    }
    const age = clock - enteredAt
    uniforms.arrival.value = still ? 1 : smooth(age, 0.32, 1.66)
    const settle = still
      ? 1
      : 1 - 0.77 * Math.exp(-(((age - 0.83) / 0.52) ** 2))
    unfold = mix(unfold, mode >= 0 ? 1 : 0, follow)
    uniforms.section.value = i === 3 ? unfold : 0
    const local = position - stepIndex
    // Each chapter owns the half-viewport either side of its focal point.
    // Depth, flight speed and shutter blur follow the same reversible curve.
    const d = still ? 0 : local
    const edge = Math.abs(d)
    const rush = smooth(edge, 0.16, 0.5)
    const shutter = smooth(edge, 0.238, 0.46)
    const direction = Math.sign(d)
    const traveling = position % 1
    const inner = i > 0
    const waterScene = floors[i]
    const home = i === 0
    if (!epoch) epoch = now
    if (still || position > 0.28 || now - epoch > 3200 || looking) debut = false
    const intro = debut
      ? (1 - smooth(position, 0, 0.28)) *
        (1 - Math.min(1, (now - epoch) / 3200)) ** 3
      : 0
    if (!still) driftClock += dt * settle
    const drift = still ? 0 : Math.sin(driftClock * 0.32)
    const chapterScale = phone
      ? Math.min(1, (inner ? 1.28 : 1.82) * camera.aspect)
      : 1
    const base = distance[i] / chapterScale
    const radius = Math.min(
      i === 1 ? 59 : i === 5 ? 48 : i === 2 ? 43 : 94,
      Math.max(
        4,
        base *
          (1 -
            d * 0.32 -
            direction * rush * (i === 2 || i === 6 ? 0.39 : 0.51)) +
          intro * 4,
      ),
    )
    const focusY =
      focusHeight[i] -
      (home ? rush * 5.8 : 0) +
      (i === 5 && d > 0 ? rush * 13 : 0)
    // Spherical coordinates keep the landmark under the cursor during a drag.
    const basePitch = [-0.202, 0.085, -0.07, 0.12, -0.09, 0.245, -0.03, 0][i]
    const sweep = d * 0.31 + direction * smooth(edge, 0.045, 0.52) * sweeps[i]
    const angle =
      yaw +
      (still
        ? 0
        : sweep +
          (i === 2 || i === 7 ? 0.068 : 0.023) * mx +
          (i === 2 ? 0.083 : i === 7 ? 0.054 : 0.024) * drift -
          intro * 0.19)
    const groundLimit = waterScene
      ? Math.asin(Math.max(-0.995, (0.56 - focusY) / radius))
      : i === 5
        ? Math.asin(Math.max(-0.99, -20 / radius))
        : -1.5
    // Rise above the near ridges when the orbit crosses the sides of the basin.
    const ridge = home
      ? mix(groundLimit, 0.77, smooth(Math.abs(Math.sin(angle)), 0.17, 0.86))
      : groundLimit
    const elevation = T.MathUtils.clamp(
      basePitch +
        pitch +
        (still ? 0 : my * 0.018) +
        rush * lifts[i] * (d < 0 ? 0.47 : 1),
      ridge,
      1.5,
    )
    // Pull focus from the near plane into the subject as the shot resolves.
    uniforms.focalPlane.value.set(
      radius * (1 - 0.28 * intro),
      still ? 0 : 0.12 + 0.54 * intro + 0.67 * rush,
    )
    const orbit = radius * Math.cos(elevation)
    camera.position.set(
      orbit * Math.sin(angle),
      focusY + radius * Math.sin(elevation),
      orbit * Math.cos(angle),
    )
    const roll =
      [-0.12, 0.36, -0.31, 0.14, 0.43, -0.42, 0.19, 0.085][i] * direction * rush
    camera.rotation.set(-elevation, angle, roll, 'YXZ')
    camera.fov = 45 + zoom + (i === 2 ? 23 : 14) * rush
    const center = 1 - rush
    const offsetX =
      (inner && !phone ? 0.45 * center : 0) +
      (i === 6 && d > 0 ? 0.13 * rush : 0)
    const offsetY = (home ? 0.105 : phone ? 0.396 : 0.034) * center
    uniforms.time.value = clock
    const cycle = clock % 11
    uniforms.prologue.value = home ? 1 : 0
    uniforms.signalLight.value =
      home && !still
        ? flash(cycle - 0.41) + flash(cycle - 0.94) + flash(cycle - 1.47)
        : 0
    spatial(angle, shutter, position, clock, still)
    transient(Math.floor(position), shutter)
    uniforms.acquisition.value = still ? 6 : Math.max(0, clock - acquiredAt)
    trail(position, mx, my, looking)
    uniforms.travel.value = traveling
    uniforms.passage.value = Math.floor(position)
    uniforms.pulse.value = shutter
    uniforms.level.value = camera.position.y
    uniforms.storm.value =
      home && !still
        ? 0.68 * Math.exp(-Math.abs(((clock + 12) % 23) - 16) * 4)
        : 0
    uniforms.night.value = i === 2 || i === 6 ? 1 : 0
    uniforms.polar.value = i === 4 ? 1 : 0
    uniforms.dusk.value = i === 5 ? 1 : 0
    uniforms.sun.value = i === 3 ? 1 : 0
    const [air, accent] = palette[[0, 1, 2, 2, 3, 4, 2, 5][i]]
    uniforms.air.value.fromArray(air)
    uniforms.accent.value.fromArray(accent)
    if (shutter > 0)
      uniforms.accent.value.lerp(tint.set(0.83, 0.7, 0.58), shutter)
    // Fetch each heavy scene on approach, including reverse travel and deep links.
    if (position < 1.26 && !terrainLoaded) loadTerrain()
    if (position > 2.61 && position < 5.39) prepare('heart', createHeart)
    if (models.heart) {
      models.heart.visible = i === 3
      if (i === 3) models.heart.userData.animate(clock, rush, phone)
    }
    const nearOrbit = position > 5.68
    const nearHelmet = position < 2.12 && (position > 0.012 || target > 0)
    if ((nearOrbit || nearHelmet) && !earthRequested) {
      earthRequested = true
      texture('/earth.webp', 'globe')
      texture('/clouds.webp', 'vapor')
    }
    if (nearOrbit && !nightRequested) {
      nightRequested = true
      texture('/night.webp', 'cityLights')
    }
    basin.visible = home
    environments.update(
      i,
      clock,
      phone,
      i === 6 ? smooth(-d, 0.04, 0.41) : 0,
      d > 0 ? rush : 0,
    )
    const id = [0, 1, 2, -1, 3, 4, -1, -1][i]
    roots.forEach((root, j) => {
      root.visible = j === id
      if (!root.visible) return
      root.position.set(0, focusY + drift * 0.12, 0)
      if (home) root.position.y += rush * 5.8 - intro * 1.82
      if (i === 2) root.scale.setScalar(phone ? 0.92 : 1)
    })
    update(
      clock,
      home ? smooth(d, 0.055, 0.384) : 0,
      selected,
      rush,
      mode,
      unfold,
    )
    if (basin.visible)
      landscape(clock, roots[id].position, rush, +inner, traveling)
    spacecraft.update(i === 7, camera, clock, rush, phone, still)
    const pending =
      shutter < 0.94 &&
      ((i === 6 &&
        (uniforms.globe.value === uniforms.grain.value ||
          uniforms.vapor.value === uniforms.grain.value)) ||
        (i === 3 && !models.heart) ||
        (i === 7 &&
          [uniforms.globe, uniforms.vapor, uniforms.cityLights].some(
            (tex) => tex.value === uniforms.grain.value,
          )))
    ocean.visible = false
    // Reuse reflections while the camera is stationary. The surface waves
    // continue at frame rate, and steering always refreshes the mirror.
    const moving =
      dragging ||
      alignment ||
      debut ||
      Math.abs(delta) > 0.001 ||
      Math.abs(yaw - heading) + Math.abs(pitch - tilt) + Math.abs(zoom - lens) >
        0.004
    if (
      shutter < 0.94 &&
      waterScene &&
      (mirrorScene !== i ||
        still ||
        moving ||
        now - lastReflection >= (uniforms.economy.value ? 104 : 48))
    ) {
      sizeMirror()
      view(true, offsetX, offsetY)
      mirrorScene = i
      lastReflection = now
    }
    if (!waterScene) mirrorScene = -1
    ocean.visible = waterScene
    if (shutter < 0.94) view(false, offsetX, offsetY)
    renderer.setRenderTarget(null)
    renderer.render(gradePass, camera)
    if (visible === pending) {
      visible = !pending
      ready(visible)
    }
    // Raycast the most recent pointer sample once per displayed frame.
    if (hover) {
      canvas.style.cursor = pick(hover) != null ? 'pointer' : 'grab'
      hover = null
    }
    onPosition(position, stepIndex, still ? 0 : rush)
    if (!still) {
      if (!busy && now - lastInput > 4800)
        sleepTimer = setTimeout(request, compact ? 47 : 24)
      else request()
    }
  }

  const events = new AbortController()
  const on = (el, name, fn) =>
    el.addEventListener(name, fn, { signal: events.signal })
  function aim(e) {
    const rect = canvas.getBoundingClientRect()
    const v = new T.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    )
    picker.setFromCamera(v, camera)
  }
  function pick(e) {
    if (
      !visible ||
      Math.abs(position - Math.round(position)) > 0.31 ||
      active > 5
    )
      return null
    aim(e)
    if (active === 4) {
      const star = picker.intersectObjects(map.targets, false)[0]
      return star ? star.object.userData.project : null
    }
    if (active === 5) {
      facades.boundingSphere = null
      crowns.boundingSphere = null
      const tower = picker.intersectObjects([facades, crowns], false)[0]
      return tower ? tower.instanceId : null
    }
    if (active === 3)
      return models.heart &&
        picker.intersectObject(models.heart.children[0], false).length
        ? 0
        : null
    if (active === 2) {
      const glass = picker.intersectObject(roots[2], true)[0]
      return glass ? (glass.instanceId ?? (mode + 1) % 6) : null
    }
    if (active === 1 && blueprint.group.visible) {
      const star = picker.intersectObjects(blueprint.targets, false)[0]
      if (star) return star.object.userData.project
    }
    if (active === 1 && !books.visible) return null
    const hit = picker.intersectObject(active ? books : roots[0], true)[0]
    return hit ? (active ? hit.instanceId : -1) : null
  }
  function travelling() {
    return Math.abs(target - position) > 0.002
  }
  function look(dx, dy) {
    if (travelling()) return
    if (alignment) {
      heading = yaw
      tilt = pitch
      lens = zoom
      alignment = null
    }
    heading -= dx * 0.006
    tilt = T.MathUtils.clamp(
      tilt + dy * 0.005,
      floors[active] ? -0.46 : -1.72,
      1.72,
    )
    looking = true
    onLook(true)
    request()
  }
  function centerCamera(instant) {
    cursorX = cursorY = 0
    map.aim(3, 3, 1)
    hover = null
    if (instant || paused || reduce.matches) mx = my = 0
    if (!looking && !alignment) return
    heading = tilt = lens = 0
    if (instant || paused || reduce.matches) {
      alignment = null
      yaw = pitch = zoom = 0
    } else if (!alignment) {
      // Wrap multiple turns onto the shortest arc. Small drags need less time.
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw))
      const distance = Math.hypot(yaw, pitch, (zoom * Math.PI) / 180)
      if (distance > 0.001) {
        alignment = {
          yaw,
          pitch,
          zoom,
          elapsed: 0,
          duration: 0.16 + Math.min(0.28, distance * 0.16),
        }
      } else {
        yaw = pitch = zoom = 0
      }
    }
    if (looking) {
      looking = false
      onLook(false)
    }
  }
  function reset() {
    centerCamera(false)
    request()
  }
  on(canvas, 'pointerdown', (e) => {
    if (e.button !== 0) return
    hover = null
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
    dragging = pointers.size > 1
    gap = 0
  })
  on(canvas, 'pointermove', (e) => {
    const prev = pointers.get(e.pointerId)
    if (travelling()) {
      if (prev) {
        pointers.set(e.pointerId, e)
        gap = 0
        dragging = true
      }
      return
    }
    if (!prev) {
      if (e.pointerType === 'touch') return
      if (paused || reduce.matches) {
        canvas.style.cursor = pick(e) != null ? 'pointer' : 'grab'
        return
      }
      cursorX = e.clientX / canvas.clientWidth - 0.5
      cursorY = 0.5 - e.clientY / canvas.clientHeight
      map.aim(2 * cursorX, 2 * cursorY, camera.aspect)
      hover = e
      wake()
      return
    }
    const dx = e.clientX - prev.clientX,
      dy = e.clientY - prev.clientY
    if (!dragging && Math.hypot(dx, dy) < 4) return
    if (!canvas.hasAttribute('data-orbiting'))
      canvas.setAttribute('data-orbiting', '')
    dragging = true
    canvas.style.cursor = 'grabbing'
    pointers.set(e.pointerId, e)
    if (pointers.size > 1) {
      const [a, b] = [...pointers.values()]
      const span = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      if (gap) lens = T.MathUtils.clamp(lens + (gap - span) * 0.1, -17, 17)
      gap = span
      look(dx * 0.45, dy * 0.45)
    } else look(dx, dy)
  })
  on(canvas, 'pointerup', (e) => {
    if (dragging || !pointers.has(e.pointerId)) return
    const item = pick(e)
    if (item !== null) {
      if (active === 0 || (active === 1 && mode < 0)) onSelect(item)
      else inspect(Math.round(position), item)
      return
    }
    if (!floors[active] || reduce.matches || paused) return
    wake()
    aim(e)
    if (picker.ray.direction.y >= 0) return
    picker.ray.at(-camera.position.y / picker.ray.direction.y, dir)
    uniforms.impact.value.set(dir.x, -dir.z, clock)
  })
  on(canvas, 'lostpointercapture', (e) => {
    pointers.delete(e.pointerId)
    if (!pointers.size) {
      dragging = false
      canvas.removeAttribute('data-orbiting')
      canvas.style.cursor = 'grab'
    }
  })
  on(canvas, 'pointerleave', () => {
    hover = null
    cursorX = cursorY = 0
    map.aim(3, 3, 1)
    wake()
  })
  on(canvas, 'dblclick', reset)
  on(window, 'resize', resize)
  on(document, 'visibilitychange', request)
  on(reduce, 'change', request)
  on(canvas, 'webglcontextlost', () => {
    visible = false
    ready(false)
  })
  on(canvas, 'webglcontextrestored', request)
  // Warm the Earth textures while the opening settles on capable connections.
  const idle = window.requestIdleCallback?.(
    () => {
      if (!disposed && !compact && !reduce.matches && active === 0) {
        if (!earthRequested) {
          earthRequested = true
          texture('/earth.webp', 'globe')
          texture('/clouds.webp', 'vapor')
        }
      }
    },
    { timeout: 2500 },
  )
  resize()
  return {
    move(value, instant = false) {
      target = value
      if (travelling() || instant) centerCamera(instant)
      if (instant) {
        position = value
        speed = 0
      }
      wake()
    },
    reset,
    look,
    inspect(step, item) {
      if (step === Math.round(position)) {
        wake()
        mode = item
        if (step === 2 && item >= 0) focus = item
        request()
      }
    },
    select(value) {
      focus = value
      request()
    },
    suspend(value) {
      suspended = value
      if (value) {
        clearTimeout(sleepTimer)
        cancelAnimationFrame(raf)
        raf = 0
      } else {
        last = performance.now()
        mirrorScene = -1
        request()
      }
    },
    pause(value) {
      paused = value
      request()
    },
    dispose() {
      disposed = true
      clearTimeout(cleanTimer)
      clearTimeout(sleepTimer)
      warm.close()
      if (idle !== undefined) window.cancelIdleCallback(idle)
      events.abort()
      for (const model of Object.values(models))
        if (model) {
          model.removeFromParent()
          release(model)
        }
      cancelAnimationFrame(raf)
      for (const key of [
        'strata',
        'terrainMap',
        'cityLights',
        'globe',
        'vapor',
      ])
        if (uniforms[key].value !== uniforms.grain.value)
          uniforms[key].value.dispose()
      for (const root of [scene, gradePass])
        root.traverse((o) => {
          o.geometry?.dispose()
          o.material?.dispose()
          if (o.isInstancedMesh) o.dispose()
        })
      labels.dispose()
      uniforms.grain.value.dispose()
      mirror.dispose()
      film.dispose()
      renderer.dispose()
    },
  }
}
