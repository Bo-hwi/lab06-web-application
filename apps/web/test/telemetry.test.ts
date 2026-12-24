import { describe, expect, it } from 'vitest';
import { createFpsMeter, sampleAt } from '../src/features/reels/telemetry';

describe('sampleAt', () => {
  it('climbs during the burst, recovers after it and repeats', () => {
    expect(sampleAt(0)).toEqual({ recoilDeg: 0, shots: 1 });
    expect(sampleAt(0.6).recoilDeg).toBeCloseTo(3);
    expect(sampleAt(1.6).recoilDeg).toBeCloseTo(3);
    expect(sampleAt(2.6).recoilDeg).toBeCloseTo(3);
  });
});

describe('createFpsMeter', () => {
  it('waits for half a second, then reports presented frames per second', () => {
    const meter = createFpsMeter();
    let fps: number | null = null;
    for (let i = 0; i <= 60; i += 1) {
      fps = meter.add((i * 1000) / 60, i);
      if (i < 29) expect(fps).toBeNull();
    }
    expect(fps).toBeCloseTo(60);
  });

  it('counts frames that were presented without a callback', () => {
    const meter = createFpsMeter();
    meter.add(0, 0);
    expect(meter.add(1000, 60)).toBeCloseTo(60);
  });
});
