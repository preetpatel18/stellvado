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
