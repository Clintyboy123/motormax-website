# Motor Max Car Clinic — website design (2026-11-30)

## Brief
Premium rebuild of motormaxcc.co.za (a one-page site) using its real content, with the supplied
Mercedes-Benz S-Class W223 Brabus GLB in the hero. The car turns as you scroll and shows different angles.

Audience: car owners in Gqeberha, especially Mercedes and newer-model drivers, deciding who to trust with their car.
Success: a visitor understands "Mercedes specialists, any make, free quote, 11 Rink Street" and calls or emails.

## Idea
**"Every angle, checked."** The scroll is a mechanic's walk-around. The Brabus turns through four
inspection angles, and each angle carries the systems Motor Max repairs there:
front = under the bonnet, side = brakes & suspension, rear = gearbox & clutches, top = electrics.
One idea (the walk-around), carried with restraint: dark studio, one red accent from the logo.

## Verified content (live site, 2026-11-30)
Motor Max Car Clinic · 11 Rink Street, Central, Port Elizabeth (Gqeberha) · Tel 041 585 1116 ·
info@motormaxcc.co.za · facebook.com/MotorMaxCC · any make and model, specialise in Mercedes and newer
model cars · free quotes · 13 services (listed verbatim in `site/js/content.js`).
Not on the live site, so left as placeholders: trading hours, WhatsApp, reviews, years in business.

## Approaches considered
1. **Static HTML + three.js, scroll-scrubbed (chosen).** Brochure site, no backend needed; fastest, deploys anywhere.
2. React + Vite + R3F. Heavier tooling for the same result on a one-pager.
3. Pre-rendered Blender frame sequence (like LaFiesta). Best image quality, but ~150+ frames per breakpoint and no live lighting; the GLB was supplied for real-time use.

## System
- Colour: ink #0A0A0B, graphite surfaces, off-white text, brand red #EC1F26 (sampled from the logo) as the only accent.
- Type: Archivo Expanded (display, echoes the wide logo caps) + Instrument Sans (text).
- 8-pt spacing tokens, one section gap, 12-col grid; phone layout centred on one axis.
- Motion: cubic-bezier(0.16, 1, 0.3, 1) everywhere; hero settles in ~3 s; scroll entrances 4 s blur-into-focus; UI feedback 0.6–1.2 s.
- Model: compressed 73.6 MB → 4.8 MB (Draco geometry, WebP textures at 1024 px, light simplification).

## Builder calls (mine)
Reversed white logo generated from the PNG for the dark site; Google Maps embed for the address; mailto keeps the live site's subject line.

## Change (same day)
Clint rejected the real-time GLB look. The hero now plays a 145-frame Cycles turntable rendered from his Blender file with all its textures, lit by `pretoria_gardens_4k.exr`, on a transparent background with a shadow catcher. The three.js version is archived.
