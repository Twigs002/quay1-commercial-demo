import type { MetadataRoute } from "next";

// PWA manifest so brokers can install the app to the home screen (item 22).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Quay 1 Commercial",
    short_name: "Q1 Commercial",
    description: "Commercial map and stock platform for Quay 1 International Realty.",
    start_url: "/today",
    display: "standalone",
    background_color: "#3D5BA6",
    theme_color: "#3D5BA6",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
