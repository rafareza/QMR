import crypto from 'node:crypto';
import {
  MAX_SOP_FILE_SIZE,
  isPdfBuffer,
  sanitizeSopFileName,
} from '@/lib/sopStorage';

export interface ValidatedSopFile {
  buffer: Buffer;
  /** Nama file yang sudah disanitasi dan dijamin berakhir dengan `.pdf`. */
  safeFileName: string;
  size: number;
  checksum: string;
}

export type SopFileValidation =
  | { ok: true; value: ValidatedSopFile }
  | { ok: false; error: string };

/**
 * Validasi berkas SOP di server-side (FR-16).
 *
 * Ekstensi, MIME type, DAN isi file (`%PDF-`) semuanya diperiksa. Mime/ekstensi
 * saja tidak cukup karena keduanya bisa dipalsukan oleh klien.
 */
export async function validateSopPdf(file: File): Promise<SopFileValidation> {
  if (!file) {
    return { ok: false, error: 'Berkas PDF wajib diunggah.' };
  }

  if (file.size <= 0) {
    return { ok: false, error: 'Berkas PDF yang diunggah kosong.' };
  }

  if (file.size > MAX_SOP_FILE_SIZE) {
    return {
      ok: false,
      error: 'Ukuran file PDF melebihi batas maksimal 20 MB.',
    };
  }

  const originalName = typeof file.name === 'string' ? file.name : '';
  if (!originalName.toLowerCase().endsWith('.pdf')) {
    return {
      ok: false,
      error: 'Hanya berkas dengan ekstensi .pdf yang diterima.',
    };
  }

  const mimeType = (file.type || '').split(';')[0].trim().toLowerCase();
  if (mimeType !== 'application/pdf') {
    return {
      ok: false,
      error: 'Tipe MIME berkas harus application/pdf.',
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!isPdfBuffer(buffer)) {
    return {
      ok: false,
      error: 'Isi berkas bukan PDF yang valid (tanda tangan %PDF- tidak ditemukan).',
    };
  }

  return {
    ok: true,
    value: {
      buffer,
      safeFileName: sanitizeSopFileName(originalName),
      size: buffer.length,
      checksum: crypto.createHash('sha256').update(buffer).digest('hex'),
    },
  };
}
