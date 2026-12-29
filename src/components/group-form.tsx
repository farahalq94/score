"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { saveGroup } from "@/lib/actions";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { Group, ID } from "@/lib/types";
import { GROUP_COLORS, GROUP_ICONS, GroupBadge } from "./bits";
import { Avatar, Button, Field, Input, Modal, Textarea, cx } from "./ui";

export function GroupForm({
  open,
  onClose,
  group,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  group?: Group | null;
  onSaved?: (id: ID) => void;
}) {
  const { t } = usePrefs();
  const { db, commit, toast } = useStore();
  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [color, setColor] = useState(group?.color ?? "brand");
  const [icon, setIcon] = useState(group?.icon ?? "users");
  const [members, setMembers] = useState<ID[]>(
    group ? db.group_members.filter((m) => m.group_id === group.id).map((m) => m.player_id) : [],
  );
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError(t("nameRequired"));
    let id = group?.id ?? "";
    commit((d) => {
      const r = saveGroup(d, { id: group?.id, name, description, color, icon, memberIds: members });
      id = r.id;
      return r.db;
    });
    toast(t("saved"));
    onSaved?.(id);
    onClose();
  };

  const candidates = db.players
    .filter((p) => !p.archived_at || members.includes(p.id))
    .filter((p) => !q || `${p.name} ${p.nickname ?? ""}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={group ? t("editGroup") : t("addGroup")}
      footer={
        <>
          <Button onClick={onClose}>{t("cancel")}</Button>
          <Button variant="primary" type="submit" form="group-form">
            {t("save")}
          </Button>
        </>
      }
    >
      <form id="group-form" onSubmit={submit} className="flex flex-col gap-5">
        <div className="flex items-start gap-4">
          <GroupBadge color={color} icon={icon} size={56} />
          <div className="flex-1">
            <Field label={t("groupName")} error={error}>
              {(id) => (
                <Input maxLength={80}
                  id={id}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                />
              )}
            </Field>
          </div>
        </div>
        <Field label={`${t("description")} (${t("optional")})`}>
          {(id) => <Textarea id={id} value={description} onChange={(e) => setDescription(e.target.value)} />}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <div className="t-label mb-2">{t("groupColor")}</div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(GROUP_COLORS).map(([k, v]) => (
                <button
                  key={k}
                  type="button"
                  aria-label={k}
                  aria-pressed={color === k}
                  onClick={() => setColor(k)}
                  className={cx("size-11 rounded-full border-2 transition-transform", color === k ? "border-ink scale-105" : "border-transparent")}
                >
                  <span className="block size-full rounded-full border-4 border-surface-200" style={{ background: v }} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="t-label mb-2">{t("groupIcon")}</div>
            <div className="flex flex-wrap gap-2">
              {GROUP_ICONS.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-label={k}
                  aria-pressed={icon === k}
                  onClick={() => setIcon(k)}
                  className={cx("rounded-md border-2 p-0.5", icon === k ? "border-brand" : "border-transparent")}
                >
                  <GroupBadge color={color} icon={k} size={38} />
                </button>
              ))}
            </div>
          </div>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="t-label">
              {t("selectMembers")} <span className="text-ink-muted num">({members.length})</span>
            </span>
          </div>
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPlayers")} className="ps-9" />
          </div>
          <div className="grid max-h-64 grid-cols-1 gap-1 overflow-y-auto rounded-md bg-surface-300/40 p-1 sm:grid-cols-2">
            {candidates.map((p) => {
              const on = members.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setMembers((s) => (on ? s.filter((x) => x !== p.id) : [...s, p.id]))}
                  className={cx(
                    "flex min-h-12 items-center gap-3 rounded-md px-2 text-start transition-colors",
                    on ? "bg-brand-soft" : "hover:bg-surface-300",
                  )}
                >
                  <Avatar player={p} size={32} />
                  <span className="flex-1 truncate t-label">{p.nickname ? `${p.name} · ${p.nickname}` : p.name}</span>
                  <span
                    className={cx(
                      "flex size-5 items-center justify-center rounded-full border text-[11px]",
                      on ? "border-brand bg-brand text-on-brand" : "border-border",
                    )}
                  >
                    {on ? "✓" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </form>
    </Modal>
  );
}
