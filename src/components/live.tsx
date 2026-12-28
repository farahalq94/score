"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { Copy, Radio, Share2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { rpc } from "@/lib/store/account";
import { supabase } from "@/lib/store/adapters";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { ID, Session } from "@/lib/types";
import { Qr } from "./friends";
import { Button, Modal } from "./ui";

export const EMOJI = ["😂", "🔥", "👏", "😮", "😭", "👑"];

/**
 * The live link of one game. Messages on it only ever mean "look again" or carry
 * one of the emoji above; scores themselves always come from the database.
 */
export function useLiveChannel(code: string | null, onScore?: () => void) {
  const [flying, setFlying] = useState<{ id: number; emoji: string; left: number }[]>([]);
  const channel = useRef<RealtimeChannel | null>(null);
  const score = useRef(onScore);
  useEffect(() => {
    score.current = onScore;
  }, [onScore]);
  useEffect(() => {
    if (!code) return;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const ch = supabase()
      .channel(`live:${code}`, { config: { broadcast: { self: true } } })
      .on("broadcast", { event: "score" }, () => score.current?.())
      .on("broadcast", { event: "react" }, ({ payload }) => {
        const emoji = payload?.emoji;
        if (!EMOJI.includes(emoji)) return;
        const id = Math.random();
        setFlying((f) => [...f.slice(-24), { id, emoji, left: 8 + Math.random() * 80 }]);
        timers.add(setTimeout(() => setFlying((f) => f.filter((x) => x.id !== id)), 3000));
      })
      .subscribe();
    channel.current = ch;
    return () => {
      timers.forEach(clearTimeout);
      channel.current = null;
      void supabase().removeChannel(ch);
    };
  }, [code]);
  const send = useCallback((event: "score" | "react", payload: Record<string, string> = {}) => {
    void channel.current?.send({ type: "broadcast", event, payload });
  }, []);
  return { flying, send };
}

export function Flying({ items }: { items: { id: number; emoji: string; left: number }[] }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden data-flying={items.length}>
      {items.map((f) => (
        <span key={f.id} className="anim-float absolute bottom-24 text-5xl" style={{ left: `${f.left}%` }}>
          {f.emoji}
        </span>
      ))}
    </div>
  );
}

/** Host side: turn the live link on, share it, and see reactions come in. */
export function LiveShare({ session }: { session: Session }) {
  const { saving, toast } = useStore();
  const { t } = usePrefs();
  const [code, setCode] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { flying, send } = useLiveChannel(code);
  const link = code ? `${window.location.origin}/live?code=${code}` : "";

  useEffect(() => {
    let alive = true;
    supabase()
      .from("live_links")
      .select("code")
      .eq("session_id", session.id)
      .maybeSingle()
      .then(({ data }) => alive && data && setCode(data.code));
    return () => {
      alive = false;
    };
  }, [session.id]);
  // once a change has reached the database, tell everyone watching to look again
  useEffect(() => {
    if (code && !saving) send("score");
  }, [code, saving, session, send]);

  const turn = async (on: boolean) => {
    setBusy(true);
    try {
      setCode(await rpc<string | null>("share_live", { session: session.id as ID, turn_on: on }));
      if (!on) toast(t("liveStopped"));
    } catch {
      toast(t("saveFailed"), "error");
    }
    setBusy(false);
  };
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
      await navigator.share({ title: "Game Night", text: t("liveShareText"), url: link });
    } catch {} // closed without sharing
  };
  return (
    <>
      <Button size="sm" variant={code ? "primary" : "secondary"} icon={<Radio className="size-4" />} onClick={() => setOpen(true)}>
        {t(code ? "liveOn" : "liveBoard")}
      </Button>
      <Flying items={flying} />
      <Modal open={open} onClose={() => setOpen(false)} title={t("liveBoard")}>
        <div className="flex flex-col items-center gap-5 text-center">
          <p className="text-ink-muted">{t("liveSub")}</p>
          {code ? (
            <>
              <Qr text={link} label={t("liveBoard")} />
              <div className="flex w-full gap-2">
                <Button variant="primary" className="flex-1" icon={<Share2 className="size-4" />} onClick={share}>
                  {t("shareLink")}
                </Button>
                <Button icon={<Copy className="size-4" />} onClick={copy}>
                  {t("copyLink")}
                </Button>
              </div>
              <p className="t-caption text-ink-muted">{t("liveTv")}</p>
              <Button variant="danger" size="sm" disabled={busy} onClick={() => turn(false)}>
                {t("liveStop")}
              </Button>
            </>
          ) : (
            <Button variant="primary" size="lg" disabled={busy} icon={<Radio className="size-5" />} onClick={() => turn(true)}>
              {t("liveStart")}
            </Button>
          )}
        </div>
      </Modal>
    </>
  );
}
