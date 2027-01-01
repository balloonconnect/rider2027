/** Made-up records so the admin screens can be tried. None of these people are real. */
import type { Order } from "./data";
export type DemoRider = { name: string; plate: string; vehicle: string; city: string; plan: string; ends: string; code: string; status: "Working" | "Stopped" | "Plan ended" };
export const RIDERS: DemoRider[] = [
  { name: "Arjun Mehta", plate: "TN 38 AB 1234", vehicle: "Super Meteor 650, Interstellar Green", city: "Coimbatore", plan: "Just me", ends: "2027-11-27", code: "7K4P2M", status: "Working" },
  { name: "Divya Raman", plate: "TN 66 CD 5678", vehicle: "Activa, White", city: "Coimbatore", plan: "Two riders", ends: "2027-01-14", code: "Q8RM3T", status: "Working" },
  { name: "Karthik Selvan", plate: "TN 39 EF 9012", vehicle: "Duke 390, Orange", city: "Tiruppur", plan: "Just me", ends: "2027-01-22", code: "B5WN9K", status: "Working" },
  { name: "Meena Lakshmi", plate: "TN 37 GH 3456", vehicle: "Jupiter, Blue", city: "Pollachi", plan: "Family of 4", ends: "2027-08-09", code: "H2XC6V", status: "Working" },
  { name: "Suresh Babu", plate: "TN 33 JK 7890", vehicle: "Creta, Black", city: "Erode", plan: "Family of 4", ends: "2026-12-20", code: "M7DT4G", status: "Plan ended" },
  { name: "Fathima Noor", plate: "KL 07 LM 2345", vehicle: "Classic 350, Red", city: "Kochi", plan: "Just me", ends: "2027-05-30", code: "U3ZP8J", status: "Stopped" },
];
export const SCANS = [
  { at: "1 Jan, 9:42 am", plate: "TN 38 AB 1234", place: "RS Puram", what: "Opened page", kind: "Look" }, { at: "1 Jan, 8:15 am", plate: "TN 66 CD 5678", place: "Gandhipuram", what: "Blocking the way", kind: "Message" },
  { at: "31 Dec, 10:05 pm", plate: "TN 39 EF 9012", place: "Avinashi Road", what: "Called 112, then family", kind: "Emergency" }, { at: "31 Dec, 6:30 pm", plate: "TN 37 GH 3456", place: "Pollachi", what: "Lights left on", kind: "Message" },
];
export const ORDERS: Order[] = [
  { id: "RS-104812", name: "Divya Raman", plate: "TN 66 CD 5678", address: "Gandhipuram, Coimbatore", items: "1 × Helmet sticker, 1 × Bike sticker", total: 98, status: "New", at: "2026-12-31" },
  { id: "RS-104807", name: "Meena Lakshmi", plate: "TN 37 GH 3456", address: "Pollachi", items: "Family of 4, 8 stickers", total: 599, status: "Printing", at: "2026-12-29" },
  { id: "RS-104799", name: "Karthik Selvan", plate: "TN 39 EF 9012", address: "Tiruppur", items: "Just me, 2 stickers", total: 199, status: "Posted", at: "2026-12-27" },
];
export const COMPANIES = [{ name: "Kovai Quick Delivery", bikes: 42, price: "To be quoted", status: "New" }, { name: "Noyyal Logistics", bikes: 18, price: "₹2,700", status: "Quote sent" }];
export const COUPONS = [{ code: "LAUNCH20", off: "₹20 off", used: 34, ends: "2027-01-31", on: true }, { code: "FAMILY50", off: "₹50 off Family of 4", used: 12, ends: "2026-12-31", on: false }];
export const TEAM = [{ name: "Owner", role: "Everything", last: "Today" }, { name: "Packing desk", role: "Orders only", last: "31 Dec" }, { name: "Support desk", role: "Riders and scans, no medical details", last: "30 Dec" }];
