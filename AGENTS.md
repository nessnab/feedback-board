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

- Feedback data lives in the user's Supabase (profiles, boards, posts, votes); reads via queryOptions in src/lib/feedback.ts, writes via the browser client under RLS; why: all tables are public-read and RLS enforces ownership.
- Auth state comes from AuthProvider in src/hooks/use-auth.tsx (single onAuthStateChange listener); why: one source for header and pages.
- Vote counts are maintained by DB triggers, never written by the client; why: clients have no grant on vote_count.
- Board pages subscribe to board-filtered post UPDATE events in a cleanup-managed effect and invalidate Query caches on events and reconnection; why: live vote totals retain server-owned counts and private vote rows are never broadcast.
- Post attachments live in the private `post-attachments` bucket under `<post_id>/`, with a `post_attachments` row per file; previews use signed URLs; limits are enforced by DB trigger and bucket size limit, mirrored client-side by validateAttachments; why: workspace blocks public buckets and the DB must enforce limits.
