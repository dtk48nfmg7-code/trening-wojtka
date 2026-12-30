/** Odczyt tekstu ze zrzutów w przeglądarce. Obraz nie jest nigdzie wysyłany. */
export async function readLocally(images: string[], onProgress: (share: number) => void): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  let done = 0;
  const worker = await createWorker("pol", 1, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr",
    langPath: "/ocr",
    workerBlobURL: false,
    logger: (m) => m.status === "recognizing text" && onProgress((done + m.progress) / images.length),
  });
  try {
    const out: string[] = [];
    for (const src of images) {
      const { data } = await worker.recognize(src);
      out.push(data.text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim());
      onProgress(++done / images.length);
    }
    return out.filter(Boolean).join("\n\n");
  } finally {
    await worker.terminate();
  }
}
