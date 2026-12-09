import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ChevronUp } from "lucide-react";
import { actions, sortByVotes, useStore } from "@/lib/store";
import { SiteHeader } from "@/components/SiteHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/b/$slug")({
  head: () => ({
    meta: [
      { title: "Feedback board — FeedbackHub" },
      { name: "description", content: "Share ideas and upvote feedback." },
      { property: "og:title", content: "Feedback board — FeedbackHub" },
      { property: "og:description", content: "Share ideas and upvote feedback." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BoardPage,
});

function BoardPage() {
  const { slug } = Route.useParams();
  const { boards, posts } = useStore();
  const board = boards.find((b) => b.slug === slug);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [author, setAuthor] = useState("");

  if (!board) {
    return (
      <div className="min-h-screen"><SiteHeader />
        <main className="mx-auto max-w-5xl px-6 py-24 text-center">
          <h1 className="text-2xl font-semibold">Board not found</h1>
          <Link to="/" className="mt-4 inline-block text-primary">Back to boards</Link>
        </main>
      </div>
    );
  }
  const list = sortByVotes(posts.filter((p) => p.boardId === board.id));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    actions.addPost({ boardId: board.id, title: title.trim(), description: description.trim(), author: author.trim() || "Anonymous" });
    setTitle(""); setDescription("");
  };

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">{board.name}</h1>
        <p className="mt-2 text-muted-foreground">{board.description}</p>
        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ul className="space-y-3">
            {list.map((p) => (
              <li key={p.id} className="flex gap-5 rounded-2xl border bg-card p-5">
                <button
                  onClick={() => actions.toggleVote(p.id)}
                  aria-pressed={p.voted}
                  aria-label={`Upvote ${p.title}`}
                  className={cn("flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl border text-sm font-semibold transition",
                    p.voted ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/50 hover:text-primary")}
                >
                  <ChevronUp className="size-4" />{p.votes}
                </button>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-medium">{p.title}</h2>
                    <StatusBadge status={p.status} />
                  </div>
                  {p.description && <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>}
                  <p className="mt-2 text-xs text-muted-foreground">by {p.author}</p>
                </div>
              </li>
            ))}
            {list.length === 0 && <li className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">No feedback yet. Be the first!</li>}
          </ul>
          <form onSubmit={submit} className="h-fit space-y-4 rounded-2xl border bg-card p-6 lg:sticky lg:top-8">
            <h2 className="font-semibold">New post</h2>
            <div className="space-y-1.5"><Label htmlFor="title">Title</Label><Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short, descriptive title" required /></div>
            <div className="space-y-1.5"><Label htmlFor="desc">Details</Label><Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What problem would this solve?" rows={4} /></div>
            <div className="space-y-1.5"><Label htmlFor="author">Your name</Label><Input id="author" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Optional" /></div>
            <Button type="submit" className="w-full">Post feedback</Button>
          </form>
        </div>
      </main>
    </div>
  );
}
