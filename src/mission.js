import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { add, group } from './valley'
import { surface } from './light'

// A distant Earth is resolved from the sightline, so nearby camera motion
// creates parallax on the spacecraft without dragging the horizon with it.
function horizon(root, u) {
  const mat = surface(
    u,
    `
    vec3 center=vec3(16.,-55.,-55.);
    float radius=53.;
    float along=dot(center,ray);
    float gap=length(ray*max(.0,along)-center)-radius;
    float narrow=1.-smoothstep(.82,1.4,aspect);
    float sunX=mix(.238,.118,narrow);
    float dawn=smoothstep(.14,2.46,acquisition);
    float sunY=mix(-.034,-.049,narrow)-.044*(1.-dawn);
    vec3 star=normalize(vec3(sunX,sunY,-1.));
    float sep=length(ray-star);
    float exposed=smoothstep(.11,.86,dawn);
    float flare=exp(-sep*7.)*(.21+.79*exposed);
    vec3 amber=vec3(1.,.528,.184);
    vec3 blue=vec3(.18,.48,1.);
    vec3 haze=mix(blue,amber,smoothstep(.02,.72,flare));
    float w=max(.001,fwidth(gap));
    vec2 az=vec2(atan(ray.x,-ray.z),asin(clamp(ray.y,-1.,1.)));
    float f=field(az*5.7+3.);
    vec2 sky=az*198.;
    float sparkle=n(floor(sky)+.5);
    vec2 d=fract(sky)-.5;
    float dust=exp(-abs(ray.y-ray.x*.37-.21+.31*(f-.5))*9.);
    vec3 c=vec3(.003,.009,.022)+vec3(.075,.16,.255)*dust*f;
    c+=vec3(.7,.84,1.)*exp(-dot(d,d)*61.)*smoothstep(.943,1.,sparkle)*(.78+dust);
    c+=haze*exp(-abs(gap)*.74)*.36;

    if(gap<w && along>0.){
      float depth=along-sqrt(max(0.,-gap*(2.*radius+gap)));
      vec3 normal=normalize(ray*depth-center);
      // Rotate the ground track towards South Asia. Cloud cover drifts
      // independently of city lights and the day/night boundary.
      float lat=asin(clamp(normal.y,-1.,1.));
      float lon=atan(normal.x,normal.z);
      vec2 uv=vec2(.763+lon*.159155+time*.00082,.405+lat*.31831);
      vec3 land=texture2D(globe,uv).rgb;
      float lamps=texture2D(cityLights,uv).r;
      float cloud=texture2D(vapor,uv+vec2(time*.00018,0.)).a;
      float fineCloud=n(uv*1574.);
      float shadow=economy>.5?cloud:texture2D(vapor,uv+vec2(time*.00018-.0007,.0011)).a;
      float noon=dot(normal,star);
      float day=smoothstep(-.37,.06,noon);
      float rim=pow(1.-max(.0,dot(normal,-ray)),2.);
      float nightGlow=pow(max(.0,lamps-.009),.77);
      vec3 ground=vec3(.006,.015,.041)+land*vec3(.27,.35,.55);
      ground+=vec3(1.,.58,.22)*nightGlow*1.58*(1.-.78*day);
      ground+=vec3(1.,.56,.19)*textureLod(cityLights,uv,2.7).r*.44;
      vec3 cloudColor=vec3(.14,.25,.41)+haze*day*.85;
      ground*=1.-.29*shadow*day;
      ground=mix(ground,cloudColor,cloud*(.38+.53*day)*(.65+.5*fineCloud));
      ground+=haze*(.43*rim+.28*day)+amber*flare*.44;
      c=mix(ground,c,smoothstep(-w,w,gap));
    }
    // A narrow illuminated limb, solar corona and directional diffraction.
    c+=haze*(.49*exp(-abs(gap)*2.48)+.82*exp(-abs(gap)*9.3));
    c+=amber*flare*(.33+.41*f)+vec3(1.,.73,.34)*exp(-sep*48.)*1.9*exposed;
    c+=vec3(1.,.93,.78)*(1.-smoothstep(.006,.011,sep))*1.7*exposed;
    float beam=exp(-abs(ray.y-star.y)*452.-sep*6.);
    c+=vec3(1.,.54,.22)*beam*.62*exposed*smoothstep(-.24,.23,gap);
    gl_FragColor=vec4(c,1.);
  `,
    { side: T.BackSide, depthWrite: false },
  )
  mat.fragmentShader =
    'uniform float aspect,acquisition;\n' + mat.fragmentShader
  const sky = add(root, new T.SphereGeometry(192, 32, 18), mat)
  sky.renderOrder = 9
  return sky
}

