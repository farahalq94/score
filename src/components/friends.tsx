"use client";

import { Check, Copy, RefreshCw, Search, Share2, UserPlus, X } from "lucide-react";
import qrcode from "qrcode-generator";
import { useEffect, useMemo, useState } from "react";
import { rpc } from "@/lib/store/account";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { Avatar, Button, Card, Input, Modal, SectionTitle, useConfirm } from "./ui";

export function Qr({ text, label }: { text: string; label: string }) {
  const { path, n } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let path = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
    return { path, n };
  }, [text]);
  return (
    <svg viewBox={`-3 -3 ${n + 6} ${n + 6}`} role="img" aria-label={label} className="size-44 rounded-md bg-white" shapeRendering="crispEdges">
      <path d={path} fill="#1f1014" />
    </svg>
  );
}

interface Found {
  name: string;
  username: string;
  avatar: string | null;
  state: "me" | "added" | "sent" | "new";
}

/** Two ways to add a player: share a link (or QR), or ask someone by username. */
export function AddFriend({ onClose }: { onClose: () => void }) {
  const { t, lang } = usePrefs();
  const { toast } = useStore();
  const confirm = useConfirm();
  const [code, setCode] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found | "none" | null>(null);
  const [busy, setBusy] = useState(false);
  const link = code ? `${window.location.origin}/join?code=${code}` : "";

  useEffect(() => {
    rpc<string>("my_invite")
      .then(setCode)
      .catch(() => setFailed(true));
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast(t("copied"));
    } catch {
      toast(t("saveFailed"), "error");
    }
  };
  const share = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: "Game Night", text: t("inviteText"), url: link });
    } catch {} // closed without sharing
  };
  const renew = async () => {
    if (!(await confirm({ title: t("renewLinkQ"), body: t("renewLinkBody"), confirmLabel: t("renewLink") }))) return;
    rpc<string>("my_invite", { renew: true })
      .then((c) => {
        setCode(c);
        toast(t("saved"));
      })
      .catch(() => toast(t("saveFailed"), "error"));
  };
  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast(t(String((e as Error).message).includes("TOO_MANY") ? "errTooMany" : "saveFailed"), "error");
    }
    setBusy(false);
  };

  return (
    <Modal open onClose={onClose} title={t("addPlayer")}>
      <div className="flex flex-col gap-6">
        <section className="flex flex-col items-center gap-4 text-center">
          <div>
            <h3 className="t-label">{t("inviteTitle")}</h3>
            <p className="t-caption text-ink-muted">{t("inviteSub")}</p>
          </div>
          {code ? (
            <Qr text={link} label={t("inviteQr")} />
          ) : (
            <div className="flex size-44 items-center justify-center rounded-md bg-surface-300 p-4 t-caption text-ink-muted">
              {failed ? t("loadFailedBody") : t("loading")}
            </div>
          )}
          <div className="flex w-full gap-2">
            <Button variant="primary" className="flex-1" disabled={!code} icon={<Share2 className="size-4" />} onClick={share}>
              {t("shareLink")}
            </Button>
            <Button disabled={!code} icon={<Copy className="size-4" />} onClick={copy}>
              {t("copyLink")}
            </Button>
          </div>
          <button type="button" disabled={!code} onClick={renew} className="inline-flex min-h-9 items-center gap-1.5 t-caption text-ink-muted hover:text-ink">
            <RefreshCw className="size-3.5" /> {t("renewLink")}
          </button>
        </section>

        <section className="border-t border-divider pt-5">
          <h3 className="mb-2 t-label">{t("byUsername")}</h3>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!q.trim()) return;
              void act(async () => setFound((await rpc<Found[]>("find_account", { wanted: q }))[0] ?? "none"));
            }}
          >
            <Input
              dir="ltr"
              value={q}
              aria-label={t("username")}
              placeholder={lang === "ar" ? "username" : "@username"}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => {
                setQ(e.target.value);
                setFound(null);
              }}
            />
            <Button type="submit" disabled={busy} icon={<Search className="size-4" />}>
              {t("search")}
            </Button>
          </form>
          <div aria-live="polite">
            {found === "none" && <p className="mt-3 t-caption text-ink-muted">{t("noAccountFound")}</p>}
            {found && found !== "none" && (
              <div className="mt-3 flex items-center gap-3 rounded-md bg-surface-300/50 p-3">
                <Avatar player={{ ...found, nickname: null }} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="truncate t-label">{found.name}</div>
                  <bdi dir="ltr" className="t-caption text-ink-muted">
                    @{found.username}
                  </bdi>
                </div>
                {found.state === "new" ? (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={busy}
                    icon={<UserPlus className="size-4" />}
                    onClick={() =>
                      act(async () => {
                        const s = await rpc<"sent" | "added" | "none">("request_friend", { wanted: found.username });
                        setFound(s === "none" ? "none" : { ...found, state: s });
                      })
                    }
                  >
                    {t("sendRequest")}
                  </Button>
                ) : (
                  <span className="t-caption text-ink-muted">
                    {t(found.state === "me" ? "thatsYou" : found.state === "added" ? "alreadyAdded" : "requestSent")}
                  </span>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </Modal>
  );
}

/** People who asked to add me. Nothing is shared until I accept. */
export function FriendRequests() {
  const { account, reload, toast } = useStore();
  const { t } = usePrefs();
  const [busy, setBusy] = useState(false);
  if (!account.requests.length) return null;
  const answer = async (id: string, accept: boolean) => {
    setBusy(true);
    try {
      await rpc("answer_request", { request_id: id, accept });
      await reload();
      toast(t(accept ? "friendAdded" : "requestDeclined"));
    } catch {
      toast(t("saveFailed"), "error");
    }
    setBusy(false);
  };
  return (
    <section>
      <SectionTitle sub={t("requestsSub")}>{t("requestsTitle")}</SectionTitle>
      <Card className="flex flex-col gap-3">
        {account.requests.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3">
            <Avatar player={{ ...r, nickname: null }} size={44} />
            <div className="min-w-0 flex-1">
              <div className="truncate t-label">{r.name}</div>
              <bdi dir="ltr" className="t-caption text-ink-muted">
                @{r.username}
              </bdi>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="primary" disabled={busy} icon={<Check className="size-4" />} onClick={() => answer(r.id, true)}>
                {t("accept")}
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} icon={<X className="size-4" />} onClick={() => answer(r.id, false)}>
                {t("decline")}
              </Button>
            </div>
          </div>
        ))}
      </Card>
    </section>
  );
}
