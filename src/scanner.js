import * as T from 'three'
import { add, group } from './valley'
import { surface } from './light'

// Six independently illuminated sectors around an optical code scanner.
function sector(inner, outer, span, depth) {
  const shape = new T.Shape()
  shape.absarc(0, 0, outer, -span / 2, span / 2, false)
  shape.absarc(0, 0, inner, span / 2, -span / 2, true)
  shape.closePath()
  const part = new T.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: 0.027,
    bevelSize: 0.026,
    bevelSegments: 2,
  })
  return part.translate(0, 0, -depth * 0.5)
}
export function createScanner(root, u, compact) {
  const rotor = group(root)
  const glass = surface(
    u,
    `
    vec3 v=normalize(N);
    vec3 ref=reflect(ray,v);
    float radius=length(local.xy);
    float angle=atan(local.y,local.x);
    float gaze=dot(ray,vec3(.56,.44,.0));
    float iris=.32+.09*cos(time*1.64+gaze*2.);
    float fibers=n(vec2(angle*94.+time*.84+gaze*3.,radius*3.));
    float rim=1.-clamp(-dot(v,ray),0.,1.);
    float crack=pow(max(0.,cos(angle*126.+radius*5.+fibers*7.)),10.);
    float ring=exp(-abs(radius-iris)*22.)+.31*exp(-abs(radius-.89)*52.);
    float outer=smoothstep(iris-.02,iris+.035,radius)*(1.-smoothstep(.68,1.,radius));
    vec3 hue=mix(vec3(.12,.45,1.),vec3(.71,.23,.98),.5+.5*sin(angle*2.+time*.49));
    vec3 c=vec3(.015,.022,.05)+hue*(ring+outer*(.2+.87*fibers+.51*crack));
    c+=pow(max(0.,dot(ref,normalize(vec3(-.54,.73,.55)))),19.)*vec3(.56,.75,1.);
    c+=.58*pow(rim,2.)*hue;
    // A thin coating shifts the reflected inspection light with view angle.
    float band=exp(-abs(ref.y+.31*ref.x-.17*sin(time*.63))*35.);
    c+=(.53+.47*cos(vec3(6.8,8.2,10.4)*(1.-rim)+.7))*band*(.12+.4*outer);
    c+=vec3(.78,.9,1.)*exp(-abs(ref.y-.48)*56.)*max(0.,-ref.x);
    c+=vec3(.16,.4,.9)*pow(max(0.,1.-radius*2.5),4.);
    float scar=n(vec2(ref.x*116.,ref.y*758.));
    float fres=pow(rim,3.);
    c+=vec3(.74,.82,1.)*(.068*scar*scar+.13*fres)*max(.0,ref.y);
    gl_FragColor=vec4(c,1.);
 `,
  )
  const metal = surface(
    u,
    `
    vec3 normal=normalize(N);
    vec3 ref=reflect(ray,normal);
    float r=length(local.xy);
    float theta=atan(local.y,local.x);
    float edge=pow(1.-abs(dot(normal,ray)),3.);
    float key=pow(max(0.,dot(ref,normalize(vec3(-.6,.7,.2)))),6.);
    float seam=step(.96,fract(r*9.));
    float dash=step(.76,fract(theta*31.5))*smoothstep(3.97,4.03,r)*(1.-smoothstep(4.15,4.2,r));
    float brush=.79+.21*n(vec2(32.*theta,r*418.));
    vec3 base=vec3(.047,.061,.093)+vec3(.16,.18,.21)*max(0.,dot(normal,normalize(vec3(-.4,.65,.33))));
    base+=vec3(.25,.32,.42)*max(0.,ref.y)*.47;
    vec3 c=base*brush*(1.-seam*.35)+vec3(.6,.79,1.)*(key+.34*edge+dash);
    c+=vec3(.4,.12,.77)*pow(max(0.,ref.x),6.);
    c+=vec3(.56,.22,.91)*exp(-abs(r-3.23)*13.)*.69;
    gl_FragColor=vec4(c,1.);
 `,
  )
  const trace = surface(
    u,
    `
    float a=atan(pos.y-6.,pos.x);
    float phase=.5+.5*cos(floor(a*3.14159/3.29+.5)*1.0472-time*1.3);
    vec3 band=mix(vec3(.19,.5,.99),vec3(.82,.35,1.),.5+.5*cos(a*2.-time*.36));
    gl_FragColor=vec4(band*(.52+.85*pow(phase,4.)),1.);
 `,
  )
  const globe = add(
    root,
    new T.SphereGeometry(1, compact ? 48 : 88, compact ? 32 : 56),
    glass,
  )
  globe.scale.set(2.06, 2.06, 1.85)
  const segments = compact ? 88 : 144
  for (const [r, t, z, mat] of [
    [2.12, 0.25, 0, metal],
    [2.23, 0.05, 0.22, trace],
    [2.44, 0.13, 0, metal],
    [2.63, 0.032, 0.04, trace],
    [2.94, 0.28, 0, metal],
    [3.22, 0.063, 0, trace],
    [4.47, 0.022, 0, trace],
    [4.64, 0.032, 0, metal],
  ]) {
    add(rotor, new T.TorusGeometry(r, t, 8, segments), mat, 0, 0, z)
  }
  const layers = []
  function repeat(geo, mat, depth, offset = 0) {
    const mesh = new T.InstancedMesh(geo, mat, 6)
    mesh.frustumCulled = false
    rotor.add(mesh)
    layers.push({ mesh, depth, offset })
  }
  repeat(sector(3.34, 4.32, 0.947, 1.3), metal, 0)
  repeat(sector(3.47, 3.58, 0.804, 0.023), trace, 0.68)
  repeat(sector(3.69, 3.85, 0.88, 0.12), metal, 0.72)
  repeat(sector(3.47, 3.58, 0.804, 0.023), trace, -0.68)
  repeat(sector(2.61, 3.03, 0.72, 0.13), trace, 0.41)
  repeat(sector(3.15, 3.38, 0.24, 0.36), metal, 0.46)
  repeat(new T.SphereGeometry(0.105, 12, 8), trace, 0.72, 3.89)
  const transform = new T.Object3D()
  // Each scan passes through the convex lens and unfolds during the crossing.
  const line = add(
    root,
    new T.PlaneGeometry(10.6, 0.48),
    surface(
      u,
      `
    float h=abs(st.y-.5);
    float weight=pow(max(0.,1.-abs(st.x-.5)*2.),.8);
    gl_FragColor=vec4(.43,.71,1.,(exp(-h*72.)+.18*exp(-h*6.))*weight);
 `,
      {
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
      },
    ),
    0,
    0,
    1.94,
  )
  return (time, crossing, mode) => {
    root.rotation.set(
      0.18 * Math.sin(time * 0.32) - 0.11,
      -0.31 + 0.26 * Math.sin(time * 0.43),
      0.12,
    )
    rotor.rotation.z = time * 0.108 + 0.9 * crossing
    line.position.y = 2.86 * Math.sin(time * 1.13)
    line.rotation.z = -0.14
    for (const { mesh, depth, offset } of layers) {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3
        const shift =
          offset +
          (mode === i ? 0.72 : 0) +
          crossing * 2.44 +
          0.094 * (1 + Math.cos(time * 1.3 - a))
        transform.position.set(
          Math.cos(a) * shift,
          Math.sin(a) * shift,
          depth +
            (i === mode ? 0.91 : 0) +
            0.23 * Math.sin(time * 0.94 - a) +
            crossing * (i % 2 ? 2.5 : -2.5),
        )
        transform.rotation.z = a
        transform.updateMatrix()
        mesh.setMatrixAt(i, transform.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}
