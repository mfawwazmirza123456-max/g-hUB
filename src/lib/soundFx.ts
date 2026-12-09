let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      audioCtx = new Ctor();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(freq = 440, duration = 0.08, type: OscillatorType = "sine", gainVal = 0.08) {
  const ctx = getCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  gain.gain.setValueAtTime(gainVal, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function playSuccessChime() {
  playTone(523.25, 0.1, "triangle", 0.07);
  setTimeout(() => playTone(659.25, 0.12, "triangle", 0.07), 85);
  setTimeout(() => playTone(783.99, 0.16, "triangle", 0.07), 170);
}

export function playHitFx() {
  playTone(180, 0.09, "square", 0.05);
}

export function playRingPulse() {
  playTone(440, 0.14, "sine", 0.05);
  setTimeout(() => playTone(554.37, 0.18, "sine", 0.05), 160);
}
