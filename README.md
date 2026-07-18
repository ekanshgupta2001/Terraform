# Horizon — DE Project / 2026

An interactive WebGL site telling the story of a closed-loop material cycle:
discarded fabric → purified fibre → living soil. The three stages are Fabric
Collection, Fibre Purification (mechanical: cut, open, warm-water wash, press —
no bleach, no caustics), and Mulch. Built from the Team Crimson Claude Design
prototype (v3) as a plain static site — no framework, no build step.

## Run it

Serve the folder with any static server and open it in a browser:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

(Opening `index.html` directly via `file://` also works in most browsers.)

Everything is vendored locally (`vendor/three.min.js`, `fonts/*.woff2`), so the
site works fully offline.

## Controls

- **Home** — scroll down, `↓`, or `Space` to enter the process map.
- **Process map** — scroll / `←` `→` to browse the four cards; click or `Enter` to open one.
- **Stage pages** — scroll to run the simulation; `Esc`, the top-left button, or
  a hard scroll-up at the top returns to the map.
- Touch: swipe up on home, swipe left/right on the map.
- Honors `prefers-reduced-motion` (calmer camera + slower world).

## Structure

```
index.html           page markup: home, process map, 3 stage pages, overlays
css/styles.css       all styling (accent #e11d3f + green #46c07d on #050506)
js/horizon-world.js  <horizon-world> custom element — the four three.js scenes (v3)
js/app.js            state machine: mode/page transitions, scroll → sim progress
vendor/three.min.js  three.js r128
fonts/               Bricolage Grotesque + IBM Plex Sans/Mono (self-hosted)
```
