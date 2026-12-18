import { passages } from './passages'
import * as T from 'three'

// All passes work in the same display-referred palette, including the mirror.
export const shared = `
uniform sampler2D grain, strata, cityLights, labels, globe, vapor;
uniform float volume, activePage;
uniform float mineral, storm, polar, dusk, night;
uniform float sun, economy, prologue, signalLight, arrival;
vec3 rockSample(vec3 p, vec3 normal){
 vec3 w=pow(abs(normal),vec3(5.));
 w/=max(dot(w,vec3(1.)),.001);
 // Packed local-space normal XY and luminance, blended across cliff faces.
 vec3 m=texture2D(strata,p.zy).rgb*w.x+texture2D(strata,p.xz).rgb*w.y+texture2D(strata,p.xy).rgb*w.z;
 return mix(vec3(.5,.5,.46),m,mineral);
}
float contrast(vec3 m){
 return clamp((m.z-.36)*1.65+(m.x-m.y)*.74+.44,.0,1.7);
}
uniform float time;
uniform vec3 accent, air;
float n(vec2 p) { return textureLod(grain,p/512.,0.).r; }
float field(vec2 p) {
 mat2 m=mat2(1.62,1.23,-1.23,1.62);
 float f=0.; float a=.49;
 for(int i=0;i<7;i++){
   if(i==4 && economy>.5)break;
   f+=n(p)*a;
   p=m*p;
   a*=.52;
 }
 return f;
}
float fine(vec2 p){return texture(grain,p/512.).g;}
`
export function resources(random) {
  const arr = new Uint8Array(512 * 512 * 4)
  for (let i = 0; i < arr.length; i++) arr[i] = random() * 256
  const tex = new T.DataTexture(arr, 512, 512)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return {
    grain: { value: tex },
    strata: { value: tex },
    economy: { value: 0 },
    prologue: { value: 0 },
    signalLight: { value: 0 },
    mineral: { value: 0 },
    storm: { value: 0 },
    arrival: { value: 1 },
    polar: { value: 0 },
    dusk: { value: 0 },
    night: { value: 0 },
    sun: { value: 0 },
    time: { value: 0 },
    air: { value: new T.Vector3() },
    accent: { value: new T.Vector3() },
    travel: { value: 0 },
  }
}

export function surface(uniforms, body, extra = {}) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: `
 varying vec3 pos,N,local;
 varying vec2 st;
 void main(){
 vec4 v=vec4(position,1.);
 vec3 norm=normal;
 #ifdef USE_INSTANCING
 v=instanceMatrix*v;
 norm=mat3(instanceMatrix)*normal;
 #endif
 pos=(modelMatrix*v).xyz;local=position;st=uv;
 N=normalize(mat3(modelMatrix)*norm);
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }`,
    fragmentShader:
      shared +
      `
 varying vec3 pos,N,local;
 varying vec2 st;
 void main(){
 vec3 eye=pos-cameraPosition;
 float distanceToEye=length(eye);
 vec3 ray=eye/distanceToEye;
 ` +
      body +
      `
 }`,
    ...extra,
  })
}

