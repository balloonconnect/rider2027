import { today, yearsSince } from "./util";
export type Theme = "RideSafe" | "Green" | "Blue" | "Red" | "Black" | "Silver" | "Orange" | "Yellow";
export type Contact = { name: string; relation: string; mobile: string };
export type Health = { company: string; policy: string; holder: string; ends: string; cover: string; helpline: string };
export type ServiceEntry = { date: string; work: string[]; place: string; amount: string };

export type Privacy = {
  family: boolean; blood: boolean; allergies: boolean; medicines: boolean; health: boolean;
  message: boolean; photo: boolean; social: boolean; mobile: boolean; email: boolean; fullName: boolean; area: boolean; age?: boolean; plate?: boolean; others?: boolean;
};

export const DOCS = [["licence", "Driving licence"], ["rc", "RC (registration)"], ["insurance", "Vehicle insurance"], ["pollution", "Pollution certificate"], ["other", "Other document"]] as const;
export type DocKind = (typeof DOCS)[number][0];
/** A Google Drive link, and who may open it after a scan. */
export type Doc = { link: string; qr: boolean; police: boolean };
export type Docs = Partial<Record<DocKind, Doc>>;
export type Catalog = { bike: Record<string, string[]>; car: Record<string, string[]> };

/** One of the owner's vehicles, in short. */
export type VehicleInfo = { id: string; code: string; plate: string; kind: "bike" | "car"; vehicle: string; main: boolean; pending: boolean; off: boolean; news: number };
export type Rider = {
  /** Which vehicle this is, and the plan of the whole account. */
  vehicleId?: string; main?: boolean; pending?: boolean; mainEnds?: string; mainPending?: boolean; mainOff?: boolean; vehicles?: VehicleInfo[]; newPapers?: number;
  code: string; name: string; photo?: string; mobile: string; email: string;
  instagram: string; facebook: string; link: string; area: string; address: string;
  plate: string; kind: "bike" | "car"; brand: string; model: string; colour: string; theme: Theme;
  insurer: string; insuranceEnds: string; pollutionEnds: string;
  contacts: Contact[]; blood: string; allergies: string; medicines: string; conditions: string;
  health: Health | null; privacy: Privacy; docs: Docs; hasPin?: boolean; planOff?: boolean; planId?: string | null; newAsks?: number; policeCode?: string; notes?: { token: string; at: string; text: string; photo: boolean; voice: boolean }[]; docViews?: { name: string; badge: string; at: string }[];
  service: { km: string; date: string; history: ServiceEntry[] };
  /** Birth date and the day the vehicle was bought. Both optional, never shown to strangers. */
  dob?: string; bought?: string;
  planEnds: string; joined: string; stickerColour: "amber" | "navy"; words: string; stopped: boolean; stolen: boolean;
};

export type Order = { id: string; kind: "plan" | "renew" | "stickers" | "vehicle"; vehicles?: string[]; items: string; total: number; address: string; status: "To pay" | "Paid" | "Printing" | "Posted" | "Done" | "Cancelled"; payRef: string; tracking: string; at: string; refAt?: string | null; discount?: number; offer?: string };

export const SAMPLE_CODE = "7K4P2M";
/** Every sticker carries the same QR. It opens the scan page, where a helper types the number plate. */
/** Shown on every sticker. */
export const INSTAGRAM = "aipattaraiqr";
export const commonQR = (host: string) => `HTTPS://${host.toUpperCase()}/SCAN`;

export const PRIVACY: Privacy = {
  family: true, blood: true, allergies: true, medicines: true, health: true, message: true,
  photo: true, social: true, mobile: true, email: false, fullName: true, area: false, age: false,
};

export type Plan = { id: string; name: string; note: string; price: number; renew: number; months: number; helmet: number; bike: number; car: number; small: number; best: boolean };
export type Shop = { plans: Plan[]; open: boolean; business: string; upi: string; payee: string; whatsapp: string; email: string; promo: string; trial?: boolean; reveal?: boolean; keepDays?: number; offers?: import("./offers").Offer[]; catalog: Catalog | null; prices: { plan: number; renew: number; helmet: number; bike: number; car: number; small: number; vehicle?: number } };

export const SIZES = { helmet: "62 × 30 mm", bike: "42 × 60 mm", car: "86 × 42 mm", small: "25 mm" };

