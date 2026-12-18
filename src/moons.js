import * as T from 'three'
import { shared } from './light'

// Longitude follows Three's sphere UVs. The same LRO height field moves
// vertices and supplies tangent-space slopes at the much finer texel scale.
const vertex = `
 uniform sampler2D elevationMap;
 uniform float reliefReady;
 varying vec2 coord;
 varying vec3 world,radial,east;
 void main(){
   coord=uv;
   vec3 axis=vec3(normal.z,0.,-normal.x);
   east=normalize(mat3(modelMatrix)*(axis+vec3(.00001,0.,0.)));
   radial=normalize(mat3(modelMatrix)*normal);
   float h=(textureLod(elevationMap,uv,0.).r-.5)*reliefReady;
   world=(modelMatrix*vec4(position*(1.+h*.016),1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const rock =
  shared +
  `
 varying vec2 coord;
 varying vec3 world,radial,east;
 void main(){
   vec3 V=normalize(cameraPosition-world);
   vec3 axis=normalize(radial);
   vec3 X=normalize(east);
   vec3 Y=normalize(cross(axis,X));
   vec2 stepUV=1./vec2(textureSize(elevationMap,0));
   float h=texture2D(elevationMap,coord).r;
   float right=texture2D(elevationMap,coord+vec2(stepUV.x,0.)).r;
   float up=texture2D(elevationMap,coord+vec2(0.,stepUV.y)).r;
   vec2 slope=(vec2(right,up)-h)*reliefReady*(.0029/stepUV.x);
   vec3 N=normalize(axis-X*slope.x-Y*slope.y);
   float albedo=mix(.43,texture2D(luna,coord).r,satellite);
   float surfaceTone=clamp((albedo-.41)*1.45+.55+(h-.5)*.1*reliefReady,.18,.93);
   float mu=clamp(dot(axis,V),0.,1.);
   float limb=pow(1.-mu,4.);
   vec3 L=normalize(mix(vec3(-.91,.57,.18),vec3(.84,.66,-.44),eclipse));
   float facing=dot(axis,L);
   float relief=max(.0,dot(N,L));
   float day=smoothstep(-.095,.14,facing);
   float direct=day*pow(relief,.66);
   vec3 nightSide=vec3(.035,.055,.085)*(.58+.42*mu);
   vec3 lit=vec3(1.02,.975,.91)*direct+vec3(.06,.086,.12)*day;
   vec3 c=surfaceTone*(lit+nightSide);
   c+=vec3(.18,.31,.42)*limb*(.14+.55*day);
   if(eclipse>.5){
      vec3 lava=vec3(1.,.235,.038);
      float rim=pow(1.-mu,2.7);
      float glint=smoothstep(-.27,.94,dot(axis,normalize(vec3(.81,.69,-.05))));
      float seams=pow(max(.0,1.-abs(h-.52)*27.),3.)*reliefReady;
      c=vec3(.105,.097,.112)*surfaceTone*(.68+.33*N.y);
      c+=lava*(surfaceTone*direct*1.8+rim*(.19+.93*glint)+seams*.085);
      c+=vec3(1.,.62,.19)*limb*(.65+glint);
      c+=vec3(.18,.072,.028)*surfaceTone*max(0.,-N.y);
   }
   gl_FragColor=vec4(c,1.);
 }`

// The halo is the light path past the planetary limb, integrated on the
// back of a larger sphere. It follows the horizon from every camera angle.
const atmosphere =
  shared +
  `
 varying vec3 world,center;
 void main(){
   vec3 ray=normalize(world-cameraPosition);
   vec3 delta=center-cameraPosition;
   vec3 offset=ray*dot(ray,delta)-delta;
   float r=length(offset)/5.25;
   float height=max(.0,r-1.);
   vec3 dir=normalize(offset);
   float beam=.25+.75*max(0.,dot(dir,normalize(vec3(.86,.45,.02))));
   float plume=field(dir.xy*9.+dir.z*4.+time*.074);
   float strands=field(dir.yz*54.+dir.x*38.+plume*1.7-time*.14);
   float intensity=(.32+.74*beam)*exp(-height*11.);
   float loop=exp(-abs(height-.125*plume*plume)*54.)*strands;
   vec3 glow=vec3(1.,.146,.018)*(intensity*(.22+3.6*strands*plume)+loop*.84);
   glow+=vec3(1.,.59,.17)*exp(-height*96.)*(.72+beam);
   glow+=vec3(1.,.29,.052)*pow(beam,19.)*exp(-height*6.)*.74;
   gl_FragColor=vec4(glow*(1.-smoothstep(.31,.55,height)),1.);
 }`
export function createEclipse(signal, uniforms, compact) {
  const sphere = new T.SphereGeometry(1, compact ? 88 : 176, compact ? 52 : 100)
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: rock,
  })
  const ember = new T.Mesh(sphere, material)
  ember.scale.setScalar(5.25)
  signal.add(ember)
  const halo = new T.Mesh(
    new T.SphereGeometry(8.3, compact ? 40 : 64, 36),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
    varying vec3 world,center;
    void main(){
      center=modelMatrix[3].xyz;
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
      fragmentShader: atmosphere,
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  halo.renderOrder = 2
  signal.add(halo)
  return (time) => {
    ember.rotation.set(-0.21, -0.76 + time * 0.029, 0.33)
  }
}