function hardware(u, kind) {
  return surface(
    u,
    `
    vec3 v=normalize(N);
    if(!gl_FrontFacing)v=-v;
    vec3 key=normalize(vec3(.41,.53,-.76));
    vec3 ref=reflect(ray,v);
    float rim=pow(1.-abs(dot(ray,v)),3.);
    float day=max(.0,dot(v,key));
    float earth=max(.0,dot(v,normalize(vec3(-.2,-.71,.72))));
    float gleam=pow(max(.0,dot(ref,key)),18.);
    float softbox=exp(-abs(ref.y+.51)*12.);
    float rough=n(local.xy*17.+local.z*8.);
    vec3 steel=vec3(.097,.114,.155)+vec3(.36,.43,.54)*earth+vec3(1.,.72,.36)*day;
    vec3 c=steel*(.64+rough*.16)+vec3(.44,.67,.91)*softbox*.37;
    if(${kind}==1){
      vec2 p=local.xy+local.z*vec2(.87,-.45);
      float foil=field(p*7.4);
      float wrinkle=exp(-abs(foil-.52)*19.);
      c=vec3(.97,.45,.073)*(.26+day*.61+earth*.19+.21*rough-.09*foil);
      c*=.53+.87*wrinkle;
      c+=vec3(1.,.85,.58)*pow(wrinkle,3.)*(.32+.54*day);
    }else if(${kind}==2){
      vec2 q=st*vec2(18.,8.);
      vec2 b=abs(fract(q)-.5);
      float keys=n(floor(q)*4.);
      vec2 aa=max(vec2(.01),fwidth(q));
      vec2 gaps=smoothstep(.475-aa,.5+aa,b);
      float bars=1.-smoothstep(.011,.018+aa.x*.28,abs(fract(st.x*3.+.5)-.5));
      float strip=exp(-abs(ref.y+.31)*6.);
      c=mix(vec3(.012,.025,.078),vec3(.13,.34,.63),strip*.73+keys*.37);
      c+=vec3(.195,.31,.51)*(.24+.45*rough)*max(gaps.x,gaps.y);
      c=mix(c,steel*.83,bars);
      c+=vec3(.31,.39,.6)*rim*.5;
    }else if(${kind}==3){
      float a=atan(local.z,local.x);
      float rib=pow(abs(cos(12.*a)),65.);
      float radial=length(local.xz);
      c=steel*(.84+.29*radial)+vec3(.12,.14,.18)*(.89-rib);
      c*=.56+.44*smoothstep(.04,.81,radial);
    }
    c+=vec3(1.,.69,.31)*(gleam*1.36+rim*day*.8);
    gl_FragColor=vec4(c,1.);
  `,
    { side: kind === 3 ? T.DoubleSide : T.FrontSide },
  )
}

