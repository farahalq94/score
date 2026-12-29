"use client";

import {
  CalendarDays,
  ChartNoAxesColumn,
  Cloud,
  Dices,
  Ellipsis,
  FerrisWheel,
  Gamepad2,
  HardDrive,
  History,
  House,
  Languages,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Trophy,
  User,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { pendingInvite } from "@/lib/store/account";
import { supabase } from "@/lib/store/adapters";
import { usePrefs } from "@/lib/store/prefs";
import { supabaseConfigured, useStore } from "@/lib/store/store";
import type { Key } from "@/lib/i18n";
import { AuthScene } from "./auth-scene";
import { Celebration } from "./celebration";
import { ProfileForm } from "./profile-form";
import { Avatar, Button, ConfirmProvider, EmptyState, Field, Input, Loader, Modal, cx } from "./ui";

const NAV: { href: string; key: Key; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { href: "/", key: "navHome", icon: House },
  { href: "/history", key: "navHistory", icon: History },
  { href: "/leaderboards", key: "navLeaderboards", icon: ChartNoAxesColumn },
  { href: "/players", key: "navPlayers", icon: User },
  { href: "/groups", key: "navGroups", icon: Users },
  { href: "/games", key: "navGames", icon: Gamepad2 },
  { href: "/dice", key: "navDice", icon: Dices },
  { href: "/forfeits", key: "navForfeits", icon: FerrisWheel },
  { href: "/invites", key: "navInvites", icon: CalendarDays },
  { href: "/tournaments", key: "navTournaments", icon: Trophy },
  { href: "/recap", key: "navRecap", icon: Sparkles },
  { href: "/settings", key: "navSettings", icon: Settings },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function Logo({ compact }: { compact?: boolean }) {
  const { t, lang } = usePrefs();
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-md">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG, nothing to optimise */}
      <img src="/icons/logo.svg" alt="" width={44} height={44} className="logo size-11 shrink-0" />
      {!compact && (
        <span className="leading-tight">
          <span className="block font-medium">{t("appName")}</span>
          <span className="block t-caption text-ink-muted" lang={lang === "ar" ? "en" : "ar"}>{lang === "ar" ? "Game Night" : "قيم نايت"}</span>
        </span>
      )}
    </Link>
  );
}

function PrefToggles() {
  const { lang, setLang, theme, setTheme, t } = usePrefs();
  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setLang(lang === "ar" ? "en" : "ar")}
        icon={<Languages className="size-4" />}
        aria-label={t("language")}
      >
        {lang === "ar" ? "English" : "العربية"}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        icon={theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
        aria-label={t("theme")}
      >
        {theme === "dark" ? t("themeLight") : t("themeDark")}
      </Button>
    </div>
  );
}

function ProfileLink({ compact, onClick, className }: { compact?: boolean; onClick?: () => void; className?: string }) {
  const { t } = usePrefs();
  const { db, email } = useStore();
  const active = usePathname() === "/profile";
  const me = db.profiles[0];
  return (
    <Link
      href="/profile"
      onClick={onClick}
      aria-label={t("profileTitle")}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex min-h-11 min-w-11 items-center rounded-md transition-colors",
        compact ? "justify-center" : cx("gap-3 px-3 py-1.5", active ? "bg-brand-soft" : "hover:bg-surface-200"),
        className,
      )}
    >
      <Avatar player={{ name: me?.name || email || "", nickname: null, avatar: me?.avatar ?? null }} size={compact ? 32 : 40} />
      {!compact && (
        <span className="min-w-0">
          <span className="block t-label">{t("profileTitle")}</span>
          <span className="block truncate t-caption text-ink-muted">{me?.name || email}</span>
        </span>
      )}
    </Link>
  );
}

