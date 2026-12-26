// Short tones made in the browser, so there are no sound files.
let ctx: AudioContext | null = null;
const tone = (freq: number, at: number, length: number, gain: number, type: OscillatorType = 'sine') => {
  if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + length + 0.02);
};
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
export function play(kind: 'right' | 'wrong' | 'end', muted: boolean, streak = 1) {
  if (muted) return;
  try {
    ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume();
    if (kind === 'right') { const f = SCALE[Math.min(streak, SCALE.length) - 1] ?? SCALE[0]!; tone(f, 0, 0.16, 0.07); tone(f * 1.5, 0.05, 0.2, 0.045); }
    if (kind === 'wrong') tone(196, 0, 0.18, 0.06, 'triangle');
    if (kind === 'end') [0, 2, 3, 5].forEach((n, i) => tone(SCALE[n]!, i * 0.09, 0.3, 0.06));
  } catch { /* no sound is fine */ }
}
