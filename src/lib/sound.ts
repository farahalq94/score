// Short sounds made on the spot, so there are no files to download.
const MUTE = "game-night:mute";
let ctx: AudioContext | null = null;

export const muted = () => localStorage.getItem(MUTE) === "1";
export const setMuted = (m: boolean) => (m ? localStorage.setItem(MUTE, "1") : localStorage.removeItem(MUTE));

/** Browsers only allow sound after a tap, so call this from the tap that leads to one. */
export function wakeSound() {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {}
}
function notes(list: [freq: number, at: number, length: number][], type: OscillatorType, volume: number) {
  if (muted()) return;
  wakeSound();
  if (!ctx) return;
  for (const [freq, at, length] of list) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + at;
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + length);
  }
}
export const fanfare = () =>
  notes([[523, 0, 0.18], [523, 0.16, 0.18], [523, 0.32, 0.18], [698, 0.48, 0.5], [880, 0.62, 0.5], [1047, 0.8, 1.1], [698, 0.8, 1.1]], "triangle", 0.22);
/** Dice bouncing on a table. */
export const rattle = () =>
  notes([0, 0.11, 0.2, 0.34, 0.46, 0.62, 0.82, 1.0].map((at, i) => [i % 2 ? 190 : 260, at, 0.055] as [number, number, number]), "square", 0.1);
export const buzzer = () => notes([[440, 0, 0.18], [440, 0.25, 0.18], [330, 0.5, 0.6]], "square", 0.1);
