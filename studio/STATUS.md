# Status: paused, unfinished
This branch is a from-scratch rebuild that was stopped early. It does not run as a game yet: opened normally it stays black,
because the opening (`src/ui`, `src/story`) was never written. The finished, live version is on `main`.

To look round what exists: serve the folder and open `/?dev&view=landing&floor=3`, `/?dev&view=ride&car=0` or `/?dev`.

| Part | State |
|---|---|
| Story and design (`BIBLE.md`) | complete script and direction |
| Lift simulation and rules (`src/lifts/sim`) | working, 14 tests pass |
| Movement and collisions (`src/crowd`) | working, 8 tests pass. Player, daily life not checked |
| Building (`src/building`) | eight floors built and lit, dressing part checked |
| Lift machines (`src/lifts/view`) | gates, cages and cabins modelled, not fully checked |
| People (`src/people`) | Kittu sculpted, 63 motion clips exported, not connected to the game |
| Opening, notebook, rooms, city, sound | not built |
