// Synthesised sounds, no audio files: a kick thump, a referee's whistle and a
// goal cheer, all from one lazily-created AudioContext (browsers need a gesture
// before any sound plays, so the first key or click starts it).
export function createSound() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, gain, filterFreq, when = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + when;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    kick() {
      tone(150, 0.12, 'sine', 0.5, 0, 60);
      noise(0.06, 0.25, 900);
    },
    pass() {
      tone(320, 0.07, 'triangle', 0.25, 0, 240);
    },
    save() {
      tone(220, 0.1, 'square', 0.18, 0, 330);
    },
    whistle(blasts = 1) {
      for (let i = 0; i < blasts; i += 1) {
        tone(2350, 0.28, 'square', 0.12, i * 0.38);
        tone(2480, 0.28, 'square', 0.08, i * 0.38 + 0.02);
      }
    },
    goal() {
      noise(1.4, 0.5, 1400);
      tone(523, 0.16, 'triangle', 0.3, 0.05);
      tone(659, 0.16, 'triangle', 0.3, 0.2);
      tone(784, 0.3, 'triangle', 0.35, 0.35);
      tone(1047, 0.4, 'triangle', 0.3, 0.55);
    },
    click() {
      tone(660, 0.05, 'triangle', 0.2);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
