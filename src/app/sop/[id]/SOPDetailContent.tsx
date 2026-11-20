"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import PdfPreview from "@/components/PdfPreview";

interface SopDetail {
  id: number;
  kode_sop: string;
  nama_sop: string;
  deskripsi: string | null;
  tahun_terbit: number;
  versi: string;
  tanggal_berlaku: string | null;
  penanggung_jawab: string | null;
  status: string;
  path_file: string;
  ukuran_file: number | null;
  diperbarui_pada: string;
  nama_divisi: string;
}

function formatTanggal(value: string | null) {
  if (!value) return "-";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

function formatUkuran(bytes: number | null) {
  if (!bytes || bytes <= 0) return "-";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Math.round((bytes / Math.pow(k, i)) * 100) / 100} ${sizes[i]}`;
}

export default function SOPDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [sop, setSop] = useState<SopDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDetail = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/sop/${id}`);
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Gagal memuat detail SOP.");
          return;
        }
        setSop(data.sop);
      } catch (err) {
        console.error(err);
        setError("Terjadi kesalahan saat memuat detail SOP.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchDetail();
  }, [id]);

  if (isLoading) {
    return (
      <main className="flex-1 bg-slate-50 py-8">
        <div className="container mx-auto max-w-7xl px-4">
          <div className="animate-pulse space-y-6">
            <div className="h-6 bg-slate-200 rounded w-1/3"></div>
            <div className="h-32 bg-slate-200 rounded"></div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 h-96 bg-slate-200 rounded"></div>
              <div className="lg:col-span-4 h-96 bg-slate-200 rounded"></div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (error || !sop) {
    return (
      <main className="flex-1 bg-slate-50 py-16">
        <div className="container mx-auto max-w-3xl px-4 text-center space-y-4">
          <h1 className="text-2xl font-bold text-slate-900">Dokumen Tidak Ditemukan</h1>
          <p className="text-slate-600">{error || "SOP yang Anda cari tidak tersedia atau sudah dihapus."}</p>
          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            ← Kembali ke Beranda
          </Link>
        </div>
      </main>
    );
  }

  const downloadUrl = `/api/sop/${sop.id}/download`;
  const previewPageUrl = `/sop/${sop.id}/preview`;

  return (
    <main className="flex-1 bg-slate-50 py-8">
      <div className="container mx-auto max-w-7xl px-4 space-y-6">
        {/* Breadcrumb */}
        <nav className="flex items-center space-x-2 text-sm text-slate-600">
          <Link href="/dashboard" className="hover:underline">Beranda</Link>
          <span>/</span>
          <span className="font-semibold text-slate-900">{sop.nama_divisi}</span>
          <span>/</span>
          <span className="font-mono font-semibold text-slate-900">{sop.kode_sop}</span>
        </nav>

        {/* Action Bar */}
        <div className="bg-white rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{sop.nama_sop}</h1>
            <p className="text-sm text-slate-600">
              Kode: {sop.kode_sop} • Versi {sop.versi} • Tahun {sop.tahun_terbit}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href={downloadUrl}
              className="px-4 py-2 bg-slate-900 text-white rounded-md text-sm font-medium hover:bg-slate-800"
            >
              Unduh PDF ({formatUkuran(sop.ukuran_file)})
            </a>
            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-slate-100 text-slate-700 rounded-md text-sm font-medium hover:bg-slate-200"
            >
              Cetak
            </button>
          </div>
        </div>

        {/* Content & Metadata */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* PDF Preview */}
          <div className="lg:col-span-8 bg-white rounded-lg p-4 shadow-sm border border-slate-200 min-h-[600px] flex flex-col">
            <PdfPreview
              sopId={sop.id}
              title={`Pratinjau ${sop.kode_sop}`}
              previewPageUrl={previewPageUrl}
              className="flex-1 min-h-[540px]"
            />
          </div>

          {/* Metadata Sidebar */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-lg p-6 shadow-sm border border-slate-200 space-y-4">
              <h3 className="font-bold text-lg text-slate-900">Informasi Metadata</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between py-1 border-b">
                  <span className="text-slate-600">Nomor Dokumen</span>
                  <span className="font-mono font-medium">{sop.kode_sop}</span>
                </div>
                <div className="flex justify-between py-1 border-b">
                  <span className="text-slate-600">Tahun Terbit</span>
                  <span className="font-medium">{sop.tahun_terbit}</span>
                </div>
                <div className="flex justify-between py-1 border-b">
                  <span className="text-slate-600">Tanggal Efektif</span>
                  <span className="font-medium">{formatTanggal(sop.tanggal_berlaku)}</span>
                </div>
                <div className="flex justify-between py-1 border-b">
                  <span className="text-slate-600">Divisi Pemilik</span>
                  <span className="font-medium text-right">{sop.nama_divisi}</span>
                </div>
                <div className="flex justify-between py-1 border-b">
                  <span className="text-slate-600">Penanggung Jawab</span>
                  <span className="font-medium text-right">{sop.penanggung_jawab || "-"}</span>
                </div>
                <div className="flex justify-between py-1 border-b">
                  <span className="text-slate-600">Versi</span>
                  <span className="font-medium">v{sop.versi}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-600">Ukuran File</span>
                  <span className="font-medium">{formatUkuran(sop.ukuran_file)}</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg p-6 shadow-sm border border-slate-200 space-y-4">
              <h3 className="font-bold text-lg text-slate-900">Deskripsi</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {sop.deskripsi || "Tidak ada deskripsi untuk dokumen ini."}
              </p>
            </div>

            <div className="bg-white rounded-lg p-6 shadow-sm border border-slate-200 space-y-2">
              <h3 className="font-bold text-lg text-slate-900">Status Dokumen</h3>
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                  sop.status === "aktif"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                ● {sop.status}
              </span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}