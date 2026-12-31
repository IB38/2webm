import { describe, expect, test } from "vitest";
import { endFromSkipLast, parseBitrate } from "../src/options";
import { parseTime } from "../src/time";
import { argsFor, valueOf } from "./helpers";

test("default options match 2w-4c.ps1", () => {
  expect(argsFor().join(" ")).toBe(
    "-i in.mp4 -c:v libvpx-vp9 -pix_fmt yuv420p -crf 20 -b:v 1000K -auto-alt-ref 0 -row-mt 1 -xerror -an out.webm",
  );
});

describe("script parameters", () => {
  test("SkipFirst", () => {
    const args = argsFor({ start: parseTime("1:30") });
    expect(args.slice(0, 3)).toEqual(["-ss", "90", "-i"]);
  });

  test("SkipLast", () => {
    const args = argsFor({ end: endFromSkipLast(100, 30) });
    expect(args.slice(0, 3)).toEqual(["-to", "70", "-i"]);
  });

  test("SkipFirst and SkipLast", () => {
    expect(argsFor({ start: 10, end: 70 }).slice(0, 5)).toEqual(["-ss", "10", "-to", "70", "-i"]);
  });

  test("W and H", () => {
    expect(valueOf(argsFor({ width: 640 }), "-vf")).toBe("scale=640:-1");
    expect(valueOf(argsFor({ height: 360 }), "-vf")).toBe("scale=-1:360");
    expect(valueOf(argsFor({ width: 640, height: 360 }), "-vf")).toBe("scale=640:360");
  });

  test("Bitrate", () => {
    expect(valueOf(argsFor({ bitrate: 2_500_000 }), "-b:v")).toBe("2500K");
    expect(valueOf(argsFor({ bitrate: 1234 }), "-b:v")).toBe("1234");
  });

  test("Fps", () => {
    expect(valueOf(argsFor({ fps: 23.976 }), "-vf")).toBe("fps=23.976");
  });

  test("Duration (as speed)", () => {
    expect(valueOf(argsFor({ speed: 2 }), "-vf")).toBe("setpts=PTS/2");
    expect(argsFor({ speed: 2 })).not.toContain("-af");
  });

  test("KeepAudio", () => {
    const args = argsFor({ keepAudio: true });
    expect(valueOf(args, "-c:a")).toBe("libvorbis");
    expect(args).not.toContain("-an");
    expect(args).not.toContain("-af");
  });

  test("KeepAudio is ignored if there is no audio", () => {
    const args = argsFor({ keepAudio: true, speed: 2 }, { hasAudio: false });
    expect(args).toContain("-an");
    expect(args).not.toContain("-af");
  });

  test("Vp8", () => {
    const args = argsFor({ codec: "vp8" });
    expect(valueOf(args, "-c:v")).toBe("libvpx");
    expect(args).not.toContain("-row-mt");
  });

  test("StrictBitrate", () => {
    const args = argsFor({ strictBitrate: true });
    expect(valueOf(args, "-maxrate")).toBe("1000K");
    expect(valueOf(args, "-bufsize")).toBe("2000K");
  });

  test("AutoSize", () => {
    const args = argsFor({ mode: "size", keepAudio: true });
    expect(valueOf(args, "-b:v")).toBe("140K");
    expect(valueOf(args, "-vf")).toBe("fps=30");
  });
});

test("fast preset", () => {
  expect(valueOf(argsFor({ preset: "fast" }), "-cpu-used")).toBe("4");
  expect(argsFor()).not.toContain("-cpu-used");
});

describe("bugs of the script", () => {
  test("slowing down with FPS doesn't lose frames: speed is applied first", () => {
    const args = argsFor({ speed: 0.5, fps: 10, width: 640 });
    expect(valueOf(args, "-vf")).toBe("setpts=PTS/0.5,fps=10,scale=640:-1");
  });

  test.each([
    [1 / 3, "atempo=0.5,atempo=0.666667"],
    [0.25, "atempo=0.5,atempo=0.5"],
    [0.5, "atempo=0.5"],
    [1.5, "atempo=1.5"],
    [2, "atempo=2"],
    [5, "atempo=2,atempo=2,atempo=1.25"],
  ])("audio speed %f stays in atempo's range", (speed, expected) => {
    expect(valueOf(argsFor({ speed, keepAudio: true }), "-af")).toBe(expected);
  });

  test("decimal bitrate has the right buffer size", () => {
    const args = argsFor({ bitrate: parseBitrate("1.5M")!, strictBitrate: true });
    expect(valueOf(args, "-maxrate")).toBe("1500K");
    expect(valueOf(args, "-bufsize")).toBe("3000K");
  });

  test("SkipLast accepts the same time formats as SkipFirst", () => {
    const args = argsFor({ end: endFromSkipLast(100, parseTime("0:30")!) });
    expect(valueOf(args, "-to")).toBe("70");
  });
});
