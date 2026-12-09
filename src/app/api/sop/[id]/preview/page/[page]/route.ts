import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { renderPdfPreviewPage } from "@/lib/pdfPreview";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; page: string }> }
) {
  // Setiap halaman pratinjau wajib melewati pemeriksaan sesi.
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, page } = await params;
  const sopId = Number.parseInt(id, 10);
  const pageNumber = Number.parseInt(page, 10);
  const requestedWidth = Number.parseInt(
    request.nextUrl.searchParams.get("w") ?? "1600",
    10
  );

  if (!Number.isInteger(sopId) || sopId <= 0) {
    return NextResponse.json({ error: "ID SOP tidak valid." }, { status: 400 });
  }
  if (!Number.isInteger(pageNumber) || pageNumber <= 0) {
    return NextResponse.json({ error: "Nomor halaman tidak valid." }, { status: 400 });
  }

  try {
    const image = await renderPdfPreviewPage(
      sopId,
      pageNumber,
      Number.isFinite(requestedWidth) ? requestedWidth : 1600
    );

    if (!image) {
      return NextResponse.json(
        { error: "Halaman dokumen tidak ditemukan." },
        { status: 404 }
      );
    }

    return new Response(new Uint8Array(image.buffer), {
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(image.buffer.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Error merender halaman pratinjau SOP:", error);
    return NextResponse.json(
      { error: "Gagal merender halaman dokumen." },
      { status: 500 }
    );
  }
}
