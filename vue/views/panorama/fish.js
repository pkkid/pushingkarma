import * as T from 'three'
import {light} from './daylight.js'

const {sin, cos, min, max} = Math
const smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b)
const bites = [0, 0.28, 0.47, 0.73, 0.86, 1.12, 1.49, 1.67, 2.24]
export const strikes = {value: bites.map(() => new T.Vector4(0, 0, -1, 1))}

// Only the patch of river at the landing point needs the extra samples.
// Each impact drives the reflected image, a pair of broken wave crests
// and, very briefly, a wet back breaking the surface.
export const ripples = `
  uniform vec4 strikes[${bites.length}];
  float feeding(vec2 p,float chop,out vec4 surface) {
    surface=vec4(0.);
    vec4 drop=strikes[0];
    if(drop.z<0. || drop.z>4.2 || abs(p.x-drop.x)>180.*drop.w || abs(p.y-drop.y)>68.*drop.w) return 0.;
    float wave=0.;
    for(int i=0;i<${bites.length};i++){
      vec4 hit=strikes[i];
      float t=hit.z;
      if(t<-.14 || t>1.94) continue;
      vec2 q=(p-hit.xy)/hit.w;
      float age=max(t,0.);
      float seed=float(i)*3.87;
      float r=length(q*vec2(1.,3.6));
      float d=r-(age*61.-age*age*8.)+chop*3.7;
      float crest=exp(-d*d*.009)*cos(d*.67);
      float energy=smoothstep(-.09,.08,t)*(1.-smoothstep(.06,1.94,t));
      wave+=energy*crest*(i==0 ? .39 : .79);
      if(i==0 || t>.43 || r>33.) continue;
      float rise=smoothstep(-.14,.035,t)*(1.-smoothstep(.055,.295,t));
      q.x+=sin(seed)*t*39.;
      q.y+=q.x*.17*cos(seed)+chop*2.4;
      float shape=length(q*vec2(.102,.321))+.058*sin(q.x*1.32+seed);
      float rim=shape-sqrt(rise);
      float back=(1.-smoothstep(-.21,.08,rim))*rise;
      vec3 wet=mix(vec3(.104,.087,.067),vec3(.302,.236,.166),clamp(.57+q.y*.15+chop,0.,1.));
      wet+=vec3(.46,.51,.48)*exp(-abs(rim+.22)*12.)*smoothstep(.0,2.,q.y);
      float froth=smoothstep(.05,.35,chop+.14*sin(q.x*1.27))*exp(-abs(rim)*3.2)*rise;
      surface.rgb+=wet*back*.85+vec3(.69,.77,.76)*froth;
      surface.a+=back*.85;
    }
    return clamp(wave,-1.,1.);
  }
`

// One draw call for the scatter and spray. A crumb turns in flight,
// then drifts flat in the water until the corresponding rise.
function particles(group, count) {
  const geometry = new T.PlaneGeometry(1, 1)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {light},
    vertexShader: `
      varying vec2 local;
      varying vec3 ink;
      void main() {
        local=uv*2.-1.;
        ink=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform vec4 light;
      varying vec2 local;
      varying vec3 ink;
      void main() {
        float grain=sin(local.x*7.+ink.y*14.)*sin(local.y*10.);
        float edge=length(local)+grain*.12;
        float alpha=ink.x*(1.-smoothstep(.61,1.,edge));
        vec3 crumb=mix(vec3(.173,.092,.044),vec3(.474,.295,.137),.5+.27*local.y+.16*grain+.12*ink.y);
        vec3 drop=mix(vec3(.313,.464,.478),vec3(.875,.923,.892),.55+.46*local.y);
        vec3 pigment=mix(crumb,drop,ink.z);
        pigment*=1.-.58*light.w-.15*light.z;
        gl_FragColor=vec4(pigment,alpha);
      }`,
  })
  const mesh = new T.InstancedMesh(geometry, material, count)
  mesh.frustumCulled = false
  mesh.renderOrder = 33
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(mesh)
  const obj = new T.Object3D(),
    ink = new T.Color()
  let n = 0
  function add(x, y, width, height, angle, alpha, seed, water) {
    if (alpha <= 0.001) {
      return
    }
    obj.position.set(x, y, 0)
    obj.rotation.z = angle
    obj.scale.set(width, height, 1)
    obj.updateMatrix()
    mesh.setMatrixAt(n, obj.matrix)
    mesh.setColorAt(n, ink.setRGB(alpha, seed, water))
    n++
  }
  function finish() {
    mesh.count = n
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true
    }
    n = 0
  }
  return {add, finish}
}

