// main.js — bootstrap: size the canvas, run the loop, honour screenshot
// presets (?shot=title|cast|fight|journal&seed=N) so the entry's screenshots
// are real renders of this exact code, posed in real game states.

import { MoonwaterGame } from "./game.js";
import { hashSeed } from "./fishing-logic.js";

const canvas = document.getElementById("game");
const params = new URLSearchParams(window.location.search);
const seedParam = params.get("seed");
const seed = seedParam ? hashSeed(`moonwater-${seedParam}`) : 20261214;

const game = new MoonwaterGame(canvas, { seed });
const shot = params.get("shot");
if (shot) game.applyShot(shot);

// Exposed for the headless smoke test and for curious anglers in devtools.
window.__moonwater = game;

canvas.tabIndex = 0;
canvas.focus();

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += dt;
  let guard = 0;
  while (accumulator >= STEP && guard < 6) {
    game.update(STEP);
    accumulator -= STEP;
    guard++;
  }
  if (guard >= 6) accumulator = 0;
  game.draw();
  requestAnimationFrame(frame);
}

// First draw immediately so a screenshot never catches a blank canvas,
// then hand over to the animation loop.
game.draw();
requestAnimationFrame(frame);
