"use client";

import { useState } from "react";
import { usePrefs } from "@/lib/store/prefs";
import type { Mode, RoundsSettings } from "@/lib/types";
import { Chip, Field, Input, Segmented, Switch, Textarea } from "./ui";

export function RulesEditor({
  value,
  onChange,
  showModes = true,
  compact,
}: {
  value: RoundsSettings;
  onChange: (v: RoundsSettings) => void;
  showModes?: boolean;
  compact?: boolean;
}) {
  const { t } = usePrefs();
  const set = <K extends keyof RoundsSettings>(k: K, v: RoundsSettings[K]) => onChange({ ...value, [k]: v });
  const [quick, setQuick] = useState(value.quickScores.join(", "));
  const num = (s: string, min = 0) => {
    const n = parseInt(s, 10);
    return Number.isFinite(n) ? Math.max(min, n) : null;
  };

  return (
    <div className="flex flex-col gap-5">
      {showModes && (
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <div className="t-label mb-2">{t("allowedModes")}</div>
            <div className="flex gap-2">
              {(["individual", "teams"] as Mode[]).map((m) => (
                <Chip
                  key={m}
                  active={value.modes.includes(m)}
                  onClick={() => {
                    const modes = value.modes.includes(m) ? value.modes.filter((x) => x !== m) : [...value.modes, m];
                    if (!modes.length) return;
                    onChange({ ...value, modes, defaultMode: modes.includes(value.defaultMode) ? value.defaultMode : modes[0] });
                  }}
                >
                  {m === "teams" ? t("teamsMode") : t("individual")}
                </Chip>
              ))}
            </div>
          </div>
          {value.modes.length > 1 && (
            <div>
              <div className="t-label mb-2">{t("defaultMode")}</div>
              <Segmented
                value={value.defaultMode}
                onChange={(v) => set("defaultMode", v)}
                options={value.modes.map((m) => ({ value: m, label: m === "teams" ? t("teamsMode") : t("individual") }))}
              />
            </div>
          )}
          <Field label={t("minPlayers")}>
            {(id) => (
              <Input id={id} type="number" inputMode="numeric" min={1} value={value.minPlayers} onChange={(e) => set("minPlayers", num(e.target.value, 1) ?? 1)} />
            )}
          </Field>
          <Field label={t("maxPlayers")}>
            {(id) => (
              <Input id={id} type="number" inputMode="numeric" min={2} value={value.maxPlayers} onChange={(e) => set("maxPlayers", num(e.target.value, 2) ?? 2)} />
            )}
          </Field>
          {value.modes.includes("teams") && (
            <Field label={t("teamCount")}>
              {(id) => (
                <Input id={id} type="number" inputMode="numeric" min={2} max={8} value={value.teamCount} onChange={(e) => set("teamCount", Math.min(8, num(e.target.value, 2) ?? 2))} />
              )}
            </Field>
          )}
        </div>
      )}

      <div>
        <div className="t-label mb-2">{t("direction")}</div>
        <Segmented
          value={value.direction}
          onChange={(v) => set("direction", v)}
          options={[
            { value: "high", label: `▲ ${t("dirHigh")}` },
            { value: "low", label: `▼ ${t("dirLow")}` },
          ]}
        />
      </div>

      <div>
        <div className="t-label mb-2">{t("endCondition")}</div>
        <Segmented
          value={value.end}
          onChange={(v) =>
            onChange({
              ...value,
              end: v,
              target: v === "target" ? (value.target ?? 100) : value.target,
              rounds: v === "rounds" ? (value.rounds ?? 5) : value.rounds,
            })
          }
          options={[
            { value: "target", label: t("endTarget") },
            { value: "rounds", label: t("endRounds") },
            { value: "manual", label: t("endManual") },
          ]}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        {value.end === "target" && (
          <Field label={t("target")}>
            {(id) => (
              <Input
                id={id}
                type="number"
                inputMode="numeric"
                min={1}
                className="num text-lg"
                value={value.target ?? ""}
                onChange={(e) => set("target", num(e.target.value, 1))}
              />
            )}
          </Field>
        )}
        {value.end === "rounds" && (
          <Field label={t("roundsLimit")}>
            {(id) => (
              <Input
                id={id}
                type="number"
                inputMode="numeric"
                min={1}
                className="num text-lg"
                value={value.rounds ?? ""}
                onChange={(e) => set("rounds", num(e.target.value, 1))}
              />
            )}
          </Field>
        )}
        <Field label={t("quickScores")} hint={t("quickScoresHelp")}>
          {(id) => (
            <Input
              id={id}
              value={quick}
              inputMode="numeric"
              onChange={(e) => {
                setQuick(e.target.value);
                set(
                  "quickScores",
                  e.target.value
                    .split(/[,،\s]+/)
                    .map((x) => parseInt(x, 10))
                    .filter((n) => Number.isFinite(n))
                    .slice(0, 8),
                );
              }}
            />
          )}
        </Field>
      </div>

      <div className="rounded-md bg-surface-300/50 px-3">
        <Switch checked={value.allowNegative} onChange={(v) => set("allowNegative", v)} label={t("allowNegative")} />
      </div>

      {!compact && (
        <Field label={t("houseRules")}>
          {(id) => <Textarea id={id} rows={3} value={value.rulesNote} onChange={(e) => set("rulesNote", e.target.value)} />}
        </Field>
      )}
    </div>
  );
}
