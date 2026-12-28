import { Platform } from "react-native";
import { type Direction, firstLetterDirection, hasRtl, looseTokens, paragraphDirection } from "./direction";

// This plugin typechecks without the DOM library. Declare only what this module uses.
interface DomNode {
  nodeType: number;
  textContent: string | null;
  parentNode: DomNode | null;
  childNodes: ArrayLike<DomNode>;
  insertBefore(node: DomNode, before: DomNode | null): void;
  removeChild(node: DomNode): void;
  appendChild(node: DomNode): void;
}
interface DomText extends DomNode {
  data: string;
  splitText(offset: number): DomText;
}
interface DomElement extends DomNode {
  tagName: string;
  parentElement: DomElement | null;
  matches(selector: string): boolean;
  closest(selector: string): DomElement | null;
  querySelector(selector: string): DomElement | null;
  querySelectorAll(selector: string): ArrayLike<DomElement>;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  remove(): void;
}
declare const MutationObserver: new (callback: (records: { type: string; target: DomNode }[]) => void) => {
  observe(target: DomNode, options: { childList: true; characterData: true; subtree: true }): void;
  disconnect(): void;
  takeRecords(): unknown[];
};
type AnimationListener = (event: { animationName: string; target: unknown }) => void;
declare const document: {
  createElement(tag: string): DomElement;
  head: DomNode;
  querySelectorAll(selector: string): ArrayLike<DomElement>;
  addEventListener(type: "animationstart", listener: AnimationListener): void;
  removeEventListener(type: "animationstart", listener: AnimationListener): void;
};
declare function setTimeout(callback: () => void, ms: number): number;
declare function clearTimeout(timer: number): void;

export const RTL_ROOT_TEST_ID = "rtl-text-root";

const DIR = "data-rtl-text-dir";
const LINE = "data-rtl-text-line";
const TOKEN = "data-rtl-text-token";
const SEEN = "rtl-text-seen";

/** Your messages: plain text, one line a paragraph. Chat Polish draws the ones with code as parts of its own. */
const YOURS = '[data-testid="user-message"] [data-message-text]';
const YOURS_PART = "[data-cp-md-text]";
/** Drawn Markdown: an agent's reply, or the same text in a row another plugin draws. */
const REPLY = "[data-paseo-markdown-image-sources]";
const PARAGRAPHS = ["p", "h1", "h2", "h3", "h4", "h5", "h6"];
const BLOCKS = [...PARAGRAPHS, "li > span", "ul", "ol", "blockquote", "table"].join(", ");

// Until a paragraph is marked, the browser goes by its first letter. A mark at the start of a line is an empty element
// whose invisible direction letter is drawn by the stylesheet: it is not in the text, so copying, finding in the chat
// and every plugin that reads the message get exactly what was written.
// Paseo's own spacing (list markers, the quote's bar) follows the direction by itself. Default table columns are pinned
// to the left inline, hence !important; centered ones are kept. A quote's bar and its Copy button change sides together;
// :not(#id) only makes the rule stronger than another plugin's fixed left padding.
// Off while Chat Polish draws a message, so that it starts anew, and the message is marked, when Paseo's own text comes back.
const CSS = `
@keyframes ${SEEN} { to { --rtl-text-seen: 1; } }
${YOURS}, ${YOURS} ${YOURS_PART}, ${REPLY} { animation: ${SEEN} 1ms; }
${YOURS}[data-cp-md] { animation: none; }
${YOURS}, ${YOURS} ${YOURS_PART}, ${PARAGRAPHS.map((tag) => `${REPLY} ${tag}`).join(", ")} { unicode-bidi: plaintext; text-align: start; }
[${LINE}="rtl"]::before { content: "\\200F"; }
[${LINE}="ltr"]::before { content: "\\200E"; }
[${TOKEN}], ${YOURS_PART} code { direction: ltr; unicode-bidi: isolate; }
${REPLY} [${DIR}] { unicode-bidi: isolate; text-align: start; }
${REPLY} [${DIR}="rtl"] { direction: rtl; }
${REPLY} [${DIR}="ltr"] { direction: ltr; }
${REPLY} [${DIR}] code { direction: ltr; unicode-bidi: isolate; }
${REPLY} [${DIR}] a { unicode-bidi: plaintext; }
${REPLY} blockquote[${DIR}="rtl"]:not(#rtl-text) { padding-left: 32px !important; padding-right: 14px !important; }
${REPLY} blockquote[${DIR}="rtl"] > [data-paseo-markdown-ignore] { left: 4px !important; right: auto !important; }
${REPLY} table[${DIR}="rtl"] :is(td, th) { unicode-bidi: plaintext; }
${REPLY} table[${DIR}="rtl"] :is(td, th):not([style*="center"]) { text-align: right !important; }
${REPLY} [${DIR}] :is(pre, [data-paseo-markdown-tag="pre"]) { direction: ltr; unicode-bidi: isolate; text-align: left; }
`;

