import * as T from 'three'
import {workHours} from './cast.js'
import {daylightGLSL, light} from './daylight.js'

const {sin, cos, atan2, hypot} = Math
const smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b)

// All placements use the same top-left pixel coordinates as the shore art.
// A local cutout keeps its own pivot, lighting and mirrored waterline.
function cutout(site, map, rect, pivot, order, shade = 1, grid = 1) {
  const [x, y, w, h] = rect
  const [width, height] = map.userData.size || [map.image.width, map.image.height]
  const geo = new T.PlaneGeometry(w, h, grid, grid)
  const {uv} = geo.attributes
  geo.translate(x + w / 2 - pivot[0], pivot[1] - y - h / 2, 0)
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (x + w * uv.getX(i)) / width, 1 - (y + h * (1 - uv.getY(i))) / height)
  }
  const mat = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      light,
      reflectedPass: site.obj.material.uniforms.reflectedPass,
      mapArt: {value: map},
      opacity: {value: 1},
      shade: {value: shade},
      water: {value: -2000},
    },
    vertexShader: `
      uniform float reflectedPass,water;
      centroid varying vec2 st;
      varying float height;
      void main() {
        st=uv;
        vec4 p=modelMatrix*vec4(position,1.);
        height=water< -1000. ? 0. : mix(p.y,2.*water-p.y,reflectedPass);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:
      daylightGLSL +
      `
      uniform sampler2D mapArt;
      uniform float opacity,shade,water;
      centroid varying vec2 st;
      varying float height;
      void main() {
        vec4 s=texture2D(mapArt,st);
        float a=s.a*opacity*smoothstep(water-1.,water+1.,height);
        if(a<.014) discard;
        vec3 c=clamp(s.rgb/max(.05,s.a),0.,.89);
        gl_FragColor=vec4(tint(c*shade,.058,0.),a);
      }`,
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(geo, mat)
  mesh.renderOrder = order
  mesh.frustumCulled = false
  site.group.add(mesh)
  return mesh
}

function place(mesh, base, x, y, scale = 1) {
  mesh.position.set(x, base - y, 1)
  mesh.scale.setScalar(scale)
  return mesh
}

const wheelSpeed = 0.139
export const wheelOrigin = {value: new T.Vector2()}
export const cupWaves = {value: Array.from({length: 4}, () => new T.Vector2())}

// Each lip crosses the surface twice per turn. Measure travel since each
// crossing so the wake is already in progress if we arrive mid-turn.
function wheelContacts(site, wheel, lips) {
  const scale = site.group.scale.x
  const crossings = []
  for (const [i, lip] of lips.entries()) {
    const angle = atan2(lip.y, lip.x) + Math.PI / 2
    const arc = Math.acos(wheel.position.y / hypot(lip.x, lip.y))
    const reach = scale * wheel.position.y * Math.tan(arc)
    // Alternate slots so the previous wave can fade under the next one.
    crossings.push({angle: angle - arc, x: reach, slot: i % 2}, {angle: angle + arc, x: -reach, slot: 2 + (i % 2)})
  }
  return function (rotation) {
    wheelOrigin.value.set(site.anchor.position.x + site.group.position.x + wheel.position.x * scale, site.baseline)
    if (!site.anchor.visible) {
      return
    }
    for (const wave of cupWaves.value) {
      wave.y = 10
    }
    for (const {angle, x, slot} of crossings) {
      // Clockwise angles decrease as a lip moves past the waterline.
      const age = T.MathUtils.euclideanModulo(-rotation - angle, Math.PI * 2) / wheelSpeed
      const wave = cupWaves.value[slot]
      if (age < wave.y) {
        wave.set(x, age)
      }
    }
  }
}

export const wheelRipples = `
  uniform vec2 wheelOrigin,cupWaves[4];
  float wheelRipple(vec2 p,float chop,float flecks,out float glints) {
    vec2 local=p-wheelOrigin;
    glints=0.;
    if(abs(local.x)>210. || abs(local.y)>54.) return 0.;
    float wave=0.;
    for(int i=0;i<4;i++){
      float age=cupWaves[i].y;
      if(age>5.) continue;
      vec2 q=local-vec2(cupWaves[i].x-3.*age,-2.);
      float radius=length(q*vec2(1.,4.3));
      float d=radius-6.-age*(38.-2.7*age)+chop*5.;
      float strength=smoothstep(0.,.22,age)*(1.-smoothstep(.5,5.,age));
      // A short train of low crests follows each scoop. Break the light
      // along them with the same facets that distort the reflected wheel.
      float crest=cos(.39*d)*exp(-.0027*d*d);
      float churn=exp(-.038*radius-1.42*age);
      wave+=strength*(crest+churn*chop*3.);
      glints+=strength*(max(0.,crest)*(.11+.23*flecks)-.075*max(0.,-crest)+churn*flecks*.64);
    }
    return wave;
  }
