CREATE TYPE public.post_status AS ENUM ('open','planned','in_progress','done');

CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO anon, authenticated;
GRANT UPDATE (display_name, avatar_url) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles are public" ON public.profiles FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users edit own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture'))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.boards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  slug text NOT NULL UNIQUE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX boards_owner_id_idx ON public.boards(owner_id);
GRANT SELECT ON public.boards TO anon, authenticated;
GRANT INSERT (name, description, slug), UPDATE (name, description, slug), DELETE ON public.boards TO authenticated;
GRANT ALL ON public.boards TO service_role;
ALTER TABLE public.boards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Boards are public" ON public.boards FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Signed-in users create boards" ON public.boards FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners update boards" ON public.boards FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Owners delete boards" ON public.boards FOR DELETE TO authenticated USING (owner_id = auth.uid());
CREATE TRIGGER boards_updated_at BEFORE UPDATE ON public.boards FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id uuid NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  status public.post_status NOT NULL DEFAULT 'open',
  vote_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX posts_board_votes_idx ON public.posts(board_id, vote_count DESC);
CREATE INDEX posts_author_id_idx ON public.posts(author_id);
GRANT SELECT ON public.posts TO anon, authenticated;
GRANT INSERT (board_id, title, description), UPDATE (title, description, status), DELETE ON public.posts TO authenticated;
GRANT ALL ON public.posts TO service_role;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_board_owner(_board_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.boards WHERE id = _board_id AND owner_id = auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.is_board_owner(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_board_owner(uuid) TO authenticated, service_role;

CREATE POLICY "Posts are public" ON public.posts FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Signed-in users post" ON public.posts FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid());
CREATE POLICY "Author or board owner updates" ON public.posts FOR UPDATE TO authenticated
  USING (author_id = auth.uid() OR public.is_board_owner(board_id))
  WITH CHECK (author_id = auth.uid() OR public.is_board_owner(board_id));
CREATE POLICY "Author or board owner deletes" ON public.posts FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR public.is_board_owner(board_id));

CREATE OR REPLACE FUNCTION public.guard_post_update() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT public.is_board_owner(OLD.board_id) THEN
    RAISE EXCEPTION 'Only the board owner can change a post status';
  END IF;
  IF (NEW.title IS DISTINCT FROM OLD.title OR NEW.description IS DISTINCT FROM OLD.description) AND OLD.author_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the author can edit a post';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER posts_guard BEFORE UPDATE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.guard_post_update();
CREATE TRIGGER posts_updated_at BEFORE UPDATE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.votes (
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
CREATE INDEX votes_user_id_idx ON public.votes(user_id);
GRANT SELECT ON public.votes TO anon, authenticated;
GRANT INSERT (post_id), DELETE ON public.votes TO authenticated;
GRANT ALL ON public.votes TO service_role;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Votes are public" ON public.votes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users add own vote" ON public.votes FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users remove own vote" ON public.votes FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.sync_vote_count() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.posts SET vote_count = vote_count + 1 WHERE id = NEW.post_id;
  ELSE
    UPDATE public.posts SET vote_count = GREATEST(vote_count - 1, 0) WHERE id = OLD.post_id;
  END IF;
  RETURN NULL;
END; $$;
REVOKE EXECUTE ON FUNCTION public.sync_vote_count() FROM public, anon, authenticated;
CREATE TRIGGER votes_count AFTER INSERT OR DELETE ON public.votes FOR EACH ROW EXECUTE FUNCTION public.sync_vote_count();

CREATE OR REPLACE FUNCTION public.auto_vote_own_post() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.votes (post_id, user_id) VALUES (NEW.id, NEW.author_id) ON CONFLICT DO NOTHING;
  RETURN NULL;
END; $$;
REVOKE EXECUTE ON FUNCTION public.auto_vote_own_post() FROM public, anon, authenticated;
CREATE TRIGGER posts_auto_vote AFTER INSERT ON public.posts FOR EACH ROW EXECUTE FUNCTION public.auto_vote_own_post();