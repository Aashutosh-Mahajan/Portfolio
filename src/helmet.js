import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { surface } from './light'
import { add, group } from './valley'

// A flight helmet in free fall. All opaque fittings share a single draw call.
// The shield is a separate curved optical surface, not a reflection map pass.
const finishes = `
 vec3 norm=normalize(N);
 vec3 key=normalize(vec3(-.8,.64,.21));
 vec3 fill=normalize(vec3(.65,-.33,.4));
 vec3 refl=reflect(ray,norm);
 float rim=pow(1.-clamp(-dot(norm,ray),0.,1.),3.);
 float light=max(0.,dot(norm,key));
 float bounce=max(0.,dot(norm,fill));
 float grit=fine((local.xy+local.z*vec2(.73,.24))*112.);
 float top=pow(max(0.,dot(refl,key)),28.);
 float side=pow(max(0.,dot(refl,normalize(vec3(.5,.6,-.51)))),9.);
 vec3 sky=vec3(.15,.23,.36)*(.43+.47*norm.y)+vec3(.33,.52,.8)*bounce;
 vec3 warm=vec3(1.,.79,.53);
 vec3 c;
 if(finish<1.5){
   // Two seams in the pressure shell, a lacquered red stripe and edge wear.
   float seam=abs(abs(local.x)-2.27);
   float line=1.-smoothstep(.014,.028+fwidth(seam),seam);
   float stripe=1.-smoothstep(.14,.155+fwidth(seam),abs(seam-.33));
   vec3 ivory=mix(vec3(.86,.88,.9),vec3(.94,.135,.034),stripe);
   c=ivory*(sky+vec3(.99,.9,.76)*light+vec3(.063,.081,.114));
   c+=warm*top*.19+vec3(.36,.49,.69)*side;
   c*=1.-.56*line;
   c*=.68+.32*smoothstep(-4.42,-2.5,local.y);
   c*=1.-.52*smoothstep(4.06,4.78,abs(local.x));
 }else{
   float metal=step(2.5,finish);
   float gold=step(3.5,finish);
   vec3 base=mix(vec3(.085,.099,.13),vec3(.52,.58,.66),metal);
   base=mix(base,vec3(.95,.44,.09),gold);
   float strip=exp(-abs(refl.y+.21)*13.);
   c=base*(sky+warm*light+.146+metal*(strip*.8+top+side));
   c+=warm*(.13*top+metal*.15*strip)+vec3(.2,.29,.4)*side;
 }
 c+=rim*(vec3(.31,.56,.96)*max(.0,norm.x)+warm*light*.73);
 c*=.945+.105*grit;
 gl_FragColor=vec4(c,1.);
`

const mirror = `
 vec3 v=normalize(N);
 vec3 r=reflect(ray,v);
 float edge=pow(1.-clamp(dot(-ray,v),0.,1.),2.);
 vec3 amber=vec3(1.,.51,.155);
 vec3 blue=vec3(.24,.53,.89);
 // The planet and the solar glint stay in world space as the viewer orbits.
 vec3 planet=normalize(vec3(-.42,-.93,.08));
 float horizon=dot(r,planet)-.307;
 vec3 sunDir=normalize(vec3(-.83,.09,.55));
 float sep=length(r-sunDir);
 float halo=exp(-sep*3.7);
 vec3 c=vec3(.012,.018,.033)+vec3(.16,.077,.026)*(.5+.5*r.y);
 c+=vec3(.36,.26,.16)*pow(max(0.,r.y),6.);
 vec2 uv=vec2(.61+atan(r.x,r.z)*.15915+time*.0003,.48+asin(clamp(r.y,-1.,1.))*.31831);
 vec3 land=texture2D(globe,uv).rgb;
 float cloud=texture2D(vapor,uv+vec2(.0,.0002*time)).a;
 float day=smoothstep(-.74,.88,dot(r,sunDir));
 vec3 ground=mix(land*vec3(.67,.62,.64),vec3(1.,.87,.68),cloud*.87);
 ground*=.11+.72*day;
 ground+=blue*.15*(1.-day);
 c=mix(c,ground,smoothstep(-.014,.013,horizon));
 vec3 haze=mix(blue,amber,smoothstep(.05,.52,halo));
 c+=haze*(.47*exp(-abs(horizon)*8.)+.73*exp(-abs(horizon)*67.));
 c+=amber*(halo*.67+exp(-sep*22.)*1.48)+vec3(1.,.96,.82)*exp(-sep*78.)*3.;
 c+=amber*exp(-abs(r.y-sunDir.y)*167.)*halo*.83;
 // Warm multilayer coating, with a cool second reflection at grazing angles.
 c=mix(c,vec3(.28,.135,.036),edge*.51);
 c+=vec3(.92,.58,.23)*pow(edge,2.)*.83;
 c+=vec3(.56,.73,.92)*exp(-abs(r.y+.65)*38.)*max(.0,r.x)*.3;
 c*=.43+.57*smoothstep(.0,.083,1.-st.y);
 gl_FragColor=vec4(c,1.);
`

