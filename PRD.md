# PRD: Website QMR untuk Pengelolaan Dokumen SOP

| | |
|---|---|
| **Produk** | QMR, website pengelolaan dokumen SOP (Standard Operating Procedure) |
| **Versi PRD** | 1.2 (draft) |
| **Tanggal** | 26 Oktober 2026 |
| **Konteks** | Dipakai nyata oleh satu organisasi. Aplikasi klien pertama yang memakai API diperkirakan dibutuhkan sekitar 6 bulan lagi (kira-kira April 2027) |
| **Dokumen terkait** | Dokumen Proses Bisnis QMR v1.2, Rancangan Basis Data dan Antarmuka QMR v1.2, Spesifikasi API QMR v1.2 |

---

## Cara Membaca Dokumen Ini

PRD (Product Requirements Document) menjelaskan **apa** yang akan dibangun dan **mengapa**, bukan **bagaimana** kodenya ditulis. Dokumen ini dipakai sebagai pegangan sebelum mulai membuat desain dan kode, supaya tidak ada yang lupa dan tidak ada fitur yang dibuat sia-sia.

Tujuh bagian utama (1 sampai 7) mengikuti susunan yang Anda minta. Bagian 8 sampai 14 saya tambahkan karena membantu saat pengerjaan: data utama, saran teknologi, tahapan kerja, risiko, daftar pertanyaan, dokumen terkait, dan riwayat perubahan.

Beberapa istilah yang akan sering muncul:

| Istilah | Artinya |
|---|---|
| **MVP** | Versi pertama yang sudah bisa dipakai, berisi fitur paling penting saja. Fitur lain menyusul. |
| **Role (peran)** | Jenis akun yang menentukan apa yang boleh dilakukan: User, Admin Divisi, Super Admin. |
| **CRUD** | Create, Read, Update, Delete: menambah, melihat, mengubah, menghapus data. |
| **API** | "Pintu" yang membuat aplikasi lain bisa mengambil atau mengubah data QMR lewat internet, tanpa membuka halaman webnya. |
| **API key** | Kode rahasia yang menandakan aplikasi mana yang sedang memanggil API. Seperti kunci, bukan kata sandi pengguna. |
| **Aplikasi klien** | Aplikasi lain (yang nanti dibuat) yang memakai API QMR untuk mengambil SOP. |
| **Preview** | Menampilkan isi dokumen langsung di halaman web, tanpa harus mengunduh. |
| **Soft delete** | Menghapus dengan cara menandai data sebagai terhapus, bukan benar-benar dibuang, sehingga bisa dipulihkan. |

Catatan tentang bahan yang Anda berikan: contoh isi pada tujuh bagian tersebut berasal dari website portofolio pribadi (hero section, katalog proyek, perekrut, klien). QMR adalah website SOP perusahaan yang memakai login, peran admin, dan API, jadi isinya saya sesuaikan. Bagian penting yang berubah ada di Target Users (bagian 3), Functional Requirements (bagian 5), SEO pada bagian 6, dan Scope (bagian 7). Misalnya, "sistem login" dan "dasbor admin" yang di template berada di luar cakupan, di QMR justru menjadi inti produk.

---

## 1. Problem Statement

Di banyak organisasi, dokumen SOP tersimpan terpisah-pisah: di folder bersama, di surel, di grup percakapan, atau di lemari arsip tiap divisi. Pegawai sulit menemukan SOP yang dibutuhkan, tidak yakin file yang dipegang masih versi terbaru, dan sering harus bertanya ke rekan atau atasan hanya untuk mendapatkan satu dokumen. Admin yang memperbarui SOP juga tidak punya cara mudah untuk memastikan semua orang beralih ke versi baru.

Selain itu, SOP termasuk data penting. Bila disimpan di folder bersama tanpa pengaturan akses yang jelas, siapa pun yang punya tautan bisa membukanya, dan tidak ada catatan siapa mengubah apa. Terakhir, aplikasi lain yang nanti dibuat dan membutuhkan SOP tidak punya jalur resmi untuk mengambilnya, sehingga file harus disalin manual dan cepat usang.

**Ringkasnya:** organisasi butuh satu tempat resmi untuk dokumen SOP yang terkelompok per divisi, hanya bisa dibuka oleh akun terdaftar, perubahannya terkontrol dan tercatat, dan bisa diambil oleh aplikasi lain secara aman.

---

## 2. Goals

1. **Memusatkan seluruh dokumen SOP** di satu website yang mudah diakses kapan saja, dikelompokkan per divisi.
2. **Membuat SOP mudah dipahami dan ditemukan:** setiap SOP punya deskripsi, tahun terbit, versi, preview, dan tombol unduh, serta bisa dicari dengan kata kunci.
3. **Mengontrol akses:** hanya akun terdaftar yang bisa membuka SOP, dan setiap peran hanya bisa melakukan hal yang menjadi wewenangnya (User hanya melihat dan mengunduh; Admin Divisi mengelola divisinya; Super Admin mengelola semuanya).
4. **Mempersingkat jalur mendapatkan dokumen:** pegawai tidak perlu lagi bertanya ke orang lain untuk mendapatkan SOP terbaru.
5. **Menyediakan API yang aman** agar aplikasi lain yang akan dibuat dapat mengambil data dan file SOP langsung dari QMR, dengan izin yang diatur per aplikasi.
6. **Menjaga keterlacakan:** setiap perubahan data dan setiap permintaan API tercatat, sehingga bisa diperiksa bila terjadi masalah.

### Ukuran Keberhasilan (usulan)

Angka di bawah adalah usulan awal. Silakan ubah sesuai kondisi organisasi.