function Sidebar() {
  const { t } = usePrefs();
  const { backend, saving } = useStore();
  const path = usePathname();
  return (
    <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-4 border-e border-divider bg-surface-100 px-4 py-6 lg:flex">
      <Logo />
      <ProfileLink />
      <Button variant="primary" size="lg" href="/play/new" icon={<Plus className="size-5" />}>
        {t("quickStart")}
      </Button>
      {/* scrolls on short screens, so nothing below it is pushed out of sight */}
      <nav className="-mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-1">
        {NAV.map(({ href, key, icon: Icon }) => {
          const active = isActive(path, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex min-h-11 shrink-0 items-center gap-3 rounded-md px-3 t-label transition-colors",
                active ? "bg-brand-soft text-ink" : "text-ink-muted hover:bg-surface-200 hover:text-ink",
              )}
            >
              <Icon className={cx("size-5", active && "text-brand")} strokeWidth={1.8} />
              {t(key)}
            </Link>
          );
        })}
      </nav>
      <div className="flex flex-col gap-3">
        <PrefToggles />
        <div className="flex items-center gap-2 px-3 t-caption text-ink-muted">
          {backend === "supabase" ? <Cloud className="size-4" /> : <HardDrive className="size-4" />}
          <span>{backend === "supabase" ? "Supabase" : t("localBanner")}</span>
          {saving && <span className="ms-auto size-2 rounded-full bg-brand pip-pulse" aria-label="saving" />}
        </div>
      </div>
    </aside>
  );
}

function MobileBar() {
  const { t } = usePrefs();
  const path = usePathname();
  const [more, setMore] = useState(false);
  const items = [NAV[0], NAV[3], null, NAV[1], NAV[2]];
  return (
    <>
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-divider bg-surface-100/85 px-4 py-2.5 backdrop-blur-lg lg:hidden">
        <Logo />
        <div className="flex items-center gap-1">
          <Link
            href="/dice"
            aria-label={t("navDice")}
            aria-current={isActive(path, "/dice") ? "page" : undefined}
            className={cx("flex size-11 items-center justify-center rounded-md", isActive(path, "/dice") ? "bg-brand-soft text-brand" : "hover:bg-surface-300")}
          >
            <Dices className="size-6" strokeWidth={1.8} />
          </Link>
          <ProfileLink compact />
          <button
            type="button"
            onClick={() => setMore(true)}
            className="flex size-11 items-center justify-center rounded-md hover:bg-surface-300"
            aria-label={t("more")}
          >
            <Ellipsis className="size-6" />
          </button>
        </div>
      </header>
      <nav
        className="no-print fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 mx-auto grid max-w-md grid-cols-5 items-center rounded-full border border-divider bg-surface-200/92 px-2 py-1.5 shadow-raised backdrop-blur-lg lg:hidden"
        aria-label="Main"
      >
        {items.map((it, i) =>
          it ? (
            <Link
              key={it.href}
              href={it.href}
              aria-current={isActive(path, it.href) ? "page" : undefined}
              className={cx(
                "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-medium transition-colors",
                isActive(path, it.href) ? "bg-brand-soft text-brand" : "text-ink-muted",
              )}
            >
              <it.icon className="size-5" strokeWidth={1.8} />
              <span className="truncate max-w-full">{t(it.key === "navLeaderboards" ? "navRanks" : it.key)}</span>
            </Link>
          ) : (
            <Link
              key={i}
              href="/play/new"
              aria-label={t("navPlay")}
              className="mx-auto -mt-6 flex size-14 items-center justify-center rounded-full bg-brand text-on-brand shadow-glow active:scale-95 transition-transform"
            >
              <Plus className="size-7" />
            </Link>
          ),
        )}
      </nav>
      <Modal open={more} onClose={() => setMore(false)} title={t("more")}>
        <ProfileLink onClick={() => setMore(false)} className="mb-2 min-h-16 bg-surface-300" />
        <div className="grid grid-cols-2 gap-2">
          {NAV.slice(4).concat(NAV[2]).map(({ href, key, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMore(false)}
              className="flex min-h-14 items-center gap-3 rounded-md bg-surface-300 px-4 t-label"
            >
              <Icon className="size-5 text-brand" />
              {t(key)}
            </Link>
          ))}
        </div>
        <div className="mt-4">
          <PrefToggles />
        </div>
      </Modal>
    </>
  );
}

