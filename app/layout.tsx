import type { Metadata, Viewport } from "next";
import "@fontsource/anek-latin/400.css"; import "@fontsource/anek-latin/500.css"; import "@fontsource/anek-latin/600.css"; import "@fontsource/anek-latin/700.css"; import "@fontsource/anek-latin/800.css";
import "@fontsource/anek-tamil/400.css"; import "@fontsource/anek-tamil/600.css"; import "@fontsource/anek-tamil/700.css"; import "@fontsource/anek-tamil/800.css";
import "./globals.css";
import Translate from "@/components/Translate";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = { title: "RideSafe: one scan calls your family", description: "A QR sticker for your helmet, bike and car. Anyone can scan it to call 112 and your family. No app needed." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#12183A" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body><StoreProvider>{children}</StoreProvider><Translate /></body></html>);
}
