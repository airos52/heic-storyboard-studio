import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, changeLayout, containImage, exportFilename, getPageDimensions, isSupportedFile, jpegQuality } from "./photo-rules";

describe("Photo conversion rules", () => {
  it("defaults JPEG quality to 85%", () => { expect(DEFAULT_SETTINGS.quality).toBe(85); expect(jpegQuality(DEFAULT_SETTINGS.quality)).toBe(.85); });
  it("bounds JPEG quality between 50% and 100%", () => { expect(jpegQuality(20)).toBe(.5); expect(jpegQuality(150)).toBe(1); });
  it("defaults side-by-side pages to landscape", () => { expect(changeLayout(DEFAULT_SETTINGS, "side").orientation).toBe("landscape"); });
  it("uses Letter dimensions of 8.5 by 11 inches", () => { const page = getPageDimensions({ ...DEFAULT_SETTINGS, orientation: "portrait" }, 100, 100); expect(page.width).toBe(215.9); expect(page.height).toBe(279.4); });
  it("supports A4 dimensions", () => { expect(getPageDimensions({ ...DEFAULT_SETTINGS, pageSize: "a4", orientation: "portrait" }, 100, 100)).toEqual({ width: 210, height: 297, orientation: "portrait" }); });
  it("fits auto pages to individual image proportions", () => { const page = getPageDimensions({ ...DEFAULT_SETTINGS, pageSize: "auto" }, 1200, 600); expect(page.width).toBeCloseTo(341.4996); expect(page.height).toBeCloseTo(182.7498); });
  it("auto orientation follows the image shape", () => { expect(getPageDimensions(DEFAULT_SETTINGS, 1200, 600).orientation).toBe("landscape"); expect(getPageDimensions(DEFAULT_SETTINGS, 600, 1200).orientation).toBe("portrait"); });
  it("accepts the specified photo formats and rejects unsupported files", () => { for (const name of ["photo.HEIC", "photo.heif", "photo.jpg", "photo.png"]) expect(isSupportedFile(name)).toBe(true); expect(isSupportedFile("document.pdf")).toBe(false); });
  it("uses the optional title as the downloaded filename", () => { expect(exportFilename("Project Report.pdf", "pdf")).toBe("Project Report.pdf"); expect(exportFilename("", "pdf")).toBe("Photos.pdf"); });
  it("fits images without stretching or cropping", () => { expect(containImage(1200, 600, 100, 100)).toEqual({ width: 100, height: 50 }); });
});