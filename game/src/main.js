// Harbor Cup Soccer — main: boot the game, run the frame loop, and read the
// ?shot= preset the screenshots use. The loop is the only place time passes:
// it caps the frame step, updates the game, draws it, and clears one-frame
// input, so a dropped frame can never jump the match clock.

import { VIEW_H, VIEW_W } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { SoccerGame } from './game.js';
import { Renderer } from './render.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot') || 'start';
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;

const sound = new SoundBank();
const input = new Input(canvas);
const game = new SoccerGame(sound, input, shot, seed);
const renderer = new Renderer(canvas);

let lastTime = performance.now();
let announced = '';

function announce(text) {
  if (text === announced) return;
  announced = text;
  status.textContent = text;
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (input.anyGesture) sound.unlock();
  game.update(dt);
  renderer.draw(game, dt);
  announce(`Harbor Cup Soccer. ${game.score.home} Gulls, ${game.score.away} Foxes, ${game.clockText} left.`);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
