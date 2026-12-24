export interface TelemetrySample {
  recoilDeg: number;
  shots: number;
}

const BURST_SECONDS = 1.2;
const CYCLE_SECONDS = 2;
const PEAK_DEG = 6;
const SHOTS_PER_BURST = 12;

/** Synthetic recoil that matches the sample clip: it climbs during a burst, then the aim comes back down. */
export function sampleAt(mediaTime: number): TelemetrySample {
  const time = Math.max(0, mediaTime) % CYCLE_SECONDS;
  if (time < BURST_SECONDS) {
    const progress = time / BURST_SECONDS;
    return { recoilDeg: PEAK_DEG * progress, shots: Math.floor(progress * SHOTS_PER_BURST) + 1 };
  }
  return { recoilDeg: PEAK_DEG * (1 - (time - BURST_SECONDS) / (CYCLE_SECONDS - BURST_SECONDS)), shots: SHOTS_PER_BURST };
}

/** Playback rate from the frames the browser really presented; null until half a second has been measured. */
export function createFpsMeter(windowMs = 1000) {
  let frames: Array<{ now: number; presented: number }> = [];
  return {
    add(now: number, presented: number): number | null {
      frames.push({ now, presented });
      frames = frames.filter((frame) => frame.now >= now - windowMs);
      const first = frames[0];
      if (!first || now - first.now < windowMs / 2) return null;
      return ((presented - first.presented) * 1000) / (now - first.now);
    },
    reset() {
      frames = [];
    },
  };
}
