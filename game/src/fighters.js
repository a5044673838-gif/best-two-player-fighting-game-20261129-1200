// The fight itself: two fighters, their bodies, their moves, the round clock
// and the projectiles. No drawing and no browser in here — step() advances one
// fixed step and returns what happened as bit flags, so the caller can react
// (sound, sparks, announcements) without this file knowing about screens.

import { FIELD, FIGHTER, FIGHTERS, MAX_HEALTH, ROUND_SECONDS, ROUNDS_TO_WIN } from './config.js';
import { EMBER_BALL, ICE_LUNGE, MOVES } from './moves.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_MATCH_END = 16;
export const EVENT_SPECIAL = 32;
export const EVENT_JUMP = 64;
export const EVENT_DASH = 128;

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';
export const STATE_DASH = 'dash';
export const STATE_WIN = 'win';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function bodyBox(fighter) {
  return {
    x: fighter.x - FIGHTER.width / 2,
    y: fighter.y - FIGHTER.height,
    width: FIGHTER.width,
    height: FIGHTER.height,
  };
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createFighter(index, def) {
  return {
    index,
    def,
    x: 0,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing: index === 0 ? 1 : -1,
    health: MAX_HEALTH,
    wins: 0,
    state: STATE_IDLE,
    stateTime: 0,
    attack: null,
    attackHit: false,
    blocking: false,
    grounded: true,
    dashCooldown: 0,
    specialCooldown: 0,
    specialReady: true,
    walkPhase: 0,
    lunge: null,
    flash: 0,
  };
}

export function createMatch() {
  const fighters = [createFighter(0, FIGHTERS[0]), createFighter(1, FIGHTERS[1])];
  const match = {
    fighters,
    projectiles: [],
    particles: [],
    round: 1,
    timer: ROUND_SECONDS,
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseTime: 0,
    winner: null,
    roundWinner: null,
    hitstop: 0,
    shake: 0,
    time: 0,
  };
  resetPositions(match);
  return match;
}

function resetPositions(match) {
  const [a, b] = match.fighters;
  a.x = FIELD.width / 2 - 260;
  b.x = FIELD.width / 2 + 260;
  for (const f of match.fighters) {
    f.y = FIELD.groundY;
    f.vx = 0;
    f.vy = 0;
    f.health = MAX_HEALTH;
    f.state = STATE_IDLE;
    f.stateTime = 0;
    f.attack = null;
    f.attackHit = false;
    f.blocking = false;
    f.grounded = true;
    f.dashCooldown = 0;
    f.specialCooldown = 0;
    f.specialReady = true;
    f.lunge = null;
    f.flash = 0;
  }
  a.facing = 1;
  b.facing = -1;
  match.projectiles.length = 0;
  match.particles.length = 0;
  match.timer = ROUND_SECONDS;
  match.hitstop = 0;
  match.shake = 0;
  match.roundWinner = null;
}

export function startRound(match) {
  resetPositions(match);
  match.phase = 'intro';
  match.phaseTime = 0;
}

function spawnParticles(match, x, y, count, colour, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    match.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 60,
      life: 0.35 + Math.random() * 0.3,
      maxLife: 0.65,
      size: 3 + Math.random() * 5,
      colour,
    });
  }
}

function startAttack(fighter, moveName) {
  const move = MOVES[moveName];
  fighter.state = STATE_ATTACK;
  fighter.stateTime = 0;
  fighter.attack = { name: moveName, move, hit: false, fired: false };
  fighter.vx = 0;
}

