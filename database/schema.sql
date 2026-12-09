-- ============================================================
-- QMR Database Schema
-- Rancangan Basis Data sesuai dokumen:
--   "Rancangan Basis Data dan Antarmuka QMR v1.2"
--   "PRD Website QMR v1.2"
-- Database: PostgreSQL (qmr_db)
-- ============================================================

-- Bersihkan tabel lama jika ada (urutan drop sesuai dependensi)
DROP TABLE IF EXISTS log_akses_api CASCADE;
DROP TABLE IF EXISTS aplikasi_divisi CASCADE;
DROP TABLE IF EXISTS api_key CASCADE;
DROP TABLE IF EXISTS aplikasi_klien CASCADE;
DROP TABLE IF EXISTS log_aktivitas CASCADE;
DROP TABLE IF EXISTS sesi CASCADE;
DROP TABLE IF EXISTS sop CASCADE;
DROP TABLE IF EXISTS pengguna CASCADE;
DROP TABLE IF EXISTS divisi CASCADE;

-- Hapus function dan type lama
DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;
DROP TYPE IF EXISTS enum_peran CASCADE;
DROP TYPE IF EXISTS enum_status_sop CASCADE;
DROP TYPE IF EXISTS enum_status_akun CASCADE;
DROP TYPE IF EXISTS enum_status_aplikasi CASCADE;
DROP TYPE IF EXISTS enum_aksi_log CASCADE;

-- ============================================================
-- ENUM TYPES
-- ============================================================

CREATE TYPE enum_peran AS ENUM ('user', 'admin_divisi', 'super_admin');
CREATE TYPE enum_status_sop AS ENUM ('aktif', 'nonaktif');
CREATE TYPE enum_status_akun AS ENUM ('aktif', 'nonaktif');
CREATE TYPE enum_status_aplikasi AS ENUM ('aktif', 'nonaktif');
CREATE TYPE enum_aksi_log AS ENUM (
  'tambah', 'ubah', 'hapus',
  'buat_akun', 'ubah_akun', 'reset_sandi', 'nonaktif_akun',
  'buat_api_key', 'cabut_api_key'
);

-- ============================================================
-- FUNCTION: Auto-update updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 1. TABEL DIVISI (Dokumen 2.2.1)
-- Daftar divisi pemilik SOP.
-- ============================================================

CREATE TABLE divisi (
  id            SERIAL PRIMARY KEY,                         -- PK, auto increment
  nama_divisi   VARCHAR(100) NOT NULL UNIQUE,               -- Nama divisi, misalnya "Bidang Usaha". Wajib unik.
  keterangan    VARCHAR(255)                                -- Penjelasan singkat divisi. Boleh kosong.
);

-- Indeks untuk pencarian
CREATE INDEX idx_divisi_nama ON divisi(nama_divisi);

-- ============================================================
-- 2. TABEL PENGGUNA (Dokumen 2.2.3)
-- Akun User, Admin Divisi, dan Super Admin.
-- ============================================================

CREATE TABLE pengguna (
  id                 SERIAL PRIMARY KEY,                    -- PK, auto increment
  nama               VARCHAR(100) NOT NULL,                 -- Nama lengkap
  username           VARCHAR(50) NOT NULL UNIQUE,           -- Nama untuk login, unik
  password_hash      VARCHAR(255) NOT NULL,                 -- Kata sandi dalam bentuk hash (bcrypt/argon2)
  peran              enum_peran NOT NULL,                   -- user, admin_divisi, atau super_admin
  id_divisi          INTEGER REFERENCES divisi(id)
                       ON DELETE SET NULL,                  -- FK ke divisi. Wajib untuk admin_divisi.
                                                           -- Untuk user = divisi asal (boleh kosong).
                                                           -- Kosong untuk super_admin.
  dibuat_oleh        INTEGER REFERENCES pengguna(id)
                       ON DELETE SET NULL,                  -- FK, admin yang membuat akun. Kosong untuk SA pertama.
  status             enum_status_akun NOT NULL
                       DEFAULT 'aktif',                    -- aktif / nonaktif
  wajib_ganti_sandi  BOOLEAN NOT NULL DEFAULT TRUE,        -- TRUE untuk akun baru & setelah reset
  percobaan_gagal    INTEGER NOT NULL DEFAULT 0,           -- Jumlah gagal login berturut-turut
  terkunci_sampai    TIMESTAMPTZ,                          -- Waktu akun boleh dicoba lagi
  terakhir_login     TIMESTAMPTZ,                          -- Waktu login berhasil terakhir
  dibuat_pada        TIMESTAMPTZ NOT NULL
                       DEFAULT CURRENT_TIMESTAMP           -- Waktu akun dibuat
);

