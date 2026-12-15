import {workHours} from './cast.js'
import {light} from './daylight.js'

// Narrow resonances give the short transients a material signature. Every
// source has a moving stereo position, distance rolloff and high-cut filter.
export function soundscape(audio, output, noise) {
  const random = Math.random
  function channel() {
    const volume = audio.createGain()
    const filter = audio.createBiquadFilter()
    const pan = audio.createStereoPanner()
    volume.gain.value = 0
    filter.type = 'lowpass'
    volume.connect(filter).connect(pan).connect(output)
    function place(x, radius, amount) {
      const gain = amount * Math.exp(-3 * (x / radius) ** 2)
      const now = audio.currentTime
      volume.gain.setTargetAtTime(gain, now, 0.16)
      filter.frequency.setTargetAtTime(730 + 6400 * gain, now, 0.15)
      pan.pan.setTargetAtTime(Math.tanh(x / 530) * 0.84, now, 0.21)
    }
    function note(hz, length, amplitude, delay = 0, end = hz) {
      const t = audio.currentTime + delay
      const osc = audio.createOscillator(),
        env = audio.createGain()
      osc.frequency.setValueAtTime(hz, t)
      osc.frequency.exponentialRampToValueAtTime(end, t + length)
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(amplitude, t + 0.006)
      env.gain.exponentialRampToValueAtTime(0.00001, t + length)
      osc.connect(env).connect(volume)
      osc.start(t)
      osc.stop(t + length + 0.05)
    }
    function rustle(hz, length, strength, delay = 0) {
      const t = audio.currentTime + delay
      const src = audio.createBufferSource(),
        band = audio.createBiquadFilter(),
        env = audio.createGain()
      src.buffer = noise
      band.type = 'bandpass'
      band.Q.value = 1.4
      band.frequency.value = hz
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(strength, t + length * 0.16)
      env.gain.exponentialRampToValueAtTime(0.0001, t + length)
      src.connect(band).connect(env).connect(volume)
      src.start(t, random() * 4, length)
    }
    function clink(hz, gain, delay) {
      note(hz, 0.31, gain, delay)
      note(hz * 2.68, 0.17, 0.31 * gain, delay)
      rustle(2700, 0.06, 0.052, delay)
    }
    return {place, note, rustle, clink}
  }
  const sources = new Map()
  const water = channel()
  function splash(x, amount) {
    // Quiet, low water drops, with no percussive noise burst.
    water.place(x, 1520, 0.53)
    const pitch = 174 + random() * 115
    water.note(pitch, 0.17, amount * 0.025, 0, pitch * 1.38)
    if (random() < 0.48) {
      water.note(pitch * 1.56, 0.105, amount * 0.009, 0.046 + random() * 0.063, pitch * 2.1)
    }
  }
  function mix(sites) {
    const t = audio.currentTime
    for (const site of sites) {
      let src = sources.get(site)
      if (!src) {
        src = channel()
        src.next = 0
        sources.set(site, src)
      }
      const x = site.anchor.position.x + site.soundOffset
      const name = site.name
      const intensity = name === 'noodles' ? workHours.noodles() : name === 'boats' ? workHours.repair() : 1
      src.place(x, 930, intensity)
      if (name === 'boats') {
        if (site.planing && !src.planing && intensity > 0.38 && Math.abs(x) < 1000) {
          src.rustle(530, 0.54, 0.083)
          src.rustle(1760, 0.39, 0.029, 0.06)
          src.note(119, 0.13, 0.009, 0.34, 87)
        }
        src.planing = site.planing
        continue
      }
      if (Math.abs(x) > 1100 || src.next > t || intensity < 0.04) {
        continue
      }
      src.next = t + 1.8 + random() * 2.5
      if (name === 'noodles') {
        src.rustle(2350, 1.92, 0.042)
        src.clink(911, 0.025, 0.15)
        src.clink(1353, 0.014, 0.27)
        src.rustle(660, 0.75, 0.063, 0.7)
      } else if (name === 'market') {
        if (workHours.market() > 0.5) {
          src.rustle(1120, 0.76, 0.067)
          for (let i = 0; i < 4; i++) {
            src.note(225, 0.087, 0.033, 0.28 * i, 148)
            src.rustle(1800, 0.084, 0.061, 0.28 * i)
          }
        } else {
          for (let i = 0; i < 5; i++) {
            src.clink(1640 + random() * 810, 0.013, random() * 0.65)
          }
          src.rustle(1570, 1.2, 0.062, 0.36)
        }
      } else if (name === 'indigo') {
        // Cloth on the drying rack and a low ceramic ring by the vats.
        src.rustle(713, 2.6, 0.048)
        src.rustle(1786, 1.63, 0.017, 0.42)
        if (light.value.w < 0.5) {
          src.note(354, 0.73, 0.009, 0.56, 352)
          src.note(708, 0.39, 0.004, 0.58, 705)
        }
        src.next += 1.8
      } else if (name === 'yard') {
        for (const f of [511, 683, 767]) {
          src.note(f, 1.34, 0.011, random())
        }
        src.next += 3
      } else {
        src.rustle(868, 1.8, 0.08)
        src.note(370, 0.41, 0.013, 0.29, 227)
        src.rustle(1690, 0.76, 0.05, 0.88)
        src.next = t + 1.78
      }
    }
  }
  return {mix, splash}
}
