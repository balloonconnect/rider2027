"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { keepRef, sales } from "@/lib/sales";
import { Phone, Top } from "./ui";
/** A sales manager's link. It remembers who sold it, fills in the name and number if they typed them, then opens the shop. */
export default function SellingLink({ code, token }: { code: string; token: string }) {
  const go = useRouter();
  useEffect(() => { sales.link(code, token).then((x) => { if (!x) return go.replace("/"); keepRef(x.code, x.seller); if (x.mobile) { try { sessionStorage.setItem("rs-fill", JSON.stringify({ name: x.name, mobile: x.mobile })); } catch { /* they can type it */ } } go.replace(x.mobile ? "/buy" : "/"); }).catch(() => go.replace("/")); }, [code, token, go]);
  return <Phone night><Top title="RideSafe" /><main className="body"><p className="muted" role="status">Opening...</p></main></Phone>;
}
