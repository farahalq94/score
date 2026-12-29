"use client";

import { CalendarDays, Languages, MapPin } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ANSWERS, EVENT_TIME, Replies, type Answer } from "@/components/invites";
import { Button, Card, EmptyState, Field, IconButton, Input, Loader, cx } from "@/components/ui";
import { randomHex } from "@/lib/actions";
import type { Key } from "@/lib/i18n";
import { rpc } from "@/lib/store/account";
import { usePrefs } from "@/lib/store/prefs";
import { supabaseConfigured } from "@/lib/store/store";

interface Invite {
  title: string;
  starts_at: string;
  place: string | null;
  note: string | null;
  closed: boolean;
  host: string | null;
  mine: { name: string; answer: Answer } | null;
  replies: { name: string; answer: Answer }[];
}

/** A secret this browser keeps, so only it can change its own reply. */
const GUEST = "game-night:guest";
const NAME = "game-night:guest-name";
function guestKey() {
  let k = localStorage.getItem(GUEST);
  if (!k) localStorage.setItem(GUEST, (k = randomHex(16)));
  return k;
}

export default function RsvpPage() {
  return (
    <Suspense fallback={<Loader />}>
      <Rsvp />
    </Suspense>
  );
}

function Rsvp() {
  const code = useSearchParams().get("code");
  const { t, lang, setLang, fmtDate } = usePrefs();
  const [invite, setInvite] = useState<Invite | null | "gone" | "offline">(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ key: Key; bad?: boolean } | null>(null);

  const load = useCallback(async () => {
    if (!code || !supabaseConfigured) return setInvite("gone");
    try {
      const i = await rpc<Invite | null>("event_info", { event_code: code, guest: guestKey() });
      setInvite(i ?? "gone");
      setName((n) => n || i?.mine?.name || localStorage.getItem(NAME) || "");
    } catch {
      setInvite((old) => old ?? "offline");
    }
  }, [code]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load of outside data
    void load();
    const again = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, [load]);

  if (invite === null) return <Loader />;
  if (invite === "offline")
    return <EmptyState title={t("loadFailedTitle")} body={t("loadFailedBody")} action={<Button variant="primary" onClick={() => void load()}>{t("tryAgain")}</Button>} />;
  if (invite === "gone") return <EmptyState title={t("inviteGone")} body={t("inviteGoneBody")} />;

  const answer = async (reply: Answer) => {
    const mine = name.trim();
    if (!mine) return setMessage({ key: "rsvpNeedName", bad: true });
    setBusy(true);
    try {
      setInvite(await rpc<Invite>("answer_event", { event_code: code, guest: guestKey(), guest_name: mine, reply }));
      localStorage.setItem(NAME, mine);
      setMessage({ key: reply === "yes" ? "rsvpThanksYes" : reply === "maybe" ? "rsvpThanksMaybe" : "rsvpThanksNo" });
    } catch (e) {
      const why = String((e as Error).message);
      if (why.includes("NOT_FOUND") || why.includes("CLOSED")) void load();
      setMessage({ key: why.includes("FULL") ? "rsvpFull" : why.includes("TOO_MANY") ? "errTooMany" : "saveFailed", bad: true });
    }
    setBusy(false);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-5 px-4 py-6">
      <div className="flex items-center justify-between">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG, nothing to optimise */}
        <img src="/icons/logo.svg" alt="Game Night" width={56} height={56} className="size-14" />
        <IconButton label={t("language")} onClick={() => setLang(lang === "ar" ? "en" : "ar")}>
          <Languages className="size-6" />
        </IconButton>
      </div>
      <Card className="relative overflow-hidden">
        <div className="hero-glow" />
        <div className="relative flex flex-col gap-4">
          <p className="t-label text-brand">{invite.host ? t("invitedBy", { n: invite.host }) : t("invited")}</p>
          <h1 className="t-h1 [overflow-wrap:anywhere]">{invite.title}</h1>
          <p className="flex items-start gap-3">
            <CalendarDays className="mt-0.5 size-5 shrink-0 text-brand" /> {fmtDate(invite.starts_at, EVENT_TIME)}
          </p>
          {invite.place && (
            <p className="flex items-start gap-3 [overflow-wrap:anywhere]">
              <MapPin className="mt-0.5 size-5 shrink-0 text-brand" /> {invite.place}
            </p>
          )}
          {invite.note && <p className="whitespace-pre-line text-ink-muted [overflow-wrap:anywhere]">{invite.note}</p>}
        </div>
      </Card>

      {invite.closed ? (
        <Card className="text-center t-label">{t("inviteClosed")}</Card>
      ) : (
        <Card className="flex flex-col gap-4">
          <h2 className="t-h2">{t("areYouComing")}</h2>
          <Field label={t("yourName")}>{(id) => <Input id={id} value={name} maxLength={40} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />}</Field>
          <div className="grid grid-cols-3 gap-2">
            {ANSWERS.map(({ value, key, icon: Icon, tone }) => {
              const picked = invite.mine?.answer === value;
              return (
                <button
                  key={value}
                  type="button"
                  disabled={busy}
                  aria-pressed={picked}
                  onClick={() => void answer(value)}
                  className={cx(
                    "flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-md border-2 px-1 text-center t-label transition active:scale-95 disabled:opacity-60",
                    picked ? cx(tone, "border-ink") : "border-divider hover:border-border",
                  )}
                >
                  <Icon className="size-6" /> {t(key)}
                </button>
              );
            })}
          </div>
          <p role="status" className={cx("min-h-5 t-label", message?.bad ? "text-negative" : "text-positive")}>
            {message && t(message.key)}
          </p>
          <p className="t-caption text-ink-muted">{t("rsvpPrivacy")}</p>
        </Card>
      )}
      {invite.replies.length > 0 && (
        <Card>
          <h2 className="mb-4 t-h2">{t("whosComing")}</h2>
          <Replies list={invite.replies} />
        </Card>
      )}
    </main>
  );
}
