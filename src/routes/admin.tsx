import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { actions, slugify, STATUS_LABEL, useStore, type Status } from "@/lib/store";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — FeedbackHub" },
      { name: "description", content: "Manage your feedback boards." },
      { property: "og:title", content: "Admin — FeedbackHub" },
      { property: "og:description", content: "Manage your feedback boards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Admin,
});

function Admin() {
  const { boards, posts } = useStore();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const slug = slugify(name);
    if (!slug || boards.some((b) => b.slug === slug)) return;
    actions.addBoard({ name: name.trim(), description: description.trim(), slug });
    setName(""); setDescription("");
  };
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">Your boards</h1>
        <div className="mt-10 overflow-hidden rounded-2xl border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr><th className="px-5 py-3 font-medium">Board</th><th className="px-5 py-3 font-medium">Link</th><th className="px-5 py-3 font-medium">Posts</th><th className="px-5 py-3 font-medium">Status breakdown</th></tr>
            </thead>
            <tbody>
              {boards.map((b) => {
                const bp = posts.filter((p) => p.boardId === b.id);
                return (
                  <tr key={b.id} className="border-t">
                    <td className="px-5 py-4"><div className="font-medium">{b.name}</div><div className="text-muted-foreground">{b.description}</div></td>
                    <td className="px-5 py-4"><Link to="/b/$slug" params={{ slug: b.slug }} className="text-primary hover:underline">/b/{b.slug}</Link></td>
                    <td className="px-5 py-4">{bp.length}</td>
                    <td className="px-5 py-4 text-muted-foreground">{(Object.keys(STATUS_LABEL) as Status[]).map((s) => `${STATUS_LABEL[s]} ${bp.filter((p) => p.status === s).length}`).join(" · ")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <form onSubmit={submit} className="mt-10 grid gap-4 rounded-2xl border bg-card p-6 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
          <div className="space-y-1.5"><Label htmlFor="bname">Board name</Label><Input id="bname" value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div className="space-y-1.5"><Label htmlFor="bdesc">Description</Label><Input id="bdesc" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <Button type="submit">Create board</Button>
        </form>
      </main>
    </div>
  );
}
