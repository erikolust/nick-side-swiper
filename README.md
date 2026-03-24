# html-side-scroller-game (Nick Cycling Edition)

Static HTML/CSS/vanilla JS side-scroller focused on the new Nick Cycling direction.

## What’s implemented

- Title/landing screen rendered on canvas with:
  - Nick cycling stats
  - Local high-score board from `localStorage`
  - `Space` prompt to start
- Intro animation sequence:
  - Nick stands up
  - Walks to the bike
  - Mounts
  - Transitions into gameplay
- Side-scrolling level with platforms and patrol enemies (kangaroos)
- Movement: left/right/jump
- Forward-only progress rule:
  - Camera has a no-backtracking boundary
  - Player can adjust slightly backward but cannot regain world progress behind camera lock
- Kangaroo behavior:
  - Patrols between limits
  - Turns at patrol bounds and when no ground is ahead
- Collision rules:
  - Side/below collision with kangaroo => game over + fall sequence
  - Landing from above => kangaroo defeated + bounce
- Local high-score entry and persistence (name + distance + stomps)
- Data-driven placeholder sprite sizing (`SPRITES` config), with Nick set near 4:3 body proportion placeholder (3:4 box now, ready for sprite-sheet tuning)
- Pixel-art/retro visual style tuned for a 64-bit-era look

## Run locally

```bash
cd /data/projects/html-side-scroller-game
python3 -m http.server 8080
```

Open `http://localhost:8080`.

## Controls

- Start intro: `Space` (from title)
- Move: `A/D` or `Left/Right`
- Jump: `Space`, `W`, or `Up`
- Save high score after game over: click `Save Score`
- Reset run: `Reset Run`

## Files

- `index.html` – app shell, canvas, HUD, score-entry controls
- `src/style.css` – retro UI theme and layout
- `src/game.js` – game states, intro sequence, world logic, kangaroo AI, collisions, score storage

## Notes / assumptions

- Placeholder rectangle pixel sprites are used now; future sprite assets can be plugged into the draw functions using the existing size config.
- High scores are local to the current browser profile/device (`localStorage`), capped to top 8.
