"use client";

import { useSyncExternalStore } from "react";

/** Chrome/Edge/Android hand us their install dialog through this event. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallState = "installed" | "prompt" | "ios" | "manual";

let promptEvent: InstallPromptEvent | null = null;
let installed = false;
let started = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Runs once from the root layout: listens for the install event and registers offline support. */
export function startPwa() {
  if (started) return;
  started = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we show our own button in Settings
    promptEvent = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    promptEvent = null;
    notify();
  });

  // Saved files would hide code changes during development.
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`, { scope: "/", updateViaCache: "none" })
    .then(() => navigator.serviceWorker.ready)
    // Share PDF loads its code on demand; fetch it now so it also works offline.
    .then(() => Promise.all([import("html-to-image"), import("jspdf")]))
    .catch((e) => console.warn("Offline support is unavailable", e));
}

export async function promptInstall() {
  const e = promptEvent;
  if (!e) return;
  promptEvent = null; // each event can be used only once
  await e.prompt();
  await e.userChoice;
  notify();
}

function snapshot(): InstallState {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (installed || nav.standalone || window.matchMedia("(display-mode: standalone)").matches) return "installed";
  if (promptEvent) return "prompt";
  // iPadOS reports itself as a Mac, but Macs have no touch screen
  const ios = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
  return ios ? "ios" : "manual";
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    snapshot,
    () => "manual",
  );
}
