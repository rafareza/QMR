import path from "node:path";
import fs from "node:fs/promises";
import { createCanvas } from "@napi-rs/canvas";
import {
  getDocument,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import { query } from "@/lib/db";

export interface PdfPageSize {
  width: number;
  height: number;
}

interface CachedPdfDocument {
  signature: string;
  loadingTask: PDFDocumentLoadingTask;
  document: PDFDocumentProxy;
  pages: PdfPageSize[];
}

interface CachedPageImage {
  buffer: Buffer;
  width: number;
  height: number;
}

const globalForPdfPreview = globalThis as unknown as {
  pdfPreviewDocuments?: Map<number, CachedPdfDocument>;
  pdfPreviewPending?: Map<string, Promise<CachedPdfDocument>>;
  pdfPreviewImages?: Map<string, CachedPageImage>;
};

const documents =
  globalForPdfPreview.pdfPreviewDocuments ?? new Map<number, CachedPdfDocument>();
const pending =
  globalForPdfPreview.pdfPreviewPending ?? new Map<string, Promise<CachedPdfDocument>>();
const images =
  globalForPdfPreview.pdfPreviewImages ?? new Map<string, CachedPageImage>();

globalForPdfPreview.pdfPreviewDocuments = documents;
globalForPdfPreview.pdfPreviewPending = pending;
globalForPdfPreview.pdfPreviewImages = images;

const MAX_CACHED_IMAGES = 80;
const MIN_RENDER_WIDTH = 400;
const MAX_RENDER_WIDTH = 2000;

async function findSopFile(sopId: number) {
  try {
    const result = await query<{ path_file: string }>(
      "SELECT path_file FROM sop WHERE id = $1 AND dihapus_pada IS NULL",
      [sopId]
    );

    if (result.rows.length === 0 || !result.rows[0].path_file) return null;

    const rawPath = result.rows[0].path_file.replace(/^\/+/, "");
    const filePath = path.join(process.cwd(), "public", rawPath);
    const stat = await fs.stat(filePath);

    if (!stat.isFile()) return null;

    return {
      filePath,
      signature: `${stat.mtimeMs}:${stat.size}`,
    };
  } catch (err) {
    console.warn(`File fisik untuk SOP id ${sopId} tidak ditemukan di disk:`, err);
    return null;
  }
}

async function loadPdfDocument(
  filePath: string,
  signature: string
): Promise<CachedPdfDocument> {
  const data = new Uint8Array(await fs.readFile(filePath));
  const pdfRoot = path.join(process.cwd(), "node_modules", "pdfjs-dist");
  const toFactoryUrl = (directory: string) =>
    path.join(pdfRoot, directory).split(path.sep).join("/") + "/";

  const loadingTask = getDocument({
    data,
    useSystemFonts: true,
    cMapUrl: toFactoryUrl("cmaps"),
    cMapPacked: true,
    standardFontDataUrl: toFactoryUrl("standard_fonts"),
  });

  const document = await loadingTask.promise;
  const pages: PdfPageSize[] = [];

  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1 });
    pages.push({ width: viewport.width, height: viewport.height });
    page.cleanup();
  }

  return { signature, loadingTask, document, pages };
}

async function ensurePdfDocument(sopId: number) {
  const file = await findSopFile(sopId);
  if (!file) return null;

  const cached = documents.get(sopId);
  if (cached?.signature === file.signature) return cached;

  const pendingKey = `${sopId}:${file.signature}`;
  const existing = pending.get(pendingKey);
  if (existing) return existing;

  const loading = loadPdfDocument(file.filePath, file.signature)
    .then((loaded) => {
      if (cached && cached !== loaded) {
        void cached.loadingTask.destroy();
      }
      documents.set(sopId, loaded);
      return loaded;
    })
    .finally(() => {
      pending.delete(pendingKey);
    });

  pending.set(pendingKey, loading);
  return loading;
}

export async function getPdfPreviewMeta(sopId: number) {
  const pdf = await ensurePdfDocument(sopId);
  if (!pdf) return null;

  return {
    numPages: pdf.pages.length,
    pages: pdf.pages,
  };
}

export async function renderPdfPreviewPage(
  sopId: number,
  pageNumber: number,
  requestedWidth: number
) {
  const pdf = await ensurePdfDocument(sopId);
  if (!pdf) return null;
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pdf.pages.length) {
    return null;
  }

  const width = Math.min(
    MAX_RENDER_WIDTH,
    Math.max(MIN_RENDER_WIDTH, Math.round(requestedWidth))
  );
  const cacheKey = `${sopId}:${pdf.signature}:${pageNumber}:${width}`;
  const cachedImage = images.get(cacheKey);

  if (cachedImage) {
    // Segarkan urutan LRU.
    images.delete(cacheKey);
    images.set(cacheKey, cachedImage);
    return cachedImage;
  }

  const page = await pdf.document.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / baseViewport.width });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));

  await page.render({
    canvas: canvas as unknown as HTMLCanvasElement,
    viewport,
  }).promise;

  const buffer = canvas.toBuffer("image/png");
  page.cleanup();

  const image: CachedPageImage = {
    buffer,
    width: Math.ceil(viewport.width),
    height: Math.ceil(viewport.height),
  };

  if (images.size >= MAX_CACHED_IMAGES) {
    const oldestKey = images.keys().next().value;
    if (oldestKey !== undefined) images.delete(oldestKey);
  }
  images.set(cacheKey, image);

  return image;
}
