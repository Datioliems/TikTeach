import { createWorker } from 'tesseract.js';
import workerUrl from '../../node_modules/tesseract.js/dist/worker.min.js?url';
import coreUrl from '../../node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js?url';
import vietnameseUrl from '../../node_modules/@tesseract.js-data/vie/4.0.0_best_int/vie.traineddata.gz?url';

export async function readImageText(image: File | string): Promise<string> {
  const languagePath = new URL('.', new URL(vietnameseUrl, window.location.href)).href;
  const worker = await new Promise<Awaited<ReturnType<typeof createWorker>>>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('OCR initialization timed out')), 30_000);
    const fail = (error: unknown) => {
      window.clearTimeout(timer);
      reject(error);
    };
    void createWorker('vie', 1, {
      workerPath: workerUrl,
      workerBlobURL: false,
      corePath: new URL(coreUrl, window.location.href).href,
      langPath: languagePath,
      cachePath: 'tikteach-vie-best-int',
      errorHandler: fail,
    }).then((worker) => {
      window.clearTimeout(timer);
      resolve(worker);
    }, fail);
  });
  try {
    const result = await worker.recognize(image);
    return result.data.text;
  } finally {
    await worker.terminate();
  }
}