function applyHit(match, attacker, defender, damage, hitstun, blockstun, pushback, hx, hy, sparkColour) {
  const blocked = defender.blocking && defender.grounded && defender.state !== STATE_HIT && defender.state !== STATE_KO;
  if (blocked) {
    defender.health = Math.max(1, defender.health - 1);
    defender.state = STATE_BLOCK;
    defender.stateTime = 0;
    defender.vx = pushback * 0.4 * attacker.facing;
    spawnParticles(match, hx, hy, 8, '#9be8ff', 260);
    return { blocked: true, events: EVENT_BLOCK, hitstop: 0.03 };
  }
  defender.health = Math.max(0, defender.health - damage);
  defender.state = STATE_HIT;
  defender.stateTime = 0;
  defender.attack = null;
  defender.lunge = null;
  defender.vx = pushback * attacker.facing;
  defender.flash = 0.18;
  spawnParticles(match, hx, hy, 14, sparkColour, 420);
  return { blocked: false, events: EVENT_HIT, hitstop: MOVES[attacker.attack ? attacker.attack.name : 'jab'].hitstop };
}

function strikeHitbox(fighter, move) {
  const front = fighter.x + fighter.facing * (FIGHTER.width / 2);
  const x = fighter.facing === 1 ? front : front - move.reach;
  return { x, y: fighter.y - FIGHTER.height + 26, width: move.reach, height: move.height };
}

