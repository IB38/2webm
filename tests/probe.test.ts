import { expect, test } from "vitest";
import { parseProbe } from "../src/probe";

const video = { codec_type: "video", width: 1920, height: 1080, avg_frame_rate: "30000/1001", r_frame_rate: "30/1" };
const format = { duration: "6.613333", bit_rate: "2425113" };

test("reads video details", () => {
  expect(parseProbe({ streams: [{ codec_type: "audio" }, video], format })).toEqual({
    duration: 6.613333,
    width: 1920,
    height: 1080,
    fps: 30000 / 1001,
    bitrate: 2425113,
    hasAudio: true,
  });
});

test("falls back to r_frame_rate", () => {
  expect(parseProbe({ streams: [{ ...video, avg_frame_rate: "0/0" }], format }).fps).toBe(30);
});

test("handles missing details", () => {
  const result = parseProbe({ streams: [{ codec_type: "video", width: 8, height: 6, r_frame_rate: "0/0" }] });
  expect(result).toEqual({ duration: null, width: 8, height: 6, fps: null, bitrate: null, hasAudio: false });
});

test("swaps width and height of rotated videos", () => {
  const rotated = { ...video, side_data_list: [{ rotation: -90 }] };
  expect(parseProbe({ streams: [rotated], format })).toMatchObject({ width: 1080, height: 1920 });
});

test("ignores cover art", () => {
  const cover = { ...video, disposition: { attached_pic: 1 } };
  expect(() => parseProbe({ streams: [cover, { codec_type: "audio" }], format })).toThrow("no video");
});
