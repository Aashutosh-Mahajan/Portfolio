import * as T from 'three'
import { add, group } from './valley'
import { surface, shared } from './light'

// A broken annulus with bevelled inner faces, a recessed gold seam and a
// staggered fracture at each end. All stones travel in one draw call.
function crownGeometry(random, compact) {
  const xyz = [],
    uv = [],
    motion = []
  const count = 48
  let start = 0
  const stones = Array.from({ length: count }, () =>
    Array.from({ length: 6 }, random),
  )
  const total = stones.reduce((sum, [s]) => sum + 0.26 + s * s * 2, 0)
  for (let i = 0; i < count; i++) {
    const [length, width, height, depth, seed, drift] = stones[i]
    const span = ((0.26 + length * length * 2) / total) * Math.PI * 2
    const mid = start + span / 2
    start += span
    const splinter = seed < 0.16
    const gap = splinter ? 0.53 : 0.026 + drift * 0.12
    const size = (0.42 + 0.68 * width) * (splinter ? 0.48 : 1)
    const radius = 5.13 + 0.16 * depth + (splinter ? 0.55 : 0)
    const half = 0.26 + 0.36 * height
    const skew = (drift - 0.5) * 0.39
    const slices = Math.ceil(span * (compact ? 10 : 20))
    // Counterclockwise section in radial/depth coordinates.
    const profile = [
      [0, -0.79],
      [0.13, -1],
      [0.93, -1],
      [1, -0.84],
      [1, 0.86],
      [0.89, 1],
      [0.13, 1],
      [0, 0.8],
    ]
    function point(j, k) {
      const [r, z] = profile[k]
      const t = j / slices
      const a =
        mid + span * ((t - 0.5) * (1 - gap) + skew * (r - 0.5) + 0.034 * z)
      const fracture = Math.sin(j * 8.53 + seed * 20) * 0.085
      const rad = radius + r * (size + fracture) + skew * (t - 0.5)
      return [
        rad * Math.cos(a),
        rad * Math.sin(a),
        z * half + (depth - 0.5) * 0.94 + 0.12 * Math.sin(a * 12 + i),
      ]
    }
    function vertex(j, k, face) {
      xyz.push(...point(j, k))
      uv.push(profile[k][0], face)
      motion.push(mid, seed, drift)
    }
    for (let j = 0; j < slices; j++) {
      for (let k = 0; k < 8; k++) {
        const next = (k + 1) % 8
        vertex(j, k, k)
        vertex(j + 1, k, k)
        vertex(j + 1, next, k)
        vertex(j, k, k)
        vertex(j + 1, next, k)
        vertex(j, next, k)
      }
    }
    for (const end of [0, slices]) {
      for (let k = 1; k < 7; k++) {
        vertex(end, 0, 8)
        vertex(end, end ? k + 1 : k, 8)
        vertex(end, end ? k : k + 1, 8)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('flight', new T.Float32BufferAttribute(motion, 3))
  geometry.computeVertexNormals()
  return geometry
}

function stoneMaterial(uniforms, opening) {
  return new T.ShaderMaterial({
    uniforms: { ...uniforms, opening },
    vertexShader: `
    uniform float time,opening;
    attribute vec3 flight;
    varying vec2 face;
    varying vec3 local,norm,world;
    varying float seed;
    void main(){
      seed=flight.y;
      float t=smoothstep(.0,.64+.36*seed,opening);
      vec3 outwards=vec3(cos(flight.x),sin(flight.x),0.);
      vec3 axis=vec3(-outwards.y,outwards.x,0.);
      vec3 center=outwards*5.64;
      float angle=(flight.z-.48)*t*3.3;
      float c=cos(angle),s=sin(angle);
      vec3 offset=position-center;
      vec3 p=center+offset*c+cross(axis,offset)*s+axis*dot(axis,offset)*(1.-c);
      p+=outwards*(t*(3.+seed*7.)+.094*sin(time*.55+seed*28.));
      p.z+=.15*sin(time*.41+flight.x*6.)+t*(flight.z-.43)*17.;
      norm=mat3(modelMatrix)*(normal*c+cross(axis,normal)*s+axis*dot(axis,normal)*(1.-c));
      face=uv;local=position;
      world=(modelMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader:
      shared +
      `
    varying vec2 face;
    varying vec3 local,norm,world;
    varying float seed;
    void main(){
      vec3 N=normalize(norm);
      vec3 eye=normalize(cameraPosition-world);
      vec3 stone=rockSample(local*.42,N);
      float grit=max(.0,contrast(stone));
      grit*=.61+.71*n(local.xy*7.+local.z);
      float key=max(.0,dot(N,normalize(vec3(-.57,.83,.28))));
      float rim=pow(1.-abs(dot(N,eye)),3.);
      float inner=exp(-face.x*6.6);
      float edge=1.-smoothstep(.015,.04+fwidth(face.x),abs(face.x-.23));
      float seam=step(7.5,face.y);
      float reflection=pow(max(0.,dot(reflect(-eye,N),normalize(vec3(-.43,.75,.43)))),12.);
      float inset=1.-smoothstep(.0,.019+fwidth(face.x),abs(face.x-.79));
      float copper=pow(max(.0,sin(seed*170.+local.x*.7+local.y*.4)),5.);
      float hot=inset*(.17+.51*copper)+inner*(.32+grit*.43)+seam*.24*grit+edge*(.23+.57*seed);
      vec3 c=vec3(.49,.58,.66)*(.044+.16*key+.13*rim)*(.41+1.42*grit);
      c+=vec3(1.,.52,.19)*hot*(.42+.41*seed+.36*signalLight);
      c+=vec3(1.,.81,.58)*reflection*(.28+grit*.43);
      gl_FragColor=vec4(c,1.);
    }`,
  })
}

export function eclipse(root, u, random, compact) {
  const opening = { value: 0 }
  const orbit = group(root)
  const crown = add(
    orbit,
    crownGeometry(random, compact),
    stoneMaterial(u, opening),
  )
  crown.frustumCulled = false
  const globe = group(root)
  const radius = 4.12
  const sphere = new T.SphereGeometry(
    radius,
    compact ? 64 : 112,
    compact ? 40 : 72,
  )
  const shadow = surface(
    u,
    `
    vec3 v=normalize(N);
    float rim=1.-clamp(dot(-ray,v),0.,1.);
    // Reconstruct crater slopes in the rotating body's tangent frame.
    vec2 texel=1./vec2(textureSize(terrainMap,0));
    float h=texture2D(terrainMap,st).r;
    vec2 slope=vec2(texture2D(terrainMap,st+vec2(texel.x,0.)).r,
                    texture2D(terrainMap,st+vec2(0.,texel.y)).r)-h;
    vec3 east=normalize(vec3(v.z,.00001,-v.x));
    vec3 north=cross(v,east);
    vec3 terrain=normalize(v-(east*slope.x+north*slope.y)*terrainReady*(.003/texel.x));
    vec3 key=normalize(vec3(-.58,.84,-.49));
    float sun=max(.0,dot(terrain,key));
    float relief=mix(.44,clamp(1.33*h-.16,.1,1.),terrainReady);
    float dawn=smoothstep(-.09,.19,dot(v,key));
    float craters=pow(sun,.67)*dawn;
    float fissure=pow(rim,6.)*(.56+.82*relief);
    vec3 c=vec3(.027,.041,.063)*(.31+relief);
    c+=vec3(.88,.48,.215)*craters*(.19+.94*relief);
    c+=vec3(.062,.089,.112)*max(.0,dot(terrain,normalize(vec3(.56,-.81,.14))))*relief;
    c+=vec3(.14,.18,.21)*pow(rim,2.)*(.22+relief*.43);
    c+=vec3(1.,.42,.093)*(fissure*(.56+1.36*sun)+pow(rim,21.)*1.8);
    c+=vec3(1.,.81,.55)*sun*sun*pow(rim,3.)*(.18+.73*relief);
    gl_FragColor=vec4(c,1.);
  `,
  )
  shadow.fragmentShader =
    'uniform sampler2D terrainMap; uniform float terrainReady;\n' +
    shadow.fragmentShader
  const core = add(globe, sphere, shadow)
  // True projected distance to the limb works from both the orbit camera
  // and the reflected camera beneath the water.
  const plasma = surface(
    u,
    `
    vec3 center=modelMatrix[3].xyz;
    vec3 toCenter=center-cameraPosition;
    vec3 perpendicular=dot(toCenter,ray)*ray-toCenter;
    float r=length(perpendicular);
    vec3 dir=perpendicular/max(.001,r);
    float d=max(0.,r-${radius});
    if(d>2.6)discard;
    float flare=pow(max(.0,dot(dir,normalize(vec3(-.57,.82,.14)))),26.);
    float band=field(dir.xy*19.+vec2(time*.19,d*2.));
    float spicules=n(dir.xy*172.+dir.z*63.+band*2.);
    float jet=exp(-d*(6.6-4.45*spicules))*band*band;
    float knot=exp(-length(dir-vec3(-.57,.82,.095))*13.);
    float fire=exp(-d*(3.9+band*5.))*(.65+band*1.2)+exp(-d*33.);
    vec3 c=vec3(1.,.42,.085)*(fire+.34*exp(-d*1.46)*(.55+band));
    c+=vec3(1.,.76,.4)*flare*(.94*exp(-d*1.75)+fire);
    c+=vec3(1.,.38,.075)*jet*(.18+.97*spicules);
    c+=vec3(1.,.77,.39)*knot*exp(-d*1.6)*(1.9+.76*signalLight);
    c*=(.87+.44*signalLight)*(1.-smoothstep(1.9,2.6,d));
    gl_FragColor=vec4(c,1.);
  `,
    {
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    },
  )
  plasma.fragmentShader = 'uniform mat4 modelMatrix;\n' + plasma.fragmentShader
  const corona = add(
    globe,
    new T.SphereGeometry(7.6, compact ? 32 : 48, 28),
    plasma,
  )
  corona.raycast = () => {}
  return (time, travel) => {
    opening.value = travel
    orbit.rotation.set(
      -0.21 + 0.073 * Math.sin(time * 0.19),
      -0.24 + 0.135 * Math.sin(time * 0.14) + travel * 0.74,
      0.072 * time + travel * 0.84,
    )
    core.rotation.y = -0.64 + time * 0.034
    globe.position.y = travel * travel * 6.5
    globe.position.z = -travel * 4.3
  }
}
