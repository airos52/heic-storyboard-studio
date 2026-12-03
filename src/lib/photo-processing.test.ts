import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convertPhoto, isSupportedPhoto } from "./photo-processing";
import { imageHeaderType, photoErrorMessage } from "./photo-rules";

const { decoder, decodeImage } = vi.hoisted(() => ({ decoder: vi.fn(), decodeImage: vi.fn() }));
vi.mock("heic2any", () => ({ default: decoder }));
function photo(name: string, type: string, bytes: number[]) {
  const file = new File([new Uint8Array(bytes)], name, { type });
  const slice = file.slice.bind(file);
  vi.spyOn(file, "slice").mockImplementation((start, end, mime) => {
    const blob = slice(start, end, mime);
    Object.defineProperty(blob, "arrayBuffer", { value: async () => new Uint8Array(bytes.slice(start ?? 0, end ?? bytes.length)).buffer });
    return blob;
  });
  return file;
}
const jpeg = [0xff, 0xd8, 0xff, 0xe0];
const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const heic = [0, 0, 0, 24, ...Array.from("ftypheic", c => c.charCodeAt(0)), 0, 0, 0, 0];
describe("iPhone photo uploads", () => {
  beforeEach(() => {
    decoder.mockReset(); decodeImage.mockReset(); decodeImage.mockResolvedValue(undefined);
    vi.stubGlobal("Image", class { src = ""; naturalWidth = 1200; naturalHeight = 800; decode = decodeImage; });
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:photo"), revokeObjectURL: vi.fn() });
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it("skips HEIC decoding for JPEG bytes with an HEIC filename", async () => {
    const result = await convertPhoto(photo("IMG_1001.HEIC", "image/jpeg", jpeg));
    expect(decoder).not.toHaveBeenCalled(); expect(result.source.type).toBe("image/jpeg"); expect(result.width).toBe(1200);
  });
  it("uses PNG headers despite a non-standard MIME type and HEIF filename", async () => {
    const result = await convertPhoto(photo("IMG_1002.heif", "application/octet-stream", png));
    expect(decoder).not.toHaveBeenCalled(); expect(result.source.type).toBe("image/png");
  });
  it("recognizes real HEIC bytes even with a JPEG filename and MIME type", async () => {
    decoder.mockResolvedValue(new Blob(["jpeg"], { type: "image/jpeg" }));
    await convertPhoto(photo("IMG_1003.jpg", "image/jpeg", heic)); expect(decoder).toHaveBeenCalledOnce();
  });
  it("decodes a HEIF MIME type without a standard extension", async () => {
    decoder.mockResolvedValue(new Blob(["jpeg"], { type: "image/jpeg" }));
    await convertPhoto(photo("IMG_1004", "image/heif", [0])); expect(decoder).toHaveBeenCalledOnce();
  });
  it("loads the original when heic2any reports an already-readable image", async () => {
    decoder.mockRejectedValue({ code: 1, message: "Image is already browser readable" });
    const file = photo("IMG_1005.heic", "", [0]);
    const result = await convertPhoto(file); expect(result.source).toBe(file); expect(result.height).toBe(800);
  });
  it("retains exact decoder and browser errors when both fail", async () => {
    decoder.mockRejectedValue({ code: 2, message: "ERR_LIBHEIF format not supported" });
    decodeImage.mockRejectedValue(new Error("The source image cannot be decoded."));
    await expect(convertPhoto(photo("broken.heic", "", [0]))).rejects.toThrow("ERR_LIBHEIF format not supported (Browser fallback: The source image cannot be decoded.)");
  });
  it("accepts image bytes or MIME types without conventional extensions", async () => {
    expect(await isSupportedPhoto(photo("IMG_1006", "application/octet-stream", jpeg))).toBe(true);
    expect(await isSupportedPhoto(photo("IMG_1007", "image/png", [0]))).toBe(true);
    expect(await isSupportedPhoto(photo("unsupported.txt", "text/plain", [0]))).toBe(false);
  });
  it("checks full PNG signatures and extracts plain decoder object messages", () => {
    expect(imageHeaderType(new Uint8Array(png))).toBe("image/png");
    expect(imageHeaderType(new Uint8Array([0x89, 0x50]))).toBeNull();
    expect(photoErrorMessage({ message: "Exact decoder failure", code: 7 })).toBe("Exact decoder failure");
  });
});