CREATE TABLE public.post_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  board_id uuid NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
  uploader_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id),
  path text NOT NULL UNIQUE,
  name text NOT NULL,
  mime_type text NOT NULL DEFAULT '',
  size integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.post_attachments(post_id);
GRANT SELECT ON public.post_attachments TO anon;
GRANT SELECT, INSERT, DELETE ON public.post_attachments TO authenticated;
GRANT ALL ON public.post_attachments TO service_role;
ALTER TABLE public.post_attachments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Attachments are public" ON public.post_attachments FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authors attach files" ON public.post_attachments FOR INSERT TO authenticated
  WITH CHECK (uploader_id = auth.uid() AND EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.author_id = auth.uid() AND p.board_id = post_attachments.board_id));
CREATE POLICY "Author or board owner removes files" ON public.post_attachments FOR DELETE TO authenticated
  USING (uploader_id = auth.uid() OR public.is_board_owner(board_id));

CREATE OR REPLACE FUNCTION public.guard_attachment_insert() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.size > 2097152 THEN RAISE EXCEPTION 'Each file must be 2 MB or smaller'; END IF;
  PERFORM 1 FROM public.posts WHERE id = NEW.post_id FOR UPDATE;
  IF (SELECT count(*) FROM public.post_attachments WHERE post_id = NEW.post_id) >= 3 THEN
    RAISE EXCEPTION 'A post can have at most 3 files';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER post_attachments_guard BEFORE INSERT ON public.post_attachments FOR EACH ROW EXECUTE FUNCTION public.guard_attachment_insert();
CREATE TRIGGER post_attachments_updated_at BEFORE UPDATE ON public.post_attachments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER PUBLICATION supabase_realtime ADD TABLE public.post_attachments;

CREATE POLICY "Anyone reads post attachments" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'post-attachments');
CREATE POLICY "Post authors upload attachments" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'post-attachments' AND EXISTS (
    SELECT 1 FROM public.posts p WHERE p.id::text = (storage.foldername(name))[1] AND p.author_id = auth.uid()));
CREATE POLICY "Author or board owner deletes attachments" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'post-attachments' AND EXISTS (
    SELECT 1 FROM public.posts p WHERE p.id::text = (storage.foldername(name))[1] AND (p.author_id = auth.uid() OR public.is_board_owner(p.board_id))));