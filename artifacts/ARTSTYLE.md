# PushingKarma art direction

Start with a quiet moment on the Ping River near Tak, Thailand. Imagine a candid
35 mm photograph painted by a Studio Ghibli background artist. Keep the geometry,
wear and light of the photograph. Use fine gouache brushwork to decide what the
eye lingers on. The mood is slow, curious and restful.

![The noodle shop and canopy boat on the Ping River](panorama/ping-river.png)

Use [the original landscape](../public/static/img/backgrounds/china-2007-landscape.png)
for atmosphere and the [river paintings](panorama/art/) for materials and scale.
The [original prompts](panorama/prompts.md) record how individual layers were made.
The guidance below reflects the final edits to the scene.

## A place people use

- Look across the water from just above river level. Let one bank continue past
  the frame. Give houses a path inland, steps to a landing and a reason to be there.
- Show everyday life through specific details. A cook works behind a stockpot,
  a vendor sorts vegetables and a carpenter works inside a hull. Use the noodle
  shop, market, family home, boatyard, farm and indigo workshop as landmarks.
  Leave out temples, resort imagery, ornamental architecture and isolated islands.
- Let use leave marks. Paint sagging canvas, patched zinc, sun-bleached indigo,
  frayed lashings, crooked boards, damp soil and torn leaves. Vary the marks by
  material. Keep objects functional and people in scale with doors, tools and crops.
- Give every prop enough attention to stand up to a close look. Check hands,
  joints, the way a roof shelters a worker and the way a scoop picks up water.
  The old Komodo dragon is a playful fictional detail. It rests belly-down on
  a cluster of worn stones in daylight.

## Light, distance and color

| Layer | Treatment |
| --- | --- |
| Sky and ridges | Start with pearl-grey light. Vary the slopes and let distant blue-grey hills lose contrast, saturation and detail in mist. Leave an opening into the valley. |
| Riverbank | Use cool diffuse daylight with soft backlight from the right. Favor deep teal shadows, muted jade and olive leaves, worn indigo and faded ochre. |
| Near objects | Reserve the clearest edges and most tactile marks for the subject. A warm bulb, brass fitting or painted sign of wear can draw the eye. |
| Water | Reflect the actual bank, lights and boat. Keep vegetation low, with broken edges, clear gaps and light contact shadows. |

Keep the sky behind the mountains. The sun and moon share a fixed place and fade
through an empty interval. Carry the light change through every layer, including
ropes, clothes, people, reflections and small props. Keep a soft vignette around
the panorama even when the introduction fades away.

## Motion and continuity

- Let the boat drift slowly. Give the lantern and patched canopy a little inertia
  when speed changes. The long propeller shaft dips to drive and lifts at rest.
  Keep the driver's body connected while he steers or looks around.
- Keep trunks, posts and joints anchored. Move leaf tips, hems, ripples and hands
  with different rhythms. Let workers pause. Use occasional birds, slow sparse
  fireflies and quiet local sounds that rise as the boat passes.
- Change the activity with the hour. Close the shop blinds and shutters, change
  the market goods and let the basking dragon disappear at night. Match the
  camera and exposure across alternate paintings so the renderer can blend them.
- Vary repeated silhouettes. The banks use four lotus patches, three reed groups
  and five broad mats of hyacinths. Keep overlapping plants on the same water
  plane moving together. Fade foreground elements only near the camera.
- Show consequences in the water. A turning wheel leaves ripples. Feeding fish
  produces tiny brown crumbs, brief backs and small splashes that shrink with
  distance.

## Painting a new layer

Use the full scene above and one neighboring painting as references. A useful
starting prompt is

> A quiet documentary view of [subject and action] from a small boat on the Ping
> River near Tak. Hand-painted Japanese feature animation background in subtle
> gouache. Lifelike proportions, irregular worn materials, cool diffuse daylight
> from the right, muted blue-green shadows and a small warm accent. Keep [anchor
> points] fixed. Let [distant detail] soften into the mist.

For a cutout, specify genuine transparent gaps and the edges that must join
neighboring layers. Keep sky, water, cast reflections, lettering and borders off
isolated foreground layers. Preserve the waterline and transparent margins.
Separate moving parts with enough overlap to hide seams throughout their motion.

The [35 original PNGs](panorama/art/) match the [runtime WebPs](../vue/views/panorama/art/)
by filename stem. Most canvases are 2172 × 724. Check [scene.js](../vue/views/panorama/scene.js)
for coordinate sizes and [river.js](../vue/views/panorama/river.js) for names and
waterlines. Keep the original canvas even when the export is smaller. The indigo
cloth and bottle hand use specific crops recorded in the prompts. The hyacinth
exports have a flatter aspect ratio than their source paintings.

Review in the [live panorama](../vue/views/panorama/README.md) at header size and
fullscreen. Check all four lighting modes, resizing, drift and steering. Watch for
flickering pixels, gaps around moving heads, duplicated foliage, mismatched
reflections and bright fringes against dark water.

## Project banners and home page cards

![Project paintings cropped to the home page cards](project-paintings/cards.png)

Let each project choose its own setting. Carry over the [Sunlit studies](recent-projects/river/sunlit/)
through the brushwork, soft light, worn materials and warm Gruvbox accents against
deep teal shadows. Keep the river scenery in the panorama.

- Give each painting one clear subject. [Dalica](project-paintings/dalica.png)
  has a melting watch spilling into a photo album. [Python PlexAPI](project-paintings/python-plexapi.png)
  shows a working snippet on a terminal. [Clawd](project-paintings/claude-aitools.png)
  is a squat orange robot with chipped enamel and four feet on a workbench.
  [Vowelit's owl](project-paintings/vowelit.png) follows floating letters in a library.
- Compose a wide panorama three times as wide as it is tall. Keep the left 43%
  quiet for the project title, description and actions. Place the subject about
  70% across and 40% down. Check ear tips, clock hands, letters and punctuation
  at both banner and card size. The card crops from the right and shades the bottom.
- Save the [originals and prompts](project-paintings/prompts.md) together. Export
  the full 2172 × 724 WebP to [banners](../public/static/img/projects/banners/)
  and a 1200 × 400 copy with the same filename to [projects](../public/static/img/projects/).
  Set `artwork` in the [project registry](../vue/views/projects/projects.js).
  Use `banner` for travel photos with location credits.

Work in the repository's ignored `scratchpad/` while experimenting. Keep finished
mockups, source paintings and reusable references in `artifacts/`. The site loads
only the optimized exports.
