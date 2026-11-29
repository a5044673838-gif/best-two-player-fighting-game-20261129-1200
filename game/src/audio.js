// Sound, synthesized with WebAudio only — no audio files, no network. The
// context is created on the first user gesture, so nothing plays before the
// player has interacted with the page.

export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, endFreq, duration, type, volume, delay = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noise(duration, volume, filterFreq, delay = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock() { ensure(); },
    punch() { noise(0.09, 0.5, 900); tone(160, 60, 0.1, 'sine', 0.5); },
    kick() { noise(0.12, 0.55, 700); tone(120, 45, 0.14, 'sine', 0.55); },
    block() { tone(1200, 900, 0.05, 'square', 0.15); noise(0.04, 0.2, 3000); },
    jump() { tone(280, 520, 0.12, 'sine', 0.2); },
    dash() { noise(0.14, 0.3, 1800); },
    special() { tone(900, 180, 0.28, 'sawtooth', 0.22); noise(0.25, 0.3, 2400); },
    ko() { tone(90, 30, 0.7, 'sine', 0.8); noise(0.5, 0.6, 500); },
    bell() { tone(880, 880, 0.5, 'sine', 0.3); tone(1320, 1320, 0.4, 'sine', 0.18, 0.05); },
    win() { tone(523, 523, 0.18, 'triangle', 0.3); tone(659, 659, 0.18, 'triangle', 0.3, 0.16); tone(784, 784, 0.4, 'triangle', 0.3, 0.32); },
  };
}
