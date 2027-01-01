import type { Metadata } from "next";
import Scan from "@/components/Scan";
export const metadata: Metadata = { title: "RideSafe: scan", robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ help?: string }> }) { return <Scan help={"help" in await searchParams} />; }