`

// Salvaged timbers come from a post in the boatyard. The centre of the
// worn wheel is deliberately a little eccentric relative to the rim.
export function mill(site, textures) {
  const base = 682
  const frame = []
  function timber(x, y, endX, endY, width, order, tone) {
    const beam = cutout(site, textures.boats, [1309, 312, 13, 188], [1315.5, 312], order, tone)
    place(beam, base, x, y)
    beam.rotation.z = atan2(endX - x, endY - y)
    beam.scale.set(width / 13, hypot(endX - x, endY - y) / 188, 1)
    frame.push(beam)
  }
  timber(606, 479, 577, 703, 16, 13.01, 0.65)
  timber(808, 470, 818, 701, 13, 13.01, 0.81)
  timber(588, 508, 819, 486, 14, 13.02, 0.67)
  const wheel = new T.Group()
  site.group.add(wheel)
  place(wheel, base, 682, 555)
  const rim = cutout(site, textures.wheel, [52, 0, 1000, 1024], [554, 507], 13.05, 0.89)
  rim.scale.setScalar(0.325)
  wheel.add(rim)
  frame.push(rim)
  // Each lashing on the bare wheel carries the same open-ended tube.
  // The mouth leads the clockwise tangent, tilted in toward the hub.
  const ties = [
    [589, 42],
    [852, 160],
    [987, 379],
    [974, 659],
    [806, 862],
    [514, 954],
    [254, 847],
    [118, 620],
    [138, 327],
    [295, 121],
  ]
  const lips = []
  for (const [i, [x, y]] of ties.entries()) {
    const a = atan2(507 - y, x - 554)
    const cup = cutout(site, textures.wheel, [1116, 170, 368, 754], [1298, 538], 13.054, 0.8 + 0.073 * sin(i * 3.9))
    cup.position.set((x - 554) * 0.313, (507 - y) * 0.313, 2)
    cup.rotation.z = a - Math.PI - 0.26 + 0.05 * sin(4 * i)
    cup.scale.setScalar(0.079 + 0.004 * sin(i * 3.42))
    wheel.add(cup)
    frame.push(cup)
    cup.updateMatrix()
    const lip = new T.Vector3(0, 244, 0).applyMatrix4(cup.matrix)
    lips.push(lip)
  }
  timber(676, 532, 618, 702, 19, 13.06, 0.77)
  timber(678, 556, 758, 700, 13, 13.07, 0.69)
  const hub = cutout(site, textures.life, [303, 286, 44, 44], [325, 308], 13.08, 0.75)
  place(hub, base, 676, 555, 0.58)
  const drip = drainage(site, lips)
  const disturb = wheelContacts(site, wheel, lips)
  return function (t) {
    wheel.rotation.z = -wheelSpeed * t + 0.018 * sin(t * 1.1) + 0.009 * sin(t * 0.53)
    disturb(wheel.rotation.z)
    drip(t, wheel.rotation.z)
    for (const part of frame) {
      part.material.uniforms.water.value = site.baseline + sin(2.1 * t)
    }
  }
}

// Solve a bent arm from the shoulder to its moving grip. The elbow
// follows an arc while both wrists stay on the plane through the stroke.
function joint(a, b, c) {
  const length = hypot(b.x - a.x, b.y - a.y)
  const reach = hypot(c.x - b.x, c.y - b.y)
  const sign = Math.sign((b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y))
  return function (shoulder, grip) {
    const d = Math.max(0.01, shoulder.distanceTo(grip))
    const angle = atan2(grip.y - shoulder.y, grip.x - shoulder.x)
    const bend = Math.acos(T.MathUtils.clamp((length * length + d * d - reach * reach) / (2 * d * length), -1, 1))
    return new T.Vector2(length * cos(angle + sign * bend), length * sin(angle + sign * bend)).add(shoulder)
  }
}

function worker(site, atlas, garden) {
  const base = garden ? 682 : 666
  const rect = garden ? [642, 25, 591, 577] : [12, 610, 516, 642]
  const foot = garden ? [820, 571] : [193, 1231]
  const mesh = cutout(site, atlas, rect, foot, garden ? 13.2 : 14.2, garden ? 0.86 : 0.69, 52)
  if (garden) {
    place(mesh, base, 925, 488, 0.145)
  } else {
    place(mesh, base, 1360, 446, 0.202)
  }
  const point = (x, y) => new T.Vector2(x, y)
  const hip = garden ? point(780, 389) : point(188, 839)
  const neck = garden ? point(968, 221) : point(307, 705)
  const shoulder = garden ? point(903, 274) : point(259, 721)
  const elbow = garden ? point(981, 421) : point(286, 826)
  const hand = garden ? point(1133, 547) : point(395, 887)
  const solve = joint(shoulder, elbow, hand)
  const angle = (a, b) => atan2(b.y - a.y, b.x - a.x)
  const pos = mesh.geometry.attributes.position
  const vertices = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + foot[0],
      y = foot[1] - pos.getY(i)
    const torso = garden ? 1 - smooth(y, 303, 409) : 1 - smooth(y, 801, 894)
    const head = garden ? smooth(x, 879, 985) * (1 - smooth(y, 186, 268)) : smooth(x, 260, 315) * (1 - smooth(y, 708, 753))
    const arm = garden ? smooth(x, 864, 956) * smooth(y, 245, 328) : smooth(x, 205, 277) * smooth(y, 716, 793)
    const forearm = smooth(y, elbow.y - 40, elbow.y + 27)
    const grip = smooth(y, hand.y - 43, hand.y - 6)
    vertices.push({bind: point(x, y), torso, head, arm, forearm, grip})
  }
  const v = new T.Vector2(),
    u = new T.Vector2(),
    a = new T.Vector2()
  return function (t) {
    const opacity = garden ? smooth(light.value.y, 0.36, 0.76) : workHours.repair()
    mesh.visible = opacity > 0.003
    mesh.material.uniforms.opacity.value = opacity
    if (!mesh.visible || !site.anchor.visible) {
      return
    }
    const cycle = t % (garden ? 6.41 : 5.49)
    const push = smooth(cycle, 0, 0.88) * (1 - smooth(cycle, 3.2, 4.8))
    const motion = garden ? sin(t * 3.25) : sin(cycle * 5.1)
    if (!garden) {
      site.planing = push > 0.62 && cos(cycle * 5.1) > 0.47
    }
    const lean = garden ? 0.104 * push - 0.044 : 0.109 * motion * push - 0.032
    const nod = 0.057 * sin(t * 1.84) + 0.093 * (1 - push)
    const delta = garden
      ? point(21 * motion + 18 * push, 91 * push - 119 + 14 * sin(t * 5))
      : point(35 * motion * push - 13, 0)
    const target = hand.clone().add(delta)
    const s = shoulder.clone().rotateAround(hip, lean)
    const e = solve(s, target)
    const lift = angle(s, e) - angle(shoulder, elbow)
    const bend = angle(e, target) - angle(elbow, hand)
    for (let i = 0; i < vertices.length; i++) {
      const b = vertices[i]
      v.copy(b.bind)
        .rotateAround(neck, nod * b.head)
        .rotateAround(hip, lean * b.torso)
      if (b.arm > 0) {
        u.copy(b.bind).sub(shoulder).rotateAround(origin, lift).add(s)
        a.copy(b.bind).sub(elbow).rotateAround(origin, bend).add(e)
        u.lerp(a, b.forearm)
        a.copy(b.bind).add(delta)
        v.lerp(u.lerp(a, b.grip), b.arm)
      }
      pos.setXY(i, v.x - foot[0], foot[1] - v.y)
    }
    pos.needsUpdate = true
  }
}
const origin = new T.Vector2()

// Redraw the near side of the original illustration over the worker.
// Trace the existing vegetable leaves, gunwale and framing post so the
// hands can pass behind them without moving the painted background.
function foreground(site, base, order, outline) {
  const points = outline.map(([x, y]) => new T.Vector2(x, base - y))
  const geo = new T.ShapeGeometry(new T.Shape(points))
  const {position, uv} = geo.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / 2172, 1 - (base - position.getY(i)) / 724)
  }
  const patch = new T.Mesh(geo, site.obj.material)
  patch.renderOrder = order
  site.group.add(patch)
}

export function hands(farm, repair, textures) {
  const tend = worker(farm, textures.life, true)
  const plane = worker(repair, textures.life, false)
  foreground(farm, 682, 13.3, [
    [875, 466],
    [883, 467],
    [890, 473],
    [895, 469],
    [903, 474],
    [910, 467],
    [925, 464],
    [933, 465],
    [936, 471],
    [943, 465],
    [954, 468],
    [959, 475],
    [968, 469],
    [976, 467],
    [988, 469],
    [994, 463],
    [1002, 465],
    [1006, 472],
    [1017, 464],
    [1029, 467],
    [1029, 513],
    [875, 513],
  ])
  foreground(repair, 666, 14.3, [
    [1305, 290],
    [1325, 290],
    [1325, 396],
    [1358, 394],
    [1376, 392],
    [1405, 390],
    [1427, 384],
    [1446, 383],
    [1460, 380],
    [1460, 472],
    [1305, 472],
  ])
  // Little curls fall in the plane's forward stroke, then settle into
  // the existing bed of shavings under the bench.
  const curls = []
  for (let i = 0; i < 5; i++) {
    const curl = cutout(repair, textures.boats, [1232 + i * 5, 494, 7, 4], [1235 + i * 5, 496], 14.28, 1.21)
    curls.push(curl)
  }
  return function (t) {
    tend(t)
    plane(t)
    const phase = t % 5.49
    for (const [i, chip] of curls.entries()) {
      const age = (phase - 0.086 * i) % ((2 * Math.PI) / 5.1)
      chip.visible = age >= 0 && age < 0.92 && phase > 1 && phase < 4.45 && workHours.repair() > 0.38
      if (!chip.visible) {
        continue
      }
      place(chip, 666, 1416 + 23 * age + 4 * i + 4 * sin(7 * age + i), 382 + 155 * age * age - 38 * age, 0.51)
      chip.rotation.z = i + age * 6
      chip.material.uniforms.opacity.value = workHours.repair() * (1 - smooth(age, 0.69, 0.91))
    }
  }
}

// Water draining from the scoops on the rising side. Spawn from the
// actual painted cup locations, then let gravity take over in world time.
function drainage(site, cups) {
  const geom = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array(cups.length * 3 * 3), 3)
  geom.setAttribute('position', points)
  const drops = new T.Points(
    geom,
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {light},
      vertexShader: `
      varying float fade;
      void main(){
        fade=position.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy,0.,1.);
        gl_PointSize=2.6;
      }`,
      fragmentShader: `
      uniform vec4 light;
      varying float fade;
      void main(){
        float d=length((gl_PointCoord-.5)*vec2(1.8,1.));
        gl_FragColor=vec4(.68,.796,.808,fade*(1.-.76*light.w)*(1.-smoothstep(.14,.5,d)));
      }`,
    })
  )
  drops.frustumCulled = false
  drops.renderOrder = 13.057
  site.group.add(drops)
  return function (t, rotation) {
    if (!site.anchor.visible) {
      return
    }
    for (const [i, {x, y}] of cups.entries()) {
      for (let j = 0; j < 3; j++) {
        const age = (t + j * 0.193 + i * 0.315) % 0.59
        const a = rotation + age * wheelSpeed
        const dx = x * cos(a) - y * sin(a)
        const dy = x * sin(a) + y * cos(a)
        const height = 127 + dy - 667 * age * age
        const lift = smooth(-dx, 61, 110) * (1 - smooth(dy, -67, -16))
        const tip = smooth(dy, 112, 138) * smooth(dx, -84, -14) * (1 - smooth(dx, 17, 64))
        const flow = (lift + tip) * smooth(height, 0, 22)
        points.setXYZ(i * 3 + j, 682 + dx + age * dy * wheelSpeed + 3 * j, height, 0.55 * flow)
      }
    }
    points.needsUpdate = true
  }
}

function contactShadow(site, base, opacity, order, x, y, width, height) {
  const shade = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.ShaderMaterial({
      uniforms: {opacity},
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
      varying vec2 ground;
      void main(){
        ground=2.*uv-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float opacity;
      varying vec2 ground;
      void main(){
        float fade=1.-smoothstep(.03,1.,dot(ground,ground));
        gl_FragColor=vec4(.024,.043,.046,.68*fade*opacity);
      }`,
    })
  )
  shade.material.forceSinglePass = true
  shade.renderOrder = order
  place(shade, base, x, y)
  site.group.add(shade)
  return shade
}

