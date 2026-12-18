import * as T from 'three'

// Foreground geometry in camera space. All depth, rotation and deformation
// use scroll distance so a reverse pass follows exactly the same path.
export function flightObjects(pass, u, compact) {
  const count = compact ? 46 : 108
  function cloud(geo, kind) {
    const mesh = new T.InstancedMesh(
      geo,
      new T.ShaderMaterial({
        uniforms: { ...u, kind: { value: kind } },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: T.FrontSide,
        vertexShader: `
    uniform float travel,kind,aspect,passage,pulse;
    varying vec3 normalV;
    varying float alpha,h;
    mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    void main(){
      float id=float(gl_InstanceID)+1.;
      h=fract(id*13.613);
      float t=smoothstep(.15,.85,travel);
      float z=fract(id*.3877-t*.94);
      float angle=id*2.39996+t*.72;
      float radius=.48+1.43*fract(id*.17645);
      vec3 p=vec3(cos(angle)*radius,sin(angle)*radius,1.1+z*6.);
      vec3 q=position;
      normalV=normal;
      float size=.023+.166*h*h;
      if(kind==0.){
        p.y+=t*2.4-1.2;
        size*=.44;
      }else if(kind==1.){
        p.xy*=.87+z*.23;
        q*=vec3(.18,1.25,.8);
        q.yz=turn(t*3.6+h)*q.yz;
        q.xy=turn(angle+t*1.6)*q.xy;
        size*=1.55;
      }else if(kind==2.){
        q.z*=.22+.5*length(q.xy);
        mat2 m=turn(h*5.+t*4.);
        q.xz=m*q.xz;normalV.xz=m*normalV.xz;
        q.xy=turn(angle*2.)*q.xy;normalV.xy=turn(angle*2.)*normalV.xy;
        float convert=passage>3.5?smoothstep(.21,.83,t):0.;
        size*=mix(1.,.042,convert);
        p.xy*=1.+convert;
      }else{
        p.xy=turn(1.15*(1.-t))*vec2(floor(p.x*4.)*.32,floor(p.y*4.)*.32);
        q*=vec3(.37,.38,1.+h*5.);
      }
      p+=q*size;
      alpha=smoothstep(.0,.13,z)*(1.-smoothstep(.68,1.,z))*smoothstep(.0,.84,pulse);
      if(kind==2. && passage<3.5)alpha*=smoothstep(.38,.77,t);
      gl_Position=vec4(p.x*2.1/aspect,p.y*2.1,0.,p.z);
    }`,
        fragmentShader: `
    varying vec3 normalV;
    varying float alpha,h;
    uniform float kind,passage,travel;
    void main(){
      vec3 n=normalize(normalV);
      float rim=pow(1.-abs(n.z),1.7);
      float light=max(.0,dot(n,normalize(vec3(-.31,.73,.58))));
      vec3 col=vec3(1.,.61,.28);
      float opacity=alpha;
      if(kind==0.){
        col=vec3(.51,.88,1.);
        opacity*=.07+rim+.76*pow(light,12.);
      }else if(kind==1.){
        col=mix(col,vec3(.57,.46,1.),smoothstep(.39,.61,travel))*(.058+rim*.84);
      }else if(kind==2.){
        col=vec3(.66,.043,.019)*(.23+light)+vec3(1.,.29,.073)*rim*.83;
        if(passage>3.5)col=mix(col,vec3(.58,1.,.95),smoothstep(.38,.61,travel));
      }else{col*=.24+light*h;}
      gl_FragColor=vec4(col,opacity);
    }`,
      }),
      count,
    )
    mesh.frustumCulled = false
    mesh.renderOrder = 4
    pass.add(mesh)
    return mesh
  }
  const spheres = new T.SphereGeometry(1, compact ? 9 : 15, compact ? 6 : 10)
  const bubbles = cloud(spheres, 0),
    pages = cloud(new T.BoxGeometry(), 1),
    blood = cloud(spheres, 2),
    city = cloud(new T.BoxGeometry(), 3)
  return (section, shutter) => {
    bubbles.visible = shutter > 0 && section === 0
    pages.visible = shutter > 0 && section === 2
    blood.visible = shutter > 0 && (section === 3 || section === 4)
    city.visible = shutter > 0 && section === 5
  }
}

// A stream for each visited chapter fades out at the final crossing.
export function fragments(pass, u, compact) {
  const geo = new T.BufferGeometry()
  const count = compact ? 980 : 2212
  geo.setAttribute(
    'position',
    new T.BufferAttribute(new Float32Array(count * 3), 3),
  )
  const stage = { value: 0 },
    seen = { value: new Float32Array(7) },
    pointer = { value: new T.Vector2() }
  const sparks = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { ...u, stage, seen, pointer },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
    uniform float time,stage,aspect,pulse,seen[7];
    uniform vec2 resolution,pointer;
    varying float opacity,seed;
    void main(){
      float i=float(gl_VertexID);
      int group=int(mod(i,7.));
      float k=float(group);
      seed=fract(i*.6180339);
      float path=fract(i*.39767);
      float t=time*.33+stage*1.385;
      float angle=k*.897598+t;
      float a=angle+path*path*1.11;
      vec2 orbit=vec2(cos(a)*.228,sin(a)*.311);
      bool phone=aspect<.951;
      vec2 focus=stage<.5?vec2(.5,.48):(phone?vec2(.5,.698):vec2(.725,.517));
      vec2 p=focus+orbit*vec2(1./aspect,1.)*(phone?.61:1.)+pointer*.032;
      p+=vec2(sin(i*71.+t),cos(i*18.+t))*path*.017;
      float head=(1.-smoothstep(.0,.21,path));
      opacity=(.004+.47*head*head)*seen[group]*(1.-pulse)*smoothstep(.04,.47,stage);
      gl_Position=vec4(p*2.-1.,0.,1.);
      gl_PointSize=max(1.,resolution.y*.0032)*(.65+seed*.7+head*.56);
    }`,
      fragmentShader: `
    varying float opacity,seed;
    void main(){vec2 d=gl_PointCoord-.5;
      gl_FragColor=vec4(mix(vec3(1.,.48,.16),vec3(1.,.94,.73),seed),opacity*exp(-dot(d,d)*12.));}
  `,
    }),
  )
  sparks.frustumCulled = false
  sparks.renderOrder = 7
  pass.add(sparks)
  return (pos, x, y, look) => {
    stage.value = pos
    if (pos < 6.5) seen.value[Math.min(6, Math.round(pos))] = 1
    pointer.value.set(x, y)
    sparks.visible = pos > 0.04 && pos < 6.5 && !look
  }
}