-- Indeks
CREATE INDEX idx_pengguna_username  ON pengguna(username);
CREATE INDEX idx_pengguna_peran     ON pengguna(peran);
CREATE INDEX idx_pengguna_divisi    ON pengguna(id_divisi);
CREATE INDEX idx_pengguna_status    ON pengguna(status);

-- ============================================================
-- 3. TABEL SOP (Dokumen 2.2.2)
-- Data setiap SOP beserta lokasi file.
-- ============================================================

CREATE TABLE sop (
  id                SERIAL PRIMARY KEY,                     -- PK, auto increment
  id_divisi         INTEGER NOT NULL
                      REFERENCES divisi(id)
                      ON DELETE RESTRICT,                   -- FK ke divisi. Wajib diisi. Tidak bisa hapus divisi yg masih ada SOP-nya.
  kode_sop          VARCHAR(30) NOT NULL UNIQUE,            -- Nomor dokumen, misalnya SOP-BU-003. Unik.
  nama_sop          VARCHAR(150) NOT NULL,                  -- Judul SOP
  deskripsi         TEXT,                                   -- Penjelasan tujuan dan cakupan SOP
  tahun_terbit      SMALLINT NOT NULL,                      -- Tahun SOP pertama kali terbit
  versi             VARCHAR(10) NOT NULL DEFAULT '1.0',     -- Nomor revisi dokumen, misalnya 1.2
  tanggal_berlaku   DATE,                                   -- Tanggal mulai berlaku. Boleh kosong.
  penanggung_jawab  VARCHAR(100),                           -- Jabatan atau nama pemilik SOP. Boleh kosong.
  status            enum_status_sop NOT NULL
                      DEFAULT 'aktif',                     -- aktif / nonaktif
  path_file         VARCHAR(255) NOT NULL,                  -- Lokasi file SOP di penyimpanan
  ukuran_file       INTEGER,                                -- Ukuran file dalam byte, dihitung saat unggah
  checksum_sha256   CHAR(64),                               -- Sidik jari file untuk verifikasi integritas
  versi_data        INTEGER NOT NULL DEFAULT 1,             -- Naik setiap kali baris diubah (ETag untuk API)
  dibuat_pada       TIMESTAMPTZ NOT NULL
                      DEFAULT CURRENT_TIMESTAMP,           -- Waktu SOP pertama dimasukkan
  diperbarui_pada   TIMESTAMPTZ NOT NULL
                      DEFAULT CURRENT_TIMESTAMP,           -- Waktu perubahan terakhir
  dihapus_pada      TIMESTAMPTZ                             -- NULL bila aktif. Terisi saat soft delete.
);

-- Indeks pencarian SOP
CREATE INDEX idx_sop_kode       ON sop(kode_sop);
CREATE INDEX idx_sop_nama       ON sop(nama_sop);
CREATE INDEX idx_sop_divisi     ON sop(id_divisi);
CREATE INDEX idx_sop_status     ON sop(status);
CREATE INDEX idx_sop_tahun      ON sop(tahun_terbit);
CREATE INDEX idx_sop_dihapus    ON sop(dihapus_pada);

-- Trigger: auto-increment versi_data dan update diperbarui_pada
CREATE OR REPLACE FUNCTION sop_before_update()
RETURNS TRIGGER AS $$
BEGIN
  NEW.versi_data = OLD.versi_data + 1;
  NEW.diperbarui_pada = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sop_before_update
  BEFORE UPDATE ON sop
  FOR EACH ROW EXECUTE FUNCTION sop_before_update();

