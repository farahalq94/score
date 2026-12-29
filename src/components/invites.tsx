"use client";

import { Check, CircleHelp, X } from "lucide-react";
import type { Key } from "@/lib/i18n";
import { usePrefs } from "@/lib/store/prefs";
import type { EventReply } from "@/lib/types";
import { cx } from "./ui";

export type Answer = EventReply["answer"];
export const ANSWERS: { value: Answer; key: Key; icon: typeof Check; tone: string }[] = [
  { value: "yes", key: "rsvpYes", icon: Check, tone: "bg-positive text-surface-100" },
  { value: "maybe", key: "rsvpMaybe", icon: CircleHelp, tone: "bg-accent text-accent-ink" },
  { value: "no", key: "rsvpNo", icon: X, tone: "bg-surface-300 text-ink" },
];

export const EVENT_TIME: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" };

/** Who's coming, who might, and who isn't. */
export function Replies<R extends { name: string; answer: Answer }>({ list, onRemove }: { list: R[]; onRemove?: (r: R) => void }) {
  const { t, fmtNum } = usePrefs();
  return (
    <div className="flex flex-col gap-3">
      {ANSWERS.map(({ value, key, icon: Icon, tone }) => {
        const names = list.filter((r) => r.answer === value);
        if (!names.length) return null;
        return (
          <div key={value} data-answer={value} className="flex items-start gap-3">
            <span className={cx("inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full px-3 t-label", tone)}>
              <Icon className="size-4" /> {t(key)} <span className="num">{fmtNum(names.length)}</span>
            </span>
            <ul className="flex min-w-0 flex-1 flex-wrap gap-1.5">
              {names.map((r, i) => (
                <li key={i} className="inline-flex min-h-8 max-w-full items-center rounded-full border border-divider px-3 t-label">
                  <bdi className="truncate">{r.name}</bdi>
                  {onRemove && (
                    <button type="button" aria-label={t("removeReply", { n: r.name })} className="-me-2 ms-1 flex size-7 items-center justify-center rounded-full text-ink-muted hover:text-negative" onClick={() => onRemove(r)}>
                      <X className="size-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
