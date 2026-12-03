declare module "libheif-js/libheif-wasm/libheif-bundle.mjs" {
  export interface HeifImage {
    get_width(): number;
    get_height(): number;
    is_primary(): boolean;
    display(data: ImageData, callback: (data: ImageData | null) => void): void;
    free(): void;
  }
  export interface HeifDecoder {
    decoder: number | null;
    decode(data: Uint8Array): HeifImage[];
  }
  export interface LibHeif {
    HeifDecoder: new () => HeifDecoder;
    heif_context_free(context: number): void;
  }
  export default function initialize(): Promise<LibHeif>;
}