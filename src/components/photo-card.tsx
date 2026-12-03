import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, Check, Download, GripVertical, ImageOff, LoaderCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Photo } from "@/lib/photo-processing";

interface PhotoCardProps {
  photo: Photo;
  index: number;
  total: number;
  onRemove: () => void;
  onDescription: (value: string) => void;
  onMove: (offset: number) => void;
  onDownload: () => void;
  busy: boolean;
}
export function PhotoCard({ photo, index, total, onRemove, onDescription, onMove, onDownload, busy }: PhotoCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id, disabled: busy });
  return (
    <article ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={`photo-card ${isDragging ? "dragging" : ""}`}>
      <div className="flex items-center justify-between px-3 py-2">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="size-7 touch-none text-muted-foreground" title={`Reorder ${photo.name}`} aria-label={`Reorder ${photo.name}`} {...attributes} {...listeners}><GripVertical className="size-4" /></Button>
          <span className="text-xs font-semibold">Page {index + 1}</span>
        </div>
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-destructive" onClick={onRemove} disabled={busy} title={`Remove ${photo.name}`} aria-label={`Remove ${photo.name}`}><Trash2 /></Button>
      </div>
      <div className="photo-preview">
        {photo.status === "ready" && <img src={photo.url} alt={photo.name} />}
        {photo.status === "loading" && <div className="flex flex-col items-center gap-3 text-muted-foreground"><LoaderCircle className="size-7 animate-spin text-primary" /><span className="text-xs">Converting locally…</span></div>}
        {photo.status === "error" && <div className="flex flex-col items-center gap-2 px-4 text-center text-destructive"><ImageOff className="size-7" /><span className="text-xs">{photo.error || "Unable to read this photo"}</span></div>}
      </div>
      <div className="p-3">
        <div className="mb-3 flex min-w-0 items-center gap-2"><p className="min-w-0 flex-1 truncate text-xs font-medium" title={photo.name}>{photo.name}</p>{photo.status === "ready" && <Check className="size-3.5 shrink-0 text-success" />}</div>
        <textarea className="photo-caption" aria-label={`Description for ${photo.name}`} placeholder="Add optional description..." value={photo.description} onChange={e => onDescription(e.target.value)} disabled={busy || photo.status !== "ready"} />
        <div className="mt-2 flex items-center justify-between">
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" disabled={index === 0 || busy} onClick={() => onMove(-1)} title="Move earlier" aria-label={`Move ${photo.name} earlier`}><ArrowLeft /></Button>
            <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" disabled={index === total - 1 || busy} onClick={() => onMove(1)} title="Move later" aria-label={`Move ${photo.name} later`}><ArrowRight /></Button>
          </div>
          <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" disabled={busy || photo.status !== "ready"} onClick={onDownload}><Download className="size-3.5" /> JPEG</Button>
        </div>
      </div>
    </article>
  );
}