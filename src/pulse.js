import * as T from 'three'
import { shared } from './light'

// HuBMAP CCF, VH_M_Heart v1.2. Adaptations and credit in /asset-credits.txt.
// Indexed surface, great vessels and branching coronaries share one draw call.
// Local coordinates keep the surface texture attached during deformation.
const vertexShader = `
attribute vec3 tissue;
uniform float beat, atrial, recoil;
varying vec3 pos, N, local, layers;
void main(){
  local=position;
  layers=tissue;
  vec3 p=position;
  vec3 norm=normal;
  float lower=1.-smoothstep(-3.9,1.55,p.y);
  float upper=smoothstep(-2.,.8,p.y)*(1.-smoothstep(1.,3.8,p.y));
  // Torsion relaxes from base to apex as the great vessels expand.
  float wall=mix(beat,recoil,.34*lower);
  float vessel=smoothstep(.4,1.,layers.x)*smoothstep(.6,3.,p.y);
  float contraction=wall*lower;
  float squeeze=1.-.099*contraction-.042*atrial*upper+.016*recoil*vessel;
  float angle=wall*(.165*lower-.051*upper);
  mat2 twist=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  vec2 center=vec2(.51*lower,0.);
  p.xz=center+twist*(p.xz-center)*squeeze;
  p.y+=.38*contraction-.105*beat*upper+.059*atrial*upper;
  norm.xz=twist*norm.xz/squeeze;
  N=normalize(mat3(modelMatrix)*norm);
  pos=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`

const fragmentShader =
  shared +
  `
uniform float section;
varying vec3 pos, N, local, layers;
void main(){
  vec3 eye=normalize(cameraPosition-pos);
  vec3 normal=normalize(N);
  vec3 p=local;
  float slice=3.98-3.56*section;
  if(p.z>slice)discard;
  // An illustrative cut surface inside the scanned exterior. It deforms
  // with the outer tissue, including when the user orbits behind the model.
  if(!gl_FrontFacing){
    vec2 q=vec2(p.x+.46*p.y,p.y);
    float lv=length((q-vec2(1.14,-1.98))/vec2(.92,1.97));
    float rv=length((q-vec2(-1.18,-1.57))/vec2(.91,1.48));
    float at=length((q-vec2(-2.13,.44))/vec2(.78,1.03));
    float at2=length((q-vec2(.18,.93))/vec2(.81,.92));
    float wall=min(min(lv,rv),min(at,at2));
    float grainValue=field(p.xy*13.);
    float cavity=smoothstep(.81,1.09,wall+grainValue*.13);
    vec3 c=mix(vec3(.089,.008,.014),vec3(.67,.176,.122),cavity);
    c*=.48+.94*grainValue;
    c+=vec3(.6,.28,.14)*exp(-abs(wall-1.)*14.);
    c+=vec3(.55,.44,.27)*exp(-abs(p.z-slice)*12.);
    gl_FragColor=vec4(c,1.);return;
  }
  float occlusion=clamp(layers.y,.045,1.);
  float kind=layers.x;
  float aorta=1.-smoothstep(.22,.79,abs(kind-1.));
  float pulmonary=smoothstep(1.1,1.93,kind)*(1.-step(2.5,kind));
  float branch=step(2.5,kind);
  // Marbling, myocardial fibres and fine surface irregularities in object space.
  vec2 uv=vec2(p.x+.71*p.z,p.y+.21*p.x-.38*p.z);
  float tissue=field(uv*3.8);
  float detail=n(uv*18.+p.z*4.2);
  float streak=n(vec2(uv.x*3.,uv.y*63.+tissue*8.+p.z*3.));
  float lobes=n(uv*9.7+n(uv*3.)*1.7);
  float fat=(1.-pulmonary)*smoothstep(.14,.76,layers.z+(lobes-.51)*.46+(tissue-.55)*.41);
  vec3 muscle=mix(vec3(.216,.053,.057),vec3(.602,.227,.174),tissue);
  muscle*=.82+.25*streak+.18*detail;
  muscle=mix(muscle,vec3(.61,.27,.21),aorta*.87);
  muscle=mix(muscle,vec3(.245,.246,.311),pulmonary*.91);
  vec3 adipose=mix(vec3(.5,.24,.113),vec3(.93,.75,.54),lobes);
  muscle=mix(muscle,adipose,fat*.86);
  muscle=mix(muscle,kind>3.5?vec3(.115,.105,.182):vec3(.43,.082,.061),branch);
  vec3 bump=vec3(detail, n(p.yz*19.+p.x*4.), n(p.zx*21.+p.y*4.))-.5;
  normal=normalize(normal+bump*(.095+fat*.18)+vec3(.01,.065,.012)*(streak-.5));
  vec3 key=normalize(vec3(-.59,.82,.58));
  vec3 rim=normalize(vec3(.81,.32,-.49));
  float facing=max(.0,dot(normal,eye));
  float fresnel=pow(1.-facing,3.);
  float diffuse=max(0.,dot(key,normal)*.69+.31);
  float contour=max(0.,dot(rim,normal));
  vec3 c=muscle*(vec3(.32,.23,.29)+vec3(1.,.97,.89)*diffuse);
  c+=muscle*vec3(.31,.062,.03)*max(0.,dot(normal,vec3(-.52,-.6,-.49)));
  c+=vec3(.17,.31,.46)*pow(contour,2.5);
  c+=vec3(.33,.065,.035)*fresnel*max(0.,-normal.x);
  // Narrow moist glints over a broad softbox reflection.
  float spec=max(.0,dot(normal,normalize(key+eye)));
  float gloss=.70+.4*detail;
  c+=vec3(1.,.87,.78)*gloss*(.155*pow(spec,19.)+.67*pow(spec,145.));
  float back=max(0.,dot(normal,normalize(rim+eye)));
  c+=vec3(.47,.72,1.)*gloss*(.32*pow(back,34.)+.46*pow(back,180.));
  c+=vec3(.23,.27,.34)*(fresnel*.48+pow(max(.0,normal.y),8.)*.16);
  c*=mix(.14,1.,pow(occlusion,1.38));
  c+=vec3(.125,.022,.013)*contour*fresnel*occlusion*(1.-fat);
  gl_FragColor=vec4(c,1.);
}`

