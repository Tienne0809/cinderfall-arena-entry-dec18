// audio.js — procedural WebAudio: card snaps, hits, surge chime, fanfare.
// No audio files, no network. Starts on first user gesture.
let ctx = null, muted = false;
export function setMuted(m) { muted = m; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq, dur, type = "sine", gain = 0.12, slide = 0, delay = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  draw: () => tone(620, 0.08, "triangle", 0.05, 240),
  play: () => { tone(180, 0.12, "triangle", 0.14, -60); tone(880, 0.07, "sine", 0.06, 0, 0.03); },
  attack: () => tone(140, 0.16, "sawtooth", 0.1, -70),
  hurt: () => tone(220, 0.14, "square", 0.07, -120),
  spell: () => { tone(520, 0.2, "sine", 0.09, 520); tone(1040, 0.18, "sine", 0.05, 300, 0.06); },
  surge: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, "triangle", 0.1, 0, i * 0.09)),
  power: () => tone(340, 0.15, "triangle", 0.1, 340),
  error: () => tone(160, 0.12, "square", 0.06, -40),
  win: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, "triangle", 0.12, 0, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, "triangle", 0.1, 0, i * 0.16)),
};