export const FEATURES: [string, string][] = [
  ["Call 112 and reach your family", "From any phone, with no app"],
  ["Medical and health insurance", "Shown to people who help you"],
  ["Alerts on your family's phones", "When a helper asks for them"],
  ["Record of every contact request", "Name, mobile, time, IP address, and GPS if shared"],
  ["Parking and vehicle messages", "Blocking the way, lights left on"],
  ["Documents from your Google Drive", "Choose what police or anyone can open"],
  ["Ride message", "Tell family when you will be back"],
  ["Many vehicles, one login", "Helpers can choose between your vehicles"],
  ["Bike service reminder", "Also insurance and pollution dates"],
  ["Stop a lost sticker", "In one tap"],
  ["Your sticker", "Words in English or Tamil"],
];

export const COLOURS: { name: string; hex: string; theme: Theme }[] = [
  { name: "Green", hex: "#1F4D3A", theme: "Green" }, { name: "Blue", hex: "#1E5AA8", theme: "Blue" },
  { name: "Red", hex: "#B3202A", theme: "Red" }, { name: "Black", hex: "#1C1D20", theme: "Black" },
  { name: "Grey", hex: "#7D8288", theme: "Silver" }, { name: "White", hex: "#F4F4F2", theme: "Silver" },
  { name: "Orange", hex: "#E8641B", theme: "Orange" }, { name: "Yellow", hex: "#F2B90F", theme: "Yellow" },
];
const METEOR: typeof COLOURS = [
  { name: "Interstellar Green", hex: "#1F4D3A", theme: "Green" }, { name: "Astral Green", hex: "#2F6B4F", theme: "Green" },
  { name: "Astral Blue", hex: "#1E5AA8", theme: "Blue" }, { name: "Celestial Blue", hex: "#5C8FC4", theme: "Blue" },
  { name: "Celestial Red", hex: "#B3202A", theme: "Red" }, { name: "Astral Black", hex: "#1C1D20", theme: "Black" },
  { name: "Interstellar Grey", hex: "#7D8288", theme: "Silver" },
];
export const coloursFor = (model: string) => (model === "Super Meteor 650" ? METEOR : COLOURS);

export const BIKES: Record<string, string[]> = {
  "Royal Enfield": ["Super Meteor 650", "Classic 350", "Bullet 350", "Meteor 350", "Hunter 350", "Himalayan 450", "Interceptor 650"],
  Hero: ["Splendor Plus", "HF Deluxe", "Glamour", "Xtreme 125R", "Xpulse 200"],
  Honda: ["Activa", "Shine", "Unicorn", "SP 125", "Dio"],
  TVS: ["Jupiter", "Apache RTR 160", "Raider 125", "Ntorq 125", "XL100"],
  Bajaj: ["Pulsar 150", "Pulsar NS200", "Platina 100", "Dominar 400"],
  Yamaha: ["FZ", "R15", "MT-15", "RayZR 125"],
  Suzuki: ["Access 125", "Gixxer", "Burgman Street"],
  KTM: ["Duke 200", "Duke 390", "RC 200", "Adventure 390"],
};
export const CARS: Record<string, string[]> = {
  "Maruti Suzuki": ["Swift", "Baleno", "Wagon R", "Dzire", "Brezza", "Ertiga"],
  Hyundai: ["Creta", "i20", "Venue", "Grand i10 Nios"],
  Tata: ["Nexon", "Punch", "Tiago", "Harrier"],
  Mahindra: ["Scorpio N", "XUV700", "Thar", "Bolero"],
  Toyota: ["Innova Crysta", "Fortuner", "Glanza"],
  Honda: ["City", "Amaze", "Elevate"],
  Kia: ["Seltos", "Sonet", "Carens"],
};

export const SAMPLE: Rider = {
  code: SAMPLE_CODE, name: "Arjun Mehta", mobile: "9800000345", email: "arjun@example.com",
  instagram: "arjun.rides", facebook: "arjun.mehta.rides", link: "", area: "RS Puram", address: "RS Puram, Coimbatore 641002",
  plate: "TN 38 AB 1234", kind: "bike", brand: "Royal Enfield", model: "Super Meteor 650", colour: "Interstellar Green", theme: "Green",
  insurer: "Sample General Insurance", insuranceEnds: "2027-02-12", pollutionEnds: "2027-08-03",
  contacts: [
    { name: "Priya Mehta", relation: "Wife", mobile: "9800000118" },
    { name: "Ramesh Mehta", relation: "Father", mobile: "9800000602" },
    { name: "Dr. Kavitha S", relation: "Family doctor", mobile: "9800000450" },
  ],
  dob: "1992-06-14", bought: "2024-03-09", blood: "B+", allergies: "Penicillin", medicines: "Thyroxine, 50 mcg", conditions: "",
  health: { company: "Sample Health Insurance", policy: "SHI/2026/0045 8812", holder: "Arjun Mehta", ends: "2027-09-30", cover: "5,00,000", helpline: "1800 000 0000" },
  privacy: { ...PRIVACY }, hasPin: true, policeCode: "482913", docViews: [],
  docs: { licence: { link: "https://drive.google.com/", qr: false, police: true }, rc: { link: "https://drive.google.com/", qr: false, police: true }, insurance: { link: "https://drive.google.com/", qr: true, police: true } },
  service: { km: "13240", date: "2027-04-12", history: [{ date: "2026-10-12", work: ["Oil change", "Chain"], place: "", amount: "2450" }] },
  planEnds: "2027-11-27", joined: "2026-11-28", stickerColour: "amber", words: "Need help?", stopped: false, stolen: false,
};

