"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/Toast";

interface ApiAccessLog {
  id: string;
  id_aplikasi: number | null;
  metode: string;
  endpoint: string;
  kode_status: number;
  ip: string | null;
  waktu: string;
  nama_aplikasi: string | null;
}

type StatusFilter = "semua" | "2xx" | "4xx" | "5xx";

function getStatusBadgeClass(status: number) {
  if (status >= 200 && status < 300) {
    return "bg-emerald-50 text-emerald-700 border border-emerald-200";
  }
  if (status >= 300 && status < 400) {
    return "bg-blue-50 text-blue-700 border border-blue-200";
  }
  if (status >= 400 && status < 500) {
    return "bg-amber-50 text-amber-800 border border-amber-200";
  }
  return "bg-red-50 text-red-700 border border-red-200";
}

function getMethodBadgeClass(method: string) {
  switch (method.toUpperCase()) {
    case "GET":
      return "bg-blue-50 text-blue-700";
    case "POST":
      return "bg-emerald-50 text-emerald-700";
    case "PUT":
    case "PATCH":
      return "bg-amber-50 text-amber-800";
    case "DELETE":
      return "bg-red-50 text-red-700";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

export default function LogAksesApiPage() {
  const { toast } = useToast();
  const [logs, setLogs] = useState<ApiAccessLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("semua");

  const loadLogs = useCallback(
    async (showErrorToast = false) => {
      try {
        const res = await fetch("/api/admin/log-akses-api", {
          cache: "no-store",
        });
        const payload = await res.json();

        if (!res.ok || !payload?.success) {
          const msg =
            payload?.error?.message ||
            (res.status === 403
              ? "Akses ditolak. Halaman ini hanya untuk Super Admin."
              : "Gagal memuat log akses API.");
          setErrorMessage(msg);
          setLogs([]);
          if (showErrorToast) toast.error(msg);
          return;
        }

        setErrorMessage("");
        setLogs(Array.isArray(payload.data) ? payload.data : []);
      } catch (err) {
        console.error("Gagal memuat log akses API:", err);
        const msg = "Terjadi kesalahan saat memuat log akses API.";
        setErrorMessage(msg);
        if (showErrorToast) toast.error(msg);
      } finally {
        setIsLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const res = await fetch("/api/admin/log-akses-api", {
          cache: "no-store",
        });
        const payload = await res.json();
        if (cancelled) return;

        if (!res.ok || !payload?.success) {
          const msg =
            payload?.error?.message ||
            (res.status === 403
              ? "Akses ditolak. Halaman ini hanya untuk Super Admin."
              : "Gagal memuat log akses API.");
          setErrorMessage(msg);
          setLogs([]);
          return;
        }

        setErrorMessage("");
        setLogs(Array.isArray(payload.data) ? payload.data : []);
      } catch (err) {
        if (!cancelled) {
          console.error("Gagal memuat log akses API:", err);
          setErrorMessage("Terjadi kesalahan saat memuat log akses API.");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefresh = async () => {
    setIsLoading(true);
    await loadLogs(true);
  };

  const filteredLogs = logs.filter((log) => {
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      (log.nama_aplikasi || "").toLowerCase().includes(q) ||
      (log.endpoint || "").toLowerCase().includes(q) ||
      (log.metode || "").toLowerCase().includes(q) ||
      (log.ip || "").toLowerCase().includes(q) ||
      String(log.kode_status).includes(q);

    let matchStatus = true;
    if (statusFilter === "2xx") {
      matchStatus = log.kode_status >= 200 && log.kode_status < 300;
    } else if (statusFilter === "4xx") {
      matchStatus = log.kode_status >= 400 && log.kode_status < 500;
    } else if (statusFilter === "5xx") {
      matchStatus = log.kode_status >= 500;
    }

    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs text-slate-500 mb-1">
            <Link href="/admin" className="hover:underline">
              Dashboard
            </Link>
            <span>/</span>
            <span className="text-slate-800 font-medium">Log Akses API</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Log Akses API
          </h1>
          <p className="text-sm text-slate-600">
            Riwayat hingga 100 permintaan terbaru ke endpoint API publik QMR.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isLoading}
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition-colors disabled:opacity-50"
        >
          {isLoading ? "Memuat..." : "Muat Ulang"}
        </button>
      </div>

      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800">
          {errorMessage}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mr-1">
              Status:
            </span>
            {(["semua", "2xx", "4xx", "5xx"] as StatusFilter[]).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  statusFilter === status
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {status === "semua" ? "Semua" : status}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-80">
            <input
              type="text"
              placeholder="Cari aplikasi, endpoint, metode, IP..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Aplikasi</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3">Endpoint</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    Memuat log akses API dari basis data qmr_db...
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    {logs.length === 0
                      ? "Belum ada catatan akses API."
                      : "Tidak ada log yang sesuai filter pencarian."}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 text-slate-500 font-mono whitespace-nowrap">
                      {new Date(log.waktu).toLocaleString("id-ID", {
                        dateStyle: "short",
                        timeStyle: "medium",
                      })}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {log.nama_aplikasi || (
                        <span className="text-slate-400 italic">Tidak dikenal</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold font-mono ${getMethodBadgeClass(log.metode)}`}
                      >
                        {log.metode}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 break-all">
                      {log.endpoint}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold font-mono ${getStatusBadgeClass(log.kode_status)}`}
                      >
                        {log.kode_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                      {log.ip || "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
