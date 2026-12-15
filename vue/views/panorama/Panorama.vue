<template>
  <div ref='panel' class='river' @keydown='onKey' @keyup='scene?.keys.delete($event.code)'
       @focusout='scene?.keys.clear()' @pointermove='reveal'>
    <canvas v-if='!unavailable' ref='canvas' :class='{ready}' tabindex='0' role='button' :aria-pressed='exploring'
            :aria-label='exploring ? "Tap water to feed fish. Click the sky or press Escape to return." : "Explore the river"'
            @click='onClick' @webglcontextlost='fallback'/>
    <div v-if='exploring && ready' class='tools' :class='{quiet: quiet && !info}' @focusin='reveal' @click='focusRiver'>
      <button title='Info (I)' aria-label='Info' aria-controls='river-help' :aria-expanded='info' @click='toggleInfo'>
        <i class='mdi mdi-information-outline'/>
      </button>
      <button title='Sound (M)' aria-label='Sound' :aria-pressed='state.sound' @click='scene.sound()'>
        <i class='mdi' :class='state.sound ? "mdi-volume-high" : "mdi-volume-off"'/>
      </button>
      <button v-if='canExpand' title='Fullscreen' aria-label='Fullscreen' :aria-pressed='fullscreen' @click='expand'>
        <i class='mdi' :class='fullscreen ? "mdi-fullscreen-exit" : "mdi-fullscreen"'/>
      </button>
      <div v-show='info' id='river-help'>
        <div>Change time <small>{{state.mode}}</small><kbd>C</kbd></div>
        <div>Toggle drift <small>{{state.drift ? 'On' : 'Off'}}</small><kbd>G</kbd></div>
        <div>Steer <kbd>← ↑ ↓ →</kbd></div>
        <div>Feed fish <small>Tap water or</small><kbd>F</kbd></div>
        <div>Pause / resume <kbd>Space</kbd></div>
        <div>Return to start <kbd>R</kbd></div>
        <div>Show introduction <kbd>Esc</kbd></div>
      </div>
    </div>
  </div>
</template>

<script setup>
  import {onMounted, onBeforeUnmount, reactive, ref, useTemplateRef, watch} from 'vue'

  const exploring = defineModel('exploring', {type:Boolean})
  const canvas = useTemplateRef('canvas')
  const panel = useTemplateRef('panel')
  const state = reactive({exploring, mode:'cycle', drift:true, sound:false, paused:false})
  const ready = ref(false)
  const unavailable = ref(false)
  const fullscreen = ref(false)
  const canExpand = document.fullscreenEnabled
  const info = ref(false)
  const quiet = ref(false)
  const controller = new AbortController()
  const {signal} = controller
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const saveData = navigator.connection?.saveData
  let scene, observer, fadeTimer, inView = false, loading = false, exploreOnReady = false

  // Start as soon as the header is visible. Keep the introduction in place
  // until the river has drawn its first frame, even on a slow connection.
  onMounted(function() {
    observer = new IntersectionObserver(function([entry]) {
      inView = entry.isIntersecting
      updateVisibility()
    })
    observer.observe(panel.value)
    document.addEventListener('visibilitychange', updateVisibility, {signal})
    reduced.addEventListener('change', updateVisibility, {signal})
    window.addEventListener('blur', () => scene?.keys.clear(), {signal})
    document.addEventListener('fullscreenchange', function() {
      fullscreen.value = document.fullscreenElement === panel.value
      reveal()
    }, {signal})
  })
  onBeforeUnmount(function() {
    observer.disconnect()
    clearTimeout(fadeTimer)
    controller.abort()
  })
  watch([ready, exploring], function() {
    if (!exploring.value) {
      info.value = false
      scene?.keys.clear()
      if (state.sound) { scene?.sound() }
    }
    updateVisibility()
    reveal()
  })
  function updateVisibility() {
    const active = inView && !document.hidden && (exploring.value || !(saveData || reduced.matches))
    scene?.setActive(active)
    if (active && !loading) { load() }
  }
  async function load() {
    if (loading || signal.aborted) { return }
    loading = true
    try {
      if (!canvas.value.getContext('webgl2', {antialias:true})) {
        fallback()
        return
      }
      const {createScene} = await import('./scene')
      if (signal.aborted) { return }
      scene = createScene(canvas.value, state, signal)
      await scene.start()
      if (signal.aborted) { return }
      ready.value = true
      exploring.value = exploreOnReady
    } catch (error) {
      if (!signal.aborted) {
        console.warn('River panorama unavailable', error)
        fallback()
      }
    }
  }
  function fallback() {
    ready.value = false
    unavailable.value = true
    exploring.value = false
    controller.abort()
    scene = null
    if (fullscreen.value) { document.exitFullscreen() }
  }
  function reveal() {
    if (!exploring.value) { return }
    quiet.value = false
    clearTimeout(fadeTimer)
    fadeTimer = setTimeout(() => quiet.value = true, 4600)
  }
  function toggleInfo() {
    info.value = !info.value
    reveal()
  }
  function expand() {
    if (fullscreen.value) { document.exitFullscreen() }
    else { panel.value.requestFullscreen() }
  }
  function focusRiver(event) {
    if (event.detail) { canvas.value.focus({preventScroll:true}) }
    reveal()
  }
  function toggle() {
    if (!ready.value) {
      exploreOnReady = true
      load()
      return
    }
    exploring.value = !exploring.value
  }
  function onClick(event) {
    canvas.value.focus({preventScroll:true})
    if (info.value) {
      toggleInfo()
      return
    }
    if (exploring.value && ready.value) {
      const {width, height} = canvas.value.getBoundingClientRect()
      if (scene.feed(event.offsetX / width, event.offsetY / height) || fullscreen.value) { return }
    }
    toggle()
  }
  // Handle keys only inside the active panorama. Normal page scrolling,
  // text fields and the navigation keep their own shortcuts.
  function onKey(event) {
    if (!inView || event.metaKey || event.ctrlKey || event.altKey) { return }
    const code = event.code
    if (code === 'Escape') { exploreOnReady = false }
    if (event.target === canvas.value && (code === 'Enter' || (!exploring.value && code === 'Space'))) {
      event.preventDefault()
      if (!event.repeat && !fullscreen.value) { toggle() }
      return
    }
    if (!exploring.value) { return }
    if (code === 'Escape') {
      if (info.value) { toggleInfo() }
      else if (!fullscreen.value) { toggle() }
      return
    }
    if (!ready.value) { return }
    if (code.startsWith('Arrow') || ['KeyW','KeyA','KeyS','KeyD'].includes(code)) {
      event.preventDefault()
      scene.keys.add(code)
      if (state.paused) { scene.pause() }
    }
    if (event.repeat) { return }
    if (code === 'KeyI') { toggleInfo() }
    if (code === 'KeyM') { scene.sound() }
    if (code === 'KeyF') { scene.feed() }
    if (code === 'KeyC' || code === 'KeyT') { scene.nextTime() }
    if (code === 'KeyG') { scene.drift(!state.drift) }
    if (code === 'KeyR') { scene.reset() }
    if (code === 'KeyH') {
      info.value = false
      quiet.value = !quiet.value
    }
    if (code === 'Space' && event.target === canvas.value) {
      event.preventDefault()
      scene.pause()
    }
    scene.requestDraw()
  }
