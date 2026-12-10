import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ channel: vi.fn(), removeChannel: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: mocks }));

import { useBoardRealtime } from "@/hooks/use-board-realtime";

describe("Live board voting", () => {
  let onUpdate: () => void;
  let onStatus: (status: string) => void;
  const on = vi.fn();
  const subscribe = vi.fn();
  const channel = { on, subscribe };

  beforeEach(() => {
    vi.clearAllMocks();
    onUpdate = () => { throw new Error("Missing update subscription"); };
    onStatus = () => { throw new Error("Missing status subscription"); };
    mocks.channel.mockReturnValue(channel);
    on.mockImplementation((_event, _filter, callback: () => void) => {
      onUpdate = callback;
      return channel;
    });
    subscribe.mockImplementation((callback: (status: string) => void) => {
      onStatus = callback;
      return channel;
    });
  });

  function setup(boardId: string | undefined = "board-1") {
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const hook = renderHook(({ id }) => useBoardRealtime(id, "check-board"), {
      initialProps: { id: boardId }, wrapper,
    });
    return { ...hook, invalidate };
  }

  it("refreshes the board and own vote state when another viewer changes a vote", async () => {
    const { invalidate, unmount } = setup();
    expect(on).toHaveBeenCalledWith("postgres_changes", {
      event: "UPDATE", schema: "public", table: "posts", filter: "board_id=eq.board-1",
    }, expect.any(Function));
    act(() => onUpdate());
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ["board", "check-board"] }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["votes"] });
    unmount();
    expect(mocks.removeChannel).toHaveBeenCalledWith(channel);
  });

  it("catches missed vote updates when the connection joins or reconnects", () => {
    const { invalidate } = setup();
    act(() => onStatus("CHANNEL_ERROR"));
    expect(invalidate).not.toHaveBeenCalled();
    act(() => onStatus("SUBSCRIBED"));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["board", "check-board"] });
    invalidate.mockClear();
    act(() => onStatus("SUBSCRIBED"));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["board", "check-board"] });
  });

  it("does not open duplicate subscriptions on rerender and cleans up on board changes", () => {
    const { rerender, unmount } = setup();
    const firstName: unknown = mocks.channel.mock.calls[0]?.[0];
    rerender({ id: "board-1" });
    expect(mocks.channel).toHaveBeenCalledTimes(1);
    rerender({ id: "board-2" });
    expect(mocks.removeChannel).toHaveBeenCalledTimes(1);
    expect(mocks.channel).toHaveBeenCalledTimes(2);
    expect(mocks.channel.mock.calls[1]?.[0]).not.toBe(firstName);
    unmount();
    expect(mocks.removeChannel).toHaveBeenCalledTimes(2);
  });
});