/** What marking did to one text: the nodes it added, and Paseo's own text nodes with the words they had and have. */
interface Cuts {
  added: DomNode[];
  own: Map<DomText, { whole: string; left: string }>;
  children: number;
}
/** The messages whose own text nodes were cut. Paseo (React) still holds those nodes and may write to them. */
const cuts = new WeakMap<DomNode, Cuts>();

let watcher: InstanceType<typeof MutationObserver> | undefined;

/**
 * From Paseo 0.22.5 a message is built from several pieces, and a command or a file in it can become a pill after it was
 * marked: React then rewrites its own piece, and the words cut off it would stay behind, doubled. So when a cut message
 * changes, the cuts are undone and it is marked again, before the browser paints.
 */
function repair(root: DomElement, written: Set<DomNode>): void {
  const cut = cuts.get(root);
  // While Chat Polish draws the message, its nodes are set aside as they are and come back the same way.
  if (!cut || root.querySelector("[data-cp-md-part]")) return;
  // The words alone can't tell: React's new text can be exactly what a cut had left.
  const own = [...cut.own].map(([node, { whole, left }]) => ({ node, whole, theirs: written.has(node) || node.data !== left }));
  if (own.every(({ node, theirs }) => !theirs && node.parentNode) && cut.added.every((node) => node.parentNode) && root.childNodes.length === cut.children) return;
  for (const node of cut.added) node.parentNode?.removeChild(node);
  for (const { node, whole, theirs } of own) if (!theirs) node.data = whole;
  cuts.delete(root);
  markLines(root);
  watcher?.takeRecords();
}

interface Piece {
  /** The node itself, or for code and other elements drawn as one thing, that element. */
  node: DomNode;
  text: boolean;
  start: number;
  end: number;
}

function piecesOf(root: DomElement): { pieces: Piece[]; text: string } {
  const pieces: Piece[] = [];
  let text = "";
  const visit = (parent: DomNode) => {
    for (const node of Array.from(parent.childNodes)) {
      const own = node.textContent ?? "";
      const isText = node.nodeType === 3;
      if (!isText && (node as DomElement).matches("span:not([data-cp-ref], [data-token-source])")) {
        visit(node);
        continue;
      }
      pieces.push({ node, text: isText, start: text.length, end: text.length + own.length });
      text += own;
    }
  };
  visit(root);
  return { pieces, text };
}

/**
 * Marks the lines of one plain text, and only those the browser would get wrong: every element put into the page costs,
 * also in the plugins that react to it. From the last line to the first, so the offsets before it
 * stay true.
 */
function markLines(root: DomElement): void {
  if (!hasRtl(root.textContent ?? "") || root.querySelector(`[${LINE}], [${TOKEN}]`)) return;
  const { pieces, text } = piecesOf(root);
  const cut: Cuts = { added: [], own: new Map(), children: 0 };
  const split = (node: DomText, offset: number) => {
    if (!cut.added.includes(node) && !cut.own.has(node)) cut.own.set(node, { whole: node.data, left: "" });
    const rest = node.splitText(offset);
    cut.added.push(rest);
    return rest;
  };
  const insert = (offset: number, element: DomElement) => {
    const piece = pieces.find((p) => p.start <= offset && offset < p.end);
    if (!piece) return;
    const before = offset === piece.start ? piece.node : piece.text ? split(piece.node as DomText, offset - piece.start) : null;
    if (!before) return;
    if (offset > piece.start) piece.end = offset;
    before.parentNode?.insertBefore(element, before);
    cut.added.push(element);
  };
  const isolate = (start: number, end: number) => {
    const piece = pieces.find((p) => p.text && p.start <= start && end <= p.end);
    if (!piece) return;
    const node = piece.node as DomText;
    if (end < piece.end) split(node, end - piece.start);
    const token = split(node, start - piece.start);
    piece.end = start;
    const span = document.createElement("span");
    span.setAttribute(TOKEN, "");
    token.parentNode?.insertBefore(span, token);
    span.appendChild(token);
    cut.added.push(span);
    // Nothing is left of the piece: the line's mark goes before the token.
    if (start === piece.start) {
      piece.node = span;
      piece.text = false;
      piece.end = end;
    }
  };
  let end = text.length;
  while (end >= 0) {
    const start = end === 0 ? 0 : text.lastIndexOf("\n", end - 1) + 1;
    const line = text.slice(start, end);
    const direction = paragraphDirection(line);
    if (direction) {
      const loose = direction === "rtl" ? looseTokens(line) : [];
      for (const token of [...loose].reverse()) isolate(start + token.start, start + token.end);
      // The browser skips what is isolated when it looks for the first letter: code, and the tokens above.
      let first = line;
      for (const { start: from, end: to } of [...loose, ...pieces.filter((p) => !p.text).map((p) => ({ start: p.start - start, end: p.end - start }))]) {
        if (to > 0 && from < line.length) first = first.slice(0, Math.max(from, 0)) + " ".repeat(Math.min(to, line.length) - Math.max(from, 0)) + first.slice(to);
      }
      if (firstLetterDirection(first) !== direction) {
        const mark = document.createElement("span");
        mark.setAttribute(LINE, direction);
        insert(start, mark);
      }
    }
    end = start - 1;
  }
  if (cut.added.length === 0 || !root.matches(YOURS)) return;
  for (const [node, words] of cut.own) words.left = node.data;
  cut.children = root.childNodes.length;
  cuts.set(root, cut);
  watcher?.observe(root, { childList: true, characterData: true, subtree: true });
  // Our own cuts are no change of Paseo's: they must not start a repair, which would cut again, for ever.
  watcher?.takeRecords();
}

