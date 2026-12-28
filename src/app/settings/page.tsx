"use client";

import { Cloud, Database, Download, HardDrive, LogOut, Sparkles, Trash2 } from "lucide-react";
import { InstallCard } from "@/components/pwa";
import { Button, Card, PageHeader, SectionTitle, Segmented, useConfirm } from "@/components/ui";
import { hasDemo, removeDemo } from "@/lib/actions";
import { buildDemo } from "@/lib/demo";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";

export default function SettingsPage() {
  const { db, commit, backend, email, signOut, toast } = useStore();
  const { t, lang, setLang, theme, setTheme } = usePrefs();
  const confirm = useConfirm();
  const demo = hasDemo(db);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), ...db }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `score-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader title={t("settingsTitle")} />

      <Card>
        <SectionTitle>{t("language")}</SectionTitle>
        <Segmented
          value={lang}
          onChange={setLang}
          options={[
            { value: "ar", label: "العربية" },
            { value: "en", label: "English" },
          ]}
        />
        <div className="mt-6">
          <SectionTitle>{t("theme")}</SectionTitle>
          <Segmented
            value={theme}
            onChange={setTheme}
            options={[
              { value: "dark", label: t("themeDark") },
              { value: "light", label: t("themeLight") },
            ]}
          />
        </div>
      </Card>

      <InstallCard />

      <Card>
        <SectionTitle>{t("storage")}</SectionTitle>
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-brand-soft">
            {backend === "supabase" ? <Cloud className="size-5" /> : <HardDrive className="size-5" />}
          </span>
          <p className="text-ink-muted">{backend === "supabase" ? t("storageCloud") : t("storageLocal")}</p>
        </div>
        {backend === "supabase" && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-divider pt-4">
            <span className="t-caption text-ink-muted">
              {t("signedInAs")} <span className="text-ink">{email}</span>
            </span>
            <Button icon={<LogOut className="size-4" />} onClick={signOut}>
              {t("signOut")}
            </Button>
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-divider pt-4">
          <span className="t-caption text-ink-muted">{t("exportBody")}</span>
          <Button icon={<Download className="size-4" />} onClick={exportJson}>
            {t("exportData")}
          </Button>
        </div>
      </Card>

      <Card>
        <SectionTitle>{t("demoData")}</SectionTitle>
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-brand-soft">
            <Database className="size-5" />
          </span>
          <p className="text-ink-muted">{t("demoDataBody")}</p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {demo ? (
            <Button
              variant="danger"
              icon={<Trash2 className="size-4" />}
              onClick={async () => {
                if (await confirm({ title: t("removeDemoQ"), body: t("removeDemoBody"), confirmLabel: t("removeDemo"), danger: true })) {
                  commit(removeDemo);
                  toast(t("demoRemoved"));
                }
              }}
            >
              {t("removeDemo")}
            </Button>
          ) : (
            <Button
              icon={<Sparkles className="size-4" />}
              onClick={() => {
                commit((d) => buildDemo(d, lang));
                toast(t("demoLoaded"));
              }}
            >
              {t("loadDemo")}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