-- ============================================================
-- 4. TABEL APLIKASI_KLIEN (Dokumen 2.2.5)
-- Aplikasi lain yang terdaftar memakai API.
-- ============================================================

CREATE TABLE aplikasi_klien (
  id                    SERIAL PRIMARY KEY,                 -- PK
  nama_aplikasi         VARCHAR(100) NOT NULL UNIQUE,       -- Nama aplikasi, unik
  kontak_nama           VARCHAR(100),                       -- Admin aplikasi klien
  kontak_email          VARCHAR(100),                       -- Surel kontak
  izin                  VARCHAR(255) NOT NULL
                          DEFAULT 'sop:baca,sop:unduh',    -- Daftar izin dipisah koma
  semua_divisi          BOOLEAN NOT NULL DEFAULT FALSE,     -- TRUE = akses semua divisi
  batas_baca_per_menit  INTEGER NOT NULL DEFAULT 60,        -- Rate limit baca/menit
  batas_tulis_per_menit INTEGER NOT NULL DEFAULT 20,        -- Rate limit tulis/menit
  ip_diizinkan          TEXT,                               -- Daftar IP. Kosong = tidak dibatasi.
  status                enum_status_aplikasi NOT NULL
                          DEFAULT 'aktif',                 -- aktif / nonaktif
  dibuat_oleh           INTEGER NOT NULL
                          REFERENCES pengguna(id)
                          ON DELETE RESTRICT,               -- FK Super Admin pendaftar
  dibuat_pada           TIMESTAMPTZ NOT NULL
                          DEFAULT CURRENT_TIMESTAMP        -- Waktu didaftarkan
);

CREATE INDEX idx_aplikasi_nama   ON aplikasi_klien(nama_aplikasi);
CREATE INDEX idx_aplikasi_status ON aplikasi_klien(status);

-- ============================================================
-- 5. TABEL API_KEY (Dokumen 2.2.6)
-- API key (hanya hash) milik aplikasi klien.
-- ============================================================

CREATE TABLE api_key (
  id                SERIAL PRIMARY KEY,                     -- PK
  id_aplikasi       INTEGER NOT NULL
                      REFERENCES aplikasi_klien(id)
                      ON DELETE CASCADE,                   -- FK ke aplikasi_klien
  prefix            VARCHAR(16) NOT NULL,                   -- Bagian awal key yg boleh ditampilkan (misal qmr_live_k3J9)
  key_hash          CHAR(64) NOT NULL,                      -- Hash SHA-256 dari key utuh
  kedaluwarsa_pada  DATE,                                   -- Tanggal key berhenti berlaku. NULL = tanpa batas.
  dicabut_pada      TIMESTAMPTZ,                            -- Terisi bila key dicabut
  terakhir_dipakai  TIMESTAMPTZ,                            -- Waktu key terakhir dipakai
  dibuat_pada       TIMESTAMPTZ NOT NULL
                      DEFAULT CURRENT_TIMESTAMP            -- Waktu key diterbitkan
);

CREATE INDEX idx_api_key_aplikasi ON api_key(id_aplikasi);
CREATE INDEX idx_api_key_hash     ON api_key(key_hash);
CREATE INDEX idx_api_key_prefix   ON api_key(prefix);

-- ============================================================
-- 6. TABEL APLIKASI_DIVISI (Dokumen 2.2.7)
-- Divisi yang boleh diakses tiap aplikasi klien.
-- ============================================================

CREATE TABLE aplikasi_divisi (
  id_aplikasi  INTEGER NOT NULL
                 REFERENCES aplikasi_klien(id)
                 ON DELETE CASCADE,                        -- FK ke aplikasi_klien
  id_divisi    INTEGER NOT NULL
                 REFERENCES divisi(id)
                 ON DELETE CASCADE,                        -- FK ke divisi
  PRIMARY KEY (id_aplikasi, id_divisi)                      -- Composite PK, pasangan unik
);

