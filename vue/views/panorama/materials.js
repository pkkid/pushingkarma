import * as T from 'three'
import {castShader} from './cast.js'
import {ripples} from './fish.js'
import {cupWaves, wheelRipples, wheelOrigin} from './riverside.js'
import {reflectionScale} from './ridges.js'
import {daylightGLSL, skyGLSL} from './daylight.js'
import {shorelines, breeze, buildings, spill} from './river.js'

const {min, max} = Math
const clamp = (x, a, b) => max(a, min(b, x))

export function materials(world, mirror, textures, common) {
  const noise = `
  ${daylightGLSL}
  uniform float time,shine,wake,progress;
  uniform vec2 boatPos,dimensions,viewOrigin;
  float hash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise(vec2 p){
    vec2 a=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
  }
  float fbm(vec2 p){
    return noise(p)*.53+noise(p*2.23)*.28+noise(p*4.19)*.13+noise(p*8.34)*.06;
  }
`
  function shader(vertexShader, fragmentShader, uniforms = {}, opts = {}) {
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader,
      fragmentShader,
      uniforms: {...common, ...uniforms},
      ...opts,
    })
    mat.forceSinglePass = true
    return mat
  }
  function attach(parent, geo, mat, order) {
    const m = new T.Mesh(geo, mat)
    m.renderOrder = order
    m.frustumCulled = false
    parent.add(m)
    return m
  }
  const flat = `
  varying vec2 st;
  void main() {
    st=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
  function lake() {
    return attach(
      world,
      new T.PlaneGeometry(2, 2),
      shader(
        `
    varying vec2 st;
    void main(){
      st=uv;
      gl_Position=vec4(position.xy,0.,1.);
    }`,
        noise +
          `
    varying vec2 st;
    uniform sampler2D reflection;
    uniform vec4 hull;
    uniform vec2 lamp;
    ${ripples + wheelRipples}
    ${skyGLSL}
    // A small disturbance occasionally breaks the mirror. Its origin
    // travels with the lake, even while the viewer is steering.
    float rings(vec2 p, float t) {
      float cycle=floor(t/8.);
      float age=mod(t,8.);
      if(age>3.) return 0.;
      vec2 center=vec2(hash(vec2(cycle,29.))*1310.-655.,-150.-hash(vec2(47.,cycle))*247.);
      vec2 delta=p-center;
      delta.x=mod(delta.x+progress*1.12+900.,1800.)-900.;
      float radius=length(delta*vec2(1.,4.6));
      float wave=radius-36.*age;
      return sin(wave*.69)*exp(-.0017*wave*wave)*smoothstep(0.,.36,age)*(1.-smoothstep(.4,3.,age));
    }
    void main(){
      vec2 p=st*dimensions+viewOrigin;
      float grain=(hash(gl_FragCoord.xy)-.5)*.009;
      if(p.y>=0.){
        gl_FragColor=vec4(backdrop(p,false)+grain,1.);
        return;
      }
      // Horizontal capillary wavelets are compressed with distance. The
      // reflected shore is rendered again each frame from the same transforms.
      float depth=-p.y;
      float nearWater=clamp(depth/425.,0.,1.4);
      float t=time;
      vec2 q=vec2(p.x+progress*1.12,log(1.+.008*depth)*330.);
      float a=noise(q*vec2(.016,.124)+vec2(t*.27,t*.39));
      float b=noise(q*vec2(.041,.32)+vec2(-t*.31,t*.62));
      float c=noise(q*vec2(.006,.052)-t*.14);
      float micro=noise(q*vec2(.119,.86)+vec2(.37*t,.84*t));
      float slope=.51*(a-.5)+.24*(b-.5)+.39*(c-.5)+.13*(micro-.5);
      vec2 local=(p-boatPos)/hull.x;
      float stern=-local.x*hull.y;
      float path=abs(local.y)-max(0.,stern-.19)*.103;
      float foam=smoothstep(.23,.51,stern)*exp(-max(0.,stern-.5)*2.15)*wake;
      float v=exp(-abs(path)*22.)*foam;
      float ripples=sin(path*400.-t*2.5+3.*slope);
      float r=length(local*vec2(1.,6.9));
      float contact=exp(-abs(r-.41)*9.);
      slope+=.31*ripples*v+.13*contact*sin(69.*r-time*2.);
      float ring=rings(p,time+1.36);

        vec4 surface;
        ring+=feeding(p,slope+.15*(micro-.5),surface);
        vec2 sternWater=p-vec2(hull.w,boatPos.y);
        float eddy=length(sternWater*vec2(.63,3.5));
        ring+=sin(eddy*.61-t*7.+b)*exp(-eddy*.06)*hull.z*wake;
        float wheelLight;
        slope+=.48*wheelRipple(p,slope,micro,wheelLight);

      slope+=ring*.19;
      float damp=smoothstep(0.,25.,depth);
      vec2 offset=vec2((a-.5)*5.+slope*3.3,slope*(6.+28.*nearWater))*damp;
      offset.y+=sin(q.x*.037+t*.73+c*6.)*.65;

        // Keep crests at the wheel from sampling sky past the reflected bank.
        float bankEdge=1.-smoothstep(155.,210.,abs(p.x-wheelOrigin.x));
        offset.y=mix(offset.y,min(offset.y,wheelOrigin.y-p.y-1.5),bankEdge);

      vec3 distant=backdrop(vec2(p.x+offset.x,(depth-offset.y)*${reflectionScale}),true);
      vec2 coord=st+offset/dimensions;
      vec4 reflected=texture2D(reflection,coord);
      vec4 soft=texture2D(reflection,coord+vec2(0.,.0021*nearWater));
      reflected=mix(reflected,soft,.32);
      vec3 color=distant*(1.-reflected.a)+reflected.rgb;
      vec3 deep=mix(vec3(.102,.264,.285),vec3(.024,.148,.172),min(1.,nearWater));

        float sunlit=light.y+.76*light.x+.67*light.z+.25*light.w;
        deep=mix(vec3(.092,.245,.32),vec3(.014,.126,.15),nearWater)*sunlit;
        color=mix(color*vec3(.64,.875,.90),deep,.13+.29*nearWater);
        color+=vec3(.72,.86,.88)*sunlit*wheelLight;

      color+=vec3(.6,.75,.78)*(.054*slope+.062*smoothstep(.65,.92,.5*a+.35*b+.15*micro));
      color+=vec3(.83,.85,.77)*max(0.,ring)*.095;
      float glint=exp(-abs(p.x-shine+offset.x*4.)/(28.+depth*.14));
      float glitter=smoothstep(.27,.47,slope+.22*(micro-.5));

        color=color*(1.-min(1.,surface.a))+surface.rgb*sunlit;
        float eddies=exp(-eddy*.076)*hull.z*smoothstep(.1,.8,b+micro*.24);
        color+=vec3(.41,.52,.52)*sunlit*eddies*(.31+.45*wake);
        vec2 visible=exposure();
        vec3 sparkle=vec3(.71,.84,.94)*(.14*light.y+.57*visible.y)+vec3(.97,.7,.43)*.86*visible.x;
        // Wave facets break the reflection into short horizontal strokes.
        float streak=exp(-abs(p.x-shine+offset.x*7.)/(11.+depth*.046));
        float facet=smoothstep(.13,.38,slope+.24*(micro-.5));
        color+=sparkle*(glint*(.1+glitter*.81)+streak*facet*.76)*(1.-reflected.a);

      vec2 d=p-lamp;
      float gleam=exp(-abs(d.x+offset.x*2.)/(.024*hull.x)-abs(p.y-2.*boatPos.y+lamp.y)/(.18*hull.x));
      color+=vec3(1.,.48,.13)*gleam*lamplight()*(.15+.45*smoothstep(.12,.34,slope));
      float shadow=exp(-abs(local.y)*65.)*(1.-smoothstep(.31,.52,abs(local.x)));
      color*=1.-shadow*.61;
      float line=exp(-abs(local.y+.004-.002*sin(t*1.8+local.x*31.))*315.)*(1.-smoothstep(.35,.47,abs(local.x)));
      color+=vec3(.45,.59,.58)*sunlit*line*(.29+.77*b);
      color+=vec3(.74,.87,.87)*(.17*v*smoothstep(-.32,.84,ripples)+contact*.066*smoothstep(.1,.5,a));
      gl_FragColor=vec4(color+grain,1.);
    }`,
        {
          reflection: {value: mirror.texture},
          wheelOrigin,
          cupWaves,
          hull: {value: new T.Vector4()},
          lamp: {value: new T.Vector2()},
        },
        {transparent: false}
      ),
      0
    )
  }

  // Each object is anchored to its own waterline. Only the branches are
  // wind-responsive. Buildings, posts, masonry and boats retain their shape.
  const layers = []
  const base = {lotus: 634, bamboo: 887, reeds: 677, ...shorelines}
  const masks = {
    ...breeze,
    bamboo: 'pow(1.-uv.y,1.36)',
    reeds: 'smoothstep(.03,.72,uv.y)',
    lotus: 'smoothstep(.08,.9,uv.y)',
    willow: 'pow(1.-uv.y,1.46)',
  }
  // The rock shelf is slightly curved. Trace the waterline so reflections
  // meet each landing, even at the edges of a bank or under an arch.
  const contacts = {}
  function waterline(name, image) {
    if (contacts[name]) {
      return contacts[name]
    }
    const surface = document.createElement('canvas')
    surface.width = image.width
    surface.height = image.height
    const ctx = surface.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const {data} = ctx.getImageData(0, 0, image.width, image.height)
    const heights = []
    for (let x = 0; x < image.width; x++) {
      let y = image.height - 1
      while (y > 0 && data[4 * (y * image.width + x) + 3] < 96) {
        y--
      }
      heights.push(y ? clamp(base[name] - (y * textures[name].userData.size[1]) / image.height, -19, 47) : 0)
    }
    contacts[name] = heights
    return heights
  }
  function art(parent, name, order, fog = 0, section = '') {
    const cast = ['noodles', 'market', 'bar', 'sampan'].includes(name)
    const image = textures[name].image
    const [w, h] = textures[name].userData.size
    const bend = buildings.includes(name) || name === 'bank'
    const floating = name.startsWith('lotus')
    const rushes = name.startsWith('reeds')
    const matOfLeaves = name.startsWith('hyacinth')
    const wind = floating ? masks.lotus : rushes ? masks.reeds : masks[name]
    const bank = rushes || ['grove', 'verge', 'thicket'].includes(name)
    const riverside = bend || name === 'fields'
    const plane = new T.PlaneGeometry(
      w,
      h,
      bank || riverside || matOfLeaves ? 186 : name === 'sampan' ? 196 : wind ? 64 : 1,
      wind || matOfLeaves ? 32 : 1
    )
    if (bank) {
      const line = waterline(name, image)
      const bounds = []
      for (let i = 0; i < plane.attributes.uv.count; i++) {
        const x = Math.floor(plane.attributes.uv.getX(i) * (image.width - 1))
        bounds.push(Math.max(...line.slice(max(0, x - 4), x + 5)) + 2)
      }
      plane.setAttribute('foot', new T.Float32BufferAttribute(bounds, 1))
    }
    plane.translate(w / 2, base[name] - h / 2, 0)
    const mat = shader(
      noise +
        `
    centroid varying vec2 st;
    varying vec2 scenePos;
    uniform float reflectedPass;
    uniform vec2 look;
    ${matOfLeaves ? 'uniform float swell; varying float roll;' : ''}
    attribute float foot;
    #ifdef CANOPY
      attribute float fold;
      varying float foldLight;
    #endif
    void main(){
      st=uv;
      vec3 pos=position;
      float free=${wind || '0.'};
      ${
        matOfLeaves
          ? `
        // The loose outer rosettes move more than the sheltered back edge.
        float loose=mix(1.,.23,uv.y);
        float wave=pos.x*.009+pos.y*.012+swell;
        roll=sin(wave-time*.93)+.42*sin(pos.x*.024+time*1.35+swell);
        pos.x+=loose*(8.*sin(wave*.32-time*.48)+3.*roll);
        pos.y+=loose*(3.*roll+sin(wave*2.4-time*1.7));
        pos.y+=29.*sin(swell+uv.x*9.)+13.*sin(swell*.5-uv.x*29.);
      `
          : ''
      }
      ${
        name === 'sampan'
          ? `
        // The skull turns around the base of the neck. The collar stays
        // sewn to the same mesh, with full weight down to the jawline.
        vec2 pivot=vec2(463.,342.);
        vec2 local=pos.xy-pivot;
        float weight=smoothstep(-31.,24.,local.y)*(1.-smoothstep(102.,140.,abs(local.x)));
        float pitch=look.x*weight;
        float yaw=look.y*weight;
        float across=local.x*cos(yaw);
        pos.xy=pivot+vec2(across*cos(pitch)+local.y*sin(pitch),local.y*cos(pitch)-across*sin(pitch));
        pos.z-=local.x*sin(yaw);
        #ifdef CANOPY
          foldLight=fold;
        #endif
      `
          : ''
      }
      ${
        name === 'noodles' || name === 'closed' || name === 'boats' || name === 'market' || name === 'bar'
          ? `
        // The loose canvas edges follow the wind, with the corners pinned.
        float across=${
          name === 'boats'
            ? 'clamp((uv.x-.345)/.095,0.,1.)'
            : name === 'noodles' || name === 'closed'
              ? 'clamp((uv.x-.462)/.195,0.,1.)'
              : 'clamp((uv.x-.419)/.25,0.,1.)'
        };
        float flap=sin(across*3.14159)*exp(-abs(uv.y-${name === 'boats' ? '.55' : name === 'market' || name === 'bar' ? '.56' : '.545'})*35.);
        pos.y+=flap*(sin(2.1*time+across*8.)*3.9+sin(time*.78)*5.);
      `
          : ''
      }
      ${
        ['yard', 'boats', 'bank', 'farm', 'grove', 'verge', 'thicket'].includes(name)
          ? `
        // Lower branches are locked to their trunks. Leaf movement
        // builds only near the crowns, with no motion at the roots.
        free*=smoothstep(${name === 'bank' || name === 'yard' ? '.75,.97' : '.55,.89'},uv.y);
      `
          : ''
      }
      if(free>0.){
        float g=sin(time*.91+pos.x*.004+pos.y*.005)+.49*sin(time*1.53-pos.x*.013);
        float w=sin(time*2.18+pos.x*.048+pos.y*.021);
        float amount=${name === 'willow' || floating ? '19.' : '5.'};
        pos.x+=free*amount*(g+.21*w);
        pos.z+=free*amount*sin(time+pos.x*.021)*2.;
        pos.y-=free*amount*(.22*g+.11*w);
      }
      ${
        bend
          ? `
        // Let the shallow ends of a bend recede into the meadow. Keep
        // steps and buildings level through the occupied central area.
        float end=1.-smoothstep(0.,.095,min(uv.x,1.-uv.x));
        pos.y+=end*(1.-2.*reflectedPass)*12.*(1.-smoothstep(.1,.34,uv.y));
      `
          : ''
      }
      pos.y-=2.*foot*reflectedPass*(1.-smoothstep(15.,226.,pos.y));
      vec4 point=modelMatrix*vec4(pos,1.);
      scenePos=point.xy;
      gl_Position=projectionMatrix*viewMatrix*point;
    }`,
      noise +
        `
      #ifdef CANOPY
        varying float foldLight;
      #endif
      uniform bool panel;
      uniform sampler2D pigment;
      ${cast ? castShader : ''}
      float pool(vec2 st,vec2 lamp){
        float r=length(st*vec2(2172.,724.)-vec2(lamp.x,724.-lamp.y));
        vec2 below=(st*vec2(2172.,724.)-vec2(lamp.x,724.-lamp.y-97.))*vec2(.78,1.);
        float shelter=1.-smoothstep(92.,165.,below.y);
        return 1.23*exp(-r*.028)+1.46*exp(-r*.14)+.55*exp(-length(below)*.0068)*shelter;
      }
      uniform float air,opacity,shade,reflectedPass;
      ${matOfLeaves ? 'varying float roll;' : ''}
      varying vec2 scenePos;
      centroid varying vec2 st;
      void main(){
        vec4 paint=texture2D(pigment,st,air*2.45);
        ${
          matOfLeaves
            ? `
          // Keep a thin contact shadow attached to the floating leaves.
          // A mirrored silhouette would detach as the water refracts it.
          float edge=texture2D(pigment,st+vec2(0.,.006),.7).a;
          paint+=vec4(.08,.145,.13,1.)*(.32*edge*(1.-paint.a));
        `
            : ''
        }
        if(paint.a<.006) discard;

        vec3 c=paint.rgb/max(paint.a,.038);
        ${
          matOfLeaves
            ? `
          float tip=min(st.x,1.-st.x);
          if(tip<.2){
            float cut=.145*fbm(st*vec2(18.,6.))+.035*noise(st*vec2(104.,28.));
            paint.a*=smoothstep(cut-.013,cut+.008,tip);
          }
          c=mix(c,vec3(.81,.98,1.05)*riverLuma(c),.2);
          c*=.94+.026*roll;
          paint.a*=.95;
        `
            : ''
        }
        ${
          name === 'verge'
            ? `
          // The pale rims of the small leaves beside the fence repeat at
          // nearly pixel spacing. Group them into clumps in painting space
          // so their highlights stay quiet as the camera drifts.
          vec4 patchColor=textureLod(pigment,st,3.);
          vec3 local=patchColor.rgb/max(patchColor.a,.038);
          float grass=smoothstep(-.006,.03,local.g-local.r)*(1.-smoothstep(.28,.42,st.y));
          float clump=fbm(st*vec2(64.,19.));
          vec3 leaves=mix(c,local,.24)-.29*max(c-local,vec3(0.));
          c=mix(c,leaves*(.72+.54*clump),grass);
        `
            : ''
        }
        #ifdef CANOPY
          c*=1.+foldLight;
        #endif
        ${cast ? 'if(joint) c=min(c,vec3(.81));' : ''}
        ${
          riverside
            ? `
          float margin=st.y-${(1 - base[name] / 724).toFixed(5)};
          if(margin<-.012*reflectedPass+.0012*sin(time*1.5+st.x*84.)) discard;
          c*=.63+.37*smoothstep(.0,.031,margin);
          float edge=min(st.x,1.-st.x);
          // Keep the outer leaf tips opaque. Only the cut ends of the
          // shoreline need blending, with a much narrower join above.
          float joinWidth=${bend ? 'mix(.038,.009,smoothstep(.15,.49,st.y))' : '.064'};
          paint.a*=smoothstep(.0,joinWidth,edge);
          float crown=fbm(st*vec2(46.,19.))*.14+fbm(st*vec2(118.,57.))*.067;
          float top=st.y+crown;
          ${name === 'indigo' ? 'if(st.x<.33) paint.a*=1.-smoothstep(.995,1.032,st.y+.51*crown);' : ''}
          ${name === 'yard' ? 'if(st.x>.636) paint.a*=1.-smoothstep(.975,1.005,top);' : ''}
          ${name === 'market' || name === 'bar' ? 'if(st.x<.182) paint.a*=1.-smoothstep(.973,1.017,top);' : ''}
          ${
            name === 'boats'
              ? `
            // Round off just the tree cropped by the top of the painting.
            float canopy=.046+.104*smoothstep(.015,.205,abs(st.x-.214));
            float leafEdge=.34*(crown-.1)+.023*(noise(st*vec2(249.,73.))-.5);
            float cut=smoothstep(.985,1.012,st.y+canopy+leafEdge);
            paint.a*=1.-cut*(1.-smoothstep(.445,.493,st.x));
          `
              : ''
          }
          ${name === 'bank' ? 'paint.a*=1.-smoothstep(.933,.96,top);' : ''}
        `
            : ''
        }
        ${name === 'lotus' ? 'paint.a*=smoothstep(.0,.16,st.x);' : ''}
        ${name === 'willow' ? 'paint.a*=smoothstep(.0,.09,st.x);' : ''}
        ${
          name === 'sampan'
            ? `
          float edge=scenePos.y-boatPos.y+1.1*sin(time*1.8+scenePos.x*.072)+.4*sin(time*1.17+scenePos.x*.29);

            if(joint && st.x<.087) {
              edge=(1.-2.*reflectedPass)*(scenePos.y-boatPos.y);
              paint.a*=smoothstep(-1.8,1.1,edge);
            } else
          { paint.a*=mix(smoothstep(-1.8,.3,edge),1.,reflectedPass); }
          c*=mix(.68,1.,smoothstep(0.,6.,abs(edge)));
        `
            : ''
        }
        ${section}
        ${
          name === 'yard'
            ? `
          vec2 px=vec2(st.x,1.-st.y)*vec2(2172.,724.);
          if(!panel && ((px.x>794. && px.x<915. && px.y>149. && px.y<234.) ||
             (px.x>1096. && px.x<1215. && px.y>147. && px.y<232.))){
            c=vec3(.095,.103,.105)+vec3(.19,.145,.096)*smoothstep(148.,234.,px.y);
            c+=vec3(.14,.12,.09)*smoothstep(.83,.89,sin(px.x*.088));
          }`
            : ''
        }

        ${name === 'sampan' ? 'c*=vec3(1.17,1.09,1.028);' : ''}
        c=tint(c*shade,air*(1.05-.14*st.y),${spill(name)});
        ${cast ? 'if(joint) paint.a*=working;' : ''}
        ${name === 'sampan' ? 'c+=vec3(.18,.095,.038)*light.w*smoothstep(.46,.94,st.x)*smoothstep(.22,.59,st.y);' : ''}

        gl_FragColor=vec4(c,paint.a*opacity);
      }`,
      {
        look: {value: new T.Vector2()},
        panel: {value: false},
        working: {value: 1},
        joint: {value: false},
        pigment: {value: textures[name]},
        air: {value: fog},
        opacity: {value: 1},
        shade: {value: 1},
      }
    )
    mat.defaultAttributeValues.foot = [0]
    return attach(parent, plane, mat, order)
  }
  function layer(name, x, baseline, width, parallax, fog, order, period, reverse = false) {
    const anchor = new T.Group(),
      group = new T.Group()
    world.add(anchor)
    anchor.add(group)
    const ratio = width / textures[name].userData.size[0]
    group.scale.set(reverse ? -ratio : ratio, ratio, ratio)
    group.position.x = ((reverse ? 1 : -1) * width) / 2
    const obj = art(group, name, order, fog)
    const l = {anchor, group, obj, name, x, baseline, width, parallax, period}
    layers.push(l)
    return l
  }
  function glow(group, x, y, size, order, intensity) {
    const mat = shader(
      flat,
      noise +
        `
    varying vec2 st;
    uniform float power;
    void main(){
      float r=length(st-.5)*2.;
      float a=exp(-5.*r)*lamplight()*power*(1.-smoothstep(.64,1.,r));
      gl_FragColor=vec4(1.,.472,.104,a);
    }`,
      {power: {value: intensity}},
      {blending: T.AdditiveBlending}
    )
    const m = attach(group, new T.PlaneGeometry(size, size), mat, order)
    m.position.set(x, y, 15)
    return m
  }
  function smoke(group, x, y, order) {
    const plume = attach(
      group,
      new T.PlaneGeometry(244, 324),
      shader(
        flat,
        noise +
          `
    varying vec2 st;
    uniform float activity;
    void main(){
      float t=time*.094;
      float v=st.y;
      float f=fbm(st*vec2(4.,3.)-vec2(.23*t,t));
      float x=st.x-.5+.26*pow(v,1.33)+.16*(f-.5)+.046*sin(9.*v-1.7*t);
      float a=exp(-pow(abs(x)/(.014+.28*v),2.))*(1.-smoothstep(.08,.95,v));
      gl_FragColor=vec4(.86,.872,.84,.34*activity*a*(.34+f)*(1.-.47*light.w)*smoothstep(.0,.04,v));
    }`,
        {activity: {value: 1}}
      ),
      order
    )
    plume.position.set(x, y + 162, 0)
    return plume
  }

  return {layer, art, glow, smoke, lake, attach, shader, noise, base, layers}
}