export function flightHelmet(parent, u, compact) {
  const helmet = group(parent)
  const parts = []
  const segments = compact ? 48 : 96
  const shell = 1,
    rubber = 2,
    silver = 3,
    brass = 4
  function part(geometry, id, x = 0, y = 0, z = 0) {
    const geo = geometry.index ? geometry.toNonIndexed() : geometry
    geo.translate(x, y, z)
    geo.setAttribute(
      'finishId',
      new T.BufferAttribute(
        new Uint8Array(geo.attributes.position.count).fill(id),
        1,
      ),
    )
    parts.push(geo)
  }
  const casing = new T.SphereGeometry(1, segments, segments / 2)
  casing.scale(4.78, 5.02, 4.78)
  part(casing, shell)

  // Radial rings follow a rounded rectangular aperture on an ellipsoid.
  function shieldPoint(theta, t, depth = 0) {
    const x = Math.cos(theta),
      y = Math.sin(theta)
    const shape = t / Math.pow(x ** 4 + y ** 4, 0.25)
    const az = x * shape * 1.09,
      el = y * shape * 0.676 - 0.043
    const r = 4.94 + depth + 0.31 * (1 - t * t)
    return new T.Vector3(
      r * Math.cos(el) * Math.sin(az),
      (r + 0.245) * Math.sin(el),
      r * Math.cos(el) * Math.cos(az),
    )
  }
  const glass = new T.BufferGeometry()
  const points = [],
    uv = [],
    indices = []
  const rings = compact ? 14 : 28
  for (let i = 0; i <= rings; i++) {
    for (let j = 0; j < segments; j++) {
      const t = i / rings
      points.push(...shieldPoint((j * 2 * Math.PI) / segments, t).toArray())
      uv.push(j / segments, t)
      if (!i) continue
      const a = (i - 1) * segments + j,
        b = (i - 1) * segments + ((j + 1) % segments)
      indices.push(a, a + segments, b + segments)
      if (i > 1) indices.push(a, b + segments, b)
    }
  }
  glass.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  glass.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  glass.setIndex(indices)
  glass.computeVertexNormals()
  for (let i = 0; i < segments; i++) glass.attributes.normal.setXYZ(i, 0, 0, 1)
  add(helmet, glass, surface(u, mirror))
  function gasket(t, depth, radius, id) {
    const path = Array.from({ length: segments }, (_, j) =>
      shieldPoint((j * 2 * Math.PI) / segments, t, depth),
    )
    part(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(path, true),
        segments,
        radius,
        compact ? 6 : 10,
        true,
      ),
      id,
    )
  }
  gasket(1, -0.074, 0.249, rubber)
  gasket(0.964, 0.091, 0.042, brass)
  gasket(1.052, -0.066, 0.112, silver)

  const box = (w, h, d, r) =>
    new RoundedBoxGeometry(w, h, d, compact ? 1 : 2, r)
  function collar(y, top, bottom, h, id) {
    part(new T.CylinderGeometry(top, bottom, h, segments), id, 0, y, 0)
  }
  collar(-4.16, 3.15, 3.32, 0.52, rubber)
  collar(-4.49, 3.39, 3.39, 0.2, silver)
  collar(-4.75, 3.29, 3.18, 0.36, rubber)
  collar(-4.94, 3.21, 3.21, 0.092, brass)
  collar(-5.1, 3.1, 2.99, 0.24, silver)
  collar(-5.24, 2.93, 2.81, 0.12, rubber)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    part(
      new T.BoxGeometry(0.29, 0.32, 0.19).rotateY(a),
      silver,
      3.26 * Math.sin(a),
      -4.73,
      3.26 * Math.cos(a),
    )
  }
  // Paired visor hinges, latches and oxygen lines.
  for (const side of [-1, 1]) {
    const disk = (x, r, h, id, y = 0.38, z = 0.08) => {
      part(
        new T.CylinderGeometry(r, r, h, compact ? 24 : 48).rotateZ(Math.PI / 2),
        id,
        side * x,
        y,
        z,
      )
    }
    part(box(0.92, 3.55, 3.04, 0.38), rubber, side * 4.29, 0.13, 0.06)
    disk(4.77, 1.39, 0.37, silver)
    disk(4.99, 1.23, 0.15, rubber)
    disk(5.08, 0.88, 0.16, shell)
    disk(5.2, 0.45, 0.11, silver)
    disk(5.28, 0.27, 0.13, rubber)
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4
      disk(
        5.08,
        0.065,
        0.105,
        brass,
        0.38 + 1.08 * Math.cos(a),
        0.08 + 1.08 * Math.sin(a),
      )
    }
    const pipe = new T.CatmullRomCurve3(
      [
        [4.64, -1.24, 0.48],
        [4.72, -2.42, 0.62],
        [4.25, -3.53, 0.7],
        [3.12, -4.58, 0.68],
      ].map(([x, y, z]) => new T.Vector3(x * side, y, z)),
    )
    part(new T.TubeGeometry(pipe, 24, 0.179, 8), rubber)
    for (let k = 0; k < 14; k++) {
      const t = 0.11 + k * 0.058
      const band = new T.TorusGeometry(0.18, 0.029, 4, 10)
      band.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(
          new T.Vector3(0, 0, 1),
          pipe.getTangentAt(t),
        ),
      )
      part(
        band,
        k < 2 || k > 11 ? brass : silver,
        ...pipe.getPointAt(t).toArray(),
      )
    }
  }
  part(box(4.35, 2.64, 1.05, 0.28), rubber, 0, -0.48, -4.38)
  part(box(4.15, 2.42, 0.75, 0.22), silver, 0, -0.48, -4.69)
  for (let i = 0; i < 7; i++)
    part(
      new T.BoxGeometry(2.84, 0.09, 0.09),
      rubber,
      0,
      0.22 - i * 0.232,
      -5.065,
    )
  const material = surface(u, finishes)
  material.vertexShader =
    'attribute float finishId; varying float finish;\n' +
    material.vertexShader.replace('vec4 v=', 'finish=finishId;vec4 v=')
  material.fragmentShader = 'varying float finish;\n' + material.fragmentShader
  add(helmet, mergeGeometries(parts), material)
  parts.forEach((g) => g.dispose())

  return (time, phone, entry, exit) => {
    helmet.position.set(
      -0.93 * exit,
      (phone ? 7.57 : 7.19) + 0.135 * Math.sin(time * 0.44) + entry * 2.21,
      -entry * 12,
    )
    helmet.rotation.set(
      0.074 + 0.056 * Math.cos(time * 0.36) - entry * 0.47,
      -0.49 + 0.14 * Math.sin(time * 0.29) - entry * 0.85 + exit * 1.24,
      0.135 + 0.058 * Math.sin(time * 0.25) + entry * 0.58 - exit * 0.47,
      'YXZ',
    )
    const size = phone ? Math.min(0.91, 0.425 / u.aspect.value) : 1.05
    helmet.scale.setScalar(size * (1 + 0.31 * exit))
  }
}
