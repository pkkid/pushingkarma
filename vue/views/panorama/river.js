import * as T from 'three'
import {laundry, dryingRack} from './silk.js'
import valley from './art/ridges.webp'
import noodles from './art/noodles.webp'
import yard from './art/yard.webp'
import market from './art/market.webp'
import grove from './art/grove.webp'
import verge from './art/verge.webp'
import bank from './art/bank.webp'
import fields from './art/fields.webp'
import sampan from './art/skiff.webp'
import willow from './art/awn.webp'
import thicket from './art/thicket.webp'
import lotus from './art/lotus.webp'
import lotusIvory from './art/lotus-ivory.webp'
import lotusBuds from './art/lotus-buds.webp'
import lotusRose from './art/lotus-rose.webp'
import reeds from './art/reeds.webp'
import reedsSparse from './art/reeds-sparse.webp'
import reedsUpright from './art/reeds-upright.webp'
import hyacinthBend from './art/hyacinth-bend.webp'
import hyacinthEddy from './art/hyacinth-eddy.webp'
import hyacinthIslets from './art/hyacinth-islets.webp'
import hyacinthRibbon from './art/hyacinth-ribbon.webp'
import hyacinthShoal from './art/hyacinth-shoal.webp'
import bamboo from './art/bamboo.webp'
import {kitchen, vendors, workHours} from './cast.js'
import {shoreRocks, shutters} from './details.js'
import dragon from './art/dragon-basking.webp'
import sitter from './art/break.webp'
import grip from './art/break-left.webp'
import {mill, hands, komodo, workshopBreak} from './riverside.js'
import life from './art/river-life.webp'
import closed from './art/closed.webp'
import bar from './art/tea.webp'
import wheel from './art/wheel.webp'
import indigo from './art/workshop.webp'
import cotton from './art/indigo.webp'
import farm from './art/farm.webp'
import boats from './art/boats.webp'
import {light} from './daylight.js'

export const riverArt = {
  sitter,
  grip,
  dragon,
  indigo,
  cotton,
  wheel,
  life,
  closed,
  bar,
  boats,
  farm,
  noodles,
  yard,
  market,
  bank,
  grove,
  verge,
  valley,
  fields,
  sampan,
  willow,
  thicket,
  bamboo,
  lotus,
  lotusIvory,
  lotusBuds,
  lotusRose,
  reeds,
  reedsSparse,
  reedsUpright,
  hyacinthBend,
  hyacinthEddy,
  hyacinthIslets,
  hyacinthRibbon,
  hyacinthShoal,
}
export const shorelines = {
  indigo: 709,
  closed: 681,
  bar: 713,
  farm: 682,
  boats: 666,
  grove: 950,
  verge: 695,
  noodles: 681,
  yard: 682,
  market: 713,
  bank: 705,
  fields: 668,
  thicket: 683,
  sampan: 615,
  willow: 724,
  lotusIvory: 626,
  lotusBuds: 656,
  lotusRose: 638,
  reedsSparse: 674,
  reedsUpright: 688,
  hyacinthBend: 423,
  hyacinthEddy: 414,
  hyacinthIslets: 502,
  hyacinthRibbon: 454,
  hyacinthShoal: 396,
}

// Broad mats lie flat on the current. Their apparent depth contracts
// toward the far shore. Leave open water in front of the landings.
function hyacinths(plantLayer) {
  const beds = [
    ['hyacinthIslets', 185, -111, 724, 103, true],
    ['hyacinthBend', 1335, -108, 787, 86, true],
    ['hyacinthRibbon', 2890, -112, 790, 94],
    ['hyacinthShoal', 4390, -115, 588, 86],
    ['hyacinthIslets', 4770, -102, 398, 65, true],
    ['hyacinthEddy', 6440, -110, 728, 91],
    ['hyacinthIslets', 7895, -109, 728, 108],
    ['hyacinthBend', 8770, -106, 648, 81],
    ['hyacinthRibbon', 10124, -104, 917, 97, true],
    // Foreground groups pass in the gaps between reeds and lotus pads.
    ['hyacinthShoal', 1620, -442, 1100, 206, true],
    ['hyacinthEddy', 5117, -434, 950, 184, true],
    ['hyacinthBend', 8863, -446, 1090, 199],
    ['hyacinthRibbon', 11664, -431, 986, 209],
    ['hyacinthIslets', 15415, -423, 1040, 227, true],
  ]
  for (const [name, x, y, width, height, flip] of beds) {
    const near = y < -300
    plantLayer(name, x, y, width, near ? 0.025 : 0.095, near ? 46 : 20, flip, function (bed) {
      bed.group.scale.y = height / 724
      bed.obj.material.uniforms.shade.value = near ? 0.86 : 0.97
      bed.obj.material.uniforms.swell = {value: x * 0.017}
    })
  }
}

