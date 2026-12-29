# Fjord Bolometer

An HTML5 Canvas & JavaScript game set in a dark futuristic fjord chamber. Pilot a glacier-floe bolometer rig, sweep the narrow ice channels with a directional radiation beam, and map hidden heat sources before drifting icebergs and calving events block your sightlines.

## Features

- **Dark Futuristic Fjord Environment:** Twinkling starfield, drifting aurora bands, floating crystalline ice formations, narrow glacier walls, and shimmering water reflections.
- **Main Menu & Full State System:** Smooth transitions across `Menu` (`Play Game`, `Level Select`, `How to Play`), `Playing`, `Paused`, `Level Complete`, `Game Over`, and `Victory`.
- **Glacier-Floe Physics & Alternating Chambers:** Smooth velocity, acceleration, water drag, and fjord-wall collision detection across alternating **High-Friction** (`2.4×` drag) and **Zero-Friction** (momentum-preserving) chambers.
- **Directional Bolometer Beam & Thermal Mapping:** Aim with the mouse or `A`/`D` / Arrow keys, fire scan pulses with `Left Click` or `Spacebar`, and watch discovered heat sources appear on the live **Thermal Map** mini-interface.
- **Iceberg Obstacles & Calving Cycle:** Drifting icebergs block the scanning beam and collide solidly with the platform, with a timed calving cycle, countdown badge, and animated ice shard separation.
- **Procedural Environment Audio:** Built-in Web Audio API sound effects for scanning, heat source discovery, beam obstruction, calving events, and victory, with a footer mute toggle.

## Levels

1. **Level 1 — Ice Drift (Tutorial):** Introduces sensor alignment, directional scanning, glacier movement, alternating friction chambers, and a gradual calving cycle with 3 heat sources.
2. **Level 2 — Glacier Narrow (Split Lanes):** Central glacier pillar splits the channel into two lanes with 2 separate groups of heat sources (5 total), 4 drifting icebergs, and alternating friction.
3. **Level 3 — Aurora Surge:** Fast-paced calving cycle, drifting obstacles, and 5 hidden heat sources.

## Controls

| Action | Control |
| --- | --- |
| Move glacier-floe | `A` / `D` or `←` / `→` |
| Aim bolometer sensor | Mouse movement |
| Emit scan pulse | `Left Click` or `Spacebar` |
| Pause / Resume | `Esc` or `P` |
| Restart level | `R` |

## Running Locally

Open `index.html` directly in any modern web browser. No build step or external dependencies are required.
