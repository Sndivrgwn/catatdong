/**
 * Validasi file lampiran struk berbasis magic bytes (bukan ekstensi/header MIME client).
 * Menolak .svg, HTML, dan format berbahaya lainnya. Batas ukuran maksimal 5 MB.
 */

export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024; // 5 MB

export type ValidatedReceiptFile =
  | {
      ok: true;
      mimeType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
      ext: "jpg" | "png" | "webp" | "pdf";
    }
  | {
      ok: false;
      error: string;
    };

function startsWithBytes(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  for (let i = 0; i < signature.length; i += 1) {
    if (bytes[i] !== signature[i]) return false;
  }
  return true;
}

export function validateReceiptBytes(bytes: Uint8Array): ValidatedReceiptFile {
  if (bytes.length === 0) {
    return { ok: false, error: "File kosong tidak dapat diunggah." };
  }

  if (bytes.length > MAX_RECEIPT_BYTES) {
    return {
      ok: false,
      error: "Ukuran file melebihi batas maksimal 5 MB.",
    };
  }

  // JPEG: FF D8 FF
  if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) {
    return { ok: true, mimeType: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { ok: true, mimeType: "image/png", ext: "png" };
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ok: true, mimeType: "image/webp", ext: "webp" };
  }

  // PDF: %PDF-
  if (startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return { ok: true, mimeType: "application/pdf", ext: "pdf" };
  }

  return {
    ok: false,
    error:
      "Format file tidak didukung atau tidak valid. Gunakan JPG, PNG, WebP, atau PDF (SVG ditolak demi keamanan).",
  };
}
