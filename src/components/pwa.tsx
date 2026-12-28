"use client";

import { CircleCheck, Download, Smartphone } from "lucide-react";
import { useEffect } from "react";
import { promptInstall, startPwa, useInstallState } from "@/lib/pwa";
import { usePrefs } from "@/lib/store/prefs";
import { Button, Card, SectionTitle } from "./ui";

export function PwaBoot() {
  useEffect(startPwa, []);
  return null;
}

export function InstallCard() {
  const { t } = usePrefs();
  const state = useInstallState();
  const body = { installed: t("installDone"), prompt: t("installBody"), ios: t("installIos"), manual: t("installManual") }[state];
  return (
    <Card>
      <SectionTitle>{t("installTitle")}</SectionTitle>
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-brand-soft">
          {state === "installed" ? <CircleCheck className="size-5" /> : <Smartphone className="size-5" />}
        </span>
        <p className="text-ink-muted">{body}</p>
      </div>
      {state === "prompt" && (
        <div className="mt-5">
          <Button variant="primary" icon={<Download className="size-4" />} onClick={promptInstall}>
            {t("installAction")}
          </Button>
        </div>
      )}
    </Card>
  );
}
