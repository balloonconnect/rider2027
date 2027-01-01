import type { Metadata } from "next";
import SellingLink from "@/components/SellingLink";
export const metadata: Metadata = { title: "RideSafe: one scan calls your family", robots: { index: false, follow: false } };
export default async function Page({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ c?: string }> }) { const { code } = await params; const { c } = await searchParams; return <SellingLink code={code} token={typeof c === "string" ? c : ""} />; }
