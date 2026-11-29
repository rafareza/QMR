"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useToast } from "@/components/Toast";

interface DivisionItem {
  id: number;
  nama_divisi: string;
  keterangan: string | null;
  jumlah_sop: string | number;
  jumlah_pengguna: string | number;
}

export default function KelolaDivisiPage() {
  const { toast } = useToast();
  const [divisions, setDivisions] = useState<DivisionItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Confirm Dialog
  const [confirmDialog, setConfirmDialog] = useState<{
    message: string;
    description?: string;
    onConfirm: () => void;
  } | null>(null);

  // Modal Tambah
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [namaDivisi, setNamaDivisi] = useState<string>("");
  const [keterangan, setKeterangan] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Modal Edit
  const [editDivision, setEditDivision] = useState<DivisionItem | null>(null);
  const [editNama, setEditNama] = useState<string>("");
  const [editKeterangan, setEditKeterangan] = useState<string>("");

  const fetchDivisions = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/divisions");
      const data = await res.json();
      if (res.ok && data.divisions) {
        setDivisions(data.divisions);
      } else {
        setFeedback({ type: "error", message: data.error || "Gagal memuat data divisi" });
      }
    } catch (err) {
      console.error(err);
      setFeedback({ type: "error", message: "Terjadi kesalahan saat memuat data divisi" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDivisions();
  }, []);

  const handleCreateDivision = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/divisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama_divisi: namaDivisi, keterangan }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", message: data.error || "Gagal menambahkan divisi" });
        setIsSubmitting(false);
        return;
      }

      setFeedback({ type: "success", message: `Divisi "${data.division.nama_divisi}" berhasil ditambahkan!` });
      toast.success(`Divisi "${data.division.nama_divisi}" berhasil ditambahkan!`);
      setShowAddModal(false);
      setNamaDivisi("");
      setKeterangan("");
      fetchDivisions();
    } catch (err) {
      console.error(err);
      setFeedback({ type: "error", message: "Terjadi kesalahan sistem saat menyimpan divisi" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateDivision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDivision) return;
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/divisions/${editDivision.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama_divisi: editNama, keterangan: editKeterangan }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", message: data.error || "Gagal memperbarui divisi" });
        setIsSubmitting(false);
        return;
      }

      setFeedback({ type: "success", message: `Divisi "${data.division.nama_divisi}" berhasil diperbarui!` });
      toast.success(`Divisi "${data.division.nama_divisi}" berhasil diperbarui!`);
      setEditDivision(null);
      fetchDivisions();
    } catch (err) {
      console.error(err);
      setFeedback({ type: "error", message: "Gagal memperbarui divisi" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteDivision = async (div: DivisionItem) => {
    const totalSop = parseInt(String(div.jumlah_sop || 0), 10);
    if (totalSop > 0) {
      toast.warning(
        `Divisi "${div.nama_divisi}" tidak dapat dihapus karena masih menampung ${totalSop} dokumen SOP aktif. Pindahkan atau hapus SOP divisi ini terlebih dahulu!`,
        6000
      );
      return;
    }

    setConfirmDialog({
      message: `Apakah Anda yakin ingin menghapus divisi "${div.nama_divisi}"?`,
      description: "Tindakan ini tidak dapat dibatalkan.",
      onConfirm: async () => {
        setConfirmDialog(null);
        setFeedback(null);
        try {
          const res = await fetch(`/api/admin/divisions/${div.id}`, {
            method: "DELETE",
          });

          const data = await res.json();
          if (!res.ok) {
            setFeedback({ type: "error", message: data.error || "Gagal menghapus divisi" });
            toast.error(data.error || "Gagal menghapus divisi");
            return;
          }

          setFeedback({ type: "success", message: data.message || `Divisi "${div.nama_divisi}" berhasil dihapus.` });
          toast.success(data.message || `Divisi "${div.nama_divisi}" berhasil dihapus.`);
          fetchDivisions();
        } catch (err) {
          console.error(err);
          setFeedback({ type: "error", message: "Terjadi kesalahan sistem saat menghapus divisi" });
          toast.error("Terjadi kesalahan sistem saat menghapus divisi");
        }
      },
    });
  };

  const filteredDivisions = divisions.filter((d) =>
    d.nama_divisi.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (d.keterangan && d.keterangan.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs text-slate-500 mb-1">
            <Link href="/admin" className="hover:underline">
              Dashboard
            </Link>
            <span>/</span>
            <span className="text-slate-800 font-medium">Kelola Divisi</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Kelola Divisi Organisasi
          </h1>
          <p className="text-sm text-slate-600">
            Struktur unit organisasi pemilik SOP sesuai ketentuan PRD (FR-21).
          </p>
        </div>

        <button
          onClick={() => {
            setShowAddModal(true);
            setFeedback(null);
          }}
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-slate-800 transition-colors"
        >
          + Tambah Divisi Baru
        </button>
      </div>

      {/* Feedback Message */}
      {feedback && (
        <div
          className={`rounded-lg p-4 text-xs font-medium flex items-center justify-between ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          <span>{feedback.message}</span>
          <button
            onClick={() => setFeedback(null)}
            className="text-xs font-bold hover:opacity-75 ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Search Bar & Summary */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
          <div className="text-xs font-semibold text-slate-600">
            Total Terdaftar: <span className="font-bold text-slate-900">{divisions.length} Divisi</span>
          </div>

          <div className="w-full sm:w-80">
            <input
              type="text"
              placeholder="Cari nama divisi atau deskripsi tugas..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Division Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Nama Divisi</th>
                <th className="px-4 py-3">Keterangan / Cakupan SOP</th>
                <th className="px-4 py-3 text-center">Dokumen SOP</th>
                <th className="px-4 py-3 text-center">Pengguna Divisi</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    Memuat data divisi dari basis data qmr_db...
                  </td>
                </tr>
              ) : filteredDivisions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    Tidak ada divisi yang sesuai pencarian.
                  </td>
                </tr>
              ) : (
                filteredDivisions.map((d) => {
                  const sopCount = parseInt(String(d.jumlah_sop || 0), 10);
                  const userCount = parseInt(String(d.jumlah_pengguna || 0), 10);

                  return (
                    <tr key={d.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 text-slate-400 font-mono">#{d.id}</td>
                      <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                        {d.nama_divisi}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 max-w-md">
                        {d.keterangan || <span className="text-slate-400 italic">-</span>}
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            sopCount > 0
                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {sopCount} SOP
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <span className="text-slate-700 font-medium">
                          {userCount} Orang
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => {
                            setEditDivision(d);
                            setEditNama(d.nama_divisi);
                            setEditKeterangan(d.keterangan || "");
                          }}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 transition-colors shadow-2xs"
                        >
                          Ubah
                        </button>
                        <button
                          onClick={() => handleDeleteDivision(d)}
                          title={
                            sopCount > 0
                              ? "Divisi masih memiliki SOP dan tidak dapat dihapus"
                              : "Hapus divisi ini"
                          }
                          className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            sopCount > 0
                              ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                              : "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                          }`}
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah Divisi */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Tambah Divisi Baru</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateDivision} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Divisi *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Logistik & Inventaris"
                  value={namaDivisi}
                  onChange={(e) => setNamaDivisi(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Keterangan / Cakupan SOP (Opsional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Penjelasan singkat ruang lingkup SOP yang dikelola divisi ini..."
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none"
                ></textarea>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-md bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {isSubmitting ? "Menyimpan..." : "Simpan Divisi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Divisi */}
      {editDivision && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Ubah Data Divisi</h3>
              <button
                onClick={() => setEditDivision(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateDivision} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Divisi *
                </label>
                <input
                  type="text"
                  required
                  value={editNama}
                  onChange={(e) => setEditNama(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Keterangan / Cakupan SOP
                </label>
                <textarea
                  rows={3}
                  value={editKeterangan}
                  onChange={(e) => setEditKeterangan(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none"
                ></textarea>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditDivision(null)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-md bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSubmitting ? "Menyimpan..." : "Perbarui Divisi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Dialog */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 text-lg font-bold">
                !
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Konfirmasi</h3>
                <p className="text-sm text-slate-700">{confirmDialog.message}</p>
                {confirmDialog.description && (
                  <p className="text-xs text-slate-500">{confirmDialog.description}</p>
                )}
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmDialog.onConfirm}
                className="rounded-md bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

