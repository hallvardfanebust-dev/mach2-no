// Use without the internet. The service worker in sw.js keeps the whole game on the device.
//
// A new version is fetched in the background while the old one is played, and is taken into use the next time the
// game is opened: never in the middle of a round.

const LONGEST_WAIT = 1500;

/** True when a waiting version takes over and the page is loaded again. Call it before anything is shown. */
export async function startOffline() {
  const workers = navigator.serviceWorker;
  if (!workers) return false;
  try {
    const waiting = (await workers.getRegistration())?.waiting;
    if (waiting && workers.controller) {
      const changed = new Promise((resolve) => workers.addEventListener("controllerchange", () => resolve(true), { once: true }));
      // The worker says no when the game is open in another window too.
      waiting.postMessage("take-over");
      const late = new Promise((resolve) => setTimeout(resolve, LONGEST_WAIT, false));
      if (await Promise.race([changed, late])) {
        location.reload();
        return true;
      }
    }
  } catch (error) {
    console.warn("Offline", error);
  }
  // Not waited for: the game starts at once, and the files are kept while it runs.
  workers.register(new URL("sw.js", import.meta.url)).catch((error) => console.warn("Offline", error));
  return false;
}

/**
 * Looks for a new version now. The browser itself only looks when the game is opened, so a game that has been open since
 * before a release would need two restarts. The help page promises that one is enough.
 */
export function fetchNewVersion() {
  navigator.serviceWorker?.getRegistration().then((registration) => registration?.update()).catch(() => {});
}
