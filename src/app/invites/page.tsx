"use client";

import { CalendarDays, Copy, MapPin, Pencil, Plus, Share2, Trash2 } from "lucide-react";
import { useState } from "react";
import { Qr } from "@/components/friends";
import { EVENT_TIME, Replies } from "@/components/invites";
import { Button, Card, EmptyState, Field, IconButton, Input, Modal, PageHeader, SectionTitle, Textarea, useConfirm } from "@/components/ui";
import { deleteEvent, removeReply, saveEvent } from "@/lib/actions";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";
import type { GameEvent } from "@/lib/types";

export default function InvitesPage() {
  const { db, backend } = useStore();
  const { t } = usePrefs();
  const [form, setForm] = useState<GameEvent | "new" | null>(null);
  const [sharing, setSharing] = useState<string | null>(null);
  const [cutoff] = useState(() => new Date(Date.now() - 12 * 3_600_000).toISOString());
  if (backend !== "supabase") return <EmptyState title={t("navInvites")} body={t("invitesNeedAccount")} />;

  const at = (e: GameEvent) => Date.parse(e.starts_at);
  const next = db.events.filter((e) => at(e) >= Date.parse(cutoff)).sort((a, b) => at(a) - at(b));
  const past = db.events.filter((e) => at(e) < Date.parse(cutoff)).sort((a, b) => at(b) - at(a));
  const shared = db.events.find((e) => e.id === sharing);
  const create = (
    <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setForm("new")}>
      {t("newInvite")}
    </Button>
  );
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title={t("navInvites")} sub={t("invitesSub")} actions={db.events.length ? create : undefined} />
      {!db.events.length && <EmptyState title={t("noInvites")} body={t("noInvitesBody")} action={create} />}
      {next.map((e) => (
        <EventCard key={e.id} event={e} onEdit={() => setForm(e)} onShare={() => setSharing(e.id)} />
      ))}
      {past.length > 0 && (
        <section className="flex flex-col gap-4">
          <SectionTitle>{t("pastInvites")}</SectionTitle>
          {past.map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </section>
      )}
      {form && (
        <EventForm
          event={form === "new" ? null : form}
          onClose={() => setForm(null)}
          onSaved={(id) => {
            setForm(null);
            if (form === "new") setSharing(id);
          }}
        />
      )}
      {shared && <ShareInvite event={shared} onClose={() => setSharing(null)} />}
    </div>
  );
}