function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cx(
            "anim-rise rounded-md px-4 py-2.5 t-label shadow-raised",
            t.kind === "error" ? "bg-negative text-white" : "bg-ink text-surface-100",
          )}
        >
          {t.msg}
        </div>
      ))}
    </div>
  );
}

function AuthFrame({ title, sub, onSubmit, children }: { title: string; sub: string; onSubmit: () => Promise<void>; children: React.ReactNode }) {
  return (
    <AuthScene logo={<Logo />} footer={<PrefToggles />}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void onSubmit();
        }}
      >
        <h1 className="t-h1">{title}</h1>
        <p className="mb-5 text-ink-muted">{sub}</p>
        <div className="flex flex-col gap-4">{children}</div>
      </form>
    </AuthScene>
  );
}

function AuthMessage({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="t-caption text-ink">
      {children}
    </p>
  );
}

/** Supabase's messages are English only; translate the ones people actually meet here. */
const AUTH_ERRORS: Record<string, Key> = {
  invalid_credentials: "errCredentials",
  email_not_confirmed: "checkEmail",
  over_email_send_rate_limit: "errTooMany",
  over_request_rate_limit: "errTooMany",
  same_password: "errSamePassword",
  weak_password: "errWeakPassword",
};

const authError = (e: { code?: string; message: string }, t: (k: Key) => string) => {
  const key = e.code ? AUTH_ERRORS[e.code] : undefined;
  return key ? t(key) : e.message;
};

/** For new passwords only; older, shorter ones still sign in. Keep in step with Supabase → Auth → Email. */
const MIN_PASSWORD = 8;

function AuthScreen() {
  const { t } = usePrefs();
  const { linkExpired } = useStore();
  const invited = usePathname() === "/join";
  const [mode, setMode] = useState<"in" | "up" | "forgot">(invited ? "up" : "in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = (next: typeof mode) => {
    setMode(next);
    setMsg(null);
  };
  const submit = async () => {
    setBusy(true);
    setMsg(null);
    const auth = supabase().auth;
    const back = window.location.origin;
    if (mode === "forgot") {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: back });
      setMsg(error ? authError(error, t) : t("resetSent"));
    } else {
      const { error, data } =
        mode === "in"
          ? await auth.signInWithPassword({ email, password })
          : await auth.signUp({ email, password, options: { emailRedirectTo: invited ? window.location.href : back } });
      if (error) setMsg(authError(error, t));
      else if (mode === "up" && !data.session) setMsg(t("checkEmail"));
    }
    setBusy(false);
  };
  const title = { in: t("signIn"), up: t("signUp"), forgot: t("resetTitle") }[mode];
  const link = "t-label text-brand min-h-11";
  return (
    <AuthFrame title={title} sub={t(mode === "forgot" ? "resetSub" : invited ? "invitedAuth" : "authSub")} onSubmit={submit}>
      <Field label={t("email")}>
        {(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      {mode !== "forgot" && (
        <Field label={t("password")} hint={mode === "up" ? t("newPasswordSub") : undefined}>
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              minLength={mode === "up" ? MIN_PASSWORD : undefined}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
      )}
      {(msg || linkExpired) && <AuthMessage>{msg ?? t("linkExpired")}</AuthMessage>}
      <Button type="submit" variant="primary" size="lg" disabled={busy}>
        {mode === "forgot" ? t("resetSend") : title}
      </Button>
      {mode === "forgot" ? (
        <button type="button" className={link} onClick={() => go("in")}>
          {t("backToSignIn")}
        </button>
      ) : (
        <div className="flex flex-col">
          {mode === "in" && (
            <button type="button" className={link} onClick={() => go("forgot")}>
              {t("forgotPassword")}
            </button>
          )}
          <button type="button" className={link} onClick={() => go(mode === "in" ? "up" : "in")}>
            {mode === "in" ? t("noAccount") : t("haveAccount")}
          </button>
        </div>
      )}
    </AuthFrame>
  );
}

function NewPasswordScreen() {
  const { t } = usePrefs();
  const { finishRecovery, toast } = useStore();
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setMsg(null);
    const { error } = await supabase().auth.updateUser({ password });
    setBusy(false);
    if (error) return setMsg(authError(error, t));
    toast(t("passwordSaved"));
    finishRecovery();
  };
  return (
    <AuthFrame title={t("newPasswordTitle")} sub={t("newPasswordSub")} onSubmit={submit}>
      <Field label={t("newPassword")}>
        {(id) => (
          <Input id={id} type="password" autoComplete="new-password" minLength={MIN_PASSWORD} required value={password} onChange={(e) => setPassword(e.target.value)} />
        )}
      </Field>
      {msg && <AuthMessage>{msg}</AuthMessage>}
      <Button type="submit" variant="primary" size="lg" disabled={busy}>
        {t("savePassword")}
      </Button>
    </AuthFrame>
  );
}

