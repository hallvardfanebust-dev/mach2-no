// Written by Scripts/make-sw.py. Do not change by hand.
// Keeps the whole game on the device, so it works without the internet. See offline.js for how a new version arrives.

// The address is part of the name: every page on a domain shares the caches, and another copy must keep its own.
const OURS = `mach2 ${self.registration.scope} `;
const CACHE = `${OURS}3bddaa592d7b`;
/** Each file with the mark of what is in it. */
const FILES = [
  ["./", "0e6648e12cebe5f35d27c90e6445fc4e"],
  ["app.js", "765fc32a195190c5c3b6169fecc5bef7"],
  ["engine/answer.js", "bf2c00ba5539a90cfc9c8dee42208ad8"],
  ["engine/days.js", "59fbe4c5d0cab0e4e1c605d53b87262e"],
  ["engine/facts.js", "7ff730d3db48a3e3871900810ab7c966"],
  ["engine/hints.js", "e81a43db4dd7d1942382b5016a206768"],
  ["engine/history.js", "d1b60e478783737f7d9ad0e29e984db4"],
  ["engine/levels.js", "e9ffd57a284f0d66dbf0271114fc8f0e"],
  ["engine/numbers.js", "ea90344907ce81b9a36f7e0ee8475a79"],
  ["engine/player.js", "f4a59bac980a896769b460ef73264d9a"],
  ["engine/queue.js", "4da4887771ba2d0589db35c1e5da6a18"],
  ["engine/random.js", "66def40ae5db0c85a418c6847224f9d6"],
  ["engine/result.js", "a2765b92ea392e059b0e71cb065cfc81"],
  ["engine/round.js", "763fa8498a80512208df6b694e5b76ec"],
  ["engine/summary.js", "bfdb79e21b743731223c97c159a9481d"],
  ["engine/trophies.js", "bd0f8cfa1047137d5f9115db6a0850ad"],
  ["engine/tuning.js", "773d71a33701afac360d2b5a30451743"],
  ["fonts/nunito.ttf", "bb55a5ca5c2042335b3991af27c4d070"],
  ["icons/apple-touch-icon.png", "d2f5000891b107ea2835c22b3878a0d1"],
  ["icons/icon-192.png", "76b86398a46455c5761834c4153d4caf"],
  ["icons/icon-512.png", "8dabae9d965b83eaa0d39dc8ea738f03"],
  ["index.html", "0e6648e12cebe5f35d27c90e6445fc4e"],
  ["manifest.webmanifest", "458653da34ab830cb1f23c02ec1f7fe1"],
  ["offline.js", "94ee2af77d69d933ebbea363b931a8d9"],
  ["profile.js", "022e47aa300610f2f53b2ee3ee39b19f"],
  ["sounds/boom.wav", "fdeda3e77800f4578564e8faf6eaf5a0"],
  ["sounds/flyby.wav", "4e3fe760b7ddbc28e3f9cb0cd7e5e885"],
  ["sounds/new-record.wav", "e80b795eb22a9cab2347b03429d5b39f"],
  ["sounds/new-trophy.wav", "0916de83be9f71fb6c207cff2180e301"],
  ["sounds/star-1.wav", "b498eb9e993442ca390fb97d410bc74e"],
  ["sounds/star-2.wav", "ffb31b4ef415a579633858782bead364"],
  ["sounds/star-3.wav", "2feff8300e62106acbcc9421fbb7616a"],
  ["store.js", "e741914731e168683188e940439c2ffb"],
  ["style.css", "abf5a909e817d81e53d08bf0cea7b4b0"],
  ["text/en.json", "a79dbded74faf79aa5e2449e94bd9f62"],
  ["text/nb.json", "fa467aa4b923a08becadf675b4480e48"],
  ["ui/data-error.js", "bcdac29d8ea8804106a6474b223ede0d"],
  ["ui/dom.js", "837e156d76bc1063f9e571be2e886a5e"],
  ["ui/end.js", "431d12b37b6b5e90811dc3b2021a63ea"],
  ["ui/icons.js", "0fe5c2c709e6a7b0616b830d9b58ac0d"],
  ["ui/install.js", "eed44e2c10709a8b1b2ec6e8af99aa55"],
  ["ui/level-card.js", "308a1f13de5c3a7c2ccf6276efa4d778"],
  ["ui/levels.js", "84d8a44ff1119bdac01a272f34f0aca7"],
  ["ui/map.js", "da44114d877205e467a31fdb7a9bdf1b"],
  ["ui/marks.js", "289db2add90d62cf9e9d1b9e7a0d75ba"],
  ["ui/motion.js", "bcf0a952305363ac6de105abfdcd2ba1"],
  ["ui/palette.js", "4d9398414129f125044fc9193e459d62"],
  ["ui/plane.js", "46f5e46610cde6fe5eca814ca0046ef2"],
  ["ui/player.js", "e8642927ec2436c04bba86beb5a61b59"],
  ["ui/practice.js", "b4bd904d9c4c1d098368feefe4b42b74"],
  ["ui/round.js", "6c3376f11056580d9e161121ce2f6301"],
  ["ui/settings.js", "babe9ff27dbf66fb501c8e31da45e017"],
  ["ui/sheet.js", "8e2093ea0684babce2d442101dc58bab"],
  ["ui/sound.js", "b7e520095a585e5098b4bbae86a52a8c"],
  ["ui/text.js", "75e77ff118e1a95e8307d1d9bc048979"],
  ["ui/trophies.js", "fabe631c279dda6adbd297edc62e9e27"],
  ["ui/trophy.js", "cb6ffebd39b2605ed768da692526893a"],
];

self.addEventListener("install", (event) => {
  event.waitUntil(fetchAll().catch(async (error) => {
    await caches.delete(CACHE);
    throw error;
  }));
});

/**
 * Keeps the version only when every file is the one that belongs to it. While a new version is being put out, the host
 * may give new and old files together. Then this fails, the version on the device stays, and the browser tries again.
 */
async function fetchAll() {
  const cache = await caches.open(CACHE);
  await Promise.all(FILES.map(async ([file, mark]) => {
    // «reload»: from the server, not from the browser's own memory of an older version.
    const answer = await fetch(new Request(file, { cache: "reload" }));
    if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
    const found = new Uint8Array(await crypto.subtle.digest("SHA-256", await answer.clone().arrayBuffer()));
    if (!mark.match(/../g).every((byte, i) => parseInt(byte, 16) === found[i])) throw new Error(`${file} is from another version`);
    await cache.put(file, answer);
  }));
}

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name.startsWith(OURS) && name !== CACHE).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
});

self.addEventListener("message", (event) => {
  if (event.data !== "take-over") return;
  // Only when no other window has the game open: it may be in the middle of a round.
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true })
    .then((windows) => (windows.filter((window) => window.url.startsWith(self.registration.scope)).length <= 1 ? self.skipWaiting() : null)));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  // «?lang=nb» is the same page.
  event.respondWith(caches.open(CACHE)
    .then((cache) => cache.match(request, { ignoreSearch: true }))
    .then((kept) => kept ?? fetch(request)));
});
