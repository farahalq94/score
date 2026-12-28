"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Avatar, Button, Card, EmptyState, Loader } from "@/components/ui";
import { pendingInvite, rpc } from "@/lib/store/account";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";

export default function JoinPage() {
  return (
    <Suspense fallback={<Loader />}>
      <Join />
    </Suspense>
  );
}

interface Info {
  name: string;
  username: string;
  avatar: string | null;
  is_me: boolean;
  already: boolean;
}

function Join() {
  const code = useSearchParams().get("code") ?? "";
  const router = useRouter();
  const { backend, reload, toast } = useStore();
  const { t } = usePrefs();
  const [info, setInfo] = useState<Info | "invalid" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (backend !== "supabase") return;
    rpc<Info[]>("invite_info", { invite_code: code })
      .then((r) => {
        setInfo(r[0] ?? "invalid");
        // nothing left to answer, so don't bring the person back here
        if (!r[0] || r[0].is_me || r[0].already) pendingInvite.clear();
      })
      .catch(() => setInfo("failed"));
  }, [backend, code]);

  const home = <Button href="/">{t("navHome")}</Button>;
  if (backend !== "supabase" || info === "invalid") return <EmptyState title={t("inviteInvalid")} body={t("inviteInvalidBody")} action={home} />;
  if (info === "failed") return <EmptyState title={t("loadFailedTitle")} body={t("loadFailedBody")} action={home} />;
  if (!info) return <Loader />;
  if (info.is_me) return <EmptyState title={t("ownInvite")} body={t("ownInviteBody")} action={home} />;

  const leave = () => {
    pendingInvite.clear();
    router.replace("/");
  };
  const accept = async () => {
    setBusy(true);
    try {
      await rpc("accept_invite", { invite_code: code });
      await reload();
      toast(t("friendAdded"));
      leave();
    } catch (e) {
      if (e instanceof Error && e.message.includes("INVITE_INVALID")) setInfo("invalid");
      else toast(t("saveFailed"), "error");
      setBusy(false);
    }
  };
  return (
    <Card className="mx-auto mt-6 flex max-w-md flex-col items-center gap-4 text-center">
      <Avatar player={{ ...info, nickname: null }} size={96} ring />
      <div>
        <h1 className="t-h1">{t(info.already ? "alreadyFriends" : "inviteFrom", { n: info.name })}</h1>
        <bdi dir="ltr" className="t-caption text-ink-muted">
          @{info.username}
        </bdi>
      </div>
      {info.already ? (
        home
      ) : (
        <>
          <p className="text-ink-muted">{t("inviteConsent")}</p>
          <div className="flex w-full gap-2">
            <Button variant="primary" size="lg" className="flex-1" disabled={busy} onClick={accept}>
              {t("accept")}
            </Button>
            <Button size="lg" disabled={busy} onClick={leave}>
              {t("decline")}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
