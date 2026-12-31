const RELOADED_KEY = "coi-reloaded";
const READY_TIMEOUT_MS = 5000;

/**
 * Makes the page cross-origin isolated through the service worker, reloading it once if needed.
 * Returns the reason if that is not possible, or null if the page is isolated.
 */
export async function ensureIsolation(): Promise<string | null> {
  if (window.crossOriginIsolated) {
    sessionStorage.removeItem(RELOADED_KEY);
    return null;
  }
  if (!("serviceWorker" in navigator)) return "service workers are not available";

  try {
    // If the browser blocks service workers, these can stay pending forever
    await Promise.race([
      navigator.serviceWorker.register("./coi-sw.js").then(() => navigator.serviceWorker.ready),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timed out")), READY_TIMEOUT_MS)),
    ]);
  } catch (error) {
    return `service worker failed to register (${error})`;
  }

  // Reload only once, otherwise a browser that ignores the headers would reload forever
  if (sessionStorage.getItem(RELOADED_KEY)) return "the browser did not isolate the page";
  sessionStorage.setItem(RELOADED_KEY, "1");
  location.reload();
  return new Promise(() => {});
}
