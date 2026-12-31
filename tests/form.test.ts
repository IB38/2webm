import { describe, expect, test } from "vitest";
import { DEFAULT_FORM, parseForm, type FormValues } from "../src/form";
import { DEFAULT_OPTIONS } from "../src/options";
import { info } from "./helpers";

const parse = (changes: Partial<FormValues> = {}) => parseForm({ ...DEFAULT_FORM, ...changes }, info());

test("the default form gives the default options", () => {
  expect(parse()).toEqual({ options: DEFAULT_OPTIONS, problems: [] });
});

test("reads all fields", () => {
  const { options, problems } = parse({
    start: "0:10", end: "1:10.5", width: " 640 ", height: "360", fps: "29.97", speed: "1.5x", codec: "vp8",
    keepAudio: true, bitrate: "1.5M", strictBitrate: true, preset: "fast",
  });
  expect(problems).toEqual([]);
  expect(options).toEqual({
    start: 10, end: 70.5, width: 640, height: 360, fps: 29.97, speed: 1.5, codec: "vp8",
    keepAudio: true, mode: "bitrate", bitrate: 1_500_000, targetSizeMB: 4, strictBitrate: true, preset: "fast",
  });
});

test("accepts a decimal comma", () => {
  expect(parse({ speed: "0,5" }).options.speed).toBe(0.5);
});

test("cleared fields get their defaults", () => {
  expect(parse({ speed: "", bitrate: "" })).toEqual({ options: DEFAULT_OPTIONS, problems: [] });
});

describe("problems", () => {
  test.each<[keyof FormValues, string]>([
    ["start", "abc"], ["end", "1:99"], ["width", "wide"], ["height", "-5"], ["fps", "x"], ["speed", "fast"], ["bitrate", "lots"],
  ])("%s: %s", (field, value) => {
    expect(parse({ [field]: value }).problems.map((problem) => problem.field)).toEqual([field]);
  });

  test("includes the checks against the video", () => {
    expect(parse({ start: "200" }).problems[0].field).toBe("start");
  });

  test("ignores the setting of the other mode", () => {
    expect(parse({ mode: "size", bitrate: "lots" }).problems).toEqual([]);
    expect(parse({ mode: "bitrate", targetSizeMB: "big" }).problems).toEqual([]);
  });
});
