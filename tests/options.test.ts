import { describe, expect, test } from "vitest";
import { DEFAULT_OPTIONS, formatBitrate, getOutputDuration, parseBitrate, type Options } from "../src/options";
import type { VideoInfo } from "../src/probe";
import { validate } from "../src/validate";
import { info, options } from "./helpers";

test.each([
  ["1000K", 1_000_000],
  ["1000k", 1_000_000],
  ["1.5M", 1_500_000],
  [" 2 M ", 2_000_000],
  ["800000", 800_000],
  ["", null],
  ["0", null],
  ["-5K", null],
  ["fast", null],
  ["1.2.3M", null],
])("parseBitrate(%j)", (text, expected) => {
  expect(parseBitrate(text)).toBe(expected);
});

test("formatBitrate", () => {
  expect(formatBitrate(1_500_000)).toBe("1500K");
  expect(formatBitrate(1_234_567)).toBe("1234567");
});

test("getOutputDuration", () => {
  expect(getOutputDuration(options(), info())).toBe(100);
  expect(getOutputDuration(options({ start: 10, end: 70, speed: 2 }), info())).toBe(30);
  expect(getOutputDuration(options(), info({ duration: null }))).toBeNull();
  expect(getOutputDuration(options({ end: 5 }), info({ duration: null }))).toBe(5);
});

describe("validate", () => {
  test("accepts the defaults", () => {
    expect(validate(DEFAULT_OPTIONS, info())).toEqual([]);
    expect(validate(DEFAULT_OPTIONS, info({ duration: null, fps: null }))).toEqual([]);
  });

  test("accepts an end time equal to the duration, also if rounded up", () => {
    expect(validate(options({ end: 100 }), info())).toEqual([]);
    expect(validate(options({ end: 6.62 }), info({ duration: 6.613333 }))).toEqual([]);
  });

  test.each<[string, Partial<Options>, keyof Options, Partial<VideoInfo>?]>([
    ["negative start", { start: -1 }, "start"],
    ["start after the video", { start: 100 }, "start"],
    ["zero end", { end: 0 }, "end"],
    ["end before start", { start: 50, end: 40 }, "end"],
    ["end after the video", { end: 101 }, "end"],
    ["fractional width", { width: 10.5 }, "width"],
    ["zero height", { height: 0 }, "height"],
    ["zero FPS", { fps: 0 }, "fps"],
    ["zero speed", { speed: 0 }, "speed"],
    ["NaN speed", { speed: NaN }, "speed"],
    ["zero bitrate", { bitrate: 0 }, "bitrate"],
    ["zero target size", { mode: "size", targetSizeMB: 0 }, "targetSizeMB"],
    ["too long for the target size", { mode: "size", keepAudio: true }, "targetSizeMB", { duration: 600 }],
    ["target size with unknown duration", { mode: "size" }, "targetSizeMB", { duration: null }],
  ])("rejects %s", (_, changes, field, infoChanges) => {
    expect(validate(options(changes), info(infoChanges)).map((problem) => problem.field)).toEqual([field]);
  });

  test("ignores the setting of the other mode", () => {
    expect(validate(options({ mode: "size", bitrate: 0 }), info())).toEqual([]);
    expect(validate(options({ targetSizeMB: 0 }), info())).toEqual([]);
  });
});
