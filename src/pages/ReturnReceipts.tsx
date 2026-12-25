import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

type Color = "Red" | "Green" | "Blue" | "Unknown";
type Receipt = { _id: string; color: Color; suggestedColor: Color; ocrStatus: "read" | "unavailable"; createdAt: string; image?: string; packageCount?: number | null; suggestedCount?: number | null };
const colors: Color[] = ["Red", "Green", "Blue", "Unknown"];

function preparePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > 20 * 1024 * 1024) return reject(new Error("Photo is too large. Please choose one under 20 MB."));
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not prepare the photo");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      } catch { reject(new Error("Could not prepare the photo. Try another image.")); }
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not open this photo. Try a JPEG or PNG.")); };
    image.src = url;
  });
}

export function ReturnReceipts() {
  const [items, setItems] = useState<Receipt[]>([]);
  const [selected, setSelected] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [countInput, setCountInput] = useState("");
  const [colorInput, setColorInput] = useState<Color>("Unknown");
  useEffect(() => { setColorInput(selected?.color ?? "Unknown"); setCountInput(selected?.packageCount == null ? "" : String(selected.packageCount)); }, [selected]);
  useEffect(() => {
    void apiFetch<Receipt[]>("/return-receipts").then(setItems).catch((error: Error) => setNotice(error.message));
  }, []);

  async function view(id: string) {
    setBusy(true); setNotice("");
    try { setSelected(await apiFetch<Receipt>(`/return-receipts/${id}`)); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Could not load photo"); }
    finally { setBusy(false); }
  }

  async function upload(file: File) {
    setBusy(true); setNotice(""); setSelected(null);
    try {
      const image = await preparePhoto(file);
      const created = await apiFetch<Receipt>("/return-receipts", { method: "POST", body: JSON.stringify({ image }) });
      setItems((current) => [created, ...current].slice(0, 50));
      setSelected({ ...created, image });
      setNotice("Photo saved. Review and correct the color and package count, then confirm the details.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not save photo"); }
    finally { setBusy(false); }
  }

  async function choose(color: Color, packageCount?: number | null) {
    if (!selected) return;
    setBusy(true); setNotice("");
    try {
      const updated = await apiFetch<Receipt>(`/return-receipts/${selected._id}`, { method: "PATCH", body: JSON.stringify({ color, packageCount }) });
      setItems((current) => current.map((item) => item._id === updated._id ? updated : item));
      setSelected((current) => current ? { ...updated, image: current.image } : null);
      setNotice("Receipt details saved.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not save receipt details"); }
    finally { setBusy(false); }
  }
  function saveCount() { if (!selected) return; if (countInput !== "" && (!/^\d+$/.test(countInput) || !Number.isSafeInteger(Number(countInput)))) { setNotice("Enter a non-negative whole number or leave it blank."); return; } void choose(colorInput, countInput === "" ? null : Number(countInput)); }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Amazon return receipts</h1>
        <p className="mt-2 text-sm text-slate-600">Take or choose a photo, save it, then verify the return box color.</p>
      </div>
      <div className="rounded-xl border bg-white p-5 shadow-sm">
        <label className="block font-semibold" htmlFor="receipt-photo">Take or choose a receipt photo</label>
        <p className="mb-3 mt-1 text-sm text-slate-600">Keep the receipt flat, well lit and in focus. Photos are saved to your store.</p>
        <input id="receipt-photo" type="file" accept="image/*" capture="environment" disabled={busy}
          onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void upload(file); }} />
        {busy && <p className="mt-2 text-sm" role="status">Working…</p>}
        {notice && <p className="mt-2 text-sm" role="status">{notice}</p>}
      </div>
      {selected && (
        <section className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">Review receipt</h2>
          {selected.image && <img className="my-4 max-h-96 max-w-full rounded border object-contain" src={selected.image} alt="Saved return receipt" />}
          <p className="text-sm">Saved box color: <strong>{selected.color}</strong></p>
          <p className="mt-2 text-sm">
            {selected.ocrStatus === "unavailable" ? "Photo reading was unavailable." : selected.suggestedColor === "Unknown" ? "No single color word was found." : `Possible color word found: ${selected.suggestedColor}.`}
            {" "}This is only a text suggestion, not a confirmed classification. Check the receipt and store procedure.
          </p>
          <p className="mt-4 font-semibold">Choose the box color</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {colors.map((color) => <button key={color} type="button" disabled={busy} aria-pressed={colorInput === color}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold ${colorInput === color ? "bg-slate-900 text-white" : "bg-white text-slate-900"}`}
              onClick={() => setColorInput(color)}>{color}</button>)}
          </div>
        <p className="mt-4 text-sm">Suggested package count: {selected.suggestedCount ?? "Not found"}. Check the receipt before saving.</p>
        <label className="block font-semibold" htmlFor="package-count">Packages packed in this box</label>
        <input id="package-count" className="rounded border px-3 py-2" type="text" inputMode="numeric" value={countInput} disabled={busy} onChange={(event) => setCountInput(event.target.value)} />
        <button className="ml-2 rounded border px-4 py-2" type="button" disabled={busy} onClick={saveCount}>Confirm details</button>
        </section>
      )}
      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold">Recent receipts</h2>
        <p className="mb-3 text-sm text-slate-600">The 50 most recent photos from your store.</p>
        {items.length === 0 ? <p className="text-sm">No receipts to show.</p> : (
          <ul className="divide-y">
            {items.map((item) => <li key={item._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span>{new Date(item.createdAt).toLocaleString()} · {item.color} · {item.packageCount == null ? "Count not confirmed" : item.packageCount + " packages"}</span>
              <button type="button" className="rounded-lg border px-3 py-2 text-sm font-semibold" disabled={busy} onClick={() => void view(item._id)}>View photo</button>
            </li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
