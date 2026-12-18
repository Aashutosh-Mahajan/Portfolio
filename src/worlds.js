import { flightHelmet } from './helmet'
import * as T from 'three'
import { add, group } from './valley'
import { surface, weather, alloy } from './light'

// Architecture is instanced so a whole skyline or library costs only a few draws.
function batch(parent, geometry, material, count, place) {
  const mesh = new T.InstancedMesh(geometry, material, count)
  const obj = new T.Object3D()
  for (let i = 0; i < count; i++) {
    place(obj, i)
    obj.updateMatrix()
    mesh.setMatrixAt(i, obj.matrix)
  }
  mesh.computeBoundingSphere()
  parent.add(mesh)
  return mesh
}
function archive(parent, u) {
  const boxes = new T.BoxGeometry()
  const binding = surface(
    u,
    `
 vec2 cell=st*vec2(15.,3.);
 float key=n(floor(cell)+floor(pos.y)+floor(pos.x)*31.);
 float band=step(.95,fract(cell.y))+.25*step(.88,fract(cell.x));
 float glint=smoothstep(.85,1.,key)*step(.82,fract(cell.y));
 vec3 shade=mix(vec3(.09,.046,.032),vec3(.44,.225,.065),key);
 gl_FragColor=vec4(shade*(.69+N.y*.22)+accent*(band+glint)*.61,1.);
 `,
  )
  for (let i = 0; i < 2; i++) {
    const radius = 33 + i * 20
    batch(parent, boxes, binding, 96 * 18, (o, k) => {
      const a = ((k % 96) * Math.PI) / 48
      o.position.set(
        Math.sin(a) * radius,
        (Math.floor(k / 96) - 7) * 4,
        Math.cos(a) * radius,
      )
      o.rotation.y = a
      o.scale.set(radius * 0.062, 3.73, 0.88)
    })
  }
  const light = new T.MeshBasicMaterial({ color: 0xffae56 })
  batch(parent, boxes, light, 48, (o, i) => {
    const a = (i * Math.PI) / 24
    o.position.set(Math.sin(a) * 31.95, 0, Math.cos(a) * 31.95)
    o.scale.set(0.035, 80, 0.035)
  })
  batch(parent, new T.TorusGeometry(31.4, 0.054, 5, 128), light, 17, (o, i) => {
    o.rotation.x = Math.PI / 2
    o.position.y = i * 4 - 26
  })
  const halo = surface(
    u,
    `
 float k=length(st-.5);
 gl_FragColor=vec4(vec3(1.,.64,.24)*(.05+.88*exp(-k*5.)),1.);
 `,
    { side: T.DoubleSide },
  )
  for (const y of [-26, 42]) {
    add(parent, new T.CircleGeometry(55, 120), halo, 0, y).rotation.x =
      Math.PI / 2
  }
}

