import * as T from 'three'
import {light} from './daylight.js'

const {sin, cos, PI} = Math
function wrap(x, period) {
  return x - period * Math.round(x / period)
}

// Each animal follows the same path in the main pass and the reflection.
// The wings rotate about the shoulder. The flight path and beat vary by species.
export function wildlife(world, attach, progress) {
  const animals = []
  function skin(color) {
    return new T.MeshBasicMaterial({
      color,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    })
  }
  function animal(kind, index) {
    const egret = kind === 'egret',
      bat = kind === 'bat',
      dragonfly = kind === 'dragonfly'
    const body = new T.Group()
    const order = dragonfly ? 45 : egret ? 21 : 9
    const fur = skin(egret ? 0xe1e0c9 : dragonfly ? 0x167a81 : 0x101b29)
    const edge = skin(egret ? 0x997346 : dragonfly ? 0xc1e5ed : 0x152630)
    const parts = []
    const tail = egret ? 8 : dragonfly ? 5 : 3
    function oval(x, y, w, h, material = fur) {
      const m = attach(body, new T.SphereGeometry(1, 10, 6), material, order)
      m.scale.set(w, h, h)
      m.position.set(x, y, 0)
      return m
    }
    oval(0, 0, egret ? 4.7 : 2.5, dragonfly ? 0.6 : 1.12)
    oval(-tail * 0.68, 0, tail * 0.73, 0.29, egret ? edge : fur)
    oval(egret ? 6 : 2.4, egret ? 1.27 : 0.28, 1, 0.8)
    if (egret) {
      oval(3.94, 0.76, 2.2, 0.74).rotation.z = 0.36
      oval(8.11, 1.12, 2.15, 0.23, edge)
    }
    for (const side of [-1, 1]) {
      for (let pair = 0; pair < (dragonfly ? 2 : 1); pair++) {
        const span = egret ? 15.4 : bat ? 8.3 : dragonfly ? 7 : 9
        const wing = new T.BufferGeometry()
        const points = [],
          indices = []
        for (let j = 0; j <= 18; j++) {
          const f = j / 18
          const chord = egret ? 2.87 : dragonfly ? 0.95 : bat ? 2.2 : 1.85
          const x = dragonfly ? 1 - f - pair * (0.8 + f * 2) : 2.3 * f - (egret ? 3.9 : 5.2) * f * f
          const width = chord * (1 - f ** (egret ? 5 : 2))
          const scallop = bat ? 0.85 * Math.abs(sin(f * PI * 3)) : 0
          const a = 1.35 * sin(PI * f)
          points.push(x + width, a, side * span * f, x - width + scallop, a - 0.05, side * span * f)
          if (j) {
            indices.push(2 * j - 2, 2 * j - 1, 2 * j, 2 * j - 1, 2 * j, 2 * j + 1)
          }
        }
        wing.setAttribute('position', new T.Float32BufferAttribute(points, 3))
        wing.setIndex(indices)
        const arm = attach(body, wing, dragonfly ? edge : fur, order)
        parts.push({arm, side, pair})
      }
    }
    world.add(body)
    animals.push({kind, index, body, parts, fur, edge})
  }
  for (const [species, count] of [
    ['egret', 3],
    ['swift', 3],
    ['dragonfly', 2],
    ['bat', 3],
  ]) {
    for (let i = 0; i < count; i++) {
      animal(species, i)
    }
  }
  // A single draw call for small lights moving low among the riverside plants.
  const geometry = new T.BufferGeometry()
  const seeds = Array.from({length: 36}, (_, i) => [wrap(i * 173.42, 3080), sin(i * 3.54) * 87, i]).flat()
  geometry.setAttribute('position', new T.Float32BufferAttribute(seeds, 3))
  const bugs = new T.Points(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      uniforms: {clock: {value: 0}, drift: progress, light, reflection: {value: 0}},
      vertexShader: `
      uniform float clock,drift,reflection;
      uniform vec4 light;
      varying float flash;
      void main(){
        float i=position.z;
        float t=clock*(.165+.066*sin(i*6.8));
        vec2 p=position.xy+vec2(25.*sin(t+i)+11.*cos(t*1.8+i*3.),10.*cos(t*1.7+i)-20.);
        p.x=mod(p.x+1540.-drift,3080.)-1540.;
        p.y=mix(p.y,-182.-p.y,reflection);
        flash=(light.w+.47*light.z)*(.12+.88*pow(.5+.5*sin(5.1*t+i*7.),3.))*(1.-reflection*.73);
        gl_PointSize=(15.+9.*sin(91.*i))*min(1.6,projectionMatrix[1][1]*530.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.,1.);
      }`,
      fragmentShader: `
      varying float flash;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.889,.36,flash*(exp(-d*9.)*.52+1.-smoothstep(.025,.092,d)));
      }`,
    })
  )
  bugs.frustumCulled = false
  bugs.renderOrder = 23
  world.add(bugs)
  return function (t, width, reflect) {
    const {x: dawn, y: day, z: dusk, w: night} = light.value
    bugs.visible = night + dusk > 0.001
    bugs.material.uniforms.clock.value = t
    bugs.material.uniforms.reflection.value = Number(reflect)
    const visibility = {egret: dawn, swift: 0.69 * day + dusk, dragonfly: day, bat: night + 0.36 * dusk}
    for (const {kind, index: i, body, parts, fur, edge} of animals) {
      const amount = visibility[kind]
      body.visible = amount > 0.003
      if (!body.visible) {
        continue
      }
      const span = Math.max(2350, width + 740)
      const k = i * 3.71
      let x, y, beat, scale, yaw
      if (kind === 'egret') {
        x = wrap(70 * t + 197 - i * 88 - progress.value * 0.46, span)
        y = 62 + 23 * sin(0.21 * t + k) + 5 * sin(t * 3.39 + k)
        beat = 0.19 + 0.61 * sin(t * 3.39 + k)
        scale = 1.58 - 0.13 * i
        yaw = 0.59
      } else if (kind === 'dragonfly') {
        x = wrap(576 + i * 1530 + 73 * sin(0.84 * t + k) + 28 * sin(t * 1.41 - k) - progress.value * 1.3, 3240)
        y = -297 + 83 * cos(k + 0.38 * t) + 17 * sin(2.1 * t + k)
        beat = 0.46 * sin(t * 45 + i)
        scale = 1.64 + 0.36 * cos(k)
        yaw = 0.77 + 0.3 * sin(t + k)
      } else if (kind === 'bat') {
        x = wrap(178 + i * 419 + 97 * t - progress.value * 0.32, span)
        y = 195 + 67 * sin(0.94 * t + k) + 53 * cos(1.54 * t + k)
        beat = 0.14 + 0.82 * sin(t * 13.13 + k)
        scale = 1.4
        yaw = 0.92
      } else {
        x = wrap(318 + i * 59 + 52 * t - progress.value * 0.17, span)
        y = 190 + 42 * sin(0.56 * t + k) + 26 * cos(x * 0.008)
        beat = 0.14 + sin(t * 6.49 + k) * (0.36 + 0.28 * cos(t * 1.4 + k))
        scale = 0.89 + 0.23 * sin(k) + 0.26 * dusk
        yaw = 0.88
      }
      const surface = kind === 'dragonfly' ? -340 : kind === 'egret' ? -108 : 0
      body.position.set(x, reflect ? 2 * surface - y : y, 0)
      body.scale.set(scale, reflect ? -scale : scale, scale)
      body.rotation.y = yaw
      fur.opacity = amount * (reflect ? 0.24 : 0.89)
      edge.opacity = fur.opacity * (kind === 'dragonfly' ? 0.68 : 1)
      for (const {arm, side, pair} of parts) {
        arm.rotation.x = side * (beat + 0.17 * pair)
      }
    }
  }
}
