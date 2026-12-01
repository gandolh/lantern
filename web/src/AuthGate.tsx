import { useEffect, type ReactNode } from "react";
import { useSession } from "../vendor/ward/ward-auth-react.js";
import { Button } from "./components/ui/Button";
import { LanternMark } from "./Icons";
import { LoginPage } from "./LoginPage";
import { ErrorLine } from "./States";
import { hrefOf, navigate, useRoute } from "./route";

export function AuthGate({ children }: { children: ReactNode }) {
  const session = useSession();
  switch (session.status) {
    case "loading":
      return (
        <main className="grid min-h-dvh place-items-center px-4 py-6" aria-busy="true">
          <p className="m-0 text-small text-ink-muted">Loading…</p>
        </main>
      );
    case "error":
      return (
        <main className="grid min-h-dvh place-items-center px-4 py-6">
          <div className="grid w-full max-w-gate gap-4 rounded-card border border-line bg-surface px-6 py-7 shadow-card">
            <h1 className="m-0 inline-flex items-center gap-3 font-display text-page-title text-ink">
              <LanternMark size={32} />
              Lantern
            </h1>
            <ErrorLine>Lantern can’t be reached. Check your connection and try again.</ErrorLine>
            <Button onClick={() => void session.refresh()}>Try again</Button>
          </div>
        </main>
      );
    case "signed_out":
      return <SignedOut />;
    case "signed_in":
      return <SignedIn>{children}</SignedIn>;
  }
}

let headedFor: string | null = null;

function SignedOut() {
  const atLogin = useRoute().page === "login";
  useEffect(() => {
    if (atLogin) return;
    const here = `${window.location.pathname}${window.location.search}`;
    const login = hrefOf({ page: "login" });
    if (window.location.pathname !== login) headedFor = here;
    navigate(login, { replace: true });
  }, [atLogin]);
  return <LoginPage />;
}

function SignedIn({ children }: { children: ReactNode }) {
  const atLogin = useRoute().page === "login";
  useEffect(() => {
    if (!atLogin || window.location.pathname !== hrefOf({ page: "login" })) return;
    const next = headedFor ?? hrefOf({ page: "suggestions" });
    headedFor = null;
    navigate(next, { replace: true });
  }, [atLogin]);
  return atLogin ? null : children;
}
