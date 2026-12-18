import * as T from 'three'
import { projects } from './data'

// One edge per declared technology, shared by the archive blueprint and
// the skill constellation. Project stars double as raycast targets.
export function constellation(root, blueprint) {
  const names = [...new Set(projects.flatMap((p) => p.tech))]
  function layout(i, total, radius) {
    const y = 1 - (2 * (i + 0.5)) / total
    const a = i * 2.399963
    const r = Math.sqrt(1 - y * y)
    return new T.Vector3(r * Math.cos(a), y, r * Math.sin(a)).multiplyScalar(
      radius,
    )
  }
  const anchors = projects.map((_, i) => layout(i, projects.length, 5.7))
  const nodes = names.map((_, i) => layout(i, names.length, 3.95))
  const positions = [],
    owners = [],
    along = []
  const star = new T.SphereGeometry(0.19, 10, 7)
  const targets = []
  const material = new T.MeshBasicMaterial({ color: 0xffb46d })
  const active = new T.MeshBasicMaterial({ color: 0xfff1d2 })
  const group = new T.Group()
  root.add(group)
  projects.forEach((p, i) => {
    const point = new T.Mesh(star, material)
    point.position.copy(anchors[i])
    point.userData.project = i
    targets.push(point)
    group.add(point)
    for (const name of p.tech) {
      const node = nodes[names.indexOf(name)]
      for (let j = 0; j <= 1; j++) {
        positions.push(...(j ? node : anchors[i]).toArray())
        owners.push(i)
        along.push(j)
      }
    }
  })
  const lines = new T.BufferGeometry()
  lines.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  lines.setAttribute('owner', new T.Float32BufferAttribute(owners, 1))
  lines.setAttribute('along', new T.Float32BufferAttribute(along, 1))
  const cursor = { value: new T.Vector2(3, 3) },
    aspect = { value: 1 }
  const selected = { value: -1 },
    phase = { value: 0 }
  const wires = new T.LineSegments(
    lines,
    new T.ShaderMaterial({
      uniforms: { selected, phase, cursor, aspect },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
     attribute float owner,along;
     uniform float selected,aspect;
     uniform vec2 cursor;
     varying float highlight,t;
     void main(){
       highlight=1.-step(.4,abs(selected-owner));t=along;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       vec2 gap=(gl_Position.xy/gl_Position.w-cursor)*vec2(aspect,1.);
       if(selected<0.)highlight=max(highlight,exp(-dot(gap,gap)*19.));
     }`,
      fragmentShader: `
     varying float highlight,t;
     uniform float phase,selected;
     void main(){
       float glint=exp(-abs(t-fract(phase*.43))*43.);
       float strength=selected<0.?.42:.105;
       gl_FragColor=vec4(mix(vec3(.28,.85,1.),vec3(1.,.66,.24),highlight),
        min(1.,mix(strength,1.,highlight)*(.81+glint)));
     }`,
    }),
  )
  group.add(wires)
  const dots = new T.BufferGeometry().setFromPoints(nodes)
  group.add(
    new T.Points(dots, new T.PointsMaterial({ color: 0x95eaff, size: 0.102 })),
  )
  // Small star clusters illuminate the central space without a light per star.
  const dust = []
  for (let i = 0; i < 1750; i++) {
    const t = i * 2.39996,
      r = 1 + (4.6 * (i % 83)) / 83
    dust.push(
      Math.sin(t) * r,
      1.52 * Math.sin(t * 0.314) + Math.sin(t * 2) * 0.68,
      Math.cos(t) * r,
    )
  }
  const gas = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      color: 0x83ceff,
      transparent: true,
      opacity: 0.76,
      size: 0.043,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  gas.geometry.setAttribute('position', new T.Float32BufferAttribute(dust, 3))
  gas.rotation.z = 0.34
  group.add(gas)
  return {
    targets,
    group,
    aim(x, y, ratio) {
      cursor.value.set(x, y)
      aspect.value = ratio
    },
    update(time, k, crossing, unfold) {
      selected.value = k
      phase.value = time
      group.rotation.set(
        0.14 + 0.14 * Math.sin(time * 0.22) + crossing * 0.76,
        time * 0.109 + crossing * 1.94,
        -0.31,
      )
      group.scale.setScalar((blueprint ? unfold : 1) * (1 + crossing * 0.29))
      group.visible = !blueprint || unfold > 0.01
      targets.forEach((star, i) => {
        star.scale.setScalar(k === i ? 1.75 : 1)
        star.material = k === i ? active : material
      })
    },
  }
}
