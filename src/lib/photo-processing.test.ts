import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convertPhoto, isSupportedPhoto } from "./photo-processing";
import { imageHeaderType, normalizedDimensions, photoErrorMessage } from "./photo-rules";

const { decodeHeif, bitmap, decodeImage, drawImage, putImageData, close, toBlob } = vi.hoisted(() => ({ decodeHeif: vi.fn(), bitmap: vi.fn(), decodeImage: vi.fn(), drawImage: vi.fn(), putImageData: vi.fn(), close: vi.fn(), toBlob: vi.fn() }));
vi.mock("./heif-decoder", () => ({ decodeHeif }));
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
const webp = Array.from("RIFF0000WEBP", c => c.charCodeAt(0));
describe("Modern iPhone photo uploads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    bitmap.mockReset().mockResolvedValue({ width: 1200, height: 800, close });
    decodeHeif.mockReset().mockResolvedValue({ width: 4000, height: 3000, data: new Uint8ClampedArray() });
    decodeImage.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal("createImageBitmap", bitmap);
    vi.stubGlobal("Image", class { src = ""; naturalWidth = 1200; naturalHeight = 800; decode = decodeImage; });
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:photo"), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ({ drawImage, putImageData, fillRect: vi.fn() }) as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback, type, quality) => {
      toBlob(type, quality); callback(new Blob(["normalized"], { type: "image/jpeg" }));
    });
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it("skips WASM for JPEG bytes with an HEIC filename", async () => {
    const result = await convertPhoto(photo("IMG_1001.HEIC", "image/jpeg", jpeg));
    expect(decodeHeif).not.toHaveBeenCalled(); expect(result.source.type).toBe("image/jpeg"); expect(result.width).toBe(1200);
  });
  it("normalizes PNG with a non-standard MIME type and HEIF filename to JPEG", async () => {
    const result = await convertPhoto(photo("IMG_1002.heif", "application/octet-stream", png));
    expect(decodeHeif).not.toHaveBeenCalled(); expect(result.source.type).toBe("image/jpeg");
  });
  it("tries native decode first for HEIC and closes the bitmap", async () => {
    const file = photo("IMG_1003.heic", "image/heic", heic);
    await convertPhoto(file); expect(bitmap).toHaveBeenCalledWith(file); expect(decodeHeif).not.toHaveBeenCalled(); expect(close).toHaveBeenCalledOnce();
  });
  it("falls back to WASM RGBA after native decode fails, including mislabeled HEIC", async () => {
    bitmap.mockRejectedValue(new Error("Native HEIC unsupported"));
    const file = photo("IMG_1003.jpg", "image/jpeg", heic);
    const result = await convertPhoto(file);
    expect(decodeHeif).toHaveBeenCalledWith(file); expect(putImageData).toHaveBeenCalledOnce();
    expect(result.width).toBe(2500); expect(result.height).toBe(1875);
    expect(bitmap.mock.invocationCallOrder[0]).toBeLessThan(decodeHeif.mock.invocationCallOrder[0] ?? Infinity);
  });
  it("normalizes WebP detected by header without a standard extension", async () => {
    const result = await convertPhoto(photo("IMG_1004", "application/octet-stream", webp));
    expect(result.source.type).toBe("image/jpeg"); expect(decodeHeif).not.toHaveBeenCalled();
  });
  it("downscales 48MP native images to a 2500px longest edge before drawing", async () => {
    bitmap.mockResolvedValue({ width: 8000, height: 6000, close });
    const result = await convertPhoto(photo("48mp.heic", "image/heic", heic), 90);
    expect(result.width).toBe(2500); expect(result.height).toBe(1875);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 2500, 1875);
    expect(toBlob).toHaveBeenCalledWith("image/jpeg", .9);
  });
  it("preserves portrait aspect ratio and never upscales small photos", () => {
    expect(normalizedDimensions(6000, 8000)).toEqual({ width: 1875, height: 2500 });
    expect(normalizedDimensions(1200, 800)).toEqual({ width: 1200, height: 800 });
  });
  it("retains exact native and WASM errors when both fail", async () => {
    bitmap.mockRejectedValue(new Error("The source image cannot be decoded."));
    decodeHeif.mockRejectedValue(new Error("Unsupported HEIF compression"));
    await expect(convertPhoto(photo("broken.heic", "", [0]))).rejects.toThrow("Native decode: The source image cannot be decoded. (libheif: Unsupported HEIF compression)");
  });
  it("uses the HTML image canvas fallback for standard files if bitmap is unavailable", async () => {
    bitmap.mockRejectedValue(new Error("Bitmap unavailable"));
    const result = await convertPhoto(photo("photo.png", "image/png", png));
    expect(decodeImage).toHaveBeenCalledOnce(); expect(result.source.type).toBe("image/jpeg"); expect(decodeHeif).not.toHaveBeenCalled();
  });
  it("accepts JPEG/PNG/WebP bytes or MIME without conventional extensions", async () => {
    expect(await isSupportedPhoto(photo("IMG_1006", "application/octet-stream", jpeg))).toBe(true);
    expect(await isSupportedPhoto(photo("IMG_1007", "image/png", [0]))).toBe(true);
    expect(await isSupportedPhoto(photo("IMG_1008", "application/octet-stream", webp))).toBe(true);
    expect(await isSupportedPhoto(photo("unsupported.txt", "text/plain", [0]))).toBe(false);
  });
  it("checks signatures and extracts plain decoder object messages", () => {
    expect(imageHeaderType(new Uint8Array(png))).toBe("image/png");
    expect(imageHeaderType(new Uint8Array(webp))).toBe("image/webp");
    expect(imageHeaderType(new Uint8Array([0x89, 0x50]))).toBeNull();
    expect(photoErrorMessage({ message: "Exact decoder failure", code: 7 })).toBe("Exact decoder failure");
  });
});
