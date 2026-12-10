import { describe, expect, it, vi } from "vitest";

const { selectPosts } = vi.hoisted(() => ({ selectPosts: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => table === "boards" ? {
      select: () => ({ eq: () => ({ maybeSingle: async () => ({
        data: { id: "board-1", name: "Check board", description: "", slug: "check-board", owner_id: "owner-1" }, error: null,
      }) }) }),
    } : { select: selectPosts },
  },
}));

import { boardQuery, validateAttachments } from "@/lib/feedback";

describe("Board feedback loading", () => {
  it("uses the author relationship explicitly so other profile relationships cannot make the request ambiguous", async () => {
    selectPosts.mockReturnValue({ eq: async () => ({ data: [], error: null }) });
    const options = boardQuery("check-board");
    if (typeof options.queryFn !== "function") throw new Error("Missing board query");
    const result = await options.queryFn({} as Parameters<typeof options.queryFn>[0]);
    expect(selectPosts).toHaveBeenCalledWith(
      "id, board_id, author_id, title, description, status, vote_count, created_at, author:profiles!posts_author_id_fkey(display_name), attachments:post_attachments(id, path, name, mime_type, size)",
    );
    expect(result?.board.slug).toBe("check-board");
    expect(result?.posts).toEqual([]);
  });
});
describe("Attachment limits", () => {
  const MB = 1024 * 1024;
  it("allows up to 3 files of 2 MB each", () => {
    expect(validateAttachments([{ size: 2 * MB }, { size: MB }, { size: 10 }])).toBeNull();
  });
  it("rejects a 4th file", () => {
    expect(validateAttachments([{ size: 1 }, { size: 1 }, { size: 1 }, { size: 1 }])).not.toBeNull();
  });
  it("rejects a file over 2 MB", () => {
    expect(validateAttachments([{ size: 2 * MB + 1 }])).not.toBeNull();
  });
});
