// Keyboard and pointer input. Movement keys are held; attack keys are
// one-shot presses queued as they arrive and taken once by the loop, so a
// press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

// P1: A/D move, W jump, S block, F jab, G kick, H special, Left Shift dash.
// P2: arrows move/jump/block, Numpad 1/2/3 (or , . /) jab/kick/special, Right Shift dash.
const P1_KEYS = {
  KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyS: 'block',
  KeyF: 'jab', KeyG: 'kick', KeyH: 'special', ShiftLeft: 'dash',
};
const P2_KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'block',
  Numpad1: 'jab', Numpad2: 'kick', Numpad3: 'special',
  Comma: 'jab', Period: 'kick', Slash: 'special', ShiftRight: 'dash',
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput() {
  const held = [new Set(), new Set()]; // held action names per player
  const pressed = [[], []]; // queued one-shot actions per player
  let actions = 0;

  function keyPlayer(code) {
    if (code in P1_KEYS) return 0;
    if (code in P2_KEYS) return 1;
    return -1;
  }

  window.addEventListener('keydown', (event) => {
    const player = keyPlayer(event.code);
    if (player >= 0) {
      const action = (player === 0 ? P1_KEYS : P2_KEYS)[event.code];
      if (action === 'left' || action === 'right' || action === 'block') {
        held[player].add(action);
      } else if (!event.repeat) {
        pressed[player].push(action);
      }
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const player = keyPlayer(event.code);
    if (player >= 0) {
      const action = (player === 0 ? P1_KEYS : P2_KEYS)[event.code];
      held[player].delete(action);
    }
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    held[0].clear();
    held[1].clear();
    pressed[0].length = 0;
    pressed[1].length = 0;
  });

  /** The control object for one fighter this step; one-shot presses are consumed. */
  function takePlayer(index) {
    const h = held[index];
    const q = pressed[index];
    const has = (name) => q.includes(name);
    const out = {
      move: (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0),
      block: h.has('block'),
      jump: has('jump'),
      jab: has('jab'),
      kick: has('kick'),
      special: has('special'),
      dash: has('dash'),
    };
    pressed[index] = q.filter((name) => name !== 'jump' && name !== 'jab' && name !== 'kick' && name !== 'special' && name !== 'dash');
    return out;
  }

  return {
    takePlayer,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
