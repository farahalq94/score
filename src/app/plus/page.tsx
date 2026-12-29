"use client";

import { Check, Crown } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Button, Card, EmptyState, Loader } from "@/components/ui";
import { usePlus } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { plusApi, recoverPayments } from "@/lib/store/account";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";

export default function PlusPage() {
  return (
    <Suspense fallback={<Loader />}>
      <PlusView />
    </Suspense>
  );
}

const POINTS: Key[] = ["plusPoint1", "plusPoint2", "plusPoint3", "plusPoint4"];

function PlusView() {
  const { backend, reload } = useStore();
  const { t, lang, fmtDate } = usePrefs();
  const plus = usePlus();
  const router = useRouter();
  const charge = useSearchParams().get("tap_id"); // Tap adds this when it sends people back
  const [result, setResult] = useState<Key | null>(null);
  const [busy, setBusy] = useState(false);
  const checked = useRef<string | null>(null);

  useEffect(() => {
    if (!charge || checked.current === charge) return;
    checked.current = charge;
    (async () => {
      let r = await plusApi({ action: "confirm", charge });
      // the bank can take a few seconds to report back
      for (let i = 0; i < 4 && (r.error === "failed" || r.status === "INITIATED" || r.status === "IN_PROGRESS"); i++) {
        await new Promise((ok) => setTimeout(ok, 2500));
        r = await plusApi({ action: "confirm", charge });
      }
      if (r.status === "CAPTURED") await reload().catch(() => {});
      const waiting = r.error === "failed" || r.error === "too_many" || r.status === "INITIATED" || r.status === "IN_PROGRESS" || r.status === "UNKNOWN";
      setResult(r.status === "CAPTURED" ? "payOk" : waiting ? "payPending" : "payFailed");
      router.replace("/plus");
    })();
  }, [charge, reload, router]);

  if (backend !== "supabase") return <EmptyState title={t("plusName")} body={t("plusFreeNow")} />;

  const buy = async () => {
    setBusy(true);
    setResult(null);
    // never ask someone to pay twice for a payment that already went through
    if (await recoverPayments().catch(() => false)) {
      await reload().catch(() => {});
      setResult("payOk");
      setBusy(false);
      return;
    }
    const r = await plusApi({ action: "checkout" });
    if (r.url?.startsWith("https://")) {
      window.location.assign(r.url);
      return;
    }
    setResult(r.error === "not_ready" ? "payNotReady" : r.error === "too_many" ? "errTooMany" : "payStartFailed");
    setBusy(false);
  };
  const price = new Intl.NumberFormat(lang === "ar" ? "ar-KW-u-nu-latn" : "en", {
    style: "currency",
    currency: plus.currency,
    minimumFractionDigits: 0,
  }).format(plus.price);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-5">
      {charge && !result && (
        <Card role="status" className="t-label">
          {t("payChecking")}
        </Card>
      )}
      {result && (
        <Card role="status" className={result === "payOk" ? "bg-positive/15 t-label" : "t-label"}>
          {t(result)}
        </Card>
      )}
      <Card className="relative overflow-hidden">
        <div className="hero-glow" />
        <div className="relative flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-md bg-accent text-accent-ink">
              <Crown className="size-7" />
            </span>
            <div>
              <h1 className="t-h1">{t("plusName")}</h1>
              <p className="text-ink-muted">{t("plusSub")}</p>
            </div>
          </div>
          <div>
            <span className="t-display num">{price}</span> <span className="text-ink-muted">/ {t("year")}</span>
          </div>
          <ul className="flex flex-col gap-3">
            {POINTS.map((k) => (
              <li key={k} className="flex items-start gap-3">
                <Check className="mt-0.5 size-5 shrink-0 text-accent" />
                {t(k)}
              </li>
            ))}
          </ul>
          {plus.active && (
            <p className="rounded-md bg-brand-soft px-4 py-3 t-label">
              {t("plusUntil", { d: fmtDate(plus.expiresAt!, { day: "numeric", month: "long", year: "numeric" }) })}
            </p>
          )}
          {plus.required ? (
            <>
              <Button variant="accent" size="lg" disabled={busy || (Boolean(charge) && !result)} icon={<Crown className="size-5" />} onClick={buy}>
                {t(busy ? "payOpening" : plus.active ? "plusRenew" : "plusBuy")}
              </Button>
              <p className="t-caption text-ink-muted">{t("plusTerms")}</p>
            </>
          ) : (
            !plus.active && <p className="rounded-md bg-brand-soft px-4 py-3 t-label">{t("plusFreeNow")}</p>
          )}
        </div>
      </Card>
    </div>
  );
}
