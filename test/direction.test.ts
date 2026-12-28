import assert from "node:assert/strict";
import { test } from "node:test";
import { firstLetterDirection, isMostlyRtl, looseTokens, paragraphDirection } from "../client/direction.ts";

test("detects Hebrew and Arabic prose", () => {
  assert.equal(isMostlyRtl("שלום, זו תשובה בעברית."), true);
  assert.equal(isMostlyRtl("مرحبا، هذا رد باللغة العربية."), true);
});

test("leaves English prose alone", () => {
  assert.equal(isMostlyRtl("This is a regular English reply."), false);
  assert.equal(isMostlyRtl("The Hebrew word for peace is שלום, used as a greeting."), false);
});

test("keeps Hebrew prose with English terms right-to-left", () => {
  assert.equal(isMostlyRtl("התקנתי את הפלאגין של Paseo והוא פועל."), true);
});

test("ignores code, inline code and URLs when counting", () => {
  const text = [
    "הרצתי את הפקודה:",
    "```bash",
    "paseo plugin reload rtl-text --host example",
    "```",
    "`someVeryLongIdentifierName` https://example.com/a/very/long/path",
  ].join("\n");
  assert.equal(isMostlyRtl(text), true);
});

test("ignores code in a block that is still streaming", () => {
  assert.equal(isMostlyRtl("הנה הקוד:\n```ts\nconst someLongVariableName = 1;"), true);
});

test("needs more than a stray letter or two", () => {
  assert.equal(isMostlyRtl(""), false);
  assert.equal(isMostlyRtl("א"), false);
});

test("a paragraph goes by its letters, not by its first one", () => {
  assert.equal(paragraphDirection("Review של העציצים מוכן, אפשר לעשות merge?"), "rtl");
  assert.equal(paragraphDirection("[voice 0:34] פתחתי את ה-review וכתבתי comment, אבל ה-submit לא עבד וה-pop-up נשאר."), "rtl");
  assert.equal(paragraphDirection("עשיתי review ואז submit בתוך ה-pop-up"), "rtl");
  assert.equal(paragraphDirection("שרך is the Hebrew word for a fern, by the way."), "ltr");
  assert.equal(paragraphDirection("כן"), "rtl");
  assert.equal(paragraphDirection("Check the button first."), null);
  assert.equal(paragraphDirection("הקובץ: src/client/a/very/long/path/fern-list.tsx"), "rtl");
});

test("isolates only what would come apart in a right-to-left line, without the sentence's punctuation", () => {
  const found = (line: string) => looseTokens(line).map(({ start, end }) => line.slice(start, end));
  assert.deepEqual(found("הקובץ ב-~/garden/pots.ts (וגם ./moss/)."), ["~/garden/pots.ts", "./moss/"]);
  assert.deepEqual(found("הקובץ `~/garden/pots.ts`, וזהו"), ["`~/garden/pots.ts`"]);
  assert.deepEqual(found("להריץ עם --watch עכשיו"), ["--watch"]);
  assert.deepEqual(found("הקישור: https://example.com/moss/, תסתכל!"), ["https://example.com/moss/"]);
  assert.deepEqual(found("וגם ב-src/client/fern-list.tsx (שורה 12), או https://example.com/pots?id=7."), []);
});

test("knows what the browser would choose by itself", () => {
  assert.equal(firstLetterDirection("- Review של העציצים"), "ltr");
  assert.equal(firstLetterDirection("12. העציצים"), "rtl");
  assert.equal(firstLetterDirection("12 / 3"), null);
});
