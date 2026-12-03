import { ArrowDownToLine, ChevronDown, FileText, Image, LoaderCircle, LockKeyhole, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { changeLayout, type DocumentSettings, type Orientation, type PageSize } from "@/lib/photo-rules";

interface SettingsProps {
  settings: DocumentSettings;
  onChange: (settings: DocumentSettings) => void;
  count: number;
  disabled: boolean;
  exporting: "pdf" | "zip" | "jpeg" | null;
  progress: number;
  onPdf: () => void;
  onZip: () => void;
}
export function DocumentSettingsPanel({ settings, onChange, count, disabled, exporting, progress, onPdf, onZip }: SettingsProps) {
  return (
    <aside className="overflow-hidden rounded-lg border border-border bg-card shadow-soft">
      <div className="flex items-center gap-2.5 border-b border-border px-5 py-4"><Settings2 className="size-4 text-muted-foreground" /><h2 className="text-sm font-semibold">Document settings</h2></div>
      <fieldset disabled={Boolean(exporting)} className="space-y-6 px-5 py-5">
        <div>
          <label htmlFor="pdf-title" className="mb-2 flex items-center justify-between text-xs font-semibold">PDF title <span className="font-normal text-muted-foreground">Optional</span></label>
          <input id="pdf-title" className="setting-input" placeholder="My photo collection" value={settings.title} onChange={e => onChange({ ...settings, title: e.target.value })} />
        </div>
        <div>
          <p className="mb-2.5 text-xs font-semibold">Page layout</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="layout-choice" data-selected={settings.layout === "caption"} aria-pressed={settings.layout === "caption"} onClick={() => onChange(changeLayout(settings, "caption"))}>
              <span aria-hidden="true" className="layout-paper caption"><span className="layout-photo"><Image className="size-3" /></span><span className="layout-lines"><i /></span></span>
              <span>Image + caption</span>
            </Button>
            <Button variant="outline" className="layout-choice" data-selected={settings.layout === "side"} aria-pressed={settings.layout === "side"} onClick={() => onChange(changeLayout(settings, "side"))}>
              <span aria-hidden="true" className="layout-paper side"><span className="layout-photo"><Image className="size-3" /></span><span className="layout-lines"><i /><i /><i /><i /></span></span>
              <span>Side-by-side</span>
            </Button>
          </div>
        </div>
        <div>
          <label className="mb-3 flex items-center justify-between text-xs font-semibold" htmlFor="jpeg-quality">JPEG quality <span className="rounded bg-muted px-2 py-1 font-medium tabular-nums">{settings.quality}%</span></label>
          <Slider id="jpeg-quality" aria-label="JPEG quality" min={50} max={100} step={1} value={[settings.quality]} onValueChange={values => { const quality = values[0]; if (quality !== undefined) onChange({ ...settings, quality }); }} />
          <div className="mt-2 flex justify-between text-[10px] text-muted-foreground"><span>Smaller files</span><span>Best quality</span></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label htmlFor="page-size" className="mb-2 block text-xs font-semibold">Page size</label><div className="relative"><select id="page-size" className="setting-input appearance-none pr-6" value={settings.pageSize} onChange={e => onChange({ ...settings, pageSize: e.target.value as PageSize })}><option value="letter">Letter</option><option value="a4">A4</option><option value="auto">Fit to image</option></select><ChevronDown className="pointer-events-none absolute right-2 top-3.5 size-3 text-muted-foreground" /></div></div>
          <div><label htmlFor="orientation" className="mb-2 block text-xs font-semibold">Orientation</label><div className="relative"><select id="orientation" className="setting-input appearance-none pr-6" value={settings.orientation} onChange={e => onChange({ ...settings, orientation: e.target.value as Orientation })}><option value="auto">Auto</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select><ChevronDown className="pointer-events-none absolute right-2 top-3.5 size-3 text-muted-foreground" /></div></div>
        </div>
      </fieldset>
      <div className="export-panel border-t border-border p-5">
        <div className="mb-4 flex justify-between text-xs"><span className="text-muted-foreground">Ready to export</span><span className="font-medium">{count} {count === 1 ? "photo" : "photos"}</span></div>
        <Button className="h-11 w-full" disabled={disabled} onClick={onPdf}>{exporting === "pdf" ? <LoaderCircle className="animate-spin" /> : <FileText />} {exporting === "pdf" ? `Creating PDF · ${progress}/${count}` : "Generate & download PDF"}</Button>
        <Button variant="outline" className="mt-2.5 h-10 w-full text-xs" disabled={disabled} onClick={onZip}>{exporting === "zip" ? <LoaderCircle className="animate-spin" /> : <ArrowDownToLine />} {exporting === "zip" ? `Preparing JPEGs · ${progress}/${count}` : "Download all JPEGs (.zip)"}</Button>
        <p className="mt-3 text-center text-[10px] text-muted-foreground">{count ? "Your photos, in your chosen order." : "Add photos to get started."}</p>
      </div>
      <div className="flex items-center justify-center gap-1.5 border-t border-border px-4 py-3 text-[10px] text-muted-foreground"><LockKeyhole className="size-3" /> Processed on your device. Always.</div>
    </aside>
  );
}