export async function createHeart(u, signal, compact) {
  const response = await fetch(compact ? '/pulse-lite.bin' : '/pulse.bin', {
    signal,
  })
  if (!response.ok) throw new Error('Unable to load heart geometry')
  const bytes = await response.arrayBuffer()
  const countVertices = new DataView(bytes).getUint32(0, true)
  // Per vertex: position (3 x int16), normal (3 x int8), vessel type,
  // ambient visibility and adipose coverage (3 x uint8).
  const coords = new Int16Array(bytes, 4)
  const signed = new Int8Array(bytes, 4)
  const raw = new Uint8Array(bytes, 4)
  const points = new Float32Array(countVertices * 3)
  const normals = new Int8Array(countVertices * 3)
  const layers = new Float32Array(countVertices * 3)
  for (let i = 0; i < countVertices; i++) {
    for (let k = 0; k < 3; k++) {
      points[i * 3 + k] = coords[i * 6 + k] / 4096
      normals[i * 3 + k] = signed[i * 12 + 6 + k]
    }
    layers[i * 3] = raw[i * 12 + 9] / 32
    layers[i * 3 + 1] = raw[i * 12 + 10] / 255
    layers[i * 3 + 2] = raw[i * 12 + 11] / 255
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(points, 3))
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3, true))
  geo.setAttribute('tissue', new T.BufferAttribute(layers, 3))
  geo.setIndex(
    new T.BufferAttribute(new Uint16Array(bytes, 4 + countVertices * 12), 1),
  )
  const body = new T.Group()
  const beat = { value: 0 },
    atrial = { value: 0 },
    recoil = { value: 0 }
  const shell = new T.ShaderMaterial({
    uniforms: {
      grain: u.grain,
      economy: u.economy,
      section: u.section,
      beat,
      atrial,
      recoil,
    },
    vertexShader,
    fragmentShader,
    side: T.DoubleSide,
    forceSinglePass: true,
  })
  const tissue = new T.Mesh(geo, shell)
  body.add(tissue)
  const trail = new T.BufferGeometry()
  const count = compact ? 512 : 1024,
    values = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) values[i * 3] = i / (count - 1)
  trail.setAttribute('position', new T.BufferAttribute(values, 3))
  const mat = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
  uniform float time;
  varying float power;
  void main(){
    float angle=position.x*6.2831853;
    float phase=fract(position.x*4.-time*1.12);
    float spike=exp(-abs(phase-.5)*79.)*1.85-exp(-abs(phase-.54)*61.)*.76-.34*exp(-abs(phase-.46)*63.)+.28*exp(-abs(phase-.7)*16.);
    power=.16+.64*exp(-abs(phase-.5)*6.);
    vec3 p=vec3(sin(angle)*6.26,-1.46+spike+sin(angle)*.82,cos(angle)*5.35);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,
    fragmentShader: `varying float power;
 void main(){gl_FragColor=vec4(.42,.94,1.,power);}`,
  })
  const trace = new T.Line(trail, mat)
  trace.frustumCulled = false
  body.add(trace)
  body.userData.animate = (time, rush, phone) => {
    const t = (time * 1.12) % 1
    // Atrial contraction leads the stronger twist, with a longer release.
    atrial.value = Math.exp(-(((t - 0.115) * 16) ** 2))
    beat.value = Math.exp(-(((t - 0.365) * (t < 0.365 ? 10.5 : 6.35)) ** 2))
    recoil.value = Math.exp(-(((t - 0.439) * (t < 0.439 ? 10.5 : 6.35)) ** 2))
    tissue.rotation.set(
      0.1 + 0.022 * beat.value,
      -0.3 + 0.31 * Math.sin(time * 0.34) + rush * 0.72,
      -0.11 - 0.016 * beat.value,
    )
    body.position.set(0, 6.67 + Math.sin(time * 0.65) * 0.075, 0)
    body.scale.setScalar(phone ? 0.95 : 1.045)
    trace.rotation.y = 0.34 * Math.sin(time * 0.23)
  }
  return body
}
