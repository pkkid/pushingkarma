import * as T from 'three'
import {light} from './daylight.js'

const {sin, cos} = Math
const smooth = (a, b, t) => T.MathUtils.smoothstep(t, a, b)
const pulse = (a, b, c, d, t) => smooth(a, b, t) * (1 - smooth(c, d, t))
export const workHours = {
  noodles: () => 1 - smooth(0.12, 0.83, light.value.w),
  market: () => 1 - smooth(0.31, 0.77, light.value.w + light.value.z),
  repair: () => smooth(0.29, 0.77, light.value.y + light.value.x),
  yard: () => smooth(0.12, 0.87, light.value.y + light.value.x * 0.52),
}

export const castShader = `
  uniform bool joint;
  uniform float working;
`

// Coordinates below are at twice the source resolution in each local region.
// A joint carries its own rigid pieces and its children's rotation axes.
export function rig(site, base) {
  const source = site.obj.material
  const original = source.uniforms.pigment.value
  const tex = original.image
  // Bake the wall and clothing under each moving part before mipmapping.
  // A filtered colour can't reliably distinguish dark paint from open air.
  const backing = document.createElement('canvas')
  backing.width = tex.width
  backing.height = tex.height
  const ctx = backing.getContext('2d')
  ctx.drawImage(tex, 0, 0)
  ctx.scale(tex.width / 2172, tex.height / 724)
  const plate = new T.CanvasTexture(backing)
  plate.premultiplyAlpha = true
  plate.anisotropy = original.anisotropy
  const material = source.clone()
  material.vertexShader = `
    centroid varying vec2 st;
    varying vec2 scenePos;
    void main(){
      st=uv;
      vec4 p=modelMatrix*vec4(position,1.);
      scenePos=p.xy;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`
  material.uniforms = {...source.uniforms, joint: {value: true}}
  source.uniforms.pigment = {value: plate}
  material.forceSinglePass = true
  const root = new T.Group()
  root.scale.set(0.5, -0.5, 0.5)
  root.position.y = base
  site.group.add(root)
  let order = site.obj.renderOrder
  function region(left, top) {
    function piece(parent, x, y, outline, fill) {
      const points = []
      ctx.beginPath()
      for (let n = 0; n < outline.length; n += 2) {
        const u = outline[n],
          v = outline[n + 1]
        points.push(new T.Vector2(u - x, v - y))
        ctx.lineTo(left + u * 0.5, top + v * 0.5)
      }
      ctx.closePath()
      // Only the free arm and the motor have open air behind them.
      if (fill !== undefined) {
        ctx.globalCompositeOperation = fill === null ? 'destination-out' : 'source-atop'
        ctx.fillStyle = fill ?? 'black'
        ctx.fill()
        ctx.strokeStyle = ctx.fillStyle
        ctx.lineWidth = 1.2
        ctx.stroke()
      }
      const shape = new T.Shape(points)
      const geometry = new T.ShapeGeometry(shape)
      const {position, uv} = geometry.attributes
      for (let i = 0; i < position.count; i++) {
        uv.setXY(i, (left + (position.getX(i) + x) * 0.5) / 2172, 1 - (top + (position.getY(i) + y) * 0.5) / 724)
      }
      const joint = new T.Group()
      joint.position.set(left * 2 + x - parent.userData.u, top * 2 + y - parent.userData.v, 1)
      joint.userData = {u: left * 2 + x, v: top * 2 + y}
      const mesh = new T.Mesh(geometry, material)
      order += 0.003
      mesh.renderOrder = order
      mesh.frustumCulled = false
      joint.add(mesh)
      parent.add(joint)
      return joint
    }
    return piece
  }
  root.userData = {u: 0, v: 0}
  return {root, region}
}

