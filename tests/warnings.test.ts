import { expect, test } from "vitest";
import { estimateMinutes, getOutputDimensions, getWarnings } from "../src/warnings";
import { info, options } from "./helpers";

const gif = info({ duration: 6.15, width: 800, height: 800, fps: 20, hasAudio: false });
const warn = (changes = {}, video = gif, size = 1000) => getWarnings(options(changes), video, size, true).join("\n");

test("getOutputDimensions", () => {
  expect(getOutputDimensions(options(), info())).toEqual({ width: 1920, height: 1080 });
  expect(getOutputDimensions(options({ width: 640 }), info())).toEqual({ width: 640, height: 360 });
  expect(getOutputDimensions(options({ height: 360 }), info())).toEqual({ width: 640, height: 360 });
  expect(getOutputDimensions(options({ width: 100, height: 100 }), info())).toEqual({ width: 100, height: 100 });
});

test("estimateMinutes is close to measured times", () => {
  // Measured: 18-22 s, 81-84 s and 7.7 s for the GIF, 103-107 s for the video
  expect(estimateMinutes(options(), gif, true)! * 60).toBeCloseTo(16, 0);
  expect(estimateMinutes(options(), gif, false)! * 60).toBeCloseTo(79, 0);
  expect(estimateMinutes(options({ codec: "vp8" }), gif, true)! * 60).toBeCloseTo(8, 0);
  expect(estimateMinutes(options(), info({ duration: 6.6 }), true)).toBeGreaterThan(1.5);
  expect(estimateMinutes(options(), info({ duration: null }), true)).toBeNull();
});

test("nothing to warn about", () => {
  expect(warn()).toBe("");
});

test("long conversions", () => {
  expect(warn({}, info())).toContain("41 minutes or more. Use Fast encoding or");
  expect(warn({ preset: "fast" }, info())).toContain("21 minutes or more. Use a smaller width");
  expect(warn({ width: 320, end: 5 }, info())).not.toContain("minutes");
});

test("low quality", () => {
  expect(warn({ mode: "size" }, info())).toContain("Quality will be low");
  expect(warn({ mode: "size", width: 480 }, info())).not.toContain("Quality will be low");
});

test("enlarging", () => {
  expect(warn({ width: 1000 })).toContain("larger than the original");
  expect(warn({ width: 800 })).toBe("");
});

test("large files", () => {
  expect(warn({}, gif, 3 * 1024 ** 3)).toContain("over 2 GB");
});