// The chin and tail lie on either slope of the stone. Keep the belly
// and folded legs planted as the ribs expand.
export function komodo(site, map, base) {
  const body = cutout(site, map, [0, 0, 2172, 724], [0, 528], 16.52, 1.14, 48)
  const {opacity} = body.material.uniforms
  place(body, base, 926, 656, 0.074)
  const shade = contactShadow(site, base, opacity, 16.5, 973, 657, 137, 12)
  // A short, tapered tongue with two independent tips in the jaw frame.
  const tongue = new T.Group()
  body.add(tongue)
  const tonguePaint = new T.ShaderMaterial({
    uniforms: {light, opacity},
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      daylightGLSL +
      `
      uniform float opacity;
      void main(){gl_FragColor=vec4(tint(vec3(.68,.5,.36),.058,0.),.91*opacity);}`,
  })
  for (const fork of [0, -1, 1]) {
    const length = fork ? 76 : 149
    const geometry = new T.CylinderGeometry(fork ? 1 : 9, fork ? 7 : 14, length, 6)
    geometry.translate(0, length / 2, 0)
    const strip = new T.Mesh(geometry, tonguePaint)
    if (fork) {
      strip.position.x = -144
    }
    strip.rotation.z = Math.PI / 2 + 0.25 * fork
    strip.renderOrder = 16.51
    tongue.add(strip)
  }
  const pos = body.geometry.attributes.position
  const bind = pos.clone()
  const neck = new T.Vector3(380, 72, 0)
  const v = new T.Vector3(),
    side = new T.Vector3(0, 0, 1)
  const pulse = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d))
  return function (t) {
    // The shadow and tongue share the body's twilight fade in both passes.
    opacity.value = 1 - smooth(light.value.w, 0.2, 0.64)
    body.visible = shade.visible = opacity.value > 0
    if (!body.visible) {
      return
    }
    const awake = 1 - smooth(light.value.w, 0, 0.46)
    const breath = sin(t * 1.29) + 0.16 * sin(t * 2.58)
    const cycle = t % 16
    const lift = pulse(cycle, 1.45, 2.25, 2.96, 3.82) * awake
    const pitch = -0.17 + 0.28 * lift
    function head(p, weight) {
      return p
        .sub(neck)
        .applyAxisAngle(side, -pitch * weight)
        .add(neck)
    }
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(bind, i)
      const {x, y} = v
      if (x < 380) {
        head(v, 1 - smooth(x, 230, 380))
      } else if (x > 1100) {
        v.y -= 242 * smooth(x, 1100, 1660) - 14 * smooth(x, 1720, 2110)
        v.y += 7 * smooth(x, 1600, 2172) * sin(t * 0.72 - x * 0.0021)
      }
      v.y += 10 * breath * smooth(y, 42, 216) * pulse(x, 310, 580, 865, 1110)
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    pos.needsUpdate = true
    const flick = pulse(cycle, 2.25, 2.46, 2.63, 2.89)
    tongue.visible = flick > 0.01 && awake > 0.35
    if (tongue.visible) {
      head(tongue.position.set(41, 28, 0), 1)
      tongue.rotation.z = -pitch + 0.08 * sin(15 * t)
      tongue.scale.x = flick
    }
  }
}

