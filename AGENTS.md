<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application structure
- Keep photo settings and geometry in `src/lib/photo-rules.ts`, browser conversion and exports in `src/lib/photo-processing.ts`, and workspace presentation in focused components; this separates testable rules from browser-only work.
- Dynamically import HEIC decoding, PDF, and ZIP libraries inside browser event-driven functions; their heavyweight or browser-only code must not execute during SSR.
- Keep photos in transient React state and release object URLs on removal and unmount; photo collections are intentionally session-only and never sent to a service.
- Decode HEIF natively first, then lazy-load the bundled libheif WASM module through `src/lib/heif-decoder.ts`; selecting the primary image and freeing handles/context avoids retained decoder allocations.
- Normalize every imported image to a bounded JPEG canvas and decode upload batches serially; releasing bitmaps and canvas backing stores reduces peak memory for large camera photos.
