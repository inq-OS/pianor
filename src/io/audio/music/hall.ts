import type { Rng } from '../../../core/sound/music';

/** A long soft hall made from decaying, slightly dulled noise, a little different on each side: an impulse for a convolver. */
export function hallOf(context: BaseAudioContext, decay: number, rng: Rng): AudioBuffer {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.ceil(rate * Math.min(6, decay * 3.5)), rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      low = 0.7 * low + 0.3 * (rng() * 2 - 1);
      data[i] = low * Math.exp(-i / (rate * decay)) * Math.min(1, i / (rate * 0.02));
    }
  }
  return buffer;
}
