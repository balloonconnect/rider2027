import Link from "next/link";
import { Phone, Top } from "@/components/ui";
export default function NotFound() { return <Phone><Top title="RideSafe" back="/" /><main className="body"><div className="stack tight"><h1>Page not found</h1><p className="muted">If you scanned a sticker, type its code.</p></div><div className="stack"><a className="btn sos" href="tel:112">Someone hurt? Call 112</a><Link className="btn quiet" href="/scan?help=1">Type the sticker code</Link></div></main></Phone>; }
