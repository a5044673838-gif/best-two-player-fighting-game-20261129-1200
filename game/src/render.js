// Everything on screen: the arena, the two fighters drawn as original vector
// figures, the HUD, the effects and the menu screens. The renderer only
// paints state — it never changes it. The canvas is a fixed 1280x800 logical
// area, scaled to fit the window.

import { FIELD, FIGHTERS, MAX_HEALTH, PALETTE, FONT } from './config.js';
import { MOVES } from './moves.js';
import { STATE_ATTACK, STATE_BLOCK, STATE_HIT, STATE_KO, STATE_WIN } from './fighters.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let buttons = [];
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(w / FIELD.width, h / FIELD.height);
    offsetX = (w - FIELD.width * scale) / 2;
    offsetY = (h - FIELD.height * scale) / 2;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
  }
  resize();
  window.addEventListener('resize', resize);

  /** Convert a client click to logical arena coordinates. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return { x: (clientX - rect.left - offsetX) / scale, y: (clientY - rect.top - offsetY) / scale };
  }

  function drawButton(x, y, w, h, label, sub) {
    ctx.fillStyle = '#2b2140';
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 ${sub ? 30 : 34}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 - (sub ? 12 : 0));
    if (sub) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `400 17px ${FONT}`;
      ctx.fillText(sub, x + w / 2, y + h / 2 + 20);
    }
    buttons.push({ id: label, x, y, width: w, height: h });
  }

  function drawArena(match) {
    // Backdrop and crowd.
    ctx.fillStyle = PALETTE.arenaTop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.crowd;
    for (let row = 0; row < 3; row += 1) {
      for (let i = 0; i < 26; i += 1) {
        const x = 30 + i * 48 + (row % 2) * 24;
        const y = 120 + row * 46;
        ctx.globalAlpha = 0.5 + ((i * 7 + row * 13) % 10) / 28;
        ctx.beginPath();
        ctx.arc(x, y, 13, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Arena glow and floor.
    const glow = ctx.createRadialGradient(640, 420, 60, 640, 420, 560);
    glow.addColorStop(0, 'rgba(255, 122, 47, 0.20)');
    glow.addColorStop(0.55, 'rgba(56, 198, 232, 0.10)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.floor;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.strokeStyle = PALETTE.floorLine;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.stroke();
    // Centre emblem on the floor.
    ctx.strokeStyle = 'rgba(255, 210, 63, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(640, FIELD.groundY + 44, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(640, FIELD.groundY + 44);
    ctx.lineTo(640, FIELD.groundY + 78);
    ctx.stroke();
  }

  function drawFighter(f) {
    const def = f.def;
    const feetY = f.y;
    const cx = f.x;
    const t = f.stateTime;
    const bob = f.state === STATE_ATTACK ? 0 : Math.sin(matchTime * 3 + f.index * 2.1) * 2;
    const flash = f.flash > 0;

    ctx.save();
    // Ground shadow.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(cx, FIELD.groundY + 8, 46, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.state === STATE_KO) {
      // Lying flat, face up.
      ctx.translate(cx, FIELD.groundY - 14);
      ctx.rotate(f.facing * 0.06);
      ctx.fillStyle = def.dark;
      roundRect(ctx, -78, -16, 156, 30, 14);
      ctx.fill();
      ctx.fillStyle = def.skin;
      ctx.beginPath();
      ctx.arc(f.facing * 92, -6, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.hair;
      ctx.beginPath();
      ctx.arc(f.facing * 92 - f.facing * 8, -14, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.translate(cx, feetY);
    ctx.scale(f.facing, 1);
    const crouch = f.state === STATE_BLOCK ? 14 : 0;
    const lean = f.state === STATE_WIN ? -0.08 : f.state === STATE_HIT ? -0.22 : 0.06;
    ctx.rotate(lean);

    const hipY = -88 + crouch;
    const shoulderY = -138 + crouch;
    const headY = -158 + crouch + bob * 0.4;

    // Attack extension: 0 at rest, 1 at full reach.
    let armExt = 0;
    let legExt = 0;
    if (f.state === STATE_ATTACK && f.attack) {
      const m = f.attack.move;
      const p = t / (m.startup + m.active);
      armExt = f.attack.name === 'jab' ? Math.min(1, p) * (t > m.startup + m.active ? 0.4 : 1) : 0;
      legExt = f.attack.name === 'kick' ? Math.min(1, p) : 0;
      if (f.attack.name === 'special') armExt = Math.min(1, p) * 0.9;
    }
    const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 : 0;
    const jumpTuck = f.state === 'jump' ? 22 : 0;

    const broad = def.build === 'brawler';
    const torsoW = broad ? 56 : 42;
    const legW = broad ? 15 : 11;
    const armW = broad ? 13 : 10;

    // Back leg.
    limb(ctx, 0, hipY, -16 - walkSwing, 0 - jumpTuck, legW, def.dark);
    // Front leg (extends for a kick).
    limb(ctx, 0, hipY, 20 + walkSwing + legExt * 72, -34 - legExt * 18, legW, def.dark);
    // Torso.
    ctx.fillStyle = flash ? '#ffffff' : def.primary;
    roundRect(ctx, -torsoW / 2, shoulderY, torsoW, hipY - shoulderY + 8, 12);
    ctx.fill();
    // Belt and chest mark.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-torsoW / 2, hipY - 8, torsoW, 7);
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(6, shoulderY + 20, 6, 0, Math.PI * 2);
    ctx.fill();
    // Back arm.
    limb(ctx, -4, shoulderY + 8, -26, shoulderY + 44, armW, def.secondary);
    // Head.
    ctx.fillStyle = flash ? '#ffffff' : def.skin;
    ctx.beginPath();
    ctx.arc(8, headY, 19, 0, Math.PI * 2);
    ctx.fill();
    // Hair: Ash wears a spiky ember crest; Glace a flowing ice ponytail.
    ctx.fillStyle = flash ? '#ffffff' : def.hair;
    if (def.id === 'ash') {
      ctx.beginPath();
      ctx.moveTo(-12, headY - 8);
      ctx.lineTo(-2, headY - 34);
      ctx.lineTo(6, headY - 14);
      ctx.lineTo(14, headY - 32);
      ctx.lineTo(20, headY - 12);
      ctx.lineTo(26, headY - 20);
      ctx.lineTo(24, headY + 2);
      ctx.lineTo(-12, headY + 4);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(4, headY - 8, 19, Math.PI * 0.9, Math.PI * 2.05);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-12, headY - 12);
      ctx.quadraticCurveTo(-52, headY - 30 - Math.sin(matchTime * 4) * 6, -64, headY + 26);
      ctx.quadraticCurveTo(-40, headY + 8, -16, headY + 6);
      ctx.closePath();
      ctx.fill();
    }
    // Eye.
    ctx.fillStyle = '#14101d';
    ctx.beginPath();
    ctx.arc(16, headY - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // Front arm (extends for a jab / special).
    const fistX = 24 + armExt * 66;
    const fistY = shoulderY + 26 - armExt * 10;
    limb(ctx, 6, shoulderY + 8, fistX, fistY, armW, def.secondary);
    ctx.fillStyle = flash ? '#ffffff' : def.skin;
    ctx.beginPath();
    ctx.arc(fistX, fistY, 9, 0, Math.PI * 2);
    ctx.fill();
    // Block guard shimmer.
    if (f.state === STATE_BLOCK) {
      ctx.strokeStyle = 'rgba(155, 232, 255, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(44, shoulderY + 34, 34, -Math.PI / 2.4, Math.PI / 2.4);
      ctx.stroke();
    }
    // Special glow on the fist.
    if (f.state === STATE_ATTACK && f.attack && f.attack.name === 'special' && f.attack.fired === false) {
      ctx.fillStyle = def.id === 'ash' ? 'rgba(255, 150, 60, 0.8)' : 'rgba(155, 232, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(fistX, fistY, 16 + Math.sin(matchTime * 20) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Lunge trail for Glace's ice slash.
    if (f.lunge) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#9be8ff';
      ctx.fillRect(Math.min(f.x, f.x - f.facing * 150), f.y - 130, 150, 10);
      ctx.restore();
    }
  }

  function drawProjectiles(match) {
    for (const p of match.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
      grad.addColorStop(0, '#fff3c4');
      grad.addColorStop(0.5, p.colour);
      grad.addColorStop(1, 'rgba(255, 90, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 30, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles(match) {
    for (const p of match.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawHealthBar(x, y, w, fighter, alignRight) {
    ctx.fillStyle = PALETTE.healthBack;
    roundRect(ctx, x, y, w, 26, 6);
    ctx.fill();
    const frac = Math.max(0, fighter.health / MAX_HEALTH);
    const fillW = Math.max(0, (w - 6) * frac);
    ctx.fillStyle = frac > 0.3 ? PALETTE.healthFull : PALETTE.healthLow;
    if (alignRight) roundRect(ctx, x + 3 + (w - 6 - fillW), y + 3, fillW, 20, 4);
    else roundRect(ctx, x + 3, y + 3, fillW, 20, 4);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, 26, 6);
    ctx.stroke();
    // Special-ready lamp.
    ctx.fillStyle = fighter.specialReady ? fighter.def.accent : '#5a4a72';
    ctx.beginPath();
    ctx.arc(alignRight ? x - 18 : x + w + 18, y + 13, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = alignRight ? 'right' : 'left';
    ctx.textBaseline = 'middle';
    const nameX = alignRight ? x + w : x;
    ctx.fillText(`${fighter.def.short}  ·  ${fighter.def.title}`, nameX, y + 44);
  }

  function drawHUD(match) {
    const [a, b] = match.fighters;
    drawHealthBar(60, 28, 480, a, false);
    drawHealthBar(740, 28, 480, b, true);
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = a.wins > i ? '#ffd23f' : '#3a2c55';
      ctx.beginPath();
      ctx.arc(76 + i * 26, 84, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = b.wins > i ? '#ffd23f' : '#3a2c55';
      ctx.beginPath();
      ctx.arc(1204 - i * 26, 84, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Timer.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 590, 20, 100, 56, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.timer;
    ctx.font = `700 38px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.ceil(Math.max(0, match.timer))), 640, 50);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText(`ROUND ${match.round}`, 640, 96);
  }

  function drawBanner(text, sub, colour) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 16, 0.55)';
    ctx.fillRect(0, 260, FIELD.width, 180);
    ctx.fillStyle = colour;
    ctx.font = `800 84px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 640, 330);
    if (sub) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `400 26px ${FONT}`;
      ctx.fillText(sub, 640, 400);
    }
    ctx.restore();
  }

  let matchTime = 0;

  function draw(match, screen) {
    matchTime = match.time;
    buttons = [];
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.save();
    if (match.shake > 0) {
      ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
    }
    drawArena(match);
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 72px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('EMBER vs FROST', 640, 190);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `400 26px ${FONT}`;
      ctx.fillText('A two-player fighting game — one screen, two fighters, three rounds.', 640, 240);
      // The two fighters, posed on the title screen.
      const demoA = { ...match.fighters[0], x: 430, y: FIELD.groundY, state: 'idle', stateTime: 0, walkPhase: 0, flash: 0, lunge: null, attack: null };
      const demoB = { ...match.fighters[1], x: 850, y: FIELD.groundY, state: 'idle', stateTime: 0, walkPhase: 0, flash: 0, lunge: null, attack: null };
      drawFighter(demoA);
      drawFighter(demoB);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 24px ${FONT}`;
      ctx.fillText('ASH MARLOWE', 430, 660);
      ctx.fillText('GLACE WYNTER', 850, 660);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `400 18px ${FONT}`;
      ctx.fillText('P1 — A/D move · W jump · S block · F jab · G kick · H special · Shift dash', 640, 700);
      ctx.fillText('P2 — Arrows move/jump/block · 1/2/3 or , . / jab/kick/special · Shift dash', 640, 728);
      drawButton(490, 440, 300, 64, 'FIGHT', 'or press Space');
      ctx.restore();
      return;
    }

    drawHUD(match);
    drawProjectiles(match);
    for (const f of match.fighters) drawFighter(f);
    drawParticles(match);

    if (screen === SCREEN_PLAY) {
      if (match.phase === 'intro') {
        drawBanner(match.round === 1 ? 'ROUND 1' : `ROUND ${match.round}`, 'Get ready…', PALETTE.timer);
      } else if (match.phase === 'roundEnd' && !match.winner) {
        const w = match.roundWinner;
        drawBanner('K.O.!', w ? `${w.def.name} takes the round` : 'Time — a draw', PALETTE.ko);
      }
    } else if (screen === SCREEN_PAUSED) {
      drawBanner('PAUSED', 'Press P or click Resume to keep fighting', PALETTE.text);
      drawButton(490, 460, 300, 64, 'RESUME', 'or press P');
    } else if (screen === SCREEN_OVER) {
      const w = match.winner;
      drawBanner(w ? `${w.def.short} WINS!` : 'DRAW', w ? `${w.def.name} — ${w.def.title}` : 'No one takes the match', '#ffd23f');
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 26px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${match.fighters[0].def.short} ${match.fighters[0].wins} — ${match.fighters[1].wins} ${match.fighters[1].short}`, 640, 430);
      drawButton(490, 480, 300, 64, 'REMATCH', 'or press Space');
    }
    ctx.restore();
  }

  return { draw, toLogical, buttons: () => buttons };
}
