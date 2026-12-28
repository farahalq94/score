"use client";

import { useState } from "react";
import { saveProfile } from "@/lib/actions";
import { saveMyProfile } from "@/lib/store/account";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import { PhotoPicker } from "./photo-picker";
import { Avatar, Button, Field, Input } from "./ui";

const USERNAME = /^[a-z0-9_]{3,20}$/;

/** Name, username and photo of the signed-in account. Friends see all three. */
export function ProfileForm({ submitLabel, children }: { submitLabel: string; children?: React.ReactNode }) {
  const { db, commit, backend, email, reload, toast } = useStore();
  const { t } = usePrefs();
  const cloud = backend === "supabase";
  const me = db.profiles[0];
  const [name, setName] = useState(me?.name ?? "");
  const [username, setUsername] = useState(me?.username ?? "");
  const [errors, setErrors] = useState<{ name?: string; username?: string }>({});
  const [busy, setBusy] = useState(false);

  const save = async (fields: { name?: string; username?: string; avatar?: string | null }, done: string) => {
    if (!cloud) {
      commit((d) => saveProfile(d, fields));
      return toast(done);
    }
    setBusy(true);
    const result = await saveMyProfile(fields);
    if (result === "ok") {
      await reload().catch(() => {});
      toast(done);
    } else if (result === "taken") setErrors({ username: t("usernameTaken") });
    else toast(t("saveFailed"), "error");
    setBusy(false);
  };

  return (
    <>
      <div className="flex flex-col items-center gap-4 text-center">
        <Avatar player={{ name: name || email || "", nickname: null, avatar: me?.avatar ?? null }} size={112} ring />
        <PhotoPicker
          value={me?.avatar ?? null}
          size={320}
          onChange={(avatar) => void save({ avatar }, t(avatar ? "photoSaved" : "photoRemoved"))}
        />
        {children}
      </div>
      <form
        className="mt-6 flex flex-col gap-4 border-t border-divider pt-6"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const n = name.trim();
          const next = { name: n ? undefined : t("nameRequired"), username: !cloud || USERNAME.test(username) ? undefined : t("usernameRules") };
          setErrors(next);
          if (next.name || next.username) return;
          void save(cloud ? { name: n, username } : { name: n }, t("saved"));
        }}
      >
        <Field label={t("yourName")} error={errors.name}>
          {(id) => <Input id={id} value={name} maxLength={60} autoComplete="name" onChange={(e) => setName(e.target.value)} />}
        </Field>
        {cloud && (
          <Field label={t("username")} hint={t("usernameHint")} error={errors.username}>
            {(id) => (
              <Input
                id={id}
                dir="ltr"
                value={username}
                maxLength={20}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[\s@]/g, ""))}
              />
            )}
          </Field>
        )}
        <Button type="submit" variant="primary" size="lg" disabled={busy}>
          {submitLabel}
        </Button>
      </form>
    </>
  );
}