| Tujuan | Cara mengukur | Target usulan |
|---|---|---|
| Terpusat | Persentase SOP aktif yang sudah ada di QMR | 100% SOP aktif terunggah sebelum QMR dipakai resmi |
| Mudah ditemukan | Waktu pengguna baru menemukan satu SOP yang ditentukan | Di bawah 1 menit, maksimal 3 kali klik dari beranda |
| Akses terkontrol | Akses ke SOP tanpa login | Nol. Setiap permintaan tanpa login ditolak |
| Terlacak | Perubahan SOP yang tercatat di log | 100% |
| API dipakai | Aplikasi klien yang berhasil mengambil SOP lewat API | Minimal satu aplikasi, sejalan dengan aplikasi klien pertama (perkiraan sekitar 6 bulan lagi) |

---

## 3. Target Users

Template awal menyebut perekrut, hiring manager, dan calon klien. Untuk QMR, pengguna yang relevan adalah empat kelompok berikut.

| Pengguna | Siapa | Yang dibutuhkan | Yang tidak boleh dilakukan |
|---|---|---|---|
| **User** | Pegawai atau anggota divisi yang membaca SOP | Menemukan SOP dengan cepat, membaca deskripsi dan preview, mengunduh file | Menambah, mengubah, atau menghapus SOP. Membuat akun |
| **Admin Divisi** | Penanggung jawab SOP di satu divisi | Mengelola SOP divisinya (tambah, ubah, hapus), membuat dan mengelola akun User divisinya, melihat log divisinya | Mengakses pengelolaan SOP divisi lain, mengelola divisi, membuat akun admin, mengelola API |
| **Super Admin** | Pengelola utama QMR | Mengelola semua SOP, divisi, dan akun, mendaftarkan aplikasi klien dan menerbitkan API key, melihat semua log | Tidak ada pembatasan fungsi. Tindakannya tetap tercatat di log |
| **Admin/pengembang aplikasi klien** | Orang yang membangun atau mengurus aplikasi lain yang butuh SOP | Mengambil data dan file SOP lewat API dengan API key, dokumentasi API yang jelas, pesan kesalahan yang mudah dipahami | Mengakses data di luar divisi dan izin yang diberikan. Mengelola akun admin atau API key |

Semua pengguna web (tiga peran pertama) **wajib login**. Tidak ada pendaftaran mandiri: akun User dibuat oleh Admin Divisi atau Super Admin, sedangkan akun Admin Divisi dan Super Admin hanya dibuat oleh Super Admin.

User dapat melihat dan mengunduh SOP dari **semua divisi**. Pembatasan per divisi hanya berlaku bagi Admin Divisi (saat mengelola SOP dan akun) dan bagi aplikasi klien (sesuai izin yang diberikan).

---
## 4. User Stories

Format: *Sebagai [peran], saya ingin [tujuan], agar [manfaat].* Kolom kriteria penerimaan menjelaskan kapan cerita dianggap selesai dan bisa diuji.

### 4.1 User (pegawai)

| ID | Cerita | Kriteria penerimaan |
|---|---|---|
| US-01 | Sebagai user, saya ingin login dengan akun yang diberikan admin, agar hanya orang berwenang yang dapat membuka SOP. | Membuka alamat QMR tanpa login selalu diarahkan ke halaman login. Username atau kata sandi salah menampilkan pesan umum, tanpa menyebut mana yang salah. |
| US-02 | Sebagai user, saya ingin memilih divisi dan langsung melihat daftar SOP-nya, agar cepat menemukan SOP yang relevan. | Beranda menampilkan kartu divisi beserta jumlah SOP. Klik kartu membuka daftar SOP divisi itu dengan nama, tahun terbit, dan versi. |
| US-03 | Sebagai user, saya ingin mencari SOP dengan kata kunci (misalnya "pengembalian dana"), agar tidak perlu membuka dokumen satu per satu. | Pencarian berdasarkan nama, kode, dan deskripsi. Hasil tampil dalam 2 detik. Bila tidak ada hasil, tampil pesan yang jelas. |
| US-04 | Sebagai user, saya ingin membaca deskripsi dan melihat preview SOP, agar tahu isinya sebelum mengunduh. | Halaman detail memuat kode, deskripsi, tahun terbit, versi, penanggung jawab, dan preview PDF yang bisa digulir. |
| US-05 | Sebagai user, saya ingin mengunduh SOP, agar bisa menyimpan atau mencetaknya. | Tombol Unduh terlihat jelas di halaman detail. File yang terunduh utuh dan bisa dibuka. |
| US-06 | Sebagai user, saya ingin memakai QMR dengan nyaman di ponsel, agar bisa membaca SOP saat tidak di depan komputer. | Semua halaman user terbaca dan bisa dipakai pada layar selebar 360 piksel tanpa menggulir ke samping. |
| US-07 | Sebagai user baru, saya ingin mengganti kata sandi sementara saat pertama login, agar akun saya tidak dipakai orang lain. | Setelah login pertama atau setelah reset, pengguna diarahkan membuat kata sandi baru sebelum bisa masuk ke beranda. |

### 4.2 Admin Divisi

