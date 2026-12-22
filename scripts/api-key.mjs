#!/usr/bin/env node
/**
 * Kelola aplikasi klien dan API key QMR.
 *
 * Contoh:
 *   npm run api-key:create -- --nama "Website Lain"
 *   npm run api-key:create -- --id-aplikasi 2 --hari 90
 *   npm run api-key:list
 *   npm run api-key:revoke -- --id 3
 *   npm run api-key:revoke -- --prefix qmr_live_abc
 *   npm run api-key:delete -- --id 3
 *   npm run api-key:delete -- --prefix qmr_live_abc
 *
 * Key utuh hanya ditampilkan sekali. Database hanya menyimpan hash SHA-256.
 */
import crypto from 'node:crypto';
import path from 'node:path';
import process from 'node:process';
import pg from 'pg';

const { Client } = pg;
const PROJECT_ROOT = process.cwd();

function loadEnvFile(envPath) {
  try {
    process.loadEnvFile(envPath);
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      console.warn('Peringatan: gagal memuat', envPath, error?.message ?? error);
    }
  }
}

loadEnvFile(path.join(PROJECT_ROOT, '.env.local'));
loadEnvFile(path.join(PROJECT_ROOT, '.env'));

function parseArgs(argv) {
  const args = { _: [] };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (!arg.startsWith('--')) {
      args._.push(arg);
      continue;
    }

    const [rawKey, inlineValue] = arg.slice(2).split('=');
    const key = rawKey.trim();
    if (!key) continue;

    if (inlineValue !== undefined) {
      args[key] = inlineValue;
    } else if (
      argv[index + 1] &&
      !argv[index + 1].startsWith('--')
    ) {
      args[key] = argv[index + 1];
      index += 1;
    } else {
      args[key] = true;
    }
  }

  return args;
}

function requiredDatabaseUrl() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL tidak ditemukan. Isi .env.local atau environment variable.'
    );
  }
  return connectionString;
}

function parseInteger(value, name, { min = 1 } = {}) {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(parsed) || parsed < min) {
    throw new Error(`${name} harus berupa angka minimal ${min}.`);
  }
  return parsed;
}

function parseDivisionIds(raw) {
  if (!raw || raw === true) return [];
  return String(raw)
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => parseInteger(value, 'ID divisi'));
}

function formatDate(value) {
  if (!value) return 'tanpa batas';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toISOString().slice(0, 10);
}

function expiryDateFromDays(days) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function getSuperAdminId(client, explicitId) {
  if (explicitId) {
    return parseInteger(explicitId, 'ID Super Admin');
  }

  const res = await client.query(
    `SELECT id
     FROM pengguna
     WHERE peran = 'super_admin' AND status = 'aktif'
     ORDER BY id
     LIMIT 1`
  );

  if (res.rows.length === 0) {
    throw new Error(
      'Tidak ada akun Super Admin aktif. Buat akun Super Admin terlebih dahulu.'
    );
  }

  return res.rows[0].id;
}

