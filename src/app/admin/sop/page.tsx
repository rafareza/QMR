"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useToast } from "@/components/Toast";

interface SopItem {
  id: number;
  id_divisi: number;
  nama_divisi: string;
  kode_sop: string;
  nama_sop: string;
  deskripsi: string | null;
  tahun_terbit: number;
  versi: string;
  tanggal_berlaku: string | null;
  penanggung_jawab: string | null;
  status: "aktif" | "nonaktif";
  path_file: string;
  ukuran_file: number | null;
  checksum_sha256: string | null;
  versi_data: number;
  dibuat_pada: string;
  diperbarui_pada: string;
  dihapus_pada: string | null;
}

interface DivisionItem {
  id: number;
  nama_divisi: string;
}

export default function KelolaSopPage() {
  const { toast } = useToast();
  const [sops, setSops] = useState<SopItem[]>([]);
  const [divisions, setDivisions] = useState<DivisionItem[]>([]);
  const [userRole, setUserRole] = useState<string>("");
  const [userDivisiId, setUserDivisiId] = useState<number | null>(null);
  const [userDivisiName, setUserDivisiName] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedDivisionFilter, setSelectedDivisionFilter] = useState<string>("semua");
  const [statusFilter, setStatusFilter] = useState<string>("semua");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Pagination & filter server-side (FR-15)
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [nowMs] = useState<number>(() => Date.now());

  // Dialog konfirmasi hapus
  const [confirmAction, setConfirmAction] = useState<
    { type: "soft-delete" | "permanent-delete"; sop: SopItem } | null
  >(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Dialog konfirmasi restore
  const [restoreConfirm, setRestoreConfirm] = useState<{
    sop: SopItem;
    onConfirm: () => void;
  } | null>(null);

  // Modal Tambah
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [addFormData, setAddFormData] = useState({
    kode_sop: "",
    nama_sop: "",
    id_divisi: "",
    tahun_terbit: new Date().getFullYear().toString(),
    versi: "1.0",
    tanggal_berlaku: "",
    penanggung_jawab: "",
    status: "aktif",
    deskripsi: "",
  });
  const [addFile, setAddFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Modal Ubah
  const [editSop, setEditSop] = useState<SopItem | null>(null);
  const [editFormData, setEditFormData] = useState({
    kode_sop: "",
    nama_sop: "",
    id_divisi: "",
    tahun_terbit: "",
    versi: "",
    tanggal_berlaku: "",
    penanggung_jawab: "",
    status: "aktif",
    deskripsi: "",
  });
  const [editFile, setEditFile] = useState<File | null>(null);

  // Dipanggil setelah tambah/ubah/hapus/pulihkan: kembali ke halaman 1 dan muat ulang.
  const reload = () => {
    setPage(1);
    setReloadKey((key) => key + 1);
  };

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(searchQuery.trim()),
      250
    );
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        setIsLoading(true);

        const params = new URLSearchParams({
          include_deleted: "true",
          page: String(page),
          limit: String(limit),
        });
        if (selectedDivisionFilter !== "semua") {
          params.set("id_divisi", selectedDivisionFilter);
        }
        if (statusFilter !== "semua") {
          params.set("status", statusFilter);
        }
        if (debouncedSearch) {
          params.set("q", debouncedSearch);
        }

        const [sopRes, divRes] = await Promise.all([
          fetch(`/api/admin/sop?${params.toString()}`),
          fetch("/api/admin/divisions"),
        ]);

        const sopData = await sopRes.json();
        const divData = await divRes.json();

        if (cancelled) return;

        if (sopRes.ok && Array.isArray(sopData.sop)) {
          setSops(sopData.sop);
          setTotal(sopData.total ?? sopData.sop.length);
          setTotalPages(sopData.totalPages ?? 1);
          setPage(sopData.page ?? page);
          setUserRole(sopData.userRole || "");
          setUserDivisiId(sopData.userDivisiId || null);
          setUserDivisiName(sopData.userDivisiName || null);

          // Jika Admin Divisi, set id_divisi default pada form tambah
          if (sopData.userRole === "admin_divisi" && sopData.userDivisiId) {
            setAddFormData((prev) => ({
              ...prev,
              id_divisi: String(sopData.userDivisiId),
            }));
          }
        } else {
          setFeedback({ type: "error", message: sopData.error || "Gagal memuat SOP" });
        }

        if (divRes.ok && divData.divisions) {
          setDivisions(divData.divisions);
        }
      } catch (err) {
        if (!cancelled) {
          console.error(err);
          setFeedback({ type: "error", message: "Terjadi kesalahan saat memuat data" });
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [page, limit, selectedDivisionFilter, statusFilter, debouncedSearch, reloadKey]);

  const handleOpenAdd = () => {
    setAddFormData({
      kode_sop: "",
      nama_sop: "",
      id_divisi: userRole === "admin_divisi" && userDivisiId ? String(userDivisiId) : "",
      tahun_terbit: new Date().getFullYear().toString(),
      versi: "1.0",
      tanggal_berlaku: "",
      penanggung_jawab: "",
      status: "aktif",
      deskripsi: "",
    });
    setAddFile(null);
    setShowAddModal(true);
    setFeedback(null);
  };

  const handleCreateSop = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const form = new FormData();
      form.append("kode_sop", addFormData.kode_sop);
      form.append("nama_sop", addFormData.nama_sop);
      form.append(
        "id_divisi",
        userRole === "admin_divisi" && userDivisiId ? String(userDivisiId) : addFormData.id_divisi
      );
      form.append("tahun_terbit", addFormData.tahun_terbit);
      form.append("versi", addFormData.versi);
      form.append("tanggal_berlaku", addFormData.tanggal_berlaku);
      form.append("penanggung_jawab", addFormData.penanggung_jawab);
      form.append("status", addFormData.status);
      form.append("deskripsi", addFormData.deskripsi);
      if (addFile) {
        form.append("file", addFile);
      }

      const res = await fetch("/api/admin/sop", {
        method: "POST",
        body: form,
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", message: data.error || "Gagal menambahkan SOP" });
        setIsSubmitting(false);
        return;
      }

      setFeedback({
        type: "success",
        message: `Dokumen SOP "${data.sop.kode_sop} - ${data.sop.nama_sop}" berhasil ditambahkan!`,
      });
      toast.success(`SOP "${data.sop.kode_sop}" berhasil ditambahkan!`);
      setShowAddModal(false);
      reload();
    } catch (err) {
      console.error(err);
      setFeedback({ type: "error", message: "Terjadi kesalahan sistem saat menyimpan SOP" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEdit = (sop: SopItem) => {
    setEditSop(sop);
    setEditFormData({
      kode_sop: sop.kode_sop,
      nama_sop: sop.nama_sop,
      id_divisi: String(sop.id_divisi),
      tahun_terbit: String(sop.tahun_terbit),
      versi: sop.versi,
      tanggal_berlaku: sop.tanggal_berlaku ? sop.tanggal_berlaku.split("T")[0] : "",
      penanggung_jawab: sop.penanggung_jawab || "",
      status: sop.status,
      deskripsi: sop.deskripsi || "",
    });
    setEditFile(null);
    setFeedback(null);
  };

  const handleUpdateSop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSop) return;
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const form = new FormData();
      form.append("kode_sop", editFormData.kode_sop);
      form.append("nama_sop", editFormData.nama_sop);
      form.append(
        "id_divisi",
        userRole === "super_admin" ? editFormData.id_divisi : String(editSop.id_divisi)
      );
      form.append("tahun_terbit", editFormData.tahun_terbit);
      form.append("versi", editFormData.versi);
      form.append("tanggal_berlaku", editFormData.tanggal_berlaku);
      form.append("penanggung_jawab", editFormData.penanggung_jawab);
      form.append("status", editFormData.status);
      form.append("deskripsi", editFormData.deskripsi);
      if (editFile) {
        form.append("file", editFile);
      }

      const res = await fetch(`/api/admin/sop/${editSop.id}`, {
        method: "PATCH",
        body: form,
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", message: data.error || "Gagal memperbarui SOP" });
        setIsSubmitting(false);
        return;
      }

      setFeedback({
        type: "success",
        message: `Dokumen SOP "${data.sop.kode_sop}" berhasil diperbarui!`,
      });
      toast.success(`SOP "${data.sop.kode_sop}" berhasil diperbarui!`);
      setEditSop(null);
      reload();
    } catch (err) {
      console.error(err);
      setFeedback({ type: "error", message: "Gagal memperbarui SOP" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSop = async (sop: SopItem) => {
    setConfirmAction({ type: "soft-delete", sop });
  };

  const handleRestoreSop = async (sop: SopItem) => {
    setConfirmAction(null); // reuse confirm pattern inline
    // Use a mini confirmation via the existing confirmAction pattern
    const doRestore = async () => {
      setFeedback(null);
      try {
        const form = new FormData();
        form.append("action", "restore");

        const res = await fetch(`/api/admin/sop/${sop.id}`, {
          method: "PATCH",
          body: form,
        });

        const data = await res.json();
        if (!res.ok) {
          setFeedback({ type: "error", message: data.error || "Gagal memulihkan SOP" });
          toast.error(data.error || "Gagal memulihkan SOP");
          return;
        }

        setFeedback({ type: "success", message: data.message });
        toast.success(`SOP "${sop.kode_sop}" berhasil dipulihkan!`);
        reload();
      } catch (err) {
        console.error(err);
        setFeedback({ type: "error", message: "Gagal memulihkan SOP" });
        toast.error("Gagal memulihkan SOP");
      }
    };

    // Show a restore confirmation using the same confirmAction modal
    setConfirmAction({ type: "soft-delete" as const, sop });
    // Override: we'll handle restore differently - just execute directly
    // Actually, let's use a simpler approach: custom restore confirm state
    setConfirmAction(null);
    // We'll add a restoreConfirm state instead
    setRestoreConfirm({ sop, onConfirm: doRestore });
  };

  const handlePermanentDeleteSop = async (sop: SopItem) => {
    setConfirmAction({ type: "permanent-delete", sop });
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    const { type, sop } = confirmAction;
    setIsProcessing(true);
    setFeedback(null);

    try {
      const url =
        type === "permanent-delete"
          ? `/api/admin/sop/${sop.id}?permanent=true`
          : `/api/admin/sop/${sop.id}`;

      const res = await fetch(url, { method: "DELETE" });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error || "Gagal menghapus dokumen SOP",
        });
        return;
      }

      setFeedback({ type: "success", message: data.message });
      toast.success("Dokumen SOP berhasil dihapus!");
      setConfirmAction(null);
      reload();
    } catch (err) {
      console.error(err);
      setFeedback({ type: "error", message: "Terjadi kesalahan saat menghapus dokumen SOP" });
    } finally {
      setIsProcessing(false);
    }
  };

  const sisaHariRetensi = (dihapusPada: string) => {
    const expiry = new Date(dihapusPada).getTime() + 30 * 24 * 60 * 60 * 1000;
    const diff = Math.ceil((expiry - nowMs) / (24 * 60 * 60 * 1000));
    return Math.max(0, diff);
  };

  const startRow = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRow = Math.min(page * limit, total);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs text-slate-500 mb-1">
            <Link href="/admin" className="hover:underline">
              Dashboard
            </Link>
            <span>/</span>
            <span className="text-slate-800 font-medium">Kelola SOP</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <span>Kelola Dokumen SOP</span>
            {userRole === "admin_divisi" ? (
              <span className="text-xs bg-blue-100 text-blue-800 font-semibold px-2.5 py-0.5 rounded-full">
                Divisi: {userDivisiName || "Divisi Anda"}
              </span>
            ) : (
              <span className="text-xs bg-purple-100 text-purple-800 font-semibold px-2.5 py-0.5 rounded-full">
                Super Admin: Semua Divisi
              </span>
            )}
          </h1>
        </div>

        <button
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-slate-800 transition-colors"
        >
          + Tambah Dokumen SOP
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-lg p-4 text-xs font-medium flex items-center justify-between ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-xs font-bold hover:opacity-75 ml-4">✕</button>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            {userRole === "super_admin" && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Divisi:</span>
                <select
                  value={selectedDivisionFilter}
                  onChange={(e) => {
                    setSelectedDivisionFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
                >
                  <option value="semua">Semua Divisi ({divisions.length})</option>
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>{d.nama_divisi}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-600">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none capitalize"
              >
                <option value="semua">Semua Status</option>
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
                {userRole === "super_admin" && (
                  <option value="terhapus">Terhapus (Soft Delete)</option>
                )}
              </select>
            </div>
          </div>

          <div className="w-full md:w-72">
            <input
              type="text"
              placeholder="Cari kode SOP, judul, PIC..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs placeholder-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-4 py-3">Kode SOP</th>
                <th className="px-4 py-3">Judul Dokumen</th>
                <th className="px-4 py-3">Divisi</th>
                <th className="px-4 py-3 text-center">Versi</th>
                <th className="px-4 py-3 text-center">Tahun</th>
                <th className="px-4 py-3">Penanggung Jawab</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    Memuat data...
                  </td>
                </tr>
              ) : sops.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    Tidak ada data.
                  </td>
                </tr>
              ) : (
                sops.map((sop) => {
                  const isDeleted = sop.dihapus_pada !== null;

                  return (
                    <tr key={sop.id} className={`hover:bg-slate-50/70 transition-colors ${isDeleted ? "bg-red-50/30 opacity-75" : ""}`}>
                      <td className="px-4 py-3.5 font-mono font-bold text-slate-900 whitespace-nowrap">{sop.kode_sop}</td>
                      <td className="px-4 py-3.5 max-w-xs font-semibold text-slate-900">
                        <div>{sop.nama_sop}</div>
                        {sop.deskripsi && <div className="text-[11px] font-normal text-slate-500 line-clamp-1 mt-0.5">{sop.deskripsi}</div>}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">{sop.nama_divisi}</td>
                      <td className="px-4 py-3.5 text-center font-mono font-bold text-slate-800">v{sop.versi}</td>
                      <td className="px-4 py-3.5 text-center text-slate-600">{sop.tahun_terbit}</td>
                      <td className="px-4 py-3.5 text-slate-600">{sop.penanggung_jawab || "-"}</td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        {isDeleted ? (
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-800">Terhapus (Soft)</span>
                            <span className="text-[10px] text-slate-500">Permanen dalam {sisaHariRetensi(sop.dihapus_pada!)} hari</span>
                          </div>
                        ) : (
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${sop.status === "aktif" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                            ● {sop.status}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right space-x-2 whitespace-nowrap">
                        {sop.path_file && (
                          <a href={`/sop/${sop.id}/preview`} target="_blank" rel="noreferrer" className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 shadow-2xs">File</a>
                        )}
                        {isDeleted ? (
                          userRole === "super_admin" && (
                            <div className="flex justify-end gap-2">
                              <button onClick={() => handleRestoreSop(sop)} className="rounded-md bg-emerald-600 text-white px-2 py-1 text-[11px] font-medium hover:bg-emerald-700 shadow-2xs">Pulihkan</button>
                              <button onClick={() => handlePermanentDeleteSop(sop)} className="rounded-md bg-slate-900 text-white px-2 py-1 text-[11px] font-medium hover:bg-black shadow-2xs">Hapus Permanen</button>
                            </div>
                          )
                        ) : (
                          <>
                            <button onClick={() => handleOpenEdit(sop)} className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 shadow-2xs">Ubah</button>
                            <button onClick={() => handleDeleteSop(sop)} className="rounded-md bg-red-50 text-red-700 border border-red-200 px-2.5 py-1 text-[11px] font-medium hover:bg-red-100 transition-colors">Hapus</button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <div>
            Menampilkan <span className="font-semibold text-slate-800">{startRow}</span>–
            <span className="font-semibold text-slate-800">{endRow}</span> dari{" "}
            <span className="font-semibold text-slate-800">{total}</span> dokumen
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="sop-page-size" className="font-semibold text-slate-600">
              Baris per halaman
            </label>
            <select
              id="sop-page-size"
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-slate-900 focus:outline-none"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
            <button
              type="button"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <span className="font-semibold text-slate-800">
              Halaman {page} dari {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-xl bg-white p-6 shadow-xl space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Tambah Dokumen SOP Baru</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600 text-sm font-bold">✕</button>
            </div>
            <form onSubmit={handleCreateSop} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode SOP *</label>
                  <input type="text" required placeholder="SOP-BU-004" value={addFormData.kode_sop} onChange={(e) => setAddFormData({ ...addFormData, kode_sop: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono uppercase focus:border-slate-900 focus:outline-none" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Divisi Pemilik *</label>
                  {userRole === "admin_divisi" ? (
                    <input type="text" disabled value={userDivisiName || ""} className="w-full rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-slate-600 font-semibold cursor-not-allowed" />
                  ) : (
                    <select required value={addFormData.id_divisi} onChange={(e) => setAddFormData({ ...addFormData, id_divisi: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none">
                      <option value="">Pilih Divisi...</option>
                      {divisions.map((d) => (<option key={d.id} value={d.id}>{d.nama_divisi}</option>))}
                    </select>
                  )}
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama / Judul Dokumen SOP *</label>
                <input type="text" required value={addFormData.nama_sop} onChange={(e) => setAddFormData({ ...addFormData, nama_sop: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tahun Terbit *</label>
                  <input type="number" required value={addFormData.tahun_terbit} onChange={(e) => setAddFormData({ ...addFormData, tahun_terbit: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nomor Versi *</label>
                  <input type="text" required value={addFormData.versi} onChange={(e) => setAddFormData({ ...addFormData, versi: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono focus:border-slate-900 focus:outline-none" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select value={addFormData.status} onChange={(e) => setAddFormData({ ...addFormData, status: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none">
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Unggah PDF (Maks 20MB)</label>
                <input type="file" accept="application/pdf,.pdf" onChange={(e) => setAddFile(e.target.files?.[0] || null)} className="w-full rounded-md border border-slate-300 p-2 text-xs file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-slate-900 file:text-white hover:file:bg-slate-800" />
              </div>
              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddModal(false)} className="rounded-md border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50">Batal</button>
                <button type="submit" disabled={isSubmitting} className="rounded-md bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{isSubmitting ? "Menyimpan..." : "Simpan SOP"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editSop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-xl bg-white p-6 shadow-xl space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Ubah Dokumen SOP: {editSop.kode_sop}</h3>
              <button onClick={() => setEditSop(null)} className="text-slate-400 hover:text-slate-600 text-sm font-bold">✕</button>
            </div>
            <form onSubmit={handleUpdateSop} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode SOP *</label>
                  <input type="text" required value={editFormData.kode_sop} onChange={(e) => setEditFormData({ ...editFormData, kode_sop: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono uppercase focus:border-slate-900 focus:outline-none" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Divisi Pemilik *</label>
                  {userRole === "super_admin" ? (
                    <select required value={editFormData.id_divisi} onChange={(e) => setEditFormData({ ...editFormData, id_divisi: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none">
                      {divisions.map((d) => (<option key={d.id} value={d.id}>{d.nama_divisi}</option>))}
                    </select>
                  ) : (
                    <input type="text" disabled value={editSop.nama_divisi} className="w-full rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-slate-600 font-semibold cursor-not-allowed" />
                  )}
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama / Judul Dokumen SOP *</label>
                <input type="text" required value={editFormData.nama_sop} onChange={(e) => setEditFormData({ ...editFormData, nama_sop: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tahun Terbit *</label>
                  <input type="number" required value={editFormData.tahun_terbit} onChange={(e) => setEditFormData({ ...editFormData, tahun_terbit: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nomor Versi *</label>
                  <input type="text" required value={editFormData.versi} onChange={(e) => setEditFormData({ ...editFormData, versi: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono focus:border-slate-900 focus:outline-none" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select value={editFormData.status} onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none">
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setEditSop(null)} className="rounded-md border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50">Batal</button>
                <button type="submit" disabled={isSubmitting} className="rounded-md bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{isSubmitting ? "Menyimpan..." : "Perbarui SOP"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dialog Konfirmasi Hapus */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-bold ${
                  confirmAction.type === "permanent-delete"
                    ? "bg-red-100 text-red-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                !
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-slate-900">
                  {confirmAction.type === "permanent-delete"
                    ? "Hapus Permanen SOP?"
                    : "Hapus SOP?"}
                </h3>
                <p className="text-sm text-slate-700">
                  Apakah Anda yakin untuk menghapus SOP{" "}
                  <span className="font-semibold">
                    &quot;{confirmAction.sop.kode_sop} - {confirmAction.sop.nama_sop}&quot;
                  </span>
                  ?
                </p>
                <p className="text-xs text-slate-500">
                  {confirmAction.type === "permanent-delete"
                    ? "Tindakan ini tidak dapat dibatalkan. Dokumen dan file fisik akan dihapus permanen dari server."
                    : "SOP akan di-soft delete dan disembunyikan dari pengguna. Dokumen akan dihapus permanen otomatis setelah 30 hari jika tidak dipulihkan."}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={isProcessing}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                disabled={isProcessing}
                className={`rounded-md px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                  confirmAction.type === "permanent-delete"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-slate-900 hover:bg-slate-800"
                }`}
              >
                {isProcessing ? "Memproses..." : "Lanjut"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Konfirmasi Restore */}
      {restoreConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-lg font-bold">
                ↺
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-slate-900">Pulihkan SOP?</h3>
                <p className="text-sm text-slate-700">
                  Pulihkan dokumen SOP{" "}
                  <span className="font-semibold">
                    &quot;{restoreConfirm.sop.kode_sop} - {restoreConfirm.sop.nama_sop}&quot;
                  </span>{" "}
                  agar aktif kembali?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRestoreConfirm(null)}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  restoreConfirm.onConfirm();
                  setRestoreConfirm(null);
                }}
                className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Ya, Pulihkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}