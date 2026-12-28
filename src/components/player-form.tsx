"use client";

import { Camera, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { findDuplicatePlayer, savePlayer } from "@/lib/actions";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { ID, Player } from "@/lib/types";
import { Avatar, Button, Chip, Field, Input, Modal } from "./ui";

/** Resize an image file to a small square JPEG data URL (keeps the DB light). */
async function toThumb(file: File, size = 160): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const s = Math.min(img.width, img.height);
    c.getContext("2d")!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PlayerForm({
  open,
  onClose,
  player,
  defaultGroups = [],
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  player?: Player | null;
  defaultGroups?: ID[];
  onSaved?: (id: ID) => void;
}) {
  const { t } = usePrefs();
  const { db, commit, toast } = useStore();
  const initialGroups = player ? db.group_members.filter((m) => m.player_id === player.id).map((m) => m.group_id) : defaultGroups;
  const [name, setName] = useState(player?.name ?? "");
  const [nickname, setNickname] = useState(player?.nickname ?? "");
  const [avatar, setAvatar] = useState<string | null>(player?.avatar ?? null);
  const [groups, setGroups] = useState<ID[]>(initialGroups);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError(t("nameRequired"));
    if (findDuplicatePlayer(db, name, nickname || null, player?.id)) return setError(t("duplicatePlayer"));
    let newId = player?.id ?? "";
    commit((d) => {
      const r = savePlayer(d, { id: player?.id, name, nickname, avatar, groupIds: groups });
      newId = r.id;
      return r.db;
    });
    toast(t("saved"));
    onSaved?.(newId);
    onClose();
  };

  const activeGroups = db.groups.filter((g) => !g.archived_at);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={player ? t("editPlayer") : t("addPlayer")}
      footer={
        <>
          <Button onClick={onClose}>{t("cancel")}</Button>
          <Button variant="primary" type="submit" form="player-form">
            {t("save")}
          </Button>
        </>
      }
    >
      <form id="player-form" onSubmit={submit} className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <Avatar player={{ name: name || "?", nickname, avatar }} size={72} />
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setAvatar(await toThumb(f));
                e.target.value = "";
              }}
            />
            <Button size="sm" icon={<Camera className="size-4" />} onClick={() => fileRef.current?.click()}>
              {t("uploadPhoto")}
            </Button>
            {avatar && (
              <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => setAvatar(null)}>
                {t("removePhoto")}
              </Button>
            )}
          </div>
        </div>
        <Field label={t("name")} error={error}>
          {(id) => (
            <Input
              id={id}
              value={name}
              autoComplete="off"
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              required
            />
          )}
        </Field>
        <Field label={`${t("nickname")} (${t("optional")})`}>
          {(id) => <Input id={id} value={nickname} autoComplete="off" onChange={(e) => setNickname(e.target.value)} />}
        </Field>
        {activeGroups.length > 0 && (
          <div>
            <div className="t-label mb-2">{t("groupsLabel")}</div>
            <div className="flex flex-wrap gap-2">
              {activeGroups.map((g) => (
                <Chip
                  key={g.id}
                  active={groups.includes(g.id)}
                  onClick={() => setGroups((s) => (s.includes(g.id) ? s.filter((x) => x !== g.id) : [...s, g.id]))}
                >
                  {g.name}
                </Chip>
              ))}
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
}
