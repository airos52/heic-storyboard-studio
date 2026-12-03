export type LayoutMode = "caption" | "side";
export type PageSize = "letter" | "a4" | "auto";
export type Orientation = "auto" | "portrait" | "landscape";
export interface DocumentSettings {
  title: string;
  quality: number;
  layout: LayoutMode;
  pageSize: PageSize;
  orientation: Orientation;
}
export const DEFAULT_SETTINGS: DocumentSettings = {
  title: "", quality: 85, layout: "caption", pageSize: "letter", orientation: "auto",
};
export function changeLayout(settings: DocumentSettings, layout: LayoutMode): DocumentSettings {
  return { ...settings, layout, orientation: layout === "side" ? "landscape" : "auto" };
}
export function jpegQuality(value: number) { return Math.max(50, Math.min(100, value)) / 100; }
export function isSupportedFile(name: string, type = "") {
  return /\.(heic|heif|jpg|jpeg|png|webp)$/i.test(name) || /^image\/(jpeg|jpg|png|webp|heic|heif)(-sequence)?$/i.test(type);
}
export function normalizedDimensions(width: number, height: number) {
  if (width <= 0 || height <= 0) throw new Error("Invalid image dimensions.");
  const scale = Math.min(1, 2500 / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
export function imageHeaderType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | "image/heic" | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((value, index) => bytes[index] === value)) return "image/png";
  const text = String.fromCharCode(...bytes);
  if (text.slice(0, 4) === "RIFF" && text.slice(8, 12) === "WEBP") return "image/webp";
  if (text.slice(4, 8) === "ftyp") {
    const brands = [text.slice(8, 12)];
    for (let offset = 16; offset + 4 <= bytes.length; offset += 4) brands.push(text.slice(offset, offset + 4));
    if (brands.some(brand => ["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"].includes(brand))) return "image/heic";
  }
  return null;
}
export function photoErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
  return "Unknown image conversion error";
}
export function exportFilename(title: string, extension: "pdf" | "zip") {
  const base = title.trim().replace(/\.(pdf|zip)$/i, "").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").trim();
  return `${base || "Photos"}.${extension}`;
}
export function getPageDimensions(settings: DocumentSettings, imageWidth: number, imageHeight: number) {
  const portrait: [number, number] = settings.pageSize === "a4" ? [210, 297] : [215.9, 279.4];
  let width = portrait[0];
  let height = portrait[1];
  if (settings.pageSize === "auto") {
    const scale = Math.min(0.264583, 5000 / Math.max(imageWidth, imageHeight));
    width = Math.max(50, imageWidth * scale + 24);
    height = Math.max(50, imageHeight * scale + 24);
    if (settings.layout === "side") width *= 2;
  }
  const landscape = settings.orientation === "landscape" || (settings.orientation === "auto" && (settings.layout === "side" || imageWidth > imageHeight));
  if ((landscape && width < height) || (!landscape && width > height)) [width, height] = [height, width];
  return { width, height, orientation: landscape ? "landscape" as const : "portrait" as const };
}
export function containImage(width: number, height: number, boxWidth: number, boxHeight: number) {
  const scale = Math.min(boxWidth / width, boxHeight / height);
  return { width: width * scale, height: height * scale };
}