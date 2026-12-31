"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import {
  Eye,
  EyeOff,
  UserRound,
  LogOut,
  BookmarkCheck,
  X,
  LoaderCircle,
} from "lucide-react";
import { authenticate, type WebConfig } from "./firebaseClient";
import { exchangeSession, checkSetup } from "./authChecks";
import { storageKey } from "./brief";

type Identity = { id: string; name: string; email: string };
type Mode = "signin" | "signup";
type Profile = {
  user: Identity | null;
  hosted: boolean;
  signIn?: string;
  signOut?: string;
  connected?: boolean;
  firebase?: WebConfig;
  setupRequired?: boolean;
  storageRequired?: boolean;
};
const Account = createContext<{
  user: Identity | null;
  ready: boolean;
  open: (mode: Mode) => void;
}>({ user: null, ready: false, open: () => {} });
export function useAccount() {
  return useContext(Account);
}
export function tabKey(user: Identity | null) {
  return storageKey + (user ? ":" + user.id : "");
}
async function api(body?: object): Promise<Profile> {
  const res = await fetch("/api/account", {
    method: body ? "POST" : "GET",
    cache: "no-store",
    credentials: "same-origin",
    signal: AbortSignal.timeout(25000),
    headers: { "Content-Type": "application/json", "x-briefready": "1" },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Error(
      "BriefReady could not reach its server. Check your connection and try again. [session/network]",
    );
  });
  const data = (await res.json().catch(() => {
    throw new Error(
      "BriefReady’s account server returned an unexpected response. Check the terminal. [session/" +
        res.status +
        "]",
    );
  })) as Profile & { error?: string };
  if (!res.ok)
    throw new Error(data.error || "Account unavailable. Please try again.");
  return data;
}
function announce() {
  try {
    localStorage.setItem("briefready-account-change", crypto.randomUUID());
  } catch {}
}
export function AccountProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState("");
  const [notice, setNotice] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const [profile, setProfile] = useState<Profile>();
  const [mode, setMode] = useState<Mode>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const user = profile?.user ?? null;
  const signup = mode === "signup";
  function open(next: Mode) {
    setNotice("");
    setError("");
    setVisible(false);
    setMode(next);
  }
  useEffect(() => {
    let active = true;
    api()
      .then((p) => {
        if (active) {
          setProfile(p);
          if (
            p.hosted &&
            !p.user &&
            new URLSearchParams(location.search).has("join")
          )
            open("signup");
        }
      })
      .catch(() => {
        if (active) {
          setUnavailable(true);
          setProfile({ hosted: false, user: null });
        }
      });
    function reload(e: StorageEvent) {
      if (e.key === "briefready-account-change") location.replace("/");
    }
    function restored(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    window.addEventListener("storage", reload);
    window.addEventListener("pageshow", restored);
    return () => {
      active = false;
      window.removeEventListener("storage", reload);
      window.removeEventListener("pageshow", restored);
    };
  }, []);
  useEffect(() => {
    if (mode) dialog.current?.showModal();
    else dialog.current?.close();
  }, [mode]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await run(mode || "signin", e.currentTarget);
  }
  async function run(action: Mode | "google" | "reset", form: HTMLFormElement) {
    if (busy) return;
    const fields = new FormData(form);
    setNotice("");
    setBusy(true);
    setError("");
    try {
      let data: Profile;
      if (profile?.firebase) {
        setProgress(
          action === "google" ? "Waiting for Google…" : "Contacting Firebase…",
        );
        const result = await authenticate(
          profile.firebase,
          action,
          fields,
          async (token) => {
            setProgress(
              "Firebase signed in. Checking your BriefReady session…",
            );
            return exchangeSession(token, api);
          },
        );
        if ("message" in result) {
          if (action === "signup") open("signin");
          setNotice(result.message);
          return;
        }
        data = result.profile;
      } else {
        if (action === "google" || action === "reset") return;
        data = await api({ action, ...Object.fromEntries(fields) });
      }
      if (!data.user) throw new Error("Please sign in to continue.");
      // Carry this tab's unsaved guest draft into the signed-in session only.
      try {
        for (const suffix of ["", "-sample"]) {
          const draft = sessionStorage.getItem(storageKey + suffix);
          if (draft) {
            sessionStorage.setItem(tabKey(data.user) + suffix, draft);
            sessionStorage.removeItem(storageKey + suffix);
          }
        }
      } catch {}
      announce();
      setMode(undefined);
      if (
        location.pathname.startsWith("/results") &&
        location.search.includes("id=")
      ) {
        location.replace("/history");
        return;
      }
      if (location.search.includes("join")) history.replaceState(null, "", "/");
      setProfile({ ...profile, ...data });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
      dialog.current?.scrollTo({ top: 0 });
    } finally {
      setBusy(false);
      setProgress("");
    }
  }
  async function inspect() {
    if (!profile?.firebase || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    setProgress("Checking Firebase settings…");
    try {
      setNotice(await checkSetup(profile.firebase, location.hostname));
    } catch {
      setError(
        "Could not reach Firebase. Check the connection and try again. [setup/network]",
      );
    } finally {
      setProgress("");
      setBusy(false);
    }
  }
  return (
    <Account.Provider value={{ user, ready: !!profile, open }}>
      {children}
      <dialog
        ref={dialog}
        className="auth"
        aria-labelledby="account-title"
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) setMode(undefined);
        }}
        onClick={(e) => {
          if (e.target === dialog.current && !busy) setMode(undefined);
        }}
      >
        <div className="authInner">
          <div className="row">
            <div className="brand">
              <BookmarkCheck size={22} />
            </div>
            <button
              className="remove"
              aria-label="Close account window"
              disabled={busy}
              onClick={() => setMode(undefined)}
            >
              <X size={20} />
            </button>
          </div>
          <h2 id="account-title">
            {signup ? "Create your account" : "Welcome back"}
          </h2>
          <p className="muted">
            {signup
              ? "Save your briefs, star important projects and pick up where you left off."
              : "Sign in to open your saved projects."}
          </p>
          {profile?.storageRequired ? (
            <p className="error" role="alert">
              Account storage is not connected yet. Please use guest mode.
            </p>
          ) : profile?.setupRequired ? (
            <p className="error" role="alert">
              Sign-in is not configured yet. You can still use guest mode.
            </p>
          ) : unavailable ? (
            <p role="alert">
              Account service unavailable. Refresh the page to try again, or
              continue as a guest.
            </p>
          ) : profile?.hosted && !profile.connected ? (
            <a href={profile.signIn} target="_top" className="button full">
              Continue with ChatGPT
            </a>
          ) : (
            <form key={mode || "closed"} onSubmit={submit}>
              {error && (
                <p className="error" role="alert" style={{ marginBottom: 10 }}>
                  {error}
                </p>
              )}
              {progress && (
                <p className="muted" role="status">
                  {progress}
                </p>
              )}
              {profile?.firebase && (
                <>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <small>Project · {profile.firebase.projectId}</small>
                    <button
                      className="textlink purple"
                      type="button"
                      disabled={busy}
                      onClick={inspect}
                    >
                      Check Firebase setup
                    </button>
                  </div>
                  <button
                    type="button"
                    className="button secondary full"
                    disabled={busy}
                    onClick={(e) => void run("google", e.currentTarget.form!)}
                  >
                    {busy && progress ? "Please wait…" : "Continue with Google"}
                  </button>
                  <p
                    className="center"
                    style={{ margin: "14px 0", fontSize: 14 }}
                  >
                    or use email and password
                  </p>
                </>
              )}
              {notice && (
                <p
                  role="status"
                  style={{ color: "var(--purple)", marginBottom: 14 }}
                >
                  {notice}
                </p>
              )}
              {signup && (
                <label>
                  Display name
                  <input
                    name="name"
                    autoComplete="name"
                    maxLength={60}
                    placeholder="Your name"
                    required
                  />
                </label>
              )}
              {!profile?.hosted && (
                <>
                  <label>
                    Email address
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      maxLength={254}
                      placeholder="you@example.com"
                      required
                    />
                  </label>
                  <label>
                    Password
                    <span className="passwordField">
                      <input
                        type={visible ? "text" : "password"}
                        name="password"
                        autoComplete={
                          signup ? "new-password" : "current-password"
                        }
                        minLength={signup || !profile?.firebase ? 12 : 1}
                        maxLength={128}
                        required
                        placeholder={
                          signup
                            ? "At least 12 characters"
                            : "Enter your password"
                        }
                      />
                      <button
                        type="button"
                        aria-label={visible ? "Hide password" : "Show password"}
                        onClick={() => setVisible(!visible)}
                      >
                        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </span>
                  </label>
                  {profile?.firebase && !signup && (
                    <button
                      className="textlink purple"
                      type="button"
                      disabled={busy}
                      onClick={(e) => {
                        const form = e.currentTarget.form!;
                        const field = form.elements.namedItem(
                          "email",
                        ) as HTMLInputElement;
                        if (field.reportValidity()) void run("reset", form);
                      }}
                    >
                      Forgot password?
                    </button>
                  )}
                  {signup && (
                    <small>
                      Use 12–128 characters.{" "}
                      {profile?.firebase
                        ? "Verify your email before signing in."
                        : "Choose a unique password."}
                    </small>
                  )}
                </>
              )}
              {profile?.hosted && (
                <small>Use the ChatGPT account signed in to this site.</small>
              )}

              <button className="button full" disabled={busy} type="submit">
                {busy ? (
                  <LoaderCircle size={17} className="spin" />
                ) : signup ? (
                  "Create account"
                ) : (
                  "Sign in"
                )}
              </button>
            </form>
          )}
          <div className="switchMode">
            {signup ? "Already have an account?" : "New to BriefReady?"}{" "}
            <button
              className="textlink purple"
              onClick={() => open(signup ? "signin" : "signup")}
              disabled={busy}
            >
              {signup ? "Sign in" : "Sign up"}
            </button>
          </div>
        </div>
      </dialog>
      {user && <ProfileMenuProvider profile={profile!} />}
    </Account.Provider>
  );
}
function ProfileMenuProvider({ profile }: { profile: Profile }) {
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const toggle = () => setShow(true);
    window.addEventListener("open-account", toggle);
    return () => window.removeEventListener("open-account", toggle);
  }, []);
  useEffect(() => {
    if (show) menu.current?.showModal();
    else menu.current?.close();
  }, [show]);
  async function logout() {
    try {
      if (!profile.signOut) await api({ action: "signout" });
      try {
        sessionStorage.removeItem(tabKey(profile.user));
        sessionStorage.removeItem(tabKey(profile.user) + "-sample");
      } catch {}
      announce();
      location.replace(profile.signOut || "/");
    } catch {
      setError("Sign out failed. Please retry.");
    }
  }
  return (
    <dialog
      ref={menu}
      className="auth"
      aria-label="Your account"
      onCancel={() => setShow(false)}
    >
      <div className="authInner">
        <div className="row">
          <span className="brand">
            <UserRound />
          </span>
          <button
            className="remove"
            aria-label="Close"
            onClick={() => setShow(false)}
          >
            <X />
          </button>
        </div>
        <h2>{profile.user?.name}</h2>
        <p className="muted">{profile.user?.email}</p>
        <a className="button full" href="/history">
          My projects
        </a>
        {error && <p role="alert">{error}</p>}
        <button className="button secondary full" onClick={logout}>
          <LogOut size={16} />
          Sign out
        </button>
      </div>
    </dialog>
  );
}
export function AccountButtons() {
  const { user, open, ready } = useAccount();
  if (!ready)
    return <span className="accountSkeleton" aria-label="Checking account" />;
  return user ? (
    <button
      className="accountBtn"
      aria-label="My account"
      title={user.name}
      onClick={() => window.dispatchEvent(new Event("open-account"))}
    >
      <span>{user.name.slice(0, 1).toUpperCase()}</span>
      <strong>{user.name}</strong>
    </button>
  ) : (
    <div className="authButtons">
      <button className="textlink" onClick={() => open("signin")}>
        Sign in
      </button>
      <button className="button small" onClick={() => open("signup")}>
        Sign up
      </button>
    </div>
  );
}
