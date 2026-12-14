// Synthesized WebAudio sound, no audio files: sword clangs, bow twangs, ember booms,
// healing chimes, phase drums and a small victory fanfare. Created lazily on the first
// click or keypress, as browsers require; M or the speaker button mutes it.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch { ctx = null; }
    }
    if (ctx?.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  function noise(dur, gain = 0.1, filterFreq = 1200, delay = 0) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + delay;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = filterFreq;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(t);
  }
  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    unlock() { ensure(); },
    click() { tone(660, 0.06, 'triangle', 0.06); },
    select() { tone(520, 0.09, 'triangle', 0.08); tone(780, 0.1, 'triangle', 0.06, null, 0.05); },
    step() { noise(0.05, 0.035, 500); },
    sword() { noise(0.14, 0.14, 3200); tone(190, 0.16, 'square', 0.05, 90); },
    bow() { tone(900, 0.16, 'sawtooth', 0.045, 240); noise(0.12, 0.05, 2400); },
    magic() { tone(220, 0.4, 'sawtooth', 0.09, 660); noise(0.35, 0.12, 700); },
    blast() { noise(0.5, 0.22, 240); tone(90, 0.5, 'sine', 0.2, 40); },
    miss() { noise(0.16, 0.07, 1800); },
    crit() { noise(0.2, 0.18, 2600); tone(1180, 0.22, 'square', 0.07, 590); },
    heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.08, null, i * 0.09)); },
    death() { tone(220, 0.55, 'triangle', 0.12, 55); noise(0.3, 0.08, 400); },
    drum() { tone(72, 0.35, 'sine', 0.22, 48); tone(72, 0.35, 'sine', 0.18, 48, 0.22); },
    victory() { [392, 523, 659, 784, 1046].forEach((f, i) =>
      tone(f, 0.5, 'triangle', 0.13, null, i * 0.14)); },
    defeat() { [330, 262, 196, 131].forEach((f, i) =>
      tone(f, 0.6, 'triangle', 0.12, null, i * 0.22)); },
  };
}