export const BLANK: Rider = {
  code: "", name: "", mobile: "", email: "", instagram: "", facebook: "", link: "", area: "", address: "",
  plate: "", kind: "bike", brand: "", model: "", colour: "", theme: "RideSafe", insurer: "", insuranceEnds: "", pollutionEnds: "",
  contacts: [{ name: "", relation: "", mobile: "" }], blood: "", allergies: "", medicines: "", conditions: "", health: null,
  privacy: { ...PRIVACY }, docs: {}, service: { km: "", date: "", history: [] },
  planEnds: "", joined: "", stickerColour: "amber", words: "Need help?", stopped: false, stolen: false,
};

/** True when the plan has ended, or admin turned it off. */
export const planOver = (r: Rider) => !!r.planOff || (!!r.planEnds && r.planEnds < today());

const SAMPLE_OTHERS = [{ code: "", plate: "TN 38 CD 5678", kind: "car", vehicle: "Hyundai Creta" }];
/** What a stranger may see. Everything the rider hides is removed here, before it is shown or shared. */
export type PublicRider = {
  asked?: string | null; code: string; name: string; first: string; photo?: string; plate: string; vehicle: string; theme: Theme;
  contacts: Contact[]; blood: string; allergies: string; medicines: string; conditions: string; health: Health | null;
  mobile: string; showMobile: boolean; canMessage: boolean; email: string; instagram: string; facebook: string; link: string; area: string;
  age?: number | null; insuranceEnds: string; docs: { kind: DocKind; link: string }[]; police: boolean; ended: boolean; stolen: boolean; stopped: boolean;
  /** Nothing but the plate shows until the payment is confirmed. */
  pending?: boolean; papers?: boolean; others?: { code: string; plate: string; kind: string; vehicle: string }[];
};

export function publicView(r: Rider): PublicRider {
  const p = r.privacy;
  const first = r.name.trim().split(/\s+/)[0] || "Rider";
  const ended = planOver(r);
  const extra = !ended && !r.stopped;
  return {
    code: r.code, first, name: p.fullName ? r.name : first, photo: p.photo ? r.photo : undefined,
    plate: r.plate, vehicle: [[r.brand, r.model].filter(Boolean).join(" "), r.colour].filter(Boolean).join(", "), theme: r.theme,
    contacts: p.family && !r.stopped ? r.contacts.filter((c) => c.mobile) : [],
    blood: p.blood && !r.stopped ? r.blood : "", allergies: p.allergies && !r.stopped ? r.allergies : "",
    medicines: p.medicines && !r.stopped ? r.medicines : "", conditions: p.medicines && !r.stopped ? r.conditions : "",
    health: extra && p.health ? r.health : null,
    mobile: extra && (p.mobile || p.message) ? r.mobile : "", showMobile: extra && p.mobile, canMessage: extra && p.message,
    email: extra && p.email ? r.email : "", instagram: extra && p.social ? r.instagram : "", facebook: extra && p.social ? r.facebook : "",
    link: extra && p.social ? r.link : "", area: extra && p.area ? r.area : "", age: p.age && !r.stopped && r.dob ? yearsSince(r.dob) : null, insuranceEnds: extra ? r.insuranceEnds : "",
    docs: extra ? DOCS.filter(([k]) => r.docs?.[k]?.qr).map(([k]) => ({ kind: k, link: r.docs[k]!.link })) : [], police: extra && DOCS.some(([k]) => r.docs?.[k]?.police),
    papers: extra && DOCS.some(([k]) => r.docs?.[k] && !r.docs[k]!.qr), others: p.others === false ? [] : SAMPLE_OTHERS, ended, stolen: r.stolen, stopped: r.stopped,
  };
}