export function shoal(world, palm, progress, splash) {
  const group = new T.Group()
  world.add(group)
  const foodCount = 19
  const spray = particles(group, foodCount + bites.length * 7)
  const start = new T.Vector3()
  let began = -50,
    riverX = 0,
    riverY = 0,
    released = false,
    previous = -1,
    scale = 1
  function reset() {
    began = -50
    group.visible = false
    for (const hit of strikes.value) {
      hit.z = -1
    }
  }
  function cast(point, t) {
    if (t - began < 1.38) {
      return
    }
    reset()
    began = t
    riverX = point.x + progress.value * 1.12
    riverY = point.y
    scale = 0.43 + 0.81 * smooth(-point.y, 93, 446)
    released = false
    previous = -1
  }
  function animate(t) {
    const air = t - began - 0.44
    if (air < 0 || air > 5) {
      return
    }
    if (!released) {
      palm.getWorldPosition(start)
      released = true
    }
    const x = riverX - progress.value * 1.12,
      y = riverY
    const elapsed = air - 0.6
    group.visible = elapsed < 2.75
    for (const [i, delay] of bites.entries()) {
      const age = elapsed - delay
      const a = i * 2.4 + began * 1.7
      const radius = i === 0 ? 0 : scale * (17 + 19 * cos(i * 4.74))
      const fx = x + radius * cos(a),
        fy = y + radius * sin(a) * 0.32
      const size = i === 0 ? scale : scale * (0.96 + 0.21 * sin(a * 2.29))
      strikes.value[i].set(fx, fy, age, size)
      if (previous < delay && age >= 0) {
        splash(fx, size * (i === 0 ? 0.19 : 0.56))
      }
      if (age < 0 || age > 0.45) {
        continue
      }
      for (let j = 0; j < 7; j++) {
        const seed = a + j * 3.18
        const u = age - 0.04 * cos(seed * 4.42)
        const speed = (i === 0 ? 41 : 109) + 39 * cos(seed * 1.48)
        const vx = sin(seed * 2.12) * 83
        const h = u * (speed - 335 * u)
        if (u < 0 || h < 0) {
          continue
        }
        const r = size * (1.45 + 0.71 * sin(seed * 6.2))
        spray.add(
          fx + size * (u * vx + 6 * sin(seed)),
          fy + size * h,
          r,
          r * 1.72,
          Math.atan2(-vx, speed - 670 * u),
          0.78 * smooth(h, 0, 2.8),
          a,
          1
        )
      }
    }
    for (let i = 0; i < foodCount; i++) {
      const seed = began + i * 2.39
      const flight = min(1, max(0, (air - i * 0.004) / (0.6 + 0.088 * sin(seed * 4.11))))
      const distance = (0.42 + 0.58 * flight) * scale
      const scatter = (12 + 26 * sin(i * 2.8)) * scale
      const dx = scatter * cos(seed) + max(0, elapsed) * 2
      const dy = scatter * sin(seed) * 0.31
      const px = T.MathUtils.lerp(start.x, x + dx, flight)
      const py = T.MathUtils.lerp(start.y, y + dy, flight) + flight * (1 - flight) * (192 + 71 * sin(seed * 1.72))
      const size = (2.61 + 0.62 * cos(seed * 1.4)) * T.MathUtils.lerp(0.83, distance, flight)
      const afloat = flight === 1
      const fade = 1 - smooth(elapsed, 0.26 + i * 0.098, 0.51 + i * 0.098)
      spray.add(
        px,
        py,
        size,
        size * (afloat ? 0.57 : 0.78),
        afloat ? 0.23 * sin(seed) : 7 * air + seed,
        fade * smooth(flight, 0, 0.16),
        cos(seed),
        0
      )
    }
    spray.finish()
    previous = elapsed
  }
  return {group, cast, animate, reset, age: t => t - began}
}
