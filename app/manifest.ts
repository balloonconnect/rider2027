import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "RideSafe", short_name: "RideSafe", description: "One scan calls your family.", start_url: "/owner", display: "standalone", background_color: "#F2F4FA", theme_color: "#12183A", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] };
}
