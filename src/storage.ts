import { DEFAULT_FORM, type FormValues } from "./form";

const STORAGE_KEY = "2webm-settings";

/** Trim times belong to one video, so they are not remembered */
const REMEMBERED = (Object.keys(DEFAULT_FORM) as (keyof FormValues)[]).filter((key) => key !== "start" && key !== "end");

const CHOICES: { [K in keyof FormValues]?: readonly FormValues[K][] } = {
  codec: ["vp9", "vp8"],
  mode: ["bitrate", "size"],
  preset: ["balanced", "fast"],
};

export function serializeForm(form: FormValues): string {
  return JSON.stringify(Object.fromEntries(REMEMBERED.map((key) => [key, form[key]])));
}

/** Ignores everything that isn't valid, for example because it was saved by another version */
export function deserializeForm(json: string | null): FormValues {
  const form: FormValues = { ...DEFAULT_FORM };
  let saved: unknown;
  try {
    saved = JSON.parse(json ?? "");
  } catch {
    return form;
  }
  if (typeof saved !== "object" || saved === null) return form;

  for (const key of REMEMBERED) {
    const value = (saved as Record<string, unknown>)[key];
    const choices = CHOICES[key] as readonly unknown[] | undefined;
    if (typeof value === typeof DEFAULT_FORM[key] && (!choices || choices.includes(value))) {
      Object.assign(form, { [key]: value });
    }
  }
  return form;
}

// Storage can be blocked by browser settings. The app then works without remembering anything
export function loadForm(): FormValues {
  try {
    return deserializeForm(localStorage.getItem(STORAGE_KEY));
  } catch {
    return { ...DEFAULT_FORM };
  }
}

export function saveForm(form: FormValues): void {
  try {
    localStorage.setItem(STORAGE_KEY, serializeForm(form));
  } catch {
    // See above
  }
}