function updateFighter(match, fighter, foe, input, dt) {
  if (fighter.state === STATE_KO || fighter.state === STATE_WIN) return;
  fighter.stateTime += dt;
  fighter.flash = Math.max(0, fighter.flash - dt);
  fighter.dashCooldown = Math.max(0, fighter.dashCooldown - dt);
  fighter.specialCooldown = Math.max(0, fighter.specialCooldown - dt);
  fighter.specialReady = fighter.specialCooldown <= 0;

  // Face the foe while standing on the ground.
  if (fighter.grounded && fighter.state !== STATE_ATTACK) {
    fighter.facing = foe.x >= fighter.x ? 1 : -1;
  }

  const move = input.move; // -1, 0, 1 toward/away from the foe's side, in screen space
  const wantBlock = input.block && fighter.grounded;
  const wantJump = input.jump && fighter.grounded;

  if (fighter.state === STATE_HIT) {
    if (fighter.stateTime >= FIGHTER.hitstun) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
      fighter.vx = 0;
    }
  } else if (fighter.state === STATE_ATTACK) {
    const atk = fighter.attack;
    const m = atk.move;
    const t = fighter.stateTime;
    // Fire the special's effect once, at the end of its startup.
    if (!atk.fired && t >= m.startup) {
      atk.fired = true;
      if (atk.name === 'special') {
        if (fighter.def.id === 'ash') {
          match.projectiles.push({
            owner: fighter.index,
            x: fighter.x + fighter.facing * 60,
            y: fighter.y - 108,
            vx: EMBER_BALL.speed * fighter.facing,
            width: EMBER_BALL.width,
            height: EMBER_BALL.height,
            life: EMBER_BALL.life,
            colour: fighter.def.primary,
          });
          fighter.specialCooldown = m.cooldown;
        } else {
          fighter.lunge = { time: 0, duration: ICE_LUNGE.time };
          fighter.specialCooldown = m.cooldown;
        }
      }
    }
    if (atk.name === 'special' && fighter.lunge) {
      fighter.vx = ICE_LUNGE.speed * fighter.facing;
      fighter.lunge.time += dt;
      if (fighter.lunge.time >= fighter.lunge.duration) fighter.lunge = null;
      const box = {
        x: fighter.facing === 1 ? fighter.x : fighter.x - ICE_LUNGE.reach,
        y: fighter.y - FIGHTER.height + 20,
        width: ICE_LUNGE.reach,
        height: ICE_LUNGE.height,
      };
      if (!atk.hit && overlaps(box, bodyBox(foe))) {
        atk.hit = true;
        const r = applyHit(match, fighter, foe, ICE_LUNGE.damage, ICE_LUNGE.hitstun, ICE_LUNGE.blockstun, ICE_LUNGE.pushback, foe.x, foe.y - 110, '#9be8ff');
        match.hitstop = Math.max(match.hitstop, r.hitstop);
        match.shake = Math.max(match.shake, 6);
        return r.events;
      }
    } else if (m.kind === 'strike' && t >= m.startup && t <= m.startup + m.active) {
      if (!atk.hit && overlaps(strikeHitbox(fighter, m), bodyBox(foe))) {
        atk.hit = true;
        const box = strikeHitbox(fighter, m);
        const r = applyHit(match, fighter, foe, m.damage, m.hitstun, m.blockstun, m.pushback, box.x + (fighter.facing === 1 ? box.width : 0), box.y + box.height / 2, '#ffe066');
        match.hitstop = Math.max(match.hitstop, r.hitstop);
        match.shake = Math.max(match.shake, r.blocked ? 2 : 5);
        return r.events;
      }
    }
    if (t >= m.startup + m.active + m.recovery) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
      fighter.attack = null;
      fighter.vx = 0;
    }
    // No movement input is honoured mid-attack, except the lunge above.
    if (fighter.lunge === null) fighter.vx = 0;
  } else if (fighter.state === STATE_DASH) {
    if (fighter.stateTime >= FIGHTER.dashTime) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
      fighter.vx = 0;
    }
  } else {
    // Idle / walk / jump / block: fresh input is honoured.
    fighter.blocking = wantBlock;
    if (wantBlock) {
      fighter.state = STATE_BLOCK;
      fighter.vx = 0;
    } else if (!fighter.grounded) {
      fighter.state = STATE_JUMP;
      fighter.vx = move * FIGHTER.walkSpeed * 0.8;
    } else if (wantJump) {
      fighter.vy = -FIGHTER.jumpSpeed;
      fighter.grounded = false;
      fighter.state = STATE_JUMP;
      fighter.stateTime = 0;
      return EVENT_JUMP;
    } else if (input.dash && fighter.dashCooldown <= 0) {
      fighter.state = STATE_DASH;
      fighter.stateTime = 0;
      fighter.dashCooldown = FIGHTER.dashCooldown;
      fighter.vx = FIGHTER.dashSpeed * (move !== 0 ? move : fighter.facing);
      return EVENT_DASH;
    } else if (input.jab) {
      startAttack(fighter, 'jab');
    } else if (input.kick) {
      startAttack(fighter, 'kick');
    } else if (input.special && fighter.specialReady) {
      startAttack(fighter, 'special');
      return EVENT_SPECIAL;
    } else if (move !== 0) {
      fighter.state = STATE_WALK;
      fighter.vx = move * FIGHTER.walkSpeed;
      fighter.walkPhase += dt * 10;
    } else {
      fighter.state = STATE_IDLE;
      fighter.vx = 0;
    }
  }

  // Gravity and floor.
  if (!fighter.grounded) {
    fighter.vy += FIGHTER.gravity * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y >= FIELD.groundY) {
      fighter.y = FIELD.groundY;
      fighter.vy = 0;
      fighter.grounded = true;
      if (fighter.state === STATE_JUMP) {
        fighter.state = STATE_IDLE;
        fighter.stateTime = 0;
      }
    }
  }

  fighter.x += fighter.vx * dt;
  fighter.x = clamp(fighter.x, FIELD.leftWall + FIGHTER.width / 2, FIELD.rightWall - FIGHTER.width / 2);
  return 0;
}

function separate(match) {
  const [a, b] = match.fighters;
  const minGap = FIGHTER.width * 0.9;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap && a.grounded && b.grounded) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x = clamp(a.x - push * dir, FIELD.leftWall + FIGHTER.width / 2, FIELD.rightWall - FIGHTER.width / 2);
    b.x = clamp(b.x + push * dir, FIELD.leftWall + FIGHTER.width / 2, FIELD.rightWall - FIGHTER.width / 2);
  }
}

