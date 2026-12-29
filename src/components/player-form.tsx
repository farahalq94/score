"use client";

import { useState } from "react";
import { findDuplicatePlayer, savePlayer } from "@/lib/actions";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { ID, Player } from "@/lib/types";
import { PhotoPicker } from "./photo-picker";
import { Avatar, Button, Chip, Field, Input, Modal } from "./ui";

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

  const linked = Boolean(player?.account_id); // name and photo come from their own profile

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError(t("nameRequired"));
    if (!linked && findDuplicatePlayer(db, name, nickname || null, player?.id)) return setError(t("duplicatePlayer"));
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
          {linked ? <p className="t-caption text-ink-muted">{t("linkedPlayer", { n: player!.name })}</p> : <PhotoPicker value={avatar} onChange={setAvatar} />}
        </div>
        {!linked && (
          <Field label={t("name")} error={error}>
            {(id) => (
              <Input maxLength={80}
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
        )}
        <Field label={`${t("nickname")} (${t("optional")})`}>
          {(id) => <Input maxLength={80} id={id} value={nickname} autoComplete="off" onChange={(e) => setNickname(e.target.value)} />}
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