| ID | Cerita | Kriteria penerimaan |
|---|---|---|
| US-08 | Sebagai admin divisi, saya ingin membuat akun User untuk anggota divisi saya, agar mereka bisa mengakses tanpa menunggu Super Admin. | Admin mengisi nama, username, dan kata sandi sementara. Akun otomatis terkait ke divisi admin tersebut. |
| US-09 | Sebagai admin divisi, saya ingin menambah SOP baru ke divisi saya, agar SOP terbaru langsung tersedia. | Formulir memuat kode, nama, deskripsi, tahun terbit, versi, status, dan unggah PDF. Kode yang sudah ada ditolak. Kolom divisi terkunci pada divisi admin. |
| US-10 | Sebagai admin divisi, saya ingin memperbarui data atau file SOP saat ada revisi, agar user selalu melihat versi terbaru. | Data dan file bisa diganti. Waktu "diperbarui pada" berubah otomatis. Perubahan masuk log. |
| US-11 | Sebagai admin divisi, saya ingin menghapus SOP yang sudah tidak berlaku, agar daftar tetap rapi. | Ada kotak konfirmasi sebelum menghapus. SOP yang dihapus hilang dari daftar user, tetapi masih dapat dipulihkan Super Admin. |
| US-12 | Sebagai admin divisi, saya ingin mereset kata sandi user di divisi saya, agar mereka bisa masuk kembali bila lupa. | Reset membuat kata sandi sementara dan mewajibkan penggantian saat login berikutnya. |
| US-13 | Sebagai admin divisi, saya hanya dapat melihat dan mengelola SOP serta akun milik divisi saya. | Mengubah SOP atau akun divisi lain, termasuk lewat manipulasi alamat, ditolak oleh sistem. |

### 4.3 Super Admin

| ID | Cerita | Kriteria penerimaan |
|---|---|---|
| US-14 | Sebagai super admin, saya ingin menambah, mengubah, dan menghapus divisi, agar struktur QMR sesuai organisasi. | Divisi yang masih memiliki SOP tidak bisa dihapus, dan sistem menjelaskan alasannya. |
| US-15 | Sebagai super admin, saya ingin membuat akun Admin Divisi dan menentukan divisinya, agar pengelolaan SOP terbagi ke penanggung jawab tiap divisi. | Akun Admin Divisi wajib memiliki satu divisi. Akun tanpa divisi tidak dapat mengelola SOP. |
| US-16 | Sebagai super admin, saya ingin mendaftarkan aplikasi klien dan menerbitkan API key dengan izin dan divisi tertentu, agar aplikasi lain dapat mengambil SOP secara terkontrol. | Key utuh tampil satu kali setelah dibuat. Sistem hanya menyimpan hash-nya. Izin tulis dan hapus tidak aktif secara bawaan. |
| US-17 | Sebagai super admin, saya ingin mencabut API key yang bocor, agar penyalahgunaan segera berhenti. | Key yang dicabut langsung ditolak pada permintaan berikutnya. |
| US-18 | Sebagai super admin, saya ingin melihat log aktivitas dan log akses API, agar bisa menelusuri siapa melakukan apa. | Log memuat pelaku (admin atau aplikasi), tindakan, waktu, dan hasilnya. |

### 4.4 Admin/pengembang aplikasi klien

| ID | Cerita | Kriteria penerimaan |
|---|---|---|
| US-19 | Sebagai pengembang aplikasi klien, saya ingin mengambil daftar dan detail SOP lewat API dengan API key, agar aplikasi saya menampilkan SOP tanpa menyalin file manual. | Permintaan dengan key valid mengembalikan data JSON. Tanpa key atau dengan key salah dijawab 401. |
| US-20 | Sebagai pengembang aplikasi klien, saya ingin mengunduh file SOP lewat API dan memeriksa checksum-nya, agar yakin file yang saya terima utuh. | Detail SOP memuat checksum. Endpoint unduh mengirim file PDF yang sama. |
| US-21 | Sebagai pengembang aplikasi klien, saya ingin mengambil hanya SOP yang berubah sejak waktu tertentu, agar sinkronisasi hemat dan cepat. | Parameter `diperbarui_sejak` hanya mengembalikan SOP yang berubah setelah waktu tersebut. |
| US-22 | Sebagai pengembang aplikasi klien yang diberi izin tulis, saya ingin menambah, mengubah, dan menghapus SOP lewat API, agar SOP di QMR terjaga sinkron dengan sistem saya. | POST, PUT, PATCH, dan DELETE hanya berhasil bila izin diberikan dan divisinya sesuai. PUT, PATCH, dan DELETE wajib membawa `If-Match` sehingga tidak menimpa perubahan orang lain. |
| US-23 | Sebagai pengembang aplikasi klien, saya ingin pesan kesalahan yang jelas dan dokumentasi yang lengkap, agar mudah memperbaiki permintaan saya. | Setiap kesalahan memakai kode status standar dan isi JSON berisi kode dan pesan. Dokumentasi API memuat contoh untuk semua endpoint. |

---

## 5. Functional Requirements

Kolom **Prioritas**: **M** (Must, wajib ada), **S** (Should, sebaiknya ada), **C** (Could, tambahan bila waktu cukup). Kolom **Fase** mengacu pada tahapan kerja di bagian 10. Pembagian fase penting karena fitur QMR cukup banyak; versi pertama sebaiknya hanya memuat fase 1.

### 5.1 Akses dan Akun

| ID | Kebutuhan | Prioritas | Fase |
|---|---|---|---|
| FR-01 | Halaman login dengan username dan kata sandi. Semua halaman lain hanya bisa dibuka setelah login. | M | 1 |
| FR-02 | Tidak ada pendaftaran mandiri. Halaman login hanya menampilkan petunjuk untuk menghubungi admin bila belum punya akun. | M | 1 |
| FR-03 | Sesi login berakhir otomatis bila lama tidak aktif. Tombol Keluar tersedia di semua halaman. | M | 1 |
| FR-04 | Akun dikunci sementara setelah beberapa kali gagal login. Pesan kegagalan bersifat umum. | M | 2 |
| FR-05 | Kata sandi sementara wajib diganti pada login pertama dan setelah reset. | M | 2 |

### 5.2 Beranda dan Katalog SOP (pengganti Hero Section dan Katalog Proyek)

