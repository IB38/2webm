/** Converts "90", "1:30" or "0:01:30.5" to seconds. Returns null if the text is not a valid time */
export function parseTime(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length > 3) return null;
  // Only the last part can have a fraction
  const valid = parts.every((part, i) => (i === parts.length - 1 ? /^(\d+\.?\d*|\.\d+)$/ : /^\d+$/).test(part));
  if (!valid) return null;
  // Minutes and seconds after a colon must be below 60
  if (parts.slice(1).some((part) => Number(part) >= 60)) return null;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

/** Converts seconds to "0:06.15" or "1:01:30" */
export function formatTime(seconds: number): string {
  const totalMs = Math.round(Math.max(seconds, 0) * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor(totalMs / 60_000) % 60;
  const wholeSeconds = Math.floor(totalMs / 1000) % 60;
  const ms = totalMs % 1000;

  const pad = (value: number) => String(value).padStart(2, "0");
  const fraction = ms ? `.${String(ms).padStart(3, "0").replace(/0+$/, "")}` : "";
  return `${hours ? `${hours}:${pad(minutes)}` : minutes}:${pad(wholeSeconds)}${fraction}`;
}
