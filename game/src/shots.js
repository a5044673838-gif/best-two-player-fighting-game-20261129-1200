// Screenshot scenes behind ?shot=cover|special|clash|ko. Each one plays the
// real rules forward from a fresh match for a fixed number of steps, steered
// by scripted inputs, so the frame is what a short game really looks like —
// the same scene always stages the same way.
import { STEP } from './config.js';
import { stepMatch } from './fighters.js';

const IDLE = { move: 0, block: false, jump: false, jab: false, kick: false, special: false, dash: false };
const withMove = (move) => ({ ...IDLE, move });

function step(match, p1, p2, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepMatch(match, [p1, p2], STEP);
}

/** Stage `name` on `match` and return the screen to draw over it. */
export function stageShot(name, match) {
  const { fighters } = match;
  if (name === 'cover') {
    // Mid-fight: both fighters closing in, Glace already hurt.
    step(match, IDLE, IDLE, 1.7);
    step(match, withMove(1), withMove(-1), 0.9);
    step(match, { ...IDLE, jab: true }, IDLE, 0.15);
    step(match, IDLE, { ...IDLE, kick: true }, 0.2);
    step(match, IDLE, IDLE, 0.3);
    fighters[1].health = 64;
    fighters[0].health = 88;
    return 'play';
  }
  if (name === 'special') {
    // Ash's ember fireball mid-flight, Glace stepping back to block.
    step(match, IDLE, IDLE, 1.7);
    step(match, { ...IDLE, special: true }, IDLE, 0.35);
    step(match, IDLE, withMove(1), 0.5);
    step(match, IDLE, { ...IDLE, block: true }, 0.1);
    return 'play';
  }
  if (name === 'clash') {
    // Close-range exchange: Ash's kick meets Glace's block.
    step(match, IDLE, IDLE, 1.7);
    step(match, withMove(1), withMove(-1), 1.1);
    step(match, { ...IDLE, kick: true }, { ...IDLE, block: true }, 0.2);
    step(match, IDLE, { ...IDLE, block: true }, 0.15);
    return 'play';
  }
  // ko: Glace's health is spent and the K.O. banner is up.
  step(match, IDLE, IDLE, 1.7);
  fighters[1].health = 4;
  step(match, withMove(1), IDLE, 1.1);
  step(match, { ...IDLE, kick: true }, IDLE, 0.35);
  step(match, IDLE, IDLE, 0.4);
  return 'play';
}
