import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Admin from "@/components/Admin";
import { SECTIONS } from "@/lib/sections";
export const metadata: Metadata = { title: "RideSafe admin", robots: { index: false, follow: false } };
export const dynamicParams = false;
export const generateStaticParams = () => [{ section: [] }, ...SECTIONS.filter((s) => s !== "overview").map((s) => ({ section: [s] }))];
export default async function Page({ params }: { params: Promise<{ section?: string[] }> }) {
  const { section = [] } = await params; const s = section[0] || "overview"; if (section.length > 1 || !(SECTIONS as readonly string[]).includes(s)) notFound(); return <Admin section={s} />;
}
