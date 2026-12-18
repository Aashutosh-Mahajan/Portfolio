import { constellation } from './constellation'
import { createScanner } from './scanner'
import * as T from 'three'
import { projects, achievements } from './data'
import { eclipse } from './eclipse'
import { group } from './valley'
import { emitter, surface } from './light'

export const palette = [
  [
    [0.77, 0.87, 0.89],
    [1, 0.073, 0.018],
  ],
  [
    [0.9, 0.71, 0.51],
    [1, 0.45, 0.073],
  ],
  [
    [0.58, 0.74, 0.85],
    [0.27, 0.7, 1],
  ],
  [
    [0.5, 0.84, 0.78],
    [0.05, 1, 0.71],
  ],
  [
    [0.96, 0.81, 0.68],
    [1, 0.63, 0.16],
  ],
  [
    [0.84, 0.82, 0.78],
    [1, 0.083, 0.019],
  ],
]

export function chapters(scene, uniforms, random, compact) {
  const light = emitter(uniforms)
  const block = new T.BoxGeometry()
  const roots = palette.slice(0, 5).map(() => group(scene))
  const [gate, library, scanner, engine, towers] = roots
  const illuminate = eclipse(gate, uniforms, random, compact)
  const pages = []
  uniforms.activePage = { value: 0 }
  const labels = archiveAtlas(compact)
  uniforms.labels = { value: labels }
  const spine = new T.PlaneGeometry(0.329, 7.94)
  const bindings = surface(
    uniforms,
    `
    vec2 p=local.zy;
    float r=length(p);
    float grainValue=texture2D(strata,p*.16).b;
    float line=abs(fract((r+.055*sin(atan(p.x,p.y)*7.))*8.5)-.5);
    float ring=1.-smoothstep(.012,.012+fwidth(r),abs(r-1.9));
    float design=(1.-smoothstep(.006,.006+fwidth(r),line*.11))*smoothstep(.37,1.3,r)*(1.-smoothstep(1.79,1.9,r));
    float trim=step(.0,min(2.47-abs(p.x),3.8-abs(p.y)))*(1.-smoothstep(0.,.035,min(2.47-abs(p.x),3.8-abs(p.y))));
    vec3 cover=air*(.018+pow(grainValue,2.)*.23);
    cover+=accent*(ring*.55+trim*.34+design*.38)*(.5+grainValue);
    // Wavelength-dependent refraction in the engraved glass foil (Cauchy).
    float incidence=abs(dot(normalize(N),ray));
    vec3 index=1.5046+.0042/vec3(.429,.298,.189);
    vec3 angle=asin(vec3(sqrt(max(0.,1.-incidence*incidence)))/index);
    vec3 linePos=vec3(.37*p.x+.83*p.y+.42*sin(time*.47))-6.*(angle-.51);
    vec3 foil=exp(-abs(linePos)*vec3(29.));
    cover+=foil*(.24+.53*design+.19*grainValue);
    gl_FragColor=vec4(cover,1.);
  `,
  )
  const cover = new T.BoxGeometry(0.34, 8, 5.3, 1, 1, 1)
  const ink = surface(
    uniforms,
    `
     float glyph=texture2D(labels,vec2(1.-st.y,1.-(bookId+1.-st.x)/${projects.length}.)).r;
     float rim=smoothstep(.39,.49,abs(st.x-.5));
     float line=step(st.y,.012)+step(.988,st.y);
     float light=1.-smoothstep(.0,.82,abs(activePage-bookId));
     vec3 face=vec3(.03,.024,.018)+air*.09*fine(st*vec2(7.,400.));
     face+=accent*(rim*.58+line+.09*light);
     float reveal=exp(-abs(st.y-fract(time*.185+bookId*.009))*48.);
     face+=vec3(1.,.9,.73)*glyph*(.84+.16*light);
     face+=accent*reveal*(.32+.68*light);
     float angle=abs(dot(ray,normalize(N)));
     float slope=sqrt(max(.0,1.-angle*angle));
     vec3 glass=1.5046+.0042/vec3(.429,.298,.189);
     vec3 spectrum=asin(vec3(slope)/glass);
     float scan=st.y+.026*bookId-.78-.57*sin(time*.39);
     face+=exp(-abs(vec3(scan)+2.7*(spectrum-.32))*110.)*(.12+.42*light+.22*rim);
     gl_FragColor=vec4(face,1.);
    `,
  )
  // Project indices are stable across geometry instances, labels and ray hits.
  ink.vertexShader =
    'varying float bookId;\n' +
    ink.vertexShader.replace('vec4 v=', 'bookId=float(gl_InstanceID);vec4 v=')
  ink.fragmentShader = 'varying float bookId;\n' + ink.fragmentShader
  const books = new T.InstancedMesh(cover, bindings, projects.length)
  const titles = new T.InstancedMesh(
    spine.translate(0, 0, 2.659),
    ink,
    projects.length,
  )
  const tabs = new T.InstancedMesh(
    new T.BoxGeometry(0.22, 0.051, 0.031).translate(0, 3.84, 2.677),
    light,
    projects.length,
  )
  const layers = [books, titles, tabs]
  for (const layer of layers) {
    layer.frustumCulled = false
    layer.instanceMatrix.setUsage(T.DynamicDrawUsage)
    library.add(layer)
  }
  for (let i = 0; i < projects.length; i++) pages.push(new T.Object3D())
  library.rotation.y = -0.36
  library.rotation.z = -0.105
  const scan = createScanner(scanner, uniforms, compact)
  const map = constellation(engine, false)
  const blueprint = constellation(library, true)
  const facade = surface(
    uniforms,
    `
   vec2 coord=st*vec2(5.,142.);
   // Per-building seed keeps windows attached to rotating towers.
   float windowLight=n(floor(coord)+floorID*vec2(53.,19.)+.5);
   vec2 uv=fract(coord);
   float lit=step(.24,uv.x)*step(.21,uv.y)*smoothstep(.46,.97,windowLight);
   float delay=.13+.45*st.y+.22*windowLight+.05*sin(floorID*2.);
   lit*=.12+.88*smoothstep(delay,delay+.13,arrival);
   vec3 reflected=vec3(.33,.14,.084)*pow(abs(dot(ray,normalize(N))),2.)*(.35+smoothstep(2.,13.,pos.y));
   vec3 c=vec3(.052,.029,.028)+reflected+lit*mix(vec3(.95,.27,.085),vec3(1.,.91,.67),windowLight);
   c+=vec3(.76,.23,.04)*step(.96,st.x)*.7;
   gl_FragColor=vec4(c,1.);
   `,
  )
  facade.vertexShader =
    'varying float floorID;\n' +
    facade.vertexShader.replace(
      'vec4 v=',
      'floorID=float(gl_InstanceID);vec4 v=',
    )
  facade.fragmentShader = 'varying float floorID;\n' + facade.fragmentShader
  const facades = new T.InstancedMesh(block, facade, achievements.length)
  const crowns = new T.InstancedMesh(block, light, achievements.length)
  facades.frustumCulled = crowns.frustumCulled = false
  towers.add(facades, crowns)
  const instance = new T.Matrix4()

  return {
    roots,
    books,
    labels,
    map,
    blueprint,
    facades,
    crowns,
    update(time, opening, selected, crossing, mode, unfold) {
      if (library.visible) blueprint.update(time, mode, crossing, unfold)
      uniforms.activePage.value = selected
      if (gate.visible) illuminate(time, opening)
      if (library.visible)
        pages.forEach((p, i) => {
          p.position.set(
            (i - (pages.length - 1) / 2) * 0.49,
            Math.sin(i * 0.49 + time * 0.42) * 1.19,
            2.38 * Math.exp(-Math.abs(i - selected) * 2),
          )
          p.rotation.x = Math.sin(i * 0.3 + time * 0.18) * 0.24
          p.position.z -= unfold * 6.1
          p.scale.setScalar(1 - unfold * 0.998)
          p.rotation.y =
            unfold * 1.52 + 0.12 * Math.exp(-Math.abs(i - selected) * 2)
          const wing = i - (pages.length - 1) / 2
          p.position.x += wing * crossing * 0.64
          p.position.z += Math.abs(wing) * crossing * 1.21
          p.rotation.y += wing * crossing * 0.148
          p.position.y += Math.cos(i * 1.25) * crossing * 2
          p.rotation.z = wing * crossing * 0.088
          p.updateMatrix()
          for (const layer of layers) layer.setMatrixAt(i, p.matrix)
        })
      if (library.visible) {
        books.boundingSphere = null
        for (const layer of layers) {
          layer.instanceMatrix.needsUpdate = true
          layer.visible = unfold < 0.97
        }
      }
      if (scanner.visible) scan(time, crossing, mode)
      if (engine.visible) map.update(time, mode, crossing, 1)
      if (!towers.visible) return
      for (let i = 0; i < achievements.length; i++) {
        const a = i * 2.399 + time * 0.041,
          d = Math.sqrt(i) * 1.21
        const x = d * Math.sin(a),
          z = d * Math.cos(a),
          y =
            1 -
            d * 0.88 +
            Math.sin(i * 3.8 + time * 0.46) * 1.29 +
            (mode === i ? 2.46 : 0)
        facades.setMatrixAt(
          i,
          instance.makeScale(1.31, 32, 1.31).setPosition(x, y - 12, z),
        )
        crowns.setMatrixAt(
          i,
          instance
            .makeScale(1.31, mode === i ? 0.42 : 0.087, 1.31)
            .setPosition(x, y + 4, z),
        )
      }
      facades.instanceMatrix.needsUpdate =
        crowns.instanceMatrix.needsUpdate = true
    },
  }
}
function archiveAtlas(compact) {
  const canvas = document.createElement('canvas')
  const scale = compact ? 0.5 : 1
  canvas.width = 2048 * scale
  canvas.height = projects.length * 84 * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = 'white'
  ctx.font = 'bold 55px monospace'
  ctx.textBaseline = 'middle'
  projects.forEach((p, i) => {
    const y = i * 84 + 42
    ctx.fillText(String(i + 1).padStart(2, '0'), 78, y)
    ctx.fillText(p.title.toUpperCase(), 214, y, 1300)
    for (let j = 0; j < 17; j++)
      ctx.fillRect(1730 + j * 12, y - 19, j % 3 === 0 ? 7 : 3, 38)
  })
  const texture = new T.CanvasTexture(canvas)
  texture.anisotropy = 4
  return texture
}