</script>

<style scoped>
  .river, canvas { position:absolute; inset:0; width:100%; height:100%; }
  .river::after {
    content:''; position:absolute; inset:0; pointer-events:none;
    background:radial-gradient(ellipse, transparent 43%, #06121920 70%, #0612194d 86%, #06121985);
  }
  canvas { opacity:0; cursor:pointer; border:0; transition:opacity .65s ease; }
  canvas.ready { opacity:1; }
  canvas:focus-visible { outline:2px solid #ffce87; outline-offset:-4px; }
  .tools, #river-help {
    position:absolute; color:#fff8e6; background:#0c2430c9; backdrop-filter:blur(14px);
    border:1px solid #f1f5e82e; box-shadow:0 4px 20px #081a2219;
  }
  .tools {
    display:flex; gap:3px; padding:5px; border-radius:40px; top:16px; right:16px; z-index:1;
    transition:opacity .6s;
  }
  .tools.quiet:not(:focus-within) { opacity:0; pointer-events:none; }
  .tools button {
    color:inherit; background:none; border:0; cursor:pointer; border-radius:50%; padding:0;
    width:36px; height:36px; display:grid; place-items:center; font-size:20px; text-decoration:none;
  }
  .tools button:is(:hover,:focus-visible) { background:#e6f4f020; }
  .tools button:focus-visible { outline:2px solid #ffce87; }
  .tools button[aria-pressed=true], .tools button[aria-expanded=true] { color:#ffce87; }
  #river-help {
    box-sizing:border-box; top:calc(100% + 8px); right:0; padding:10px 15px; border-radius:16px;
    width:min(244px,100cqw - 32px); max-height:calc(100dvh - 88px); overflow:auto;
    font:13px/1.4 var(--fontfamily-article); background:#0c2430dd;
  }
  #river-help div { display:flex; align-items:center; gap:6px; min-height:31px; }
  #river-help small { color:#ffda9f; font-size:12px; margin-left:auto; }
  #river-help div:first-child small { text-transform:capitalize; }
  #river-help kbd {
    font:500 12px/20px system-ui; text-align:center; min-width:12px; padding:0 5px;
    border-radius:5px; background:#e6f4f012; border:1px solid #f1f5e838;
  }
  #river-help kbd:first-child { margin-left:auto; }
  @media (prefers-reduced-motion: reduce) {
    canvas, .tools { transition:none; }
  }
</style>