// Position, painting, width and optional mirroring. Divide by parallax
// to keep matching patches apart across both banks and the loop seam.
export const farPlants = [
  [-699, 'lotusIvory', 126],
  [-374, 'reeds', 131],
  [655, 'lotus', 159],
  [1845, 'lotusBuds', 130],
  [2257, 'reedsSparse', 118],
  [3410, 'lotusRose', 168],
  [5070, 'lotus', 103],
  [5354, 'reedsUpright', 147],
  [5955, 'lotusRose', 145],
  [7340, 'lotus', 129],
  [8350, 'reedsUpright', 120],
  [9530, 'lotusRose', 181],
  [10688, 'lotusBuds', 109],
]
export const nearPlants = [
  [-859, 'reedsUpright', 355],
  [792, 'lotusRose', 468, true],
  [2420, 'reeds', 415],
  [3226, 'reedsUpright', 396, true],
  [4380, 'lotusIvory', 452],
  [5840, 'reeds', 422, true],
  [7210, 'reedsSparse', 351],
  [8050, 'lotusBuds', 465, true],
  [9640, 'reeds', 393],
  [10950, 'reedsSparse', 366, true],
  [12390, 'lotusIvory', 391, true],
  [13760, 'reeds', 436, true],
  [14698, 'reedsSparse', 338],
  [16210, 'lotus', 460, true],
]
export const buildings = ['indigo', 'boats', 'farm', 'bar', 'closed', 'noodles', 'yard', 'market']
export const breeze = {
  indigo: 'smoothstep(.73,.93,uv.y)+smoothstep(.47,.81,uv.y)*(1.-smoothstep(.03,.11,uv.x)+smoothstep(.94,.99,uv.x))',
  boats: '(1.-smoothstep(.12,.28,uv.x)+smoothstep(.83,.91,uv.x))*smoothstep(.28,.81,uv.y)',
  farm: 'smoothstep(.19,.86,uv.y)*(1.-smoothstep(.66,.73,uv.x))',
  grove: 'smoothstep(.12,.9,uv.y)',
  verge: 'smoothstep(.26,.86,uv.y)',
  bank: 'smoothstep(.14,.79,uv.y)*(.54+.46*smoothstep(.17,.28,uv.x))',
  fields: 'smoothstep(.22,.65,uv.y)*(1.-smoothstep(.7,.82,uv.x))',
  thicket: 'smoothstep(.05,.8,uv.y)',
  noodles: '(1.-smoothstep(.37,.425,uv.x)+smoothstep(.953,.988,uv.x))*smoothstep(.19,.76,uv.y)',
  yard: '(1.-smoothstep(.212,.29,uv.x)+smoothstep(.78,.84,uv.x))*smoothstep(.28,.83,uv.y)',
  market: 'smoothstep(.84,.91,uv.x)*smoothstep(.43,.91,uv.y)',
  sampan: '0.',
}

breeze.closed = breeze.noodles
breeze.bar = breeze.market

// Coordinates on each illustration are measured from its top left.
// The same bulbs illuminate the timber and the mirrored shoreline.
const bulbs = {
  indigo: [
    [535, 336],
    [933, 350],
  ],
  boats: [
    [990, 333],
    [1175, 300],
    [1350, 323],
    [1510, 323],
  ],
  bar: [
    [506, 344],
    [1213, 323],
    [1722, 344],
  ],
  noodles: [
    [1355, 350],
    [1670, 302],
    [1844, 298],
  ],
  market: [
    [504, 345],
    [1216, 315],
    [1720, 341],
  ],
  yard: [
    [978, 140],
    [1537, 264],
  ],
  sampan: [[2129, 462]],
}
export function spill(name) {
  if (!bulbs[name]) {
    return '0.'
  }
  return (
    (name === 'bar' ? '.64*(' : '(') + bulbs[name].map(([x, y]) => 'pool(st,vec2(' + x + '.,' + y + '.))').join('+') + ')'
  )
}

