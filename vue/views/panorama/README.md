# Homepage river

Set `usePanorama` to `false` in [Home.vue](../Home.vue) to restore the original
landscape, mist and floating particles. Rebuild with `npm run build`. The static
header never starts the renderer or requests the river artwork.

## Loading and controls

[Panorama.vue](Panorama.vue) shows the introduction on a muted background
and fades in the first live frame. The renderer loads as a separate Vite
chunk as soon as the header is in view. With reduced motion or data saving
enabled it waits for a click. If WebGL 2 or the initial artwork is unavailable,
the introduction remains visible. Resizing keeps the last frame on screen
until the renderer can resize and redraw in the same frame.
Scrolling the header out of sight stops drawing and mutes audio. Leaving the
homepage cancels outstanding requests and releases the WebGL and audio resources.

Click the header or focus it and press Enter to hide the introduction. Click
the sky or press Escape to bring it back. In fullscreen, exit fullscreen first.
The shortcuts only apply while exploring with focus inside the panorama.

| Input | Action |
| --- | --- |
| Arrows or WASD | Steer. Drift resumes after 30 seconds of inactivity. |
| G | Toggle Drift. An explicit stop lasts until steering or restarting Drift. |
| C or T | Step through Sunrise, Day, Sunset, Night and Cycle. |
| Water click or F | Feed fish. |
| I, M, H | Toggle help, sound or the toolbar, respectively. |
| Space, R | Pause or resume, or return to the noodle shop. |

## Artwork

The production files are self-contained here. The site has no dependency on
the standalone studies. Keep images in `art/` and import them by URL in
[river.js](river.js) so Vite fingerprints them individually. Each stop registers
its artwork and setup with `approach`. [scene.js](scene.js) requests nearby
layers using their parallax and wrap distance. Shared paintings load once per
mount. The boat, mountains and fields are always needed.

The smaller WebP files preserve the original UV layout. Positions, rigging and
waterlines use the original painting dimensions, usually 2172 × 724. Record
exceptions in the `sizes` table in [scene.js](scene.js). The WebP dimensions
can change without moving the animation pivots. Check the result at header
size and in fullscreen, including the reflections and moving figures.
