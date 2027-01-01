import type { Metadata } from "next";
import Legal from "@/components/Legal";
export const metadata: Metadata = { title: "Terms and refunds, RideSafe" };
export default function Page() {
  return <Legal title="Terms and refunds" parts={[
    ["What RideSafe does", ["RideSafe gives you a QR sticker and a page that helps a person who finds you to call 112 and your family."]],
    ["What it does not do", ["RideSafe does not detect crashes, send ambulances or track you. It needs someone to scan the sticker with a phone that has internet. It is not a replacement for 112, a helmet, insurance or medical care.", "First-aid tips on the page are general information. Follow the 112 operator."]],
    ["Your details", ["Keep your details correct. You are responsible for what you type, and for having permission to add your family contacts.", "Keep your PIN secret. Anyone who has your mobile number and PIN can change your account."]],
    ["Plans and payment", ["After you pay by UPI and type the reference, we check the payment and turn on your page within 12 hours. Until then, people who scan see only the number plate, the brand and model, and Call 112.", "Your plan lasts for the time shown when you buy it, from the day we confirm your payment. It does not renew or charge you by itself.", "A free plan needs no payment. We still check the order before we turn on the page, and we can refuse or end a free plan that is misused.", "Each extra vehicle has its own price, shown before you pay. It works until your plan ends, and is renewed together with your plan.", "When a plan ends, Call 112, family contacts and medical details keep working. Other features stop until you renew."]],
    ["Offers", ["An offer applies to one order, and only one offer can be used at a time. We can end an offer at any time, but an order you already placed keeps its price."]],
    ["Delivery", ["Stickers are printed after payment is confirmed. We post them to the address you give, in India only. The courier details show under My orders."]],
    ["Cancelling and refunds", ["Before printing starts, you can cancel for a full refund. Stickers are made for you, so we cannot take them back after printing.", "If stickers arrive damaged, do not scan, or do not arrive, contact us and we will replace them or refund you."]],
    ["Misuse", ["We may stop a page that uses someone else's details or a false number plate. Do not ask for a family unless there is a real reason. Requests are recorded, and can be given to police."]],
  ]} />;
}
