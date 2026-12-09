import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { boardsQuery } from "@/lib/feedback";
import { SiteHeader } from "@/components/SiteHeader";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FeedbackHub — Feedback boards for product teams" },
      { name: "description", content: "Collect feedback, let users upvote ideas, and share what's planned." },
      { property: "og:title", content: "FeedbackHub" },
      { property: "og:description", content: "Feedback boards for product teams." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(boardsQuery()),
  errorComponent: () => <p className="p-10 text-center">Boards couldn't load. Please refresh.</p>,
  notFoundComponent: () => <p className="p-10 text-center">Not found.</p>,
  component: Index,
});

function Index() {
  const { data: boards } = useSuspenseQuery(boardsQuery());
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-6 py-20">
        <p className="text-sm font-medium text-primary">FeedbackHub</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">Hear what your users actually want.</h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">Pick a board to share an idea or upvote the ones you agree with.</p>
        <div className="mt-14 grid gap-5 sm:grid-cols-2">
          {boards.map((b) => (
            <Link key={b.id} to="/b/$slug" params={{ slug: b.slug }} className="group rounded-2xl border bg-card p-7 transition hover:border-primary/40 hover:shadow-elegant">
              <h2 className="text-lg font-semibold group-hover:text-primary">{b.name}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{b.description}</p>
              <p className="mt-6 text-xs text-muted-foreground">{b.posts.length} posts</p>
            </Link>
          ))}
          {boards.length === 0 && (
            <div className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground sm:col-span-2">
              No boards yet. Sign in and create one from <Link to="/admin" className="text-primary">My boards</Link>.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
