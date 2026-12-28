"use client";

import { Camera, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toPhoto } from "@/lib/image";
import { supabase } from "@/lib/store/adapters";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { ID } from "@/lib/types";
import { Button, Card, SectionTitle, cx, useConfirm } from "./ui";

/** One group photo for a game. Loaded on its own, because photos are heavy. */
export function NightPhoto({ sessionId }: { sessionId: ID }) {
  const { toast } = useStore();
  const { t } = usePrefs();
  const confirm = useConfirm();
  const file = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "failed" | "ready" | "busy">("loading");
  useEffect(() => {
    let alive = true;
    supabase()
      .from("session_photos")
      .select("photo")
      .eq("session_id", sessionId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return;
        setPhoto(data?.photo ?? null);
        setState(error ? "failed" : "ready");
      });
    return () => {
      alive = false;
    };
  }, [sessionId]);

  const upload = async (f: File) => {
    setState("busy");
    try {
      const next = await toPhoto(f);
      const { error } = await supabase().from("session_photos").upsert({ session_id: sessionId, photo: next }, { onConflict: "session_id" });
      if (error) throw error;
      setPhoto(next);
      toast(t("photoSaved"));
    } catch (e) {
      console.error(e);
      toast(t("photoFailed"), "error");
    }
    setState("ready");
  };
  const remove = async () => {
    if (!(await confirm({ title: t("removePhotoQ"), confirmLabel: t("removePhoto"), danger: true }))) return;
    setState("busy");
    const { error } = await supabase().from("session_photos").delete().eq("session_id", sessionId);
    if (error) toast(t("saveFailed"), "error");
    else setPhoto(null);
    setState("ready");
  };

  if (state === "loading" || state === "failed") return null;
  return (
    <Card className={cx(!photo && "no-print")}>
      <SectionTitle sub={photo ? undefined : t("nightPhotoSub")}>{t("nightPhoto")}</SectionTitle>
      {/* eslint-disable-next-line @next/next/no-img-element -- stored as data, nothing to optimise */}
      {photo && <img src={photo} alt={t("nightPhoto")} className="mb-4 max-h-[70dvh] w-full rounded-md object-contain" />}
      <input
        ref={file}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label={t("uploadPhoto")}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void upload(f);
        }}
      />
      <div className="no-print flex gap-2">
        <Button size="sm" disabled={state === "busy"} icon={<Camera className="size-4" />} onClick={() => file.current?.click()}>
          {t(photo ? "changePhoto" : "uploadPhoto")}
        </Button>
        {photo && (
          <Button size="sm" variant="ghost" disabled={state === "busy"} icon={<Trash2 className="size-4" />} onClick={remove}>
            {t("removePhoto")}
          </Button>
        )}
      </div>
    </Card>
  );
}
