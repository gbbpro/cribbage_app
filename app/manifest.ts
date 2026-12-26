import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cribbage",
    short_name: "Cribbage",
    start_url: "/",
    display: "standalone",
    background_color: "#263a56",
    theme_color: "#263a56",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
