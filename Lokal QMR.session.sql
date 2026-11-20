-- ============================================================
-- SQLTools Session: Lokal QMR (Database: qmr_db)
-- Gunakan file ini untuk menjalankan query eksplorasi dan verifikasi data
-- ============================================================

-- 1. Cek semua tabel dan jumlah kolom
SELECT 
    table_name,
    (SELECT count(*) FROM information_schema.columns WHERE table_name = t.table_name AND table_schema = 'public') AS total_kolom
FROM information_schema.tables t 
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- 2. Ringkasan jumlah baris tiap tabel
SELECT 'divisi' AS tabel, count(*) AS total_baris FROM divisi
UNION ALL SELECT 'pengguna', count(*) FROM pengguna
UNION ALL SELECT 'sop', count(*) FROM sop
UNION ALL SELECT 'aplikasi_klien', count(*) FROM aplikasi_klien
UNION ALL SELECT 'aplikasi_divisi', count(*) FROM aplikasi_divisi
UNION ALL SELECT 'api_key', count(*) FROM api_key
UNION ALL SELECT 'log_aktivitas', count(*) FROM log_aktivitas
UNION ALL SELECT 'log_akses_api', count(*) FROM log_akses_api
UNION ALL SELECT 'sesi', count(*) FROM sesi;

-- 3. Daftar Divisi dan Jumlah SOP Aktif
SELECT 
    d.id,
    d.nama_divisi,
    d.keterangan,
    COUNT(s.id) AS jumlah_sop_aktif
FROM divisi d
LEFT JOIN sop s ON d.id = s.id_divisi AND s.status = 'aktif' AND s.dihapus_pada IS NULL
GROUP BY d.id, d.nama_divisi, d.keterangan
ORDER BY d.id;

-- 4. Daftar Pengguna dan Perannya
SELECT 
    p.id,
    p.nama,
    p.username,
    p.peran,
    d.nama_divisi AS divisi_tugas,
    p.status,
    p.wajib_ganti_sandi,
    p.terakhir_login
FROM pengguna p
LEFT JOIN divisi d ON p.id_divisi = d.id
ORDER BY p.id;

-- 5. Daftar SOP Aktif per Divisi
SELECT 
    s.id,
    s.kode_sop,
    s.nama_sop,
    d.nama_divisi,
    s.tahun_terbit,
    s.versi,
    s.status,
    s.versi_data,
    s.penanggung_jawab
FROM sop s
JOIN divisi d ON s.id_divisi = d.id
WHERE s.dihapus_pada IS NULL
ORDER BY d.id, s.kode_sop;

-- 6. Daftar Aplikasi Klien & API Key
SELECT 
    k.id AS app_id,
    k.nama_aplikasi,
    k.kontak_nama,
    k.izin,
    k.semua_divisi,
    ak.prefix AS prefix_key,
    ak.kedaluwarsa_pada,
    ak.dicabut_pada
FROM aplikasi_klien k
LEFT JOIN api_key ak ON k.id = ak.id_aplikasi
ORDER BY k.id;

-- 7. Log Aktivitas Terakhir
SELECT 
    la.id,
    la.waktu,
    COALESCE(p.nama, ak.nama_aplikasi, 'Sistem') AS pelaku,
    la.aksi,
    s.kode_sop,
    la.keterangan
FROM log_aktivitas la
LEFT JOIN pengguna p ON la.id_pengguna = p.id
LEFT JOIN aplikasi_klien ak ON la.id_aplikasi = ak.id
LEFT JOIN sop s ON la.id_sop = s.id
ORDER BY la.waktu DESC;

-- 8. Log Akses API Terakhir
SELECT 
    laa.id,
    laa.waktu,
    ak.nama_aplikasi,
    laa.metode,
    laa.endpoint,
    laa.kode_status,
    laa.ip
FROM log_akses_api laa
LEFT JOIN aplikasi_klien ak ON laa.id_aplikasi = ak.id
ORDER BY laa.waktu DESC;

