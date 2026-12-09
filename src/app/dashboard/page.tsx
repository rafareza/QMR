"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import PdfPreview from "@/components/PdfPreview";
import { LogoutButton } from "@/components/LogoutButton";

interface SOP {
  id: number;
  kode: string;
  judul: string;
  divisi: string;
  deskripsi: string | null;
  tahun_terbit: number;
  versi: string;
  status: string;
  ukuran_file: number | null;
  path_file?: string;
}

interface CurrentUser {
  id: number;
  nama: string;
  username: string;
  peran: string;
  nama_divisi?: string | null;
}

type SortOrder = "terbaru" | "nama_az";

export default function DashboardPage() {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [sopList, setSopList] = useState<SOP[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDivisi, setFilterDivisi] = useState("semua");
  const [filterTahun, setFilterTahun] = useState("semua");
  const [sortOrder, setSortOrder] = useState<SortOrder>("terbaru");
  const [isLoading, setIsLoading] = useState(true);
  const [selectedSop, setSelectedSop] = useState<SOP | null>(null);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const [sopRes, userRes] = await Promise.all([
          fetch("/api/sop", { cache: "no-store" }),
          fetch("/api/auth/me"),
        ]);
        const [sopData, userData] = await Promise.all([
          sopRes.json(),
          userRes.json(),
        ]);

        if (cancelled) return;

        if (sopRes.ok && Array.isArray(sopData.sop)) {
          setSopList(sopData.sop);
        }
        if (userRes.ok && userData?.user) {
          setCurrentUser(userData.user);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Gagal memuat data dashboard:", err);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredSops = sopList
    .filter((sop) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        (sop.kode || "").toLowerCase().includes(q) ||
        (sop.judul || "").toLowerCase().includes(q) ||
        (sop.deskripsi || "").toLowerCase().includes(q) ||
        (sop.divisi || "").toLowerCase().includes(q);

      const matchDivisi =
        filterDivisi === "semua" || sop.divisi === filterDivisi;

      const matchTahun =
        filterTahun === "semua" || String(sop.tahun_terbit) === filterTahun;

      return matchSearch && matchDivisi && matchTahun;
    })
    .sort((a, b) => {
      if (sortOrder === "nama_az") {
        return (a.judul || "").localeCompare(b.judul || "", "id", {
          sensitivity: "base",
        });
      }

      // "Terbaru": tahun terbit terbesar lebih dulu, lalu dokumen terbaru.
      if (b.tahun_terbit !== a.tahun_terbit) {
        return b.tahun_terbit - a.tahun_terbit;
      }
      return b.id - a.id;
    });

  const divisiList = Array.from(
    new Set(sopList.map((s) => s.divisi).filter(Boolean))
  );

  const tahunList = Array.from(
    new Set(sopList.map((s) => s.tahun_terbit).filter(Number.isFinite))
  ).sort((a, b) => b - a);

  const formatFileSize = (bytes: number | null | undefined) => {
    if (!bytes || bytes <= 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex h-16 items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="font-extrabold text-xl tracking-tight bg-slate-900 text-white px-2 py-0.5 rounded">
              QMR
            </span>
            <span className="text-sm font-semibold text-slate-700 hidden sm:inline">
              Portal Dokumen SOP
            </span>
          </div>

          <div className="flex items-center space-x-4">
            {currentUser ? (
              <>
                <div className="text-right hidden sm:block">
                  <span className="text-xs font-bold text-slate-900 block">
                    {currentUser.nama}
                  </span>
                  <span className="text-[11px] text-slate-500 capitalize">
                    {currentUser.peran.replace("_", " ")}
                  </span>
                </div>

                {(currentUser.peran === "super_admin" || currentUser.peran === "admin_divisi") && (
                  <Link
                    href="/admin"
                    className="text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-md hover:bg-blue-100 transition-colors"
                  >
                    Portal Admin ↗
                  </Link>
                )}

                <LogoutButton />
              </>
            ) : (
              <Link
                href="/login"
                className="text-xs font-semibold bg-slate-900 text-white px-3.5 py-1.5 rounded-md hover:bg-slate-800 transition-colors"
              >
                Masuk
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <div className="inline-flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-slate-500 bg-slate-100 px-3 py-1 rounded-full mb-2">
            <span>Standar Operasional Terkendali</span>
            <span>•</span>
            <span>{sopList.length} Dokumen Tersedia</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Katalog Dokumen SOP Terpusat
          </h1>
          <p className="mt-2 text-base text-slate-600">
            Akses seluruh Standard Operating Procedure organisasi. Cari, lihat pratinjau, dan unduh dokumen resmi.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="sop-search"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Cari Dokumen
            </label>
            <input
              id="sop-search"
              type="text"
              placeholder="Cari berdasarkan kode dokumen, judul, atau deskripsi SOP..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 bg-white"
            />
          </div>
          <div>
            <label
              htmlFor="filter-divisi"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Divisi
            </label>
            <select
              id="filter-divisi"
              value={filterDivisi}
              onChange={(e) => setFilterDivisi(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 bg-white"
            >
              <option value="semua">Semua Divisi ({divisiList.length})</option>
              {divisiList.map((divisi) => (
                <option key={divisi} value={divisi}>
                  {divisi}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="filter-tahun"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Tahun Terbit
            </label>
            <select
              id="filter-tahun"
              value={filterTahun}
              onChange={(e) => setFilterTahun(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 bg-white"
            >
              <option value="semua">Semua Tahun</option>
              {tahunList.map((tahun) => (
                <option key={tahun} value={tahun}>
                  {tahun}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <label
              htmlFor="sort-sop"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Urutkan
            </label>
            <select
              id="sort-sop"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 bg-white"
            >
              <option value="terbaru">Terbaru</option>
              <option value="nama_az">Nama A–Z</option>
            </select>
          </div>
        </div>

        <p className="mb-6 text-xs text-slate-500">
          Menampilkan <span className="font-semibold text-slate-700">{filteredSops.length}</span> dari{" "}
          <span className="font-semibold text-slate-700">{sopList.length}</span> dokumen SOP
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {isLoading ? (
            <div className="col-span-full text-center py-16 text-slate-500">
              <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900 mr-2" />
              Memuat dokumen SOP...
            </div>
          ) : filteredSops.length === 0 ? (
            <div className="col-span-full rounded-xl border border-dashed border-slate-300 p-12 text-center text-slate-500">
              Tidak ada dokumen SOP yang sesuai pencarian atau filter.
            </div>
          ) : (
            filteredSops.map((sop) => (
              <div
                key={sop.id}
                className="bg-white rounded-xl border border-slate-200 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      {sop.divisi}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                      {sop.kode}
                    </span>
                  </div>

                  <Link href={`/sop/${sop.id}`} className="block">
                    <h3 className="font-bold text-slate-900 text-base leading-snug hover:text-blue-600 transition-colors">
                      {sop.judul}
                    </h3>
                  </Link>

                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {sop.deskripsi || "Tidak ada deskripsi rinci untuk dokumen ini."}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 border border-blue-200 text-[11px]">
                      v{sop.versi}
                    </span>
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 text-[11px]">
                      Tahun {sop.tahun_terbit}
                    </span>
                    <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 border border-emerald-200 text-[11px]">
                      {formatFileSize(sop.ukuran_file)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSelectedSop(sop)}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
                    >
                      Lihat Preview
                    </button>
                    <Link
                      href={`/sop/${sop.id}`}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors"
                    >
                      Detail
                    </Link>
                    <a
                      href={`/api/sop/${sop.id}/download`}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold text-center hover:bg-slate-200 transition-colors"
                    >
                      Unduh
                    </a>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </main>

      {/* Modal Preview */}
      {selectedSop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-4xl max-h-[92vh] overflow-auto bg-white rounded-xl shadow-2xl flex flex-col">
            <div className="sticky top-0 z-10 border-b border-slate-200 px-6 py-4 flex items-center justify-between bg-white">
              <div>
                <h2 className="font-bold text-slate-900 text-base">{selectedSop.judul}</h2>
                <p className="text-xs text-slate-500 font-mono">
                  {selectedSop.kode} • {selectedSop.divisi} • Versi {selectedSop.versi}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSop(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 flex-1">
              {selectedSop.deskripsi && (
                <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                  <span className="font-bold text-slate-900 block mb-1">Deskripsi Dokumen:</span>
                  {selectedSop.deskripsi}
                </div>
              )}

              <PdfPreview
                sopId={selectedSop.id}
                title={`Pratinjau ${selectedSop.kode}`}
                previewPageUrl={`/sop/${selectedSop.id}/preview`}
                className="h-[55vh]"
              />

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link
                  href={`/sop/${selectedSop.id}`}
                  className="flex-1 px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 text-center hover:bg-slate-50 transition-colors"
                >
                  Buka Halaman Detail Lengkap ↗
                </Link>
                <a
                  href={`/api/sop/${selectedSop.id}/download`}
                  className="flex-1 px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold text-center hover:bg-slate-800 transition-colors"
                >
                  Unduh Dokumen PDF ({formatFileSize(selectedSop.ukuran_file)})
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
