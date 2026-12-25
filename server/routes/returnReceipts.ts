import { suggestPackageCount } from "../utils/receiptOcr.js";
import { Router } from "express";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";
import { ReturnReceipt } from "../models/ReturnReceipt.js";
import { storeFilter } from "../utils/tenancy.js";
import { readReceiptText, suggestReceiptColor } from "../utils/receiptOcr.js";

const router = Router();
const colors = z.enum(["Red", "Green", "Blue", "Unknown"]);
let activeReads = 0;

function decodeImage(value: string): Buffer | null {
  const match = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return null;
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > 3 * 1024 * 1024 || bytes.toString("base64") !== match[2]) return null;
  const jpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return (match[1] === "jpeg" ? jpeg : png) ? bytes : null;
}

router.get("/", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const receipts = await ReturnReceipt.find(storeFilter(req)).sort({ createdAt: -1 }).limit(50);
    res.json(receipts);
  } catch (error) { next(error); }
});

router.get("/:id", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: "Receipt not found" });
    const receipt = await ReturnReceipt.findOne({ _id: req.params.id, ...storeFilter(req) }).select("+image");
    if (!receipt) return res.status(404).json({ message: "Receipt not found" });
    res.set("Cache-Control", "no-store").json(receipt);
  } catch (error) { next(error); }
});

router.post("/", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user?.store) return res.status(403).json({ message: "A store account is required" });
    const parsed = z.object({ image: z.string().max(4_200_000) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "A JPEG or PNG photo up to 3 MB is required" });
    const bytes = decodeImage(parsed.data.image);
    if (!bytes) return res.status(400).json({ message: "Invalid JPEG or PNG photo" });
    let recognized: string | null = null;
    if (activeReads < 2) {
      activeReads++;
      try { recognized = await readReceiptText(bytes).catch(() => null); }
      finally { activeReads--; }
    }
    const receipt = await ReturnReceipt.create({
      store: req.user.store, createdBy: req.user.id, image: parsed.data.image,
      suggestedColor: suggestReceiptColor(recognized ?? ""),
      suggestedCount: suggestPackageCount(recognized ?? ""),
      ocrStatus: recognized === null ? "unavailable" : "read"
    });
    const safe = receipt.toObject();
    delete (safe as { image?: string }).image;
    res.status(201).json(safe);
  } catch (error) { next(error); }
});

router.patch("/:id", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const parsed = z.object({ color: colors, packageCount: z.number().int().nonnegative().safe().nullable().optional() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Choose a valid box color" });
    if (!isValidObjectId(req.params.id)) return res.status(404).json({ message: "Receipt not found" });
    const receipt = await ReturnReceipt.findOneAndUpdate(
      { _id: req.params.id, ...storeFilter(req) }, { color: parsed.data.color, ...(parsed.data.packageCount !== undefined ? { packageCount: parsed.data.packageCount } : {}) }, { new: true, runValidators: true }
    );
    if (!receipt) return res.status(404).json({ message: "Receipt not found" });
    res.json(receipt);
  } catch (error) { next(error); }
});

export default router;
