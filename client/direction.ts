const RTL_LETTERS = /[\u0590-\u05FF\u0600-\u06FF\u0700-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
const ANY_RTL = new RegExp(RTL_LETTERS.source);
const LATIN = /[A-Za-z]/g;
const FIRST_LETTER = /\p{L}/u;
/** Code, links, paths and flags in plain text: they read left-to-right whatever stands around them. */
const TOKEN = /`[^`\n]+`|https?:\/\/\S+|(?<![\w/])(?:~|\.{1,2}|[\w.@][\w.@-]*)?\/[\w./@~-]+|(?<![\w-])--[\w-]+(?:=[\w./-]+)?/g;
const TRAILING = /[.,;:!?)\]}'"]+$/;

/** Strip code, links and paths so English technical tokens don't outvote the prose. */
function proseOnly(text: string): string {
  return text
    .replace(/```[\s\S]*?(```|$)/g, " ")
    .replace(/`[^`\n]*`/g, " ")
    .replace(/\]\([^)]*\)/g, "]")
    .replace(TOKEN, " ");
}

export type Direction = "rtl" | "ltr";

/** Cheap: most chats have no right-to-left letter, and nothing more is done for them. */
export function hasRtl(text: string): boolean {
  return ANY_RTL.test(text);
}

function rtlShare(text: string): { rtl: number; share: number } {
  const prose = proseOnly(text);
  const rtl = prose.match(RTL_LETTERS)?.length ?? 0;
  return { rtl, share: rtl === 0 ? 0 : rtl / (rtl + (prose.match(LATIN)?.length ?? 0)) };
}

/**
 * Under half on purpose: Hebrew and Arabic are written without most vowels, so a sentence with a few English nouns in
 * it often has more Latin letters than its own.
 */
const RTL_SHARE = 0.3;

/** True when the message is mostly right-to-left prose. */
export function isMostlyRtl(text: string): boolean {
  const { rtl, share } = rtlShare(text);
  return rtl >= 3 && share >= RTL_SHARE;
}

/** One paragraph's direction by its letters, not by its first one; null when it has no right-to-left letter at all. */
export function paragraphDirection(text: string): Direction | null {
  if (!hasRtl(text)) return null;
  return rtlShare(text).share >= RTL_SHARE ? "rtl" : "ltr";
}

/** What the browser would choose by itself: the direction of the first letter. */
export function firstLetterDirection(text: string): Direction | null {
  const first = FIRST_LETTER.exec(text);
  return first ? (hasRtl(first[0]) ? "rtl" : "ltr") : null;
}

/**
 * The code, links, paths and flags of a right-to-left line that would come apart in it, without the punctuation that ends
 * the sentence. One that starts and ends with a letter or a digit ("src/pots.ts") keeps its order by itself.
 */
export function looseTokens(line: string): { start: number; end: number }[] {
  return [...line.matchAll(TOKEN)].flatMap((match) => {
    const text = match[0].startsWith("`") ? match[0] : match[0].replace(TRAILING, "");
    if (text.length < 2 || hasRtl(text) || /^[A-Za-z].*[\w]$/.test(text)) return [];
    return [{ start: match.index, end: match.index + text.length }];
  });
}