CREATE INDEX idx_app_divisi_aplikasi ON aplikasi_divisi(id_aplikasi);
CREATE INDEX idx_app_divisi_divisi   ON aplikasi_divisi(id_divisi);

-- ============================================================
-- 7. TABEL LOG_AKTIVITAS (Dokumen 2.2.4)
-- Riwayat perubahan oleh admin dan aplikasi klien.
-- ============================================================

CREATE TABLE log_aktivitas (
  id           SERIAL PRIMARY KEY,                          -- PK
  id_pengguna  INTEGER REFERENCES pengguna(id)
                 ON DELETE SET NULL,                        -- FK admin lewat web. NULL bila dari API.
  id_aplikasi  INTEGER REFERENCES aplikasi_klien(id)
                 ON DELETE SET NULL,                        -- FK aplikasi lewat API. NULL bila lewat web.
  id_sop       INTEGER REFERENCES sop(id)
                 ON DELETE SET NULL,                        -- FK SOP terkait. NULL untuk tindakan non-SOP.
  aksi         enum_aksi_log NOT NULL,                      -- Jenis tindakan
  keterangan   TEXT,                                        -- Rincian perubahan
  waktu        TIMESTAMPTZ NOT NULL
                 DEFAULT CURRENT_TIMESTAMP                 -- Waktu tindakan
);

CREATE INDEX idx_log_akt_pengguna ON log_aktivitas(id_pengguna);
CREATE INDEX idx_log_akt_aplikasi ON log_aktivitas(id_aplikasi);
CREATE INDEX idx_log_akt_sop      ON log_aktivitas(id_sop);
CREATE INDEX idx_log_akt_aksi     ON log_aktivitas(aksi);
CREATE INDEX idx_log_akt_waktu    ON log_aktivitas(waktu);

-- ============================================================
-- 8. TABEL LOG_AKSES_API (Dokumen 2.2.8)
-- Riwayat setiap permintaan API. Tabel ini tumbuh cepat.
-- ============================================================

CREATE TABLE log_akses_api (
  id           BIGSERIAL PRIMARY KEY,                       -- PK, BIGINT karena tumbuh cepat
  id_aplikasi  INTEGER REFERENCES aplikasi_klien(id)
                 ON DELETE SET NULL,                        -- FK. NULL bila key tidak dikenal.
  id_api_key   INTEGER REFERENCES api_key(id)
                 ON DELETE SET NULL,                        -- FK. NULL bila key tidak dikenal.
  metode       VARCHAR(7) NOT NULL,                         -- HTTP method: GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS
  endpoint     VARCHAR(255) NOT NULL,                       -- Alamat yang dipanggil
  kode_status  SMALLINT NOT NULL,                           -- HTTP status code
  ip           VARCHAR(45) NOT NULL,                        -- IP pemanggil (IPv4/IPv6)
  waktu        TIMESTAMPTZ NOT NULL
                 DEFAULT CURRENT_TIMESTAMP                 -- Waktu permintaan
);

CREATE INDEX idx_log_api_aplikasi   ON log_akses_api(id_aplikasi);
CREATE INDEX idx_log_api_key        ON log_akses_api(id_api_key);
CREATE INDEX idx_log_api_waktu      ON log_akses_api(waktu);
CREATE INDEX idx_log_api_status     ON log_akses_api(kode_status);
-- Mempercepat pemeriksaan rate limit per aplikasi per menit.
CREATE INDEX idx_log_api_aplikasi_waktu
  ON log_akses_api(id_aplikasi, waktu);

-- ============================================================
-- 9. TABEL SESI (Tambahan untuk session management)
-- Menyimpan sesi login pengguna web.
-- ============================================================

