/**
 * Each recording begins with 8 to 16 ms before its string sounds (the key going down, and the MP3's own padding), so a
 * played note came that much after the metronome's click at the same moment, and not equally late from key to key. The
 * piano starts each sample where its sound does. Pure arithmetic on the decoded samples, so it is tested without a browser.
 */

/** The sound has begun at this share of the attack's loudest moment. */
const HEARD_SHARE = 0.05;
/** The attack's loudest moment is looked for in this much of the recording, in seconds. */
const ATTACK_S = 0.2;
/** Started this much before the sound is heard, in seconds, and faded in over it, so the cut never clicks. */
const LEAD_S = 0.002;

/** Where to start a recording, in seconds from its beginning; fades in the moment before the sound, in place. */
export function promptStart(channels: readonly Float32Array[], sampleRate: number): number {
  const attack = Math.min(channels[0]?.length ?? 0, Math.round(ATTACK_S * sampleRate));
  const levelAt = (i: number): number => channels.reduce((loudest, channel) => Math.max(loudest, Math.abs(channel[i]!)), 0);
  let peak = 0;
  for (let i = 0; i < attack; i++) peak = Math.max(peak, levelAt(i));
  if (peak === 0) return 0;
  let heard = 0;
  while (levelAt(heard) < peak * HEARD_SHARE) heard++;
  const lead = Math.round(LEAD_S * sampleRate);
  const start = heard - lead;
  if (start <= 0) return 0;
  for (const channel of channels) for (let i = 0; i < lead; i++) channel[start + i]! *= i / lead;
  return start / sampleRate;
}
