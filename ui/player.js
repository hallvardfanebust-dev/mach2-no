// «Create player»: the name and the plane. The same screen changes them later; the progress stays.

import { PLANES, validatedName } from "../engine/player.js";
import { h, mainButton } from "./dom.js";
import { checkIcon } from "./icons.js";
import { planeDrawing } from "./plane.js";
import { sheetScreen } from "./sheet.js";
import { t } from "./text.js";

const PLANE_LABELS = { glow: "Glow plane", magenta: "Magenta plane", sunset: "Sunset plane", lime: "Lime plane" };

/** `player` is null the first time. `onClose` is left out then. `onDone` gets { name, plane }. */
export function playerScreen({ player, onDone, onClose }) {
  let plane = player?.plane ?? PLANES[0];
  const field = h("input", {
    id: "player-name", class: "name-field", type: "text", value: player?.name, placeholder: t("Name"), "aria-label": t("Name"),
    autocomplete: "off", autocapitalize: "words", spellcheck: "false", enterkeyhint: "done",
    input: () => { done.disabled = validatedName(field.value) === null; },
  });
  const submit = () => {
    const name = validatedName(field.value);
    if (name !== null) onDone({ name, plane });
  };
  const done = mainButton(t(player ? "Done" : "Start"), submit);
  done.disabled = validatedName(field.value) === null;

  const tiles = PLANES.map((each) => h("button", {
    type: "button", class: "plane-tile", "data-plane": each, "aria-label": t(PLANE_LABELS[each]),
    click: () => { plane = each; mark(); },
  }, planeDrawing(each, "tile-plane"), h("span", { class: "tile-check" }, checkIcon())));
  const mark = () => tiles.forEach((tile) => tile.setAttribute("aria-pressed", tile.dataset.plane === plane));
  mark();

  const form = h("form", { class: "player-form", submit: (event) => { event.preventDefault(); field.blur(); submit(); } },
    field, h("h2", {}, t("Plane")), h("div", { class: "plane-picker" }, ...tiles));
  return sheetScreen({ className: "player", title: t(player ? "web.player" : "Create player"), content: [form], footer: done, onClose });
}
