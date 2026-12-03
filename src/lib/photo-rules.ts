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
export function isSupportedFile(name: string) { return /\.(heic|heif|jpg|jpeg|png)$/i.test(name); }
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