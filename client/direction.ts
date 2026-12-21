const HEBREW_OR_ARABIC = /[֐-׿؀-ۿיִ-﷿ﹰ-﻿]/g;
const LATIN = /[A-Za-z]/g;

/** Strip code, links and URLs so English technical tokens don't outvote the prose. */
function proseOnly(text: string): string {
  return text
    .replace(/```[\s\S]*?(```|$)/g, " ")
    .replace(/`[^`\n]*`/g, " ")
    .replace(/\]\([^)]*\)/g, "]")
    .replace(/https?:\/\/\S+/g, " ");
}

/** True when the message is mostly right-to-left prose. */
export function isMostlyRtl(text: string): boolean {
  const prose = proseOnly(text);
  const rtl = prose.match(HEBREW_OR_ARABIC)?.length ?? 0;
  if (rtl < 3) return false;
  const latin = prose.match(LATIN)?.length ?? 0;
  return rtl / (rtl + latin) >= 0.3;
}
