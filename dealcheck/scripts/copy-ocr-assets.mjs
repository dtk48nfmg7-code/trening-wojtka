// Lokalny OCR działa w przeglądarce, więc zrzuty nie opuszczają urządzenia. Pliki serwujemy sami, bez CDN.
import { cpSync, mkdirSync, rmSync } from "node:fs";

const out = "public/ocr";
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync("node_modules/tesseract.js/dist/worker.min.js", `${out}/worker.min.js`);
for (const v of ["lstm", "simd-lstm", "relaxedsimd-lstm"]) cpSync(`node_modules/tesseract.js-core/tesseract-core-${v}.wasm.js`, `${out}/tesseract-core-${v}.wasm.js`);
cpSync("node_modules/@tesseract.js-data/pol/4.0.0_best_int/pol.traineddata.gz", `${out}/pol.traineddata.gz`);
