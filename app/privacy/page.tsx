import type { Metadata } from "next";
import Legal from "@/components/Legal";
export const metadata: Metadata = { title: "Privacy policy, RideSafe" };
export default function Page() {
  return <Legal title="Privacy policy" parts={[
    ["What we keep", ["The details you type: your name, photo, mobile number, email, social links, vehicle, family contacts, medical details, insurance details, service dates and delivery address.", "Your orders and the UPI reference you give us. We never see your UPI PIN or bank details."]],
    ["Who can see it", ["Anyone who scans your sticker or types its code sees only what is turned on under Privacy in your account. You can change this at any time.", "Our team can see your name, mobile number, vehicle, area, plan and orders, so we can post your stickers and help you. Our admin screens do not show medical details or family contacts.", "We do not sell your details or use them for advertising."]],
    ["Family contacts", ["Please ask people before you add them. Their number is used only for the call button and for messages a helper chooses to send."]],
    ["When your sticker is scanned", ["We record the time of the scan, and nothing about who scanned it. If a helper shares their location, it goes from their phone straight to your family on WhatsApp. We do not keep it."]],
    ["Where it is stored", ["Your details are stored in a database run by Supabase, in Ireland. The website runs on Vercel. A copy also stays in the browser on your phone."]],
    ["Your choices", ["You can see, correct and hide your details in your account. Account, then Delete my details, removes your profile, contacts and orders from our database straight away. Backups kept by our database provider may hold a copy for a short time.", "You can contact us with any question or complaint about your details."]],
    ["Children", ["RideSafe is for people aged 18 and over."]],
  ]} />;
}
