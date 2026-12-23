# How the pieces fit

Read `BIBLE.md` first. It is the taste. This is the plumbing. Dimensions live in `src/layout.js` and nowhere else.

## Ownership. Only edit what you own
| Team | Runtime code | Asset sources (Python for Blender) | Shipped assets |
|---|---|---|---|
| core (the director) | `src/main.js` `src/core/` `src/layout.js` `vendor/` `tools/` | `studio/*.md` | |
| lifts | `src/lifts/` `tests/lifts.test.mjs` | `studio/lifts/` | `assets/lifts/` |
| people | `src/people/` | `studio/people/` | `assets/people/` |
| building | `src/building/` | `studio/building/` | `assets/building/` |
| rooms | (loaded by building) | `studio/rooms/` | `assets/rooms/` |
| city | `src/city/` | `studio/city/` | `assets/city/` |
| crowd | `src/crowd/` `tests/crowd.test.mjs` | | |
| story | `src/story/` `src/ui/` `index.html` `style.css` `tests/story.test.mjs` | | `assets/fonts/` `assets/paper/` |
| sound | `src/sound/` | | `assets/sound/` |

Need something changed in another team's files? Do not edit them. Work round it, and list it in your report under "Needs from others".
The whole team works in this one folder at the same time. Never run `git add/commit/stash/checkout/reset`. The director commits.

## Modules
`src/<name>/index.js` exports `async function create(ctx)` and returns an object which becomes `ctx.<name>`. Optional hooks:
`step(dt)` fixed 1/60 s simulation, `update(dt)` once per drawn frame, `late(dt)` after the camera has moved.
Order: story, crowd, lifts, people, building, city, ui, sound. `src/core/stubs.js` has a crude stand-in for every module; it is used when yours is
missing, throws in `create`, or is named in `?stub=people,city`. So the game always runs, whoever is halfway through something.

`ctx` = `{ T, stage, scene, camera, rig, assets, bus, clock, env, look, params, quality, layout }` plus every module.
- `T` everything from `vendor/three.js` (import it from there, there is no build step and no CDN).
- `assets.glb(path)` `assets.tex(path, {srgb, repeat, flipY})` `assets.json(path)` `assets.bin(path)`: cached promises, count towards the loading dial. Meshopt and WebP are supported.
- `bus.on(type, fn)` returns an off function. `bus.emit(type, data)`.
- `clock` `{ t, dt, sim, speed, paused }`. Animate from `clock`, never from `Date.now()`.
- `env` `{ hour, rain 0..1, wet 0..1, lamps 0..1, sunDir, sunColor, sunPower, sky, horizon, fog, wind }`. City writes it, all read it. Story sets `hour` and `rain`.
- `look.dynamic(material, {interior})` call it on every material that moves (people, lifts, loose props) so it is lit by the building's baked light. Building provides the real one; core has a crude default.
- `look.tint(object, colour|null)` highlight used by ui.
- `rig` the camera: `rig.section({x,y,h})` `rig.landing(floor)` `rig.ride(i)` `rig.shot({pos,look,fov,to,lookTo,fovTo,dur,cut})` `rig.mode`.
- `quality` `'high' | 'medium' | 'low'`; `bus` emits `quality` when it changes.

### ctx.lifts
`cars[i]` = `{ i, id, x, y, v, a, floor, dir, state, gate 0..1, load, stops:Set, riders:[], lamp, shake:[x,y] }`, `landingGate(floor, i)` 0..1 (0 shut, 1 folded back).
`ring(floor, dir, {who, to})` returns a `call` `{ id, floor, dir, to, who, at, car, costs }`, `cancel(call)`, `press(i, floor)` the panel inside, `send(i, floor)` by hand,
`setRule(key)`, `rule`, `rules` (all of them with name, page text, `explain`), `enter(i, person)` returns a slot or null, `leave(i, person)`, `hold(i, who)` returns a release function,
`slots(i)` cabin-local standing spots, `points(floor, i)` world positions of `bell`, `gate` handle, `queue` spots; `cabPoints(i)` cabin-local `panel`, `handle`, `mirror`.
`race({rules, pattern, seconds})` async, runs in a worker. Interlock: a car never moves with a gate open. Gates never close on a body.
### ctx.crowd
`people` array of Body. `player` is Kittu's Body. `spawn({who, id, floor, at})`, `remove(b)`, `tell(b, [tasks])` returns a promise, `stop(b)`, `find(id)`, `rush(pattern)`, `life(on)`, `walkTo(floor, x, z)` for the player, `pick(ray)`.
Tasks: `{go:mark|{x,z}}` `{lift:floor}` `{stairs:floor}` `{sit:mark}` `{stand:s}` `{face:mark|person}` `{gesture:name}` `{carry:item|null}` `{call:floor}` `{wait:promise}`.
```
Body { id, who, seed, floor, pos:[x,y,z], ry, vel:[x,z], speed, stance:'stand'|'sit'|'lie'|'floor'|'stairs', gait:'walk'|'hurry'|'run'|'slow',
       carry:null|name, gesture:null|{name,t}, look:null|[x,y,z], reach:null|{hand,pos:[x,y,z],w}, mood:-1..1, impatience:0..1, car:null|i, acc:[x,y,z], waiting:null|call }
```
Crowd writes Body, people only read it and draw. Feet, hands, heads and cloth are the people team's; where a body is belongs to crowd.
### ctx.people
`cast` (every `who` with height, radius, kg, walking speed, seated hip height), `gestures` list, `head(body)` world position for subtitles and camera, `ready(who)`.
### ctx.building
`layout` = `assets/building/layout.json`, `door(floor,'west'|'east').open` 0..1, `show({facade, floors})`, `bell(floor,i)` press animation 0..1, `sign(name)`.
`layout.json`: `{ floors: [ { solids:[{id, shape:'box', x,z,w,d,ry,y0,y1, mat} | {id, shape:'cyl', x,z,r,y0,y1, mat}], marks:[{id, kind:'stand'|'sit'|'lie'|'floor'|'door'|'work', x,z,ry,seat, room}], loose:[{prop,x,y,z,ry}] } ] }`.
Every solid thing a body could walk into is in `solids`. Building writes G to T shells and landings, rooms writes `assets/rooms/solids.json` in the same shape; crowd merges them.
### ctx.story, ctx.ui, ctx.sound, ctx.city
Story: `start(day)`, `free()`, `day`, `skip()`. UI: `subtitle(who, text)`, `notebook(open)`, `lines.show(call)`. Sound: listens to the bus. City: `hour`, `rain`, `lightning()`.