| ID | Kebutuhan | Prioritas | Fase |
|---|---|---|---|
| FR-06 | Beranda menampilkan sapaan dengan nama pengguna, kolom pencarian, dan kartu divisi beserta jumlah SOP aktifnya. Aksi utama: memilih divisi atau mencari SOP. | M | 1 |
| FR-07 | Klik kartu divisi membuka daftar SOP divisi tersebut, berisi nama, tahun terbit, versi, ringkasan, dan tombol Lihat. | M | 1 |
| FR-08 | Pencarian SOP berdasarkan nama, kode, atau kata kunci, baik di dalam satu divisi maupun di semua divisi. | S | 1 |
| FR-09 | User hanya melihat SOP berstatus aktif dan belum dihapus. | M | 1 |
| FR-10 | Daftar SOP dapat diurutkan (terbaru, nama) dan disaring menurut tahun terbit. | C | 2 |

### 5.3 Detail SOP (pengganti Detail Proyek)

| ID | Kebutuhan | Prioritas | Fase |
|---|---|---|---|
| FR-11 | Halaman detail menampilkan kode, nama, divisi, deskripsi, tahun terbit, versi, tanggal berlaku, dan penanggung jawab. | M | 1 |
| FR-12 | Preview PDF ditampilkan langsung di halaman detail. | M | 1 |
| FR-13 | Tombol Unduh mengirim file asli. Nama file mengikuti kode dan nama SOP. | M | 1 |
| FR-14 | Jejak halaman (breadcrumb) menunjukkan posisi pengguna: Beranda, divisi, SOP. | S | 1 |

### 5.4 Kelola SOP (Admin Divisi dan Super Admin)

| ID | Kebutuhan | Prioritas | Fase |
|---|---|---|---|
| FR-15 | Tabel SOP dengan pencarian, filter, dan penomoran halaman. Menampilkan SOP aktif maupun nonaktif. | M | 1 |
| FR-16 | Tambah SOP lewat formulir dan unggah PDF. Validasi: kolom wajib terisi, kode SOP unik, hanya PDF, ukuran tidak melebihi batas. | M | 1 |
| FR-17 | Ubah data SOP dan ganti file. Revisi dokumen menaikkan nomor versi. | M | 1 |
| FR-18 | Hapus SOP dengan konfirmasi. Penghapusan berupa soft delete. | M | 1 |
| FR-19 | Admin Divisi hanya dapat mengelola SOP divisinya. Hanya Super Admin yang dapat memindahkan SOP ke divisi lain. Pembatasan ini diperiksa di server. | M | 2 |
| FR-20 | Super Admin dapat memulihkan SOP yang terhapus. | S | 2 |

### 5.5 Kelola Divisi (Super Admin)

| ID | Kebutuhan | Prioritas | Fase |
|---|---|---|---|
| FR-21 | Tambah, ubah, dan hapus divisi. Divisi yang masih memiliki SOP tidak dapat dihapus. | M | 1 |

### 5.6 Kelola Akun

| ID | Kebutuhan | Prioritas | Fase |
|---|---|---|---|
| FR-22 | Super Admin membuat akun User, Admin Divisi, dan Super Admin, termasuk menentukan divisi tugas Admin Divisi. | M | 1 |
| FR-23 | Admin Divisi membuat akun User untuk divisinya. | M | 2 |
| FR-24 | Admin dapat mengubah data akun, mereset kata sandi, dan menonaktifkan akun dalam wewenangnya. Akun nonaktif tidak bisa login. | M | 2 |

### 5.7 Integrasi API untuk Aplikasi Lain

Rincian teknis ada di dokumen Spesifikasi API QMR.

| ID | Kebutuhan | Prioritas | Fase |
|---|---|---|---|
| FR-25 | Super Admin mendaftarkan aplikasi klien: nama, kontak, divisi yang diizinkan, izin, batas permintaan, masa berlaku, dan alamat IP (opsional). | M | 3 |
| FR-26 | Sistem menerbitkan API key. Key utuh tampil satu kali dan hanya hash-nya yang disimpan. | M | 3 |
| FR-27 | API baca: GET daftar dan detail divisi serta SOP, unduh file SOP, dengan filter, penomoran halaman, dan parameter `diperbarui_sejak`. Format JSON. | M | 3 |
| FR-28 | Setiap permintaan API diperiksa: API key, izin, divisi, dan batas permintaan. Kegagalan dijawab dengan kode status standar (401, 403, 404, 429, dan seterusnya). | M | 3 |
| FR-29 | Super Admin dapat mencabut dan mengganti (rotasi) API key, serta menonaktifkan aplikasi klien. | M | 3 |
| FR-30 | API mendukung method HEAD dan OPTIONS. | S | 3 |
| FR-31 | Dokumentasi API untuk pengembang aplikasi klien, lengkap dengan contoh permintaan. | S | 3 |
| FR-32 | API tulis: POST, PUT, PATCH, dan DELETE untuk SOP dan divisi (akun User bersifat opsional), hanya bila izin diberikan. PUT, PATCH, dan DELETE wajib memakai `If-Match`. POST mendukung `Idempotency-Key`. Penghapusan berupa soft delete. | M | 4 |

Hal yang **tidak** dapat dilakukan lewat API, apa pun izinnya: mengelola akun admin, mengelola API key dan aplikasi klien, memulihkan SOP terhapus, dan menghapus data secara permanen.

### 5.8 Log dan Audit

| ID | Kebutuhan | Prioritas | Fase |
|---|---|---|---|
| FR-33 | Log aktivitas: tindakan tambah, ubah, hapus, dan pengelolaan akun, lengkap dengan pelaku dan waktu. Admin Divisi hanya melihat log divisinya. | M | 2 |
| FR-34 | Log akses API: setiap permintaan (aplikasi, method, alamat, kode status, IP, waktu). Hanya Super Admin yang dapat melihat. | M | 3 |

### 5.9 Bantuan dan Kontak (pengganti Integrasi Kontak dan Sosial)

