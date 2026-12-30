import assert from "node:assert/strict";
import { test } from "node:test";
import { TRANSLATIONS } from "../client/src/lib/translations";

test("every catalogued UI string has a Hindi translation", () => {
  const englishKeys = Object.keys(TRANSLATIONS.english);
  const hindiKeys = Object.keys(TRANSLATIONS.hindi);

  assert.deepEqual(hindiKeys.sort(), englishKeys.sort());
  for (const key of englishKeys) {
    const english =
      TRANSLATIONS.english[key as keyof typeof TRANSLATIONS.english];
    const hindi = TRANSLATIONS.hindi[key as keyof typeof TRANSLATIONS.hindi];
    assert.ok(hindi.trim(), `Hindi translation is empty for ${key}`);
    assert.match(
      hindi,
      /[\u0900-\u097f]/,
      `Hindi translation is missing for ${key}: ${english}`,
    );
  }
});