export function riverbank({layer, scenery, plantLayer, loop, smoke, glow, art, sites, textures, approach}) {
  hyacinths(plantLayer)
  // Fields extend unbroken behind the closer bends. Each section
  // overlaps the next, including the seam where the route loops.
  const spacing = (loop * 0.71) / 10
  for (let i = 0; i < 10; i++) {
    const meadow = layer('fields', i * spacing + 292, -19, spacing + 150, 0.71, 0.49, 4 + i * 0.1, loop * 0.71, i === 2)
    meadow.group.scale.y *= 0.64 + 0.11 * Math.sin(i * 9)
  }
  scenery('grove', 5090, -95, 583, 1, 0.06, 18.4)
  scenery('grove', 6306, -78, 418, 1, 0.103, 12.7)
  scenery('thicket', 6250, -92, 539, 1, 0.064, 19, true)
  scenery('grove', 6778, -90, 506, 1, 0.061, 19, true)
  scenery('thicket', 8120, -91, 472, 1, 0.08, 19)
  scenery('thicket', 8598, -91, 468, 1, 0.068, 19, true)
  scenery('grove', 9965, -92, 500, 1, 0.073, 18.5)
  scenery('verge', 10216, -61, 987, 1, 0.121, 12)
  scenery('verge', 8510, -64, 945, 1, 0.117, 12, true)
  scenery('verge', 1100, -62, 1250, 1, 0.085, 12, true)
  scenery('grove', 1630, -88, 573, 1, 0.05, 18.4, true)
  scenery('grove', 2944, -95, 777, 1, 0.05, 18.5)
  scenery('verge', 4630, -65, 1770, 1, 0.19, 11)
  for (const [x, y, w, flip] of [
    [-1160, -88, 523, false],
    [109, -86, 366, true],
    [552, -59, 293, false],
    [1570, -88, 560, true],
    [3014, -96, 455, true],
    [4380, -94, 502, false],
  ]) {
    scenery('thicket', x, y, w, 1, 0.064, 19, flip)
  }
  // Each stop owns its extra textures and animation. Its artwork is
  // requested only when the boat is within sight or approaching it.
  const animations = []
  function building(name, x, y, width, fog, order, soundOffset) {
    const site = layer(name, x, y, width, 1, fog, order, loop)
    site.soundOffset = soundOffset
    sites.push(site)
    for (const [u, v] of bulbs[name] || []) {
      for (const [size, power] of [
        [55, 0.98],
        [320, 0.26],
      ]) {
        const bulb = glow(site.group, u, shorelines[name] - v, size, 18, power)
        animations.push(function () {
          const open = name === 'noodles' ? workHours.noodles() : name === 'market' ? 0.72 + 0.28 * workHours.market() : 1
          bulb.material.uniforms.power.value = power * open
        })
      }
    }
    return site
  }
  function towels(site, x, y, size) {
    const line = new T.Group()
    line.scale.setScalar(size)
    line.position.set(x - 386 * size, y - 362 * size, 0)
    site.group.add(line)
    return laundry(line, 17.3, light, site.name === 'yard')
  }
  approach([-555], ['noodles', 'closed'], function (x) {
    const shop = building('noodles', x, -83, 1280, 0.042, 17, 330)
    const cook = kitchen(shop, 681)
    const blinds = art(shop.group, 'closed', 17.1, 0.042)
    const steam = smoke(shop.group, 1787, 273, 17.2)
    const dry = towels(shop, 497, 356, 1.126)
    animations.push(function (t) {
      if (!shop.anchor.visible) {
        return
      }
      const serving = workHours.noodles()
      blinds.material.uniforms.opacity.value = 1 - serving
      shop.obj.material.uniforms.working.value = serving
      steam.material.uniforms.activity.value = serving
      cook(t)
      dry(t)
    })
  })
  approach([2190], ['market', 'bar'], function (x) {
    const stalls = building('market', x, -84, 1320, 0.056, 15, 0)
    const sort = vendors(stalls, 713)
    const night = art(stalls.group, 'bar', 15.1, 0.056)
    const drinks = vendors({group: stalls.group, obj: night}, 713, true)
    animations.push(function (t) {
      if (!stalls.anchor.visible) {
        return
      }
      const produce = workHours.market()
      night.material.uniforms.opacity.value = 1 - produce
      stalls.obj.material.uniforms.working.value = produce
      sort(t)
      drinks(t)
    })
  })
  approach([3700], ['yard', 'dragon'], function (x) {
    shoreRocks(textures.yard, shorelines.yard)
    const home = building('yard', x, -88, 1340, 0.056, 16, 72)
    const windows = shutters(home)
    const bask = komodo(home, textures.dragon, shorelines.yard)
    const dry = towels(home, 1620, 370, 0.58)
    animations.push(function (t) {
      if (!home.anchor.visible) {
        return
      }
      home.obj.material.uniforms.working.value = workHours.yard()
      windows(t)
      bask(t)
      dry(t)
    })
  })
  approach([4670], ['bank'], x => layer('bank', x, -74, 1026, 1, 0.11, 12, loop))
  approach([5660, 7420], ['boats', 'farm', 'wheel', 'life'], function (x, y) {
    const repair = building('boats', x, -87, 1290, 0.058, 14, 24)
    const farm = building('farm', y, -82, 1410, 0.071, 13, -255)
    animations.push(mill(farm, textures), hands(farm, repair, textures))
  })
  approach([9230], ['indigo', 'sitter', 'grip', 'cotton'], function (x) {
    const dye = building('indigo', x, -85, 1400, 0.064, 14, -265)
    const relax = workshopBreak(dye, textures, shorelines.indigo)
    const dry = dryingRack(dye, textures.cotton, shorelines.indigo)
    const vat = smoke(dye.group, 752, 709 - 451, 14.4)
    vat.scale.set(0.64, 0.68, 1)
    vat.position.y = 709 - 451 + 162 * 0.68
    animations.push(function (t) {
      if (!dye.anchor.visible) {
        return
      }
      vat.material.uniforms.activity.value = 0.88 * (1 - light.value.w)
      dry(t)
      relax(t)
    })
  })
  return function (t) {
    for (const animate of animations) {
      animate(t)
    }
  }
}
