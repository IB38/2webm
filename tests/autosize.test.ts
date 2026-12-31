import { describe, expect, test } from "vitest";
import { estimateSize, getEncodingTarget, suggestForSize } from "../src/autosize";
import { info, options } from "./helpers";

const size = (changes = {}) => options({ mode: "size", ...changes });

describe("suggestForSize", () => {
  // Same inputs and results as real runs of 2w-4c.ps1 -AutoSize
  test("matches the script", () => {
    expect(suggestForSize(size(), info({ duration: 6.15, fps: 20 }))).toEqual({ bitrate: 4_364_000, fps: null });
    expect(suggestForSize(size({ keepAudio: true }), info({ fps: 59.58 }))).toEqual({ bitrate: 140_000, fps: 29.79 });
    expect(suggestForSize(size({ start: 10, end: 70, fps: 24 }), info())).toEqual({ bitrate: 447_000, fps: 24 });
  });

  test("uses the target size", () => {
    const small = suggestForSize(size({ targetSizeMB: 3 }), info()).bitrate;
    const large = suggestForSize(size({ targetSizeMB: 6 }), info()).bitrate;
    expect(large / small).toBeCloseTo(2, 1);
  });

  test("takes speed into account", () => {
    const normal = suggestForSize(size(), info({ duration: 10 })).bitrate;
    const doubled = suggestForSize(size({ speed: 2 }), info({ duration: 10 })).bitrate;
    expect(doubled / normal).toBeCloseTo(2, 2);
  });

  test("reserves bitrate for audio only if there is audio", () => {
    const silent = suggestForSize(size(), info()).bitrate;
    expect(suggestForSize(size({ keepAudio: true }), info()).bitrate).toBe(silent - 128_000);
    expect(suggestForSize(size({ keepAudio: true }), info({ hasAudio: false })).bitrate).toBe(silent);
  });

  test("reduces FPS from what a slowed down video has", () => {
    expect(suggestForSize(size({ speed: 0.5 }), info()).fps).toBe(15);
  });

  test("limits reduced FPS to 30", () => {
    expect(suggestForSize(size(), info({ fps: 144 })).fps).toBe(30);
  });

  test("keeps FPS if it is unknown", () => {
    expect(suggestForSize(size(), info({ fps: null })).fps).toBeNull();
  });
});

test("bitrate mode uses the given values", () => {
  expect(getEncodingTarget(options({ bitrate: 700_000, fps: 12 }), info())).toEqual({ bitrate: 700_000, fps: 12 });
});

test("estimateSize", () => {
  expect(estimateSize(options(), info({ duration: 8 }))).toBe(1_000_000);
  expect(estimateSize(options({ keepAudio: true }), info({ duration: 8 }))).toBe(1_128_000);
  expect(estimateSize(options(), info({ duration: null }))).toBeNull();
});
