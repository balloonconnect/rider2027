import type { Metadata } from "next";
import Emergency from "@/components/Emergency";
export const metadata: Metadata = { title: "RideSafe emergency page", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ code: string }> }) { const { code } = await params; return <Emergency code={code.toUpperCase()} />; }