/** Every account needs a name and username before it can be added to games. */
function ProfileSetup() {
  const { signOut } = useStore();
  const { t } = usePrefs();
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden p-4 sm:p-6">
      <div className="hero-glow" />
      <div className="relative w-full max-w-md rounded-lg border border-divider bg-surface-200 p-6 shadow-raised anim-rise sm:p-8">
        <Logo />
        <h1 className="t-h1 mt-6">{t("setupTitle")}</h1>
        <p className="mb-6 text-ink-muted">{t("setupSub")}</p>
        <ProfileForm submitLabel={t("next")} />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-divider pt-4">
          <PrefToggles />
          <Button size="sm" variant="ghost" onClick={signOut}>
            {t("signOut")}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { authed, ready, loadFailed, retry, recovering, db } = useStore();
  const { t } = usePrefs();
  const path = usePathname();
  const router = useRouter();
  const me = db.profiles[0];
  const needsProfile = supabaseConfigured && authed && ready && !loadFailed && !(me?.name && me.username);

  // An invite survives signing up and confirming the email, even in another tab.
  useEffect(() => {
    if (!supabaseConfigured) return;
    if (path === "/join") {
      const code = new URLSearchParams(window.location.search).get("code");
      if (code) pendingInvite.set(code);
    } else if (authed && ready && !needsProfile) {
      const code = pendingInvite.get();
      if (code) router.replace(`/join?code=${encodeURIComponent(code)}`);
    }
  }, [path, authed, ready, needsProfile, router]);

  // the live scoreboard and invites are for anyone with the link, signed in or not
  if (path === "/live" || path === "/rsvp")
    return (
      <>
        {children}
        <Celebration />
      </>
    );
  if (recovering)
    return (
      <>
        <NewPasswordScreen />
        <Toasts />
      </>
    );
  if (supabaseConfigured && !authed)
    return (
      <>
        <AuthScreen />
        <Toasts />
      </>
    );
  if (needsProfile)
    return (
      <>
        <ProfileSetup />
        <Toasts />
      </>
    );
  return (
    <ConfirmProvider>
      <div className="flex min-h-dvh">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileBar />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
            {!ready ? (
              <Loader />
            ) : loadFailed ? (
              <EmptyState
                title={t("loadFailedTitle")}
                body={t("loadFailedBody")}
                action={
                  <Button variant="primary" onClick={retry}>
                    {t("tryAgain")}
                  </Button>
                }
              />
            ) : (
              children
            )}
          </main>
        </div>
      </div>
      <Celebration />
      <Toasts />
    </ConfirmProvider>
  );
}
