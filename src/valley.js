import * as T from 'three'
import { weather, mountain, basalt, surface } from './light'

export function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}
export function group(parent) {
  const g = new T.Group()
  parent.add(g)
  return g
}

function terrain(random, compact) {
  const heights = Float32Array.from({ length: 65536 }, random)
  function noise(x, z) {
    const i = Math.floor(x),
      j = Math.floor(z)
    const v = (a, b) => heights[(a & 255) + ((b & 255) << 8)]
    const k = x - i,
      l = z - j
    return (
      ((1 - k) * v(i, j) + k * v(i + 1, j)) * (1 - l) +
      l * ((1 - k) * v(i, j + 1) + k * v(i + 1, j + 1))
    )
  }
  const geometry = new T.PlaneGeometry(
    1,
    1,
    compact ? 144 : 288,
    compact ? 112 : 224,
  )
  geometry.rotateX(-Math.PI * 0.5)
  const pos = geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 228,
      z = 25 + (pos.getZ(i) - 0.5) * 161
    let u = x * 0.045,
      v = z * 0.05,
      h = 0,
      amplitude = 1
    for (let j = 0; j < 8; j++) {
      const ridge = 1 - Math.abs(2 * noise(u + 39, v + 21) - 1)
      h += ridge * ridge * amplitude
      amplitude *= 0.52
      const a = u * 1.76 + v * 1.09
      v = v * 1.76 - u * 1.09
      u = a
    }
    const shore =
      Math.abs(x) -
      10.8 +
      Math.sin(z * 0.21) * 3.9 +
      Math.sin(z * 0.62 + 1.2) * 1.36 +
      z * 0.112
    const valley = Math.max(shore - Math.max(0, z - 6) * 0.74, (-z - 88) * 0.53)
    const height =
      Math.min(33, Math.max(0, valley) * 0.68) * (0.24 + h * 0.75) - 1.1
    pos.setXYZ(i, x, height, z)
  }
  geometry.computeVertexNormals()
  return geometry
}

function rock(random, detail = 1) {
  const geo =
    detail >= 2
      ? new T.SphereGeometry(1, detail * 9, detail * 6)
      : new T.DodecahedronGeometry(1, detail)
  const p = geo.attributes.position
  const seed = random() * 8
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const r =
      0.88 + 0.145 * Math.sin(seed + 6 * x + z * 4) * Math.cos(2 * y - 4 * z)
    const crag =
      r + 0.056 * Math.sin(13 * x + 7 * y + seed) * Math.sin(17 * z + 5 * x)
    const bevel = (a) => Math.sign(a) * Math.pow(Math.abs(a), 0.79)
    p.setXYZ(i, bevel(x) * crag + y * 0.23, bevel(y) * crag, bevel(z) * crag)
  }
  geo.computeVertexNormals()
  return geo
}