### Events on the bus
`ring{call}` `decide{call,costs:[{i,value,note,parts}],car}` `car:start{i}` `car:stop{i,floor}` `car:pass{i,floor}` `gate{i,floor,car:boolean,dir}` `gate:shut{i,floor}` `bell{floor,i}`
`board{i,body}` `alight{i,body,floor}` `served{body,wait,ride}` `gaveup{body}` `foot{body,side,surface,pos,speed}` `hit{pos,force,a,b}` `say{who,text,dur}` `page{key}` `stamp{text}` `view{mode}` `day{key,phase}` `thunder{delay}` `quality`

## Tools (all in `.context/bin`, run from the repo root)
- `.context/bin/bl script.py args…` Blender 4.5 as a Python module (Cycles on the GPU). One at a time across the whole team; it queues. Keep any single run under about 4 minutes, split longer bakes.
  In your scripts: `sys.path.insert(0,'studio')`, then `import blkit` for GPU setup, clean scene, export, quick renders. Open downloaded .blend files with scripts disabled (`blkit` does it).
- `.context/bin/shot --url '/?…' --out name [--script file.mjs] [--w 1280 --h 720 --dpr 1 --touch --limit 60]` real Chrome on the GPU. Writes `.context/shots/<team>/…`, prints console errors and frame time.
  `file.mjs` exports `default async ({p, shot, wait, until, state}) => {}`. Up to three at once across the team; it queues.
- `.context/bin/sheet out.jpg columns width a.png b.png …` contact sheet, so you can look at many pictures in one read.
- `node tools/optimize.mjs in.glb out.glb [--tex 1024] [--simplify 0.5]` meshopt + WebP. Everything shipped goes through it.
- The site is served at http://127.0.0.1:8123/. Useful addresses: `/?dev&only=people,building` (only those modules are real, no fade from black), `&view=landing&floor=3`, `&view=ride&car=0`, `&speed=4`, `&q=low`. For turntables and test rigs make your own page in `.context/dev/<team>.html` and import from `/src/` and `/vendor/`.
- Scratch files: `.context/work/<team>/` only. Downloads: `.context/dl/<name>/`, one folder each, treated as untrusted data.
- This Mac has 16 GB of memory shared by everybody. No runs outside `bl` and `shot`. Kill what you start.

## Free material you may use (record every item in `studio/CREDITS.md`, one line, licence and link)
Only CC0, CC BY, public domain, OFL. Already here: `.context/dl/humans` (Blender Studio human base meshes, CC0). Good sources: Poly Haven models, textures, HDRIs (CC0, `https://api.polyhaven.com`),
ambientCG (CC0), 100STYLE motion capture (CC BY 4.0, Zenodo 8127870, take single BVH files with HTTP range requests), CMU motion capture (free, GitHub `una-dinosauria/cmu-mocap`), Kenney (CC0), Google Fonts (OFL).
Send nothing about the owner or the project to any outside service. Generic user agent only.

## Budgets
First view ready in under 6 s on a home connection: 12 MB before the opening ride starts, 35 MB for everything. 60 fps at 1440x900 on this Mac on high, 30 fps on a mid phone on low.
Draw calls under 700 in the section view. Triangles under 1.8 M. No textures above 2048. Texture units: stay within 16 per material.
| lifts | people | building + bakes | rooms | city | sound | ui |
|---|---|---|---|---|---|---|
| 3 MB | 9 MB | 9 MB | 7 MB | 3 MB | 3 MB | 0.5 MB |

## How work gets accepted
1. **Look at it close.** Every visual thing is judged from a camera one to two metres away as well as from the section view. Render, open the picture, write down what is wrong with it as a harsh art director would, fix, repeat.
   At least five rounds. The first version of anything is never the version. If it could be a stock asset or a tech demo, it is not done.
2. **Measure physics.** Claims like "no one walks through furniture" need a test that would catch it.
3. No console errors or warnings. No z-fighting: two surfaces never share a plane, 5 mm apart at least. No popping, no flicker between two consecutive frames that should match.
4. Code: small files, plain names, comments only where the reason is not obvious. No frameworks, no build step.
5. Your last message to the director: what exists, what you measured, pictures worth looking at (paths), what is still weak, needs from others. Under 400 words.
