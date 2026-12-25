import { spawn } from "node:child_process";

export type ReceiptColor = "Red" | "Green" | "Blue" | "Unknown";

// A visible color word is only a suggestion, never a verified routing rule.
export function suggestReceiptColor(text: string): ReceiptColor {
  const found = new Set((text.match(/\b(?:red|green|blue)\b/gi) ?? []).map((word) => word.toLowerCase()));
  if (found.size !== 1) return "Unknown";
  const word = [...found][0];
  return word === "red" ? "Red" : word === "green" ? "Green" : "Blue";
}

export function readReceiptText(image: Buffer): Promise<string | null> {
  return new Promise((resolve) => {
    const child = spawn("tesseract", ["stdin", "stdout"], { stdio: ["pipe", "pipe", "ignore"] });
    let output = "";
    let settled = false;
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => { child.kill(); finish(null); }, 12000);
    child.on("error", () => finish(null));
    child.stdin.on("error", () => { child.kill(); finish(null); });
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      output += chunk;
      if (output.length > 32768) { child.kill(); finish(null); }
    });
    child.on("close", (code) => finish(code === 0 ? output : null));
    child.stdin.end(image);
  });
}

// Tentative only: match explicit package-count wording, never an isolated number.
export function suggestPackageCount(text: string): number | null {
  const patterns = [
    /\bpackages?(?:[ \t]+(?:count|quantity|qty|packed))?[ \t]*[:#=]?[ \t]*(\d+)(?![\d.,])/gi,
    /(?<![\d.,-])(\d+)[ \t]+packages?\b/gi
  ];
  const counts = new Set<number>();
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const count = Number(match[1]);
      if (Number.isSafeInteger(count) && count >= 0) counts.add(count);
    }
  }
  return counts.size === 1 ? [...counts][0] : null;
}