// The second painting has the palm facing the viewer. Trace its outline
// once, before mipmapping, to keep the surrounding wash off the steps.
function bottleHand(texture) {
  const hand = document.createElement('canvas')
  hand.width = 490
  hand.height = 318
  const ctx = hand.getContext('2d')
  ctx.scale(0.5, 0.5)
  ctx.clip(
    new Path2D(`
    M61 459 Q63 407 109 372 Q139 348 189 364
    C335 403 512 428 596 403 L680 344 L763 317 L764 272
    Q765 254 784 227 L807 132 L801 125 L806 103 L804 94
    Q833 87 861 94 L862 104 L865 127 L857 132 L871 222
    Q894 257 893 279 L893 344 Q936 360 906 393
    Q938 414 907 443 Q938 468 906 495 Q922 521 892 537
    L887 565 Q822 585 766 568 L761 556 Q689 566 618 550
    C471 520 288 593 101 530 Q61 516 61 459 Z`)
  )
  ctx.drawImage(texture.image, 0, 0, 980, 636)
  const map = new T.CanvasTexture(hand)
  map.premultiplyAlpha = true
  map.anisotropy = texture.anisotropy
  return map
}

// The resting hand, seat and sandals stay on their treads. The bottle hand
// rotates about the wrist, with the elbow solved from wrist and shoulder.
export function workshopBreak(site, textures, base) {
  const x = 1048,
    y = 598,
    scale = 0.127
  const body = cutout(site, textures.sitter, [0, 0, 1008, 1024], [398, 789], 14.52, 0.95, 80)
  const arm = cutout(site, bottleHand(textures.grip), [0, 0, 490, 318], [288, 234], 14.53, 0.92, 32)
  // Split the mesh along the gap under the left elbow so lifting it
  // cannot pull a strip of the sleeve up from the stationary knee.
  const indices = body.geometry.index.array
  const stride = body.geometry.parameters.widthSegments
  const start = (41 * stride + 45) * 6
  const end = 42 * stride * 6
  body.geometry.setIndex([...indices.subarray(0, start), ...indices.subarray(end)])
  const {opacity} = body.material.uniforms
  arm.material.uniforms.opacity = opacity
  place(body, base, x, y, scale)
  const parts = [
    body,
    arm,
    contactShadow(site, base, opacity, 14.5, x - 6, y, 84, 12),
    contactShadow(site, base, opacity, 14.5, x + 48, y + 26, 66, 9),
  ]
  const shoulder = new T.Vector2(557, 344),
    elbow = new T.Vector2(643, 501)
  const seat = new T.Vector2(398, 789),
    neck = new T.Vector2(464, 256)
  const resting = new T.Vector2(741, 492)
  // The bottle arm is on the far side of the body, angled toward us.
  const forearmScale = 0.68
  const solve = joint(shoulder, elbow, elbow.clone().add(new T.Vector2(210, 5).multiplyScalar(forearmScale)))
  const bodyPos = body.geometry.attributes.position,
    armPos = arm.geometry.attributes.position
  const seated = bodyPos.clone(),
    holding = armPos.clone()
  const p = new T.Vector2(),
    v = new T.Vector2()
  const pulse = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d))
  return function (t) {
    opacity.value = smooth(light.value.y + light.value.z, 0.22, 0.77)
    for (const part of parts) {
      part.visible = opacity.value > 0
    }
    if (!body.visible) {
      return
    }
    const cycle = (t + 1.7) % 26.4
    const lift = pulse(cycle, 0.22, 1.53, 3.21, 4.81)
    const sip = pulse(cycle, 1.53, 2.24, 2.63, 3.21)
    const lean = 0.013 * sin(t * 1.52) - 0.034 * sip
    const nod = 0.052 * sin(t * 0.83) + 0.093 * pulse(cycle, 4, 5.38, 6.22, 7.51) - 0.215 * sip
    const grip = -0.052 - 0.5 * sip + 0.023 * sin(t * 1.39)
    const turn = grip - 1.29 * lift
    // Keep the glass rim at the lips throughout the head tilt.
    const mouth = new T.Vector2(587, 195).rotateAround(neck, nod).rotateAround(seat, lean)
    const rim = new T.Vector2(128, -187).multiplyScalar(forearmScale)
    const wrist = resting.clone().lerp(mouth.sub(rim.rotateAround(origin, grip - 1.29)), lift)
    wrist.x += 112 * lift * (1 - lift)
    wrist.y += 4 * sin(t * 1.52) * (1 - lift)
    const s = shoulder.clone().rotateAround(seat, lean)
    const e = solve(s, wrist)
    const raise = atan2(e.y - s.y, e.x - s.x) - atan2(elbow.y - shoulder.y, elbow.x - shoulder.x)
    for (let i = 0; i < bodyPos.count; i++) {
      p.set(seated.getX(i) + seat.x, seat.y - seated.getY(i))
      const torso = 1 - smooth(p.y, 470, 740)
      const head = 1 - smooth(p.y, 215, 304)
      const sleeve = smooth(p.x, 513, 604) * smooth(p.y, 315, 415) * (1 - smooth(p.y, 523, 540))
      v.copy(p)
        .rotateAround(neck, nod * head)
        .rotateAround(seat, lean * torso)
      if (sleeve > 0) {
        p.sub(shoulder).rotateAround(origin, raise).add(s)
        v.lerp(p, sleeve)
      }
      bodyPos.setXY(i, v.x - seat.x, seat.y - v.y)
    }
    const bend = atan2(wrist.y - e.y, wrist.x - e.x) - atan2(5, 210)
    place(arm, base, x + (wrist.x - seat.x) * scale, y + (wrist.y - seat.y) * scale, scale * forearmScale)
    arm.rotation.z = -turn
    for (let i = 0; i < armPos.count; i++) {
      p.set(holding.getX(i), holding.getY(i))
      p.rotateAround(origin, (turn - bend) * (1 - smooth(p.x, -40, 31)))
      armPos.setXY(i, p.x, p.y)
    }
    bodyPos.needsUpdate = true
    armPos.needsUpdate = true
  }
}
