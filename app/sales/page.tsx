import type { Metadata } from "next";
import Sales from "@/components/Sales";
export const metadata: Metadata = { title: "RideSafe sales", robots: { index: false, follow: false } };
export default function Page() { return <Sales />; }
