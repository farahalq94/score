"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { Avatar, Button, Card, Field, Input, PageHeader } from "@/components/ui";
import { saveProfile } from "@/lib/actions";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";

export default function ProfilePage() {
  const { db, commit, backend, email, signOut, toast } = useStore();
  const { t } = usePrefs();
  const profile = db.profiles[0];
  const saved = profile?.name ?? "";
  const [draft, setDraft] = useState<string | null>(null); // null = not being edited
  const name = draft ?? saved;
  const changed = name.trim() !== saved;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader title={t("profileTitle")} sub={t(backend === "supabase" ? "profileSub" : "profileSubLocal")} />
      <Card>
        <div className="flex flex-col items-center gap-4 text-center">
          <Avatar player={{ name: name || email || "", nickname: null, avatar: profile?.avatar ?? null }} size={128} ring />
          <div className="min-w-0 max-w-full">
            {saved && <div className="truncate t-h2">{saved}</div>}
            {email && (
              <div className="truncate t-caption text-ink-muted">
                <bdi dir="ltr">{email}</bdi>
              </div>
            )}
          </div>
          <PhotoPicker
            value={profile?.avatar ?? null}
            size={320}
            onChange={(avatar) => {
              commit((d) => saveProfile(d, { avatar }));
              toast(t(avatar ? "photoSaved" : "photoRemoved"));
            }}
          />
        </div>
        <form
          className="mt-6 flex flex-col gap-4 border-t border-divider pt-6"
          onSubmit={(e) => {
            e.preventDefault();
            commit((d) => saveProfile(d, { name: name.trim() }));
            setDraft(null);
            toast(t("saved"));
          }}
        >
          <Field label={t("yourName")}>
            {(id) => <Input id={id} value={name} maxLength={60} autoComplete="name" onChange={(e) => setDraft(e.target.value)} />}
          </Field>
          <Button type="submit" variant="primary" className="self-start" disabled={!changed}>
            {t("save")}
          </Button>
        </form>
      </Card>
      {backend === "supabase" && (
        <Button className="self-start" icon={<LogOut className="size-4" />} onClick={signOut}>
          {t("signOut")}
        </Button>
      )}
    </div>
  );
}
