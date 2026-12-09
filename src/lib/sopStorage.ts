import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Penyimpanan file SOP bersifat privat: file TIDAK boleh berada di dalam
 * `public/` karena semua akses harus melewati Route Handler yang memeriksa sesi.
 *
 * Nilai `sop.path_file` di database disimpan dalam bentuk relatif terhadap
 * direktori `private/`, contoh: `uploads/sop/1700000000000-dokumen.pdf`.
 */
const PROJECT_ROOT = process.cwd();
const PRIVATE_ROOT = path.join(PROJECT_ROOT, 'private');
const SOP_STORAGE_RELATIVE_DIR = path.join('uploads', 'sop');
const SOP_STORAGE_DIR = path.join(PRIVATE_ROOT, SOP_STORAGE_RELATIVE_DIR);

/** Batas ukuran file SOP: 20 MB (PRD bagian 6 / FR-16). */
export const MAX_SOP_FILE_SIZE = 20 * 1024 * 1024;

/** Tanda tangan magic number PDF: `%PDF-`. */
const PDF_SIGNATURE = Buffer.from('%PDF-', 'ascii');

/** Pemeriksaan isi file, bukan sekadar ekstensi/MIME dari klien. */
export function isPdfBuffer(buffer: Buffer): boolean {
  return (
    buffer.length >= PDF_SIGNATURE.length &&
    buffer.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE)
  );
}

export interface StoredSopFileInfo {
  filePath: string;
  size: number;
  mtimeMs: number;
}

export interface SavedSopFile {
  pathFile: string;
  size: number;
  checksum: string;
}

function isNotFoundError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as NodeJS.ErrnoException).code === 'ENOENT'
  );
}

/**
 * Mengubah berbagai format path lama/baru menjadi path relatif yang aman.
 *
 * Format yang didukung:
 * - `/uploads/sop/file.pdf`        (format lama)
 * - `uploads/sop/file.pdf`         (format baru)
 * - `public/uploads/sop/file.pdf`
 * - `private/uploads/sop/file.pdf`
 */
function normalizePathFile(pathFile: string): string | null {
  if (!pathFile) return null;

  let relative = pathFile.trim().replace(/\\/g, '/').replace(/^\/+/, '');

  if (relative.startsWith('./')) {
    relative = relative.slice(2);
  }
  if (relative.startsWith('private/')) {
    relative = relative.slice('private/'.length);
  } else if (relative.startsWith('public/')) {
    relative = relative.slice('public/'.length);
  }

  if (!relative.startsWith('uploads/sop/')) return null;

  const fileName = relative.slice('uploads/sop/'.length);

  // Hanya izinkan nama file langsung (tanpa subdirektori / traversal).
  if (
    !fileName ||
    fileName === '.' ||
    fileName === '..' ||
    fileName.includes('/') ||
    fileName.includes('\\') ||
    fileName.includes('\0')
  ) {
    return null;
  }

  return path.join(SOP_STORAGE_RELATIVE_DIR, fileName);
}

/**
 * Mengembalikan path absolut file di direktori privat, atau `null` jika path
 * tidak valid / berada di luar direktori penyimpanan SOP.
 */
export function resolveSopFilePath(pathFile: string): string | null {
  const relative = normalizePathFile(pathFile);
  if (!relative) return null;

  const storageRoot = path.resolve(SOP_STORAGE_DIR);
  const filePath = path.resolve(PRIVATE_ROOT, relative);

  if (filePath !== storageRoot && !filePath.startsWith(storageRoot + path.sep)) {
    return null;
  }

  return filePath;
}

/**
 * Nama file yang aman untuk disimpan di filesystem.
 *
 * - Membuang path traversal (`../`, `C:\...`) lewat `path.basename`.
 * - Membuang karakter kontrol (termasuk NUL) dan karakter non-ASCII.
 * - Menjamin nama berakhir dengan `.pdf` dan panjangnya terbatas.
 */
export function sanitizeSopFileName(originalName: string): string {
  const baseName = path.basename(String(originalName ?? '').replace(/\\/g, '/'));
  const safeName = baseName
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^[._-]+/, '')
    .slice(0, 180);

  if (!safeName || safeName === '.' || safeName === '..') {
    return 'dokumen.pdf';
  }

  return safeName.toLowerCase().endsWith('.pdf')
    ? safeName
    : `${safeName}.pdf`;
}

/** Menyimpan buffer PDF ke `private/uploads/sop/`. */
export async function saveSopFile(
  originalName: string,
  buffer: Buffer
): Promise<SavedSopFile> {
  // Pertahanan berlapis: validasi juga dilakukan di sini agar penyimpanan
  // tidak pernah menerima file selain PDF atau melebihi batas ukuran.
  if (!buffer?.length) {
    throw new Error('File PDF kosong.');
  }
  if (buffer.length > MAX_SOP_FILE_SIZE) {
    throw new Error(`Ukuran file PDF melebihi batas maksimal 20 MB.`);
  }
  if (!isPdfBuffer(buffer)) {
    throw new Error('Isi file bukan PDF yang valid.');
  }

  const safeName = sanitizeSopFileName(originalName);
  const fileName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeName}`;

  await fs.mkdir(SOP_STORAGE_DIR, { recursive: true });
  await fs.writeFile(path.join(SOP_STORAGE_DIR, fileName), buffer, {
    flag: 'wx',
  });

  return {
    pathFile: `uploads/sop/${fileName}`,
    size: buffer.length,
    checksum: crypto.createHash('sha256').update(buffer).digest('hex'),
  };
}

/** Membaca file SOP dari direktori privat. `null` jika file tidak ada. */
export async function readSopFile(pathFile: string): Promise<Buffer | null> {
  const filePath = resolveSopFilePath(pathFile);
  if (!filePath) return null;

  try {
    return await fs.readFile(filePath);
  } catch (error) {
    if (isNotFoundError(error)) return null;
    throw error;
  }
}

/** Mengambil metadata file SOP dari direktori privat. */
export async function statSopFile(
  pathFile: string
): Promise<StoredSopFileInfo | null> {
  const filePath = resolveSopFilePath(pathFile);
  if (!filePath) return null;

  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) return null;

    return {
      filePath,
      size: stat.size,
      mtimeMs: stat.mtimeMs,
    };
  } catch (error) {
    if (isNotFoundError(error)) return null;
    throw error;
  }
}

/** Menghapus file SOP dari direktori privat (abaikan jika sudah tidak ada). */
export async function deleteSopFile(pathFile: string): Promise<boolean> {
  const filePath = resolveSopFilePath(pathFile);
  if (!filePath) return false;

  try {
    await fs.unlink(filePath);
    return true;
  } catch (error) {
    if (isNotFoundError(error)) return false;
    throw error;
  }
}
