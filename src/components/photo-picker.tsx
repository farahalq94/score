"use client";

import { Camera, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toThumb } from "@/lib/image";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { Button } from "./ui";

/** Upload / remove buttons for a square photo; gives back a small data URL. */
export function PhotoPicker({ value, onChange, size }: { value: string | null; onChange: (photo: string | null) => void; size?: number }) {
  const { t } = usePrefs();
  const { toast } = useStore();
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-wrap gap-2">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label={t("uploadPhoto")}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          try {
            onChange(await toThumb(f, size));
          } catch {
            toast(t("photoFailed"), "error");
          } finally {
            setBusy(false);
          }
        }}
      />
      <Button type="button" size="sm" icon={<Camera className="size-4" />} disabled={busy} onClick={() => fileRef.current?.click()}>
        {value ? t("changePhoto") : t("uploadPhoto")}
      </Button>
      {value && (
        <Button type="button" size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => onChange(null)}>
          {t("removePhoto")}
        </Button>
      )}
    </div>
  );
}
