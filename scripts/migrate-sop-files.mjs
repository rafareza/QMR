#!/usr/bin/env node
/**
 * Memindahkan file SOP lama dari `public/uploads/sop/` ke
 * `private/uploads/sop/`, lalu menormalkan nilai `sop.path_file` di database.
 *
 * Jalankan sekali setelah update:
 *   npm run migrate:sop-files
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import pg from 'pg';

const { Client } = pg;

// Muat DATABASE_URL dari .env.local jika belum tersedia di environment.
try {
  process.loadEnvFile('.env.local');
} catch (error) {
  if (error?.code !== 'ENOENT') {
    console.warn('Peringatan: gagal memuat .env.local:', error?.message ?? error);
  }
}

const projectRoot = process.cwd();
const sourceDir = path.join(projectRoot, 'public', 'uploads', 'sop');
const targetDir = path.join(projectRoot, 'private', 'uploads', 'sop');

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error(
    'DATABASE_URL tidak ditemukan. Isi .env.local atau set environment variable terlebih dahulu.'
  );
  process.exit(1);
}

async function pathExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function extractFileName(pathFile) {
  if (!pathFile) return null;

  let relative = String(pathFile).trim().replace(/\\/g, '/').replace(/^\/+/, '');

  if (relative.startsWith('./')) relative = relative.slice(2);
  if (relative.startsWith('private/')) {
    relative = relative.slice('private/'.length);
  } else if (relative.startsWith('public/')) {
    relative = relative.slice('public/'.length);
  }

  if (!relative.startsWith('uploads/sop/')) return null;

  const fileName = relative.slice('uploads/sop/'.length);
  if (
    !fileName ||
    fileName === '.' ||
    fileName === '..' ||
    fileName.includes('/') ||
    fileName.includes('\\')
  ) {
    return null;
  }

  return fileName;
}

async function moveFile(fileName) {
  const source = path.join(sourceDir, fileName);
  const target = path.join(targetDir, fileName);

  const sourceStat = await fs.stat(source);
  if (!sourceStat.isFile()) return 'skipped';

  if (await pathExists(target)) {
    const targetStat = await fs.stat(target);

    if (targetStat.size === sourceStat.size) {
      await fs.unlink(source);
      return 'deduplicated';
    }

    const backup = `${target}.bak-${Date.now()}`;
    await fs.rename(target, backup);
    console.warn(`File tujuan sudah ada dengan isi berbeda. Backup dibuat: ${backup}`);
  }

  try {
    await fs.rename(source, target);
  } catch (error) {
    if (error?.code !== 'EXDEV') throw error;

    // Source dan target bisa berada di filesystem berbeda.
    await fs.copyFile(source, target);
    await fs.unlink(source);
  }

  return 'moved';
}

async function updateDatabasePaths() {
  const client = new Client({ connectionString });
  await client.connect();

  try {
    const { rows } = await client.query(
      'SELECT id, kode_sop, path_file FROM sop ORDER BY id'
    );

    let updated = 0;
    for (const row of rows) {
      const fileName = extractFileName(row.path_file);
      if (!fileName) continue;

      const canonicalPath = `uploads/sop/${fileName}`;
      if (row.path_file === canonicalPath) continue;

      await client.query('UPDATE sop SET path_file = $1 WHERE id = $2', [
        canonicalPath,
        row.id,
      ]);
      updated += 1;
      console.log(
        `DB #${row.id} ${row.kode_sop}: ${row.path_file} -> ${canonicalPath}`
      );
    }

    return updated;
  } finally {
    await client.end();
  }
}

async function main() {
  await fs.mkdir(targetDir, { recursive: true });

  let entries = [];
  try {
    entries = await fs.readdir(sourceDir, { withFileTypes: true });
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }

  let moved = 0;
  let deduplicated = 0;

  for (const entry of entries) {
    if (!entry.isFile()) {
      console.warn(`Melewati bukan file: ${entry.name}`);
      continue;
    }

    const result = await moveFile(entry.name);
    if (result === 'moved') {
      moved += 1;
      console.log(`Dipindah: ${entry.name}`);
    } else if (result === 'deduplicated') {
      deduplicated += 1;
      console.log(`Duplikat dihapus dari public/: ${entry.name}`);
    }
  }

  // Hapus folder public/uploads/sop jika sudah kosong.
  try {
    const remaining = await fs.readdir(sourceDir);
    if (remaining.length === 0) {
      await fs.rmdir(sourceDir);
      console.log(`Folder lama dihapus: ${sourceDir}`);
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }

  const updated = await updateDatabasePaths();

  console.log('');
  console.log('Migrasi selesai.');
  console.log(`- File dipindah           : ${moved}`);
  console.log(`- Duplikat public dihapus : ${deduplicated}`);
  console.log(`- Path database diperbarui: ${updated}`);
  console.log(`- Lokasi penyimpanan baru : ${targetDir}`);
}

main().catch((error) => {
  console.error('Migrasi gagal:', error);
  process.exit(1);
});
