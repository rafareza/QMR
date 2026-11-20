import { notFound } from "next/navigation";
import PreviewViewer from "./PreviewViewer";

export const instant = false;

export default async function SopPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sopId = Number.parseInt(id, 10);

  if (!Number.isInteger(sopId) || sopId <= 0) {
    notFound();
  }

  return <PreviewViewer sopId={sopId} />;
}
