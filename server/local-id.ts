import { createRequire } from 'node:module';
import { createWorker } from 'tesseract.js';
import { parseIdentityText } from '../src/utils/ocrFields';
import type { ParsedImageData } from './ocr';

// Use the bundled Vietnamese model. No network download or identity data in logs.
export async function readLocalId(front: ParsedImageData) {
  const { langPath } = createRequire(import.meta.url)('@tesseract.js-data/vie');
  const worker = await createWorker('vie', 1, {
    langPath: langPath + '_best_int', cacheMethod: 'none', errorHandler: () => {},
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const { data } = await Promise.race([
      worker.recognize(Buffer.from(front.base64Data, 'base64')),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('OCR timeout')), 25000);
      }),
    ]);
    const identity = parseIdentityText(data.text);
    if (!identity) return null;
    const fullName = data.text.match(/(?:họ(?: và)? tên|full name)[ \t]*[:：][ \t]*([^\r\n]+)/iu)?.[1]?.trim() || '';
    return { fullName: /^[\p{L}\p{M} .’'-]{2,100}$/u.test(fullName) ? fullName : '', dateOfBirth: identity.dob, idNumber: identity.id };
  } finally {
    clearTimeout(timer);
    await worker.terminate();
  }
}
