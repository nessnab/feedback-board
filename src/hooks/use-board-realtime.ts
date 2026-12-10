import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useBoardRealtime(boardId: string | undefined, slug: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!boardId) return;

    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ["board", slug] });
      void queryClient.invalidateQueries({ queryKey: ["votes"] });
      void queryClient.invalidateQueries({ queryKey: ["boards"] });
    };
    const channel = supabase
      .channel(`board-posts-${boardId}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "posts", filter: `board_id=eq.${boardId}` },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "post_attachments", filter: `board_id=eq.${boardId}` },
        refresh,
      )
      .subscribe((status) => {
        // Catch changes between the initial read and joining, and after reconnecting.
        if (status === "SUBSCRIBED") refresh();
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [boardId, slug, queryClient]);
}