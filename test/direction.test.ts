import assert from "node:assert/strict";
import { test } from "node:test";
import { isMostlyRtl } from "../client/direction.ts";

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
