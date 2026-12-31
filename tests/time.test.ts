import { expect, test } from "vitest";
import { formatTime, parseTime } from "../src/time";

test.each([
  ["90", 90],
  ["1:30", 90],
  ["0:01:30", 90],
  ["1:00:00", 3600],
  [" 2.5 ", 2.5],
  [".5", 0.5],
  ["0:06.15", 6.15],
  ["", null],
  ["abc", null],
  ["-5", null],
  ["1:75", null],
  ["1:", null],
  ["1.5:30", null],
  ["1:2:3:4", null],
])("parseTime(%j)", (text, expected) => {
  expect(parseTime(text)).toBe(expected);
});

test.each([
  [0, "0:00"],
  [6.15, "0:06.15"],
  [90, "1:30"],
  [59.9999, "1:00"],
  [3725.5, "1:02:05.5"],
])("formatTime(%f)", (seconds, expected) => {
  expect(formatTime(seconds)).toBe(expected);
});
