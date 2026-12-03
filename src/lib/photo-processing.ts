import { containImage, exportFilename, getPageDimensions, imageHeaderType, isSupportedFile, jpegQuality, photoErrorMessage, type DocumentSettings } from "./photo-rules";

export interface Photo {
  id: string;
  name: string;
  source: Blob | null;
  url: string;
  width: number;
  height: number;
  description: string;
  status: "loading" | "ready" | "error";
  error?: string;
}

async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally { URL.revokeObjectURL(url); }
}

async function readImageHeader(file: File) {
  return imageHeaderType(new Uint8Array(await file.slice(0, 64).arrayBuffer()));
}
export async function isSupportedPhoto(file: File) {
  return isSupportedFile(file.name, file.type) || (await readImageHeader(file)) !== null;
}
export async function convertPhoto(file: File) {
  let source: Blob = file;
  const headerType = await readImageHeader(file);
  // Actual bytes take precedence over filenames and unreliable device MIME types.
  const type = headerType || file.type.toLowerCase();
  const browserReadable = type === "image/jpeg" || type === "image/jpg" || type === "image/png";
  if (browserReadable) {
    source = file.slice(0, file.size, type === "image/jpg" ? "image/jpeg" : type);
  } else if (headerType === "image/heic" || /^image\/(heic|heif)(-sequence)?$/i.test(file.type) || /\.(heic|heif)$/i.test(file.name)) {
    try {
      const { default: heic2any } = await import("heic2any");
      const decoded = await heic2any({ blob: file, toType: "image/jpeg", quality: 1 });
      const first = Array.isArray(decoded) ? decoded[0] : decoded;
      if (!first) throw new Error("This photo could not be decoded.");
      source = first;
    } catch (decoderError) {
      // Safari may already decode the original, even when heic2any cannot.
      try {
        const image = await loadImage(file);
        return { source: file, url: URL.createObjectURL(file), width: image.naturalWidth, height: image.naturalHeight };
      } catch (browserError) {
        throw new Error(`${photoErrorMessage(decoderError)} (Browser fallback: ${photoErrorMessage(browserError)})`);
      }
    }
  }
  const image = await loadImage(source);
  return { source, url: URL.createObjectURL(source), width: image.naturalWidth, height: image.naturalHeight };
}

export async function encodeJpeg(photo: Photo, quality: number) {
  if (!photo.source) throw new Error("This photo is not ready yet.");
  const image = await loadImage(photo.source);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not process this image.");
  // JPEG has no alpha; flatten transparent PNG pixels onto paper white.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("JPEG conversion failed.")), "image/jpeg", jpegQuality(quality));
  });
}
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
export function jpegName(name: string) { return name.replace(/\.[^.]+$/, "") + ".jpg"; }
export async function downloadJpeg(photo: Photo, quality: number) {
  saveBlob(await encodeJpeg(photo, quality), jpegName(photo.name));
}
export async function downloadZip(photos: Photo[], settings: DocumentSettings, progress: (value: number) => void) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const [index, photo] of photos.entries()) {
    zip.file(`${String(index + 1).padStart(2, "0")}-${jpegName(photo.name)}`, await encodeJpeg(photo, settings.quality));
    progress(index + 1);
  }
  saveBlob(await zip.generateAsync({ type: "blob" }), exportFilename(settings.title, "zip"));
}
export async function downloadPdf(photos: Photo[], settings: DocumentSettings, progress: (value: number) => void) {
  const { jsPDF } = await import("jspdf");
  let doc: InstanceType<typeof jsPDF> | undefined;
  for (const [index, photo] of photos.entries()) {
    const page = getPageDimensions(settings, photo.width, photo.height);
    if (!doc) {
      doc = new jsPDF({ orientation: page.orientation, unit: "mm", format: [page.width, page.height], compress: true });
      doc.setProperties({ title: settings.title.replace(/\.pdf$/i, "") || "Photos", creator: "HEIC to JPEG or PDF" });
    } else doc.addPage([page.width, page.height], page.orientation);
    const margin = 12;
    const contentWidth = page.width - margin * 2;
    const contentHeight = page.height - margin * 2;
    const hasNotes = Boolean(photo.description.trim());
    const side = settings.layout === "side";
    const textWidth = side ? (contentWidth - 10) / 2 : contentWidth;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    const lines: string[] = hasNotes ? doc.splitTextToSize(photo.description.trim(), textWidth) : [];
    const lineHeight = 5.2;
    const captionHeight = Math.min(lines.length * lineHeight + 8, contentHeight * .35);
    const boxWidth = side ? (contentWidth - 10) / 2 : contentWidth;
    const boxHeight = side ? contentHeight : contentHeight - (hasNotes ? captionHeight : 0);
    const fitted = containImage(photo.width, photo.height, boxWidth, boxHeight);
    const jpeg = await encodeJpeg(photo, settings.quality);
    doc.addImage(new Uint8Array(await jpeg.arrayBuffer()), "JPEG", margin + (boxWidth - fitted.width) / 2, margin + (boxHeight - fitted.height) / 2, fitted.width, fitted.height);
    if (hasNotes) {
      const textX = side ? margin + boxWidth + 10 : margin;
      const textY = side ? margin + 4 : margin + boxHeight + 7;
      const availableLines = Math.max(1, Math.floor((page.height - margin - textY) / lineHeight));
      doc.text(lines.slice(0, availableLines), textX, textY, { lineHeightFactor: 1.34 });
      let offset = availableLines;
      while (offset < lines.length) {
        doc.addPage([page.width, page.height], page.orientation);
        const perPage = Math.max(1, Math.floor((contentHeight - 4) / lineHeight));
        // Retain original line boundaries; continuation pages prevent clipping long notes.
        doc.text(lines.slice(offset, offset + perPage), margin, margin + 4, { lineHeightFactor: 1.34 });
        offset += perPage;
      }
    }
    progress(index + 1);
  }
  if (doc) doc.save(exportFilename(settings.title, "pdf"));
}