| ID | Kebutuhan | Prioritas | Fase |
|---|---|---|---|
| FR-35 | Halaman login dan footer menampilkan kontak bantuan (surel atau nomor admin) untuk pengguna yang belum punya akun atau lupa kata sandi. Tidak memerlukan formulir kontak. | S | 1 |

### 5.10 Ringkasan Hak Akses

| Fungsi | User | Admin Divisi | Super Admin | Aplikasi klien (API) |
|---|---|---|---|---|
| Melihat divisi dan SOP | Ya (semua divisi) | Ya (semua divisi) | Ya | Sesuai izin |
| Preview SOP | Ya | Ya | Ya | Tidak |
| Mengunduh SOP | Ya | Ya | Ya | Sesuai izin |
| Menambah, mengubah, menghapus SOP | Tidak | Divisi sendiri | Semua | Sesuai izin (fase 4) |
| Mengelola divisi | Tidak | Tidak | Ya | Sesuai izin (fase 4) |
| Mengelola akun User | Tidak | Divisi sendiri | Semua | Opsional |
| Mengelola akun Admin Divisi dan Super Admin | Tidak | Tidak | Ya | Tidak |
| Mengelola aplikasi klien dan API key | Tidak | Tidak | Ya | Tidak |
| Melihat log | Tidak | Divisi sendiri | Semua | Tidak |

---
## 6. Non-Functional Requirements

Bagian ini menjelaskan **seberapa baik** sistem harus bekerja. Angka bersifat target awal dan bisa disesuaikan.

| Aspek | Target | Catatan |
|---|---|---|
| **Performa** | Halaman beranda dan daftar SOP dimuat dalam waktu kurang dari 3 detik pada koneksi seluler biasa. Pencarian menampilkan hasil dalam 2 detik. Preview mulai tampil dalam 3 detik. Permintaan API non-file dijawab dalam 1 detik pada kondisi normal. | Dokumen PDF yang sangat besar boleh lebih lama, tetapi halaman tetap harus terbuka lebih dulu. |
| **Responsif (mobile-first)** | Tampilan dirancang dari layar ponsel (mulai 360 piksel), lalu diperluas ke tablet dan desktop. Tabel admin boleh digulir ke samping di layar kecil. | Tombol dan tautan cukup besar untuk disentuh. |
| **Keamanan** | HTTPS di semua halaman dan API. Kata sandi disimpan sebagai hash (misalnya bcrypt atau argon2). Cookie sesi aman. Akun terkunci sementara setelah beberapa kali gagal login. Wewenang peran dan divisi diperiksa di server, bukan hanya disembunyikan di tampilan. File SOP tidak punya alamat publik: setiap unduhan dan preview melewati pemeriksaan login atau API key. API key hanya disimpan sebagai hash, memiliki masa berlaku, batas permintaan, dan dapat dibatasi per alamat IP. Unggahan diperiksa jenis dan ukurannya di server. | Ini aspek paling penting, karena SOP adalah data penting. |
| **Privasi dan mesin pencari (pengganti SEO)** | Seluruh halaman diberi tanda *noindex* agar tidak muncul di Google. Isi SOP tidak boleh terlihat sebelum login. Halaman login tetap memiliki judul dan deskripsi yang jelas, misalnya "QMR - Dokumen SOP". | Berbeda dengan website portofolio, QMR justru tidak ingin ditemukan publik. |
| **Aksesibilitas** | Kontras teks terhadap latar minimal 4,5 : 1. Ukuran teks isi minimal 16 piksel. Semua gambar dan ikon bermakna memiliki teks alternatif (atribut `alt`). Semua kolom formulir memiliki label. Seluruh fitur dapat dipakai dengan keyboard. | |
| **Kompatibilitas** | Dua versi terakhir Chrome, Edge, Firefox, dan Safari, di komputer dan ponsel. | |
| **Ketersediaan dan cadangan** | Basis data dan file SOP dicadangkan berkala (usulan: harian). Pemulihan dari cadangan pernah diuji. | Target ketersediaan ketat tidak diperlukan pada versi awal. |
| **Ketelusuran** | Semua perubahan data dan semua permintaan API tercatat. Lama penyimpanan log ditetapkan pengelola. | Lihat FR-33 dan FR-34. |
| **Kapasitas awal (asumsi)** | Sekitar 20 divisi, 500 SOP, 200 pengguna, ukuran file maksimal 20 MB. | Perlu dikonfirmasi pada pertanyaan terbuka nomor 1 (bagian 12.2). |
| **Pemeliharaan** | Kode disimpan di Git. Konfigurasi rahasia (kunci basis data, dan sebagainya) berada di variabel lingkungan, bukan di dalam kode. Ada README cara menjalankan dan men-deploy. | Penting terutama bila nanti dikerjakan ulang oleh orang lain. |
| **Bahasa** | Antarmuka berbahasa Indonesia. | |

---

## 7. Scope

### 7.1 In-Scope

- Desain UI/UX untuk halaman: login, ganti kata sandi, beranda (divisi), daftar SOP per divisi, detail SOP (preview dan unduh), kelola SOP, kelola divisi, kelola akun, kelola integrasi API, log aktivitas, dan log akses API.
- Tiga peran web: User, Admin Divisi, Super Admin, dengan login wajib dan akun yang dibuat admin.
- Pengelolaan SOP (tambah, ubah, hapus dengan soft delete), unggah dan unduh PDF, preview PDF, dan pencarian.
- Pengelolaan divisi dan akun.
- Log aktivitas dan log akses API.
- API untuk aplikasi klien: API key, izin per aplikasi, batas permintaan, baca data dan file (fase 3), serta method tulis dan hapus bila diizinkan (fase 4), beserta dokumentasinya.
- Tampilan responsif untuk ponsel, tablet, dan desktop.
- Hosting dan penyimpanan file, dengan pilihan di bagian 9.