async function createCommand(client, args) {
  const existingAppId = args['id-aplikasi']
    ? parseInteger(args['id-aplikasi'], 'id-aplikasi')
    : null;
  const appName = args.nama || args._[0];

  if (!existingAppId && !appName) {
    throw new Error(
      'Nama aplikasi wajib diisi. Contoh: npm run api-key:create -- --nama "Website Lain"'
    );
  }

  const permissions = String(args.izin || 'sop:baca,sop:unduh')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  const allowedPermissions = new Set(['sop:baca', 'sop:unduh']);
  const unknownPermission = permissions.find(
    (permission) => !allowedPermissions.has(permission)
  );
  if (unknownPermission) {
    throw new Error(
      `Izin "${unknownPermission}" tidak dikenal. Gunakan sop:baca dan/atau sop:unduh.`
    );
  }
  if (permissions.length === 0) {
    throw new Error('Minimal satu izin harus diberikan.');
  }

  const divisionIds = parseDivisionIds(args.divisi);
  const allDivisions =
    Boolean(args['semua-divisi']) || divisionIds.length === 0;

  if (!allDivisions && divisionIds.length === 0) {
    throw new Error('Daftar divisi tidak boleh kosong.');
  }

  let expiresOn = null;
  if (!args['tanpa-kedaluwarsa'] && String(args.hari ?? '365') !== '0') {
    const days = parseInteger(args.hari ?? '365', 'hari');
    expiresOn = expiryDateFromDays(days);
  }

  const superAdminId = await getSuperAdminId(client, args['dibuat-oleh']);

  await client.query('BEGIN');

  try {
    let appId;
    let finalName;

    if (existingAppId) {
      const appRes = await client.query(
        `SELECT id, nama_aplikasi, status
         FROM aplikasi_klien
         WHERE id = $1
         FOR UPDATE`,
        [existingAppId]
      );

      if (appRes.rows.length === 0) {
        throw new Error(`Aplikasi dengan id ${existingAppId} tidak ditemukan.`);
      }

      const app = appRes.rows[0];
      if (app.status !== 'aktif') {
        throw new Error(
          `Aplikasi "${app.nama_aplikasi}" sedang nonaktif. Aktifkan dulu sebelum menerbitkan key.`
        );
      }

      appId = app.id;
      finalName = app.nama_aplikasi;
    } else {
      const appRes = await client.query(
        `INSERT INTO aplikasi_klien
           (nama_aplikasi, kontak_nama, kontak_email, izin, semua_divisi,
            batas_baca_per_menit, batas_tulis_per_menit, status, dibuat_oleh)
         VALUES ($1, $2, $3, $4, $5, 60, 20, 'aktif', $6)
         RETURNING id, nama_aplikasi`,
        [
          String(appName).trim(),
          args['kontak-nama'] || null,
          args['kontak-email'] || null,
          permissions.join(','),
          allDivisions,
          superAdminId,
        ]
      );

      appId = appRes.rows[0].id;
      finalName = appRes.rows[0].nama_aplikasi;
    }

    if (!allDivisions) {
      const divisionRes = await client.query(
        `SELECT id FROM divisi WHERE id = ANY($1::int[]) ORDER BY id`,
        [divisionIds]
      );

      if (divisionRes.rows.length !== divisionIds.length) {
        const found = new Set(divisionRes.rows.map((row) => row.id));
        const missing = divisionIds.filter((id) => !found.has(id));
        throw new Error(
          `Divisi tidak ditemukan: ${missing.join(', ')}.`
        );
      }

      for (const divisionId of divisionIds) {
        await client.query(
          `INSERT INTO aplikasi_divisi (id_aplikasi, id_divisi)
           VALUES ($1, $2)
           ON CONFLICT DO NOTHING`,
          [appId, divisionId]
        );
      }
    }

    const rawKey = `qmr_live_${crypto.randomBytes(24).toString('base64url')}`;
    const prefix = rawKey.slice(0, 16);
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');

    const keyRes = await client.query(
      `INSERT INTO api_key (id_aplikasi, prefix, key_hash, kedaluwarsa_pada)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [appId, prefix, keyHash, expiresOn]
    );

    await client.query(
      `INSERT INTO log_aktivitas (id_pengguna, id_aplikasi, aksi, keterangan)
       VALUES ($1, $2, 'buat_api_key', $3)`,
      [
        superAdminId,
        appId,
        `Menerbitkan API key ${prefix} untuk aplikasi ${finalName}`,
      ]
    );

    await client.query('COMMIT');

    console.log('');
    console.log('API key berhasil dibuat. Simpan sekarang; key utuh tidak akan ditampilkan lagi.');
    console.log('');
    console.log(`Aplikasi       : ${finalName} (id ${appId})`);
    console.log(`ID API key     : ${keyRes.rows[0].id}`);
    console.log(`Prefix         : ${prefix}`);
    console.log(`Berlaku sampai : ${expiresOn ?? 'tanpa batas'}`);
    console.log(`Izin           : ${permissions.join(', ')}`);
    console.log(
      `Divisi         : ${allDivisions ? 'semua divisi' : divisionIds.join(', ')}`
    );
    console.log('');
    console.log('API key:');
    console.log(rawKey);
    console.log('');
    console.log('Contoh uji:');
    console.log(
      `curl -H "Authorization: Bearer ${rawKey}" http://localhost:3000/api/v1/sop`
    );
    console.log('');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

async function listCommand(client) {
  const res = await client.query(
    `SELECT
       k.id,
       k.prefix,
       a.nama_aplikasi,
       a.status AS status_aplikasi,
       k.kedaluwarsa_pada,
       k.dicabut_pada,
       k.terakhir_dipakai
     FROM api_key k
     JOIN aplikasi_klien a ON a.id = k.id_aplikasi
     ORDER BY k.id`
  );

  if (res.rows.length === 0) {
    console.log('Belum ada API key.');
    return;
  }

  const today = new Date().toISOString().slice(0, 10);

  console.table(
    res.rows.map((row) => {
      let status = 'aktif';
      if (row.dicabut_pada) {
        status = 'dicabut';
      } else if (
        row.kedaluwarsa_pada &&
        formatDate(row.kedaluwarsa_pada) < today
      ) {
        status = 'kedaluwarsa';
      } else if (row.status_aplikasi !== 'aktif') {
        status = 'aplikasi nonaktif';
      }

      return {
        id: row.id,
        aplikasi: row.nama_aplikasi,
        prefix: row.prefix,
        status,
        kedaluwarsa: formatDate(row.kedaluwarsa_pada),
        terakhir_dipakai: row.terakhir_dipakai
          ? new Date(row.terakhir_dipakai).toISOString()
          : '-',
      };
    })
  );
}

async function findApiKey(client, args) {
  const id = args.id ? parseInteger(args.id, 'id') : null;
  const prefix = args.prefix ? String(args.prefix).trim() : null;

  if (!id && !prefix) {
    throw new Error(
      'Sebutkan key dengan --id atau --prefix. Contoh: --id 3'
    );
  }

  if (id && prefix) {
    throw new Error('Gunakan salah satu antara --id atau --prefix.');
  }

  const keyRes = await client.query(
    `SELECT k.id, k.prefix, k.id_aplikasi, a.nama_aplikasi
     FROM api_key k
     JOIN aplikasi_klien a ON a.id = k.id_aplikasi
     WHERE ($1::int IS NOT NULL AND k.id = $1)
        OR ($2::text IS NOT NULL AND k.prefix = $2)
     LIMIT 1`,
    [id, prefix]
  );

  if (keyRes.rows.length === 0) {
    throw new Error('API key tidak ditemukan.');
  }

  return keyRes.rows[0];
}

async function revokeCommand(client, args) {
  const key = await findApiKey(client, args);
  const superAdminId = await getSuperAdminId(client, args['dibuat-oleh']);

  await client.query('BEGIN');

  try {
    await client.query(
      `UPDATE api_key
       SET dicabut_pada = COALESCE(dicabut_pada, CURRENT_TIMESTAMP)
       WHERE id = $1`,
      [key.id]
    );

    await client.query(
      `INSERT INTO log_aktivitas (id_pengguna, id_aplikasi, aksi, keterangan)
       VALUES ($1, $2, 'cabut_api_key', $3)`,
      [
        superAdminId,
        key.id_aplikasi,
        `Mencabut API key ${key.prefix} milik aplikasi ${key.nama_aplikasi}`,
      ]
    );

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }

  console.log(
    `API key ${key.prefix} (id ${key.id}) milik "${key.nama_aplikasi}" sudah dicabut.`
  );
}

async function deleteCommand(client, args) {
  const key = await findApiKey(client, args);
  const superAdminId = await getSuperAdminId(client, args['dibuat-oleh']);
  let deletedApp = false;

  await client.query('BEGIN');

  try {
    await client.query(`DELETE FROM api_key WHERE id = $1`, [key.id]);

    const remainingRes = await client.query(
      `SELECT COUNT(*)::int AS remaining
       FROM api_key
       WHERE id_aplikasi = $1`,
      [key.id_aplikasi]
    );
    const remaining = remainingRes.rows[0]?.remaining ?? 0;
    deletedApp = remaining === 0;

    await client.query(
      `INSERT INTO log_aktivitas (id_pengguna, id_aplikasi, aksi, keterangan)
       VALUES ($1, $2, 'hapus', $3)`,
      [
        superAdminId,
        key.id_aplikasi,
        deletedApp
          ? `Menghapus API key ${key.prefix} dan aplikasi klien ${key.nama_aplikasi} (tidak ada key tersisa)`
          : `Menghapus API key ${key.prefix} milik aplikasi ${key.nama_aplikasi}`,
      ]
    );

    if (deletedApp) {
      await client.query(`DELETE FROM aplikasi_klien WHERE id = $1`, [
        key.id_aplikasi,
      ]);
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }

  console.log(
    deletedApp
      ? `API key ${key.prefix} (id ${key.id}) dan aplikasi "${key.nama_aplikasi}" telah dihapus.`
      : `API key ${key.prefix} (id ${key.id}) milik "${key.nama_aplikasi}" telah dihapus.`
  );
}

function printHelp() {
  console.log(`
Kelola API key QMR

  npm run api-key:create -- --nama "Nama Aplikasi"
      Opsi: --kontak-nama, --kontak-email, --divisi 1,2,
            --semua-divisi, --izin sop:baca,sop:unduh,
            --hari 365, --tanpa-kedaluwarsa, --dibuat-oleh <id>

  npm run api-key:create -- --id-aplikasi 2 --hari 90
      Terbitkan key baru untuk aplikasi yang sudah terdaftar (rotasi).

  npm run api-key:list
      Tampilkan semua key (tanpa key utuh).

  npm run api-key:revoke -- --id 3
  npm run api-key:revoke -- --prefix qmr_live_abc
      Cabut key agar langsung ditolak.

  npm run api-key:delete -- --id 3
  npm run api-key:delete -- --prefix qmr_live_abc
      Hapus key permanen (dan hapus aplikasi bila tidak ada key tersisa).
`);
}

async function main() {
  const command = process.argv[2] || 'help';
  const args = parseArgs(process.argv.slice(3));

  if (
    command === 'help' ||
    command === '--help' ||
    command === '-h' ||
    args.help ||
    args.h
  ) {
    printHelp();
    return;
  }

  const client = new Client({ connectionString: requiredDatabaseUrl() });
  await client.connect();

  try {
    if (command === 'create') {
      await createCommand(client, args);
    } else if (command === 'list') {
      await listCommand(client);
    } else if (command === 'revoke') {
      await revokeCommand(client, args);
    } else if (command === 'delete') {
      await deleteCommand(client, args);
    } else {
      throw new Error(
        `Perintah "${command}" tidak dikenal. Jalankan tanpa argumen untuk bantuan.`
      );
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error('Gagal:', error?.message ?? error);
  process.exitCode = 1;
});