CREATE TABLE sesi (
  id              SERIAL PRIMARY KEY,
  id_pengguna     INTEGER NOT NULL
                    REFERENCES pengguna(id)
                    ON DELETE CASCADE,                     -- FK ke pengguna
  token           VARCHAR(255) NOT NULL UNIQUE,            -- Token sesi
  ip_address      VARCHAR(45),                             -- IP saat login
  user_agent      TEXT,                                    -- Browser info
  dibuat_pada     TIMESTAMPTZ NOT NULL
                    DEFAULT CURRENT_TIMESTAMP,
  kedaluwarsa     TIMESTAMPTZ NOT NULL,                    -- Waktu sesi habis
  aktivitas_terakhir TIMESTAMPTZ NOT NULL
                       DEFAULT CURRENT_TIMESTAMP           -- Update tiap request
);

CREATE INDEX idx_sesi_token     ON sesi(token);
CREATE INDEX idx_sesi_pengguna  ON sesi(id_pengguna);
CREATE INDEX idx_sesi_kedaluwarsa ON sesi(kedaluwarsa);

-- ============================================================
-- SAMPLE DATA
-- ============================================================

-- Divisi contoh
INSERT INTO divisi (nama_divisi, keterangan) VALUES
  ('Bidang Usaha',               'SOP perizinan mitra, operasional komersial, pengembalian dana transaksi'),
  ('Keuangan & Akuntansi',       'SOP rekonsiliasi kas, pencairan anggaran, audit pajak'),
  ('Sumber Daya Manusia',        'SOP rekrutmen, evaluasi KPI, cuti, K3'),
  ('Teknologi Informasi',        'SOP tata kelola server, keamanan data, disaster recovery'),
  ('Pengadaan & Logistik',       'SOP lelang vendor, penerimaan inventaris'),
  ('Legal & Kepatuhan',          'SOP peninjauan kontrak, audit legalitas'),
  ('Layanan Pelanggan',          'SOP penanganan komplain, SLA, survei kepuasan');

-- Super Admin (password: "admbp3ip123" untuk adminbp3ip)
INSERT INTO pengguna (nama, username, password_hash, peran, id_divisi, dibuat_oleh, status, wajib_ganti_sandi, percobaan_gagal)
VALUES
  ('Super Admin BP3IP',          'adminbp3ip',    '$2b$10$bLic84t84qaVu5MnZgOhpellO5Tlu5EYQ/zx3q2oKDFGyVsSr7AKW', 'super_admin', NULL, NULL, 'aktif', FALSE, 0),
  ('Super Admin',                'superadmin',    '$2b$10$placeholder.hash.superadmin.qmr', 'super_admin', NULL, NULL, 'aktif', TRUE, 0);

-- Admin Divisi contoh (dibuat oleh Super Admin, id=1)
INSERT INTO pengguna (nama, username, password_hash, peran, id_divisi, dibuat_oleh, status, wajib_ganti_sandi, percobaan_gagal)
VALUES
  ('Admin Bidang Usaha',         'admin.bu',      '$2b$10$placeholder.hash.admin.bu.qmr',  'admin_divisi', 1, 1, 'aktif', TRUE, 0),
  ('Admin Keuangan',             'admin.keu',     '$2b$10$placeholder.hash.admin.keu.qmr', 'admin_divisi', 2, 1, 'aktif', TRUE, 0);

-- User contoh
INSERT INTO pengguna (nama, username, password_hash, peran, id_divisi, dibuat_oleh, status, wajib_ganti_sandi, percobaan_gagal)
VALUES
  ('Budi Santoso',               'budi.santoso',  '$2b$10$placeholder.hash.budi.qmr',      'user', 1, 2, 'aktif', TRUE, 0),
  ('Siti Rahayu',                'siti.rahayu',   '$2b$10$placeholder.hash.siti.qmr',       'user', 2, 3, 'aktif', TRUE, 0);

