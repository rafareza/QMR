"use client";

import Link from "next/link";
import PdfPreview from "@/components/PdfPreview";

export default function PreviewViewer({ sopId }: { sopId: number }) {
  return (
    <div className="flex h-dvh flex-col bg-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-white">Pratinjau Dokumen SOP</p>
          <p className="text-xs text-slate-400">
            Dokumen hanya ditampilkan untuk dibaca. Unduh melalui tombol Unduh PDF.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/sop/${sopId}`}
            className="rounded-md border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            ← Detail Dokumen
          </Link>
          <a
            href={`/api/sop/${sopId}/download`}
            className="rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-200"
          >
            Unduh PDF
          </a>
        </div>
      </header>

      <main className="flex-1 overflow-hidden p-3">
        <PdfPreview
          sopId={sopId}
          title={`Pratinjau dokumen SOP ${sopId}`}
          className="h-full"
        />
      </main>
    </div>
  );
}
