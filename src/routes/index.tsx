import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { ArrowUpRight, Check, FileImage, Images, Layers2, LockKeyhole, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast, Toaster } from "sonner";
import { Button } from "@/components/ui/button";
import { PhotoCard } from "@/components/photo-card";
import { DocumentSettingsPanel } from "@/components/document-settings";
import { DEFAULT_SETTINGS, photoErrorMessage } from "@/lib/photo-rules";
import { convertPhoto, downloadJpeg, downloadPdf, downloadZip, isSupportedPhoto, type Photo } from "@/lib/photo-processing";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "HEIC to JPEG or PDF — Private Photo Converter" },
    { name: "description", content: "Convert HEIC and HEIF photos into JPEGs, arrange images with captions, and download a PDF. All processing stays privately on your device." },
    { property: "og:title", content: "HEIC to JPEG or PDF — Private Photo Converter" },
    { property: "og:description", content: "Your photos, beautifully organized. Convert and export JPEGs or PDFs entirely on your device." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Index,
});

function Index() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [over, setOver] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "zip" | "jpeg" | null>(null);
  const [progress, setProgress] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const liveUrls = useRef(new Set<string>());
  const mounted = useRef(true);
  const dragDepth = useRef(0);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  useEffect(() => {
    mounted.current = true;
    const urls = liveUrls.current;
    return () => { mounted.current = false; urls.forEach(url => URL.revokeObjectURL(url)); urls.clear(); };
  }, []);
  const ready = photos.filter(photo => photo.status === "ready");
  const loading = photos.some(photo => photo.status === "loading");
  const busy = Boolean(exporting);

  async function addFiles(files: File[]) {
    const checked = await Promise.all(files.map(async file => {
      try {
        if (await isSupportedPhoto(file)) return file;
        toast.error(`“${file.name}” isn't supported. Choose a HEIC, HEIF, JPG, PNG, or WebP file.`);
      } catch (error) {
        toast.error(`Couldn't read “${file.name}”: ${photoErrorMessage(error)}`);
      }
      return null;
    }));
    const accepted = checked.filter((file): file is File => file !== null);
    const pending: Photo[] = accepted.map(file => ({ id: crypto.randomUUID(), name: file.name, source: null, url: "", width: 0, height: 0, description: "", status: "loading" }));
    setPhotos(current => [...current, ...pending]);
    // A bounded queue avoids overwhelming mobile memory during large HEIC batches.
    let next = 0;
    async function worker() {
      while (next < accepted.length) {
        const position = next++;
        const file = accepted[position];
        const pendingPhoto = pending[position];
        if (!file || !pendingPhoto) continue;
        try {
          const converted = await convertPhoto(file, settings.quality);
          if (!mounted.current) { URL.revokeObjectURL(converted.url); continue; }
          liveUrls.current.add(converted.url);
          setPhotos(current => {
            if (!current.some(photo => photo.id === pendingPhoto.id)) {
              URL.revokeObjectURL(converted.url); liveUrls.current.delete(converted.url); return current;
            }
            return current.map(photo => photo.id === pendingPhoto.id ? { ...photo, ...converted, status: "ready" } : photo);
          });
        } catch (error) {
          if (!mounted.current) continue;
          const message = photoErrorMessage(error);
          toast.error(`Couldn't read “${file.name}”: ${message}`);
          setPhotos(current => current.map(photo => photo.id === pendingPhoto.id ? { ...photo, status: "error", error: message } : photo));
        }
      }
    }
    await worker();
  }
  function removePhoto(id: string) {
    const photo = photos.find(item => item.id === id);
    if (photo?.url) { URL.revokeObjectURL(photo.url); liveUrls.current.delete(photo.url); }
    setPhotos(current => current.filter(item => item.id !== id));
  }
  function clearPhotos() {
    liveUrls.current.forEach(url => URL.revokeObjectURL(url)); liveUrls.current.clear(); setPhotos([]);
  }
  function movePhoto(id: string, offset: number) {
    setPhotos(current => { const index = current.findIndex(photo => photo.id === id); return arrayMove(current, index, index + offset); });
  }
  function reorder(event: DragEndEvent) {
    if (!event.over || event.active.id === event.over.id) return;
    const target = event.over.id;
    setPhotos(current => arrayMove(current, current.findIndex(photo => photo.id === event.active.id), current.findIndex(photo => photo.id === target)));
  }
  async function runExport(type: "pdf" | "zip" | "jpeg", photo?: Photo) {
    if (busy || !ready.length) return;
    setExporting(type); setProgress(0);
    try {
      if (type === "pdf") await downloadPdf(ready, settings, setProgress);
      if (type === "zip") await downloadZip(ready, settings, setProgress);
      if (type === "jpeg" && photo) await downloadJpeg(photo, settings.quality);
      toast.success(type === "pdf" ? "Your PDF is ready." : type === "zip" ? "Your JPEG collection is ready." : "Your JPEG is ready.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Export failed. Please try again."); }
    finally { setExporting(null); }
  }
  function dropFiles(event: DragEvent) {
    event.preventDefault(); dragDepth.current = 0; setOver(false);
    if (!busy) void addFiles(Array.from(event.dataTransfer.files));
  }
  return (
    <div className="min-h-screen">
      <Toaster position="bottom-right" richColors />
      <header className="app-header border-b border-border bg-card">
        <div className="mx-auto flex h-full max-w-[1320px] items-center justify-between gap-4 px-5 md:px-12">
          <div className="flex min-w-0 items-center gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Layers2 className="size-6" strokeWidth={1.7} /></span><span className="text-sm font-bold sm:text-base">HEIC to JPEG or PDF<span className="mt-0.5 block text-[10px] font-normal text-muted-foreground">A simpler home for your photos.</span></span></div>
          <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-success-soft px-3 py-1.5 text-[11px] font-medium text-success"><ShieldCheck className="size-3.5" /><span className="hidden sm:inline">Private by design</span><span className="sm:hidden">Private</span></span>
        </div>
      </header>
      <main className="workspace">
        <div className="mb-8 flex items-start justify-between gap-4">
          <div><div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground"><span className="h-px w-5 bg-primary" /> Your workspace</div><h1 className="text-3xl font-semibold sm:text-4xl">Photos, meet PDF.</h1><p className="mt-3 text-sm text-muted-foreground">Your favorite moments. All in one place.</p></div>
          <span className="mt-10 hidden items-center gap-1.5 text-[11px] text-muted-foreground lg:flex"><span className="size-1.5 rounded-full bg-success" /> No uploads. No account. Just your photos.</span>
        </div>
        <div className="workspace-columns">
          <section className="min-w-0" aria-label="Photo workspace">
            <input ref={fileInput} className="hidden" type="file" multiple accept=".heic,.heif,.jpg,.jpeg,.png,.webp,image/heic,image/heif,image/jpeg,image/png,image/webp" aria-label="Upload photos" onChange={e => { if (e.target.files) void addFiles(Array.from(e.target.files)); e.target.value = ""; }} disabled={busy} />
            <div className={`upload-zone flex flex-col items-center justify-center rounded-lg px-5 py-7 text-center ${over ? "is-over" : ""} ${photos.length ? "has-photos" : ""}`} onDragOver={e => e.preventDefault()} onDragEnter={e => { e.preventDefault(); dragDepth.current++; setOver(true); }} onDragLeave={() => { dragDepth.current--; if (dragDepth.current <= 0) setOver(false); }} onDrop={dropFiles}>
              {!photos.length && <div className="upload-art" aria-hidden="true"><span className="upload-sheet back"><FileImage className="size-7 text-muted-foreground" strokeWidth={1.3} /></span><span className="upload-sheet front"><FileImage className="size-8" strokeWidth={1.3} /></span><span className="upload-add"><Plus className="size-4" /></span></div>}
              <h2 className="text-base font-semibold">{over ? "Drop your photos here" : photos.length ? "Make room for more moments" : "Drop your photos here"}</h2>
              <p className="mb-5 mt-1.5 text-xs text-muted-foreground">or pick a few from your device</p>
              <Button variant="outline" className="h-10 border-border px-5 text-xs" disabled={busy} onClick={() => fileInput.current?.click()}><Plus className="size-4" /> {photos.length ? "Add more photos" : "Choose photos"}<ArrowUpRight className="ml-2 size-3.5 text-muted-foreground" /></Button>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[10px] text-muted-foreground"><span>HEIC</span><span className="text-border">/</span><span>HEIF</span><span className="text-border">/</span><span>JPG</span><span className="text-border">/</span><span>PNG</span><span className="text-border">/</span><span>WebP</span><span className="mx-1 text-border">·</span><span>Multiple files welcome</span></div>
            </div>
            <div className="mb-4 mt-7 flex items-center justify-between gap-3"><div className="flex items-center gap-2.5"><Images className="size-4 text-muted-foreground" /><h2 className="text-sm font-semibold">Your photo collection</h2><span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">{photos.length}</span></div><Button variant="ghost" size="sm" className="text-[11px] text-muted-foreground" disabled={!photos.length || busy} onClick={clearPhotos}><Trash2 className="size-3" /> Clear all</Button></div>
            {!photos.length ? <div className="empty-collection rounded-lg border border-border/70 bg-canvas/60"><div className="empty-tiles" aria-hidden="true"><span><FileImage className="size-5" strokeWidth={1} /></span><span><FileImage className="size-5" strokeWidth={1} /></span><span><FileImage className="size-5" strokeWidth={1} /></span></div><p className="text-xs font-medium text-muted-foreground">A blank canvas, for now.</p><p className="mt-1.5 text-[11px] text-muted-foreground">Your photos will feel right at home here.</p></div> : <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorder}><SortableContext items={photos.map(photo => photo.id)} strategy={rectSortingStrategy}><div className="photo-grid">{photos.map((photo, index) => <PhotoCard key={photo.id} photo={photo} index={index} total={photos.length} busy={busy} onRemove={() => removePhoto(photo.id)} onDescription={description => setPhotos(current => current.map(item => item.id === photo.id ? { ...item, description } : item))} onMove={offset => movePhoto(photo.id, offset)} onDownload={() => void runExport("jpeg", photo)} />)}</div></SortableContext></DndContext>}
            <div className="privacy-note mt-5 flex items-start gap-3 rounded-md px-4 py-3.5"><LockKeyhole className="mt-0.5 size-4 shrink-0" /><p className="text-[11px] leading-relaxed"><strong className="font-semibold">100% Private:</strong> Files are converted locally on your device and never uploaded to a server.</p></div>
            <div className="sr-only" aria-live="polite">{loading ? "Converting photos" : `${ready.length} photos ready`}</div>
          </section>
          <DocumentSettingsPanel settings={settings} onChange={setSettings} count={ready.length} disabled={!ready.length || loading || busy} exporting={exporting} progress={progress} onPdf={() => void runExport("pdf")} onZip={() => void runExport("zip")} />
        </div>
      </main>
      <footer className="app-footer flex flex-wrap items-center justify-between gap-3 text-[10px] text-muted-foreground"><span className="flex items-center gap-1.5"><Layers2 className="size-3.5" /> HEIC to JPEG or PDF</span><span className="flex items-center gap-1.5"><Check className="size-3 text-success" /> Made for your photos. Not your data.</span></footer>
    </div>
  );
}