// The near arm stays on the tiller while the free hand comes up to cast food.
export function helmsman(site, base) {
  const {root, region} = rig(site, base)
  // Extend just the painted tube along its axis. The coupling, hub and
  // blades retain their original proportions as the whole assembly pivots.
  const stern = region(0, 421)
  const shaft = stern(root, 356, 121, [132, 158, 351, 105, 370, 135, 141, 193], null)
  const prop = stern(
    shaft,
    64,
    201,
    [4, 96, 85, 96, 84, 169, 153, 152, 161, 190, 108, 209, 109, 234, 82, 241, 80, 302, 4, 302],
    null
  )
  const axis = prop.position.clone().setZ(0).normalize()
  const extension = 1060
  const tube = shaft.children[0].geometry.attributes.position
  for (let i = 0; i < tube.count; i++) {
    if (tube.getX(i) < -100) {
      tube.setXY(i, tube.getX(i) + axis.x * extension, tube.getY(i) + axis.y * extension)
    }
  }
  prop.position.addScaledVector(axis, extension)
  const length = Math.hypot(prop.position.x, prop.position.y)
  const rest = Math.atan2(axis.y, -axis.x)
  const aboveWater = root.position.y * 2 - shaft.position.y
  const aft = site.obj.geometry.parameters.width - shaft.position.x
  const part = region(210, 105)
  const look = site.obj.material.uniforms.look.value
  const upper = part(root, 565, 447, [555, 389, 587, 390, 659, 458, 760, 518, 711, 613, 603, 589, 568, 549], '#31383a')
  const outer = part(
    upper,
    718,
    559,
    [705, 531, 735, 525, 790, 548, 853, 598, 875, 655, 817, 680, 801, 634, 754, 602, 700, 600],
    null
  )
  const fingers = part(outer, 847, 642, [810, 628, 858, 616, 902, 691, 883, 779, 839, 788, 813, 752, 799, 700], null)
  const handle = part(root, 272, 753, [260, 743, 431, 677, 570, 649, 696, 656, 688, 706, 450, 714, 280, 777], '#27323b')
  const sleeve = part(
    root,
    423,
    426,
    [379, 395, 424, 375, 468, 402, 483, 555, 471, 606, 381, 677, 339, 638, 347, 568],
    '#354354'
  )
  const hand = part(
    sleeve,
    414,
    632,
    [
      366, 652, 388, 617, 442, 592, 545, 605, 600, 609, 659, 632, 682, 662, 674, 704, 649, 719, 604, 708, 568, 666, 515, 674,
      436, 680, 372, 670,
    ],
    '#30393d'
  )
  const tip = new T.Object3D()
  fingers.add(tip)
  tip.position.set(6, 106, 0)
  return {
    palm: tip,
    propeller: prop,
    pose(t, steering, throwAge, drive, pitch = 0) {
      const lowered = smooth(0, 1, drive)
      // Compensate for pitch so even the outer blade (radius 85)
      // clears the waterline when the shaft is down.
      const drop = aboveWater * cos(pitch) - aft * sin(pitch) + 94
      const angle = Math.asin(drop / length) - pitch
      shaft.rotation.z = rest - T.MathUtils.lerp(0.058, angle, lowered)
      prop.quaternion.setFromAxisAngle(axis, lowered * 1.08 * sin(t * 13))
      const casting = pulse(0, 0.43, 0.52, 1.23, throwAge)
      const draw = pulse(0, 0.19, 0.2, 0.42, throwAge)
      const check = pulse(0, 1.04, 1.95, 3.48, (t + 6) % 15.7)
      const glance = pulse(0, 1.47, 2.03, 3.86, (t + 2.1) % 12.7)
      const grip = pulse(0, 0.55, 1, 2.15, (t + 1) % 9.3)
      look.x = 0.026 * sin(t * 0.8) + 0.166 * check + 0.104 * casting - 0.058 * glance
      look.y = 0.08 * sin(t * 0.46) + 0.42 * glance - 0.22 * check
      const steer = 0.035 * sin(t * 0.65) + 0.048 * grip + 0.083 * steering - 0.068 * lowered
      handle.rotation.z = steer
      sleeve.rotation.z = -0.17 * steer + 0.007 * cos(t * 1.66)
      hand.rotation.z = 1.62 * steer
      hand.rotation.y = 0.13 * grip
      upper.rotation.z = 0.014 * sin(t * 1.19) - 0.36 * casting + 0.12 * draw
      outer.rotation.z = 0.038 * sin(t * 0.92) - 0.64 * casting - 0.75 * draw
      fingers.rotation.z = -0.89 * casting - 0.44 * draw + 0.067 * sin(t * 0.89)
    },
  }
}

