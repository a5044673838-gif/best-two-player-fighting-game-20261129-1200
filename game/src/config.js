// Every tuning number, colour and name in one place. The arena is a fixed
// 1280x800 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 800, groundY: 712, leftWall: 40, rightWall: 1240 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the healthier fighter takes it when time runs out. */
export const ROUND_SECONDS = 60;
/** Rounds a fighter must win to take the match. */
export const ROUNDS_TO_WIN = 2;
/** Both fighters start a round with this much health. */
export const MAX_HEALTH = 100;

export const FIGHTER = {
  width: 64,
  height: 168,
  walkSpeed: 320,
  dashSpeed: 900,
  dashTime: 0.16,
  dashCooldown: 0.9,
  jumpSpeed: 780,
  gravity: 2100,
  pushback: 90,
  hitstun: 0.28,
  blockstun: 0.14,
};

/** The two original fighters. Ash brawls up close with fire; Glace dances at
 *  range with ice. Nothing here is borrowed from any existing game. */
export const FIGHTERS = [
  {
    id: 'ash',
    name: 'Ash Marlowe',
    short: 'ASH',
    title: 'The Ember Brawler',
    build: 'brawler',
    primary: '#ff7a2f',
    secondary: '#ffb347',
    dark: '#c33d00',
    accent: '#ffd23f',
    skin: '#e8b08a',
    hair: '#d92b00',
  },
  {
    id: 'glace',
    name: 'Glace Wynter',
    short: 'GLACE',
    title: 'The Frost Dancer',
    build: 'dancer',
    primary: '#38c6e8',
    secondary: '#9be8ff',
    dark: '#0a6d8f',
    accent: '#e8fbff',
    skin: '#f0d4c0',
    hair: '#7fe3ff',
  },
];

export const PALETTE = {
  backdrop: '#14101d',
  arenaTop: '#241a33',
  arenaBottom: '#120e1a',
  floor: '#2b2140',
  floorLine: '#4a3a6e',
  crowd: '#3a2c55',
  panel: '#1d1626',
  panelEdge: '#4a3a6e',
  text: '#f4f0ff',
  muted: '#9d92b8',
  timer: '#ffd23f',
  healthFull: '#7ee081',
  healthLow: '#ff5a4e',
  healthBack: '#3a2430',
  ko: '#ff3b30',
  spark: '#ffe066',
  blockSpark: '#9be8ff',
  shadow: 'rgba(0, 0, 0, 0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
