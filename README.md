# TypeImpact

A 3D arcade typing game. Each word is built from solid 3D letters that break apart as you type, while a mechanical keyboard reacts to your keys.

## Features

- **Four worlds**: Gravity, Velocity, Impact and Overdrive
- **Three difficulty levels**, from short words with forgiving danger to complex drills with high danger
- **Combo callouts** and particle effects as you type
- **Typing report** after a run: accuracy by hand and key zone, weakest keys and common mix-ups
- **Five world themes** (clean, volcano, forest, moon and factory), with matching keyboard skins
- **Saved locally**: progress is kept in the browser's `localStorage`

## Tech stack

React 19, TypeScript, Three.js, Zustand, Framer Motion, Tailwind CSS v4 and Vite. Sound effects are in `src/audio/sfx.ts`.

## Run it

You need [Bun](https://bun.sh), because `npm install` currently stops on a dependency conflict.

```bash
git clone https://github.com/thedirtyastro/typeimpact.git
cd typeimpact
bun install
bun run dev        # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `bun run dev` | Starts the development server |
| `bun run build` | Builds the game into `dist/` |
| `bun run preview` | Serves the built game |
| `bun run lint` | Type-checks the project |
| `bunx tsx --test src/game/rules.test.ts` | Runs the game rules tests |

No API key is needed. `.env.example` comes from the AI Studio template, and the game doesn't read its values.

## Controls

- Type letters, numbers and spaces to play
- `Enter` confirms on menus and the results screen
- `Esc` goes back or opens the pause menu

## Project structure

```
src/game/         Levels, scoring rules and game state
src/three/        3D scene, letters, fracturing, particles, keyboard and world themes
src/components/   Title screen, HUD, level select, pause and results
src/audio/        Sound engine
```
