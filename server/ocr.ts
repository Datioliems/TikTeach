import { GoogleGenAI, Type } from '@google/genai';

export interface ParsedImageData {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  base64Data: string;
  byteLength: number;
}

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function parseBase64DataUrl(
  dataUrl: string,
  maxBytes: number
): { ok: true; data: ParsedImageData } | { ok: false; error: string } {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    return { ok: false, error: 'Định dạng ảnh tải lên không hợp lệ.' };
  }
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    return {
      ok: false,
      error: 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.',
    };
  }
  const rawMime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  if (!ALLOWED_MIMES.has(rawMime)) {
    return { ok: false, error: 'Định dạng ảnh không được hỗ trợ.' };
  }
  const base64Data = match[2].replace(/\s+/g, '');
  const byteLength = Buffer.from(base64Data, 'base64').byteLength;
  if (byteLength === 0) {
    return { ok: false, error: 'Tệp ảnh rỗng hoặc bị lỗi.' };
  }
  if (byteLength > maxBytes) {
    return {
      ok: false,
      error: `Dung lượng ảnh vượt quá giới hạn ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    };
  }
  return {
    ok: true,
    data: {
      mimeType: rawMime as ParsedImageData['mimeType'],
      base64Data,
      byteLength,
    },
  };
}

export function normalizeVietnameseName(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

export function maskCccdNumber(raw: string): string {
  const clean = raw.replace(/\D/g, '');
  if (clean.length < 6) return clean || 'Chưa rõ';
  return `${clean.slice(0, 3)}•••••${clean.slice(-4)}`;
}

export interface GeminiOcrExtraction {
  fullName: string;
  dateOfBirth: string;
  idNumber: string;
  issueDate: string;
  placeOfOrigin: string;
  imageQuality: 'ok' | 'blurry' | 'glare' | 'not_id_card';
  confidenceNote: string;
}

export async function extractCccdWithGemini(
  front: ParsedImageData,
  back?: ParsedImageData
): Promise<
  | { ok: true; result: GeminiOcrExtraction }
  | { ok: false; code: 'GEMINI_CONFIG_MISSING' | 'GEMINI_UPSTREAM_ERROR'; error: string }
> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      ok: false,
      code: 'GEMINI_CONFIG_MISSING',
      error:
        'Hệ thống chưa cấu hình khóa dịch vụ nhận diện OCR (GEMINI_API_KEY trong Settings > Secrets). Bạn vẫn có thể gửi ảnh sang hàng chờ quản trị viên kiểm duyệt thủ công.',
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [
      {
        text: [
          'Bạn là hệ thống trích xuất thông tin Căn cước công dân (CCCD) Việt Nam chính xác phục vụ xác minh danh tính gia sư.',
          'Hãy đọc ảnh mặt trước (và mặt sau nếu có) rồi trích xuất đúng thông tin trên thẻ.',
          'Nếu ảnh không phải giấy tờ tùy thân hợp lệ, đặt imageQuality = "not_id_card".',
          'Nếu ảnh quá mờ không đọc rõ chữ, đặt imageQuality = "blurry". Nếu bị lóa sáng che mất thông tin quan trọng, đặt imageQuality = "glare". Nếu đọc rõ, đặt imageQuality = "ok".',
          'Trả về JSON theo schema quy định.',
        ].join(' '),
      },
      {
        inlineData: {
          mimeType: front.mimeType,
          data: front.base64Data,
        },
      },
    ];

    if (back) {
      parts.push({
        inlineData: {
          mimeType: back.mimeType,
          data: back.base64Data,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [{ role: 'user', parts }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            fullName: {
              type: Type.STRING,
              description: 'Họ và tên đầy đủ in trên CCCD (viết hoa hoặc đúng dấu).',
            },
            dateOfBirth: {
              type: Type.STRING,
              description: 'Ngày sinh theo định dạng DD/MM/YYYY.',
            },
            idNumber: {
              type: Type.STRING,
              description: 'Số định danh cá nhân / số CCCD gồm 12 chữ số (chỉ lấy chữ số).',
            },
            issueDate: {
              type: Type.STRING,
              description: 'Ngày cấp trên mặt sau (DD/MM/YYYY), nếu không có ghi rõ.',
            },
            placeOfOrigin: {
              type: Type.STRING,
              description: 'Quê quán hoặc nơi thường trú ghi trên thẻ.',
            },
            imageQuality: {
              type: Type.STRING,
              description: 'Một trong bốn giá trị: ok, blurry, glare, not_id_card.',
            },
            confidenceNote: {
              type: Type.STRING,
              description: 'Ghi chú ngắn bằng tiếng Việt về độ rõ nét của ảnh.',
            },
          },
          required: [
            'fullName',
            'dateOfBirth',
            'idNumber',
            'imageQuality',
            'confidenceNote',
          ],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return {
        ok: false,
        code: 'GEMINI_UPSTREAM_ERROR',
        error: 'Dịch vụ OCR không trả về dữ liệu. Vui lòng thử lại hoặc gửi kiểm duyệt thủ công.',
      };
    }

    const parsed = JSON.parse(rawText) as GeminiOcrExtraction;
    const validQualities = new Set(['ok', 'blurry', 'glare', 'not_id_card']);
    const normalizedQuality = validQualities.has(parsed.imageQuality)
      ? parsed.imageQuality
      : 'blurry';

    return {
      ok: true,
      result: {
        fullName: (parsed.fullName || '').trim(),
        dateOfBirth: (parsed.dateOfBirth || '').trim(),
        idNumber: (parsed.idNumber || '').replace(/\D/g, ''),
        issueDate: (parsed.issueDate || '').trim(),
        placeOfOrigin: (parsed.placeOfOrigin || '').trim(),
        imageQuality: normalizedQuality,
        confidenceNote: (parsed.confidenceNote || '').trim(),
      },
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Lỗi kết nối dịch vụ nhận diện OCR.';
    return {
      ok: false,
      code: 'GEMINI_UPSTREAM_ERROR',
      error: `Không thể phân tích ảnh CCCD tự động lúc này (${message}). Bạn có thể gửi ảnh cho quản trị viên duyệt thủ công.`,
    };
  }
}