### 7.2 Out-of-Scope (untuk versi ini)

| Tidak dikerjakan | Alasan atau catatan |
|---|---|
| Pendaftaran akun mandiri | Akun hanya dibuat admin, demi keamanan. |
| Login lewat akun Google atau single sign-on | Bisa ditambahkan nanti bila organisasi membutuhkan. |
| Alur persetujuan SOP (draf, review, approval) | SOP yang diunggah admin langsung berstatus sesuai pilihan admin. Alur persetujuan dapat menjadi fase lanjutan. |
| Riwayat versi lengkap (menyimpan semua versi lama untuk dibuka kembali) | Hanya versi terkini yang ditampilkan. |
| Mengedit isi dokumen di dalam QMR | Dokumen diedit di luar, lalu diunggah ulang. |
| Pencarian di dalam isi dokumen PDF | Pencarian hanya pada nama, kode, dan deskripsi. |
| Notifikasi otomatis (surel atau webhook) saat SOP berubah | Aplikasi klien menarik data sendiri secara berkala. |
| Verifikasi dua langkah | Dipertimbangkan setelah fase utama (fase 5). |
| Aplikasi mobile native | Cukup website responsif. |
| Toko online, payment gateway, kolom komentar | Tidak relevan dengan tujuan produk. |
| Mengelola akun admin dan API key lewat API | Sengaja dibatasi demi keamanan, hanya lewat web oleh Super Admin. |

Catatan terhadap template awal: "sistem login pengguna" dan "dasbor admin" ada di daftar out-of-scope template portofolio. Di QMR keduanya masuk cakupan, tetapi dasbor admin dibuat sederhana (tabel dan formulir), bukan CMS yang kompleks.

---

## 8. Data Utama

Rincian kolom dan diagram relasi ada di dokumen Rancangan Basis Data dan Antarmuka QMR. Ringkasannya:

| Tabel | Isi |
|---|---|
| `divisi` | Daftar divisi pemilik SOP |
| `sop` | Data setiap SOP: kode, nama, divisi, deskripsi, tahun terbit, versi, status, lokasi file, ukuran dan checksum file |
| `pengguna` | Akun User, Admin Divisi, dan Super Admin, termasuk divisi tugas dan status akun |
| `log_aktivitas` | Riwayat perubahan oleh admin dan aplikasi klien |
| `aplikasi_klien` | Aplikasi lain yang terdaftar memakai API, beserta izinnya |
| `api_key` | API key (hanya hash) milik aplikasi klien |
| `aplikasi_divisi` | Divisi yang boleh diakses tiap aplikasi klien |
| `log_akses_api` | Riwayat setiap permintaan API |

---

## 9. Saran Teknologi dan Hosting

Anda menyebut sudah memakai Python, JavaScript, PHP, React, dan Next.js, sehingga ada tiga jalur yang masuk akal. Pilihan akhir tetap di tangan Anda; tabel ini hanya membandingkan.

| | Opsi A: Next.js + Supabase | Opsi B: Laravel + MySQL | Opsi C: Django + PostgreSQL |
|---|---|---|---|
| **Isi** | Aplikasi web Next.js (React) yang dijalankan di Vercel. Supabase menyediakan login, basis data PostgreSQL, dan penyimpanan file. | Aplikasi Laravel (PHP) dengan basis data MySQL. Perlu hosting PHP atau server sendiri. | Aplikasi Django (Python) dengan PostgreSQL, dan Django REST Framework untuk API. Perlu hosting yang menjalankan Python. |
| **Cocok bila** | Anda ingin satu bahasa (JavaScript atau TypeScript) untuk tampilan dan sisi server, dan sudah mengenal React dan Next.js. | Anda paling nyaman dengan PHP. Laravel sudah menyediakan perangkat untuk login, otorisasi, dan API. | Anda paling nyaman dengan Python. Django sudah memiliki sistem login dan panel admin bawaan. |
| **Perlu diperhatikan** | Peran, pembatasan divisi, dan API key tetap perlu dibuat sendiri. Paket gratis ada batasnya. Data dan file berada di layanan pihak ketiga. | Perlu mengurus hosting atau server dan pengaturan keamanannya. | Tampilan bawaan Django sederhana, jadi perlu dibuat ulang bila ingin tampilan modern. Perlu mengurus hosting atau server. |

**Usulan: Opsi A.** Alasannya, Anda sudah mengenal React dan Next.js, satu bahasa dipakai untuk semuanya, dan Vercel serta Supabase dapat dipakai tanpa mengurus server sendiri. Fitur login dan penyimpanan file Supabase menghemat banyak pekerjaan, dan fitur Row Level Security di basis datanya dapat membantu membatasi akses per divisi. Untuk satu organisasi dengan skala kecil sampai menengah, ini cukup. Opsi B atau C lebih masuk akal bila organisasi sudah punya server atau hosting sendiri dan ada orang IT yang mau mengurusnya.

Hal yang sebaiknya Anda ketahui sebelum memilih:

- **GitHub Pages tidak cocok untuk QMR.** GitHub Pages hanya melayani file statis, sedangkan QMR butuh login, basis data, dan penyimpanan file yang tidak bisa dibuka publik.
- Vercel menjalankan bagian web. Basis data dan penyimpanan file memerlukan layanan terpisah, misalnya Supabase.
- Paket gratis biasanya memiliki batas penyimpanan dan penggunaan, dan fitur cadangannya terbatas. Cocok untuk uji coba. Untuk pemakaian nyata oleh organisasi, pertimbangkan paket berbayar dan periksa batasnya terhadap jumlah SOP Anda.
- Persetujuan tim IT untuk penyimpanan dokumen tidak diperlukan. Tetap baik mengetahui di mana lokasi server layanan yang dipilih, dan memastikan pemilik SOP atau pimpinan mengetahui bahwa dokumen disimpan di layanan cloud, karena QMR menyimpan dokumen penting.

