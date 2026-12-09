import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Status = Database["public"]["Enums"]["post_status"];
export const STATUSES: Status[] = ["open", "planned", "in_progress", "done"];
export const STATUS_LABEL: Record<Status, string> = {
  open: "Open",
  planned: "Planned",
  in_progress: "In progress",
  done: "Done",
};

export type Board = { id: string; name: string; description: string; slug: string; owner_id: string };
export type Post = {
  id: string;
  board_id: string;
  author_id: string;
  title: string;
  description: string;
  status: Status;
  vote_count: number;
  created_at: string;
  author: { display_name: string | null } | null;
};

export const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const sortByVotes = (posts: Post[]) =>
  [...posts].sort((a, b) => b.vote_count - a.vote_count || b.created_at.localeCompare(a.created_at));

export const boardsQuery = () =>
  queryOptions({
    queryKey: ["boards"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("boards")
        .select("id, name, description, slug, owner_id, posts(status)")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

export const boardQuery = (slug: string) =>
  queryOptions({
    queryKey: ["board", slug],
    queryFn: async () => {
      const { data: board, error } = await supabase
        .from("boards")
        .select("id, name, description, slug, owner_id")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      if (!board) return null;
      const { data: posts, error: pErr } = await supabase
        .from("posts")
        .select("id, board_id, author_id, title, description, status, vote_count, created_at, author:profiles!posts_author_id_fkey(display_name)")
        .eq("board_id", board.id);
      if (pErr) throw pErr;
      return { board: board as Board, posts: sortByVotes(posts as Post[]) };
    },
  });

export const myVotesQuery = (userId: string | undefined, boardId: string) =>
  queryOptions({
    queryKey: ["votes", userId, boardId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("votes")
        .select("post_id, posts!inner(board_id)")
        .eq("user_id", userId ?? "")
        .eq("posts.board_id", boardId);
      if (error) throw error;
      return new Set(data.map((v) => v.post_id));
    },
  });