function markYours(root: DomElement): void {
  const parts = Array.from(root.querySelectorAll(YOURS_PART));
  if (parts.length > 0) parts.forEach(markLines);
  else if (!root.querySelector("pre, [data-cp-md-part]")) markLines(root);
}

function setDirection(element: DomElement, direction: Direction | null): void {
  if (element.getAttribute(DIR) === direction) return;
  if (direction) element.setAttribute(DIR, direction);
  else element.removeAttribute(DIR);
}

/** Marks the blocks of one drawn Markdown text: each paragraph for itself, a list and a table as a whole. */
function markReply(root: DomElement): void {
  if (!hasRtl(root.textContent ?? "")) return;
  for (const block of Array.from(root.querySelectorAll(BLOCKS))) {
    // A nested list keeps its markers on the side of the list it is in.
    if (block.matches("li ul, li ol")) continue;
    const text = block.textContent ?? "";
    // A paragraph the browser gets right by itself stays unmarked: each mark is one more style pass for its row.
    const direction = paragraphDirection(text);
    const own = block.matches("ul, ol, blockquote, table") || block.querySelector("code, a") ? null : firstLetterDirection(text);
    setDirection(block, own === direction ? null : direction);
  }
}

function markAll(): number {
  let length = 0;
  for (const root of Array.from(document.querySelectorAll(YOURS))) markYours(root);
  for (const root of Array.from(document.querySelectorAll(REPLY))) {
    markReply(root);
    length += root.textContent?.length ?? 0;
  }
  return length;
}

const FOLLOW_MS = 90;
/** Rounds without new text before following stops: Paseo paces a streamed reply, so its text comes later than its data. */
const FOLLOW_ROUNDS = 8;

export interface RtlMarks {
  /** Right-to-left text arrived or changed: mark it as it is drawn, then stop. */
  follow(): void;
  remove(): void;
}

/**
 * Web and desktop: Paseo's own rows stay, only the direction of their paragraphs is set. Nothing watches the page: a text
 * that appears says so once through the start of an empty animation, a text that grows is followed only while it does, and
 * only the messages that were cut are watched for a change of their own.
 */
export function installRtlMarks(): RtlMarks {
  if (Platform.OS !== "web") return { follow() {}, remove() {} };
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);
  const onSeen: AnimationListener = ({ animationName, target }) => {
    if (animationName !== SEEN) return;
    const element = target as DomElement;
    if (element.matches(REPLY)) markReply(element);
    else markYours(element.closest(YOURS) ?? element);
  };
  watcher = new MutationObserver((records) => {
    const changed = new Set(records.map(({ target }) => (target.nodeType === 1 ? (target as DomElement) : (target.parentNode as DomElement | null))?.closest(YOURS)));
    const written = new Set(records.filter(({ type }) => type === "characterData").map(({ target }) => target));
    for (const root of changed) if (root) repair(root, written);
  });
  document.addEventListener("animationstart", onSeen);
  let timer: number | undefined;
  let quiet = 0;
  let last = -1;
  const round = () => {
    const length = markAll();
    quiet = length === last ? quiet + 1 : 0;
    last = length;
    timer = quiet < FOLLOW_ROUNDS ? setTimeout(round, FOLLOW_MS) : undefined;
  };
  return {
    follow() {
      quiet = 0;
      timer ??= setTimeout(round, FOLLOW_MS);
    },
    remove() {
      if (timer !== undefined) clearTimeout(timer);
      document.removeEventListener("animationstart", onSeen);
      watcher?.disconnect();
      watcher = undefined;
      style.remove();
    },
  };
}
