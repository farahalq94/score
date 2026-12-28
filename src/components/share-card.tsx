"use client";

import { Download, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { drawCard, type CardSpec } from "@/lib/share-card";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { Button, Modal } from "./ui";

/** Preview of a picture, ready to send. It is drawn first, so sharing starts right on the tap. */
export function ShareCard({ spec, fileName, title, onClose }: { spec: CardSpec; fileName: string; title: string; onClose: () => void }) {
  const { t } = usePrefs();
  const { toast } = useStore();
  const [pic, setPic] = useState<{ url: string; file: File } | "failed" | null>(null);
  const [fixed] = useState(spec);
  useEffect(() => {
    let url = "";
    let alive = true;
    drawCard(fixed)
      .then((blob) => {
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setPic({ url, file: new File([blob], fileName, { type: "image/png" }) });
      })
      .catch((e) => {
        console.error(e);
        setPic("failed");
      });
    return () => {
      alive = false;
      URL.revokeObjectURL(url);
    };
  }, [fixed, fileName]);
  const ready = pic && pic !== "failed" ? pic : null;
  const canShare = ready && navigator.canShare?.({ files: [ready.file] });
  const download = () => {
    const a = document.createElement("a");
    a.href = ready!.url;
    a.download = fileName;
    a.click();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button disabled={!ready} icon={<Download className="size-4" />} onClick={download}>
            {t("download")}
          </Button>
          {canShare && (
            <Button
              variant="primary"
              icon={<Share2 className="size-4" />}
              onClick={async () => {
                try {
                  await navigator.share({ files: [ready.file] });
                } catch (e) {
                  if ((e as Error).name !== "AbortError") toast(t("saveFailed"), "error");
                }
              }}
            >
              {t("share")}
            </Button>
          )}
        </>
      }
    >
      <div className="mx-auto flex aspect-[4/5] max-h-[60dvh] items-center justify-center overflow-hidden rounded-lg bg-surface-300 text-ink-muted">
        {/* eslint-disable-next-line @next/next/no-img-element -- a picture made in the browser */}
        {ready ? <img src={ready.url} alt={title} className="size-full object-contain" /> : t(pic === "failed" ? "cardFailed" : "loading")}
      </div>
    </Modal>
  );
}