-- SOP contoh (file path adalah placeholder)
INSERT INTO sop (id_divisi, kode_sop, nama_sop, deskripsi, tahun_terbit, versi, tanggal_berlaku, penanggung_jawab, status, path_file, ukuran_file)
VALUES
  (1, 'SOP-BU-001', 'Perizinan Mitra Usaha',
    'Prosedur pengajuan, verifikasi, dan persetujuan mitra usaha baru.',
    2024, '1.0', '2024-01-15', 'Kepala Bidang Usaha', 'aktif',
    'uploads/sop/sop-bu-001-v1.0.pdf', 245760),

  (1, 'SOP-BU-002', 'Pengembalian Dana Transaksi',
    'Prosedur pengembalian dana kepada pelanggan atas transaksi yang dibatalkan.',
    2024, '1.1', '2024-03-01', 'Kepala Bidang Usaha', 'aktif',
    'uploads/sop/sop-bu-002-v1.1.pdf', 189440),

  (1, 'SOP-BU-003', 'Operasional Komersial Harian',
    'Prosedur operasional harian untuk kegiatan komersial.',
    2025, '2.0', '2025-01-10', 'Kepala Bidang Usaha', 'aktif',
    'uploads/sop/sop-bu-003-v2.0.pdf', 312320),

  (2, 'SOP-KEU-001', 'Rekonsiliasi Kas Harian',
    'Prosedur pencocokan saldo kas antara catatan keuangan dan bukti fisik.',
    2024, '1.0', '2024-02-01', 'Kepala Keuangan', 'aktif',
    'uploads/sop/sop-keu-001-v1.0.pdf', 204800),

  (2, 'SOP-KEU-002', 'Pencairan Anggaran',
    'Prosedur pengajuan dan persetujuan pencairan anggaran per divisi.',
    2023, '2.1', '2023-07-01', 'Kepala Keuangan', 'aktif',
    'uploads/sop/sop-keu-002-v2.1.pdf', 276480),

  (3, 'SOP-HRD-001', 'Rekrutmen Pegawai Baru',
    'Prosedur seleksi, wawancara, dan penerimaan pegawai baru.',
    2024, '1.0', '2024-04-01', 'Kepala HRD', 'aktif',
    'uploads/sop/sop-hrd-001-v1.0.pdf', 358400),

  (3, 'SOP-HRD-002', 'Evaluasi Kinerja (KPI)',
    'Prosedur penilaian kinerja pegawai setiap semester.',
    2024, '1.0', '2024-01-01', 'Kepala HRD', 'aktif',
    'uploads/sop/sop-hrd-002-v1.0.pdf', 163840),

  (4, 'SOP-IT-001', 'Tata Kelola Server',
    'Prosedur pemeliharaan, pemantauan, dan pembaruan server.',
    2025, '1.0', '2025-03-01', 'Kepala IT', 'aktif',
    'uploads/sop/sop-it-001-v1.0.pdf', 286720),

  (4, 'SOP-IT-002', 'Disaster Recovery',
    'Prosedur pemulihan sistem dan data setelah insiden.',
    2025, '1.0', '2025-06-01', 'Kepala IT', 'aktif',
    'uploads/sop/sop-it-002-v1.0.pdf', 409600),

  (5, 'SOP-PROC-001', 'Lelang Vendor',
    'Prosedur pengadaan barang dan jasa melalui lelang terbuka.',
    2024, '1.2', '2024-05-15', 'Kepala Pengadaan', 'aktif',
    'uploads/sop/sop-proc-001-v1.2.pdf', 225280),

  (6, 'SOP-LEG-001', 'Peninjauan Kontrak',
    'Prosedur peninjauan dan persetujuan kontrak dengan pihak ketiga.',
    2024, '1.0', '2024-06-01', 'Kepala Legal', 'aktif',
    'uploads/sop/sop-leg-001-v1.0.pdf', 194560),

  (7, 'SOP-CRM-001', 'Penanganan Komplain Pelanggan',
    'Prosedur penerimaan, eskalasi, dan penyelesaian keluhan pelanggan.',
    2025, '1.0', '2025-02-01', 'Kepala Layanan Pelanggan', 'aktif',
    'uploads/sop/sop-crm-001-v1.0.pdf', 256000);

