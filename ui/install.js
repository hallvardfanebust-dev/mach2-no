// The card that tells how to put the game on the home screen. Then it opens as an app and works without the internet.

import { h, mainButton, secondaryButton } from "./dom.js";
import { t } from "./text.js";

export const isInstalled = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
/** A phone whose screen also takes a pen does not say «coarse». */
export const isTouchDevice = () => system() !== "other" || matchMedia("(pointer: coarse)").matches;

/** An iPad asks for the Mac's pages, and is told from a Mac by its touch screen. */
function system() {
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
  return /Android/.test(navigator.userAgent) ? "android" : "other";
}

/**
 * On an iPad the game can be a window on the screen. The iPad then lays its own buttons over the top left corner,
 * and tells the page nothing about them. The screen's size does not turn with the iPad, so the areas are compared.
 */
export function markWindow() {
  const isPart = outerWidth * outerHeight < screen.width * screen.height * 0.98;
  const isIPad = navigator.platform !== "iPhone" && system() === "ios";
  document.documentElement.classList.toggle("in-window", isPart && isIPad && isInstalled());
}

/** `prompt` is the browser's own offer to install, when it has made one. */
export function installCardSheet({ prompt, onUsed, onClose }) {
  const kind = system();
  // An iPhone has no such offer, and must always be told the way.
  const add = kind !== "ios" && prompt && mainButton(t("web.install.add"), () => {
    prompt.prompt();
    onUsed();
    onClose();
  });
  const close = (add ? secondaryButton : mainButton)(t(add ? "web.install.later" : "OK"), onClose);
  const element = h("div", { class: "dialog install-card", role: "dialog", "aria-modal": "true", "aria-label": t("web.install.title") },
    h("h2", {}, t("web.install.title")),
    h("p", {}, t("web.install.why")),
    add ? null : h("p", { class: "install-how" }, t(`web.install.${kind}`)),
    // On iPhone the app on the home screen has its own, empty memory.
    kind === "ios" ? h("p", { class: "install-note" }, t("web.install.iosNote")) : null,
    add || null, close);
  return { element, focus: add || close };
}
