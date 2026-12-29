"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { usePrefs } from "@/lib/store/prefs";
import type { Outcome, Player } from "@/lib/types";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ------------------------------------------------------------------ Button
type Variant = "primary" | "secondary" | "ghost" | "danger" | "accent";
const variants: Record<Variant, string> = {
  primary: "bg-brand text-on-brand hover:bg-brand-hover shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_8px_24px_-8px_var(--brand)]",
  secondary: "bg-transparent text-ink border border-border hover:bg-surface-300",
  ghost: "bg-transparent text-ink hover:bg-surface-300",
  danger: "bg-transparent text-negative border border-negative/60 hover:bg-negative/10",
  accent: "bg-accent text-accent-ink hover:brightness-105",
};

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  icon?: React.ReactNode;
  href?: string;
};

export function Button({ variant = "secondary", size = "md", icon, href, className, children, ...rest }: BtnProps) {
  const cls = cx(
    "inline-flex items-center justify-center gap-2 rounded-md t-label whitespace-nowrap select-none",
    "transition-[background,transform,filter] duration-150 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none",
    size === "sm" && "min-h-9 px-3",
    size === "md" && "min-h-11 px-4",
    size === "lg" && "min-h-13 px-6 text-[15px]",
    variants[variant],
    className,
  );
  if (href)
    return (
      <Link href={href} className={cls}>
        {icon}
        {children}
      </Link>
    );
  return (
    <button type="button" className={cls} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  className,
  children,
  tone = "ghost",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: "ghost" | "outline" | "danger" }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-md text-ink transition-colors active:scale-95 disabled:opacity-40",
        tone === "ghost" && "hover:bg-surface-300",
        tone === "outline" && "border border-border hover:bg-surface-300",
        tone === "danger" && "text-negative hover:bg-negative/10",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

// -------------------------------------------------------------------- Card
export function Card({
  className,
  children,
  glow,
  as: As = "div",
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { glow?: boolean; as?: "div" | "section" | "article" }) {
  return (
    <As
      className={cx("rounded-lg border border-divider/60 bg-surface-200 shadow-card p-4 sm:p-6", glow && "shadow-glow", className)}
      {...rest}
    >
      {children}
    </As>
  );
}

export function SectionTitle({ children, action, sub }: { children: React.ReactNode; action?: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h2 className="t-h2">{children}</h2>
        {sub && <p className="t-caption text-ink-muted mt-0.5">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <header className="mb-6 sm:mb-10 flex flex-wrap items-end justify-between gap-4 anim-rise">
      <div>
        <h1 className="t-h1">{title}</h1>
        {sub && <p className="text-ink-muted mt-1">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

// ------------------------------------------------------------------ Inputs
const inputCls =
  "w-full min-h-11 rounded-sm bg-surface-300 border border-border/70 px-3 text-ink placeholder:text-ink-muted/80 focus:border-brand outline-none transition-colors";

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="t-label text-ink">
        {label}
      </label>
      {children(id)}
      {hint && !error && <p className="t-caption text-ink-muted">{hint}</p>}
      {error && <p className="t-caption text-negative">{error}</p>}
    </div>
  );
}

export function Input({ className, ...rest }: React.ComponentProps<"input">) {
  return <input className={cx(inputCls, className)} {...rest} />;
}
export function Textarea({ className, maxLength = 2000, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea maxLength={maxLength} className={cx(inputCls, "py-2.5 min-h-20", className)} {...rest} />;
}
export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(inputCls, "pe-8 appearance-none bg-no-repeat", className)} style={{ backgroundImage: "none" }} {...rest}>
      {children}
    </select>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full items-center justify-between gap-3 text-start"
    >
      <span>{label}</span>
      <span className={cx("relative h-7 w-12 rounded-full transition-colors", checked ? "bg-brand" : "bg-surface-300 border border-border")}>
        <span
          className={cx(
            "absolute top-1/2 size-5 -translate-y-1/2 rounded-full transition-all",
            checked ? "bg-on-brand start-6" : "bg-ink-muted start-1",
          )}
        />
      </span>
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  className?: string;
}) {
  return (
    <div role="radiogroup" className={cx("inline-flex rounded-md bg-surface-300 p-1 gap-1 overflow-x-auto scrollbar-none max-w-full", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "min-h-9 shrink-0 rounded-[10px] px-3 t-label transition-colors",
            value === o.value ? "bg-surface-200 text-ink shadow-card" : "text-ink-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
  className,
}: {
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        "inline-flex min-h-9 items-center gap-1.5 rounded-sm px-3 t-label transition-colors border",
        active ? "bg-brand-soft border-brand text-ink" : "bg-transparent border-divider text-ink-muted hover:text-ink hover:border-border",
        className,
      )}
    >
      {active && <Check className="size-3.5 text-brand" strokeWidth={2.5} />}
      {children}
    </button>
  );
}

// ------------------------------------------------------- Avatar & badges
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => [...w][0])
    .join("")
    .toUpperCase();

export function Avatar({
  player,
  size = 40,
  className,
  ring,
}: {
  player?: Pick<Player, "name" | "nickname" | "avatar"> | null;
  size?: number;
  className?: string;
  ring?: boolean;
}) {
  const label = player?.nickname || player?.name || "?";
  return (
    <span
      className={cx(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft text-ink font-medium",
        ring && "ring-2 ring-accent ring-offset-2 ring-offset-surface-200",
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36) }}
      aria-hidden
    >
      {player?.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={player.avatar} alt="" className="size-full object-cover" />
      ) : (
        initials(player?.name || label)
      )}
    </span>
  );
}

