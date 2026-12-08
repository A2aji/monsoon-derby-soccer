// Monsoon Derby — synthesized sound: no audio files, everything is made by
// the Web Audio API at run time, so the game ships no network request.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let cheerNodes = null;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, gain, filterFreq) {
    const ac = ensure();
    if (!ac || muted) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    kick(power) {
      tone(140 + power * 60, 0.12, 'sine', 0.5, 55);
      noise(0.08, 0.25, 900);
    },
    pass() { tone(180, 0.07, 'sine', 0.25, 120); },
    whistle(long) {
      tone(2350, long ? 0.55 : 0.22, 'square', 0.12);
      setTimeout(() => tone(2350, long ? 0.4 : 0.16, 'square', 0.12), long ? 600 : 260);
      if (long) setTimeout(() => tone(2350, 0.5, 'square', 0.12), 1150);
    },
    post() { tone(620, 0.18, 'triangle', 0.3, 420); },
    cheer() {
      noise(1.6, 0.5, 1100);
      tone(392, 0.5, 'sawtooth', 0.08, 523);
      tone(523, 0.5, 'sawtooth', 0.06, 659);
    },
    save() { noise(0.7, 0.35, 1400); },
    startCheerLoop() {
      const ac = ensure();
      if (!ac || muted || cheerNodes) return;
      const len = ac.sampleRate * 2;
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 700;
      const g = ac.createGain();
      g.gain.value = 0.045;
      src.connect(filter).connect(g).connect(ac.destination);
      src.start();
      cheerNodes = { src, g };
    },
    setCrowd(level) {
      if (cheerNodes) cheerNodes.g.gain.value = 0.02 + level * 0.1;
    },
    stopCheerLoop() {
      if (cheerNodes) {
        try { cheerNodes.src.stop(); } catch (e) { /* already stopped */ }
        cheerNodes = null;
      }
    },
  };
}
