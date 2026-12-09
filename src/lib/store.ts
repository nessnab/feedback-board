import { useSyncExternalStore } from "react";

export type Status = "open" | "planned" | "in_progress" | "done";
export const STATUS_LABEL: Record<Status, string> = {
  open: "Open",
  planned: "Planned",
  in_progress: "In progress",
  done: "Done",
};
export type Board = { id: string; name: string; description: string; slug: string };
export type Post = {
  id: string;
  boardId: string;
  title: string;
  description: string;
  author: string;
  status: Status;
  votes: number;
  voted: boolean;
  createdAt: number;
};
type State = { boards: Board[]; posts: Post[] };

// UI-only demo data until a real backend and sign-in are added.
let state: State = {
  boards: [
    { id: "b1", name: "Acme Analytics", description: "Ideas and requests for the Acme Analytics dashboard.", slug: "acme" },
    { id: "b2", name: "Pulse Mobile", description: "Help shape the next version of the Pulse mobile app.", slug: "pulse" },
  ],
  posts: [
    { id: "p1", boardId: "b1", title: "Dark mode for dashboards", description: "Late-night reporting is rough on the eyes.", author: "Maya", status: "planned", votes: 42, voted: false, createdAt: 1 },
    { id: "p2", boardId: "b1", title: "Export charts as PNG", description: "So we can drop them straight into slides.", author: "Tom", status: "in_progress", votes: 31, voted: false, createdAt: 2 },
    { id: "p3", boardId: "b1", title: "Slack alerts on thresholds", description: "Ping a channel when a metric crosses a limit.", author: "Priya", status: "open", votes: 18, voted: false, createdAt: 3 },
    { id: "p4", boardId: "b1", title: "Saved filters", description: "Remember my filter set per dashboard.", author: "Leo", status: "done", votes: 57, voted: false, createdAt: 4 },
    { id: "p5", boardId: "b2", title: "Offline mode", description: "Let me browse recent data without signal.", author: "Sam", status: "open", votes: 12, voted: false, createdAt: 5 },
  ],
};
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};
export const useStore = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );

export const sortByVotes = (posts: Post[]) => [...posts].sort((a, b) => b.votes - a.votes || b.createdAt - a.createdAt);

export const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const actions = {
  toggleVote(id: string) {
    set({
      ...state,
      posts: state.posts.map((p) => (p.id === id ? { ...p, voted: !p.voted, votes: p.votes + (p.voted ? -1 : 1) } : p)),
    });
  },
  addPost(input: Pick<Post, "boardId" | "title" | "description" | "author">) {
    const now = Date.now();
    set({ ...state, posts: [...state.posts, { ...input, id: `p${now}`, status: "open", votes: 1, voted: true, createdAt: now }] });
  },
  setStatus(id: string, status: Status) {
    set({ ...state, posts: state.posts.map((p) => (p.id === id ? { ...p, status } : p)) });
  },
  addBoard(input: Omit<Board, "id">) {
    set({ ...state, boards: [...state.boards, { ...input, id: `b${Date.now()}` }] });
  },
};