export function weather(uniforms) {
  return surface(
    uniforms,
    `
 // Backlit cloud shelves, projected on an overhead plane.
 vec3 skyRay=ray;
 // Bend only the distant cloud deck. The stone and foreground stay rigid.
 if(prologue>.5 && ray.z<-.1){
   vec2 off=ray.xy+vec2(0.,.272*ray.z);
   float b=dot(off,off);
   float bend=.0062*(1.+.11*sin(time*.64)+.12*signalLight);
   skyRay.xy-=off*(bend/(b+.009))*exp(-b*5.);
 }
 vec2 p=skyRay.xz/(max(.0,skyRay.y)+.105);
 vec2 q=p*1.23+vec2(74.-time*.029,17.);
 float turbulence=field(q*.69+7.1);
 float density=field(q+2.94*turbulence+time*.012);
 float shelf=field(q*2.7+vec2(density*3.,time*.021));
 float v=smoothstep(.22,.79,.48*density+.26*turbulence+.26*shelf);
 float key=exp(-1.42*abs(ray.x+.12));
 float a=max(.0,ray.y);
 float transmission=exp(-a*(1.45+v*4.7));
 float cloud=mix(.46,1.1,key)*transmission*(1.31-.75*v);
 float rim=exp(-abs(a-.056)*9.)*key;
 vec3 c=air*(.035+.98*cloud)+vec3(1.,.97,.89)*rim*.22;
 c+=.12*vec3(1.,.94,.79)*smoothstep(.75,1.,key)*(1.-v);
 // A second, wind-sheared cloud deck catches the low sun.
 float billow=field(q*4.+vec2(density*4.,time*.06));
 float edge=pow(max(.0,1.-abs(shelf+billow*.26-.61)*3.),3.);
 c*=.72+.48*billow+.11*edge;
 vec2 projected=ray.xy/max(.2,-ray.z);
 float beam=n(vec2((projected.x+projected.y*.53)*21.,time*.04));
 c+=air*beam*beam*.038*exp(-a*4.);
 vec2 solar=projected-vec2(.27,.155);
 float disc=length(solar);
 c+=dusk*vec3(1.,.61,.2)*(.51*exp(-disc*8.)+.72*(1.-smoothstep(.061,.064,disc)))*(.81-.61*v);
 if(sun>.5){
   c*=vec3(.035,.103,.19);
   c+=vec3(.14,.34,.59)*exp(-abs(ray.y)*18.)*(.29+.62*density);
   c+=vec3(.12,.48,.96)*exp(-length(projected-vec2(-.43,.08))*6.)*(.24+beam*.4);
 }
 if(prologue>.5 && ray.z<-.1){
    // Light from the eclipse scatters through the higher cloud deck.
    vec2 offset=projected-vec2(0.,.22);
    float spill=exp(-abs(length(offset)-.218)*12.);
    c+=vec3(1.,.55,.23)*spill*(.36+.22*signalLight)*(.46+.84*shelf);
 }
 c+=storm*vec3(.64,.81,1.)*exp(-length(projected-vec2(-.42,.265))*4.)*(.28+shelf);
 float dark=max(night,polar);
 c*=1.-dark*.74;
 if(dark>.001){
   vec2 grid=projected*116.;
   float star=n(floor(grid)+.5);
   float mag=exp(-84.*dot(fract(grid)-.5,fract(grid)-.5));
   c+=dark*mag*smoothstep(.92,1.,star)*smoothstep(.035,.27,a);
   float az=projected.x*.75+projected.y*.27;
   float band=.32+.064*sin(az*9.+time*.25)+.056*sin(az*15.-time*.18);
   float h=projected.y-band;
   float raylet=n(vec2(az*183.,4.+time*.13));
   float aurora=exp(-abs(h)*11.)*smoothstep(-.07,.01,h)*(.44+.4*raylet+.14*sin(az*53.+time));
   c+=polar*aurora*mix(vec3(.04,.86,.58),vec3(.38,.29,.86),smoothstep(0.,.19,h));
 }
 c=mix(c,air*(.73-polar*.59-sun*.58),smoothstep(-.01,.048,-ray.y));
 gl_FragColor=vec4(c,1.);
 `,
    { side: T.BackSide, depthWrite: false },
  )
}

export function mountain(uniforms) {
  return surface(
    uniforms,
    `
 vec3 norm=normalize(N);
 vec2 uv=(pos.xy+pos.zz*vec2(.5,.16))*vec2(2.9,.73);
 vec3 shape=rockSample(pos*.065,norm);
 vec3 cracks=rockSample(pos*.273,norm);
 float d=contrast(shape)*.71+contrast(cracks)*.38;
 norm=normalize(norm+vec3(shape.r-.5,shape.g-.5,cracks.g-.5)*1.67);
 float ridge=field(uv*.51);

 float shade=clamp(dot(norm,normalize(vec3(-sign(pos.x),.6,-.5))),0.,1.);
 float frost=smoothstep(.44,.61,norm.y+.27*(d-.5))*smoothstep(5.,14.,pos.y+6.*ridge+4.*d);
 vec3 c=air*(.014+.19*shade*(d+.06)+.43*frost*(d+.23)+.04*d);
 float haze=1.-exp(-.0052*max(0.,distanceToEye-9.));
 float vapor=field(vec2(pos.x*.12+pos.z*.04-time*.023,pos.y*.41));
 haze+=.28*exp(-max(0.,pos.y)*.37)*smoothstep(.16,.79,vapor);
 haze+=.12*smoothstep(45.,117.,distanceToEye)*(vapor-.37);
 c+=air*(.038+.12*storm)*d*ridge;
 c+=vec3(1.,.54,.28)*sun*frost*.25;
 c=mix(c,air*(.43+.45*exp(-abs(ray.x)*1.9)),min(1.,haze));
 c*=1.-max(night,polar)*.59;
 gl_FragColor=vec4(c,1.);
 `,
  )
}

