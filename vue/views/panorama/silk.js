import * as T from 'three'
import {daylightGLSL, light as daylight} from './daylight.js'

// Positions are in the cottage's local coordinates. The veranda line is
// a catenary, with short hems clipped to it at intervals.
export function laundry(group, order, light = {value: new T.Vector4(0, 1, 0, 0)}, household = false) {
  const line = x => 363 - 0.057 * (x - 381) + 0.00072 * (x - 381) * (x - 724)
  const cord = new T.CatmullRomCurve3(
    Array.from({length: 21}, function (_, i) {
      const x = 386 + i * 17
      return new T.Vector3(x, line(x), 9)
    })
  )
  // The cord and wooden pegs share the riverbank's changing light.
  const material = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    uniforms: {light},
    vertexShader: `
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:
      daylightGLSL +
      `
      void main(){
        gl_FragColor=vec4(tint(vec3(.52,.33,.2),.058,0.),1.);
      }`,
  })
  function attach(geometry, shader, offset) {
    const mesh = new T.Mesh(geometry, shader)
    mesh.renderOrder = order + offset
    mesh.frustumCulled = false
    group.add(mesh)
    return mesh
  }
  attach(new T.TubeGeometry(cord, 36, 1.6, 5, false), material, 0.01)
  const panels = []
  const fabric = household
    ? [
        [408, 125, 151, 0x3d6668],
        [559, 129, 104, 0xc3a16e],
      ]
    : [
        [429, 54, 89, 0xa95636],
        [507, 76, 110, 0xf3e2bc],
        [606, 62, 86, 0x526675],
      ]
  for (const [left, width, length, dye] of fabric) {
    const cols = 12,
      rows = 16,
      stride = cols + 1
    const geo = new T.PlaneGeometry(width, length, cols, rows)
    const pos = geo.attributes.position
    const cloth = new T.ShaderMaterial({
      side: T.DoubleSide,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      uniforms: {light, dye: {value: new T.Color(dye).convertLinearToSRGB()}},
      vertexShader: `
        centroid varying vec2 st;
        varying vec3 norm;
        void main(){
          st=uv;
          norm=normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        centroid varying vec2 st;
        varying vec3 norm;
        uniform vec3 dye;
        uniform vec4 light;
        // Integrate each thread over the pixel, even across a repeat.
        float threads(float x,float width){
          return floor(x)*width+min(fract(x),width);
        }
        float stripe(float x,float width){
          float span=max(fwidth(x),.001);
          return (threads(x+span*.5,width)-threads(x-span*.5,width))/span;
        }
        void main(){
          vec3 n=normalize(norm);
          float sun=.70+.33*dot(n,normalize(vec3(.86,.36,.39)));
          float hem=stripe(st.y-.034,.028);
          float band=stripe(st.y-.081,.018);
          vec2 weave=st*vec2(114.,133.);
          vec2 detail=1.-smoothstep(vec2(1.6),vec2(3.14),fwidth(weave));
          float linen=dot(sin(weave)*detail,vec2(.018,.017));
          vec3 c=dye*(sun-.23*hem-.14*band+linen);
          ${
            household
              ? `
          float plaid=stripe(st.x*6.-.73,.27)+stripe(st.y*8.-.76,.24);
          c=mix(c,vec3(.94,.835,.64)*sun,.22*plaid);
          c*=1.-.25*stripe(st.y*14.-.67,.33)*(1.-smoothstep(.2,.24,st.y));`
              : ''
          }
          c=mix(c,vec3(.2,.28,.31),.115);
          c*=light.x*vec3(.65,.7,.8)+light.y*vec3(.88,.92,.96)+light.z*vec3(.77,.58,.54)+light.w*vec3(.17,.26,.38);
          gl_FragColor=vec4(c,1.);
        }`,
    })
    cloth.forceSinglePass = true
    attach(geo, cloth, 0.05)
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const x = left + (width * i) / cols,
          v = j / rows
        const pleat = Math.sin(i * 1.56 + left) * 3.2
        pos.setXYZ(j * stride + i, x, line(x) - v * length - pleat * 0.42, 9 + pleat)
      }
    }
    for (const x of [left + 3, left + width - 3]) {
      const peg = attach(new T.BoxGeometry(4.1, 13, 2.4), material, 0.07)
      peg.position.set(x, line(x) + 1, 17)
      peg.rotation.z = 0.18
    }
    panels.push(clothPanel(geo, left, cols, rows))
  }
  return simulate(panels, household)
}

// The patterned panels are pinned across the top edge. Their UVs stay
// attached to the weave as each hem lifts independently in the wind.
export function dryingRack(site, map, base) {
  const lengths = [
    [1360, 1430, 317, 495],
    [1444, 1507, 321, 487],
    [1524, 1590, 326, 516],
    [1610, 1682, 328, 522],
    [1700, 1776, 328, 505],
    [1792, 1864, 326, 484],
    [1885, 1963, 322, 438],
  ]
  const panels = []
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {pigment: {value: map}, light: daylight},
    vertexShader: `
      centroid varying vec2 st;
      varying vec3 n;
      void main(){
        st=uv;
        n=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:
      daylightGLSL +
      `
      uniform sampler2D pigment;
      centroid varying vec2 st;
      varying vec3 n;
      void main() {
        vec3 c=texture2D(pigment,st).rgb;
        float shade=.995+.29*normalize(n).x;
        gl_FragColor=vec4(tint(c*shade,.064,0.),1.);
      }`,
  })
  material.forceSinglePass = true
  const cols = 9,
    rows = 20
  for (const [left, right, top, bottom] of lengths) {
    const geo = new T.PlaneGeometry(right - left, bottom - top, cols, rows)
    const {position, uv} = geo.attributes
    for (let i = 0; i < position.count; i++) {
      const x = left + uv.getX(i) * (right - left)
      const v = 1 - uv.getY(i)
      const hem = bottom + 2.1 * Math.sin(x * 0.57) + 3 * Math.sin(x * 0.078)
      const y = top + (hem - top) * v
      position.setXYZ(i, x, base - y, 3 + Math.sin(x * 0.21) * 1.42 * v)
      uv.setXY(i, (x - 1344) / 640, 1 - (y - 304) / 236)
    }
    const sheet = new T.Mesh(geo, material)
    sheet.renderOrder = 14.2
    sheet.frustumCulled = false
    site.group.add(sheet)
    panels.push(clothPanel(geo, left, cols, rows))
  }
  return simulate(panels)
}

