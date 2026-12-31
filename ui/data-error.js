// Shown when the saved rounds cannot be opened. Nothing is deleted, and trying again often helps.

import { h, mainButton, secondaryButton } from "./dom.js";
import { warningIcon } from "./icons.js";
import { sheetScreen } from "./sheet.js";
import { t } from "./text.js";

export function dataErrorScreen({ onRetry, onPlay }) {
  return sheetScreen({
    className: "data-error", title: t("Your saved progress could not be opened"),
    content: [warningIcon(), h("p", {}, t("Nothing has been deleted.")), mainButton(t("Try again"), onRetry),
      secondaryButton(t("Play without saving"), onPlay)],
  });
}
