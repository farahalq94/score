"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { dicts, format, locale, type Key, type Lang } from "../i18n";

type Theme = "dark" | "light";

interface Prefs {
  lang: Lang;
  theme: Theme;
  setLang: (l: Lang) => void;
  setTheme: (t: Theme) => void;
  t: (k: Key, vars?: Record<string, string | number>) => string;
  fmtDate: (iso: string, opts?: Intl.DateTimeFormatOptions) => string;
  fmtNum: (n: number) => string;
  rtl: boolean;
}

const Ctx = createContext<Prefs | null>(null);
export const PREF_LANG = "diwaniya-scores:lang";
export const PREF_THEME = "diwaniya-scores:theme";

function read<T extends string>(key: string, allowed: T[], fallback: T): T {
  if (typeof window === "undefined") return fallback;
  const v = localStorage.getItem(key) as T | null;
  return v && allowed.includes(v) ? v : fallback;
}

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  // The <head> script already set <html lang/dir/data-theme>; read them back.
  const [lang, setLangState] = useState<Lang>("en");
  const [theme, setThemeState] = useState<Theme>("dark");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync with values stored before hydration
    setLangState(read<Lang>(PREF_LANG, ["en", "ar"], "en"));
    setThemeState(read<Theme>(PREF_THEME, ["dark", "light"], "dark"));
  }, []);

  useEffect(() => {
    const el = document.documentElement;
    el.lang = lang;
    el.dir = lang === "ar" ? "rtl" : "ltr";
    el.dataset.theme = theme;
  }, [lang, theme]);

  const setLang = useCallback((l: Lang) => {
    localStorage.setItem(PREF_LANG, l);
    setLangState(l);
  }, []);
  const setTheme = useCallback((t: Theme) => {
    localStorage.setItem(PREF_THEME, t);
    setThemeState(t);
  }, []);

  const value = useMemo<Prefs>(() => {
    const d = dicts[lang];
    const loc = locale(lang);
    const nf = new Intl.NumberFormat(loc, { maximumFractionDigits: 1 });
    return {
      lang,
      theme,
      setLang,
      setTheme,
      rtl: lang === "ar",
      t: (k, vars) => format(d[k] ?? dicts.en[k] ?? k, vars),
      fmtDate: (iso, opts = { day: "numeric", month: "short", year: "numeric" }) =>
        new Intl.DateTimeFormat(loc, opts).format(new Date(iso)),
      fmtNum: (n) => nf.format(n),
    };
  }, [lang, theme, setLang, setTheme]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePrefs outside PrefsProvider");
  return v;
}

/** Runs in <head> before paint so the theme and direction never flash. */
export const prefsBootScript = `(function(){try{var l=localStorage.getItem("${PREF_LANG}")||"en";var t=localStorage.getItem("${PREF_THEME}")||"dark";var e=document.documentElement;e.lang=l;e.dir=l==="ar"?"rtl":"ltr";e.dataset.theme=t;}catch(_){}})();`;
