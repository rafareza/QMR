import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPdfPreviewMeta } from "@/lib/pdfPreview";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // Metadata pratinjau juga wajib melewati pemeriksaan sesi.
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const sopId = Number.parseInt(id, 10);

  if (!Number.isInteger(sopId) || sopId <= 0) {
    return NextResponse.json({ error: "ID SOP tidak valid." }, { status: 400 });
  }

  try {
    const meta = await getPdfPreviewMeta(sopId);
    if (!meta) {
      return NextResponse.json(
        { error: "Dokumen SOP tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, ...meta },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("Error memuat metadata pratinjau SOP:", error);
    return NextResponse.json(
      { error: "Gagal memuat pratinjau dokumen." },
      { status: 500 }
    );
  }
}
