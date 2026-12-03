import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decodeHeif } from "./heif-decoder";

const { decode, freeContext, displayPrimary, freePrimary, freeOther } = vi.hoisted(() => ({ decode: vi.fn(), freeContext: vi.fn(), displayPrimary: vi.fn(), freePrimary: vi.fn(), freeOther: vi.fn() }));
vi.mock("libheif-js/libheif-wasm/libheif-bundle.mjs", () => ({
  default: async () => ({
    HeifDecoder: class { decoder: number | null = 42; decode = decode; },
    heif_context_free: freeContext,
  }),
}));
describe("WASM HEIF primary image and cleanup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("ImageData", class { constructor(public width: number, public height: number) {} });
    displayPrimary.mockImplementation((data: ImageData, callback: (data: ImageData | null) => void) => callback(data));
    decode.mockReturnValue([
      { is_primary: () => false, get_width: () => 100, get_height: () => 100, display: vi.fn(), free: freeOther },
      { is_primary: () => true, get_width: () => 1024, get_height: () => 768, display: displayPrimary, free: freePrimary },
    ]);
  });
  afterEach(() => vi.unstubAllGlobals());
  const blob = { arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer } as Blob;
  it("reads the file buffer and displays the primary image instead of a secondary image", async () => {
    const pixels = await decodeHeif(blob);
    expect(decode).toHaveBeenCalledWith(new Uint8Array([1, 2, 3]));
    expect(pixels.width).toBe(1024); expect(pixels.height).toBe(768);
    expect(displayPrimary).toHaveBeenCalledOnce();
  });
  it("releases every image handle and the context after decoding", async () => {
    await decodeHeif(blob);
    expect(freeOther).toHaveBeenCalledOnce(); expect(freePrimary).toHaveBeenCalledOnce(); expect(freeContext).toHaveBeenCalledWith(42);
  });
  it("releases allocations even when RGBA display fails", async () => {
    displayPrimary.mockImplementation((_data: ImageData, callback: (data: ImageData | null) => void) => callback(null));
    await expect(decodeHeif(blob)).rejects.toThrow("libheif could not decode this image's RGBA pixels.");
    expect(freePrimary).toHaveBeenCalledOnce(); expect(freeContext).toHaveBeenCalledWith(42);
  });
  it("reports invalid HEIF containers and frees the context", async () => {
    decode.mockReturnValue([]);
    await expect(decodeHeif(blob)).rejects.toThrow("libheif could not parse a supported image");
    expect(freeContext).toHaveBeenCalledWith(42);
  });
});