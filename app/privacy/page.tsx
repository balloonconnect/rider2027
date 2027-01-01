import type { Metadata } from "next";
import Legal from "@/components/Legal";
export const metadata: Metadata = { title: "Privacy policy, RideSafe" };
export default function Page() {
  return <Legal title="Privacy policy" parts={[
    ["What we keep", ["The details you type: your name, photo, date of birth, mobile number, email, social links, vehicle and the date you bought it, family contacts, medical details, insurance details, document links, service dates and delivery address.", "Your orders and the UPI reference you give us. We never see your UPI PIN or bank details."]],
    ["Who can see it", ["All stickers have the same QR. Anyone who scans one and types your number plate, or has your private link, sees only what is turned on under Privacy in your account. You can turn off opening with the number plate. Your date of birth and the date you bought the vehicle never show on your QR page. Your age shows only if you turn it on. You can change this at any time.", "Our admin can see and correct everything in your account, including medical details, family contacts and document links, so we can help you. Each time they open or change an account, it is recorded.", "We do not sell your details or use them for advertising."]],
    ["If you start but do not finish", ["When you press Continue on the buy page, we save your name, mobile number, number plate and vehicle, so our team can call or message you to help. We delete this when you sign up, or after 90 days."]],
    ["Documents", ["We keep only the Google Drive links you paste, not the files. For each one you choose whether anyone who scans can open it, or police who type your police code. We keep the name and badge number they type, and show it to you. We do not check that they are really police, so give your code only in person."]],
    ["Family contacts", ["Please ask people before you add them. Their number is used only for the call button and for messages a helper chooses to send."]],
    ["When your sticker is scanned", ["We record the time your page is opened, and not who opened it. To stop misuse, we keep a scrambled form of the network address of people who search or upload, for up to two hours. If a helper shares their location, it goes from their phone straight to your family by WhatsApp, SMS or the app they choose. We do not keep it.", "A helper can add a photo or voice note. We keep it for 7 days behind a private link, so the family or owner can open it, then delete it. The owner can delete it sooner."]],
    ["Where it is stored", ["Your details are stored in a database run by Supabase, in Ireland. The website runs on Vercel. A copy also stays in the browser on your phone."]],
    ["Your choices", ["You can see, correct and hide your details in your account. Account, then Delete my details, removes your profile, contacts and orders from our database straight away. Backups kept by our database provider may hold a copy for a short time.", "You can contact us with any question or complaint about your details."]],
    ["Children", ["RideSafe is for people aged 18 and over."]],
  ]} />;
}