function clothPanel(geo, left, cols, rows) {
  const stride = cols + 1,
    pos = geo.attributes.position
  const a = pos.array,
    prev = a.slice(),
    rest = a.slice(),
    links = []
  function link(i, j, k) {
    const u = i * 3,
      v = j * 3
    links.push([u, v, Math.hypot(a[u] - a[v], a[u + 1] - a[v + 1], a[u + 2] - a[v + 2]), k])
  }
  for (let i = 0; i < pos.count; i++) {
    const u = i % stride,
      v = Math.floor(i / stride)
    if (v) {
      link(i - stride, i, 0.95)
    }
    if (u) {
      link(i - 1, i, 0.93)
    }
    if (u && v) {
      link(i - stride - 1, i, 0.29)
      link(i - stride, i - 1, 0.29)
    }
    if (v > 1) {
      link(i - stride * 2, i, 0.23)
    }
    if (u > 1) {
      link(i - 2, i, 0.15)
    }
  }
  // Verlet integration with structural, shear and bending constraints.
  function tick(t) {
    const gust = Math.sin(0.89 * t - left * 0.008) + 0.44 * Math.cos(t * 1.75 + left * 0.012)
    for (let i = stride * 3; i < a.length; i += 3) {
      const v = i / 3 / stride / rows
      const wave = Math.sin(a[i] * 0.077 + t * 2.05 + v * 2.7)
      for (let d = i; d < i + 3; d++) {
        const current = a[d]
        a[d] += (current - prev[d]) * 0.964 + (rest[d] - current) * 0.0013
        prev[d] = current
      }
      a[i] += (gust * 0.052 - 0.036 + wave * 0.019) * v
      a[i + 1] -= 0.18
      a[i + 2] += (wave * 0.119 + gust * 0.145) * v
    }
    for (let k = 0; k < 4; k++) {
      for (const [u, v, l, strength] of links) {
        const dx = a[v] - a[u],
          dy = a[v + 1] - a[u + 1],
          dz = a[v + 2] - a[u + 2]
        const correction = (1 - l / Math.sqrt(dx * dx + dy * dy + dz * dz)) * strength * 0.5
        if (u >= stride * 3) {
          a[u] += dx * correction
          a[u + 1] += dy * correction
          a[u + 2] += dz * correction
        }
        if (v >= stride * 3) {
          a[v] -= dx * correction
          a[v + 1] -= dy * correction
          a[v + 2] -= dz * correction
        }
      }
    }
  }
  return {tick, geo, rest, prev, a, pos}
}

