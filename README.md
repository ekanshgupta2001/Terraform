# Terraform — DE Project / 2026

An interactive WebGL site telling the story of a closed-loop material cycle:
discarded fabric → purified fibre → living soil. One continuous scroll:
a living dawn-field hero, then three sticky, scroll-scrubbed 3D stages —
01 Collection (curbside bins + donation centre), 02 Extraction (sort, cut,
open, wash ×2, dry, refine — no bleach, no caustics), 03 Distribution
(bagging, hauling, spreading, sprouting). Built from the Team Crimson
Claude Design prototype (Terraform Home) as a plain static site — no
framework, no build step.

## Run it

Serve the folder with a static server and open it in a browser:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

**A local server is required** — the stage worlds load three.js as ES
modules via an import map, and browsers block module scripts on `file://`.

Everything is vendored locally (three.js ×2, DRACO decoders, fonts, GLB
models), so the site works fully offline once served.

## How it works

- **Two three.js versions coexist on purpose.** The hero
  (`<terraform-home-world>`) runs on the global three.js **r128** build
  (`vendor/three.min.js` + classic r128 GLTF/DRACO loaders), self-loaded by
  its own script. The six stage worlds run on three.js **0.184 ES modules**
  (`vendor/three-0.184/…`), bootstrapped by the import map + module script in
  `index.html`, which publishes `window.__TF3` and resolves
  `window.__tf3Ready`. Do not try to unify them.
- **Scroll scrubbing.** Each `[data-tf-track]` section (600/640/760 vh) holds
  a sticky 100 vh stage. `<tf-stage>` (js/tf-stages.js) reads the track's
  scroll progress, drives the bottom progress bar, and crossfades its lane
  worlds (`window.__tfBuilders`) so several clips read as one continuous
  animation. Lanes are declared as attributes, e.g.
  `lanes="drive,driverout,loading|donation"` (comma = sequence, pipe = split
  bands).
- **Shared DRACO decoders** live in `vendor/draco/` and serve both three.js
  versions (`tree.glb` and `terraform.glb` are draco-compressed).
- `js/app.js` only swaps the third section's caption to the mission
  statement near the end of its track.

## Structure

```
index.html               hero + three [data-tf-track] scroll sections
css/styles.css           page-level styles + keyframes (detail styling is inline, per the design handoff)
js/terraform-home-world.js  <terraform-home-world> hero diorama (three r128)
js/tf-stages.js          <tf-stage> scroll-scrub orchestrator
js/tf-world-drive.js     stage worlds (three 0.184 modules) —
js/tf-world-driverout.js   truck drive-in, driver + cart out,
js/tf-world-loading.js     bin loading,
js/tf-world-donation.js    donation-centre pickup,
js/tf-world-extraction.js  14-station purification line,
js/tf-world-distribution.js  bagging → haul → spread → sprout
js/app.js                caption swap glue
assets/*.glb             20 models exported from the Blender design project (DE_designs)
vendor/three.min.js      three.js r128 (hero)
vendor/three-0.128/      r128 classic GLTFLoader + DRACOLoader (hero)
vendor/three-0.184/      three.js 0.184 module build + jsm loaders/utils (stages)
vendor/draco/            DRACO decoder (shared by both three.js versions)
fonts/                   Gloock + Schibsted Grotesk + Spline Sans Mono (self-hosted)
```