-- Aplikasi Klien contoh (Dokumen 2.2.5)
INSERT INTO aplikasi_klien (nama_aplikasi, kontak_nama, kontak_email, izin, semua_divisi, batas_baca_per_menit, batas_tulis_per_menit, ip_diizinkan, status, dibuat_oleh)
VALUES
  ('Portal Mobile Karyawan', 'Andi Pratama', 'andi.pratama@perusahaan.co.id', 'sop:baca,sop:unduh', TRUE, 60, 20, NULL, 'aktif', 1),
  ('Sistem ERP Keuangan', 'Dewi Lestari', 'dewi.fin@partner.com', 'sop:baca,sop:unduh', FALSE, 120, 30, '192.168.1.100', 'aktif', 1);

-- Batasan Divisi Aplikasi Klien (Dokumen 2.2.7)
-- Aplikasi ERP Keuangan hanya boleh mengakses Divisi Keuangan (id=2)
INSERT INTO aplikasi_divisi (id_aplikasi, id_divisi)
VALUES
  (2, 2);

-- API Key contoh (Dokumen 2.2.6) - hash dummy, sudah dicabut.
-- Jangan memakai key contoh di produksi; buat key baru dengan `npm run api-key:create`.
INSERT INTO api_key (id_aplikasi, prefix, key_hash, kedaluwarsa_pada, dicabut_pada, dibuat_pada)
VALUES
  (1, 'qmr_live_k3J9', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', CURRENT_DATE + INTERVAL '1 year', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (2, 'qmr_live_m8X4', 'ca978112ca1bbdcafac231b39a23dc4da786036850f6fb7cb52126b19329eab1', CURRENT_DATE + INTERVAL '6 month', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Log Aktivitas contoh (Dokumen 2.2.4)
INSERT INTO log_aktivitas (id_pengguna, id_aplikasi, id_sop, aksi, keterangan)
VALUES
  (1, NULL, NULL, 'buat_akun', 'Super Admin membuat akun Admin Divisi Bidang Usaha (admin.bu)'),
  (1, NULL, NULL, 'buat_akun', 'Super Admin membuat akun Admin Divisi Keuangan (admin.keu)'),
  (2, NULL, 1, 'tambah', 'Admin BU menambahkan SOP-BU-001 (Perizinan Mitra Usaha) versi 1.0'),
  (2, NULL, 2, 'ubah', 'Admin BU memperbarui SOP-BU-002 dari versi 1.0 ke versi 1.1'),
  (1, NULL, NULL, 'buat_api_key', 'Super Admin menerbitkan API Key untuk Portal Mobile Karyawan');

-- Log Akses API contoh (Dokumen 2.2.8)
INSERT INTO log_akses_api (id_aplikasi, id_api_key, metode, endpoint, kode_status, ip)
VALUES
  (1, 1, 'GET', '/api/v1/divisi', 200, '10.0.0.12'),
  (1, 1, 'GET', '/api/v1/sop?id_divisi=1', 200, '10.0.0.12'),
  (1, 1, 'GET', '/api/v1/sop/1/unduh', 200, '10.0.0.12'),
  (2, 2, 'GET', '/api/v1/sop?id_divisi=2', 200, '192.168.1.100');

-- ============================================================
-- KOMENTAR TABEL (untuk dokumentasi di database)
-- ============================================================

COMMENT ON TABLE divisi           IS 'Daftar divisi pemilik SOP';
COMMENT ON TABLE pengguna         IS 'Akun User, Admin Divisi, dan Super Admin';
COMMENT ON TABLE sop              IS 'Data setiap SOP: kode, nama, divisi, deskripsi, tahun terbit, versi, status, lokasi file';
COMMENT ON TABLE log_aktivitas    IS 'Riwayat perubahan oleh admin dan aplikasi klien';
COMMENT ON TABLE aplikasi_klien   IS 'Aplikasi lain yang terdaftar memakai API, beserta izinnya';
COMMENT ON TABLE api_key          IS 'API key (hanya hash) milik aplikasi klien';
COMMENT ON TABLE aplikasi_divisi  IS 'Divisi yang boleh diakses tiap aplikasi klien (junction table)';
COMMENT ON TABLE log_akses_api    IS 'Riwayat setiap permintaan API';
COMMENT ON TABLE sesi             IS 'Sesi login pengguna web';
