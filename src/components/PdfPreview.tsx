"use client";

import { useEffect, useRef, useState } from "react";

interface PdfPageSize {
  width: number;
  height: number;
}

interface PdfPreviewProps {
  sopId: number;
  /** Judul dokumen untuk atribut aksesibilitas. */
  title: string;
  className?: string;
  /** URL halaman pratinjau penuh; jika diisi, tombol "Tab Baru" ditampilkan. */
  previewPageUrl?: string;
}

interface PreviewPageProps {
  sopId: number;
  pageNumber: number;
  width: number;
  aspectRatio: number;
}

function PreviewPage({ sopId, pageNumber, width, aspectRatio }: PreviewPageProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">(
    pageNumber === 1 ? "loading" : "idle"
  );

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setState((current) => (current === "idle" ? "loading" : current));
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="relative overflow-hidden bg-white shadow-sm ring-1 ring-slate-900/5"
      style={{ width, aspectRatio: `1 / ${aspectRatio}` }}
    >
      {state !== "ready" && (
        <div
          className={`absolute inset-0 flex items-center justify-center bg-slate-200 ${
            state === "loading" ? "animate-pulse" : ""
          }`}
        >
          {state === "error" && (
            <span className="px-4 text-center text-xs font-medium text-slate-600">
              Gagal memuat halaman {pageNumber}
            </span>
          )}
        </div>
      )}
      {state !== "idle" && (
        // eslint-disable-next-line @next/next/no-img-element -- gambar pratinjau dihasilkan API, bukan aset statis
        <img
          src={`/api/sop/${sopId}/preview/page/${pageNumber}?w=1600`}
          alt={`Halaman ${pageNumber}`}
          decoding="async"
          className={state === "ready" ? "block h-full w-full" : "invisible h-full w-full"}
          onLoad={() => setState("ready")}
          onError={() => setState("error")}
        />
      )}
    </div>
  );
}

export default function PdfPreview({ sopId, title, className = "", previewPageUrl }: PdfPreviewProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [pages, setPages] = useState<PdfPageSize[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(100);
  const [containerWidth, setContainerWidth] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    const updateWidth = () => setContainerWidth(element.clientWidth);
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/sop/${sopId}/preview/meta`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Gagal memuat pratinjau dokumen.");
        }
        if (!cancelled) setPages(Array.isArray(data.pages) ? data.pages : []);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error("Gagal memuat pratinjau PDF:", err);
          setError("Pratinjau dokumen tidak dapat dimuat. Silakan coba lagi.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sopId, reloadKey]);

  const horizontalPadding = 32;
  const pageWidth = containerWidth > 0
    ? Math.max(200, Math.floor((containerWidth - horizontalPadding) * (zoom / 100)))
    : 0;

  return (
    <div
      role="region"
      aria-label={title}
      className={`flex flex-col overflow-hidden rounded-md border border-slate-200 bg-slate-100 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <span>Pratinjau</span>
          {pages.length > 0 && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium normal-case tracking-normal text-slate-600">
              {pages.length} halaman
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {previewPageUrl && (
            <a
              href={previewPageUrl}
              target="_blank"
              rel="noreferrer"
              className="mr-1 rounded-md px-2 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50"
            >
              Tab Baru ↗
            </a>
          )}
          <button
            type="button"
            onClick={() => setZoom((value) => Math.max(50, value - 25))}
            disabled={zoom <= 50}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Perkecil pratinjau"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => setZoom(100)}
            className="min-w-12 rounded-md px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            title="Kembalikan ke ukuran pas lebar"
          >
            {zoom}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((value) => Math.min(200, value + 25))}
            disabled={zoom >= 200}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Perbesar pratinjau"
          >
            +
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-auto p-4">
        {isLoading && (
          <div className="flex h-full min-h-40 flex-col items-center justify-center gap-3 text-sm text-slate-500">
            <span className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />
            Memuat pratinjau dokumen...
          </div>
        )}

        {!isLoading && error && (
          <div className="flex h-full min-h-40 flex-col items-center justify-center gap-3 px-4 text-center text-sm text-slate-600">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                setError(null);
                setReloadKey((value) => value + 1);
              }}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {!isLoading && !error && pages.length > 0 && pageWidth > 0 && (
          <div className="mx-auto flex flex-col items-center gap-4" style={{ width: pageWidth }}>
            {pages.map((page, index) => (
              <PreviewPage
                key={index + 1}
                sopId={sopId}
                pageNumber={index + 1}
                width={pageWidth}
                aspectRatio={page.height / page.width}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
