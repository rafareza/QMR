#!/usr/bin/env node
/**
 * Restore database PostgreSQL QMR dari file backup pg_dump (format custom).
 *
 * PERINGATAN: perintah ini MENGGANTI seluruh isi database tujuan.
 * Selalu uji restore ke database terpisah sebelum memulihkan produksi.
 *
 * Contoh pemakaian:
 *   npm run db:restore -- backups/db/qmr_db_20261130-144552.dump --yes
 *
 * Opsi:
 *   --yes                 wajib, konfirmasi bahwa database tujuan akan ditimpa
 *   --dbname=<nama>       restore ke database lain (default: dari DATABASE_URL)
 *   --dry-run             hanya verifikasi file & checksum, tanpa restore
 *
 * Konfigurasi opsional di .env.local:
 *   PG_RESTORE_PATH=C:\Program Files\PostgreSQL\18\bin\pg_restore.exe
 */
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..');

async function pathExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function isFile(targetPath) {
  try {
    return (await fs.stat(targetPath)).isFile();
  } catch {
    return false;
  }
}

function applyEnvContent(content) {
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const separator = line.indexOf('=');
    if (separator <= 0) continue;

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

async function loadEnvFile(envPath) {
  if (!(await pathExists(envPath))) return;

  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
    return;
  }

  applyEnvContent(await fs.readFile(envPath, 'utf8'));
}

async function loadProjectEnv() {
  await loadEnvFile(path.join(PROJECT_ROOT, '.env.local'));
  await loadEnvFile(path.join(PROJECT_ROOT, '.env'));
}

function parseDatabaseUrl(rawUrl) {
  if (!rawUrl) {
    throw new Error(
      'DATABASE_URL tidak ditemukan. Isi di .env.local atau environment variable.'
    );
  }

  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('DATABASE_URL tidak valid.');
  }

  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL harus menggunakan protokol postgresql://');
  }

  const database = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
  if (!database) {
    throw new Error('Nama database tidak ditemukan di DATABASE_URL.');
  }

  return {
    host: url.hostname || undefined,
    port: url.port || undefined,
    user: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    database,
    sslmode: url.searchParams.get('sslmode') || undefined,
  };
}

async function findPgRestore() {
  const explicitPath = process.env.PG_RESTORE_PATH?.trim();
  if (explicitPath) {
    if (await isFile(explicitPath)) return explicitPath;
    throw new Error(
      `PG_RESTORE_PATH menunjuk ke file yang tidak ditemukan: ${explicitPath}`
    );
  }

  const executable = process.platform === 'win32' ? 'pg_restore.exe' : 'pg_restore';

  for (const rawDir of (process.env.PATH ?? '').split(path.delimiter)) {
    const dir = rawDir.trim().replace(/^"(.*)"$/, '$1');
    if (!dir) continue;

    const candidate = path.join(dir, executable);
    if (await isFile(candidate)) return candidate;
  }

  const searchRoots =
    process.platform === 'win32'
      ? ['C:\\Program Files\\PostgreSQL']
      : ['/usr/lib/postgresql', '/usr/pgsql'];

  for (const root of searchRoots) {
    const versions = await fs.readdir(root).catch(() => []);
    versions.sort((a, b) =>
      b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' })
    );

    for (const version of versions) {
      const candidate = path.join(root, version, 'bin', executable);
      if (await isFile(candidate)) return candidate;
    }
  }

  throw new Error(
    'pg_restore tidak ditemukan. Pastikan PostgreSQL client terpasang dan pg_restore ada di PATH, atau set PG_RESTORE_PATH.'
  );
}

async function sha256File(filePath) {
  const hash = createHash('sha256');
  await pipeline(createReadStream(filePath), hash);
  return hash.digest('hex');
}

