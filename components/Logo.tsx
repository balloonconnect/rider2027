/* eslint-disable @next/next/no-img-element */
/** The RideSafe mark: bike handlebars that become a shield, with the rising squares of the AI Pattarai family. */
export function Mark({ size = 24, colour = "var(--logo)", squares = "#FFB51F" }: { size?: number; colour?: string; squares?: string }) {
  return <svg className="mark" width={size} height={size} viewBox="0 3 100 100" aria-hidden><path d="M4 24L31 32V62L50 76L69 62V32L96 24V38L86 44V70L50 97L14 70V44L4 38Z" fill={colour} /><path d="M39.500 38.500h21v21h-21zM53 21.500h11v11h-11zM43 9h8v8h-8z" fill={squares} /></svg>;
}
/** Wide logo with the Tamil name and "by AI Pattarai". On the amber header phones get the one without the small lines. */
export const Logo = ({ on, width }: { on: "dark" | "light" | "amber"; width?: number }) => on === "amber"
  ? <picture><source media="(max-width:699px)" srcSet="/logo-amber-small.svg" /><img className="logo" src="/logo-amber.svg" alt="RideSafe by AI Pattarai" /></picture>
  : <img className="logo" src={on === "dark" ? "/logo-white.svg" : "/logo-green.svg"} alt="RideSafe by AI Pattarai" style={{ width }} />;
