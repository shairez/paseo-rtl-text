import { Platform } from "react-native";

// This plugin typechecks without the DOM library. Declare only what this module uses.
declare const document: {
  createElement(tag: string): { textContent: string; remove(): void };
  head: { appendChild(node: unknown): void };
};

export const RTL_ROOT_TEST_ID = "rtl-text-root";

// Each block (paragraph, heading, quote) picks its own direction from its first strong letter,
// so an English line inside a Hebrew message stays left-to-right. Not on every element: on an
// inline span "plaintext" isolates the text from its block. A list item keeps the list's
// direction so its text stays beside the marker; only the item's text gets its own direction.
// Table cells follow the table's direction; Paseo pins default columns to the left inline,
// hence !important (centered columns are kept). A number-only cell has no letter to detect.
// Code blocks are left-to-right (Paseo already styles inline code that way).
const ROOT = `[data-testid="${RTL_ROOT_TEST_ID}"]`;
const BLOCKS = ["p", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote"];
const CSS = `
${BLOCKS.map((tag) => `${ROOT} ${tag}`).join(", ")} { unicode-bidi: plaintext; text-align: start; }
${ROOT} li > span { unicode-bidi: plaintext; }
${ROOT} td:not([style*="center"]), ${ROOT} th:not([style*="center"]) { text-align: start !important; }
${ROOT} pre, ${ROOT} pre * { direction: ltr; unicode-bidi: isolate; text-align: left; }
`;

/** Web only: add the stylesheet and return a function that removes it. Native platforms rely on
 * the `direction` style alone. */
export function installRtlStyles(): () => void {
  if (Platform.OS !== "web") return () => {};
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);
  return () => style.remove();
}