---

## 10. Tahapan Pengerjaan

Cakupan QMR cukup luas. Agar tidak kewalahan, kerjakan bertahap dan pastikan setiap fase berfungsi sebelum lanjut. Usulan waktu mengikuti kabar bahwa aplikasi klien pertama baru dibutuhkan sekitar 6 bulan lagi (kira-kira April 2027). Angka waktu hanya usulan kasar; sesuaikan dengan waktu luang dan kecepatan Anda.

| Fase | Isi | Selesai bila | Usaha | Usulan waktu |
|---|---|---|---|---|
| **0. Persiapan** | Jawab pertanyaan terbuka (bagian 12.2), pilih teknologi dan tentukan anggaran hosting, buat desain halaman dasar, siapkan repositori Git. | PRD disepakati, teknologi dan hosting dipilih, desain halaman utama ada. | Ringan | Bulan 1 (November 2026), 1 sampai 2 minggu pertama |
| **1. MVP** | Login, beranda per divisi, daftar SOP, detail dengan preview dan unduh, kelola SOP dan divisi oleh Super Admin, pembuatan akun oleh Super Admin. | Satu Super Admin dapat mengunggah SOP, dan user dapat login, mencari, melihat, dan mengunduhnya. | Sedang | Bulan 1 sampai 2 (November sampai Desember 2026) |
| **2. Peran lengkap** | Admin Divisi dengan pembatasan divisi, pembuatan akun User oleh Admin Divisi, ganti kata sandi, reset, penonaktifan akun, kunci akun, log aktivitas. | Admin Divisi hanya dapat mengelola divisinya, dan semua perubahan tercatat. | Sedang | Bulan 3 (Januari 2027) |
| **3. API baca** | Pendaftaran aplikasi klien, API key, izin baca dan unduh, batas permintaan, log akses API, dokumentasi API. | Satu aplikasi uji berhasil mengambil daftar dan file SOP dengan API key. | Berat | Bulan 4 sampai 5 (Februari sampai Maret 2027), selesai sebelum aplikasi klien mulai dibangun |
| **4. API tulis** | POST, PUT, PATCH, DELETE dengan izin, `If-Match`, `Idempotency-Key`, dan soft delete. | Aplikasi uji dapat menambah dan mengubah SOP, dan permintaan tanpa izin ditolak. | Berat | Menunggu kebutuhan nyata aplikasi klien, perkiraan bulan 6 atau sesudahnya |
| **5. Tambahan (opsional)** | Verifikasi dua langkah, webhook, pencarian isi dokumen, riwayat versi, alur persetujuan. | Sesuai kebutuhan yang diputuskan nanti. | Bervariasi | Setelah fase utama |

Saran pengerjaan:

- Fase 1 dan 2 sudah membuat QMR berguna sepenuhnya sebagai tempat SOP, jadi organisasi dapat mulai memakainya sebelum API selesai.
- Kerjakan API baca (fase 3) lebih dulu dan selesaikan beberapa minggu sebelum aplikasi klien dibangun, supaya pengembang aplikasi itu dapat mencobanya.
- Tunda API tulis (fase 4) sampai ada aplikasi klien yang benar-benar membutuhkannya. API tetap dirancang mendukung semua method HTTP (lihat FR-32 dan Spesifikasi API), tetapi izin tulis tidak dibuka untuk aplikasi mana pun sebelum kebutuhannya jelas. Cara ini mengurangi risiko dan pekerjaan.

---

## 11. Risiko dan Mitigasi

| Risiko | Dampak | Penanganan |
|---|---|---|
| Cakupan terlalu besar untuk dikerjakan sendiri | Proyek tidak selesai | Kerjakan per fase. Rilis fase 1 lebih dulu. |
| API key bocor | Dokumen diakses atau diubah pihak yang tidak berhak | Key hanya di server, bisa dicabut seketika, izin tulis nonaktif secara bawaan, batas IP, masa berlaku, dan log akses. |
| Dokumen SOP bocor lewat alamat file yang bisa ditebak | Kebocoran data penting | File tidak punya alamat publik. Semua akses lewat pemeriksaan login atau API key. |
| Admin salah menghapus SOP | SOP hilang | Soft delete, konfirmasi sebelum hapus, dan pemulihan oleh Super Admin. |
| Pengguna lupa kata sandi | Pengguna terkunci | Reset oleh admin, dengan kata sandi sementara yang wajib diganti. |
| Aplikasi klien menimpa perubahan orang lain | Data SOP rusak | `If-Match` wajib pada PUT, PATCH, dan DELETE. |
| Batas layanan hosting gratis terlampaui | Layanan berhenti atau lambat | Periksa batas sejak awal, pantau penggunaan, siapkan rencana pindah ke paket berbayar. |
| Aplikasi klien pertama belum jelas | API dirancang berlebihan atau tidak sesuai kebutuhan | Kerjakan API baca lebih dulu. Tunda API tulis sampai kebutuhan aplikasi jelas. Spesifikasi API boleh direvisi. |
| Kebutuhan berubah di tengah jalan | Banyak pekerjaan ulang | Putuskan hal-hal pada bagian 12.2 sebelum fase 1 dimulai. |

---

## 12. Pertanyaan Terbuka

### 12.1 Sudah Dijawab

