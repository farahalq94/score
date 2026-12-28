import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Game Night · قيم نايت",
    short_name: "Game Night",
    description: "Scores, winners and history for your gatherings.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#130a0d",
    theme_color: "#6b1228",
    categories: ["games", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "New game · لعبة جديدة", url: "/play/new", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "History · السجل", url: "/history", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
