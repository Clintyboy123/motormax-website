# Motor Max Car Clinic — website

Static site, no build step. "Every angle, checked.": the Mercedes S-Class W223 Brabus turns as you scroll, through four inspection angles (front, side, rear, above), each carrying the services Motor Max does there.

**The car is real-time three.js** (`js/car3d.js`): the Brabus GLB, slimmed to 640k triangles, joined into one mesh per material and Draco/WebP-compressed (4.0 MB, from 74 MB), lit by the folder's `pretoria_gardens_4k.exr` HDRI (a 1k copy, rotated 240° like the render). The camera follows the exact moves of the Cycles turntable (same lens, angles and distances as `render/setup_turntable.py`), so the composition at every angle is unchanged. The GLB export drops Blender's procedural shaders, so the materials are rebuilt in code from the .blend's own values (`LOOK` in car3d.js), with reflections damped on dark trim and the cabin to stand in for the occlusion Cycles gets for free (`SHADED`). Custom shaders: metallic flakes in the paint, a soft contact shadow, and a red inspection line that sweeps the car front to back each time an angle arrives (4 s, house curve; skipped with reduced motion). The export joins the car into one mesh per material (~50 draw calls, nothing to merge at load), shaders compile without blocking (`compileAsync`), the pixel ratio is capped (1.5 phone, 2 desktop) and it only renders while something moves. Measured: ready in ~2 s, 60 fps through every glide (also with a 4x slowed CPU at phone size), 6.9 MB in total, and it never needs the frame images.

**Fallback:** until the 3D car is ready, the first rendered frame shows as a poster; the live car blurs in over it. On Data Saver or 2G, without WebGL, or if the model fails to load, the original 433-frame Cycles turntable plays instead, exactly as before (add `?frames` to the URL to see it). Scroll maps to an even turning speed that eases around each angle; tune with `FEEL` in `js/main.js`.

**Slide snapping:** inside the walk-around, one gesture (wheel notch, trackpad flick, swipe, arrow/Page keys, space) glides the car to the next angle over 4 s on the house curve, so no copy is scrolled past. Trackpad momentum is ignored, another step is allowed after 0.9 s, scrolling past the last slide glides on to the Mercedes section, and the first scroll up from there glides back to the last slide. If the page is left between slides (scrollbar drag, reload) it settles on the nearest. Tune with `SNAP` in `js/main.js`.

## Run locally
```
python3 -m http.server 5186 --directory site
```
Open http://localhost:5186 (add `?qa` for screenshot runs).

## Files
- `index.html`: markup
- `css/style.css`: tokens (colour, type scale, 8-pt spacing, motion curve) and layout
- `js/content.js`: **all copy**: contact details, the four angles, the 13 services, the 24 makes (`MAKES`)
- `assets/team/`: placeholder portraits for the team carousel (`TEAM` in content.js). Replace with real 4:5 portraits (at least 800x1000) and update the names and job titles; the carousel adjusts its length and speed to any number of people. Visitors can drag or swipe it, scroll it sideways on a trackpad, or step it with the arrows; clicking a card opens that person's profile (photo, name, role and `bio`)
- `assets/makes/*.png`: official logos of the makes on the workshop's brand board (current marks from the open car-logos-dataset), trimmed and set to one optical size on a 400x240 transparent canvas. To add a make: drop its PNG in, add it to `MAKES`, keep the count a multiple of 12 or the last row of the plate won't fill (6 / 4 / 3 across)
- `js/main.js`: the walk-around (`FRAMES.stops` = turntable frame of each angle, `PLACE` = where the car sits per layout), snapping, panels, reveals
- `js/car3d.js`: the real-time car (camera rig, materials, shaders)
- `assets/car/motormax-car.glb` + `pretoria-gardens-1k.hdr`: the web model and lighting. Rebuild from the .blend with `Blender -b render/motormax-turntable.blend --python render/export_web_glb.py` (per-material slimming is in `KEEP` at the top), then bump `?v=` on the GLB in `js/car3d.js` and `index.html`
- `assets/frames/lg|sm/0000–0432.webp` + `frames.json`: the fallback turntable (frame 0 is also the poster), each frame cropped to the car. `lg` = full 1600 px (desktop, 28 MB), `sm` = 45% (phones, 10 MB). Keep the phone set this small: 433 frames at 60% overflowed a phone's image memory and dropped to 30 fps in testing.

## Re-render the car
From the MOTORMAX folder:
```
/Applications/Blender.app/Contents/MacOS/Blender -b render/motormax-turntable.blend --python render/setup_turntable.py -a -- --save
/Applications/Blender.app/Contents/MacOS/Blender -b render/motormax-turntable.blend --python render/setup_turntable.py -s 2 -e 432 -j 3 -a -- --density 3
/Applications/Blender.app/Contents/MacOS/Blender -b render/motormax-turntable.blend --python render/setup_turntable.py -s 3 -e 432 -j 3 -a -- --density 3
python3 render/export_frames.py
```
The first command renders the 145 main frames, the next two the 288 in-betweens (thirds); the export interleaves them. Then bump `FRAMES.version` in `js/main.js`. Angles, distances and HDRI rotation are at the top of `render/setup_turntable.py`; keep the frame indexes in step with `FRAMES.stops`.
- `assets/logo-white.png`: reversed logo for the dark site, generated from `Motormax logo@300x.png`

Libraries load from CDNs at pinned versions: three.js 0.169.0 and the Draco decoder 1.5.7 (jsDelivr / gstatic), lenis 1.1.13, Google Fonts (Archivo, Instrument Sans). The first real-time attempt (Nov 2026, rejected because the GLB's materials looked wrong) is archived in `archive/2026-11-30-threejs-glb-hero`.

## Music
`assets/audio/sport-race.m4a` ("Sport Race", 1:52, AAC 160 kbps, loops) plays from the dock bottom-left (`js/music.js`). It autoplays where the browser allows; otherwise it starts on the first scroll the browser accepts: on phones the first swipe, on desktop the first click or arrow/space key (browsers never allow sound from mouse-wheel/trackpad scrolling). Until then the dock shows "Tap for music" (phones) or "Click for music" (desktop). Pausing is respected for the rest of the visit; volume is remembered (localStorage). Volume runs through Web Audio so it also works on iPhone.

## Previews
- Netlify: https://motormax-preview.netlify.app (deploy `site/` with the Netlify CLI; serves the music file and allows the Pages preview to stream it via CORS)
- GitHub Pages: https://clintyboy123.github.io/motormax-website/ (`.github/workflows/pages.yml`; adds noindex and streams the music from Netlify, because the licensed track is kept out of this public repo)
- The music file lives only on disk at `site/assets/audio/sport-race.m4a` (gitignored). For launch, host it with the site and remove the noindex header/meta.

## To confirm with the client
- Trading hours (shown as `[Trading hours to confirm]`)
- WhatsApp number: set `whatsapp` in `js/content.js` and every "Get a free quote" button opens WhatsApp with a quote message (email until then)
- Licence of the 3D car model (source and whether commercial use is allowed)
- Licence for the music track "Sport Race" (the download folder looks like Envato Elements: register the licence for this Motor Max project before launch)
- Team: names, job titles, portrait photos and a one- or two-line bio for each person (about 7)
- Confirm the makes list (taken from the brand board photo, 4 Dec 2026)
- Any reviews, years in business or photos of the workshop they want added

