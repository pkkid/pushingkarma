import * as T from 'three'
import {canopy} from './silk.js'
import {helmsman} from './cast.js'
import {strikes, shoal} from './fish.js'
import {wheelOrigin} from './riverside.js'
import {soundscape} from './soundscape.js'
import {wildlife} from './wildlife.js'
import {ridgeGeometry, ridgeVertex, ridgeFragment} from './ridges.js'
import {light, setLight, illuminate} from './daylight.js'
import {riverbank, riverArt, farPlants, nearPlants} from './river.js'
import {materials} from './materials.js'

const {sin, cos, PI, exp, min, max, abs} = Math
const clamp = (x, a, b) => max(a, min(b, x))
const mix = (a, b, t) => a + (b - a) * t
const tau = 2 * PI

// One instance belongs to the mounted homepage. The canvas is sized by
// its container, including when entering and leaving fullscreen.
export function createScene(canvas, state, signal) {
  const renderer = new T.WebGLRenderer({canvas, antialias: true})
  const world = new T.Scene()
  const camera = new T.OrthographicCamera(-900, 900, 550, -450, 1, 9000)
  camera.position.z = 4500
  const mirror = new T.WebGLRenderTarget(1, 1, {minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false})
  const textures = {}
  const pending = []
  let animation,
    initialized = false
  // Animation pivots and shorelines are measured on the original paintings.
  // Keep those coordinates independent of the compressed texture resolution.
  const sizes = {grove: [1536, 1024], wheel: [1536, 1024], sitter: [1536, 1024], bamboo: [1774, 887], life: [1254, 1254]}
  const downloads = new Map()
  function load(name) {
    if (!downloads.has(name)) {
      downloads.set(name, loadTexture(name))
    }
    return downloads.get(name)
  }
  async function loadTexture(name) {
    const url = riverArt[name]
    const response = await fetch(url, {signal, priority: 'low'})
    if (!response.ok) {
      throw new Error('Missing panorama texture ' + name)
    }
    const source = URL.createObjectURL(await response.blob())
    try {
      const image = new Image()
      image.src = source
      await image.decode()
      signal.throwIfAborted()
      const texture = new T.Texture(image)
      texture.userData.size = sizes[name] || [2172, 724]
      texture.premultiplyAlpha = true
      texture.anisotropy = min(4, renderer.capabilities.getMaxAnisotropy())
      texture.needsUpdate = true
      textures[name] = texture
    } finally {
      URL.revokeObjectURL(source)
    }
  }

  // Work in each layer's own scroll coordinates, including the loop seam.
  function approach(positions, names, build, parallax = 1, radius = 720) {
    pending.push({positions, names, build, parallax, radius})
  }
  function loadNearby(margin) {
    const tasks = []
    for (let i = pending.length - 1; i >= 0; i--) {
      const {positions, names, build, parallax, radius} = pending[i]
      const close = positions.some(function (x) {
        const delta = x - progress.value * parallax
        const period = loop * parallax
        return abs(delta - period * Math.round(delta / period)) < dimensions.value.x / 2 + radius + margin * parallax
      })
      if (!close) {
        continue
      }
      pending.splice(i, 1)
      tasks.push(
        Promise.all(names.map(load)).then(function () {
          if (!signal.aborted) {
            build(...positions)
            requestDraw()
          }
        })
      )
    }
    return tasks
  }

  const time = {value: 0}
  const shine = {value: 0}
  const boatPos = {value: new T.Vector2()}
  const dimensions = {value: new T.Vector2()}
  const viewOrigin = {value: new T.Vector2()}
  const wake = {value: 0}
  const progress = {value: 0}
  const reflectedPass = {value: 0}
  const common = {strikes, light, reflectedPass, time, boatPos, dimensions, viewOrigin, shine, wake, progress}
  const {layer, art, glow, smoke, lake, attach, shader, noise, base, layers} = materials(world, mirror, textures, common)
  // The wide lens tracks a continuous route. Objects on banks at different
  // distances cross the frame at different speeds, all with the same period.
  const loop = 11700
  const driftRate = 25
  // Plants sharing a bank must scroll and wrap together, including in portrait.
  function scenery(name, x, y, width, parallax, fog, order, flip, setup) {
    approach(
      [x],
      [name],
      function () {
        const item = layer(name, x, y, width, parallax, fog, order, loop * parallax, flip)
        setup?.(item)
        if (name === 'willow' || name === 'bamboo') {
          willows.add(item)
        }
        if (willows.has(item) || name.startsWith('hyacinth')) {
          unreflected.push(item)
        }
      },
      parallax,
      width * 0.57
    )
  }
  function plantLayer(name, x, y, width, fog, order, flip, setup) {
    const parallax = y < -300 ? 1.59 : 1
    scenery(name, x, y, width, parallax, fog, order, flip, setup)
  }
  const hub = new T.Vector3()
  let pilot,
    awning,
    fish,
    sounds,
    drive = 0,
    swing = 0,
    angularSpeed = 0,
    steering = 0
  const sites = []
  const willows = new Set(),
    unreflected = []
  let water, ridges, animateBank, vessel, lamp, flock
  function landscape() {
    water = lake()
    const terrain = shader(ridgeVertex, noise + ridgeFragment, {ridges: {value: textures.valley}})
    ridges = attach(world, ridgeGeometry(), terrain, 1)
    animateBank = riverbank({layer, scenery, plantLayer, loop, smoke, glow, art, sites, textures, approach})
    for (const [i, [x, name, width]] of farPlants.entries()) {
      plantLayer(name, x, -113 - (i % 3) * 9, width, 0.09, 22, i % 2 === 0)
    }
    // The lower bank floats forward, beyond the playable strip.
    for (const [i, [x, name, width, flip]] of nearPlants.entries()) {
      plantLayer(name, x, -448 + (i % 3) * 12, width, 0.02, 48, flip, function (patch) {
        patch.obj.material.uniforms.shade.value = 0.79
      })
    }
    for (const [i, x] of [-838, 1841, 3672, 5941, 7349, 9662, 11450, 13540, 14952, 16690].entries()) {
      scenery(i % 2 ? 'bamboo' : 'willow', x, 0, 848 - ((i * 223) % 268), 1.56, 0, 54, i % 2 === 1, function (twig) {
        twig.obj.material.uniforms.shade.value = 0.54
      })
    }
    // Separate rigid lantern swinging freely from the bent bow spar.
    vessel = new T.Group()
    world.add(vessel)
    const boat = new T.Group()
    vessel.add(boat)
    boat.position.x = -1086
    const cut = 'st.x>.962 && st.y>.269 && st.y<.493'
    const skiff = art(boat, 'sampan', 34, 0, 'if(' + cut + ') discard;')
    pilot = helmsman({group: boat, obj: skiff}, base.sampan)
    awning = canopy(skiff, base.sampan)
    fish = shoal(world, pilot.palm, progress, function (x, gain) {
      if (playing) {
        sounds.splash(x, gain)
      }
    })
    lamp = new T.Group()
    const x = 2129,
      y = 248
    lamp.position.set(x, y, 3)
    boat.add(lamp)
    art(lamp, 'sampan', 35, 0, 'if(!(' + cut + ')) discard;').position.set(-x, -y, 0)
    glow(lamp, 0, -95, 562, 36, 0.57)
    glow(lamp, 0, -95, 1168, 36.1, 0.14)
    flock = wildlife(world, attach, progress)
  }

  const keys = new Set()
  const down = (a, b) => keys.has(a) || keys.has(b)
  const speed = {value: 0}
  let previous = null,
    active = false
  let resumeDriftAt = Infinity
  let velocity = 0,
    forward = -218,
    across = 0,
    trim = 0,
    phase = 0
  const random = Math.random
  function drift(enabled, resume = true) {
    resumeDriftAt = Infinity
    state.drift = enabled
    if (enabled && state.paused && resume) {
      pause()
    }
  }
  function navigate(dt) {
    const horizontal = Number(down('ArrowRight', 'KeyD')) - Number(down('ArrowLeft', 'KeyA'))
    const vertical = Number(down('ArrowUp', 'KeyW')) - Number(down('ArrowDown', 'KeyS'))
    // Only steering schedules a return. Use river time so pausing also
    // pauses the countdown, and an explicit stop stays stopped.
    if (keys.size) {
      if (state.drift) {
        drift(false)
      }
      resumeDriftAt = time.value + 30
    } else if (!state.paused && time.value >= resumeDriftAt) {
      drift(true)
    }
    let pace = horizontal * 111
    if (state.drift) {
      pace = driftRate
      forward = mix(forward, -228 + 26 * sin((progress.value * tau) / 1240), 1 - exp(-dt * 0.36))
    } else {
      forward = clamp(forward + vertical * dt * 52, -328, -167)
    }
    const before = velocity
    velocity = mix(velocity, pace, 1 - exp(-dt * 1.45))
    // Damped pendulum. Integrate short steps so a reversal at low frame
    // rates gives the same kick and settling time as a normal launch.
    if (dt > 0) {
      const engaged = abs(pace) > 0 || abs(velocity) > 4 || vertical !== 0 || abs(forward - trim) > 1
      drive = mix(drive, engaged ? 1 : 0, 1 - exp(-dt * (engaged ? 4.8 : 2.7)))
      const acceleration = (velocity - before) / dt
      steering = mix(steering, clamp(acceleration * 0.009 + velocity * 0.003 + vertical * 0.74, -1, 1), 1 - exp(-dt * 4))
      const steps = Math.ceil(dt * 120),
        step = dt / steps
      const crossing = (forward - trim) * 2.2
      for (let i = 0; i < steps; i++) {
        angularSpeed -= step * (17 * sin(swing) + 2.58 * angularSpeed + 0.039 * acceleration)
        swing += step * angularSpeed
        const elapsed = step * (i + 1)
        const distance = progress.value + velocity * elapsed
        awning.step(time.value - dt + elapsed, step, distance, before + acceleration * elapsed, acceleration, crossing)
      }
      awning.pose()
    }
    progress.value += velocity * dt
    trim = mix(trim, forward, 1 - exp(-dt * 2.2))
    across = mix(across, velocity * 0.56, 1 - exp(-dt * 0.93))
    speed.value = abs(velocity) / 111
    phase += dt * (0.7 + speed.value * 0.74)
  }
  function feed(x = 0.68, y = 0.84) {
    const point = dimensions.value
      .clone()
      .multiply(new T.Vector2(x, 1 - y))
      .add(viewOrigin.value)
    if (point.y > -57) {
      return false
    }
    point.y = clamp(point.y, viewOrigin.value.y + 23, -131)
    if (abs(point.x - boatPos.value.x) < vessel.scale.x * 1100 && abs(point.y - boatPos.value.y) < 53) {
      point.y = max(viewOrigin.value.y + 24, boatPos.value.y - 63)
    }
    if (state.paused) {
      pause()
    }
    fish.cast(point, time.value)
    return true
  }
  function reset(randomStart = false) {
    drift(true, false)
    velocity = across = phase = progress.value = time.value = 0
    if (randomStart) {
      progress.value = random() * loop
    }
    setLight(state.mode, 0, true, randomStart ? random() : 0)
    drive = swing = angularSpeed = steering = 0
    awning.reset()
    fish.reset()
    trim = forward = -218
    previous = null
  }
  function pause() {
    state.paused = !state.paused
    previous = null
    updateAudio()
    requestDraw()
  }
  function nextTime() {
    const modes = ['sunrise', 'day', 'sunset', 'night', 'cycle']
    state.mode = modes[(modes.indexOf(state.mode) + 1) % modes.length]
    setLight(state.mode, time.value, state.paused)
  }
  // Sparse calls and insect trills move with the same light as the wildlife.
  let nextCall = 0,
    nextCricket = 0
  function chirp(t, pitch, finish, length, volume) {
    const note = audio.createOscillator(),
      gain = audio.createGain()
    note.frequency.setValueAtTime(pitch, t)
    note.frequency.exponentialRampToValueAtTime(finish, t + length)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + length * 0.17)
    gain.gain.exponentialRampToValueAtTime(0.000001, t + length)
    note.connect(gain).connect(output)
    note.start(t)
    note.stop(t + length + 0.02)
  }
  function riverSounds(t) {
    const {x: dawn, y: day, z: dusk, w: night} = light.value
    if (t >= nextCall) {
      nextCall = t + 3 + random() * 7 + day * 3
      const pitch = 1240 + random() * 510
      const strength = (dawn + 0.39 * day + 0.18 * dusk) * 0.023
      if (strength > 0.001) {
        chirp(t, pitch, pitch * 1.34, 0.31, strength)
        chirp(t + 0.24, pitch * 1.1, pitch * 0.74, 0.41, strength * 0.69)
        if (random() > 0.5) {
          chirp(t + 0.64, pitch * 0.76, pitch, 0.23, strength * 0.62)
        }
      }
    }
    if (t >= nextCricket) {
      nextCricket = t + 0.6 + random() * 1.8
      const strength = (night + 0.51 * dusk) * 0.009
      const pitch = 3100 + random() * 780
      if (strength > 0.001) {
        for (let i = 0; i < 4; i++) {
          chirp(t + i * 0.069, pitch, pitch * 1.04, 0.066, strength)
        }
      }
    }
  }

  // Opt-in soundscape. Filtered wind, lapping water and occasional resonant bells.
  let audio,
    output,
    waterSound,
    lastStroke = 0,
    playing = false
  function updateAudio() {
    if (!audio) {
      return
    }
    output.gain.setTargetAtTime(playing && active && !state.paused ? 0.43 : 0, audio.currentTime, 0.23)
  }
  function sound() {
    if (!audio) {
      audio = new AudioContext()
      output = audio.createGain()
      output.gain.value = 0
      output.connect(audio.destination)
      const buf = audio.createBuffer(1, audio.sampleRate * 7, audio.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < data.length; i++) {
        data[i] = random() * 2 - 1
      }
      function wind(freq, gain, swing) {
        const source = audio.createBufferSource(),
          band = audio.createBiquadFilter(),
          amp = audio.createGain()
        source.buffer = buf
        source.loop = true
        band.type = 'bandpass'
        band.frequency.value = freq
        band.Q.value = 1.65
        amp.gain.value = gain
        const drift = audio.createOscillator(),
          mod = audio.createGain()
        mod.gain.value = freq * 0.26
        drift.frequency.value = swing
        drift.connect(mod).connect(band.frequency)
        source.connect(band).connect(amp).connect(output)
        source.start(0, random() * 6)
        drift.start()
        return amp.gain
      }
      sounds = soundscape(audio, output, buf)
      wind(214, 0.099, 0.071)
      wind(1430, 0.014, 0.11)
      waterSound = wind(839, 0.017, 0.21)
    }
    playing = !playing
    if (playing) {
      audio.resume()
    }
    state.sound = playing
    updateAudio()
  }
  function ambience() {
    if (!playing || state.paused) {
      return
    }
    const t = audio.currentTime
    if (sin(phase) < 0 && lastStroke >= 0) {
      waterSound.setTargetAtTime(0.41 * (0.06 + 0.26 * speed.value), t, 0.14)
      waterSound.setTargetAtTime(0.012, t + 0.37, 0.42)
    }
    lastStroke = sin(phase)
    sounds.mix(sites)
    riverSounds(t)
  }

  let pendingSize
  function resize() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) { return }
    const ratio = min(2, devicePixelRatio, Math.sqrt(4200000 / (width * height)))
    pendingSize = {width, height, ratio}
    const aspect = width / height
    const viewHeight = max(840, min(1000, 2500 / aspect))
    dimensions.value.set(viewHeight * aspect, viewHeight)
    lastFetch = Infinity
    requestDraw()
  }
  function compose() {
    const {x: w, y: h} = dimensions.value
    const t = time.value,
      aspect = w / h
    const portrait = clamp((0.96 - aspect) * 2, 0, 1)
    const span = max(2150, w * 1.16)
    const margin = (span - w) * 0.5 - 10
    const bias = min(margin * 0.8, span * (0.033 + portrait * 0.129))
    const offset = -bias + min(136, margin - bias) * sin((progress.value * tau) / loop)
    const size = min(w * 0.84, min(455, aspect * 641) * (1 + (-218 - trim) * 0.00147))
    // Leave room for the raised propeller on narrow screens.
    const left = max(-w * 0.1, 0.76 * size - w * 0.48)
    const boatX = clamp(-min(92, w * 0.07) + across * min(1, aspect), left, w * 0.1)
    const boatY = trim + 0.82 * sin(t * 1.19) + 0.34 * cos(0.82 * t)
    boatPos.value.set(boatX, boatY)
    vessel.position.set(boatX, boatY, 0)
    vessel.scale.setScalar(size / 2172)
    vessel.rotation.z = 0.006 * sin(0.84 * t) + 0.003 * cos(t * 1.52) - 0.004 * speed.value
    lamp.rotation.z = swing + 0.033 * sin(1.23 * t) + 0.018 * sin(t * 0.79) - 0.11 * vessel.rotation.z
    const hull = water.material.uniforms.hull.value
    hull.set(size, velocity < 0 ? -1 : 1, 0, 0)
    water.material.uniforms.lamp.value.copy(lamp.localToWorld(new T.Vector3(0, -95, 0)))
    wake.value = clamp(speed.value * 1.85, 0, 1)
    const midX = 0,
      midY = 50
    viewOrigin.value.set(midX - w / 2, midY - h / 2)
    // Reserve sky above the mountains even on wide displays.
    ridges.position.x = offset
    ridges.scale.set(span, min(700, (midY + h / 2) * 1.27), 1)
    shine.value = midX + w * 0.215
    camera.left = midX - w / 2
    camera.right = midX + w / 2
    camera.top = midY + h / 2
    camera.bottom = midY - h / 2
    camera.updateProjectionMatrix()
    for (const l of layers) {
      const x = l.x - progress.value * l.parallax
      let px = x - l.period * Math.round(x / l.period)
      let py = l.baseline
      if (l.parallax === 1) {
        px += portrait * 292
      }
      if (willows.has(l)) {
        py = midY + h / 2 - l.width * (l.name === 'willow' ? 0.274 : 0.405)
        if (l.x === -838) {
          px += portrait * 434
        }
      }
      l.anchor.position.set(px, py, 0)
      l.anchor.visible = abs(px - midX) < w * 0.5 + l.width * 0.67
      if (l.name.startsWith('lotus')) {
        l.group.position.y = 1.6 * sin(t * 1.05 + l.x)
        l.anchor.rotation.z = 0.006 * sin(t * 1.29 + l.x)
      }
    }
    pilot.pose(t, steering, fish.age(t), drive, vessel.rotation.z)
    pilot.propeller.getWorldPosition(hub)
    hull.w = hub.x
    hull.z = drive * T.MathUtils.smoothstep(boatY - hub.y, -4, 2)
    fish.animate(t)
    animateBank(t)
  }
  let lastFetch = Infinity
  function frame(now) {
    animation = null
    // Resizing clears the WebGL buffer. Keep the previous frame visible
    // until we can resize and redraw both passes in the same frame.
    if (pendingSize) {
      const {width, height, ratio} = pendingSize
      pendingSize = null
      if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
        renderer.setDrawingBufferSize(width, height, ratio)
        mirror.setSize(canvas.width, canvas.height)
      }
    } else if (!state.exploring && !state.paused && previous !== null && now - previous < 32) {
      requestDraw()
      return
    }
    const dt = state.paused || previous === null ? 0 : clamp((now - previous) * 0.001, 0, 0.085)
    previous = now
    time.value += dt
    illuminate(time.value)
    navigate(dt)
    compose()
    if (pending.length && abs(progress.value - lastFetch) > 60) {
      lastFetch = progress.value
      const margin = abs(velocity) > 30 ? 760 : 310
      for (const task of loadNearby(margin)) {
        task.catch(function (error) {
          if (!signal.aborted) {
            console.warn('Could not load a river stop', error)
          }
        })
      }
    }
    ambience()
    const feeding = fish.group.visible
    fish.group.visible = false
    reflectedPass.value = 1
    water.visible = false
    for (const l of unreflected) {
      l.group.visible = false
    }
    for (const layer of layers) {
      layer.anchor.scale.y = -layer.anchor.scale.x
    }
    vessel.rotation.z *= -1
    vessel.scale.y *= -1
    flock(time.value, dimensions.value.x, true)
    renderer.setRenderTarget(mirror)
    renderer.setClearColor(0, 0)
    renderer.render(world, camera)
    for (const layer of layers) {
      layer.anchor.scale.y = layer.anchor.scale.x
    }
    for (const l of unreflected) {
      l.group.visible = true
    }
    fish.group.visible = feeding
    reflectedPass.value = 0
    water.visible = true
    vessel.rotation.z *= -1
    vessel.scale.y *= -1
    flock(time.value, dimensions.value.x, false)
    renderer.setRenderTarget(null)
    renderer.render(world, camera)
    if (!state.paused) {
      requestDraw()
    }
  }

  function requestDraw() {
    if (!animation && initialized && active) {
      animation = requestAnimationFrame(frame)
    }
  }
  function setActive(value) {
    active = value
    previous = null
    updateAudio()
    if (active) {
      requestDraw()
    } else {
      keys.clear()
      cancelAnimationFrame(animation)
      animation = null
    }
  }
  const observer = new ResizeObserver(resize)
  async function start() {
    await Promise.all(['sampan', 'valley', 'fields'].map(load))
    signal.throwIfAborted()
    wheelOrigin.value.set(-loop, 0)
    landscape()
    resize()
    reset(true)
    await Promise.all(loadNearby(225))
    signal.throwIfAborted()
    observer.observe(canvas)
    initialized = true
    frame(0)
  }
  function dispose() {
    setActive(false)
    observer.disconnect()
    audio?.close()
    const maps = new Set(Object.values(textures))
    world.traverse(function (obj) {
      obj.geometry?.dispose()
      if (!obj.material) {
        return
      }
      for (const uniform of Object.values(obj.material.uniforms || {})) {
        if (uniform.value?.isTexture) {
          maps.add(uniform.value)
        }
      }
      obj.material.dispose()
      if (obj.isInstancedMesh) {
        obj.dispose()
      }
    })
    for (const map of maps) {
      map.dispose()
    }
    mirror.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
  signal.addEventListener('abort', dispose, {once: true})
  return {start, setActive, keys, sound, feed, pause, nextTime, reset, drift, requestDraw}
}
