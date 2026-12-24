# Liftman
Bombay, June 1978. Firoza Court has eight floors, three lifts and one liftman whose knee has resigned. His grandchild has a week, and his notebook, to learn which lift should go to whom.

A small story game in the browser. Every page of the notebook is a real way of deciding which lift answers a bell, and the building shows you what it costs.

Live: https://lift.nareshsilla.com

- `index.html`, `style.css` and `src/` are the whole site. There is no build step, just open it through any web server.
- `src/lifts/sim/` is the lift simulation and its rules. It has no graphics in it, so the game and the tests share the same code.
- `src/story/` holds the seven days, `src/ui/` the notebook and the pencil lines.
- `src/crowd/`, `src/people/`, `src/building/`, `src/city/` and `src/sound/` are everybody and everything else.
- `vendor/` holds three.js with its add-ons, N8AO and Rapier. Rebuild it with `npm install && npm run vendor` inside `tools/`.
- `tools/preload.mjs` writes the list of files the first minute needs into `index.html`. Run it after adding a module.
- `studio/` has the design notes and the scripts that made the people and the rooms. Credits are in `studio/CREDITS.md`.
- `legacy/` is the original 2D version, still playable at `/legacy/`.

Run the tests with `node --test tests/`.