export function AvatarStack({ players, size = 28, max = 4 }: { players: (Player | undefined)[]; size?: number; max?: number }) {
  const shown = players.slice(0, max);
  return (
    <span className="inline-flex items-center">
      {shown.map((p, i) => (
        <Avatar key={i} player={p} size={size} className={cx("ring-2 ring-surface-200", i > 0 && "-ms-2")} />
      ))}
      {players.length > max && <span className="ms-1 t-caption text-ink-muted">+{players.length - max}</span>}
    </span>
  );
}

export function RankBadge({ rank, size = 32 }: { rank: number; size?: number }) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full num font-semibold",
        rank === 1 ? "bg-accent text-accent-ink" : rank <= 3 ? "bg-brand-soft text-ink" : "text-ink-muted",
      )}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {rank}
    </span>
  );
}

export function OutcomeBadge({ outcome, short }: { outcome: Outcome | null; short?: boolean }) {
  const { t } = usePrefs();
  if (!outcome) return null;
  const map = {
    win: { cls: "bg-accent text-accent-ink", sym: "▲" },
    loss: { cls: "bg-surface-300 text-ink-muted", sym: "▼" },
    draw: { cls: "bg-brand-soft text-ink", sym: "=" },
  }[outcome];
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-sm px-2 py-0.5 t-caption font-medium", map.cls)}>
      <span aria-hidden>{map.sym}</span>
      {short ? t(outcome)[0] : t(outcome)}
    </span>
  );
}

export function FormDots({ form }: { form: Outcome[] }) {
  const { t } = usePrefs();
  return (
    <span className="inline-flex gap-1" aria-label={form.map((o) => t(o)).join(", ")}>
      {form.map((o, i) => (
        <span
          key={i}
          title={t(o)}
          className={cx(
            "inline-flex size-5 items-center justify-center rounded-full text-[10px] font-semibold num",
            o === "win" && "bg-accent text-accent-ink",
            o === "loss" && "bg-surface-300 text-ink-muted",
            o === "draw" && "bg-brand-soft text-ink",
          )}
        >
          {o === "win" ? "W" : o === "loss" ? "L" : "D"}
        </span>
      ))}
    </span>
  );
}

/** A win–loss(–draw) record, kept left-to-right inside Arabic text. */
export function WL({ w, l, d, className }: { w: number; l: number; d?: number; className?: string }) {
  return (
    <bdi dir="ltr" className={cx("num", className)}>
      {w}–{l}
      {d ? `–${d}` : ""}
    </bdi>
  );
}

