import type { Metadata } from "next";
import Family from "@/components/Family";
export const metadata: Metadata = { title: "RideSafe family alerts", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { const { token } = await params; return <Family token={token} />; }
