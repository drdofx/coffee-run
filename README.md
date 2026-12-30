# Coffee Run — Ngopi Dulu, Prod Belakangan

A cozy, zero-dependency, zero-braincell side-scrolling endless runner built with HTML5 Canvas and synthesized Web Audio.

## Play

Open `index.html` in any browser — or serve locally:

```sh
python3 -m http.server 8081
# Open http://127.0.0.1:8081
```

Or play on GitHub Pages once enabled on `main` (`/`).

## Controls

- `SPACE` / `↑` / `W` / Tap — **Jump** (with **double jump**, coyote time, & jump buffering!)
- `↓` / `S` / Slide button — **Slide** under flying Slack pings

- `P` or `Esc` pauses and resumes. Switching tabs pauses automatically.

## Features (v3)

- Three hearts per run with 1.6 seconds of protection after a hit. Follow coffee trails over bugs and under pings.
- Ojol Express flies you through a free noodle buffet every eight obstacles.
- Difficulty and weather advance with distance so scoring combos keeps the pace predictable.

- **Dynamic sky cycle:** Golden Hour → Sunset → Twilight → Midnight Rain (with twinkling stars, moon/sun, & drizzle!)
- **Rich parallax world:** skyscrapers with glowing neon signs (`WARKOP`, `NGOPI`, `NO DEPLOY`), trees, utility poles with power lines, and a passing scooter
- **Expressive animations:** swinging arms & legs, blinking eyes, waving scarf, Rush sunglasses, golden afterimages, speed lines, slide dust, & bonk tumble
- **Power-ups & checkpoints:**
  - **☕ Es Kopi Susu** (+50 × combo) & **🍜 Indomie** (+120 × combo)
  - **KOPISUS RUSH** (5 coffees → 5s invincible smash mode with hitstop!)
  - **🎧 Noise-Cancelling** (6s — deflects `"quick call?"` Slack pings!)
  - **🧲 Magnet Kopi** (6s — pulls nearby coffee & Indomie straight to you!)
  - **Warkop Checkpoint** every 1,000 pts with confetti burst (+250)
- **Synthesized Web Audio SFX + optional lo-fi beat** (`🎵` & `🔊` toggles) + `localStorage` high score

## License

[MIT](LICENSE)

## Browser smoke test

With Playwright Core and Chromium available, run `node smoke.cjs` from the repo root. Set `CHROME` to a custom Chromium executable if needed. The test defaults to the local file. Set `URL` to test a running server.