export function kitchen(site, base) {
  const {root, region} = rig(site, base)
  const part = region(1600, 290)
  const head = part(root, 335, 139, [310, 124, 314, 56, 393, 53, 393, 148, 359, 163, 333, 153], '#373634')
  const sieve = part(
    root,
    370,
    215,
    [362, 198, 405, 203, 417, 195, 463, 193, 456, 239, 400, 239, 386, 225, 365, 224],
    '#444343'
  )
  const elbow = part(
    root,
    284,
    202,
    [270, 186, 301, 194, 337, 199, 374, 192, 391, 217, 366, 222, 339, 218, 283, 228, 268, 220],
    '#857c6d'
  )
  return function (t) {
    const lift = pulse(0.3, 1.45, 1.9, 3.4, t % 5.87)
    const stir = sin(t * 3.85) * (0.91 - 0.8 * lift)
    head.rotation.z = 0.091 * sin(0.88 * t) - 0.18 * lift
    head.rotation.y = 0.26 * sin(0.69 * t)
    sieve.rotation.z = -0.53 * lift + 0.071 * stir
    sieve.position.x = 3570 - 32 * lift
    elbow.rotation.z = -0.29 * lift + 0.11 * stir
    elbow.rotation.y = 0.22 + 0.24 * cos(3.85 * t)
  }
}

export function vendors(site, base, bar = false) {
  const {root, region} = rig(site, base)
  const a = region(490, 340),
    b = region(1190, 300),
    c = region(1490, 355)
  const heads = [
    a(root, 176, 106, [127, 40, 203, 37, 203, 98, 176, 118, 131, 109], '#354043'),
    b(root, 193, 123, [152, 56, 236, 53, 238, 115, 201, 153, 174, 134, 149, 106], '#313836'),
    c(root, 124, 111, [88, 50, 171, 49, 171, 126, 138, 130, 112, 108, 88, 102], '#323e37'),
  ]
  const arms = [
    a(root, 192, 180, [205, 155, 224, 181, 178, 194, 114, 208, 102, 185, 172, 168], '#343f3b'),
    b(root, 136, 203, [119, 201, 149, 193, 186, 217, 204, 238, 182, 247, 145, 221, 124, 216], '#473f35'),
    c(root, 140, 198, [126, 188, 171, 182, 197, 171, 213, 186, 178, 201, 138, 215], '#344033'),
  ]
  const fruit = bar ? null : b(arms[1], 192, 234, [181, 248, 189, 236, 205, 236, 215, 248, 211, 264, 189, 268, 180, 257])
  return function (t) {
    for (let i = 0; i < arms.length; i++) {
      const cycle = (t + i * 1.63) % (4.19 + i * 0.77)
      const lift = pulse(0.14, 0.88, 1.32, 2.48, cycle)
      const pick = pulse(0.67, 1.37, 1.85, 3.23, cycle)
      heads[i].rotation.z = (i === 0 ? -1 : 1) * (0.088 * sin(t * 1.65 + i) - 0.16 * lift)
      heads[i].rotation.y = 0.38 * pick
      arms[i].rotation.z = (i === 0 ? 1 : -1) * (0.44 * lift + 0.064 * sin(t * 3.48 + i))
      arms[i].rotation.y = 0.91 * pick
    }
    if (fruit) {
      fruit.visible = arms[1].rotation.z < -0.1
    }
  }
}
