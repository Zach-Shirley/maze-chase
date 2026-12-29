# Maze Chase

**Status: Finished (v1.0, December 2026).** Playable on desktop and phones, installable, plays offline.

You are a robot vacuum. The house is a maze full of lost socks, and the cats want to ride you. You leave cardboard boxes behind you, and no cat can walk past an empty box: it has to sit in it.

**Play:** https://zach-shirley.github.io/maze-chase/

![Maze Chase: a robot vacuum rolls through a kitchen maze while a tabby sits in a cardboard box](docs/screenshot.png)

## How to play

- Roll with the arrow keys or WASD, or swipe. Pick up every sock, then get back to the charging dock.
- Two matching socks in a row make a pair: 50 points instead of 10. After each sock, its match jumps and glows.
- Space, or the box button, leaves a box behind you. The first cat to reach it climbs in and blocks the way for a few seconds. Every 4 socks earn another box, and rolling over an empty box takes it back.
- Four cats, four habits: Marmalade follows you, Biscuit naps until you're near, Duchess guards the sock nearest to you, and Shadow pounces when it sees you down a straight corridor. Every cat stops to wash now and then.
- Clearing levels 1, 2, 4 and 6 earns a part for your robot, one of three on offer each time: fast wheels, a wet mop that slows cats, a bumper, a sock magnet, a box maker, catnip, comfy boxes or climbing wheels. There is room for four of the eight. They show on the robot and are kept with your level.
- Three lives, with one back every three levels. Easy, Normal and Hard change how fast the cats are, how many boxes you start with and how long a box holds a cat. On Easy, new cats also join more slowly.
- P or Esc pauses, M mutes. The level you reached and your best score are saved on this device for each difficulty.

## Run it locally

```
npm install
npm run dev        # http://127.0.0.1:5521
npm test
npm run build      # relative paths, so the build works at any address
```

## How it works

Vite and TypeScript with no runtime dependencies, drawn on a 2D canvas. `src/engine.ts` holds the rules apart from the drawing. Each level's maze comes from a seed: a twisty maze with every dead end opened up, so there's always another way out. Cats find their way with a breadth-first search, and a box within three steps pulls them off course. `src/art.ts` draws everything; `src/audio.ts` synthesises the music and sounds with Web Audio. `build/pwa-plugin.ts` writes a service worker that only touches this game's own cache. GitHub Pages publishes the site from `.github/workflows/pages.yml` after the tests pass.

## Verification

`npm test` checks that levels 1 to 60 are fully connected with no dead ends, that socks come in pairs, movement, boxes, cats, lives, every robot part, and that a simple bot gets further on Easy than on Hard.

## AI assistance and Zach's role

Claude Code (Anthropic) wrote the code, art, synthesised audio and tests. Zach Shirley asked for an original maze-chase game for his arcade, set the rules for originality and publication, and owns the project.

## Attribution

No third-party assets. Fonts come from the visitor's own system.

## License

All rights reserved; source is public to read.