export function basalt(uniforms) {
  return surface(
    uniforms,
    `
 vec2 p=(local.xy+local.z*vec2(.195,.39))*vec2(8.,4.6);
 vec3 cliff=rockSample(local*.81,normalize(N));
 float rock=contrast(cliff);
 float dust=fine(p*49.);
 vec3 norm=normalize(N);
 float edge=pow(1.-abs(dot(ray,norm)),4.);
 float key=max(0.,dot(norm,normalize(vec3(-1.,.37,.04))));
 float detail=max(.0,rock-.09)*(.16+dust*.21);
 vec3 c=air*(.017+detail*(.32+key*1.72)+edge*.062);
 float mist=1.-exp(-.006*max(0.,distanceToEye-19.));
 c+=air*mist*.45;
 c+=air*(.065+storm*.12)*rock*max(.0,norm.y);
 c+=accent*pow(max(0.,-norm.x*sign(pos.x)),3.)*.3*exp(-abs(pos.x)*.45);
 c*=.64+.36*smoothstep(.0,.45,pos.y);
 c+=air*edge*.17*(1.-smoothstep(.0,.54,abs(pos.y)));
 gl_FragColor=vec4(c,1.);
 `,
  )
}
export function alloy(uniforms) {
  return surface(
    uniforms,
    `
 vec3 r=reflect(ray,normalize(N));
 float f=pow(1.-abs(dot(normalize(N),ray)),3.);
 float strip=smoothstep(.23,.3,r.y)-smoothstep(.74,.78,r.y);
 float t=fine(local.xy*210.);
 vec3 c=air*(.025+.44*strip+.16*f+.075*(1.+r.x));
 c+=accent*(.73*pow(max(0.,-r.y),8.)+.35*pow(max(.0,r.x),16.));
 gl_FragColor=vec4(c*(.83+.24*t),1.);
 `,
  )
}
export function emitter(uniforms) {
  return surface(uniforms, `gl_FragColor=vec4(accent*1.7+vec3(.15),1.);`)
}