function EventCard({ event, onEdit, onShare }: { event: GameEvent; onEdit?: () => void; onShare?: () => void }) {
  const { db, commit } = useStore();
  const { t, fmtDate } = usePrefs();
  const confirm = useConfirm();
  const replies = db.event_replies.filter((r) => r.event_id === event.id).sort((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <Card as="article" className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 t-h2 [overflow-wrap:anywhere]">{event.title}</h2>
        <div className="-me-2 -mt-2 flex shrink-0">
          {onEdit && (
            <IconButton label={t("edit")} onClick={onEdit}>
              <Pencil className="size-4" />
            </IconButton>
          )}
          <IconButton
            label={t("delete")}
            tone="danger"
            onClick={async () => {
              if (await confirm({ title: t("deleteInviteQ"), body: t("deleteInviteBody"), confirmLabel: t("delete"), danger: true })) commit((d) => deleteEvent(d, event.id));
            }}
          >
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      </div>
      <p className="flex items-start gap-3">
        <CalendarDays className="mt-0.5 size-5 shrink-0 text-brand" /> {fmtDate(event.starts_at, EVENT_TIME)}
      </p>
      {event.place && (
        <p className="flex items-start gap-3 [overflow-wrap:anywhere]">
          <MapPin className="mt-0.5 size-5 shrink-0 text-brand" /> {event.place}
        </p>
      )}
      {event.note && <p className="whitespace-pre-line text-ink-muted [overflow-wrap:anywhere]">{event.note}</p>}
      <div className="border-t border-divider pt-4">
        {replies.length ? (
          <Replies
            list={replies}
            onRemove={async (r) => {
              if (await confirm({ title: t("removeReplyQ", { n: r.name }), body: t("removeReplyBody"), confirmLabel: t("delete"), danger: true })) commit((d) => removeReply(d, r.id));
            }}
          />
        ) : (
          <p className="text-ink-muted">{t("noReplies")}</p>
        )}
      </div>
      {onShare && (
        <Button variant="primary" icon={<Share2 className="size-4" />} onClick={onShare}>
          {t("shareInvite")}
        </Button>
      )}
    </Card>
  );
}

/** Local date and time as the form fields want them. */
const two = (n: number) => String(n).padStart(2, "0");
const dayOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const timeOf = (d: Date) => `${two(d.getHours())}:${two(d.getMinutes())}`;

function EventForm({ event, onClose, onSaved }: { event: GameEvent | null; onClose: () => void; onSaved: (id: string) => void }) {
  const { commit } = useStore();
  const { t } = usePrefs();
  const [start] = useState(() => {
    if (event) return new Date(event.starts_at);
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(20, 0, 0, 0);
    return d;
  });
  const [title, setTitle] = useState(event?.title ?? t("inviteDefaultTitle"));
  const [day, setDay] = useState(dayOf(start));
  const [time, setTime] = useState(timeOf(start));
  const [place, setPlace] = useState(event?.place ?? "");
  const [note, setNote] = useState(event?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const at = new Date(`${day}T${time}`);
    if (!title.trim() || Number.isNaN(at.getTime())) return setError(t("inviteMissing"));
    if (at.getTime() < Date.now()) return setError(t("invitePast"));
    const id = event?.id ?? crypto.randomUUID();
    commit((d) => saveEvent(d, id, { title: title.trim(), starts_at: at.toISOString(), place: place.trim() || null, note: note.trim() || null }));
    onSaved(id);
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={t(event ? "editInvite" : "newInvite")}
      footer={
        <>
          <Button onClick={onClose}>{t("cancel")}</Button>
          <Button variant="primary" onClick={save}>
            {t("save")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label={t("name")}>{(id) => <Input id={id} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("inviteDate")}>{(id) => <Input id={id} type="date" value={day} onChange={(e) => setDay(e.target.value)} />}</Field>
          <Field label={t("inviteTime")}>{(id) => <Input id={id} type="time" value={time} onChange={(e) => setTime(e.target.value)} />}</Field>
        </div>
        <Field label={t("invitePlace")} hint={t("invitePlaceHint")}>
          {(id) => <Input id={id} value={place} maxLength={200} onChange={(e) => setPlace(e.target.value)} />}
        </Field>
        <Field label={t("inviteNote")}>{(id) => <Textarea id={id} value={note} maxLength={300} rows={3} placeholder={t("inviteNoteHint")} onChange={(e) => setNote(e.target.value)} />}</Field>
        {error && (
          <p role="alert" className="t-label text-negative">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

function ShareInvite({ event, onClose }: { event: GameEvent; onClose: () => void }) {
  const { saving, toast } = useStore();
  const { t, fmtDate } = usePrefs();
  const link = `${window.location.origin}/rsvp?code=${event.code}`;
  const text = t("inviteMessage", { n: event.title, d: fmtDate(event.starts_at, EVENT_TIME) });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${text}\n${link}`);
      toast(t("inviteCopied"));
    } catch {
      toast(t("saveFailed"), "error");
    }
  };
  const share = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: event.title, text, url: link });
    } catch {} // closed without sharing
  };
  return (
    <Modal open onClose={onClose} title={t("shareInvite")}>
      <div className="flex flex-col items-center gap-5 text-center">
        <p className="text-ink-muted">{t("shareInviteSub")}</p>
        <Qr text={link} label={t("shareInvite")} />
        <div className="flex w-full gap-2">
          <Button variant="primary" className="flex-1" disabled={saving} icon={<Share2 className="size-4" />} onClick={share}>
            {t("shareLink")}
          </Button>
          <Button disabled={saving} icon={<Copy className="size-4" />} onClick={copy}>
            {t("copyLink")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