// Each finish is batched in local coordinates. The two wings and gimbal
// remain independent so their attitude can change during acquisition.
export function mission(scene, u, compact) {
  const root = group(scene)
  const sky = horizon(root, u)
  const bus = group(root)
  // Hinge around the ball joint, with the reflector carried above it along
  // its own axis. Even at maximum tilt the rim clears the upper deck.
  const joint = group(bus)
  joint.position.set(0, 2.08, 0)
  const pivot = group(joint)
  pivot.position.y = 0.32
  const steel = hardware(u, 0),
    foil = hardware(u, 1),
    panel = hardware(u, 2)
  const metal = [],
    gold = [],
    antenna = []
  const box = (x, y, z, w, h, d) =>
    new T.BoxGeometry(w, h, d).translate(x, y, z)
  function rod(a, b, r) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b)
    const axis = end.clone().sub(start)
    const q = new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      axis.clone().normalize(),
    )
    const mid = start.lerp(end, 0.5)
    return new T.CylinderGeometry(r, r, axis.length(), compact ? 6 : 10)
      .applyQuaternion(q)
      .translate(mid.x, mid.y, mid.z)
  }
  function batch(parent, geos, material) {
    const geo = mergeGeometries(geos)
    geos.forEach((g) => g.dispose())
    return add(parent, geo, material)
  }
  gold.push(box(0, 0, 0, 2.36, 2.03, 2.24))
  metal.push(
    box(0, 0.97, 0, 2.56, 0.17, 2.44),
    box(0, -0.98, 0, 2.56, 0.2, 2.44),
  )
  const wings = []
  for (const side of [-1, 1]) {
    for (const z of [-1, 1]) {
      metal.push(box(side * 1.13, 0, z * 1.1, 0.096, 2.19, 0.1))
      metal.push(rod([side * 1.18, 0.7, z * 0.91], [side * 1.98, 0, 0], 0.049))
      metal.push(rod([side * 1.18, -0.7, z * 0.91], [side * 1.98, 0, 0], 0.049))
    }
    metal.push(rod([side * 1.03, 0, 0], [side * 2.41, 0, 0], 0.161))
    gold.push(rod([side * 1.43, 0, 0], [side * 1.84, 0, 0], 0.251))
    const arm = group(bus)
    arm.position.set(side * 2.27, 0, 0)
    const frame = []
    for (const y of [-1.11, 1.11])
      frame.push(box(side * 2.57, y, 0, 5.21, 0.057, 0.11))
    for (let i = 0; i < 4; i++)
      frame.push(box(side * 1.715 * i, 0, 0, 0.061, 2.25, 0.12))
    batch(arm, frame, steel)
    add(arm, new T.BoxGeometry(5.14, 2.17, 0.065), panel, 2.57 * side, 0, 0)
    wings.push(arm)
  }
  metal.push(box(0, 0.05, 1.13, 1.68, 1.68, 0.15))
  // Thermal louvers, tracker lenses, fastened rails and cable conduits.
  const dark = []
  dark.push(box(0.32, -0.26, 1.219, 0.78, 1.05, 0.043))
  for (let i = 0; i < 8; i++) {
    dark.push(box(1.193, 0.53 - i * 0.156, 0.18, 0.035, 0.085, 1.16))
    metal.push(box(1.22, 0.56 - i * 0.156, 0.18, 0.058, 0.027, 1.17))
    metal.push(
      rod(
        [-0.76 + i * 0.21, 0.82, 1.18],
        [-0.76 + i * 0.21, 0.82, 1.24],
        0.024,
      ),
    )
  }
  for (const x of [-0.51, -0.06, 0.4]) {
    metal.push(rod([x, 0.49, 1.19], [x, 0.49, 1.45], 0.16))
    dark.push(rod([x, 0.49, 1.44], [x, 0.49, 1.477], 0.121))
  }
  ;[-0.91, 0.93].forEach((x) => {
    metal.push(rod([x, -1, 1.15], [x, 1, 1.15], 0.039))
  })
  metal.push(rod([0.91, 1.05, -0.84], [0.91, 1.86, -0.84], 0.044))
  gold.push(rod([0.91, 1.86, -0.84], [0.91, 2.01, -0.84], 0.081))
  batch(bus, dark, new T.MeshBasicMaterial({ color: 0x172738 }))
  for (let i = 0; i < 13; i++)
    metal.push(box(0.32, -0.72 + i * 0.076, 1.28, 0.68, 0.036, 0.12))
  gold.push(box(-0.5, -0.43, 1.24, 0.45, 0.57, 0.1))
  const hub = joint.position.y
  metal.push(
    rod([0, 1.04, 0], [0, 1.17, 0], 0.46),
    rod([0, 1.17, 0], [0, 1.8, 0], 0.23),
    rod([0, 1.8, 0], [0, hub, 0], 0.16),
    new T.SphereGeometry(0.24, compact ? 12 : 20, 10).translate(0, hub, 0),
  )
  gold.push(rod([0, 1.63, 0], [0, 1.76, 0], 0.255))
  antenna.push(
    rod([0, -0.17, 0], [0, -0.065, 0], 0.125),
    rod([0, -0.065, 0], [0, 0, 0], 0.27),
  )
  metal.push(rod([-0.76, -1, 0.44], [-0.76, -2.66, 0.44], 0.038))
  gold.push(rod([-0.76, -2.67, 0.44], [-0.76, -2.38, 0.44], 0.083))
  metal.push(rod([0.73, -1, -0.45], [0.73, -1.82, -0.45], 0.11))
  batch(bus, metal, steel)
  batch(bus, gold, foil)
  const curve = []
  for (let i = 0; i <= 14; i++) {
    const x = (i * 1.354) / 14
    curve.push(new T.Vector2(x, 0.34 * x * x))
  }
  add(pivot, new T.LatheGeometry(curve, compact ? 40 : 80), hardware(u, 3))
  antenna.push(
    new T.TorusGeometry(1.354, 0.036, 6, compact ? 40 : 80)
      .rotateX(Math.PI / 2)
      .translate(0, 0.62, 0),
  )
  for (let j = 0; j < 3; j++) {
    const a = (j * Math.PI * 2) / 3
    antenna.push(
      rod([1.18 * Math.cos(a), 0.46, 1.18 * Math.sin(a)], [0, 1.46, 0], 0.022),
    )
  }
  antenna.push(rod([0, 1.28, 0], [0, 1.61, 0], 0.132))
  batch(pivot, antenna, steel)
  const ping = surface(
    u,
    `
    float r=length(st-.5);
    float f=mod(acquisition,8.);
    float a=.0;
    for(int i=0;i<4;i++){
      float t=f-float(i)*.53;
      if(t>0.&&t<1.9){
         a+=exp(-abs(r-.049-t*.227)*294.)*exp(-t*1.34);
      }
    }
    gl_FragColor=vec4(.55,.83,1.,a*.92);
  `,
    {
      transparent: true,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      depthWrite: false,
    },
  )
  ping.fragmentShader = 'uniform float acquisition;\n' + ping.fragmentShader
  add(pivot, new T.PlaneGeometry(12, 12), ping, 0, 1.62, 0).rotation.x =
    -Math.PI / 2
  const lamp = new T.MeshBasicMaterial({ color: 0xff7751 })
  add(bus, new T.SphereGeometry(0.087, 10, 8), lamp, -0.76, -2.68, 0.44)
  return {
    root,
    update(visible, camera, time, rush, phone, still) {
      root.visible = visible
      if (!visible) return
      sky.position.copy(camera.position)
      const phase = time * 0.22
      const coast = 1 - T.MathUtils.smootherstep(u.acquisition.value, 0, 3.5)
      bus.position.set(
        -rush * 4.6 + 0.42 * Math.sin(phase) - coast * (phone ? 0.67 : 1.32),
        6.83 + 0.52 * coast + rush * 6.22 + 0.26 * Math.cos(phase),
        rush * -7,
      )
      bus.rotation.set(
        0.23 + Math.sin(phase) * 0.09,
        -0.39 + 0.15 * Math.sin(phase * 0.68) - rush * 0.82,
        0.37 + 0.055 * Math.sin(phase * 0.79) - rush * 1.26,
      )
      bus.scale.setScalar(phone ? 0.83 : 1.06)
      joint.rotation.set(
        0.88 + Math.sin(time * 0.32) * 0.124,
        0,
        0.31 + 0.33 * Math.sin(time * 0.22) - rush * 0.66,
      )
      wings.forEach((wing, i) => {
        wing.rotation.x =
          -0.48 + 0.245 * Math.sin(time * 0.19 + i * 0.34) - rush * 0.86
        wing.rotation.y = (i ? 1 : -1) * rush * 1.31
      })
      lamp.color.setScalar(0.053)
      if (still || u.acquisition.value % 2.12 < 0.128)
        lamp.color.setRGB(2, 0.11, 0.018)
    },
  }
}
