# Google sign-in and feedback database

## What you'll get
- A "Sign in with Google" button in the header; once signed in it shows your name, avatar and a sign-out option.
- Anyone can read boards and posts without signing in.
- Signed-in people can post feedback and upvote (one vote per person per post, click again to remove).
- Any signed-in person can create a board; only that board's creator can change its posts' statuses and edit the board.
- The Admin page becomes "My boards": the boards you created, with status counts and the new-board form.
- Everything is saved for real; the demo data is replaced by your database.

## Steps
1. Create the database tables and access rules (below).
2. Turn on Google sign-in for your Supabase project. You'll need to add a Google client ID and secret in your Supabase dashboard under Authentication → Providers → Google, and add the app's preview and published addresses as allowed redirect URLs. I'll give exact steps.
3. Add sign-in/sign-out to the header and a sign-in prompt where posting or voting needs it.
4. Switch the board page, home page and My boards page from demo data to the database.
5. Check it in the browser: browsing while signed out, and that posting/voting asks you to sign in.

## Technical details
Tables (all with created_at/updated_at, RLS on, explicit grants):
- profiles: id (= auth user), display_name, avatar_url; filled by a trigger on signup from the Google name/picture. Readable by everyone, editable by owner.
- boards: id, name, description, slug (unique), owner_id. Public read; insert by authenticated with owner_id = auth.uid(); update/delete by owner.
- posts: id, board_id, author_id, title, description, status enum (open, planned, in_progress, done) default open, vote_count. Public read; insert by authenticated as themselves; title/description edit by author; status change only by board owner (enforced by trigger).
- votes: post_id, user_id, primary key (post_id, user_id). Public read of counts; insert/delete own vote only. Trigger keeps posts.vote_count in sync. A new post auto-adds its author's vote.
- Reads use route loaders with TanStack Query; writes via the Supabase client under RLS. src/lib/store.ts is removed and AGENTS.md updated.

## Optional ideas
- Editing or deleting your own posts from the UI.
- Letting a board owner invite co-managers.
