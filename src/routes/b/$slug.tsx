import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ChevronUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ATTACHMENT_BUCKET, boardQuery, formatBytes, MAX_FILES_PER_POST, myVotesQuery, STATUS_LABEL, STATUSES, validateAttachments, type Post, type Status } from "@/lib/feedback";
import { PostAttachments } from "@/components/PostAttachments";
import { signInWithGoogle, useAuth } from "@/hooks/use-auth";
import { useBoardRealtime } from "@/hooks/use-board-realtime";
import { SiteHeader } from "@/components/SiteHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/b/$slug")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(boardQuery(params.slug));
    if (!data) throw notFound();
    return { name: data.board.name, description: data.board.description };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.name} — FeedbackHub` : "Feedback board — FeedbackHub";
    const desc = loaderData?.description || "Share ideas and upvote feedback.";
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  errorComponent: () => <p className="p-10 text-center">This board couldn't load. Please refresh.</p>,
  notFoundComponent: () => (
    <div className="min-h-screen"><SiteHeader />
      <main className="mx-auto max-w-5xl px-6 py-24 text-center">
        <h1 className="text-2xl font-semibold">Board not found</h1>
        <Link to="/" className="mt-4 inline-block text-primary">Back to boards</Link>
      </main>
    </div>
  ),
  component: BoardPage,
});

function BoardPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(boardQuery(slug));
  const { user } = useAuth();
  const qc = useQueryClient();
  const board = data?.board;
  useBoardRealtime(board?.id, slug);
  const { data: myVotes } = useQuery(myVotesQuery(user?.id, board?.id ?? ""));
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const pickFiles = (list: FileList | null) => {
    const next = [...files, ...Array.from(list ?? [])];
    const err = validateAttachments(next);
    setFileError(err);
    if (!err) setFiles(next);
    setFileInputKey((k) => k + 1);
  };
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["board", slug] });
    void qc.invalidateQueries({ queryKey: ["votes"] });
    void qc.invalidateQueries({ queryKey: ["boards"] });
  };

  const addPost = useMutation({
    mutationFn: async () => {
      if (!board) return;
      if (validateAttachments(files)) throw new Error(validateAttachments(files) ?? "");
      const { data: post, error } = await supabase.from("posts")
        .insert({ board_id: board.id, title: title.trim(), description: description.trim() })
        .select("id").single();
      if (error || !post) throw new Error("Couldn't post your feedback.");
      let failed = 0;
      for (const file of files) {
        const path = `${post.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
        const up = await supabase.storage.from(ATTACHMENT_BUCKET).upload(path, file, { contentType: file.type });
        const row = up.error ? up : await supabase.from("post_attachments").insert({
          post_id: post.id, board_id: board.id, path, name: file.name, mime_type: file.type, size: file.size,
        });
        if (row.error) failed++;
      }
      if (failed) throw new Error(`Your post was saved, but ${failed} file(s) couldn't be attached.`);
    },
    onSuccess: () => { setTitle(""); setDescription(""); setFiles([]); setFileError(null); },
    onSettled: refresh,
  });
  const toggleVote = useMutation({
    mutationFn: async ({ postId, voted }: { postId: string; voted: boolean }) => {
      const { error } = voted
        ? await supabase.from("votes").delete().eq("post_id", postId).eq("user_id", user?.id ?? "")
        : await supabase.from("votes").insert({ post_id: postId });
      if (error) throw error;
    },
    onSettled: refresh,
  });

  if (!data || !board) return null;
  const isOwner = user?.id === board.owner_id;
  const submit = (e: FormEvent) => { e.preventDefault(); if (title.trim()) addPost.mutate(); };

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">{board.name}</h1>
        <p className="mt-2 text-muted-foreground">{board.description}</p>
        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ul className="space-y-3">
            {data.posts.map((p) => {
              const voted = myVotes?.has(p.id) ?? false;
              return (
                <li key={p.id} className="flex gap-5 rounded-2xl border bg-card p-5">
                  <button
                    onClick={() => (user ? toggleVote.mutate({ postId: p.id, voted }) : void signInWithGoogle())}
                    aria-pressed={voted}
                    aria-label={`Upvote ${p.title}`}
                    title={user ? undefined : "Sign in to vote"}
                    className={cn("flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl border text-sm font-semibold transition",
                      voted ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/50 hover:text-primary")}
                  >
                    <ChevronUp className="size-4" />{p.vote_count}
                  </button>
                  <PostBody post={p} isOwner={isOwner} isAuthor={user?.id === p.author_id} onChange={refresh} />
                </li>
              );
            })}
            {data.posts.length === 0 && <li className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">No feedback yet. Be the first!</li>}
          </ul>
          {user ? (
            <form onSubmit={submit} className="h-fit space-y-4 rounded-2xl border bg-card p-6 lg:sticky lg:top-8">
              <h2 className="font-semibold">New post</h2>
              <div className="space-y-1.5"><Label htmlFor="title">Title</Label><Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short, descriptive title" required /></div>
              <div className="space-y-1.5"><Label htmlFor="desc">Details</Label><Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What problem would this solve?" rows={4} /></div>
              <div className="space-y-1.5">
                <Label htmlFor="files">Attachments <span className="font-normal text-muted-foreground">(up to {MAX_FILES_PER_POST}, 2 MB each)</span></Label>
                <Input key={fileInputKey} id="files" type="file" multiple disabled={files.length >= MAX_FILES_PER_POST} onChange={(e) => pickFiles(e.target.files)} />
                {files.length > 0 && (
                  <ul className="space-y-1 text-sm">
                    {files.map((f, i) => (
                      <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                        <span className="truncate">{f.name} <span className="text-muted-foreground">· {formatBytes(f.size)}</span></span>
                        <button type="button" className="text-xs text-muted-foreground hover:text-destructive" onClick={() => setFiles(files.filter((_, j) => j !== i))}>Remove</button>
                      </li>
                    ))}
                  </ul>
                )}
                {fileError && <p className="text-sm text-destructive">{fileError}</p>}
              </div>
              <Button type="submit" className="w-full" disabled={addPost.isPending}>{addPost.isPending ? "Posting…" : "Post feedback"}</Button>
              {addPost.error && <p className="text-sm text-destructive">{addPost.error.message}</p>}
            </form>
          ) : (
            <div className="h-fit space-y-4 rounded-2xl border bg-card p-6 text-center lg:sticky lg:top-8">
              <h2 className="font-semibold">Have an idea?</h2>
              <p className="text-sm text-muted-foreground">Sign in to post feedback and upvote ideas.</p>
              <Button className="w-full" onClick={() => void signInWithGoogle()}>Sign in with Google</Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function PostBody({ post, isOwner, isAuthor, onChange }: { post: Post; isOwner: boolean; isAuthor: boolean; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(post.title);
  const [description, setDescription] = useState(post.description);
  const save = useMutation({
    mutationFn: async (patch: { title?: string; description?: string; status?: Status }) => {
      const { error } = await supabase.from("posts").update(patch).eq("id", post.id);
      if (error) throw error;
    },
    onSuccess: () => { setEditing(false); onChange(); },
  });
  const remove = useMutation({
    mutationFn: async () => {
      if (post.attachments.length) await supabase.storage.from(ATTACHMENT_BUCKET).remove(post.attachments.map((a) => a.path));
      const { error } = await supabase.from("posts").delete().eq("id", post.id);
      if (error) throw error;
    },
    onSuccess: onChange,
  });

  if (editing) {
    return (
      <form className="min-w-0 flex-1 space-y-2" onSubmit={(e) => { e.preventDefault(); if (title.trim()) save.mutate({ title: title.trim(), description: description.trim() }); }}>
        <Input aria-label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        <Textarea aria-label="Details" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={save.isPending}>Save</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
        </div>
      </form>
    );
  }
  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-medium">{post.title}</h2>
        {isOwner ? (
          <select
            aria-label={`Status of ${post.title}`}
            value={post.status}
            onChange={(e) => save.mutate({ status: e.target.value as Status })}
            className="rounded-full border bg-background px-2 py-0.5 text-xs"
          >
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        ) : <StatusBadge status={post.status} />}
      </div>
      {post.description && <p className="mt-1 text-sm text-muted-foreground">{post.description}</p>}
      <PostAttachments attachments={post.attachments ?? []} />
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span>by {post.author?.display_name ?? "Someone"}</span>
        {isAuthor && <button className="hover:text-foreground" onClick={() => setEditing(true)}>Edit</button>}
        {(isAuthor || isOwner) && (
          <button className="hover:text-destructive" onClick={() => { if (confirm("Delete this post?")) remove.mutate(); }}>Delete</button>
        )}
      </div>
    </div>
  );
}
