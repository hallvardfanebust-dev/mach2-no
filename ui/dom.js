// Small helpers for building the page. Text always goes in as text, never as HTML.

/** An element. `props` are attributes, except functions, which become event listeners: { class: "key", click: fn }. */
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (typeof value === "function") element.addEventListener(name, value);
    else element.setAttribute(name, value === true ? "" : value);
  }
  element.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}

/** An SVG drawing from the app's own markup. Decoration: hidden from screen readers. */
export function drawing(viewBox, markup, className = "") {
  const template = document.createElement("template");
  template.innerHTML = `<svg viewBox="${viewBox}" class="${className}" aria-hidden="true">${markup}</svg>`;
  return template.content.firstChild;
}

let ids = 0;
/** A name no other gradient on the page has. */
export const uniqueID = () => `g${ids += 1}`;

export const reducesMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function button(className, label, action, props = {}) {
  return h("button", { type: "button", class: className, click: action, ...props }, label);
}
export const mainButton = (label, action) => button("main-button", label, action);
export const secondaryButton = (label, action) => button("secondary-button", label, action);
export const roundButton = (icon, label, action, props) => button("round-button", icon, action, { "aria-label": label, ...props });
