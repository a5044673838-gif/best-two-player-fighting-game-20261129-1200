// The move list: each move is one row of numbers — how long it takes to come
// out, how long it stays dangerous, how long it takes to recover, how far it
// reaches and how hard it hits. A longer reach always costs more recovery, so
// no single move is the right answer everywhere.

/** Frames are 1/60 s. Startup, active and recovery are in seconds. */
export const MOVES = {
  jab: {
    kind: 'strike',
    name: 'Jab',
    startup: 0.07,
    active: 0.05,
    recovery: 0.13,
    reach: 78,
    height: 56,
    damage: 6,
    hitstun: 0.26,
    blockstun: 0.12,
    pushback: 70,
    hitstop: 0.05,
  },
  kick: {
    kind: 'strike',
    name: 'Round Kick',
    startup: 0.14,
    active: 0.07,
    recovery: 0.24,
    reach: 128,
    height: 60,
    damage: 10,
    hitstun: 0.34,
    blockstun: 0.16,
    pushback: 150,
    hitstop: 0.07,
  },
  special: {
    kind: 'special',
    name: 'Special',
    startup: 0.2,
    active: 0.06,
    recovery: 0.34,
    reach: 0, // the special's own projectile or lunge carries the range
    height: 0,
    damage: 12,
    hitstun: 0.4,
    blockstun: 0.2,
    pushback: 200,
    hitstop: 0.09,
    cooldown: 2.2,
  },
};

/** Ash's special: a slow ember fireball that travels the whole arena. */
export const EMBER_BALL = {
  speed: 620,
  width: 44,
  height: 30,
  damage: 12,
  hitstun: 0.4,
  blockstun: 0.2,
  pushback: 200,
  life: 2.4,
};

/** Glace's special: a lunging ice slash that carries her across the floor. */
export const ICE_LUNGE = {
  speed: 1050,
  time: 0.28,
  reach: 150,
  height: 70,
  damage: 12,
  hitstun: 0.4,
  blockstun: 0.2,
  pushback: 220,
};