| Pertanyaan | Jawaban | Dampak pada PRD |
|---|---|---|
| QMR dipakai nyata atau untuk proyek belajar? | Untuk satu organisasi. | Keamanan dan cadangan diperlakukan serius. Perlu pihak yang mengelola setelah rilis dan keputusan anggaran hosting (lihat 12.2 nomor 11 dan 12). |
| Aplikasi klien pertama itu apa, dan kapan dibuat? | Belum diketahui. Perkiraan sekitar 6 bulan lagi. | API baca (fase 3) dijadwalkan sebelum aplikasi itu dibangun. API tulis (fase 4) ditunda sampai kebutuhan jelas. |
| Teknologi apa yang sudah dikuasai? | Python, JavaScript, PHP, React, dan Next.js. | Bagian 9 diperbarui dan mengusulkan Opsi A (Next.js + Supabase). Keputusan akhir belum dibuat. |
| Apakah penyimpanan dokumen harus disetujui tim IT? | Tidak harus dari tim IT. | Fase 0 tidak perlu menunggu persetujuan IT. Pilihan hosting dapat ditentukan sendiri. |
| Apakah user boleh melihat SOP semua divisi? | Ya, semua divisi. | Akun User tidak dibatasi per divisi. Divisi pada akun User hanya informasi divisi asal. Pembatasan divisi hanya untuk Admin Divisi dan aplikasi klien. |

### 12.2 Masih Terbuka

Setiap pertanyaan memiliki **asumsi sementara** yang dipakai dalam PRD ini. Mohon dikonfirmasi atau dikoreksi.

| No | Pertanyaan | Asumsi sementara | Mengapa penting |
|---|---|---|---|
| 1 | Perkiraan jumlah divisi, SOP, pengguna, dan ukuran file terbesar? | 20 divisi, 500 SOP, 200 pengguna, file maksimal 20 MB. | Menentukan pilihan hosting dan penyimpanan. |
| 2 | Apakah ada SOP yang lebih rahasia (hanya untuk divisi atau admin tertentu)? | Tidak ada. | Bila ada, perlu tingkat kerahasiaan pada setiap SOP. |
| 3 | Bagaimana pengguna yang lupa kata sandi memulihkan akun? | Direset oleh admin. | Bila lewat surel, perlu layanan pengiriman surel. |
| 4 | Apakah admin perlu verifikasi dua langkah? | Tidak pada versi awal. | Menambah pekerjaan dan perlu keputusan cara verifikasinya. |
| 5 | Apakah satu Admin Divisi boleh memegang lebih dari satu divisi, dan boleh ada lebih dari satu Super Admin? | Satu Admin Divisi untuk satu divisi. Super Admin boleh lebih dari satu. | Mengubah struktur tabel akun. |
| 6 | Perlukah izin tulis dan hapus API diberikan ke semua aplikasi, atau hanya aplikasi tertentu, dan perlu persetujuan lebih dari satu orang? | Hanya aplikasi tertentu, cukup disetujui Super Admin, dan baru dibuka setelah ada aplikasi yang membutuhkannya. | Menentukan seberapa ketat proses pemberian izin. |
| 7 | Apakah file selain PDF perlu didukung (Word, gambar)? | PDF saja. | Preview dan validasi file berbeda untuk tiap format. |
| 8 | Apakah versi lama SOP perlu disimpan sebagai riwayat? | Tidak, hanya versi terkini. | Menambah tabel dan fitur riwayat. |
| 9 | Adakah logo, warna, atau gaya tampilan yang harus dipakai? | Tampilan bersih dengan warna biru, tanpa logo khusus. | Mempengaruhi desain UI. |
| 10 | Siapa yang mengerjakan, dan kapan QMR web (fase 1 dan 2) harus sudah dipakai? | Dikerjakan sendiri. Tanggal pasti belum ada. API baca selesai sebelum aplikasi klien dibangun. | Menentukan seberapa banyak fase yang realistis. |
| 11 | Berapa anggaran hosting, dan siapa yang memutuskan paket (gratis atau berbayar)? | Mulai dari paket gratis untuk uji coba, lalu paket berbayar bila sudah dipakai nyata. | Menentukan batas penyimpanan, cadangan, dan biaya bulanan. |
| 12 | Siapa Super Admin pertama, dan siapa yang mengurus QMR sehari-hari setelah rilis? | Anda sebagai pengembang menjadi Super Admin pertama, lalu diserahkan kepada satu atau dua orang yang ditunjuk organisasi. | Menentukan siapa yang memegang akses penuh dan menjaga cadangan. |

---

## 13. Dokumen Terkait

| Dokumen | Isi |
|---|---|
| Dokumen Proses Bisnis QMR (v1.2) | Peran, alur proses, aturan bisnis, dan kebutuhan fungsional rinci. |
| Rancangan Basis Data dan Antarmuka QMR (v1.2) | Diagram relasi, kamus data, dan wireframe sembilan halaman. |
| Spesifikasi API QMR (v1.2) | Autentikasi, izin, endpoint, contoh permintaan dan respons, kode status. |

---

## 14. Riwayat Perubahan

| Versi | Tanggal | Perubahan |
|---|---|---|
| 1.0 | 25 Oktober 2026 | Draf pertama. |
| 1.1 | 26 Oktober 2026 | Menyesuaikan dengan jawaban: dipakai satu organisasi, aplikasi klien pertama sekitar 6 bulan lagi, dan teknologi yang dikuasai (Python, JavaScript, PHP, React, Next.js). Bagian 9 dan 10 diperbarui, risiko ditambah, dan bagian 12 dipisah menjadi pertanyaan yang sudah dijawab dan yang masih terbuka. |
| 1.2 | 26 Oktober 2026 | Menetapkan dua keputusan: persetujuan tim IT untuk penyimpanan dokumen tidak diperlukan, dan user boleh melihat SOP dari semua divisi. Bagian 3, 5.10, 9, dan fase 0 disesuaikan. Pertanyaan terbuka yang masih terbuka berkurang dari 13 menjadi 12. |