// A small figure provides a fixed scale reference until the camera overtakes it.
function traveler(scene, uniforms, stone) {
  const body = group(scene)
  body.position.set(0, 0.12, 9.6)
  body.scale.setScalar(0.63)
  const cloth = surface(
    uniforms,
    `
 float l=dot(normalize(N),normalize(vec3(-.6,.4,-.34)));
 vec3 c=vec3(.67,.055,.021)*(.5+.47*l+.13*fine(st*92.));
 c+=vec3(.85,.12,.025)*pow(1.-abs(dot(normalize(N),ray)),2.);
 gl_FragColor=vec4(c,1.);
 `,
    { side: T.DoubleSide },
  )
  const sphere = new T.SphereGeometry(1, 18, 14)
  for (const s of [-1, 1]) {
    const limb = add(
      body,
      new T.CapsuleGeometry(0.077, 0.65, 4, 8),
      stone,
      0.107 * s,
      0.41,
      0,
    )
    limb.rotation.z = 0.058 * s
    add(body, sphere, stone, 0.129 * s, 0.072, -0.03).scale.set(
      0.083,
      0.08,
      0.155,
    )
    add(
      body,
      new T.CapsuleGeometry(0.072, 0.48, 4, 8),
      cloth,
      s * 0.228,
      1.065,
      0,
    ).rotation.z = 0.11 * s
  }
  add(body, sphere, cloth, 0, 1.29, 0).scale.set(0.26, 0.18, 0.15)
  add(body, sphere, cloth, 0, 1.52, 0).scale.set(0.153, 0.196, 0.172)
  // The narrow scarf is anchored at the collar. Gusts propagate from the
  // shoulder to the free edge and lose speed as the fabric falls.
  const scarf = new T.PlaneGeometry(1, 0.102, 32, 2)
  const ribbon = scarf.attributes.position
  add(body, scarf, cloth, -0.061, 1.39, 0.15)
  const coat = new T.CylinderGeometry(0.205, 0.32, 0.87, 48, 24, true)
  const p = coat.attributes.position
  const base = p.array.slice()
  add(body, coat, cloth, 0, 0.905, 0)
  return (time, inner) => {
    body.visible = inner < 0.1
    if (!body.visible) return
    const gust = 0.5 + 0.5 * Math.sin(time * 1.19)
    for (let i = 0; i < ribbon.count; i++) {
      const u = scarf.attributes.uv.getX(i),
        v = scarf.attributes.uv.getY(i)
      const wave = Math.sin(9 * u - time * 4.3)
      ribbon.setXYZ(
        i,
        -u * (0.89 + gust * 0.25),
        0.095 * (v - 0.5) + 0.14 * wave * u - 0.39 * u * u * (1 - gust * 0.85),
        0.21 * u + 0.16 * u * Math.sin(6 * u - time * 3.6),
      )
    }
    ribbon.needsUpdate = true
    scarf.computeVertexNormals()
    for (let i = 0; i < p.count; i++) {
      const k = 0.436 - base[3 * i + 1]
      const angle = coat.attributes.uv.getX(i) * Math.PI * 2
      const fold = 0.033 * Math.sin(angle * 8 + k * 3 + Math.sin(time * 3) * k)
      p.setX(
        i,
        base[i * 3] +
          Math.sin(angle) * fold -
          0.25 * k * k * (1 + 0.27 * Math.sin(time * 2.4 + angle)),
      )
      p.setZ(i, base[i * 3 + 2] + Math.cos(angle) * fold)
    }
    p.needsUpdate = true
    coat.computeVertexNormals()
  }
}

