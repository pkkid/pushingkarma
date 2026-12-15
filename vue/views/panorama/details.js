import * as T from 'three'
import {workHours} from './cast.js'

// Extend the outcrop with stones from other parts of this same bank.
// Compose once so the wet edges, shadows and reflection follow the shore.
export function shoreRocks(texture, waterline) {
  const art = texture.image
  const bank = document.createElement('canvas')
  bank.width = art.width
  bank.height = art.height
  const ctx = bank.getContext('2d')
  ctx.drawImage(art, 0, 0)
  ctx.scale(art.width / 2172, art.height / 724)
  function stone(x, depth, sx, sy, outline) {
    ctx.save()
    ctx.translate(x, waterline + depth)
    ctx.scale(sx, sy)
    ctx.translate(-outline[0], -waterline)
    ctx.beginPath()
    for (let i = 0; i < outline.length; i += 2) {
      ctx.lineTo(outline[i], outline[i + 1])
    }
    ctx.closePath()
    ctx.shadowColor = 'rgba(17,26,21,.58)'
    ctx.shadowBlur = 5
    ctx.shadowOffsetY = 3
    ctx.fill()
    ctx.clip()
    ctx.drawImage(art, 0, 0, 2172, 724)
    ctx.restore()
  }
  // Leave small pockets of mud between the clusters. The lower stones
  // overlap the foot of the broad slab where the dragon rests.
  stone(
    919,
    2,
    -1.06,
    1.14,
    [2040, 684, 2039, 663, 2045, 654, 2058, 649, 2078, 650, 2094, 646, 2109, 656, 2116, 665, 2122, 684]
  )
  stone(795, 5, 0.78, 0.7, [1, 684, 6, 670, 17, 660, 37, 653, 54, 655, 71, 660, 84, 670, 92, 684])
  stone(785, 2, -0.64, 0.72, [154, 684, 159, 678, 177, 670, 188, 671, 204, 680, 207, 684])
  stone(891, 3, 0.62, 0.7, [1695, 684, 1705, 674, 1726, 661, 1741, 657, 1754, 659, 1775, 669, 1794, 684])
  stone(1003, 6, 0.81, 0.74, [1567, 684, 1569, 670, 1586, 663, 1601, 665, 1619, 672, 1639, 675, 1651, 684])
  stone(
    1221,
    6,
    -0.71,
    0.82,
    [1865, 684, 1862, 658, 1876, 648, 1896, 644, 1916, 650, 1938, 646, 1953, 655, 1959, 669, 1954, 684]
  )
  texture.image = bank
  texture.needsUpdate = true
}

export function shutters(site) {
  const panels = []
  for (const [x, y, w, h] of [
    [794, 149, 121, 85],
    [1096, 147, 119, 85],
  ]) {
    for (const side of [-1, 1]) {
      const geometry = new T.PlaneGeometry(w / 2, h)
      geometry.translate((-side * w) / 4, 0, 0)
      const uv = geometry.attributes.uv
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (x + (side === 1 ? w / 2 : 0) + (uv.getX(i) * w) / 2) / 2172, 1 - (y + h * (1 - uv.getY(i))) / 724)
      }
      const mat = site.obj.material.clone()
      mat.uniforms = {...site.obj.material.uniforms, panel: {value: true}, shade: {value: 1}}
      mat.vertexShader =
        'centroid varying vec2 st; varying vec2 scenePos;void main(){st=uv;scenePos=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
      const panel = new T.Mesh(geometry, mat)
      panel.position.set(x + (side === 1 ? w : 0), 682 - y - h / 2, 4)
      panel.renderOrder = 16.3
      site.group.add(panel)
      panels.push({panel, side, x})
    }
  }
  return function (t) {
    for (const {panel, side, x} of panels) {
      const f = T.MathUtils.smoothstep(workHours.yard(), x === 794 ? 0 : 0.18, x === 794 ? 0.83 : 1)
      const angle = f * (2.28 + 0.28 * side + 0.034 * Math.sin(t * 0.64 + x + side))
      panel.rotation.y = side * angle
      panel.material.uniforms.shade.value = 0.97 - 0.32 * Math.abs(Math.sin(angle))
    }
  }
}