function updateProjectiles(match, dt) {
  let events = 0;
  for (const p of match.projectiles) {
    p.x += p.vx * dt;
    p.life -= dt;
    const foe = match.fighters[1 - p.owner];
    const attacker = match.fighters[p.owner];
    if (p.life > 0 && foe.state !== STATE_KO && overlaps({ x: p.x - p.width / 2, y: p.y - p.height / 2, width: p.width, height: p.height }, bodyBox(foe))) {
      p.life = 0;
      const r = applyHit(match, attacker, foe, EMBER_BALL.damage, EMBER_BALL.hitstun, EMBER_BALL.blockstun, EMBER_BALL.pushback, p.x, p.y, '#ffb347');
      match.hitstop = Math.max(match.hitstop, r.hitstop);
      match.shake = Math.max(match.shake, 5);
      events |= r.events;
    }
  }
  match.projectiles = match.projectiles.filter((p) => p.life > 0 && p.x > -80 && p.x < FIELD.width + 80);
  return events;
}

function updateParticles(match, dt) {
  for (const p of match.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    p.life -= dt;
  }
  match.particles = match.particles.filter((p) => p.life > 0);
}

function endRound(match, winner) {
  match.roundWinner = winner;
  if (winner) winner.wins += 1;
  match.phase = 'roundEnd';
  match.phaseTime = 0;
  const loser = winner ? match.fighters[1 - winner.index] : null;
  if (loser) {
    loser.state = STATE_KO;
    loser.stateTime = 0;
    loser.attack = null;
    loser.lunge = null;
    loser.vx = 0;
  }
  if (winner) {
    winner.state = STATE_WIN;
    winner.stateTime = 0;
    winner.attack = null;
    winner.lunge = null;
    winner.vx = 0;
  }
  if (winner && winner.wins >= ROUNDS_TO_WIN) {
    match.winner = winner;
    match.phase = 'matchEnd';
  }
  return EVENT_KO | EVENT_ROUND_END | (match.winner ? EVENT_MATCH_END : 0);
}

/** Advance the match one fixed step. `inputs` is [p1, p2] control objects. */
export function stepMatch(match, inputs, dt) {
  match.time += dt;
  match.shake = Math.max(0, match.shake - dt * 30);
  updateParticles(match, dt);

  if (match.hitstop > 0) {
    match.hitstop -= dt;
    return 0;
  }

  if (match.phase === 'intro') {
    match.phaseTime += dt;
    if (match.phaseTime >= 1.6) {
      match.phase = 'fight';
      match.phaseTime = 0;
    }
    return 0;
  }

  if (match.phase === 'roundEnd' || match.phase === 'matchEnd') {
    match.phaseTime += dt;
    for (const f of match.fighters) {
      f.stateTime += dt;
      if (f.state === STATE_KO) {
        // The loser sinks slightly and stays down.
        f.y = Math.min(FIELD.groundY, f.y + 20 * dt);
      }
    }
    return 0;
  }

  // Fighting.
  match.timer -= dt;
  let events = 0;
  const [a, b] = match.fighters;
  events |= updateFighter(match, a, b, inputs[0], dt);
  events |= updateFighter(match, b, a, inputs[1], dt);
  separate(match);
  events |= updateProjectiles(match, dt);

  if (a.health <= 0 || b.health <= 0) {
    const winner = a.health <= 0 && b.health <= 0 ? (a.health >= b.health ? a : b) : a.health > 0 ? a : b;
    events |= endRound(match, winner);
  } else if (match.timer <= 0) {
    match.timer = 0;
    const winner = a.health === b.health ? null : a.health > b.health ? a : b;
    events |= endRound(match, winner);
  }
  return events;
}

export function nextRound(match) {
  if (match.winner) return;
  match.round += 1;
  startRound(match);
}

export function resetMatch(match) {
  match.fighters[0].wins = 0;
  match.fighters[1].wins = 0;
  match.round = 1;
  match.winner = null;
  startRound(match);
}
