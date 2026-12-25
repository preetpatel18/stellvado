import { suggestPackageCount } from "../server/utils/receiptOcr.js";
import assert from "node:assert/strict";
import test from "node:test";
import { suggestReceiptColor } from "../server/utils/receiptOcr.js";

test("suggests only a single literal color word", () => {
  assert.equal(suggestReceiptColor("Amazon return GREEN box"), "Green");
  assert.equal(suggestReceiptColor("blue BLUE"), "Blue");
  assert.equal(suggestReceiptColor("red return"), "Red");
  assert.equal(suggestReceiptColor("red and blue"), "Unknown");
  assert.equal(suggestReceiptColor("no color shown"), "Unknown");
  assert.equal(suggestReceiptColor("credited greenish"), "Unknown");
});

test("suggests a package count only when explicit and unambiguous", () => {
  assert.equal(suggestPackageCount("Packages: 12"), 12);
  assert.equal(suggestPackageCount("0 packages"), 0);
  assert.equal(suggestPackageCount("tracking 123456"), null);
  assert.equal(suggestPackageCount("2 packages and 3 packages"), null);
  assert.equal(suggestPackageCount("packages: -1"), null);
});
