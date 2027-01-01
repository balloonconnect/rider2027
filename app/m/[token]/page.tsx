import type { Metadata } from "next";
import Note from "@/components/Note";
export const metadata: Metadata = { title: "RideSafe message", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { const { token } = await params; return <Note token={token} />; }