async function verifyChecksum(backupPath) {
  const checksumPath = `${backupPath}.sha256`;
  if (!(await pathExists(checksumPath))) {
    console.warn(
      `Peringatan: file checksum tidak ditemukan (${checksumPath}). Verifikasi dilewati.`
    );
    return;
  }

  const expected = (await fs.readFile(checksumPath, 'utf8')).split(/\s+/)[0].toLowerCase();
  const actual = await sha256File(backupPath);

  if (expected !== actual) {
    throw new Error(
      'Checksum backup tidak cocok. File mungkin rusak atau berubah. Restore dibatalkan.'
    );
  }

  console.log(`  Checksum : cocok (${actual.slice(0, 16)}...)`);
}

function parseArgs(argv) {
  const options = { yes: false, dryRun: false, dbname: undefined, file: undefined };

  for (const arg of argv) {
    if (arg === '--yes' || arg === '-y') options.yes = true;
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg.startsWith('--dbname=')) options.dbname = arg.slice('--dbname='.length);
    else if (arg.startsWith('--')) {
      throw new Error(`Opsi tidak dikenal: ${arg}`);
    } else if (!options.file) options.file = arg;
    else throw new Error(`Argumen berlebih: ${arg}`);
  }

  return options;
}

function runPgRestore(pgRestorePath, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(pgRestorePath, args, {
      env,
      stdio: ['ignore', 'ignore', 'pipe'],
      windowsHide: true,
    });

    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (error) => {
      reject(
        new Error(`Gagal menjalankan pg_restore (${pgRestorePath}): ${error.message}`)
      );
    });

    child.on('close', (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }

      const reason = signal ? `sinyal ${signal}` : `exit code ${code}`;
      reject(
        new Error(
          `pg_restore gagal (${reason}).${stderr.trim() ? `\n${stderr.trim()}` : ''}`
        )
      );
    });
  });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));

  if (!options.file) {
    throw new Error(
      'Path file backup wajib diisi.\nContoh: npm run db:restore -- backups/db/qmr_db_20261130-144552.dump --yes'
    );
  }

  await loadProjectEnv();

  const backupPath = path.resolve(PROJECT_ROOT, options.file);
  if (!(await isFile(backupPath))) {
    throw new Error(`File backup tidak ditemukan: ${backupPath}`);
  }

  const db = parseDatabaseUrl(process.env.DATABASE_URL);
  const targetDatabase = options.dbname || db.database;
  const pgRestorePath = await findPgRestore();

  console.log(`Backup   : ${backupPath}`);
  console.log(`Tujuan   : ${targetDatabase}${db.host ? ` @ ${db.host}` : ''}`);
  console.log(`pg_restore: ${pgRestorePath}`);

  await verifyChecksum(backupPath);

  if (options.dryRun) {
    console.log('\nDry run selesai. Tidak ada perubahan pada database.');
    return;
  }

  if (!options.yes) {
    throw new Error(
      'Restore dibatalkan: database tujuan akan DITIMPA seluruhnya.\n' +
        'Jalankan ulang dengan --yes setelah yakin, atau pakai --dry-run untuk verifikasi saja.'
    );
  }

  const args = [
    '--clean',
    '--if-exists',
    '--no-owner',
    '--no-privileges',
    '--single-transaction',
    '--exit-on-error',
  ];

  if (db.host) args.push(`--host=${db.host}`);
  if (db.port) args.push(`--port=${db.port}`);
  if (db.user) args.push(`--username=${db.user}`);
  args.push(`--dbname=${targetDatabase}`);
  args.push(backupPath);

  const env = {
    ...process.env,
    PGCONNECT_TIMEOUT: process.env.PGCONNECT_TIMEOUT || '15',
  };
  if (db.password) env.PGPASSWORD = db.password;
  if (db.sslmode && !env.PGSSLMODE) env.PGSSLMODE = db.sslmode;

  const startedAt = new Date();
  console.log(`\n[${startedAt.toISOString()}] Memulai restore...`);

  await runPgRestore(pgRestorePath, args, env);

  const durationSeconds = ((Date.now() - startedAt.getTime()) / 1000).toFixed(1);
  console.log(`Restore selesai ke database "${targetDatabase}" dalam ${durationSeconds} detik.`);
}

main().catch((error) => {
  console.error('Restore database gagal:', error.message);
  process.exit(1);
});