function firmament(parent, u, random, compact) {
  const dome = add(
    parent,
    new T.SphereGeometry(240, 32, 20),
    surface(
      u,
      `
 float density=field(ray.xy*3.+ray.z*1.6);
 float dust=field(ray.yz*14.+density);
 float milky=exp(-abs(ray.y-ray.x*.46-.16+.28*(density-.5))*6.);
 vec3 c=vec3(.003,.007,.021)+vec3(.29,.42,.59)*(dust*density)*milky;
 c+=vec3(.21,.11,.033)*milky*smoothstep(.43,.8,dust);
 gl_FragColor=vec4(c,1.);
 `,
      { side: T.BackSide, depthWrite: false },
    ),
  )
  dome.renderOrder = 8
  for (let i = 0; i < 2; i++) {
    const pts = new T.BufferGeometry()
    const data = []
    const v = new T.Vector3()
    for (
      let j = 0;
      j < (i ? (compact ? 900 : 1800) : compact ? 9000 : 34000);
      j++
    ) {
      v.setFromSphericalCoords(
        88 + random() * 105,
        Math.acos(2 * random() - 1),
        random() * Math.PI * 2,
      )
      data.push(v.x, v.y, v.z)
    }
    pts.setAttribute('position', new T.Float32BufferAttribute(data, 3))
    parent.add(
      new T.Points(
        pts,
        new T.PointsMaterial({
          size: i ? 0.46 : 0.17,
          color: i ? 0xffeed1 : 0xbbd7ff,
          transparent: true,
          opacity: i ? 0.9 : 0.55,
          depthWrite: false,
        }),
      ),
    )
  }
}
function planet(parent, u) {
  const earth = add(
    parent,
    new T.SphereGeometry(6.6, 128, 72),
    surface(
      u,
      `
 vec3 normal=normalize(N);
 vec3 light=normalize(vec3(.67,.51,.38));
 float noon=dot(light,normal);
 float lit=smoothstep(-.28,.56,noon);
 vec3 diffuse=texture2D(globe,st).rgb;
 float cloud=texture2D(vapor,st+vec2(time*.00038,0.)).a;
 vec3 c=mix(diffuse*.96,vec3(.98,.99,1.),cloud*.83);
 float rim=pow(max(0.,1.+dot(ray,normal)),2.3);
 c=c*(.044+lit*.98)+vec3(.011,.035,.088)*(.3+lit);
 c+=vec3(.12,.51,1.)*rim*(.4+1.2*lit);
 c+=vec3(.27,.5,.87)*exp(-abs(noon)*4.)*.21;
 gl_FragColor=vec4(c,1.);
 `,
    ),
    0,
    7,
    0,
  )
  const shell = add(
    parent,
    new T.SphereGeometry(6.83, 96, 56),
    surface(
      u,
      `
 float a=pow(max(.0,1.-abs(dot(ray,normalize(N)))),4.);
 gl_FragColor=vec4(.13,.47,1.,a*.6);
 `,
      {
        side: T.BackSide,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      },
    ),
    0,
    7,
    0,
  )
  shell.renderOrder = 2
  return earth
}

function city(parent, u, random) {
  const block = new T.BoxGeometry()
  const wall = surface(
    u,
    `
 vec2 tile=vec2((pos.x+pos.z)*2.,pos.y*2.45);
 vec2 cell=fract(tile);
 float h=n(floor(tile)+17.);
 float glass=step(.16,cell.x)*step(.19,cell.y)*step(.03,abs(N.x)+abs(N.z));
 float delay=.16+.46*smoothstep(-9.,31.,pos.y)+.18*h;
 float lamp=smoothstep(.68,.96,h)*glass*(.24+.76*smoothstep(delay,delay+.16,arrival));
 vec3 c=vec3(.04,.026,.043)+vec3(.18,.11,.12)*glass*abs(N.z);
 c+=vec3(1.,.62,.21)*lamp*.94;
 c+=vec3(1.,.48,.21)*(1.-exp(-distanceToEye*.008))*.8;
 gl_FragColor=vec4(c,1.);
 `,
  )
  batch(parent, block, wall, 780, (o) => {
    const a = random() * Math.PI * 2,
      d = 51 + random() * 88
    const h = 3 + Math.pow(random(), 3) * Math.min(67, d * 0.54)
    o.position.set(d * Math.sin(a), h * 0.5 - 15, d * Math.cos(a))
    o.scale.set(1.8 + random() * 5, h, 1.5 + random() * 5)
  })
  const plaza = add(parent, block, alloy(u), 0, -15, 0)
  plaza.scale.set(300, 0.2, 300)
  const roadLight = new T.MeshBasicMaterial({ color: 0xff8742 })
  const lanes = group(parent)
  for (let i = 0; i < 5; i++) {
    const r = 13 + i * 1.25
    const lane = add(
      lanes,
      new T.TorusGeometry(r, 0.042, 4, 156),
      roadLight,
      0,
      -1.3 + i * 0.12,
    )
    lane.rotation.x = Math.PI / 2
  }
  batch(
    lanes,
    block,
    new T.MeshBasicMaterial({ color: 0xfff0d4 }),
    150,
    (o, i) => {
      const a = random() * Math.PI * 2,
        r = 13 + (i % 5) * 1.25
      o.position.set(r * Math.sin(a), -1.21 + (i % 5) * 0.12, r * Math.cos(a))
      o.rotation.y = a
      o.scale.set(0.25 + random() * 0.8, 0.08, 0.13)
    },
  )
  return lanes
}

