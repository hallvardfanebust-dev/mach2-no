// Settings: the player, the sounds, and the links. And the web version's own pages on privacy and help.

import { soundIsOn, setSound } from "../profile.js";
import { h } from "./dom.js";
import { planeDrawing } from "./plane.js";
import { sheetScreen } from "./sheet.js";
import { t } from "./text.js";

const EMAIL = "mach2.support@gmail.com";
const APP_STORE = "https://apps.apple.com/app/id6826556616";

const row = (label, action, className = "setting-link") => h("button", { type: "button", class: `setting ${className}`, click: action }, label);
const group = (...rows) => h("div", { class: "setting-group" }, ...rows);

/** `onInstall` is null when the game already runs from the home screen. */
export function settingsScreen({ player, onPlayer, onInstall, onPrivacy, onHelp, onClose }) {
  const status = h("div", { class: "setting-status", role: "status" });
  const sound = h("button", { type: "button", class: "setting switch-row", role: "switch", "aria-checked": String(soundIsOn()) },
    t("Sound effects"), h("span", { class: "switch", "aria-hidden": "true" }));
  sound.addEventListener("click", () => {
    setSound(!soundIsOn());
    sound.setAttribute("aria-checked", soundIsOn());
  });
  /** The game's own address, without what is after it. */
  const address = new URL("./", location.href).href;
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: "Mach 2", url: address });
      else {
        await navigator.clipboard.writeText(address);
        status.textContent = t("web.linkCopied");
      }
    } catch (error) {
      // Closing the share sheet without choosing anything is not an error.
      if (error.name !== "AbortError") status.textContent = t("Something went wrong. Please try again.");
    }
  }
  return sheetScreen({
    className: "settings", title: t("Settings"), onClose,
    content: [
      group(row(h("span", { class: "setting-player" }, planeDrawing(player.plane, "setting-plane"), player.name), onPlayer, "player-row")),
      group(sound),
      group(onInstall && row(t("web.install.title"), onInstall, "setting-link install-row"), row(t("Share Mach 2"), share, "setting-link share-row"),
        row(t("Privacy Policy"), onPrivacy, "setting-link privacy-row"),
        row(t("web.help.title"), onHelp, "setting-link help-row")),
      status,
    ],
  });
}

export function privacyScreen({ onClose }) {
  return sheetScreen({
    className: "privacy", title: t("Privacy Policy"), onClose,
    content: ["web.privacy.nothing", "web.privacy.stored", "web.privacy.host"].map((key) => h("p", {}, t(key))),
  });
}

export function helpScreen({ onClose }) {
  const [before, after] = t("web.help.write", "\n").split("\n");
  return sheetScreen({
    className: "help", title: t("web.help.title"), onClose,
    content: [
      h("p", {}, t("web.help.restart")),
      h("p", {}, before, h("a", { href: `mailto:${EMAIL}` }, EMAIL), after),
      h("p", {}, t("web.help.app")),
      h("p", {}, h("a", { href: APP_STORE, target: "_blank", rel: "noopener" }, t("web.help.appStore"))),
    ],
  });
}
