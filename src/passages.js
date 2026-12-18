// Each crossing is evaluated from the continuous scroll coordinate. The
// opaque middle covers the scene swap even on a frame that straddles it.
export const passages = `
mat2 rotate2(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float stripe(float x,float sharpness){return exp(-abs(x)*sharpness);}
float specks(vec2 p,float cutoff){
 vec2 g=fract(p)-.5;
 return exp(-140.*dot(g,g))*smoothstep(cutoff,1.,n(floor(p)+.5));
}
vec3 crossing(vec2 v,float t,float chapter){
 float r=max(.002,length(v)),a=atan(v.y,v.x+.00001);
 vec3 result=vec3(0.);
 vec3 ice=vec3(.42,.76,1.),gold=vec3(1.,.55,.21);
 if(chapter<.5){
   // Looking up through a rippling surface. Refraction gives way to stars.
   vec2 q=v/(.25+r)+vec2(0.,t*.42);
   float f=field(q*5.+vec2(t,t*2.));
   float g=field(q*11.+f*2.-t);
   float sky=exp(-length(v-vec2(.04,.24))*3.);
   float shaft=n(vec2(87.*atan(v.x,.79-v.y)+f*1.4,t*.45));
   float light=pow(shaft,3.)*.42+stripe(g-.5,51.)*.45+f*.68;
   vec3 sea=vec3(.019,.29,.44)*sky+ice*light*sky;
   vec2 s=v*(38.-t*19.);
   result=mix(sea,ice*(specks(s,.55)+.065*f),smoothstep(.42,.93,t));
 }else if(chapter<1.5){
   // Iris fibres converge on the pupil, then become the archive's spines.
   float scale=.21+1.78*t*t;
   float x=r/scale;
   float filaments=field(vec2(a*22.,x*17.));
   float strands=a+.054*(filaments-.5)*sin(x*12.);
   float fibre=n(vec2(strands*124.,x*5.))*.81+.46*n(vec2(strands*287.,x*13.));
   float iris=smoothstep(.175,.21,x)*(1.-smoothstep(.54,.76,x));
   vec3 c=mix(ice,gold,smoothstep(.45,.78,t))*iris*(.09+fibre*fibre*.49+stripe(x-.215,55.)*.7+.13*filaments);
   c+=ice*(stripe(x-.63,180.)*.56+stripe(x-.193,260.)*.94);
   c+=ice*exp(-length(v-vec2(-.14,.18)*scale)*47.)*.92;
   c+=vec3(.33,.49,.62)*exp(-length((v-vec2(-.11,.16)*scale)*vec2(.6,3.))*26.);
   c+=gold*specks(vec2(a*28.,x*14.),.72)*smoothstep(.36,.78,t);
   result=c;
 }else if(chapter<2.5){
   // Hinged wings of the library turn into the shutter blades.
   float z=log(r)*2.7-t*9.;
   float fold=a+smoothstep(.05,.81,t)*1.85+.055*z;
   vec2 book=vec2(fold*3.81972,z);
   vec2 cell=fract(book);
   float edge=stripe(cell.x-.06,44.)+stripe(cell.y-.2,65.)*.61;
   float engrave=n(floor(book)+.5)*step(.44,cell.y)*step(cell.y,.88)*step(.6,fract(book.x*13.));
   float blade=fract(fold*.95493+.43*r);
   vec3 color=mix(gold,vec3(.37,.45,1.),smoothstep(.31,.66,t));
   result=color*(mix(.062+edge+.35*engrave,.046+blade*.33+stripe(blade-.08,91.),smoothstep(.24,.73,t))+.08/r)*smoothstep(.045,.18,r);
 }else if(chapter<3.5){
   // The last spectral scan writes a moving ECG in the optical path.
   float x=v.x*1.8+.08-t;
   float phase=fract(x);
   float qrs=.27*stripe(phase-.5,48.)-.13*stripe(phase-.545,44.)-.055*stripe(phase-.457,46.)+.045*stripe(phase-.69,16.);
   float y=v.y-qrs*smoothstep(.08,.48,t);
   vec3 laser=mix(vec3(.38,.52,1.),vec3(1.,.19,.09),smoothstep(.18,.68,t));
   float flash=stripe(x+.5,11.);
   float plasma=field(vec2(a*4.,log(r)*3.-t*9.));
   result=laser*((stripe(y,362.)+stripe(y,34.)*.34)*(1.+flash*3.)+flash*.085+.53*plasma*plasma*smoothstep(.14,.61,t));
 }else if(chapter<4.5){
   vec3 nebula=mix(vec3(.88,.072,.024),vec3(.08,.87,.79),smoothstep(.22,.76,t));
   float cloud=field(v*4.+vec2(t*1.8,t));
   float veil=stripe(v.y-.34*v.x-.38*(cloud-.5),5.);
   vec2 sky=rotate2(-t*.23)*v*28./(.6+t);
   result=nebula*(veil*(.035+.73*cloud*cloud)+specks(sky,.52)+.22*stripe(v.y+v.x*.28-.37*cloud,9.)*vec3(.22,.57,1.)+.08*stripe(r-.3,14.));
 }else if(chapter<5.5){
   // Tilt the constellation onto the road plane. Lights run along the grid.
   vec2 p=rotate2(1.16*(1.-t))*v;
   p/=max(.25,1.-p.y*t*1.42);
   vec2 plan=p*(12.-t*6.)+vec2(.3,t*4.);
   vec2 b=fract(plan);
   float block=n(floor(plan)+.5);
   vec2 street=abs(b-.5);
   float road=max(street.x,street.y);
   float lit=stripe(road-.47,108.);
   float car=stripe(fract(plan.x+block*6.-t*4.)-.47,17.)*stripe(street.y-.42,50.);
   vec3 hue=mix(vec3(.16,.9,.78),gold,smoothstep(.12,.63,t));
   result=hue*(.022+lit*(.15+.61*block)+smoothstep(.05,.76,t)*(block*.33+car*2.)+specks(plan+.5,.2)*1.7);
 }else{
 // Break through two decks of sunlit cloud and cross the limb of Earth.
 vec2 p=v*vec2(1.,1.38)+vec2(0.,t*1.81);
 float fog=field(p*3.2+field(p*2.1)*2.7);
 float wisps=field(p*9.+fog*.91);
 float edge=v.y+1.7*(t-.51)+.24*v.x*v.x;
 float deck=smoothstep(-.12,.12,-edge+.54*(fog-.4));
 vec3 air=mix(gold,ice,smoothstep(.29,.7,t));
 vec3 c=air*(.09*wisps+specks(v*37.+vec2(0.,t*9.),.84)+.36*stripe(edge,9.));
 c=mix(c,vec3(1.,.71,.49)*(.12+wisps*1.5)*fog*1.44,deck);
 result=c+air*stripe(edge+.08,44.)*(.46+fog);
 }
 return result;
}
`
