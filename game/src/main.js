// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and match over. Mouse clicks hit the on-screen buttons.
//
// ?shot=cover|special|clash|ko (with &seed=N ignored) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot. ?fight=1 exposes window.__fight, a small debug hook the
// play-tester uses to read state and drive scripted inputs.
import { STEP } from './config.js';
import { createMatch, nextRound, resetMatch, stepMatch, EVENT_BLOCK, EVENT_HIT, EVENT_JUMP, EVENT_KO, EVENT_MATCH_END, EVENT_ROUND_END, EVENT_SPECIAL } from './fighters.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const debug = params.get('fight') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch();
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const screen = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    resetMatch(match);
    screen = SCREEN_PLAY;
    audio.bell();
    announce('Round 1. Fight!');
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) audio.punch();
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_SPECIAL) audio.special();
    if (events & EVENT_KO) audio.ko();
    if (events & EVENT_MATCH_END) audio.win();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const events = stepMatch(match, [input.takePlayer(0), input.takePlayer(1)], STEP);
    handleEvents(events);
    if (events & EVENT_ROUND_END && match.phase === 'roundEnd') {
      const w = match.roundWinner;
      announce(w ? `${w.def.name} takes round ${match.round}.` : `Round ${match.round} is a draw.`);
    }
    if (events & EVENT_MATCH_END) {
      announce(`${match.winner.def.name} wins the match.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
        // A finished round holds its banner, then the next round starts.
        if (match.phase === 'roundEnd' && match.phaseTime >= 2.2) nextRound(match);
        if (match.phase === 'matchEnd' && match.phaseTime >= 1.2) screen = SCREEN_OVER;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(match, screen);
  }

  // Mouse: the title, pause and match-over screens have real buttons.
  canvas.addEventListener('pointerdown', (event) => {
    audio.unlock();
    const point = renderer.toLogical(event.clientX, event.clientY);
    for (const button of renderer.buttons()) {
      if (point.x >= button.x && point.x <= button.x + button.width && point.y >= button.y && point.y <= button.y + button.height) {
        if (button.id === 'FIGHT' && screen === SCREEN_TITLE) startMatch();
        else if (button.id === 'RESUME' && screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
        else if (button.id === 'REMATCH' && screen === SCREEN_OVER) startMatch();
      }
    }
  });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  // Leaving the tab pauses a running fight rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  if (debug) {
    window.__fight = {
      match,
      screen: () => screen,
      start: startMatch,
      state: () => ({
        screen,
        phase: match.phase,
        round: match.round,
        timer: match.timer,
        p1: { health: match.fighters[0].health, x: match.fighters[0].x, wins: match.fighters[0].wins },
        p2: { health: match.fighters[1].health, x: match.fighters[1].x, wins: match.fighters[1].wins },
        winner: match.winner ? match.winner.def.short : null,
      }),
    };
  }

  announce('Ember vs Frost. Press Space or click FIGHT to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
