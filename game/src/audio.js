// Synthesized WebAudio sound: no files, no network. A soft war-drum loop
// under steel, bowstrings, thornfire and mending chimes.
let ctx = null;
let master = null;
let muted = false;
let drumTimer = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startDrums();
  } catch (e) { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, vol, filterFreq) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = filterFreq; filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t);
}

// A slow heartbeat drum: two low thumps, then a breath.
function startDrums() {
  if (!ctx || drumTimer) return;
  const beat = () => {
    tone(64, 0.28, 'sine', 0.16, 42);
    setTimeout(() => tone(58, 0.22, 'sine', 0.1, 40), 260);
  };
  beat();
  drumTimer = setInterval(beat, 2400);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08); },
  move() { noise(0.12, 0.05, 500); },
  sword() { noise(0.16, 0.16, 2600); tone(190, 0.14, 'square', 0.05, 90); },
  bow() { tone(900, 0.18, 'sawtooth', 0.04, 240); noise(0.1, 0.06, 1800); },
  fire() { noise(0.4, 0.14, 700); tone(140, 0.35, 'sawtooth', 0.05, 60); },
  heal() { tone(523, 0.25, 'sine', 0.09); setTimeout(() => tone(784, 0.35, 'sine', 0.09), 110); },
  crit() { noise(0.25, 0.22, 3200); tone(1180, 0.3, 'square', 0.07, 320); },
  death() { tone(220, 0.5, 'triangle', 0.14, 55); noise(0.3, 0.1, 400); },
  hurt() { tone(160, 0.16, 'square', 0.08, 110); },
  turn() { tone(440, 0.09, 'triangle', 0.06); },
  win() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.12), i * 150)); },
  lose() { [330, 262, 196, 147].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'triangle', 0.12), i * 180)); },
};
