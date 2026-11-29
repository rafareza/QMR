"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useToast } from "@/components/Toast";

interface UserItem {
  id: number;
  nama: string;
  username: string;
  peran: "user" | "admin_divisi" | "super_admin";
  id_divisi: number | null;
  nama_divisi: string | null;
  status: "aktif" | "nonaktif";
  wajib_ganti_sandi: boolean;
  terakhir_login: string | null;
  dibuat_pada: string;
}

interface DivisionItem {
  id: number;
  nama_divisi: string;
}

export default function KelolaPenggunaPage() {
  const { toast } = useToast();
  const [users, setUsers] = useState<UserItem[]>([]);
  const [divisions, setDivisions] = useState<DivisionItem[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>("semua");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  // Modal State
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [formData, setFormData] = useState({
    nama: "",
    username: "",
    password: "",
    peran: "user",
    id_divisi: "",
  });
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Confirm Modal State
  const [confirmDialog, setConfirmDialog] = useState<{
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // Reset Password State
  const [resetModalUser, setResetModalUser] = useState<UserItem | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [usersRes, divRes] = await Promise.all([
        fetch("/api/admin/users"),
        fetch("/api/admin/divisions"),
      ]);

      const usersData = await usersRes.json();
      const divData = await divRes.json();

      if (usersRes.ok && usersData.users) {
        setUsers(usersData.users);
      } else {
        setError(usersData.error || "Gagal memuat pengguna");
      }

      if (divRes.ok && divData.divisions) {
        setDivisions(divData.divisions);
      }
    } catch (err) {
      console.error(err);
      setError("Terjadi kesalahan memuat data");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      const payload = {
        nama: formData.nama,
        username: formData.username,
        password: formData.password,
        peran: formData.peran,
        id_divisi: formData.id_divisi ? parseInt(formData.id_divisi, 10) : null,
      };

      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal membuat pengguna");
        setIsSubmitting(false);
        return;
      }

      toast.success("Pengguna baru berhasil dibuat!");
      setShowAddModal(false);
      setFormData({
        nama: "",
        username: "",
        password: "",
        peran: "user",
        id_divisi: "",
      });
      fetchData();
    } catch (err) {
      console.error(err);
      toast.error("Terjadi kesalahan sistem");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (user: UserItem) => {
    const newStatus = user.status === "aktif" ? "nonaktif" : "aktif";
    const confirmMsg = `Ubah status ${user.username} menjadi ${newStatus}?`;
    setConfirmDialog({
      message: confirmMsg,
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          const res = await fetch(`/api/admin/users/${user.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "toggle_status", status: newStatus }),
          });

          if (!res.ok) {
            const data = await res.json();
            toast.error(data.error || "Gagal mengubah status");
            return;
          }

          toast.success(`Status ${user.username} berhasil diubah menjadi ${newStatus}`);
          fetchData();
        } catch (err) {
          console.error(err);
          toast.error("Terjadi kesalahan sistem");
        }
      },
    });
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalUser) return;

    try {
      const res = await fetch(`/api/admin/users/${resetModalUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset_password",
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal mereset kata sandi");
        return;
      }

      setResetMessage(`Kata sandi untuk ${resetModalUser.username} berhasil direset!`);
      setTimeout(() => {
        setResetModalUser(null);
        setNewPassword("");
        setResetMessage("");
      }, 1500);
    } catch (err) {
      console.error(err);
      toast.error("Gagal mereset kata sandi");
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchRole = roleFilter === "semua" || u.peran === roleFilter;
    const matchQuery =
      u.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (u.nama_divisi && u.nama_divisi.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchRole && matchQuery;
  });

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
            <span className="text-slate-800 font-medium">Kelola Pengguna</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Kelola Akun & Hak Akses
          </h1>
          <p className="text-sm text-slate-600">
            Sesuai Wireframe 3.7: Manajemen akun User, Admin Divisi, dan Super Admin QMR
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-slate-800 transition-colors"
        >
          + Tambah Akun Baru
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mr-1">
              Filter Peran:
            </span>
            {["semua", "super_admin", "admin_divisi", "user"].map((role) => (
              <button
                key={role}
                onClick={() => setRoleFilter(role)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                  roleFilter === role
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {role === "semua" ? "Semua Peran" : role.replace("_", " ")}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-72">
            <input
              type="text"
              placeholder="Cari nama, username, divisi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
        </div>
      </div>

      {/* User Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Peran</th>
                <th className="px-4 py-3">Divisi Tugas/Asal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Terakhir Login</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    Memuat data pengguna dari basis data qmr_db...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    Tidak ada pengguna yang sesuai kriteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 text-slate-400 font-mono">#{u.id}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {u.nama}
                      {u.wajib_ganti_sandi && (
                        <span className="ml-2 inline-flex items-center rounded-sm bg-amber-100 px-1.5 py-0.2 text-[10px] font-medium text-amber-800">
                          Sandi Baru
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">{u.username}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          u.peran === "super_admin"
                            ? "bg-purple-100 text-purple-800"
                            : u.peran === "admin_divisi"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {u.peran.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {u.nama_divisi || (
                        <span className="text-slate-400 italic">Semua Divisi</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          u.status === "aktif"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        ● {u.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 font-mono">
                      {u.terakhir_login
                        ? new Date(u.terakhir_login).toLocaleString("id-ID", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })
                        : "-"}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => {
                          setResetModalUser(u);
                          setNewPassword("ganti" + Math.floor(1000 + Math.random() * 9000));
                        }}
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 transition-colors shadow-2xs"
                      >
                        Reset Sandi
                      </button>
                      <button
                        onClick={() => handleToggleStatus(u)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          u.status === "aktif"
                            ? "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                        }`}
                      >
                        {u.status === "aktif" ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah Akun Baru */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Tambah Akun Baru</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Rahmat Hidayat"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Username *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: rahmat.hidayat"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Kata Sandi Sementara *
                </label>
                <input
                  type="password"
                  required
                  placeholder="Minimal 6 karakter"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  Pengguna wajib mengganti kata sandi saat pertama login.
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Peran (Role) *
                </label>
                <select
                  value={formData.peran}
                  onChange={(e) => setFormData({ ...formData, peran: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none capitalize"
                >
                  <option value="user">User (Hanya Baca & Unduh)</option>
                  <option value="admin_divisi">Admin Divisi (Kelola Divisi Terkait)</option>
                  <option value="super_admin">Super Admin (Akses Penuh Sistem)</option>
                </select>
              </div>

              {formData.peran !== "super_admin" && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Divisi {formData.peran === "admin_divisi" ? "*" : "(Opsional)"}
                  </label>
                  <select
                    required={formData.peran === "admin_divisi"}
                    value={formData.id_divisi}
                    onChange={(e) => setFormData({ ...formData, id_divisi: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="">Pilih Divisi...</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nama_divisi}
                      </option>
                    ))}
                  </select>
                </div>
              )}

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
                  {isSubmitting ? "Menyimpan..." : "Simpan Akun"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reset Sandi */}
      {resetModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Reset Sandi: {resetModalUser.username}
            </h3>
            <p className="text-xs text-slate-600">
              Masukkan kata sandi sementara baru untuk {resetModalUser.nama}.
            </p>

            {resetMessage ? (
              <div className="rounded-md bg-emerald-50 p-3 text-xs text-emerald-800 font-medium">
                {resetMessage}
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Kata Sandi Sementara Baru
                  </label>
                  <input
                    type="text"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setResetModalUser(null)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="rounded-md bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700"
                  >
                    Simpan Sandi Baru
                  </button>
                </div>
              </form>
            )}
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
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Ya, Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

