import type { HeifImage, LibHeif } from "libheif-js/libheif-wasm/libheif-bundle.mjs";

let modulePromise: Promise<LibHeif> | undefined;
function getDecoderModule() {
  modulePromise ??= import("libheif-js/libheif-wasm/libheif-bundle.mjs")
    .then(({ default: initialize }) => initialize())
    .catch(error => { modulePromise = undefined; throw error; });
  return modulePromise;
}

export async function decodeHeif(file: Blob): Promise<ImageData> {
  const libheif = await getDecoderModule();
  const decoder = new libheif.HeifDecoder();
  let images: HeifImage[] = [];
  try {
    images = decoder.decode(new Uint8Array(await file.arrayBuffer()));
    const image = images.find(candidate => candidate.is_primary()) || images[0];
    if (!image) throw new Error("libheif could not parse a supported image from this HEIC/HEIF file.");
    const width = image.get_width();
    const height = image.get_height();
    if (width <= 0 || height <= 0) throw new Error("libheif returned invalid image dimensions.");
    const pixels = new ImageData(width, height);
    return await new Promise<ImageData>((resolve, reject) => {
      image.display(pixels, data => data ? resolve(data) : reject(new Error("libheif could not decode this image's RGBA pixels.")));
    });
  } finally {
    images.forEach(image => image.free());
    if (decoder.decoder !== null) {
      libheif.heif_context_free(decoder.decoder);
      decoder.decoder = null;
    }
  }
}