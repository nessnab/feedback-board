import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { boardsQuery, slugify, STATUS_LABEL, STATUSES } from "@/lib/feedback";
import { signInWithGoogle, useAuth } from "@/hooks/use-auth";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "My boards — FeedbackHub" },
      { name: "description", content: "Create and manage your feedback boards." },
      { property: "og:title", content: "My boards — FeedbackHub" },
      { property: "og:description", content: "Create and manage your feedback boards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Admin,
});

function Admin() {
  const { user, ready } = useAuth();
  const qc = useQueryClient();
  const { data: boards = [] } = useQuery(boardsQuery());
  const mine = boards.filter((b) => b.owner_id === user?.id);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const create = useMutation({
    mutationFn: async () => {
      const slug = slugify(name);
      if (!slug) throw new Error("Please enter a board name.");
      const { error } = await supabase.from("boards").insert({ name: name.trim(), description: description.trim(), slug });
      if (error) throw new Error(error.code === "23505" ? "A board with that name already exists." : "Couldn't create the board.");
    },
    onSuccess: () => { setName(""); setDescription(""); void qc.invalidateQueries({ queryKey: ["boards"] }); },
  });
  const submit = (e: FormEvent) => { e.preventDefault(); create.mutate(); };

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">My boards</h1>
        {!ready ? null : !user ? (
          <div className="mt-10 rounded-2xl border bg-card p-10 text-center">
            <p className="text-muted-foreground">Sign in to create and manage your boards.</p>
            <Button className="mt-4" onClick={() => void signInWithGoogle()}>Sign in with Google</Button>
          </div>
        ) : (
          <>
            <div className="mt-10 overflow-x-auto rounded-2xl border bg-card">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-muted-foreground">
                  <tr><th className="px-5 py-3 font-medium">Board</th><th className="px-5 py-3 font-medium">Link</th><th className="px-5 py-3 font-medium">Posts</th><th className="px-5 py-3 font-medium">Status breakdown</th></tr>
                </thead>
                <tbody>
                  {mine.map((b) => (
                    <tr key={b.id} className="border-t">
                      <td className="px-5 py-4"><div className="font-medium">{b.name}</div><div className="text-muted-foreground">{b.description}</div></td>
                      <td className="px-5 py-4"><Link to="/b/$slug" params={{ slug: b.slug }} className="text-primary hover:underline">/b/{b.slug}</Link></td>
                      <td className="px-5 py-4">{b.posts.length}</td>
                      <td className="px-5 py-4 text-muted-foreground">{STATUSES.map((s) => `${STATUS_LABEL[s]} ${b.posts.filter((p) => p.status === s).length}`).join(" · ")}</td>
                    </tr>
                  ))}
                  {mine.length === 0 && <tr><td colSpan={4} className="px-5 py-10 text-center text-muted-foreground">You haven't created any boards yet.</td></tr>}
                </tbody>
              </table>
            </div>
            <form onSubmit={submit} className="mt-10 grid gap-4 rounded-2xl border bg-card p-6 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
              <div className="space-y-1.5"><Label htmlFor="bname">Board name</Label><Input id="bname" value={name} onChange={(e) => setName(e.target.value)} required /></div>
              <div className="space-y-1.5"><Label htmlFor="bdesc">Description</Label><Input id="bdesc" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
              <Button type="submit" disabled={create.isPending}>Create board</Button>
              {create.error && <p className="text-sm text-destructive sm:col-span-3">{create.error.message}</p>}
            </form>
          </>
        )}
      </main>
    </div>
  );
}
