import { expect, test } from "vitest";
import { DEFAULT_FORM, type FormValues } from "../src/form";
import { deserializeForm, serializeForm } from "../src/storage";

const custom: FormValues = {
  start: "", end: "", width: "640", height: "", fps: "24", speed: "2", codec: "vp8", keepAudio: true,
  mode: "size", bitrate: "2M", targetSizeMB: "6", strictBitrate: true, preset: "fast",
};

test("remembers settings", () => {
  expect(deserializeForm(serializeForm(custom))).toEqual(custom);
});

test("doesn't remember trim times", () => {
  expect(deserializeForm(serializeForm({ ...custom, start: "1:00", end: "2:00" }))).toEqual(custom);
  expect(deserializeForm('{"start":"1:00"}')).toEqual(DEFAULT_FORM);
});

test.each([null, "", "not json", "null", "5", "[]"])("ignores invalid data: %j", (json) => {
  expect(deserializeForm(json)).toEqual(DEFAULT_FORM);
});

test("ignores invalid and unknown values, but keeps the rest", () => {
  const json = JSON.stringify({ codec: "av1", keepAudio: "yes", width: 640, fps: "24", other: "x" });
  expect(deserializeForm(json)).toEqual({ ...DEFAULT_FORM, fps: "24" });
});
