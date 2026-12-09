import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { signInWithGoogle, useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  const { user, ready } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const name = (user?.user_metadata["full_name"] as string | undefined) ?? user?.email;
  const avatar = user?.user_metadata["avatar_url"] as string | undefined;
  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/", replace: true });
  };
  return (
    <header className="border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-6">
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid size-7 place-items-center rounded-lg bg-primary text-sm text-primary-foreground">F</span>
          FeedbackHub
        </Link>
        <div className="flex items-center gap-6">
          <nav className="flex gap-6 text-sm text-muted-foreground">
            <Link to="/" className="hover:text-foreground" activeOptions={{ exact: true }} activeProps={{ className: "text-foreground" }}>Boards</Link>
            <Link to="/admin" className="hover:text-foreground" activeProps={{ className: "text-foreground" }}>My boards</Link>
          </nav>
          {ready && (user ? (
            <div className="flex items-center gap-3">
              {avatar ? <img src={avatar} alt="" className="size-7 rounded-full" referrerPolicy="no-referrer" /> : null}
              <span className="hidden text-sm sm:inline">{name}</span>
              <Button variant="ghost" size="sm" onClick={() => void signOut()}>Sign out</Button>
            </div>
          ) : (
            <Button size="sm" onClick={() => void signInWithGoogle()}>Sign in with Google</Button>
          ))}
        </div>
      </div>
    </header>
  );
}
