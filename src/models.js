import * as T from 'three'
import { shared } from './light'

// Decode only the attributes used by the two custom shaders. The lander's
// transforms, normals, material IDs and sky visibility were baked offline.
async function data(url, signal, gzip = false) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(url + ' ' + response.status)
  return gzip
    ? new Response(
        response.body.pipeThrough(new DecompressionStream('gzip')),
      ).arrayBuffer()
    : response.arrayBuffer()
}

export async function lander(uniforms, signal) {
  const buf = await data('/eagle.bin', signal, true)
  const count = new DataView(buf).getUint32(0, true)
  const pos = new Float32Array(count * 3),
    normal = new Int8Array(count * 3),
    uv = new Uint16Array(count * 2),
    finish = new Uint8Array(count * 2)
  const shorts = new Int16Array(buf, 4),
    bytes = new Int8Array(buf, 4)
  for (let i = 0; i < count; i++) {
    for (let a = 0; a < 3; a++) {
      pos[i * 3 + a] = shorts[i * 8 + a] / 9200
      normal[i * 3 + a] = bytes[i * 16 + 6 + a]
    }
    uv[i * 2] = shorts[i * 8 + 5]
    uv[i * 2 + 1] = shorts[i * 8 + 6]
    finish[i * 2] = bytes[i * 16 + 9]
    finish[i * 2 + 1] = bytes[i * 16 + 14]
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new T.BufferAttribute(normal, 3, true))
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2, true))
  geo.setAttribute('finish', new T.BufferAttribute(finish, 2))
  geo.setIndex(new T.BufferAttribute(new Uint16Array(buf, 4 + count * 16), 1))
  const map = await new T.TextureLoader().loadAsync('/eagle.webp')
  map.flipY = false
  const material = new T.ShaderMaterial({
    uniforms: { ...uniforms, paint: { value: map } },
    side: T.DoubleSide,
    vertexShader: `
   attribute vec2 finish;
   varying vec3 p,norm,world;
   varying vec2 st,coat;
   void main(){
     st=uv;coat=finish;p=position;
     world=(modelMatrix*vec4(p,1.)).xyz;
     norm=normalize(mat3(modelMatrix)*normal);
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
    fragmentShader:
      shared +
      `
   varying vec3 p,norm,world;
   varying vec2 st,coat;
   uniform sampler2D paint;
   void main(){
    float id=floor(coat.x+.5);
    float ao=.14+.86*coat.y/255.;
    vec3 V=normalize(cameraPosition-world);
    vec3 N=normalize(norm);
    if(dot(V,N)<0.)N=-N;
    vec3 facet=normalize(cross(dFdx(world),dFdy(world)));
    N=normalize(mix(N,facet,.56));
    vec3 L=normalize(vec3(-.68,.63,.49));
    vec3 R=normalize(vec3(.73,.23,-.85));
    bool foil=id==0.||id==6.;
    vec3 metal=vec3(.64,.68,.71);
    if(foil)metal=id==6.?vec3(.69,.31,.046):vec3(.91,.49,.103);
    if(id==3.)metal=vec3(.29,.3,.31);
    if(id==4.)metal=vec3(.036,.042,.054);
    if(id==8.)metal=vec3(.93,.93,.89);
    if(id==11.)metal=vec3(.82,.74,.57);
    if(id==2.||id==9.||id==10.){
      float cell=id==2.?0.:id-8.;
      metal=texture2D(paint,vec2((cell+st.x)/3.,st.y)).rgb;
    }
    vec2 sheets=vec2(atan(p.x,p.z)*6.366,p.y*2.26);
    vec2 seam=abs(fract(sheets)-.5);
    float joins=smoothstep(.463,.498,max(seam.x,seam.y));
    if(foil){
      // Layer short foil creases over broader folds in each insulation panel.
      vec2 q=vec2(sheets.x*1.5,sheets.y*4.3);
      vec2 r=textureLod(grain,q*.017,0.).rg;
      float h=field(q*2.2+r*1.4);
      vec2 fold=textureLod(grain,(q+h)*.049,0.).rg-.5;
      float wrinkle=abs(fract(h*7.8)-.5);
      N=normalize(N+vec3(fold,wrinkle-.24)*1.05);
      metal*=.71+.5*wrinkle+.19*h-.38*joins;
    }else if(id!=2.&&id!=9.&&id!=10.){
      metal*=.91-.135*joins+.056*n(p.xy*74.+p.z*56.);
    }
    float diffuse=max(dot(N,L),0.);
    float rim=max(dot(N,R),0.);
    vec3 bounce=mix(vec3(.12,.15,.21),vec3(.37,.43,.53),N.y*.5+.5);
    vec3 light=vec3(1.,.954,.85)*diffuse*1.03+bounce+vec3(.34,.52,.79)*rim;
    float gloss=foil?15.:44.;
    float highlight=pow(max(0.,dot(reflect(-L,N),V)),gloss);
    float edge=pow(1.-abs(dot(N,V)),3.);
    vec3 reflected=reflect(-V,N);
    float horizon=exp(-abs(reflected.y+.16)*8.);
    vec3 spec=mix(vec3(.92,.94,1.),metal,foil?.79:.25);
    vec3 c=metal*light*(.24+.76*ao)+spec*(highlight*.9+horizon*(foil?.48:.17)+edge*.4)*ao;
    if(foil)c+=vec3(1.,.77,.43)*pow(max(0.,reflected.y),6.)*.76*ao;
    c+=vec3(.48,.68,1.)*rim*edge*.65;
    c+=vec3(.98,.34,.076)*max(0.,-N.y)*exp(-length(p+vec3(0.,2.44,0.))*.65)*.54;
    gl_FragColor=vec4(c,1.);
   }`,
  })
  const mesh = new T.Mesh(geo, material)
  mesh.scale.setScalar(0.72)
  return mesh
}

export function release(model) {
  const materials = new Set(),
    geometries = new Set()
  model.traverse((node) => {
    if (node.material) materials.add(node.material)
    if (node.geometry) geometries.add(node.geometry)
  })
  for (const mat of materials) {
    mat.dispose()
  }
  for (const geo of geometries) geo.dispose()
}
