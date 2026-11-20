import { NextResponse } from "next/server";
import { getPdfPreviewMeta } from "@/lib/pdfPreview";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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
      { headers: { "Cache-Control": "private, max-age=60" } }
    );
  } catch (error) {
    console.error("Error memuat metadata pratinjau SOP:", error);
    return NextResponse.json(
      { error: "Gagal memuat pratinjau dokumen." },
      { status: 500 }
    );
  }
}