function simulate(panels, household = false) {
  let clock = -1
  return function (t) {
    if (household) {
      t += 1.43
    }
    if (t < clock || t - clock > 2) {
      clock = t - 1
      for (const {a, prev, rest} of panels) {
        a.set(rest)
        prev.set(rest)
      }
    }
    const steps = Math.floor((t - clock) * 60)
    for (let i = 0; i < steps; i++) {
      clock += 1 / 60
      for (const panel of panels) {
        panel.tick(clock)
      }
    }
    if (steps > 0) {
      for (const {geo, pos} of panels) {
        pos.needsUpdate = true
        geo.computeVertexNormals()
      }
    }
  }
}

// The canopy is part of the skiff painting. Sample a row of coupled springs
// along its span, then bind the painted vertices to the line and loose hem.
// All distances here are in the painting's original pixel coordinates.
export function canopy(mesh, base) {
  const {geometry, material} = mesh
  const pos = geometry.attributes.position
  const folds = new T.BufferAttribute(new Float32Array(pos.count), 1)
  geometry.setAttribute('fold', folds)
  material.defines.CANOPY = true
  const count = 24
  const nodes = Array.from({length: count + 1}, () => ({offset: new T.Vector3(), rate: new T.Vector3(), tilt: 0}))
  const span = 1520 - 650
  const vertices = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i)
    const u = (x - 650) / span
    const down = base - y
    if (u <= 0 || u >= 1 || down < 74 || down > 350) {
      continue
    }
    const top = 111 + 56 * 4 * u * (1 - u)
    const bottom = 211 + 106 * Math.sin(Math.PI * u) - 71 * u
    const hem = T.MathUtils.smoothstep(down, top - 12, bottom)
    const slack = Math.sin(Math.PI * u)
    const column = Math.floor(u * count)
    vertices.push({i, x, y, column, f: u * count - column, hem, slack})
  }
  const wind = new T.Vector3()
  const tension = new T.Vector3()
  function step(t, dt, distance, velocity, acceleration, crossing) {
    const speed = Math.abs(velocity) / 111
    const gust = Math.sin(t * 1.09) + 0.42 * Math.sin(t * 2.3 + 0.7)
    const drag = Math.exp(-6.1 * dt)
    // Keep the phase continuous as the apparent wind changes direction.
    const phase = t * 1.38 + distance * 0.028 - 2.34
    for (let j = 1; j < count; j++) {
      const u = j / count
      const {offset, rate} = nodes[j]
      const wave = Math.sin(phase + u * 7.6) + 0.44 * Math.sin(1.63 * phase + u * 15.4)
      const pressure = (0.56 + Math.sqrt(speed)) * wave
      wind.set(
        -41 * Math.tanh(acceleration / 150) - velocity * 0.1 + 4 * gust + 3 * pressure,
        11 * speed + 4.9 * gust + 8.6 * pressure + offset.x * (u - 0.5) * 1.5 - crossing * 0.1,
        26 * speed + 13 * gust + 18 * pressure - crossing * 0.41
      )
      // Restoring force, fabric tension and air drag. The end nodes
      // never move, even when the boat changes direction abruptly.
      tension.addVectors(nodes[j - 1].offset, nodes[j + 1].offset).addScaledVector(offset, -2)
      rate.addScaledVector(wind.sub(offset), 36 * dt).addScaledVector(tension, 310 * dt)
      rate.multiplyScalar(drag)
    }
    for (const {offset, rate} of nodes) {
      offset.addScaledVector(rate, dt)
    }
  }
  const delta = new T.Vector3()
  function pose() {
    for (let j = 1; j < count; j++) {
      nodes[j].tilt = ((nodes[j + 1].offset.z - nodes[j - 1].offset.z) * count) / (2 * span)
    }
    for (const {i, x, y, column, f, hem, slack} of vertices) {
      const a = nodes[column].offset,
        b = nodes[column + 1].offset
      delta.lerpVectors(a, b, f).multiplyScalar(slack)
      const loose = 0.18 + 0.82 * hem
      pos.setXYZ(i, x + loose * delta.x, y + (0.38 + 0.62 * hem) * delta.y, loose * delta.z)
      // Light catches the tilted face of each fold, with the same value
      // on the reflected pass. Keep the original painted shadows intact.
      const tilt = T.MathUtils.lerp(nodes[column].tilt, nodes[column + 1].tilt, f)
      folds.setX(i, T.MathUtils.clamp(0.16 * tilt * slack * loose + 0.0012 * delta.z, -0.11, 0.11))
    }
    pos.needsUpdate = true
    folds.needsUpdate = true
  }
  function reset() {
    for (const {offset, rate} of nodes) {
      offset.setScalar(0)
      rate.setScalar(0)
    }
    pose()
  }
  return {step, pose, reset}
}