export function destinations(scene, u, random, compact) {
  const vault = group(scene),
    space = group(scene),
    earth = group(scene),
    horizon = group(scene),
    towers = group(scene)
  archive(vault, u)
  vault.scale.setScalar(2.4)
  vault.position.y = -11
  firmament(space, u, random, compact)
  const globe = planet(earth, u)
  const helmetRoot = group(space)
  const helmet = flightHelmet(helmetRoot, u, compact)
  const lab = group(space)
  const light = new T.MeshBasicMaterial({
    color: 0x72c9f6,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  })
  for (const r of [8.8, 9.3, 12.8]) {
    const hoop = add(
      lab,
      new T.TorusGeometry(r, 0.016, 4, 104),
      light,
      0,
      7,
      -2,
    )
    hoop.rotation.y = 0.36
  }
  batch(lab, new T.BoxGeometry(0.035, 0.29, 0.06), light, 124, (o, k) => {
    const a = (k * Math.PI) / 62
    o.position.set(
      Math.sin(a) * 8.43,
      7 + Math.cos(a) * 8.43,
      -2 - 3.14 * Math.sin(a),
    )
    o.rotation.z = -a
    o.scale.y = k % 5 ? 1 : 2.6
  })
  // Biconcave cells drift at several depths behind the main subject.
  const cells = group(scene)
  const cell = new T.SphereGeometry(1, 10, 7)
  const points = cell.attributes.position
  for (let i = 0; i < points.count; i++) {
    points.setZ(i, points.getZ(i) * (0.15 + 0.51 * (1 - points.getZ(i) ** 2)))
  }
  cell.computeVertexNormals()
  batch(
    cells,
    cell,
    surface(
      u,
      `
     float rim=pow(1.-abs(dot(ray,normalize(N))),2.);
     gl_FragColor=vec4(vec3(.36,.039,.027)*(.45+rim+max(.0,N.y)),.31+.35*rim);
  `,
      { transparent: true, depthWrite: false },
    ),
    compact ? 28 : 74,
    (o, k) => {
      const a = k * 2.39996
      const radius = 7.1 + 8.3 * ((k * 0.726) % 1)
      o.position.set(
        Math.cos(a) * radius,
        7 + Math.sin(a) * radius,
        -3 - ((k * 7.31) % 11),
      )
      o.rotation.set(k * 0.73, k * 1.43, a)
      o.scale.setScalar(0.11 + 0.49 * ((k * 0.38) % 1) ** 3)
    },
  )
  earth.position.set(-13, -6, -12)
  const lanes = city(towers, u, random)

  const sky = add(horizon, new T.SphereGeometry(214, 38, 22), weather(u))
  sky.renderOrder = 8
  return {
    layers: [
      [],
      [vault],
      [space],
      [horizon, cells],
      [horizon],
      [horizon, towers],
      [space, earth],
      [],
    ],
    update(i, time, phone, arrival, departure) {
      helmetRoot.visible = i === 6
      if (helmetRoot.visible) helmet(time, phone, arrival, departure)
      earth.position.set(
        (phone ? -23 : -16) * (1 - arrival),
        phone ? 1 : -1,
        -17 + arrival * 15,
      )
      earth.scale.setScalar(0.71 + arrival * 1.24)
      vault.visible = i === 1
      lab.visible = i === 6
      lab.rotation.y = 0.23 * Math.sin(time * 0.28)
      cells.visible = i === 3
      cells.rotation.y = 0.16 * Math.sin(time * 0.23)
      cells.position.y = 0.67 * Math.sin(time * 0.45)
      vault.rotation.y = 0.015 * time + u.pulse.value * 0.51
      vault.rotation.x = 0.03 * Math.sin(time * 0.21) + u.pulse.value * 0.53
      space.visible = i === 2 || i === 6
      earth.visible = i === 6
      globe.rotation.set(0.25, -2.9 + time * 0.017, -0.21)

      horizon.visible = i >= 3 && i <= 5
      towers.visible = i === 5
      lanes.rotation.y = time * 0.19
    },
  }
}