export const passVertex = `
 varying vec2 st;
 void main(){st=uv; gl_Position=vec4(position.xy,0.,1.);}
`
export const water =
  shared +
  `
uniform vec2 resolution;
uniform sampler2D mirror;
uniform float aspect,horizon,level;
uniform vec2 origin;
uniform vec3 impact;
varying vec2 plane;
uniform float travel,center,lens;
void main(){
 vec2 st=gl_FragCoord.xy/resolution;
 float h=min(.66,level/max(.01,distance(plane,cameraPosition.xz)));
 vec2 point=vec2(plane.x,-plane.y);
 vec2 p=point*vec2(1.36,6.);
 float current=field(point*.58-time*.12);
 p+=vec2(current*3.,current*4.-time*.53);
 float f=n(p+vec2(time*.2,0.))-.5;
 float d=n(p*2.4+time*.35)-.5;
 float chop=f+.48*d+.26*(n(p*6.1-time*.76)-.5);
 float ripples=chop*(.23+current*1.03);
 // Concentric waves spread in world coordinates across the reflected view.
 float dt=time-impact.z;
 float radius=distance(impact.xy,point);
 float crest=radius-dt*4.;
 float wave=cos(crest*10.)*exp(-abs(crest)*1.75-dt*1.2);
 float shore=length((point+vec2(0.,9.62))*vec2(.67,1.));
 float swell=sin(shore*13.-time*4.+f*.43)*exp(-abs(shore-1.)*1.18);
 float surge=length(point)-travel*54.;
 float wake=sin(surge*3.4)*exp(-abs(surge)*.67)*sin(3.14159*travel);
 ripples+=wave*.84+swell*.16+wake*.77;
 vec2 uv=vec2(st.x,1.-st.y);
 uv+=vec2((n(p*1.6)-.5)*.037/aspect,-.19*ripples)*pow(h,.64);
 uv=clamp(uv,.001,.999);
 vec3 color=texture2D(mirror,uv).rgb;
 float foam=pow(max(0.,ripples),5.);
 // Grazing reflections strengthen as the viewing angle approaches the horizon.
 vec3 view=normalize(cameraPosition-vec3(plane.x,0.,plane.y));
 vec3 normal=normalize(vec3(-.055*d,1.,.108*ripples));
 float fresnel=.02+.98*pow(1.-clamp(dot(normal,view),0.,1.),5.);
 color*=.36+.52*fresnel;
 vec3 glint=reflect(-view,normal);
 float sunPath=max(.0,dot(glint,normalize(vec3(0.,.12,-1.))));
 color+=accent*(.028+.044*signalLight)*pow(sunPath,190.)*(.37+current);
 if(prologue>.5){
   float glitter=exp(-abs(glint.x+.042*d)*12.)*smoothstep(-.02,.18,glint.y);
   float reflected=pow(max(.0,1.-abs(glint.y-.13)*6.),4.);
   color+=vec3(1.,.52,.2)*glitter*(.19+.56*reflected)*(.5+.5*current+signalLight);
 }
 color+=air*(.015+foam*.16+.027*current);
 color+=air*.027*smoothstep(.04,.39,h)*(d+f+.4);
 color+=air*(.27*max(.0,wave)+.081*max(.0,swell)+.14*abs(wake));
 float track=exp(-abs(point.x)*1.37)*smoothstep(.0,.12,h);
 color+=accent*track*(.023+.19*abs(ripples))*(1.-smoothstep(9.,19.,abs(point.y)));
 color+=air*pow(max(.0,1.-abs(ripples+.34)*3.),6.)*.064;
 gl_FragColor=vec4(color,1.);
}`
export const grade =
  shared +
  passages +
  `
uniform sampler2D film, focusDepth;
uniform vec2 focalPlane;
uniform float pulse,travel,passage;
uniform float aspect;
varying vec2 st;
void main(){
 vec2 delta=st-.5;
 vec2 v=delta*vec2(aspect,1.);
 float t=smoothstep(.212,.788,travel);
 // The middle of the crossing is fully opaque, so skip all lens work here.
 if(pulse>=.94){gl_FragColor=vec4(crossing(v,t,passage),1.);return;}
 vec3 c=texture2D(film,st).rgb;
 if(economy<.5 && focalPlane.y>.01){
   // Inverse distance from the perspective depth buffer, near=.12, far=280.
   float z=texture2D(focusDepth,st).x;
   float coc=abs(mix(1./.12,1./280.,z)*focalPlane.x-1.);
   float blur=smoothstep(.22,1.24,coc)*focalPlane.y;
   c=mix(c,textureLod(film,st,1.95).rgb,blur);
 }
 if(pulse>.015 && economy<.5){
  vec2 radial=delta*delta*delta*pulse*.47;
  vec3 blur=vec3(0.);
  for(int i=0;i<7;i++)blur+=texture2D(film,st-radial*(float(i)/6.)).rgb;
  c=mix(c,blur/7.,pulse*.91);
 }
 vec3 halo=economy>.5 ? c*.54 : textureLod(film,st,3.).rgb*.32+textureLod(film,st,5.).rgb*.35+textureLod(film,st,7.).rgb*.33;
 float lum=dot(c,vec3(.299,.587,.114));
 c+=halo*halo*.46;
 c+=max(vec3(0.),halo-vec3(.32))*.17;
 c=mix(vec3(lum),c,1.18);
 c+=.028*(n(gl_FragCoord.xy+floor(time*23.))-.5);
 c*=1.-1.04*dot(delta,delta);
 if(prologue>.001){
   float beam=exp(-abs(delta.y-.019)*205.)*exp(-abs(delta.x)*6.);
   c+=vec3(1.,.38,.145)*beam*signalLight*.62;
   c*=.95+.12*signalLight;
 }
 if(pulse>.001){
   // A soft front travels from the focus outwards, mirrored on the return.
   float mask=pulse+.32*pulse*(.94-pulse)*(.42-length(v));
   c=mix(c,crossing(v,t,passage),smoothstep(.04,.94,mask));
 }
 gl_FragColor=vec4(c,1.);
}`
