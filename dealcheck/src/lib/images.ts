export interface Picture {
  id: string;
  kind: "screenshot" | "photo";
  mime: "image/jpeg";
  base64: string;
  preview: string;
}

/** Zmniejsza zdjęcie w przeglądarce. Przy okazji znikają metadane, w tym lokalizacja. */
export async function shrink(file: File, kind: Picture["kind"]): Promise<Picture> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  let side = kind === "screenshot" ? 2200 : 1600;
  for (let quality = 0.86; ; quality -= 0.12, side *= 0.85) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const preview = c.toDataURL("image/jpeg", quality);
    const base64 = preview.slice(preview.indexOf(",") + 1);
    if (base64.length < 1_900_000 || quality < 0.4) {
      bmp.close();
      return { id: crypto.randomUUID(), kind, mime: "image/jpeg", base64, preview };
    }
  }
}
