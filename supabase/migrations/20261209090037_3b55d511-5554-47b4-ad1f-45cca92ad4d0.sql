DROP POLICY "Votes are public" ON public.votes;
REVOKE SELECT ON public.votes FROM anon;
CREATE POLICY "Users see own votes" ON public.votes FOR SELECT TO authenticated USING (user_id = auth.uid());