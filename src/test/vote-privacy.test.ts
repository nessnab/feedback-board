import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261209090037_3b55d511-5554-47b4-ad1f-45cca92ad4d0.sql",
  "utf8",
);

describe("Individual vote privacy", () => {
  it("removes anonymous access to individual votes", () => {
    expect(migration).toContain('DROP POLICY "Votes are public" ON public.votes;');
    expect(migration).toContain("REVOKE SELECT ON public.votes FROM anon;");
  });

  it("limits signed-in readers to their own votes", () => {
    expect(migration).toContain(
      'CREATE POLICY "Users see own votes" ON public.votes FOR SELECT TO authenticated USING (user_id = auth.uid());',
    );
  });
});