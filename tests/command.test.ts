import { expect, test } from "vitest";
import { reduceTarget } from "../src/autosize";
import { asPath, cleanOutputName, formatCommand, getDefaultOutputName } from "../src/command";

test("getDefaultOutputName", () => {
  expect(getDefaultOutputName("my.clip.mp4")).toBe("my.clip.webm");
  expect(getDefaultOutputName("clip.webm")).toBe("clip-converted.webm");
});

test("cleanOutputName", () => {
  expect(cleanOutputName("clip")).toBe("clip.webm");
  expect(cleanOutputName("clip.WEBM")).toBe("clip.webm");
  expect(cleanOutputName(' a/b\\c:"d"?.webm ')).toBe("abcd.webm");
  expect(cleanOutputName("")).toBe("output.webm");
});

test("formatCommand quotes only what needs it", () => {
  expect(formatCommand(["-i", "in.mp4", "-vf", "fps=10,scale=640:-1"], "powershell")).toBe(
    "ffmpeg -i in.mp4 -vf 'fps=10,scale=640:-1'",
  );
});

test("formatCommand doesn't let file names run anything", () => {
  expect(formatCommand(["$(calc) it's.gif"], "powershell")).toBe("ffmpeg '$(calc) it''s.gif'");
  expect(formatCommand(["a\u2019;calc;\u2019.gif"], "powershell")).toBe("ffmpeg 'a\u2019\u2019;calc;\u2019\u2019.gif'");
  expect(formatCommand(["$(id) it's.gif"], "unix")).toBe("ffmpeg '$(id) it'\\''s.gif'");
});

test("asPath", () => {
  expect(asPath("-i.mp4")).toBe("./-i.mp4");
  expect(asPath("in.mp4")).toBe("in.mp4");
});

test("reduceTarget", () => {
  const megabyte = 1024 * 1024;
  expect(reduceTarget(4, 4, 5 * megabyte)).toBeCloseTo(3.04);
  // A second retry continues from the first one
  expect(reduceTarget(4, 3.04, 4.4 * megabyte)).toBeCloseTo(2.6255, 3);
});
