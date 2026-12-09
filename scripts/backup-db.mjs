#!/usr/bin/env node
/**
 * Backup database PostgreSQL QMR menggunakan pg_dump.
 *
 * Contoh pemakaian:
 *   npm run db:backup
 *
 * Konfigurasi (opsional, bisa diletakkan di .env.local):
 *   PG_DUMP_PATH=C:\Program Files\PostgreSQL\18\bin\pg_dump.exe
 *   BACKUP_DIR=./backups/db
 *   BACKUP_RETENTION_DAYS=14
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
const DEFAULT_RETENTION_DAYS = 14;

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

function resolveBackupDir() {
  const configured = process.env.BACKUP_DIR?.trim();
  const backupDir = configured
    ? path.resolve(PROJECT_ROOT, configured)
    : path.join(PROJECT_ROOT, 'backups', 'db');

  const publicDir = path.join(PROJECT_ROOT, 'public');
  if (
    backupDir === publicDir ||
    backupDir.startsWith(`${publicDir}${path.sep}`)
  ) {
    throw new Error('BACKUP_DIR tidak boleh berada di dalam folder public/.');
  }

  return backupDir;
}

function parseRetentionDays(rawValue) {
  if (rawValue === undefined || rawValue.trim() === '') {
    return DEFAULT_RETENTION_DAYS;
  }

  const parsed = Number.parseInt(rawValue, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    console.warn(
      `Nilai BACKUP_RETENTION_DAYS tidak valid ("${rawValue}"). Memakai default ${DEFAULT_RETENTION_DAYS} hari.`
    );
    return DEFAULT_RETENTION_DAYS;
  }

  return parsed;
}

async function findPgDump() {
  const explicitPath = process.env.PG_DUMP_PATH?.trim();
  if (explicitPath) {
    if (await isFile(explicitPath)) return explicitPath;
    throw new Error(
      `PG_DUMP_PATH menunjuk ke file yang tidak ditemukan: ${explicitPath}`
    );
  }

  const executable = process.platform === 'win32' ? 'pg_dump.exe' : 'pg_dump';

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
    'pg_dump tidak ditemukan. Pastikan PostgreSQL client terpasang dan pg_dump ada di PATH, atau set PG_DUMP_PATH.'
  );
}

function formatTimestamp(date) {
  const pad = (value, length = 2) => String(value).padStart(length, '0');
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    '-',
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('');
}

function formatBytes(bytes) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  const decimals = unitIndex === 0 ? 0 : 2;
  return `${value.toFixed(decimals)} ${units[unitIndex]}`;
}

function runPgDump(pgDumpPath, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(pgDumpPath, args, {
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
        new Error(
          `Gagal menjalankan pg_dump (${pgDumpPath}): ${error.message}`
        )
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
          `pg_dump gagal (${reason}).${stderr.trim() ? `\n${stderr.trim()}` : ''}`
        )
      );
    });
  });
}

async function sha256File(filePath) {
  const hash = createHash('sha256');
  await pipeline(createReadStream(filePath), hash);
  return hash.digest('hex');
}

async function pruneOldBackups(backupDir, retentionDays) {
  if (retentionDays <= 0) return [];

  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const entries = await fs.readdir(backupDir, { withFileTypes: true });
  const dumps = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.dump')) continue;

    const filePath = path.join(backupDir, entry.name);
    const stat = await fs.stat(filePath);
    dumps.push({ filePath, name: entry.name, mtimeMs: stat.mtimeMs });
  }

  dumps.sort((a, b) => b.mtimeMs - a.mtimeMs);

  const deleted = [];
  for (let index = 0; index < dumps.length; index += 1) {
    const dump = dumps[index];

    // Selalu pertahankan backup terbaru.
    if (index === 0 || dump.mtimeMs >= cutoff) continue;

    await fs.unlink(dump.filePath);
    await fs.unlink(`${dump.filePath}.sha256`).catch(() => {});
    deleted.push(dump.name);
  }

  return deleted;
}

async function main() {
  await loadProjectEnv();

  const db = parseDatabaseUrl(process.env.DATABASE_URL);
  const backupDir = resolveBackupDir();
  const retentionDays = parseRetentionDays(process.env.BACKUP_RETENTION_DAYS);
  const pgDumpPath = await findPgDump();

  await fs.mkdir(backupDir, { recursive: true, mode: 0o700 });

  const timestamp = formatTimestamp(new Date());
  const safeDatabaseName = db.database.replace(/[^a-zA-Z0-9_-]/g, '_');
  const backupPath = path.join(
    backupDir,
    `${safeDatabaseName}_${timestamp}.dump`
  );

  const args = [
    '--format=custom',
    '--compress=9',
    '--no-owner',
    '--no-privileges',
    '--encoding=UTF8',
    '--lock-wait-timeout=60s',
    `--file=${backupPath}`,
  ];

  if (db.host) args.push(`--host=${db.host}`);
  if (db.port) args.push(`--port=${db.port}`);
  if (db.user) args.push(`--username=${db.user}`);
  args.push(`--dbname=${db.database}`);

  const env = {
    ...process.env,
    PGCONNECT_TIMEOUT: process.env.PGCONNECT_TIMEOUT || '15',
  };
  if (db.password) env.PGPASSWORD = db.password;
  if (db.sslmode && !env.PGSSLMODE) env.PGSSLMODE = db.sslmode;

  const startedAt = new Date();
  console.log(
    `[${startedAt.toISOString()}] Memulai backup database "${db.database}"...`
  );
  console.log(`  pg_dump : ${pgDumpPath}`);
  console.log(`  Tujuan  : ${backupPath}`);

  try {
    await runPgDump(pgDumpPath, args, env);
  } catch (error) {
    await fs.unlink(backupPath).catch(() => {});
    throw error;
  }

  const stat = await fs.stat(backupPath);
  if (!stat.isFile() || stat.size === 0) {
    await fs.unlink(backupPath).catch(() => {});
    throw new Error('pg_dump selesai tetapi file backup kosong/tidak valid.');
  }

  await fs.chmod(backupPath, 0o600).catch(() => {});

  const checksum = await sha256File(backupPath);
  const checksumPath = `${backupPath}.sha256`;
  await fs.writeFile(
    checksumPath,
    `${checksum}  ${path.basename(backupPath)}\n`,
    { encoding: 'utf8', mode: 0o600 }
  );

  const deleted = await pruneOldBackups(backupDir, retentionDays);

  console.log('');
  console.log('Backup database berhasil.');
  console.log(`  File     : ${backupPath}`);
  console.log(`  Ukuran   : ${formatBytes(stat.size)}`);
  console.log(`  SHA-256  : ${checksum}`);
  console.log(`  Checksum : ${checksumPath}`);
  console.log(
    `  Retensi  : ${retentionDays > 0 ? `${retentionDays} hari` : 'nonaktif'}`
  );

  if (deleted.length > 0) {
    console.log(`  Dihapus  : ${deleted.length} backup lama`);
    for (const fileName of deleted) {
      console.log(`             - ${fileName}`);
    }
  }

  const durationSeconds = ((Date.now() - startedAt.getTime()) / 1000).toFixed(1);
  console.log(`  Durasi   : ${durationSeconds} detik`);
}

main().catch((error) => {
  console.error('Backup database gagal:', error.message);
  process.exit(1);
});