export function DemoTag() {
  const { t } = usePrefs();
  return <span className="rounded-sm border border-divider px-1.5 py-px text-[11px] leading-4 text-ink-muted">{t("demo")}</span>;
}

export function Stat({ label, value, sub, accent }: { label: string; value: React.ReactNode; sub?: React.ReactNode; accent?: boolean }) {
  return (
    <div className={cx("rounded-lg p-4", accent ? "bg-brand-deep text-on-brand-deep" : "bg-surface-300/60")}>
      <div className={cx("t-caption", accent ? "text-on-brand-deep/80" : "text-ink-muted")}>{label}</div>
      <div className="t-score mt-1">{value}</div>
      {sub && <div className={cx("t-caption mt-0.5", accent ? "text-on-brand-deep/80" : "text-ink-muted")}>{sub}</div>}
    </div>
  );
}

// ------------------------------------------------------- Pips (signature)
const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};
export function Pips({ n = 5, size = 36, className, pulse }: { n?: number; size?: number; className?: string; pulse?: boolean }) {
  const on = new Set(PIP_LAYOUTS[n] ?? PIP_LAYOUTS[5]);
  return (
    <span className={cx("grid grid-cols-3 gap-[18%] p-[14%]", className)} style={{ width: size, height: size }} aria-hidden>
      {Array.from({ length: 9 }).map((_, i) => (
        <span
          key={i}
          className={cx("rounded-full", on.has(i) ? "bg-current" : "bg-transparent", pulse && on.has(i) && "pip-pulse")}
          style={pulse ? { animationDelay: `${i * 90}ms` } : undefined}
        />
      ))}
    </span>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-divider/60 bg-surface-200 px-6 py-12 text-center shadow-card">
      <span className="mb-1 flex size-20 items-center justify-center rounded-full bg-brand-soft text-brand">
        <Pips n={5} size={40} />
      </span>
      <h3 className="t-h2">{title}</h3>
      {body && <p className="max-w-sm text-ink-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Loader() {
  const { t } = usePrefs();
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-brand" role="status">
      <Pips n={6} size={48} pulse />
      <span className="t-caption text-ink-muted">{t("loading")}</span>
    </div>
  );
}

// ------------------------------------------------------------------ Modal
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const { t } = usePrefs();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = ref.current?.querySelector<HTMLElement>("[data-autofocus],input:not([type=radio]),select,textarea");
    (first ?? ref.current)?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  // in <body>, so animated or sticky parts of a page can never cover it
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm anim-pop" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        className={cx(
          "relative flex max-h-[92dvh] outline-none w-full flex-col rounded-t-lg sm:rounded-lg bg-surface-200 shadow-raised anim-rise",
          wide ? "sm:max-w-2xl" : "sm:max-w-lg",
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-divider px-5 py-3">
          <h2 className="t-h2">{title}</h2>
          <IconButton label={t("close")} onClick={onClose} data-close>
            <X className="size-5" />
          </IconButton>
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-divider px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ----------------------------------------------------- Confirm (promise)
interface ConfirmOpts {
  title: string;
  body?: string;
  confirmLabel?: string;
  danger?: boolean;
}
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(async () => false);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { t } = usePrefs();
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const ask = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setState({ ...o, resolve })), []);
  const close = (v: boolean) => {
    state?.resolve(v);
    setState(null);
  };
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      <Modal
        open={!!state}
        onClose={() => close(false)}
        title={state?.title}
        footer={
          <>
            <Button onClick={() => close(false)}>{t("cancel")}</Button>
            <Button variant={state?.danger ? "danger" : "primary"} onClick={() => close(true)}>
              {state?.confirmLabel ?? t("confirm")}
            </Button>
          </>
        }
      >
        <p className="text-ink-muted">{state?.body}</p>
      </Modal>
    </ConfirmCtx.Provider>
  );
}
export const useConfirm = () => useContext(ConfirmCtx);