export function valley(scene, uniforms, random, compact) {
  const sky = add(scene, new T.SphereGeometry(205, 32, 20), weather(uniforms))
  sky.renderOrder = 10
  add(scene, terrain(random, compact), mountain(uniforms))
  const stone = basalt(uniforms)
  const distribution = new T.InstancedMesh(
    rock(random, compact ? 1 : 2),
    stone,
    compact ? 210 : 480,
  )
  const dummy = new T.Object3D()
  for (let i = 0; i < distribution.count; i++) {
    const z = random() * 78 - 54
    const sign = random() < 0.5 ? 1 : -1
    const x = sign * (9 + random() * 23 - 0.15 * z + Math.sin(z * 0.34) * 2.8)
    const r =
      (random() ** 3 * 2.6 + 0.16) *
      (1 - 0.95 * T.MathUtils.smoothstep(z, 6, 17))
    dummy.position.set(x, -0.17 * r, z)
    dummy.rotation.set(random(), random() * 5, random() * 0.5)
    dummy.scale.set(r, r * 0.73, r * 1.33)
    dummy.updateMatrix()
    distribution.setMatrixAt(i, dummy.matrix)
  }
  scene.add(distribution)
  const footing = add(scene, rock(random, 3), stone, 0, -0.15, 9.62)
  footing.scale.set(1.76, 0.36, 1.01)
  const animate = traveler(scene, uniforms, stone)
  const gusts = weatherLayers(scene, uniforms)
  const flight = flock(scene, uniforms)
  const count = compact ? 75 : 145
  const rubble = new T.InstancedMesh(rock(random, 0), stone, count)
  const particles = Array.from({ length: count }, (_, i) => {
    const x = (1 + random() ** 1.6 * 3.6) * (i % 2 ? -1 : 1)
    return [
      i * 2.39996 + x * 0.33,
      5.85 + random() ** 1.63 * 2.62,
      random() * 4 - 2,
      random() ** 4 * 0.19 + 0.018,
    ]
  })
  rubble.frustumCulled = false
  scene.add(rubble)
  const motes = new T.BufferGeometry()
  const dust = Float32Array.from(
    { length: 900 * 3 },
    (_, i) => random() * [41, 19, 44][i % 3] - [20, 0, 17][i % 3],
  )
  motes.setAttribute('position', new T.BufferAttribute(dust, 3))
  const flecks = new T.Points(
    motes,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        uniform float time,signalLight,storm;
        uniform vec2 resolution;
        varying float light;
        void main(){
          vec3 p=position;
          p.xy+=.3*vec2(sin(p.z+time*.81),cos(p.x+time*.63));
          vec4 eye=modelViewMatrix*vec4(p,1.);
          vec3 w=(modelMatrix*vec4(p,1.)).xyz;
          float shaft=exp(-abs(w.x+.31*w.y-2.)*.6);
          float back=exp(-abs(w.x)*.32);
          light=(shaft*.42+back*(.24+.42*signalLight)+.3*storm)*smoothstep(.5,4.,-eye.z);
          gl_Position=projectionMatrix*eye;
          gl_PointSize=clamp(resolution.y*.048/max(1.,-eye.z),1.35,6.);
        }`,
      fragmentShader: `
        varying float light;
        void main(){
          vec2 r=gl_PointCoord-.5;
          gl_FragColor=vec4(1.,.83,.63,light*exp(-16.*dot(r,r)));
        }`,
    }),
  )
  scene.add(flecks)
  const scatter = new T.InstancedMesh(
    rock(random, 0),
    stone,
    compact ? 54 : 110,
  )
  scatter.frustumCulled = false
  scene.add(scatter)
  const belt = Array.from({ length: scatter.count }, () => [
    random() * Math.PI * 2,
    1.5 + random() * 7,
    random() * 22,
    0.024 + random() ** 4 * 0.48,
  ])
  return (time, focus, velocity, inner, t) => {
    scatter.visible = t > 0 && t < 1
    if (scatter.visible) {
      belt.forEach(([a, r, z, size], i) => {
        const angle = a + 1.6 * t
        dummy.position.set(
          Math.cos(angle) * r,
          5 + Math.sin(angle) * r,
          -35 + 60 * t + z,
        )
        dummy.rotation.set(a + t * 3, i + time * 0.6, i * t)
        dummy.scale.setScalar(size * velocity)
        dummy.updateMatrix()
        scatter.setMatrixAt(i, dummy.matrix)
      })
      scatter.instanceMatrix.needsUpdate = true
    }
    animate(time, inner)
    gusts(time)
    flight(time)
    footing.visible = inner < 0.1
    flecks.position.x = -Math.sin(time * 0.24) * 1.8
    flecks.position.y = Math.sin(time * 0.33) * 0.7
    particles.forEach(([phase, distance, z, s], i) => {
      const a = phase + time * (0.055 + z * 0.012) + velocity * 0.54
      const r =
        distance +
        velocity * (3 + Math.abs(z) * 2) +
        0.16 * Math.sin(time * 0.51 + i)
      dummy.position.set(
        focus.x + Math.cos(a) * r,
        focus.y + Math.sin(a) * r,
        focus.z + z + Math.sin(time * 0.25 + i),
      )
      dummy.rotation.set(i + time * 0.22, i * 2.2 + time * 0.08, i)
      dummy.scale.set(s, s * 1.3, s)
      dummy.updateMatrix()
      rubble.setMatrixAt(i, dummy.matrix)
    })
    rubble.instanceMatrix.needsUpdate = true
  }
}
// Multiple sheets at independent depths allow the low wind to move behind
// the foreground subject and in front of the distant shoreline.
function weatherLayers(scene, uniforms) {
  const haze = surface(
    uniforms,
    `
 vec2 p=vec2(pos.x*.18+time*.14+pos.z*.71,pos.y*.84-time*.028);
 float billow=field(p+1.86*field(p*.46));
 float cloud=smoothstep(.25,.8,billow);
 float fade=sin(st.x*3.14159)*sin(st.y*3.14159);
 float density=cloud*fade*fade*(.34-.19*max(polar,night));
 float scatter=exp(-abs(pos.x+.29*pos.y)*.28)*smoothstep(3.,35.,distanceToEye);
 vec3 color=air*(.49+storm*.4+.08*billow)+vec3(1.,.57,.26)*scatter*(.32+.26*signalLight);
 density*=.61+.55*smoothstep(3.,46.,distanceToEye);
 gl_FragColor=vec4(color,density);
 `,
    { depthWrite: false, transparent: true },
  )
  const banks = [
    [-31, 57, 7],
    [-13, 45, 5],
    [-2, 34, 3],
    [6, 23, 1.88],
  ].map(([z, w, h]) => {
    const bank = add(scene, new T.PlaneGeometry(w, h), haze, 0, h * 0.46, z)
    return bank
  })
  return (time) =>
    banks.forEach((bank, i) => {
      bank.position.x = Math.sin(time * 0.13 + i) * 3
      bank.position.y =
        bank.geometry.parameters.height *
        (0.44 + 0.09 * Math.sin(time * 0.3 + i))
    })
}

// Articulated wing silhouettes share one instanced mesh. Each bird follows
// its own glide path while the group banks past the far ridge.
function flock(scene, uniforms) {
  const geo = new T.BufferGeometry()
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, 0, 0.15, 0, 0, -0.16, 0.4, 0.13, -0.12, 0.33, 0.12, 0.07, 0.91, 0,
        0.22, 0, 0, 0.15, 0, 0, -0.16, -0.4, 0.13, -0.12, -0.33, 0.12, 0.07,
        -0.91, 0, 0.22, -0.076, 0, -0.14, 0.076, 0, -0.14, 0, 0, -0.35, 0,
        -0.03, 0.36,
      ],
      3,
    ),
  )
  geo.setIndex([
    0, 1, 2, 0, 2, 3, 3, 2, 4, 5, 6, 7, 5, 7, 8, 8, 7, 9, 10, 11, 12, 11, 10,
    13,
  ])
  const bird = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
 uniform float time;
 void main(){
 vec3 wing=position;
 float phase=float(gl_InstanceID)*3.81;
 float flap=sin(time*9.6+phase)*smoothstep(-.56,.51,sin(time*1.5+phase));
 wing.y+=abs(wing.x)*(.13+.44*flap);
 wing.z+=.1*flap*wing.x*wing.x;
 gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(wing,1.);
 }`,
    fragmentShader: `uniform vec3 air;void main(){gl_FragColor=vec4(air*.123,1.);}`,
  })
  const birds = new T.InstancedMesh(geo, bird, 15)
  birds.frustumCulled = false
  const dummy = new T.Object3D()
  scene.add(birds)
  return (time) => {
    const path = ((time + 10) % 39) * 2.4 - 42
    for (let i = 0; i < birds.count; i++) {
      const rank = i % 2 ? -1 : 1
      dummy.position.set(
        path - i * 0.86,
        8.7 +
          Math.sin(i * 9.3) * 0.94 +
          0.6 * Math.cos(i + time * 0.53) +
          2.2 * Math.cos(path * 0.12),
        -21 + rank * i * 0.56 + 3.5 * Math.sin(i + time * 0.18),
      )
      dummy.rotation.set(
        Math.sin(time * 0.4 + i) * 0.4,
        -1.04 + 0.48 * Math.sin(i + time * 0.27),
        Math.sin(time * 0.54 + i) * 0.21,
      )
      dummy.scale.setScalar(0.29 + 0.082 * Math.cos(i))
      dummy.updateMatrix()
      birds.setMatrixAt(i, dummy.matrix)
    }
    birds.instanceMatrix.needsUpdate = true
  }
}
