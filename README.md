# Elevator Lobby

A living twenty-floor building in the browser. Four lifts with real acceleration, doors and capacity,
twelve ways to decide which one goes where, and residents who actually use them.

Live: https://liftlobby-jet.vercel.app

- `index.html`, `style.css`, `src/` is the whole site. There is no build step, just open it through any web server.
- `src/sim/` is the lift simulation. It has no graphics in it, so the live building, the algorithm race and the tests share the same code.
- `src/world/rooms/` holds the twenty floors.
- `src/app/` holds the residents, camera, sound and interface.
- `vendor/three.js` is a bundle of three.js, its add-ons and N8AO. Rebuild it with `npm install && npm run vendor` inside `tools/`.
- `legacy/` is the original 2D version, still playable at `/legacy/`.

Run the tests with `node --test tests/`.
