import { Schema, model } from "mongoose";

const receiptSchema = new Schema(
  {
    store: { type: Schema.Types.ObjectId, ref: "Store", required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    image: { type: String, required: true, select: false },
    color: { type: String, enum: ["Red", "Green", "Blue", "Unknown"], default: "Unknown" },
    suggestedColor: { type: String, enum: ["Red", "Green", "Blue", "Unknown"], default: "Unknown" },
    packageCount: { type: Number, default: null, min: 0, validate: (value: number | null) => value == null || Number.isSafeInteger(value) },
    suggestedCount: { type: Number, default: null, min: 0, validate: (value: number | null) => value == null || Number.isSafeInteger(value) },
    ocrStatus: { type: String, enum: ["read", "unavailable"], default: "unavailable" }
  },
  { timestamps: true }
);

export const ReturnReceipt = model("ReturnReceipt", receiptSchema);
